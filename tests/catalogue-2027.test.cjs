'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {getPublishedServices} = require('../lib/catalogue-2027.cjs');
test('draft catalogue cannot expose proposed tariffs', () => assert.deepEqual(getPublishedServices(), []));
