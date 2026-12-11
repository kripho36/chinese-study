// Pure study logic: no DOM, no React. Shared by the UI (app.mjs) and the Node tests.
export const STORE_KEY = 'chinese-study-room-v1';
export const UNIT_IDS = ['1', '2', '3', '4', '6', '7'];
export const DIRECTIONS = ['hanzi', 'meaning', 'audio'];
const MIN = 60000;
const DAY = 86400000;

export const UNIT = {
  '1': {name: '소리의 기본', cn: '声调与拼音', brief: '성모·운모·표기·성조 변화', tip: '기본 성조 표기와 실제 발음의 변화를 구분하세요. 성조를 지운 병음은 완성된 답이 아닙니다.'},
  '2': {name: '인사와 안부', cn: '你好！', brief: '상황에 맞는 인사와 대답', tip: '你好와 你好吗는 대답이 달라요. 감사·사과·배웅의 상황을 먼저 떠올려 보세요.'},
  '3': {name: '이름과 국적', cn: '你叫什么名字？', brief: '姓·叫·也·都·부정문', tip: '不都是와 都不是는 뜻이 다릅니다. 단어 뜻만 알지 말고 문장 전체를 바꿔 써 보세요.'},
  '4': {name: '가족과 직업', cn: '你哥哥做什么工作？', brief: '친족·양사·직업·장소', tip: '爷爷와 姥爷, 奶奶와 姥姥를 구별하세요. 직업을 물었을 때 장소로 답하지 않도록 주의하세요.'},
  '6': {name: '취미와 능력', cn: '你有什么爱好？', brief: '본문1 · 喜欢·想·会', tip: '踢足球와 打网球처럼 동사까지 한 묶음으로 기억하세요. 수업 복습 자료의 본문1 안내를 기준으로 정리했습니다.'},
  '7': {name: '음식과 경험', cn: '你吃过四川菜吗？', brief: '过·没…过·因为…所以…', tip: '경험을 부정할 때는 没…过를 씁니다. 请와 请客, 원인과 결과의 순서를 따로 점검하세요.'},
  '문화': {name: '해음문화', cn: '谐音文化', brief: '수업 학습지 확인 대기', tip: '해음문화 학습지 원문을 아직 확인하지 못했습니다. 일반적인 문화 상식을 이번 시험범위라고 단정해 넣지 않았습니다. 확인한 수업 내용을 내 카드로 추가할 수 있습니다.'},
};

export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const defaultState = () => ({version: 1, settings: {goal: 18, examDate: ''}, progress: {}, log: [], customCards: [], session: null, lastResult: null});
export const itemKind = item => (item?.hanzi ? 'card' : item?.kind);
const FAIL_LABEL = (item, key) => ({hanzi: item.lesson === '문화' ? '핵심 표현' : '간화자', pinyin: '병음·성조', meaning: '뜻', order: '어순', rule: item.skill === '성조' ? '성조' : '규칙'})[key];

