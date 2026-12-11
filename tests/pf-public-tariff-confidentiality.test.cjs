'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', 'public');
function walk(dir) {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]);
}
test('Public text assets must not contain explicit CHF prices or internal rate files', () => {
  const violations = [];
  for (const file of walk(root)) {
    const relative = path.relative(root,file);
    if (/(?:grille[-_ ]?tarif|tarifs?[-_ ]?intern|price[-_ ]?list)/i.test(relative)) violations.push(relative);
    if (!/\.(html?|js|json|csv|txt|xml|css|md)$/i.test(file)) continue;
    const text = fs.readFileSync(file,'utf8').replace(/data:[^\s"'<>]+/g,'').replace(/[A-Za-z0-9+/=_-]{120,}/g,' ');
    if (/(?:\bCHF\s+\d|\b\d+(?:[.,]\d+)?\s+CHF\b|\b\d+(?:[.,]\d+)?\s+francs?\b|\b\d{2,4}[.,][-–]\s*(?:\/h|par heure))/i.test(text)) violations.push(relative);
  }
  assert.deepEqual([...new Set(violations)], [], 'Potential public tariff disclosure: review flagged files privately');
});
