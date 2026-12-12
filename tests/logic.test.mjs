// Run: node --test tests/   (Node 20+). No dependencies.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {StudyStore, validateBackup, defaultState, STORE_KEY, UNIT_IDS} from '../src/logic.mjs';

const DATA = JSON.parse(readFileSync(new URL('../src/data.json', import.meta.url), 'utf8'));
const memStorage = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), map: m}; };
const fresh = (storage = memStorage()) => new StudyStore(DATA, {storage});
const checkAll = st => { st.answer().checks = st.criteriaFor(st.current()).map(c => c.key); };

test('data: counts, unique ids, choice answers consistent', () => {
  assert.equal(DATA.cards.length, 215);
  assert.equal(DATA.questions.length, 60);
  assert.equal(new Set([...DATA.cards, ...DATA.questions].map(x => x.id)).size, 275);
  for (const q of DATA.questions) {
    assert.equal(new Set(q.criteria.map(c => c.key)).size, q.criteria.length);
    if (q.kind === 'choice') { assert.equal(q.choices.length, 4); assert.equal(q.choices[q.answerIndex], q.answer); }
  }
});

test('data: public file has no links or e-mail addresses', () => {
  const text = JSON.stringify(DATA);
  assert.ok(!/https?:\/\//i.test(text), 'no URLs in public data');
  assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(text), 'no e-mail addresses in public data');
});

test('mock: 18 choice + 12 writing, no duplicates, 3+2 per unit', () => {
  const v = fresh().makeMock();
  assert.equal(v.length, 30);
  assert.equal(new Set(v.map(x => x.id)).size, 30);
  assert.equal(v.filter(x => x.kind === 'choice').length, 18);
  for (const u of UNIT_IDS) assert.equal(v.filter(x => x.lesson === u).length, 5);
});

test('unrevealed writing cannot be marked fully correct', () => {
  const st = fresh();
  st.start([DATA.questions.find(x => x.kind === 'writing')], 'test');
  assert.equal(st.rate(3).ok, false);
  assert.equal(st.state.log.length, 0);
});

test('hint use can never earn grade 3, even with every check', () => {
  const st = fresh();
  st.start([DATA.cards[0]], 'hint');
  st.reveal(true);
  checkAll(st);
  assert.equal(st.rate(3).ok, false);
  assert.equal(st.state.log.length, 0);
  assert.ok(st.session);
  st.rate(2);
  assert.equal(st.state.log[0].grade, 2);
  assert.equal(st.state.log[0].assisted, true);
  assert.equal(st.masteredIds().size, 0);
});

test('meaning-direction mistake is reviewed in the same direction', () => {
  const st = fresh();
  st.start([DATA.cards[0]], 'mode', 'practice', 'meaning');
  st.reveal(false);
  st.rate(1);
  st.startReview();
  assert.equal(st.direction(), 'meaning');
  st.reveal(false);
  checkAll(st);
  st.rate(3);
  assert.equal(st.state.progress[DATA.cards[0].id + '|meaning'].lastGrade, 3);
  assert.equal(st.state.progress[DATA.cards[0].id + '|hanzi'], undefined);
});

test('audio-unavailable answers cannot earn full mastery', () => {
  const st = fresh();
  st.start([DATA.cards[0]], 'audio', 'practice', 'audio');
  st.reveal(false);
  st.markAudioUnavailable();
  checkAll(st);
  assert.equal(st.rate(3).ok, false);
  assert.equal(st.state.log.length, 0);
});

test('today drill keeps the original direction of due items and honours the goal', () => {
  const st = fresh();
  st.state.progress[DATA.cards[0].id + '|meaning'] = {seen: 1, due: 0, lastGrade: 1, streak: 0, level: 0};
  st.startToday();
  assert.equal(st.direction(), 'meaning');
  assert.equal(st.session.items.length, 18);
});

test('practice choice records right and wrong answers', () => {
  const st = fresh();
  const qs = DATA.questions.filter(q => q.kind === 'choice').slice(0, 2);
  st.start(qs, 'choice');
  st.select(qs[0].answerIndex); st.submitChoice(); st.advance();
  st.select((qs[1].answerIndex + 1) % 4); st.submitChoice(); st.advance();
  assert.deepEqual(st.state.log.map(l => l.grade), [3, 1]);
  assert.equal(st.session, null);
  assert.equal(st.state.lastResult.results.length, 2);
});