/** Validates a parsed backup (or saved state). Throws on structurally invalid data; drops unknown records. */
export function validateBackup(data, DATA) {
  if (!data || data.version !== 1 || !Array.isArray(data.log) || !Array.isArray(data.customCards) || !data.progress || typeof data.progress !== 'object') throw Error('이 앱의 백업 파일이 아닙니다.');
  if (data.customCards.length > 1000 || data.log.length > 5000) throw Error('백업 데이터가 너무 큽니다.');
  const cardIds = new Set([...DATA.cards, ...DATA.questions].map(x => x.id));
  const cards = data.customCards.map(c => {
    if (typeof c?.id !== 'string' || !c.id.startsWith('custom-') || !UNIT[c.lesson] || typeof c.hanzi !== 'string' || !c.hanzi.trim() || typeof c.meaning !== 'string' || !c.meaning.trim()) throw Error('추가 카드 형식이 올바르지 않습니다.');
    if (c.id.length > 100 || cardIds.has(c.id)) throw Error('중복되거나 잘못된 카드 ID가 있습니다.');
    cardIds.add(c.id);
    return {id: c.id, lesson: c.lesson, hanzi: c.hanzi.slice(0, 160), pinyin: String(c.pinyin || '').slice(0, 300), meaning: c.meaning.slice(0, 600), sourceLabel: String(c.sourceLabel || '직접 추가한 수업 카드').slice(0, 180), custom: true};
  });
  const itemMap = new Map([...DATA.cards, ...DATA.questions, ...cards].map(x => [x.id, x]));
  const ids = new Set(itemMap.keys());
  const cleanFail = v => (Array.isArray(v) ? v.map(String).map(s => s.slice(0, 30)).slice(0, 10) : []);
  const progress = {};
  for (const [key, p] of Object.entries(data.progress)) {
    const [itemId, mode, ...rest] = key.split('|');
    const def = itemMap.get(itemId);
    if (!def || rest.length || !(def.hanzi ? DIRECTIONS : ['drill']).includes(mode) || !p || !Number.isFinite(p.seen) || !Number.isFinite(p.due) || ![1, 2, 3].includes(p.lastGrade)) continue;
    progress[key] = {seen: Math.max(0, Math.min(100000, p.seen)), streak: Math.max(0, Number(p.streak) || 0), level: Math.max(0, Math.min(4, Number(p.level) || 0)), lapses: Math.max(0, Number(p.lapses) || 0), due: p.due, lastGrade: p.lastGrade, lastAt: Number(p.lastAt) || 0, assisted: !!p.assisted, failKeys: cleanFail(p.failKeys)};
  }
  const log = data.log.filter(l => l && ids.has(l.id) && [1, 2, 3].includes(l.grade) && Number.isFinite(l.at)).map(l => ({id: l.id, key: String(l.key || l.id + '|hanzi'), lesson: String(l.lesson), kind: String(l.kind), skill: String(l.skill || '단어'), at: l.at, grade: l.grade, assisted: !!l.assisted, failKeys: cleanFail(l.failKeys), mode: String(l.mode || 'hanzi')}));
  let session = null;
  if (data.session) {
    const s = data.session;
    if (!['practice', 'mockSolve', 'mockGrade'].includes(s.type) || !Array.isArray(s.items) || !s.items.length || s.items.length > 200 || !s.items.every(id => ids.has(id)) || !Number.isInteger(s.index) || s.index < 0 || s.index >= s.items.length) throw Error('진행 중인 훈련 데이터가 올바르지 않습니다.');
    session = {type: s.type, label: String(s.label || '이어 풀기').slice(0, 150), direction: DIRECTIONS.includes(s.direction) ? s.direction : 'hanzi', directions: Array.isArray(s.directions) && s.directions.length === s.items.length ? s.directions.map(d => (DIRECTIONS.includes(d) ? d : 'hanzi')) : null, items: s.items, index: s.index, answers: {}, startedAt: Number(s.startedAt) || Date.now(), results: Array.isArray(s.results) ? s.results.map(r => log.find(x => x.id === r?.id && x.at === r?.at && x.grade === r?.grade)).filter(Boolean) : []};
    for (const [k, a] of Object.entries(s.answers || {})) {
      if (!/^\d+$/.test(k) || Number(k) >= s.items.length || !a || typeof a !== 'object') continue;
      session.answers[k] = {selected: Number.isInteger(a.selected) && a.selected >= 0 && a.selected < 4 ? a.selected : null, paperDone: !!a.paperDone, skipped: !!a.skipped, revealed: !!a.revealed, assisted: !!a.assisted, audioUnavailable: !!a.audioUnavailable, recorded: !!a.recorded, grade: [1, 2, 3].includes(a.grade) ? a.grade : null, checks: Array.isArray(a.checks) ? a.checks.filter(x => ['hanzi', 'pinyin', 'meaning', 'order', 'rule'].includes(x)) : []};
    }
  }
  return {version: 1, settings: {goal: Math.max(5, Math.min(30, Number(data.settings?.goal) || 18)), examDate: /^\d{4}-\d{2}-\d{2}$/.test(data.settings?.examDate || '') ? data.settings.examDate : ''}, progress, log, customCards: cards, session, lastResult: null};
}

