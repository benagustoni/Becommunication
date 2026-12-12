const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(
  path.join(__dirname, '..', 'public', 'prestataires.html'),
  'utf8',
);
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .filter((source) => source.trim());

function documentFile(size, index = 1) {
  return { name: `document-${index}.pdf`, type: 'application/pdf', size };
}

function createFormHarness(files) {
  const button = { disabled: false };
  const status = { hidden: true, textContent: '', style: {} };
  const requests = [];
  let fileReaderCount = 0;
  let resetCount = 0;
  let submit;
  const values = {
    entreprise: 'Entreprise de test',
    contact: 'Contact de test',
    email: 'test@example.invalid',
    telephone: '+41 79 000 00 00',
    ide: '',
    commune: 'Neuchâtel',
    regions: 'Neuchâtel',
    description: 'Prestations de nettoyage pour ce test local.',
  };
  const form = {
    querySelector(selector) {
      assert.equal(selector, 'button[type=submit]');
      return button;
    },
    querySelectorAll(selector) {
      assert.equal(selector, 'input[name=prestation]:checked');
      return [{ value: 'Nettoyage' }];
    },
    elements: {
      namedItem(name) {
        assert.ok(Object.hasOwn(values, name), `Unexpected field: ${name}`);
        return { value: values[name] };
      },
    },
    reportValidity() { return true; },
    addEventListener(event, listener) {
      assert.equal(event, 'submit');
      submit = listener;
    },
    reset() { resetCount += 1; },
  };
  const elements = {
    'partner-form': form,
    'partner-status': status,
    documents: { files },
    acceptPrivacy: { checked: true },
    website: { value: '' },
  };
  class FileReaderMock {
    constructor() { fileReaderCount += 1; }
    readAsDataURL(file) {
      this.result = `data:${file.type};base64,${Buffer.alloc(file.size).toString('base64')}`;
      this.onload();
    }
  }
  const context = vm.createContext({
    document: {
      getElementById(id) {
        assert.ok(Object.hasOwn(elements, id), `Unexpected element: ${id}`);
        return elements[id];
      },
    },
    FileReader: FileReaderMock,
    async fetch(url, options) {
      requests.push({ url, options, body: JSON.parse(options.body) });
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, reference: 'LOCAL-TEST', confirmationSent: true };
        },
      };
    },
  });
  assert.ok(inlineScripts.length, 'The real page must contain an inline script');
  for (const source of inlineScripts) {
    vm.runInContext(source, context, { filename: 'prestataires.html', timeout: 1000 });
  }
  assert.equal(typeof submit, 'function', 'The real script must register submit');
  return {
    status,
    button,
    requests,
    get fileReaderCount() { return fileReaderCount; },
    get resetCount() { return resetCount; },
    async submit() {
      let prevented = false;
      await submit({ preventDefault() { prevented = true; } });
      assert.equal(prevented, true);
    },
  };
}

function assertAccepted(harness, documentCount) {
  assert.equal(harness.requests.length, 1);
  const request = harness.requests[0];
  assert.equal(request.url, '/api/prestataires');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.body.documents.length, documentCount);
  assert.match(harness.status.textContent, /Votre candidature a été transmise/);
  assert.match(harness.status.textContent, /LOCAL-TEST/);
  assert.equal(harness.resetCount, 1);
  assert.equal(harness.button.disabled, false);
}

test('refuses two individually valid files totalling more than 1,800,000 bytes before reading or sending', async () => {
  const harness = createFormHarness([documentFile(950000, 1), documentFile(950000, 2)]);
  await harness.submit();
  assert.equal(harness.fileReaderCount, 0, 'Oversized total must not reach FileReader');
  assert.equal(harness.requests.length, 0, 'Oversized total must not reach fetch');
  assert.equal(harness.status.hidden, false);
  assert.equal(harness.status.textContent, 'La taille totale des documents ne doit pas dépasser 1,8 Mo.');
  assert.equal(harness.resetCount, 0);
  assert.equal(harness.button.disabled, false);
});

test('accepts files totalling exactly 1,800,000 bytes', async () => {
  const harness = createFormHarness([documentFile(1000000, 1), documentFile(800000, 2)]);
  await harness.submit();
  assert.equal(harness.fileReaderCount, 2);
  assertAccepted(harness, 2);
  const totalBytes = harness.requests[0].body.documents.reduce(
    (total, document) => total + Buffer.from(document.data, 'base64').length,
    0,
  );
  assert.equal(totalBytes, 1800000);
});

test('accepts a candidature with no optional document', async () => {
  const harness = createFormHarness([]);
  await harness.submit();
  assert.equal(harness.fileReaderCount, 0);
  assertAccepted(harness, 0);
});

test('still refuses one file exceeding the individual 1,000,000-byte limit', async () => {
  const harness = createFormHarness([documentFile(1000001)]);
  await harness.submit();
  assert.equal(harness.fileReaderCount, 0);
  assert.equal(harness.requests.length, 0);
  assert.equal(harness.status.hidden, false);
  assert.equal(harness.status.textContent, 'Deux documents PDF, PNG ou JPG maximum, de 1 Mo chacun.');
  assert.equal(harness.resetCount, 0);
  assert.equal(harness.button.disabled, false);
});
