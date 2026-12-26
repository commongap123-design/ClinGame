import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/data/cases.js';
import { CORE, DEPARTMENTS } from '../src/data/departments.js';
import { RULES, Shift } from '../src/engine.js';

const core = CASES.filter((c) => CORE.includes(c.dept));
const calm = core.filter((c) => !c.urgent);

test('база пациентов целая', () => {
  assert.equal(new Set(CASES.map((c) => c.id)).size, CASES.length);
  assert.equal(new Set(CASES.map((c) => c.dx)).size, CASES.length);
  for (const d of Object.keys(DEPARTMENTS)) assert.equal(CASES.filter((c) => c.dept === d).length, 50, d);
  for (const c of CASES) {
    assert.ok(DEPARTMENTS[c.dept], c.id);
    assert.ok(['м', 'ж'].includes(c.sex) && c.age >= 18, c.id);
    for (const k of ['complaint', 'vitals', 'dx', 'why', 'about', 'tests', 'care']) assert.ok(c[k]?.length > 2, `${c.id}.${k}`);
    assert.ok(!c.complaint.toLowerCase().includes(c.dx.toLowerCase()), `${c.id}: диагноз в жалобах`);
  }
});
test('верные ответы дают очки и комбо, ошибка сбрасывает комбо и отнимает жизнь', () => {
  const s = new Shift('shift', calm);
  assert.equal(s.answer(s.current.dept).points, 150);
  s.next();
  assert.equal(s.answer(s.current.dept).points, 165);
  s.next();
  s.answer(CORE.find((d) => d !== s.current.dept));
  assert.deepEqual([s.combo, s.bestCombo, s.lives, s.score], [0, 2, 2, 315]);
});
test('во время разбора время стоит, повторный ответ не засчитывается', () => {
  const s = new Shift('shift', calm);
  s.answer(s.current.dept);
  s.tick(5);
  assert.equal(s.time, 90);
  assert.equal(s.answer(s.current.dept), null);
});
test('три ошибки заканчивают смену', () => {
  const s = new Shift('shift', calm);
  for (let i = 0; i < 3; i++) { s.answer('нет'); s.next(); }
  assert.deepEqual([s.phase, s.over], ['over', 'lives']);
});
test('срочный пациент не ждёт дольше отведённого', () => {
  const s = new Shift('shift', core.filter((c) => c.urgent));
  let e;
  for (let t = 0; t < RULES.urgentSeconds + 1 && e !== 'expired'; t += .5) e = s.tick(.5);
  assert.equal(e, 'expired');
  assert.equal(s.lives, 2);
  assert.equal(s.phase, 'review');
});
test('срочные идут впереди несрочных', () => {
  const s = new Shift('shift', core);
  for (let i = 0; i < 4; i++) s.arrive();
  const flags = s.queue.map((c) => +c.urgent);
  assert.deepEqual(flags, [...flags].sort((a, b) => b - a));
});
test('полная очередь теряет пациентов, а смена кончается', () => {
  const s = new Shift('shift', calm);
  const events = [];
  for (let i = 0; i < 200 && s.phase === 'play'; i++) events.push(s.tick(.5));
  assert.ok(events.includes('left'));
  assert.equal(s.phase, 'over');
  assert.ok(s.queue.length <= RULES.queueMax);
});
test('работа над ошибками проходит каждого по разу', () => {
  const s = new Shift('mistakes', core.slice(0, 3));
  while (s.phase !== 'over') { s.answer(s.current.dept); s.next(); }
  assert.deepEqual([s.log.length, s.over], [3, 'done']);
});
test('тренировка бесконечна и без жизней', () => {
  const s = new Shift('train', core);
  for (let i = 0; i < 120; i++) { s.answer('нет'); s.next(); }
  assert.deepEqual([s.phase, s.lives], ['play', RULES.lives]);
});
