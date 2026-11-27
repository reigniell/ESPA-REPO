import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from './csv.ts';

test('rows become objects keyed by the trimmed, lowercased header', () => {
  assert.deepEqual(parseCsv('Code, Title \nTH1, Rice leaf detection \nTH2,Library system'), [
    { code: 'TH1', title: 'Rice leaf detection' },
    { code: 'TH2', title: 'Library system' },
  ]);
});

test('quoted values keep commas, line breaks and doubled quotes, as Excel and Google Sheets export them', () => {
  const csv = 'code,abstract\r\nTH1,"This study, in two parts,\r\nuses a ""hybrid"" model."\r\n';
  assert.deepEqual(parseCsv(csv), [{ code: 'TH1', abstract: 'This study, in two parts,\r\nuses a "hybrid" model.' }]);
});

test('a byte-order mark, blank rows and missing trailing cells are handled', () => {
  assert.deepEqual(parseCsv('﻿code,title,year\n\nTH1,A title\n,,\n'), [{ code: 'TH1', title: 'A title', year: '' }]);
});

test('an empty file gives no rows', () => {
  assert.deepEqual(parseCsv(''), []);
  assert.deepEqual(parseCsv('code,title\n'), []);
});
