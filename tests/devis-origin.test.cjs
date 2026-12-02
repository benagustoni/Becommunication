'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const handlerPath = path.resolve(__dirname, '../api/devis.js');

async function fixture(run) {
  const values = {
    SMTP_HOST: 'smtp.example.test', SMTP_PORT: '465', SMTP_USER: 'sender@example.test',
    SMTP_PASSWORD: 'fake-test-only', QUOTE_FROM_EMAIL: 'sender@example.test',
    QUOTE_TO_EMAIL: 'business@example.test', QUOTE_CC_EMAIL: '',
    VERCEL_URL: 'pf-repair-123-becommunication.vercel.app',
    VERCEL_BRANCH_URL: 'pf-repair-git-preview-becommunication.vercel.app',
  };
  const saved = Object.fromEntries(Object.keys(values).map(k => [k, process.env[k]]));
  Object.assign(process.env, values);
  const state = { mails: [], pdfs: 0, transports: 0 };
  const load = Module._load;
  Module._load = function(id) {
    if (id === 'nodemailer') return { createTransport() {
      state.transports++;
      return { sendMail: async mail => { state.mails.push(mail); return { accepted: [mail.to] }; }, close() {} };
    } };
    if (id === 'node:net') return { connect() { throw Error('NETWORK_DISABLED_IN_TEST'); } };
    if (id === '../lib/quote-document.cjs') return { createQuoteAttachment: async () => {
      state.pdfs++;
      return { filename: 'test.pdf', content: Buffer.from('%PDF-1.7\n' + '.'.repeat(140)), contentType: 'application/pdf' };
    } };
    return load.apply(this, arguments);
  };
  delete require.cache[handlerPath];
  let handler;
  try { handler = require(handlerPath); } finally { Module._load = load; }
  const body = () => ({ name: 'Test', telephone: '0000', email: 'client@example.test', service: 'Nettoyage',
    description: 'Test sans envoi réel', location: { region: 'NE', commune: 'Le Locle' }, preferredTime: 'À convenir' });
  let ip = 1;
  async function invoke(headers = {}, options = {}) {
    const req = { method: 'POST', httpVersion: '1.1', body: body(), headers: {
      host: values.VERCEL_URL, 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.' + ip++, ...headers,
    }, ...options };
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.statusCode = n; return this; },
      json(value) { this.body = value; return this; }, end() { return this; } };
    await handler(req, res);
    return res;
  }
  try { await run({ invoke, state, body, values }); } finally {
    delete require.cache[handlerPath];
    for (const key of Object.keys(values)) {
      if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
    }
  }
}

test('rejects foreign and opaque origins before generating PDFs or sending mail', async () => {
  await fixture(async ({ invoke, state, body }) => {
    for (const origin of ['https://untrusted.example', 'null', 'https://another-project.vercel.app', 'https://www.pfnettoyage.ch.evil.example']) {
      const response = await invoke({ origin, 'content-type': 'text/plain' }, { body: JSON.stringify(body()) });
      assert.equal(response.statusCode, 403);
    }
    assert.equal(state.pdfs, 0);
    assert.equal(state.transports, 0);
    assert.equal(state.mails.length, 0);
  });
});

test('forged host headers do not authorize a foreign origin', async () => {
  await fixture(async ({ invoke, state }) => {
    assert.equal((await invoke({ host: 'untrusted.example', 'x-forwarded-host': 'untrusted.example', origin: 'https://untrusted.example' })).statusCode, 403);
    assert.equal(state.mails.length, 0);
  });
});

test('allows official origins and only the exact platform deployment and branch URLs', async () => {
  await fixture(async ({ invoke, state, values }) => {
    for (const origin of ['https://www.pfnettoyage.ch', 'https://pfnettoyage.ch', 'https://app.pfnettoyage.ch',
      'https://application.pfnettoyage.ch', 'https://' + values.VERCEL_URL, 'https://' + values.VERCEL_BRANCH_URL]) {
      const response = await invoke({ origin, 'content-type': 'application/json; charset=UTF-8' });
      assert.equal(response.statusCode, 200);
      assert.equal(response.body.ok, true);
      assert.equal(response.headers['Access-Control-Allow-Origin'], origin);
    }
    assert.equal(state.mails.length, 12);
  });
});

test('rejects non-JSON and absent content types on HTTP POST without sending', async () => {
  await fixture(async ({ invoke, state }) => {
    for (const contentType of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', undefined]) {
      const response = await invoke({ 'content-type': contentType, origin: 'https://www.pfnettoyage.ch' });
      assert.equal(response.statusCode, 415);
    }
    assert.equal(state.pdfs, 0);
    assert.equal(state.mails.length, 0);
  });
});

test('JSON HTTP clients without Origin remain supported', async () => {
  await fixture(async ({ invoke }) => assert.equal((await invoke()).statusCode, 200));
});

test('preflight validates origins without sending mail', async () => {
  await fixture(async ({ invoke, state, values }) => {
    assert.equal((await invoke({ origin: 'https://' + values.VERCEL_URL }, { method: 'OPTIONS' })).statusCode, 204);
    assert.equal((await invoke({ origin: 'https://untrusted.example' }, { method: 'OPTIONS' })).statusCode, 403);
    assert.equal(state.mails.length, 0);
  });
});

test('requires a nonempty customer email before generating PDFs or sending', async () => {
  await fixture(async ({ invoke, state, body }) => {
    for (const email of [undefined, '', '   ']) {
      assert.equal((await invoke({}, { body: { ...body(), email } })).statusCode, 400);
    }
    assert.equal(state.pdfs, 0);
    assert.equal(state.mails.length, 0);
  });
});
