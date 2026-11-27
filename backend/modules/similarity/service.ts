import type { Database } from '../../db.ts';
import { parseCsv } from '../../shared/csv.ts';
import { HttpError } from '../../shared/http.ts';
import { PROGRAMS, type Program } from '../auth/types.ts';
import type { PastResearch, RelatedResearch, SimilarTitle } from './types.ts';

/** Title similarity at or above this is shown to the student as a possible duplicate. */
export const DUPLICATE_THRESHOLD = 0.4;
/** Word overlap (title and abstract) at or above this sends a past study to the LLM for a closer look. */
export const RELATED_THRESHOLD = 0.1;
const MAX_MATCHES = 5;

// ponytail: a fixed word list; common English words, words that appear in nearly every CCS title, and local
// place names would otherwise make unrelated studies look similar. Extend it if false matches show up.
const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'for', 'and', 'or', 'in', 'on', 'to', 'with', 'using', 'use', 'via', 'at', 'by', 'from', 'as', 'into', 'its', 'towards', 'toward',
  'is', 'are', 'was', 'were', 'be', 'been', 'will', 'can', 'this', 'that', 'these', 'those', 'it', 'which', 'who', 'their', 'they', 'also', 'such', 'not', 'than',
  'web', 'based', 'online', 'system', 'systems', 'development', 'developing', 'design', 'implementation', 'application', 'app', 'study', 'approach', 'proposed',
  'research', 'researchers', 'project', 'aims', 'aim', 'paper', 'used', 'results', 'result', 'data',
  'municipality', 'laguna', 'sta', 'santa', 'cruz', 'lspu', 'campus', 'city', 'province',
]);

/** The meaningful words of a text: lowercase, no punctuation, no stopwords. */
function words(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOPWORDS.has(w)));
}

function sharedCount(a: Set<string>, b: Set<string>): number {
  return [...a].filter((w) => b.has(w)).length;
}

/** Jaccard similarity of two titles: shared meaningful words ÷ all meaningful words (0 to 1). */
export function jaccard(a: string, b: string): number {
  const A = words(a);
  const B = words(b);
  const shared = sharedCount(A, B);
  const total = A.size + B.size - shared;
  return total === 0 ? 0 : shared / total;
}

/**
 * Word overlap of two texts of different lengths (a title against a title and abstract): shared meaningful words
 * ÷ √(words in a × words in b), from 0 to 1. Unlike Jaccard, a short text isn't penalised for being short.
 */
export function overlap(a: string, b: string): number {
  const A = words(a);
  const B = words(b);
  return A.size === 0 || B.size === 0 ? 0 : sharedCount(A, B) / Math.sqrt(A.size * B.size);
}

const toPercent = (similarity: number) => Math.round(similarity * 100);

function allResearch(db: Database): PastResearch[] {
  return db.prepare('SELECT code, title, abstract, program, year FROM past_research ORDER BY year DESC, title').all() as PastResearch[];
}

/** Past studies whose titles resemble `title` enough to warn about, most similar first. */
export function findSimilarTitles(db: Database, title: string): SimilarTitle[] {
  return allResearch(db)
    .map(({ abstract: _, ...r }) => ({ ...r, similarity: jaccard(title, r.title) }))
    .filter((m) => m.similarity >= DUPLICATE_THRESHOLD)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, MAX_MATCHES)
    .map(({ similarity, ...match }) => ({ ...match, similarityPercent: toPercent(similarity) }));
}

/**
 * The past studies whose title and abstract share the most words with `text` (a proposal's title and main
 * sections, or a chat's topic), for the LLM to judge whether the idea is the same. Comparing abstracts catches
 * a known idea under a new title, which the title check misses.
 */
export function findRelatedResearch(db: Database, text: string, limit: number): RelatedResearch[] {
  return allResearch(db)
    .map((r) => ({ ...r, similarity: overlap(text, `${r.title} ${r.abstract}`) }))
    .filter((r) => r.similarity >= RELATED_THRESHOLD)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit)
    .map(({ similarity, ...r }) => ({ ...r, similarityPercent: toPercent(similarity) }));
}

/** Adds past studies; records whose `code` already exists are skipped. `replace` deletes every existing record first. */
export function importResearch(db: Database, records: PastResearch[], { replace = false } = {}): { added: number; skipped: number } {
  const insert = db.prepare('INSERT OR IGNORE INTO past_research (code, title, abstract, program, year) VALUES (?, ?, ?, ?, ?)');
  db.exec('BEGIN');
  try {
    if (replace) db.exec('DELETE FROM past_research');
    let added = 0;
    for (const r of records) added += Number(insert.run(r.code, r.title, r.abstract, r.program, r.year).changes);
    db.exec('COMMIT');
    return { added, skipped: records.length - added };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** Accepts "BSCS", "BSIT", "MIT" and the library catalog's spellings ("B.S. INFO TECH", "B.S Comp.Sci."). */
export function programFromCourse(course: string): Program | null {
  const c = course.toUpperCase().trim();
  if ((PROGRAMS as readonly string[]).includes(c)) return c as Program;
  if (c.includes('COMP')) return 'BSCS';
  if (c.includes('INFO')) return 'BSIT';
  if (c.includes('MASTER')) return 'MIT';
  return null;
}

/** The columns of the past-research CSV, in the order of the template in `datasets/to_collect/past_research.csv`. */
export const RESEARCH_COLUMNS = ['code', 'title', 'abstract', 'program', 'year'] as const;

/**
 * Reads the past-research CSV (columns: code, title, abstract, program, year). `code` and `title` are required;
 * `abstract` and `year` may be blank. A bad row is reported by its spreadsheet row number (the header is row 1),
 * and nothing is imported.
 */
export function parseResearchCsv(text: unknown): PastResearch[] {
  if (typeof text !== 'string') throw new HttpError(400, 'Send the CSV file\'s text as "csv"');
  const rows = parseCsv(text);
  if (rows.length === 0) throw new HttpError(400, 'The file has no records');
  const missing = RESEARCH_COLUMNS.filter((c) => !(c in rows[0]));
  if (missing.length > 0) throw new HttpError(400, `The file is missing the column(s): ${missing.join(', ')}`);

  return rows.map((r, i) => {
    const fail = (problem: string) => new HttpError(400, `Row ${i + 2}: ${problem}`);
    if (!r.code) throw fail('"code" is empty');
    if (!r.title) throw fail('"title" is empty');
    const program = programFromCourse(r.program);
    if (!program) throw fail(`"program" must be BSCS, BSIT or MIT (got "${r.program}")`);
    const year = r.year === '' ? null : Number(r.year);
    if (year !== null && !(Number.isInteger(year) && year >= 1950 && year <= 2100)) throw fail(`"year" must be a year like 2019 or blank (got "${r.year}")`);
    return { code: r.code, title: r.title, abstract: r.abstract, program, year };
  });
}

/** Every past study, newest first. */
export function listResearch(db: Database): PastResearch[] {
  return allResearch(db);
}

/** How many past studies there are, and how many have an abstract. */
export function countResearch(db: Database): { pastResearch: number; withAbstract: number } {
  return db.prepare("SELECT COUNT(*) AS pastResearch, COUNT(NULLIF(abstract, '')) AS withAbstract FROM past_research").get() as { pastResearch: number; withAbstract: number };
}