/**
 * Study store. `storage` is a localStorage-like object (or null); `now` and `rand` are injectable for tests.
 * The UI subscribes with subscribe()/getVersion(); every mutation calls commit().
 */
export class StudyStore {
  constructor(DATA, {storage = null, now = () => Date.now(), rand = Math.random} = {}) {
    this.DATA = DATA;
    this.storage = storage;
    this.now = now;
    this.rand = rand;
    this.listeners = new Set();
    this.version = 0;
    this.storageOkay = !!storage;
    this.state = defaultState();
    try {
      const raw = storage?.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        try { this.state = validateBackup(parsed, DATA); } catch { this.state = validateBackup({...parsed, session: null}, DATA); }
      }
    } catch { this.storageOkay = false; }
    this.refreshIndex();
  }
  subscribe = fn => { this.listeners.add(fn); return () => this.listeners.delete(fn); };
  getVersion = () => this.version;
  commit() {
    try {
      if (!this.storage) throw Error('no storage');
      this.storage.setItem(STORE_KEY, JSON.stringify(this.state));
      this.storageOkay = true;
    } catch { this.storageOkay = false; }
    this.version++;
    this.listeners.forEach(fn => fn());
  }
  refreshIndex() { this.index = new Map([...this.DATA.cards, ...this.state.customCards, ...this.DATA.questions].map(x => [x.id, x])); }
  allCards() { return [...this.DATA.cards, ...this.state.customCards]; }
  recordKey(id, direction = 'hanzi') { return id + '|' + (itemKind(this.index.get(id)) === 'card' ? direction : 'drill'); }
  progressFor(id, direction = 'hanzi') { return this.state.progress[this.recordKey(id, direction)] || null; }
  knownEntries() { return Object.entries(this.state.progress).filter(([k]) => this.index.has(k.split('|')[0])); }
  dueEntries() { const t = this.now(); return this.knownEntries().filter(([, p]) => p.seen > 0 && p.due <= t); }
  weakEntries(filter = 'all') {
    return this.knownEntries()
      .filter(([, p]) => p.lastGrade < 3)
      .filter(([k, p]) => filter === 'all' || (p.failKeys || []).some(s => s.includes(filter)) || this.index.get(k.split('|')[0])?.skill === filter)
      .sort((a, b) => a[1].due - b[1].due);
  }
  todayCount() { const today = dateKey(new Date(this.now())); return this.state.log.filter(l => dateKey(new Date(l.at)) === today).length; }
  dayCounts(days = 7) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(this.now()); d.setDate(d.getDate() - i);
      const key = dateKey(d);
      out.push({date: d, key, count: this.state.log.filter(l => dateKey(new Date(l.at)) === key).length});
    }
    return out;
  }
  masteredIds() { return new Set(this.knownEntries().filter(([, p]) => p.streak >= 2).map(([k]) => k.split('|')[0])); }
  unitStats(u) {
    const ids = new Set([...this.allCards(), ...this.DATA.questions].filter(x => x.lesson === u).map(x => x.id));
    const mastered = [...this.masteredIds()].filter(id => ids.has(id)).length;
    return {total: ids.size, mastered, cards: this.allCards().filter(c => c.lesson === u).length, questions: this.DATA.questions.filter(q => q.lesson === u).length};
  }
  daysUntil() {
    if (!this.state.settings.examDate) return null;
    const n = new Date(this.now()); n.setHours(0, 0, 0, 0);
    return Math.round((new Date(this.state.settings.examDate + 'T00:00:00') - n) / DAY);
  }
  timeDue(ts) {
    const delta = ts - this.now();
    if (delta <= 0) return '지금 복습';
    if (delta < 3600000) return Math.ceil(delta / MIN) + '분 후';
    if (dateKey(new Date(ts)) === dateKey(new Date(this.now()))) return '오늘';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} 복습`;
  }

  // ----- session -----
  get session() { return this.state.session; }
  direction(s = this.state.session) { return s?.directions?.[s.index] || s?.direction || 'hanzi'; }
  current() { const s = this.state.session; return s ? this.index.get(s.items[s.index]) : null; }
  answer() { const s = this.state.session; if (!s) return null; return s.answers[s.index] || (s.answers[s.index] = {checks: []}); }
  isMock(s = this.state.session) { return !!s && s.type.startsWith('mock'); }
  criteriaFor(item, s = this.state.session) {
    if (item.hanzi) {
      const py = item.pinyin ? [{key: 'pinyin', label: '병음·성조', guide: '모든 음절의 철자와 성조·경성까지 맞았어요.'}] : [];
      if (this.direction(s) === 'meaning') return [...py, {key: 'meaning', label: '한국어 뜻', guide: '이 표현이 쓰이는 상황과 뜻을 설명할 수 있어요.'}];
      return [{key: 'hanzi', label: item.lesson === '문화' ? '핵심 표현' : '간화자', guide: '글자나 핵심 표현을 빠뜨리지 않고 또박또박 썼어요.'}, ...py];
    }
    return item.criteria?.length ? item.criteria : [{key: 'meaning', label: '핵심 내용', guide: '모범 예시의 핵심 내용을 빠짐없이 썼어요.'}];
  }
  checksComplete() { const item = this.current(), a = this.answer(); return !!item && this.criteriaFor(item).every(c => (a.checks || []).includes(c.key)); }
  /** True when this answer may not be recorded as a full, unassisted success. */
  isAssisted() { const a = this.answer(), s = this.state.session; return !!a && (!!a.assisted || !!a.audioUnavailable || (s?.type === 'mockGrade' && itemKind(this.current()) === 'writing' && !a.paperDone)); }
  canGradeGood() { return this.checksComplete() && !this.isAssisted(); }
  rank(items, direction = 'hanzi') {
    const t = this.now();
    const r = p => (!p ? 1 : p.due <= t ? 0 : p.lastGrade < 3 ? 2 : 3);
    return shuffle(items, this.rand).sort((a, b) => r(this.progressFor(a.id, direction)) - r(this.progressFor(b.id, direction)));
  }
  start(items, label, type = 'practice', direction = 'hanzi', directions = null) {
    if (!items.length) return false;
    this.state.session = {type, label, direction, directions, items: items.map(x => x.id), index: 0, answers: {}, startedAt: this.now(), results: []};
    this.state.lastResult = null;
    this.commit();
    return true;
  }
  buildToday() {
    const due = this.dueEntries().slice(0, 6).map(([k]) => ({item: this.index.get(k.split('|')[0]), direction: k.split('|')[1] === 'drill' ? 'hanzi' : k.split('|')[1]}));
    const Q = this.DATA.questions;
    const fresh = [
      ...shuffle([...this.rank(this.allCards()).slice(0, 10), ...this.rank(Q.filter(q => q.kind === 'writing')).slice(0, 4), ...this.rank(Q.filter(q => q.kind === 'choice')).slice(0, 4)], this.rand),
      ...this.rank([...this.allCards(), ...Q]),
    ].map(item => ({item, direction: 'hanzi'}));
    const seen = new Set();
    return [...due, ...fresh].filter(x => x.item && !seen.has(this.recordKey(x.item.id, x.direction)) && seen.add(this.recordKey(x.item.id, x.direction))).slice(0, this.state.settings.goal);
  }
  startToday() { const c = this.buildToday(); return this.start(c.map(x => x.item), '오늘의 종이 훈련', 'practice', 'hanzi', c.map(x => x.direction)); }
  startUnit(kind, unit, direction = 'hanzi') {
    const pool = kind === 'cards' ? this.allCards().filter(c => c.lesson === unit) : this.DATA.questions.filter(q => q.lesson === unit && q.kind === kind);
    const dir = kind === 'cards' ? direction : 'hanzi';
    const name = kind === 'cards' ? '단어 회상' : kind === 'choice' ? '개념 확인' : '서술형 쓰기';
    return this.start(this.rank(pool, dir).slice(0, kind === 'cards' ? 15 : 10), `${unit === '문화' ? '해음문화' : unit + '과'} · ${name}`, 'practice', dir);
  }
  startReview(filter = 'all') {
    const entries = this.weakEntries(filter).slice(0, 20);
    return this.start(entries.map(([k]) => this.index.get(k.split('|')[0])), '오답 다시 쓰기', 'practice', 'hanzi', entries.map(([k]) => (k.split('|')[1] === 'drill' ? 'hanzi' : k.split('|')[1])));
  }
  startOne(key) {
    const [id, dir] = key.split('|');
    const item = this.index.get(id);
    return !!item && this.start([item], '한 항목 다시 쓰기', 'practice', dir === 'drill' || !dir ? 'hanzi' : dir);
  }
  makeMock() {
    const Q = this.DATA.questions;
    return [
      ...UNIT_IDS.flatMap(u => shuffle(Q.filter(q => q.lesson === u && q.kind === 'choice'), this.rand).slice(0, 3)),
      ...UNIT_IDS.flatMap(u => shuffle(Q.filter(q => q.lesson === u && q.kind === 'writing'), this.rand).slice(0, 2)),
    ];
  }
  startMock() {
    const items = this.makeMock();
    if (items.length !== 30 || items.filter(q => q.kind === 'choice').length !== 18) return false;
    return this.start(items, '실전형 30문항', 'mockSolve');
  }
  pause() { this.commit(); }
  discardSession() { this.state.session = null; this.commit(); }

  // ----- answering -----
  select(i) { const a = this.answer(); if (!a || a.revealed) return; a.selected = i; this.commit(); }
  toggleCheck(key, on) {
    const a = this.answer(); if (!a) return;
    a.checks = a.checks || [];
    if (on && !a.checks.includes(key)) a.checks.push(key);
    if (!on) a.checks = a.checks.filter(x => x !== key);
    this.commit();
  }
  checkAll() { const a = this.answer(); a.checks = this.criteriaFor(this.current()).map(c => c.key); this.commit(); }
  reveal(assisted = false) { const a = this.answer(); a.revealed = true; a.assisted = assisted || !!a.assisted; this.commit(); }
  markAudioUnavailable() { const a = this.answer(); if (a) { a.audioUnavailable = true; this.commit(); } }
  record(item, grade, assisted = false, checks = []) {
    const s = this.state.session, a = this.answer();
    if (!s || a.recorded) return null;
    const key = this.recordKey(item.id, this.direction(s));
    const old = this.state.progress[key] || {seen: 0, streak: 0, level: 0, lapses: 0};
    if (assisted && grade === 3) grade = 2;
    const level = grade === 3 ? Math.min(4, old.level + 1) : grade === 2 ? Math.min(old.level, 1) : 0;
    const interval = grade === 1 ? 10 * MIN : grade === 2 ? DAY : [1, 1, 3, 7, 14][level] * DAY;
    let failKeys = this.criteriaFor(item, s).filter(c => !checks.includes(c.key)).map(c => FAIL_LABEL(item, c.key) || c.label);
    if (item.kind === 'choice') failKeys = grade < 3 ? [item.skill || '개념'] : [];
    if (assisted && !failKeys.length) failKeys.push('힌트 사용');
    const t = this.now();
    this.state.progress[key] = {seen: old.seen + 1, streak: grade === 3 ? old.streak + 1 : 0, level, lapses: (old.lapses || 0) + (grade === 1 ? 1 : 0), due: t + interval, lastGrade: grade, lastAt: t, failKeys, assisted};
    const rec = {id: item.id, key, lesson: item.lesson, kind: itemKind(item), skill: item.skill || '단어', at: t, grade, assisted, failKeys, mode: this.direction(s)};
    this.state.log.push(rec);
    this.state.log = this.state.log.slice(-5000);
    s.results.push(rec);
    a.recorded = true;
    a.grade = grade;
    return rec;
  }
  /** Practice-mode choice: reveal and record immediately. */
  submitChoice() {
    const item = this.current(), a = this.answer();
    if (a.selected == null) return false;
    a.revealed = true;
    this.record(item, a.selected === item.answerIndex ? 3 : 1);
    this.commit();
    return true;
  }
  /** Returns {ok, message, finished, switchedToGrade}. */
  advance() {
    const s = this.state.session; if (!s) return {ok: false};
    const item = this.current(), a = this.answer();
    if (s.type === 'mockSolve') {
      if (item.kind === 'choice' && a.selected == null && !a.skipped) return {ok: false, message: '답을 고르거나 모르는 문제로 넘겨 주세요.'};
      if (item.kind === 'writing' && !a.paperDone && !a.skipped) return {ok: false, message: '종이에 풀었다면 쓰기 완료를 눌러 주세요.'};
    } else if (!a.recorded) {
      if (item.kind === 'choice') this.record(item, a.selected === item.answerIndex ? 3 : 1);
      else return {ok: false, message: '자기채점을 먼저 골라 주세요.'};
    }
    if (s.index === s.items.length - 1) {
      if (s.type === 'mockSolve') { s.type = 'mockGrade'; s.index = 0; this.commit(); return {ok: true, switchedToGrade: true}; }
      this.finish();
      return {ok: true, finished: true};
    }
    s.index++;
    this.commit();
    return {ok: true};
  }
  paperDone() { this.answer().paperDone = true; return this.advance(); }
  skip() { const a = this.answer(); a.skipped = true; a.selected = null; a.paperDone = false; return this.advance(); }
  rate(grade) {
    const item = this.current(), a = this.answer();
    const assisted = this.isAssisted();
    if (grade === 3 && !this.canGradeGood()) return {ok: false, message: '모든 채점 항목을 확인하고, 힌트 없이 쓴 답만 정확한 답으로 기록해 주세요.'};
    this.record(item, grade, assisted, a.checks || []);
    return this.advance();
  }
  finish() {
    const s = this.state.session;
    this.state.lastResult = {label: s.label, isMock: this.isMock(s), results: s.results, items: s.items, startedAt: s.startedAt, finishedAt: this.now()};
    this.state.session = null;
    this.commit();
  }

  // ----- settings, cards, backup -----
  saveSettings({goal, examDate}) {
    this.state.settings.goal = Math.max(5, Math.min(30, Number(goal) || 18));
    this.state.settings.examDate = /^\d{4}-\d{2}-\d{2}$/.test(examDate || '') ? examDate : '';
    this.commit();
  }
  addCard({lesson, hanzi, pinyin, meaning, source}) {
    if (!UNIT[lesson] || !String(hanzi || '').trim() || !String(meaning || '').trim()) return null;
    const card = {id: 'custom-' + this.now() + '-' + Math.floor(this.rand() * 1e6).toString(36), lesson, hanzi: String(hanzi).trim().slice(0, 160), pinyin: String(pinyin || '').trim().slice(0, 300), meaning: String(meaning).trim().slice(0, 600), sourceLabel: String(source || '').trim().slice(0, 180) || '직접 추가한 수업 카드', custom: true};
    this.state.customCards.push(card);
    this.refreshIndex();
    this.commit();
    return card;
  }
  deleteCard(id) {
    if (!id.startsWith('custom-')) return;
    this.state.customCards = this.state.customCards.filter(c => c.id !== id);
    for (const k of Object.keys(this.state.progress)) if (k.startsWith(id + '|')) delete this.state.progress[k];
    this.state.log = this.state.log.filter(l => l.id !== id);
    if (this.state.session?.items.includes(id)) this.state.session = null;
    this.refreshIndex();
    this.commit();
  }
  exportBackup() { return JSON.stringify({...this.state, exportedAt: new Date(this.now()).toISOString(), app: '중국어 연습실'}, null, 2); }
  parseBackup(text) { return validateBackup(JSON.parse(text), this.DATA); }
  replaceState(next) { this.state = next; this.refreshIndex(); this.commit(); }
  resetProgress() { this.state.progress = {}; this.state.log = []; this.state.session = null; this.state.lastResult = null; this.commit(); }
}