test('full 30-question mock: solve everything, then grade', () => {
  const st = fresh();
  assert.ok(st.startMock());
  while (st.session.type === 'mockSolve') {
    const q = st.current();
    if (q.kind === 'choice') { st.select(q.answerIndex); st.advance(); } else st.paperDone();
  }
  assert.equal(st.session.type, 'mockGrade');
  assert.equal(st.state.log.length, 0);
  while (st.session) {
    const q = st.current();
    if (q.kind === 'choice') st.advance(); else { checkAll(st); assert.ok(st.rate(3).ok); }
  }
  const r = st.state.lastResult;
  assert.equal(r.results.length, 30);
  assert.equal(r.results.filter(x => x.kind === 'choice' && x.grade === 3).length, 18);
  assert.equal(r.results.filter(x => x.kind === 'writing').length, 12);
  assert.equal(r.isMock, true);
});

test('skipped mock writing is graded as assisted (no full credit)', () => {
  const st = fresh();
  st.startMock();
  while (st.session.type === 'mockSolve') st.skip();
  while (st.session && st.current().kind === 'choice') st.advance();
  checkAll(st);
  assert.equal(st.rate(3).ok, false);
});

test('reload restores progress and the live session', () => {
  const storage = memStorage();
  const st = fresh(storage);
  st.start([DATA.cards[0], DATA.cards[1]], 'resume', 'practice', 'meaning');
  st.reveal(false);
  st.toggleCheck('pinyin', true);
  const again = fresh(storage);
  assert.equal(again.session.label, 'resume');
  assert.equal(again.direction(), 'meaning');
  assert.equal(again.answer().revealed, true);
  assert.deepEqual(again.answer().checks, ['pinyin']);
});

test('backup round trip keeps log, custom cards and session', () => {
  const st = fresh();
  const card = st.addCard({lesson: '문화', hanzi: '福', pinyin: 'fú', meaning: '복', source: '학습지'});
  st.start([card], 'custom');
  st.reveal(false); checkAll(st); st.rate(3);
  const restored = st.parseBackup(st.exportBackup());
  assert.equal(restored.log.length, 1);
  assert.equal(restored.customCards[0].hanzi, '福');
  const other = fresh();
  other.replaceState(restored);
  assert.equal(other.index.get(card.id).meaning, '복');
});

test('backup validation rejects duplicates and drops bad records', () => {
  assert.throws(() => validateBackup({...defaultState(), customCards: [{id: 'custom-1', lesson: '2', hanzi: '你好', meaning: '안녕'}, {id: 'custom-1', lesson: '2', hanzi: '再见', meaning: '잘 가'}]}, DATA));
  assert.throws(() => validateBackup({hello: 1}, DATA));
  const out = validateBackup({...defaultState(), progress: {'v2-001|invalid': {seen: 4, due: 0, lastGrade: 3, streak: 4}}}, DATA);
  assert.equal(Object.keys(out.progress).length, 0);
});

test('malformed saved session does not destroy valid records', () => {
  const storage = memStorage();
  const st = fresh(storage);
  st.start([DATA.cards[0]], 'x'); st.reveal(false); st.rate(1);
  const saved = JSON.parse(storage.getItem(STORE_KEY));
  saved.session = {items: 7};
  storage.setItem(STORE_KEY, JSON.stringify(saved));
  const again = fresh(storage);
  assert.equal(again.session, null);
  assert.equal(again.state.log.length, 1);
});

test('culture card without pinyin gets no impossible pinyin check', () => {
  const st = fresh();
  assert.equal(st.criteriaFor({hanzi: '概念', lesson: '문화', meaning: '개념'}, {direction: 'hanzi'}).length, 1);
});

test('deleting a custom card removes its progress and log', () => {
  const st = fresh();
  const card = st.addCard({lesson: '2', hanzi: '谢谢', pinyin: 'xièxie', meaning: '고마워'});
  st.start([card], 'del'); st.reveal(false); st.rate(1);
  st.deleteCard(card.id);
  assert.equal(st.state.customCards.length, 0);
  assert.equal(st.state.log.length, 0);
  assert.equal(Object.keys(st.state.progress).length, 0);
});

test('storage failure keeps the app usable', () => {
  const broken = {getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); }};
  const st = new StudyStore(DATA, {storage: broken});
  assert.equal(st.storageOkay, false);
  assert.ok(st.startToday());
  assert.equal(st.storageOkay, false);
});
