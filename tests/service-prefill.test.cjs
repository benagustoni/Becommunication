'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const publicDir = path.join(__dirname, '..', 'public');
const home = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
const script = home.match(/<script id="pf-prefill-service-2026">([\s\S]*?)<\/script>/)[1];
const selectHtml = home.match(/<select id="service"[\s\S]*?<\/select>/)[0];
const decodeHtml = text => text.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const options = [...selectHtml.matchAll(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/g)]
  .map(match => ({value: decodeHtml(match[1] ?? match[2]), textContent: decodeHtml(match[2])}));

function prefill(wanted) {
  const changes = [];
  const select = {options, value: '', dispatchEvent: event => changes.push(event.type)};
  vm.runInNewContext(script, {
    location: {search: '?service=' + encodeURIComponent(wanted)},
    URLSearchParams,
    Event,
    document: {readyState: 'complete', getElementById: id => id === 'service' ? select : null},
  });
  return {value: select.value, changes};
}

test('each published service quote link selects an available service', () => {
  const pages = ['prestations.html', ...fs.readdirSync(path.join(publicDir, 'services')).filter(name => name.endsWith('.html')).map(name => 'services/' + name)];
  let checked = 0;
  for (const page of pages) {
    const html = fs.readFileSync(path.join(publicDir, page), 'utf8');
    for (const [, href] of html.matchAll(/href="([^"]*\?service=[^"]*)"/g)) {
      const wanted = new URL(decodeHtml(href), 'https://example.test').searchParams.get('service');
      const result = prefill(wanted);
      assert.ok(result.value, `${page}: ${wanted} must prefill the quote`);
      assert.deepEqual(result.changes, ['change'], `${page}: moving/ordinary fields must update`);
      checked++;
    }
  }
  assert.equal(checked, 18);
});

test('public service names resolve to the matching quote category', () => {
  assert.equal(prefill('Nettoyage privé et professionnel').value, 'Nettoyage & entretien');
  assert.equal(prefill('Fin et remise de bail').value, 'Nettoyage de fin de bail');
  assert.equal(prefill('Débarras et évacuation').value, 'Débarras & évacuation');
  assert.equal(prefill('Conciergerie et immeubles').value, "Nettoyage d'immeuble / conciergerie");
  assert.equal(prefill('Déménagement').value, 'Déménagement');
});

test('unknown service parameters leave the quote category for the visitor to choose', () => {
  assert.deepEqual(prefill('<script>alert(1)</script>'), {value: '', changes: []});
});
