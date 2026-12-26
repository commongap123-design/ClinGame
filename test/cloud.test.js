import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CASES } from '../src/data/cases.js';
import { mergeProgress } from '../src/store.js';

test('ответы на сервере совпадают с базой пациентов', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const sql = readdirSync(dir).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const server = {};
  for (const [, dept, ids] of sql.matchAll(/\('(\w+)', '\{([\w,]+)\}'\)/g)) for (const id of ids.split(',')) server[id] = dept;
  assert.deepEqual(server, Object.fromEntries(CASES.map((c) => [c.id, c.dept])));
});
test('слияние прогресса не воскрешает исправленные ошибки и ничего не теряет', () => {
  const base = { xp: 0, shifts: 0, best: { shift: 0, hard: 0 } };
  const phone = { ...base, xp: 500, seen: { mi: [1, 1], af: [1, 0] }, mistakes: [], best: { shift: 400, hard: 0 } };
  const server = { ...base, xp: 300, seen: { mi: [0, 1], dka: [0, 1] }, mistakes: ['mi', 'dka'], best: { shift: 300, hard: 90 } };
  const want = { seen: { mi: [1, 1], af: [1, 0], dka: [0, 1] }, mistakes: ['dka'], xp: 500, shifts: 0, best: { shift: 400, hard: 90 } };
  assert.deepEqual(mergeProgress(phone, server), want);
  assert.deepEqual(mergeProgress(server, phone), want);
});
