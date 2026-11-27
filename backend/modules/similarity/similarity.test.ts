import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../../db.ts';
import { startTestApp } from '../../shared/testing.ts';
import type { HttpError } from '../../shared/http.ts';
import { findRelatedResearch, findSimilarTitles, importResearch, jaccard, overlap, parseResearchCsv } from './service.ts';
import type { PastResearch } from './types.ts';

const VEGETABLE: PastResearch = { code: 'TH1', title: 'Web-Based Vegetable Production Management System for the Municipality of Majayjay, Laguna', abstract: '', program: 'BSIT', year: 2022 };
const NAILS: PastResearch = {
  code: 'TH2', title: 'NailScan: Mobile Screening Tool', program: 'BSCS', year: 2021,
  abstract: 'Detects anemia and psoriasis from fingernail photographs with a convolutional neural network trained on clinic images.',
};

// --- Jaccard similarity (titles) ---

test('identical titles score 1, ignoring case and punctuation', () => {
  assert.equal(jaccard('Fingernail Disease Detection!', 'fingernail disease detection'), 1);
});

test('unrelated titles score 0', () => {
  assert.equal(jaccard('Fingernail disease detection', 'Vegetable production tracking'), 0);
});

test('generic title words like "system", "development" and "for the" do not count as overlap', () => {
  assert.equal(jaccard('Development of a Web-Based System for the Library', 'Development of a Web-Based System for the Clinic'), jaccard('Library', 'Clinic'));
});

test('an empty or all-stopword title scores 0 instead of failing', () => {
  assert.equal(jaccard('', 'Anything'), 0);
  assert.equal(jaccard('The System', 'A System'), 0);
});

// --- Word overlap (a proposal against a title and abstract) ---

test('overlap does not punish a short text for being short, unlike Jaccard', () => {
  const abstract = `${NAILS.title} ${NAILS.abstract}`;
  assert.ok(overlap('Fingernail anemia detection', abstract) > jaccard('Fingernail anemia detection', abstract));
  assert.equal(overlap('', abstract), 0);
});

// --- Finding similar past research ---

test('similar titles are found above the threshold, most similar first, with a percentage', () => {
  const db = openDatabase(':memory:');
  importResearch(db, [VEGETABLE, NAILS]);

  const matches = findSimilarTitles(db, 'Vegetable Production Management System for Majayjay');

  assert.equal(matches.length, 1);
  assert.deepEqual({ ...matches[0], similarityPercent: 0 }, { code: 'TH1', title: VEGETABLE.title, program: 'BSIT', year: 2022, similarityPercent: 0 });
  assert.ok(matches[0].similarityPercent >= 40);
});

test('related research is found through the abstract even when the titles share no words', () => {
  const db = openDatabase(':memory:');
  importResearch(db, [VEGETABLE, NAILS]);
  const proposal = 'Fingernail biomarkers for early detection of anemia using a convolutional neural network';

  assert.deepEqual(findSimilarTitles(db, proposal), [], 'the title check alone misses it');
  const related = findRelatedResearch(db, proposal, 3);
  assert.deepEqual(related.map((r) => r.code), ['TH2']);
  assert.equal(related[0].abstract, NAILS.abstract, 'the LLM gets the abstract');
});

// --- Importing ---

test('importing the same records twice adds nothing the second time; "replace" starts over', () => {
  const db = openDatabase(':memory:');
  assert.deepEqual(importResearch(db, [VEGETABLE, NAILS]), { added: 2, skipped: 0 });
  assert.deepEqual(importResearch(db, [VEGETABLE]), { added: 0, skipped: 1 });
  assert.deepEqual(importResearch(db, [NAILS], { replace: true }), { added: 1, skipped: 0 });
  assert.equal(findSimilarTitles(db, VEGETABLE.title).length, 0);
});

// --- Reading the CSV ---

const HEADER = 'code,title,abstract,program,year';

test('the CSV is read with blank abstracts and years allowed, and library course spellings accepted', () => {
  const csv = `${HEADER}\nTH1,Vegetable Production,,B.S. INFO TECH,2022\nCCS-2,"NailScan, a tool","Detects ""anemia"".",bscs,\n`;
  assert.deepEqual(parseResearchCsv(csv), [
    { code: 'TH1', title: 'Vegetable Production', abstract: '', program: 'BSIT', year: 2022 },
    { code: 'CCS-2', title: 'NailScan, a tool', abstract: 'Detects "anemia".', program: 'BSCS', year: null },
  ]);
});

test('a bad CSV is rejected with the spreadsheet row and the problem', () => {
  const rejects = (csv: unknown, message: RegExp) => assert.throws(() => parseResearchCsv(csv), (e: HttpError) => e.status === 400 && message.test(e.message));
  rejects(`${HEADER}\nTH1,A title,,BSIT,2022\n,No code,,BSIT,2022`, /Row 3: "code" is empty/);
  rejects(`${HEADER}\nTH1,A title,,Nursing,2022`, /Row 2: "program" must be BSCS, BSIT or MIT/);
  rejects(`${HEADER}\nTH1,A title,,BSIT,twenty`, /Row 2: "year"/);
  rejects('code,title\nTH1,A title', /missing the column\(s\): abstract, program, year/);
  rejects(`${HEADER}\n`, /no records/);
  rejects(['not', 'text'], /"csv"/);
});

// --- Route ---

test('POST /api/similarity/title returns matches for logged-in users only', async (t) => {
  const app = startTestApp(t);
  importResearch(app.db, [VEGETABLE]);
  const student = app.client();
  await student.request('POST', '/api/auth/register', { name: 'Ana', email: 'ana@x.com', password: 'password123', program: 'BSIT' });

  const res = await student.request('POST', '/api/similarity/title', { title: VEGETABLE.title });
  assert.equal(res.status, 200);
  assert.equal(res.body.matches[0].similarityPercent, 100);

  assert.equal((await app.client().request('POST', '/api/similarity/title', { title: 'x' })).status, 401);
});
