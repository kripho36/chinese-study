// 중국어 연습실 - mobile-first UI built with Astryx (Meta's React design system), React 19 and htm (no JSX build step).
import * as React from 'react';
import {createRoot} from 'react-dom/client';
import htm from 'htm';
import {
  Theme, Button, IconButton, Card, ClickableCard, Heading, Text, Badge, ProgressBar,
  SegmentedControl, SegmentedControlItem, Banner, EmptyState, Collapsible, TextInput, TextArea,
  NumberInput, DateInput, CheckboxInput, Dialog, DialogHeader, AlertDialog, useToast,
  VStack, HStack, Divider, Icon, Selector, InternationalizationProvider, LayerProvider,
} from '@astryxdesign/core';
import {matchaTheme} from '@astryxdesign/theme-matcha';
import koKR from '@astryxdesign/core/locales/ko-KR';
import {
  House, BookOpen, RotateCcw, ClipboardList, Settings, Volume2, Printer, Plus, Download, Upload,
  X, ChevronRight, Check, Share, Trash2, PencilLine, Smartphone,
} from 'lucide-react';
import {StudyStore, UNIT, UNIT_IDS, dateKey, itemKind} from './logic.mjs';
import DATA from './data.mjs';

const {useState, useEffect, useRef, useSyncExternalStore} = React;
const html = htm.bind(React.createElement);
const ic = (C, size = 'sm') => html`<${Icon} icon=${C} size=${size} />`;
const ALL_UNITS = [...UNIT_IDS, '문화'];
const CARD_STYLE = {borderRadius: 'var(--radius-container)'};
const unitName = u => (u === '문화' ? '해음문화' : u + '과');
const CJK = /[\u3400-\u9fff]/;

// ---------- storage + store ----------
let storage = null;
try { storage = window.localStorage; storage.getItem('probe'); } catch { storage = null; }
const store = new StudyStore(DATA, {storage});
try { navigator.storage?.persist?.(); } catch { /* best effort */ }
const flag = {
  get: k => { try { return storage?.getItem(k); } catch { return null; } },
  set: (k, v) => { try { storage?.setItem(k, v); } catch { /* ignore */ } },
};

// ---------- install (PWA) state ----------
const install = {prompt: null, listeners: new Set(), v: 0};
const installNotify = () => { install.v++; install.listeners.forEach(f => f()); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install.prompt = e; installNotify(); });
addEventListener('appinstalled', () => { install.prompt = null; installNotify(); });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const useInstall = () => useSyncExternalStore(f => { install.listeners.add(f); return () => install.listeners.delete(f); }, () => install.v);

// ---------- speech ----------
const speechOk = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const ZH_NAME = /chinese|mandarin|中文|普通话|普通話|國語|国语|tingting|婷婷|huihui|xiaoxiao|xiaoyi|yaoyao|kangkang|yunxi|yunyang|meijia/i;
const isZhVoice = v => /^(zh|cmn)([-_]|$)/i.test(v.lang) || (ZH_NAME.test(v.name) && !/^yue|[-_]HK/i.test(v.lang));
/** Prefer Mainland Mandarin; avoid Cantonese if anything else exists. */
function findZhVoice(voices) {
  const zh = voices.filter(isZhVoice);
  return zh.find(v => /[-_](CN|SG|Hans)/i.test(v.lang)) || zh.find(v => !/HK|yue/i.test(v.lang + v.name)) || zh[0] || null;
}
const PLATFORM = (() => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh/.test(ua)) return 'mac';
  return 'other';
})();
const VOICE_HELP = {
  ios: ['설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성으로 가기', '중국어(중국 본토)에서 음성 하나(예: Tingting)를 내려받기', '이 앱을 완전히 닫았다가 다시 열기'],
  android: ['설정에서 "텍스트 음성 변환" 또는 "글자 읽어주기"를 검색', '기본 엔진을 Google로 두고 톱니바퀴 → 음성 데이터 설치 → 중국어 내려받기', '이 앱을 완전히 닫았다가 다시 열기'],
  windows: ['가장 빠른 방법: 이 주소를 Microsoft Edge나 Chrome으로 열기 (인터넷이 연결돼 있으면 중국어 음성이 들어 있어요)', '또는 Windows 설정 → 시간 및 언어 → 음성 → 음성 추가 → 중국어(간체, 중국) 설치', '설치했다면 브라우저를 완전히 닫았다가 다시 열기'],
  mac: ['시스템 설정 → 손쉬운 사용 → 읽기 및 말하기 → 시스템 음성 → 음성 관리', '중국어(중국 본토) 음성 내려받기', '브라우저를 다시 열기'],
  other: ['기기 설정의 텍스트 음성 변환(TTS)에서 중국어 음성 추가', '브라우저를 다시 열기'],
};
const VOICE_TIP = {
  ios: '설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 중국어에서 받을 수 있어요',
  android: '설정 → 텍스트 음성 변환 → 음성 데이터 설치 → 중국어에서 받을 수 있어요',
  windows: 'Edge나 Chrome으로 열면 바로 들려요',
  mac: '시스템 설정 → 손쉬운 사용 → 읽기 및 말하기에서 받을 수 있어요',
  other: '기기의 TTS 설정에서 중국어를 추가해 주세요',
};
const voiceStore = {v: 0, listeners: new Set()};
if (speechOk()) {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.('voiceschanged', () => { voiceStore.v++; voiceStore.listeners.forEach(f => f()); });
}
const useVoiceVersion = () => useSyncExternalStore(f => { voiceStore.listeners.add(f); return () => voiceStore.listeners.delete(f); }, () => voiceStore.v);
/** Returns 'ok' | 'unsupported' | 'novoice'. */
function speak(text) {
  if (!speechOk()) return 'unsupported';
  const voices = speechSynthesis.getVoices();
  const voice = findZhVoice(voices);
  if (!voice && voices.length) return 'novoice';
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'zh-CN';
  u.rate = 0.8;
  speechSynthesis.speak(u);
  return 'ok';
}
function VoiceStatus() {
  useVoiceVersion();
  if (!speechOk()) return html`<${Text} color="secondary">이 브라우저는 음성 읽기를 지원하지 않아요.<//>`;
  const voices = speechSynthesis.getVoices();
  const zh = findZhVoice(voices);
  if (zh) return html`<${Text}>이 기기에서 찾은 중국어 음성: <b>${zh.name}</b><//>`;
  const langs = [...new Set(voices.map(v => v.lang))].slice(0, 5).join(', ');
  return html`
    <${Banner} status="warning" title="이 기기에서 중국어 음성을 못 찾았어요" collapsible=${false}
      description=${voices.length ? `지금 있는 음성: ${voices.length}개 (${langs})` : '음성 목록이 비어 있어요.'} />
    <ol class="voice-steps">${VOICE_HELP[PLATFORM].map(s => html`<li key=${s}>${s}</li>`)}</ol>`;
}

// ---------- hash routing (Android back button works) ----------
const parseHash = () => {
  const [route = '', arg = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return {route: route || 'home', arg: decodeURIComponent(arg)};
};
function go(path = '', replace = false) {
  const url = '#/' + path;
  if (replace) { history.replaceState(null, '', url); dispatchEvent(new HashChangeEvent('hashchange')); } else location.hash = url;
}
function useHashRoute() {
  const [r, setR] = useState(parseHash);
  useEffect(() => { const f = () => setR(parseHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}

// ---------- small helpers ----------
const TABS = [
  {id: 'home', path: '', label: '오늘', icon: House},
  {id: 'units', path: 'units', label: '과별', icon: BookOpen},
  {id: 'review', path: 'review', label: '오답', icon: RotateCcw},
  {id: 'mock', path: 'mock', label: '실전', icon: ClipboardList},
  {id: 'settings', path: 'settings', label: '설정', icon: Settings},
];
const zh = (text, cls = '') => html`<span class=${'hz ' + cls} lang="zh-CN">${text}</span>`;
const maybeZh = (text, cls = '') => (CJK.test(text || '') ? zh(text, cls) : html`<span class=${cls}>${text}</span>`);
function download(content, name, type) {
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {href: url, download: name});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function ddayLabel() {
  const d = store.daysUntil();
  if (d == null) return null;
  return d > 0 ? `D-${d}` : d === 0 ? 'D-DAY' : '시험 끝';
}

// ======================================================================
function App() {
  useSyncExternalStore(store.subscribe, store.getVersion);
  const {route, arg} = useHashRoute();
  const showToast = useToast();
  const [ui, setUi] = useState({direction: 'hanzi', reviewFilter: 'all', search: ''});
  const [confirm, setConfirm] = useState(null);
  const [adding, setAdding] = useState(null);
  const s = store.session;

  useEffect(() => {
    if (route === 'session' && !s) go('', true);
    if (route === 'result' && !store.state.lastResult) go('', true);
  }, [route, s]);
  useEffect(() => { window.scrollTo(0, 0); }, [route, arg, s?.index, s?.type]);

  const say = (body, type = 'info') => showToast({body, type, isAutoHide: true, autoHideDuration: 3500});
  const launch = (fn, emptyMsg = '이 범위에 준비된 항목이 없어요.') => {
    const run = () => { if (fn()) go('session'); else say(emptyMsg); };
    if (store.session) setConfirm({title: '새 훈련을 시작할까요?', description: '하던 훈련은 새 훈련으로 바뀌어요. 이미 채점한 학습 기록은 그대로 남아요.', actionLabel: '새 훈련 시작', actionVariant: 'primary', onAction: run});
    else run();
  };
  const speakItem = item => {
    const r = speak(item.hanzi || item.answer || '');
    if (r === 'ok') return true;
    say(r === 'unsupported' ? '이 브라우저는 음성 읽기를 지원하지 않아요.' : `이 기기에 중국어 음성이 없어요. ${VOICE_TIP[PLATFORM]}. 자세한 방법은 설정 탭에 있어요.`, 'error');
    if (store.session && store.direction() === 'audio') store.markAudioUnavailable();
    return false;
  };
  const ctx = {ui, setUi, launch, say, setConfirm, speakItem, openAdd: unit => setAdding({unit: unit || 'none'})};

  const inSession = route === 'session' && !!s;
  const active = route === 'unit' ? 'units' : route === 'result' ? 'home' : route;
  let view;
  if (inSession) view = html`<${SessionView} ctx=${ctx} />`;
  else if (route === 'result' && store.state.lastResult) view = html`<${ResultView} ctx=${ctx} />`;
  else if (route === 'units') view = html`<${UnitsView} ctx=${ctx} />`;
  else if (route === 'unit' && UNIT[arg]) view = html`<${UnitView} ctx=${ctx} u=${arg} />`;
  else if (route === 'review') view = html`<${ReviewView} ctx=${ctx} />`;
  else if (route === 'mock') view = html`<${MockView} ctx=${ctx} />`;
  else if (route === 'settings') view = html`<${SettingsView} ctx=${ctx} />`;
  else view = html`<${HomeView} ctx=${ctx} />`;

  const dueN = store.dueEntries().length;
  const dday = ddayLabel();
  return html`
    <div class=${'app' + (inSession ? ' in-session' : '')}>
      ${inSession ? null : html`
        <header class="topbar">
          <a class="brand" href="#/" aria-label="중국어 연습실 홈">
            <span class="brand-mark" lang="zh-CN" aria-hidden="true">习</span>
            <span class="brand-text"><b>중국어 연습실</b><small>쓰고 · 확인하고 · 다시</small></span>
          </a>
          ${dday ? html`<${Badge} label=${dday} variant="success" />` : null}
        </header>`}
      <main class="content" id="main">
        ${!store.storageOkay ? html`<div class="gap-b"><${Banner} status="warning" title="자동 저장을 쓸 수 없어요" description="이 브라우저에서는 기록이 저장되지 않아요. 설정에서 백업 파일을 저장해 주세요." collapsible=${false} /></div>` : null}
        ${view}
      </main>
      ${inSession ? null : html`
        <nav class="tabbar" aria-label="주 메뉴">
          ${TABS.map(t => html`
            <a key=${t.id} class="tab" href=${'#/' + t.path} aria-current=${active === t.id ? 'page' : undefined}>
              <span class="tab-icon"><${t.icon} size=${22} strokeWidth=${active === t.id ? 2.4 : 1.9} aria-hidden="true" />
                ${t.id === 'review' && dueN ? html`<span class="tab-dot" aria-label=${'복습 ' + dueN + '개'}>${dueN > 99 ? '99+' : dueN}</span>` : null}
              </span>
              <span class="tab-label">${t.label}</span>
            </a>`)}
        </nav>`}
      ${confirm ? html`<${AlertDialog} isOpen=${true} onOpenChange=${o => { if (!o) setConfirm(null); }}
          title=${confirm.title} description=${confirm.description} actionLabel=${confirm.actionLabel}
          actionVariant=${confirm.actionVariant || 'destructive'} cancelLabel="취소"
          onAction=${() => { const f = confirm.onAction; setConfirm(null); f(); }} />` : null}
      ${adding ? html`<${AddCardDialog} unit=${adding.unit} onClose=${() => setAdding(null)} say=${say} />` : null}
    </div>`;
}

// ---------- HOME ----------
function HomeView({ctx}) {
  useInstall();
  const st = store.state;
  const days = store.dayCounts(7);
  const today = store.todayCount();
  const [hideInstall, setHideInstall] = useState(() => flag.get('csr-install-hint') === 'off');
  const showInstall = !hideInstall && !isStandalone();
  return html`
    <${VStack} gap=${4}>
      <${ResumeCard} />
      <section class="hero">
        <${Text} type="supporting" color="secondary">${new Date().toLocaleDateString('ko-KR', {month: 'long', day: 'numeric', weekday: 'long'})}<//>
        <${Heading} level=${1}>아는 단어를,<br />쓸 수 있는 문장으로.<//>
        <${Text} color="secondary">종이와 펜을 준비하세요. 먼저 떠올려 쓰고, 정답은 그다음에 확인해요.<//>
        <div class="hero-cta">
          <${Button} variant="primary" size="lg" label="오늘 훈련 시작" icon=${ic(PencilLine)} className="w-full"
            onClick=${() => ctx.launch(() => store.startToday())} />
        </div>
        <${Text} type="supporting" color="secondary">약 20분 · 최대 ${st.settings.goal}개 · 속도보다 정확도<//>
      </section>

      <div class="stats">
        <div class="stat"><span class="stat-label">오늘 점검</span><b>${today}<small> / ${st.settings.goal}</small></b></div>
        <div class="stat"><span class="stat-label">복습할 때</span><b>${store.dueEntries().length}</b></div>
        <div class="stat"><span class="stat-label">2번 연속 정확</span><b>${store.masteredIds().size}</b></div>
      </div>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <div>
            <${Heading} level=${2}>지난 7일<//>
            <${Text} type="supporting" color="secondary">틀린 답은 10분 뒤, 헷갈린 답은 다음 날 다시 나와요<//>
          </div>
          <div class="week">
            ${days.map((d, i) => html`
              <div key=${d.key} class="day">
                <span class="day-name">${'일월화수목금토'[d.date.getDay()]}</span>
                <span class=${'day-dot' + (d.count ? ' on' : '') + (i === 6 ? ' today' : '')} title=${d.key + ' ' + d.count + '개'}>${d.count || '·'}</span>
              </div>`)}
          </div>
        <//>
      <//>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${2}>
          <${Heading} level=${2}>이번 기말고사 구성<//>
          <div class="row"><span>선택형 · 개념과 함정 구별</span><b>18문항</b></div>
          <div class="row"><span>서술형 · 직접 쓰고 설명하기</span><b>12문항</b></div>
          <div class="row"><span>준비된 카드 / 새 연습문항</span><b>${store.allCards().length} / ${DATA.questions.length}</b></div>
          <${Text} type="supporting" color="secondary">범위: ${DATA.meta.scope}. 배점은 아직 공지되지 않았어요.<//>
        <//>
      <//>

      ${showInstall ? html`
        <${Banner} status="info" title="폰 홈 화면에 추가하면 앱처럼 열려요"
          description=${isIOS() ? 'Safari 아래쪽 공유 버튼 → 홈 화면에 추가. 한 번 열어 두면 인터넷 없이도 돼요.' : install.prompt ? '아래 버튼을 누르면 바로 설치돼요. 설치 후에는 인터넷 없이도 열려요.' : 'Chrome 메뉴(⋮) → 홈 화면에 추가 또는 앱 설치. 설치 후에는 인터넷 없이도 열려요.'}
          isDismissable onDismiss=${() => { flag.set('csr-install-hint', 'off'); setHideInstall(true); }} dismissLabel="닫기"
          endContent=${install.prompt ? html`<${Button} size="sm" variant="primary" label="설치" onClick=${() => install.prompt.prompt()} />` : null}
          collapsible=${false} />` : null}

      <${CultureNotice} />
    <//>`;
}

function ResumeCard() {
  const s = store.session;
  if (!s) return null;
  return html`
    <div class="resume">
      <div><b>하던 훈련이 남아 있어요</b><small>${s.label} · ${s.type === 'mockGrade' ? '채점 ' : ''}${s.index + 1}/${s.items.length}</small></div>
      <${Button} variant="primary" size="sm" label="이어 풀기" onClick=${() => go('session')} />
    </div>`;
}

function CultureNotice() {
  return html`<${Banner} status="warning" title="해음문화는 아직 수업 자료 확인이 필요해요"
    description="학습지 원문을 찾지 못해 일반 상식으로 채우지 않았어요. 교재·학습지와 함께 쓰고, 확인한 내용은 '내 카드 추가'로 넣어 주세요."
    collapsible=${false} />`;
}

// ---------- UNITS ----------
function UnitsView({ctx}) {
  return html`
    <${VStack} gap=${4}>
      <${HStack} justify="between" vAlign="center" gap=${2}>
        <div><${Heading} level=${1}>과별 훈련<//><${Text} color="secondary">단어 회상 · 개념 확인 · 서술형 쓰기<//></div>
        <div class="no-shrink"><${Button} variant="secondary" size="sm" label="추가" icon=${ic(Plus)} onClick=${() => ctx.openAdd()} /></div>
      <//>
      <div class="unit-list">
        ${ALL_UNITS.map(u => {
          const st = store.unitStats(u);
          const pct = st.total ? Math.round(st.mastered / st.total * 100) : 0;
          return html`
            <${ClickableCard} key=${u} label=${unitName(u) + ' ' + UNIT[u].name} onClick=${() => go('unit/' + encodeURIComponent(u))} padding=${4}>
              <div class="unit-tile">
                <div class="unit-no">${u === '문화' ? '文' : u}</div>
                <div class="unit-body">
                  <span class="unit-cn" lang="zh-CN">${UNIT[u].cn}</span>
                  <b>${UNIT[u].name}</b>
                  <small>${u === '문화' ? '수업 자료 확인 대기' : `카드 ${st.cards} · 연습 ${st.questions} · 반복 정답 ${pct}%`}</small>
                  <div class="mini-bar" aria-hidden="true"><span style=${{width: pct + '%'}}></span></div>
                </div>
                <${ChevronRight} size=${20} aria-hidden="true" class="chev" />
              </div>
            <//>`;
        })}
      </div>
      <${Text} type="supporting" color="secondary">진도 막대는 준비된 항목 중 두 번 연속 정확히 맞힌 비율이에요. 교재 진도나 실제 실력을 뜻하지 않아요.<//>
    <//>`;
}

function UnitView({ctx, u}) {
  const unit = UNIT[u];
  const cards = store.allCards().filter(c => c.lesson === u);
  const qs = DATA.questions.filter(q => q.lesson === u);
  const q = ctx.ui.search.trim().toLowerCase();
  const shown = cards.filter(c => !q || `${c.hanzi} ${c.pinyin} ${c.meaning}`.toLowerCase().includes(q));
  const setDir = v => ctx.setUi({...ctx.ui, direction: v});
  return html`
    <${VStack} gap=${4}>
      <div><${Button} variant="ghost" size="sm" label="← 과별 훈련" onClick=${() => go('units')} /></div>
      <div>
        <${Text} type="supporting" color="secondary">${u === '문화' ? 'CULTURE' : 'LESSON 0' + u}<//>
        <${Heading} level=${1}>${unit.name}<//>
        <div class="unit-hero-cn" lang="zh-CN">${unit.cn}</div>
      </div>
      <div class="tip">${unit.tip}</div>
      ${u === '문화' ? html`<${CultureNotice} />` : null}

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>단어 떠올리기<//>
          <${SegmentedControl} label="회상 방향" value=${ctx.ui.direction} onChange=${setDir} layout="fill" size="md">
            <${SegmentedControlItem} value="hanzi" label="뜻→중국어" />
            <${SegmentedControlItem} value="meaning" label="중국어→뜻" />
            <${SegmentedControlItem} value="audio" label="듣고 쓰기" />
          <//>
          <${Text} type="supporting" color="secondary">${ctx.ui.direction === 'audio' ? '기기의 중국어 합성 음성을 써요. 선생님 녹음이나 듣기 시험 재현이 아니에요.' : '최대 15개. 모르는 답은 정답을 본 뒤 복습 목록에 남겨요.'}<//>
          ${cards.length
            ? html`<${Button} variant="primary" label="회상 훈련 시작" className="w-full" onClick=${() => ctx.launch(() => store.startUnit('cards', u, ctx.ui.direction))} />`
            : html`<${Button} variant="secondary" label="내 카드 추가" icon=${ic(Plus)} className="w-full" onClick=${() => ctx.openAdd(u)} />`}
        <//>
      <//>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>문장과 출제 포인트<//>
          <${Text} type="supporting" color="secondary">기출 유형을 참고해 새로 만든 연습문항이에요. 실제 시험 문제나 교사 공식 정답이 아니에요.<//>
          ${qs.length ? html`
            <div class="btn-grid">
              <${Button} variant="secondary" label="개념 확인 (선택형)" onClick=${() => ctx.launch(() => store.startUnit('choice', u))} />
              <${Button} variant="primary" label="서술형 쓰기" onClick=${() => ctx.launch(() => store.startUnit('writing', u))} />
            </div>` : html`<${Text} color="secondary">확인된 수업 자료를 추가한 뒤 연습하세요.<//>`}
        <//>
      <//>

      <${HStack} justify="between" vAlign="center">
        <${Heading} level=${2}>단어와 표현 ${cards.length}개<//>
        <div class="no-shrink"><${Button} variant="ghost" size="sm" label="추가" icon=${ic(Plus)} onClick=${() => ctx.openAdd(u)} /></div>
      <//>
      ${cards.length ? html`
        <${TextInput} label="단어 찾기" isLabelHidden type="search" placeholder="중국어, 병음, 뜻으로 찾기" value=${ctx.ui.search}
          onChange=${v => ctx.setUi({...ctx.ui, search: v})} hasClear />
        <ul class="words">
          ${shown.map(c => html`
            <li key=${c.id} class="word">
              <button type="button" class="word-main" onClick=${() => ctx.speakItem(c)} aria-label=${c.hanzi + ' 듣기'}>
                <span class="word-hz" lang="zh-CN">${c.hanzi}</span>
                <span class="word-py">${c.pinyin}</span>
                <span class="word-mean">${c.meaning}</span>
                ${c.custom ? html`<span class="word-tag">직접 추가</span>` : null}
              </button>
              <span class="word-actions">
                <span class="say-icon" aria-hidden="true"><${Volume2} size=${18} /></span>
                ${c.custom ? html`<${IconButton} label=${c.hanzi + ' 삭제'} variant="ghost" size="sm" icon=${ic(Trash2)}
                  onClick=${() => ctx.setConfirm({title: '이 카드를 지울까요?', description: `「${c.hanzi}」 카드와 그 학습 기록이 지워져요.`, actionLabel: '삭제', onAction: () => { store.deleteCard(c.id); ctx.say('카드를 지웠어요.'); }})} />` : null}
              </span>
            </li>`)}
          ${!shown.length ? html`<li class="word empty-row">일치하는 카드가 없어요.</li>` : null}
        </ul>` : html`<${EmptyState} title="아직 카드가 없어요" description="수업에서 확인한 내용을 직접 추가할 수 있어요." isCompact />`}
    <//>`;
}

// ---------- REVIEW ----------
const FILTERS = ['all', '간화자', '병음', '성조', '어순', '뜻', '힌트'];
function ReviewView({ctx}) {
  const f = ctx.ui.reviewFilter;
  const entries = store.weakEntries(f);
  return html`
    <${VStack} gap=${4}>
      <div><${Heading} level=${1}>오답 노트<//><${Text} color="secondary">헷갈린 부분만 골라 다시 떠올려요. 한 번의 실수를 실력으로 단정하지 않아요.<//></div>
      <div class="chips" role="group" aria-label="오답 종류 필터">
        ${FILTERS.map(x => html`<button key=${x} type="button" class="chip" aria-pressed=${f === x} onClick=${() => ctx.setUi({...ctx.ui, reviewFilter: x})}>${x === 'all' ? '전체' : x}</button>`)}
      </div>
      ${entries.length ? html`
        <${Button} variant="primary" label=${`모아서 다시 쓰기 (${Math.min(20, entries.length)}개)`} icon=${ic(RotateCcw)} className="w-full"
          onClick=${() => ctx.launch(() => store.startReview(f))} />
        <ul class="err-list">
          ${entries.map(([key, p]) => {
            const item = store.index.get(key.split('|')[0]);
            const keys = (p.failKeys || []).filter(k => !(p.assisted && k === '힌트 사용'));
            const tags = keys.length ? keys : [item.skill || '단어'];
            return html`
              <li key=${key} class="err">
                <div class="err-body">
                  <div class="err-title">${maybeZh(item.hanzi || item.prompt)}</div>
                  <small>${unitName(item.lesson)} · ${store.timeDue(p.due)} · ${p.assisted ? '힌트 사용' : p.lastGrade === 1 ? '다시 연습' : '일부 헷갈림'}</small>
                  <div class="tags">${tags.map(t => html`<${Badge} key=${t} label=${t} variant="warning" />`)}</div>
                </div>
                <${Button} variant="secondary" size="sm" label="다시 쓰기" onClick=${() => ctx.launch(() => store.startOne(key))} />
              </li>`;
          })}
        </ul>` : html`<${EmptyState} title="아직 다시 볼 답이 없어요" description="문제를 풀고 자기채점하면 헷갈린 내용이 여기에 모여요." />`}
      <div class="disclosures">
      <${Collapsible} trigger="복습 간격은 이렇게 정해져요" defaultIsOpen=${false}>
        <${Text} color="secondary">다시 연습: 10분 뒤 · 일부 헷갈림: 다음 날 · 혼자 정확히 쓴 답: 1 → 3 → 7 → 14일. 앱을 열었을 때 복습할 항목을 보여 줄 뿐, 따로 알림을 보내지는 않아요.<//>
      <//>
      </div>
    <//>`;
}

// ---------- MOCK ----------
function printMock() {
  const items = store.makeMock();
  const root = document.getElementById('print-sheet');
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  root.replaceChildren(el('h1', '중국어 종이 연습 · 30문항'), el('p', '선택형 18 + 서술형 12 · 새로 만든 연습문항 · 해음문화 미포함 · 날짜: ____________'));
  items.forEach((q, i) => {
    if (i === 0) root.append(el('h2', '선택형'));
    if (i === 18) root.append(el('h2', '서술형 · 요구한 내용을 종이에 쓰세요'));
    const d = el('div', null, 'pq');
    d.append(el('p', `${i + 1}. [${q.lesson}과] ${q.prompt}`));
    if (q.kind === 'choice') d.append(el('p', q.choices.map((x, j) => `${j + 1}) ${x}`).join('    '), 'opts'));
    else for (let k = 0; k < 3; k++) d.append(el('div', null, 'line'));
    root.append(d);
  });
  root.append(el('p', '이 문제지는 실제 시험이나 학교 공식 예상문제가 아닙니다. 정답은 앱에서 확인하세요.'));
  window.print();
}
function MockView({ctx}) {
  return html`
    <${VStack} gap=${4}>
      <div><${Heading} level=${1}>실전형 30문항<//><${Text} color="secondary">종이에 번호를 적고 풀어요. 정답은 30문항을 다 푼 뒤 한꺼번에 공개해요.<//></div>
      <${ResumeCard} />
      <div class="stats">
        <div class="stat"><span class="stat-label">선택형</span><b>18</b><small>자동 비교</small></div>
        <div class="stat"><span class="stat-label">서술형</span><b>12</b><small>종이 자기채점</small></div>
        <div class="stat"><span class="stat-label">6개 과</span><b>3+2</b><small>과마다</small></div>
      </div>
      <${Button} variant="primary" size="lg" label="30문항 시작" className="w-full"
        onClick=${() => ctx.launch(() => store.startMock(), '문제은행 구성을 확인해야 해서 시작하지 않았어요.')} />
      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${2}>
          <${Heading} level=${3}>실제 시험과 같은 점<//>
          <${Text} color="secondary">선택형 18 + 서술형 12 구성, 글자·병음·어순을 함께 떠올리는 방식.<//>
          <${Divider} />
          <${Heading} level=${3}>실제 시험과 다른 점<//>
          <${Text} color="secondary">과별 비중, 실제 문제·배점·시험 시간은 재현하지 않아요. 해음문화가 빠져 있어서 완전한 범위 모의고사는 아니에요.<//>
        <//>
      <//>
      <${Button} variant="ghost" label="연습 문제지 인쇄" icon=${ic(Printer)} onClick=${printMock} />
      <${Text} type="supporting" color="secondary">인쇄는 별도의 무작위 세트라서 앱의 30문항과 다를 수 있어요. 정답은 인쇄하지 않아요.<//>
    <//>`;
}

// ---------- SESSION ----------
function SessionView({ctx}) {
  const s = store.session;
  const item = store.current();
  const a = store.answer();
  if (!item) return null;
  const kind = itemKind(item);
  const grading = s.type === 'mockGrade', solving = s.type === 'mockSolve';
  const revealed = grading || a.revealed;
  const dir = store.direction();
  const last = s.index === s.items.length - 1;
  const handle = r => {
    if (!r) return;
    if (!r.ok && r.message) ctx.say(r.message);
    if (r.finished) go('result', true);
    if (r.switchedToGrade) ctx.say('풀이 끝! 이제 정답을 보며 채점해요.');
  };
  const pause = () => { store.pause(); go(''); };
  const stepLabel = grading ? '채점' : solving ? '실전 풀이' : '연습';
  const elapsed = Math.floor((Date.now() - s.startedAt) / 60000);
  const prompt = kind === 'card' ? (dir === 'hanzi' ? item.meaning : dir === 'meaning' ? item.hanzi : '소리를 듣고 중국어와 병음을 종이에 적어 보세요.') : item.prompt;
  const modeLabel = kind === 'card'
    ? (dir === 'hanzi' ? '뜻을 보고 간화자와 병음을 쓰세요' : dir === 'meaning' ? '중국어를 보고 병음과 뜻을 쓰세요' : '기기 음성으로 듣고 쓰기')
    : kind === 'choice' ? '보기에서 가장 알맞은 답 하나를 고르세요' : '문제에서 요구한 내용을 종이에 쓰세요';
  const bigPrompt = kind === 'card' && dir === 'meaning';

  let body = null, actions = null;
  if (kind === 'choice') {
    const good = a.selected === item.answerIndex;
    body = html`
      <div class="choices" role="group" aria-label="보기">
        ${item.choices.map((t, i) => {
          let st = a.selected === i ? ' selected' : '';
          if (revealed) st = i === item.answerIndex ? ' correct' : i === a.selected ? ' wrong' : '';
          return html`<button key=${i} type="button" class=${'choice' + st} disabled=${revealed} aria-pressed=${a.selected === i} onClick=${() => store.select(i)}>
            <span class="num">${i + 1}</span><span class="ctext">${maybeZh(t)}</span>
            ${revealed && i === item.answerIndex ? html`<span class="mark"><${Check} size=${18} aria-label="정답" /></span>` : null}
          </button>`;
        })}
      </div>
      ${revealed ? html`
        <div class="answer">
          <h3>${good ? '정확하게 구별했어요' : a.selected == null ? '넘긴 문제의 정답을 확인해요' : '이 차이를 기억해요'}</h3>
          <p class="explain">${item.explanation}</p>
        </div>` : null}`;
    if (!revealed && solving) actions = html`
      <${Button} variant="primary" label=${last ? '풀이 끝내고 채점' : '답 저장 · 다음'} isDisabled=${a.selected == null} onClick=${() => handle(store.advance())} />
      <${Button} variant="ghost" label="모르겠어요 · 넘기기" onClick=${() => handle(store.skip())} />`;
    else if (!revealed) actions = html`
      <${Button} variant="primary" label="정답 확인" isDisabled=${a.selected == null} onClick=${() => store.submitChoice()} />`;
    else actions = html`<${Button} variant="primary" label=${last ? '결과 보기' : '다음 문제'} onClick=${() => handle(store.advance())} />`;
  } else if (!revealed) {
    body = html`
      ${dir === 'audio' && kind === 'card' ? html`
        <div class="listen">
          <${Button} variant="secondary" size="lg" label="중국어 음성 듣기" icon=${ic(Volume2)} onClick=${() => ctx.speakItem(item)} />
          ${a.audioUnavailable ? html`<${Banner} status="warning" title="중국어 음성이 없어 들을 수 없어요" description="정답을 확인해도 듣기 성공으로 기록하지 않아요." collapsible=${false} />` : null}
        </div>` : null}
      <div class="paper" aria-hidden="true"></div>
      <p class="concealed">정답은 가려 두었어요. 먼저 종이에 써 보세요.</p>`;
    actions = solving ? html`
      <${Button} variant="primary" label=${last ? '쓰기 완료 · 채점 시작' : '쓰기 완료 · 다음'} onClick=${() => handle(store.paperDone())} />
      <${Button} variant="ghost" label="모르겠어요 · 넘기기" onClick=${() => handle(store.skip())} />` : html`
      <${Button} variant="primary" label="썼어요 · 정답 확인" onClick=${() => store.reveal(false)} />
      <${Button} variant="ghost" label="모르겠어요 · 정답 보기" onClick=${() => store.reveal(true)} />`;
  } else {
    const assisted = store.isAssisted();
    const crit = store.criteriaFor(item);
    const checks = a.checks || [];
    const canGood = store.canGradeGood();
    body = html`
      <div class="answer">
        <h3>${assisted ? '먼저 익히고, 나중에 다시 써요' : '내가 쓴 답과 하나씩 비교해요'}</h3>
        <div class=${'answer-main' + (item.hanzi ? ' is-hz' : '')}>${item.hanzi ? zh(item.hanzi) : maybeZh(item.answer)}</div>
        ${item.pinyin ? html`<div class="answer-py">${item.pinyin}</div>` : null}
        ${item.meaning ? html`<div class="answer-mean">${item.meaning}</div>` : null}
        ${item.hanzi ? html`<div><${Button} variant="ghost" size="sm" label="중국어 듣기" icon=${ic(Volume2)} onClick=${() => ctx.speakItem(item)} /></div>` : null}
        <p class="explain">${item.explanation || item.note || '한국어 뜻이 같은 다른 표현이 있을 수 있어요. 이 카드의 표현을 기준으로 글자와 병음을 점검해 주세요.'}</p>
      </div>
      <div class="checks">
        <${HStack} justify="between" vAlign="center">
          <b>실제로 맞은 항목만 체크</b>
          <${Button} variant="ghost" size="sm" label="모두 확인" onClick=${() => store.checkAll()} />
        <//>
        ${crit.map(c => html`<div key=${c.key} class="check-row"><${CheckboxInput} label=${c.label} description=${c.guide} value=${checks.includes(c.key)} onChange=${v => store.toggleCheck(c.key, v)} /></div>`)}
        <p class="note">${assisted ? '힌트나 정답을 먼저 본 답은 완전 정답으로 기록하지 않아요.' : '필체와 표현은 내가 확인해요. AI 필기 인식이나 자동 서술형 채점이 아니에요.'}</p>
      </div>`;
    actions = html`
      <div class="rating">
        <button type="button" class="rate again" onClick=${() => handle(store.rate(1))}><b>다시 연습</b><small>10분 뒤</small></button>
        <button type="button" class="rate hard" onClick=${() => handle(store.rate(2))}><b>일부 헷갈림</b><small>다음 날</small></button>
        <button type="button" class="rate good" disabled=${!canGood} onClick=${() => handle(store.rate(3))}><b>혼자 정확히</b><small>${canGood ? '간격 늘리기' : assisted ? '힌트 사용' : '모두 체크 필요'}</small></button>
      </div>`;
  }

  return html`
    <div class="session">
      <div class="session-top">
        <${Button} variant="ghost" size="sm" label="저장하고 나가기" icon=${ic(X)} onClick=${pause} />
        <span class="session-count"><b>${stepLabel}</b> ${s.index + 1} / ${s.items.length}${solving ? ` · ${elapsed}분` : ''}</span>
      </div>
      <${ProgressBar} label="진행률" isLabelHidden value=${s.index} max=${s.items.length} />
      <div class="meta-badges">
        <${Badge} label=${unitName(item.lesson)} variant="neutral" />
        <${Badge} label=${kind === 'card' ? '단어 회상' : kind === 'choice' ? '선택형' : '서술형'} variant=${kind === 'writing' ? 'warning' : 'success'} />
        ${item.skill ? html`<${Badge} label=${item.skill} variant="neutral" />` : null}
        ${grading ? html`<${Badge} label="답안 채점" variant="info" />` : null}
      </div>
      <section class="prompt-card">
        <p class="mode">${modeLabel}</p>
        <h1 class=${'prompt' + (bigPrompt ? ' big' : '') + (bigPrompt && [...prompt].length > 6 ? ' long' : '')}>${bigPrompt ? zh(prompt) : maybeZh(prompt)}</h1>
        ${body}
      </section>
      <p class="source">${item.sourceLabel || '직접 추가한 카드'}${kind !== 'card' ? ' · 교사 공식 정답 아님' : ''}</p>
      ${solving ? html`<p class="source">실전 모드는 끝까지 푼 뒤 정답을 공개해요. 실제 배점·시간 제한은 재현하지 않아요.</p>` : null}
      <div class="action-bar">${actions}</div>
    </div>`;
}

// ---------- RESULT ----------
function ResultView({ctx}) {
  const r = store.state.lastResult;
  const good = r.results.filter(x => x.grade === 3).length;
  const hard = r.results.filter(x => x.grade === 2).length;
  const again = r.results.filter(x => x.grade === 1).length;
  const mc = r.results.filter(x => x.kind === 'choice'), wr = r.results.filter(x => x.kind === 'writing');
  const by = {};
  r.results.filter(x => x.grade < 3).forEach(x => (x.failKeys?.length ? x.failKeys : [x.skill]).forEach(k => { by[k] = (by[k] || 0) + 1; }));
  const max = Math.max(1, ...Object.values(by));
  return html`
    <${VStack} gap=${4}>
      <section class="result">
        <${Text} type="supporting" color="secondary">${r.label} · ${Math.max(1, Math.round((r.finishedAt - r.startedAt) / 60000))}분<//>
        <${Heading} level=${1}>오늘의 점검을 마쳤어요<//>
        ${r.isMock ? html`
          <div class="split">
            <div><small>선택형 정답</small><b>${mc.filter(x => x.grade === 3).length} / ${mc.length}</b></div>
            <div><small>서술형 완전 정답 (자기채점)</small><b>${wr.filter(x => x.grade === 3).length} / ${wr.length}</b></div>
          </div>
          <${Text} type="supporting" color="secondary">서술형은 자동 채점이 아니에요. 시험 예상 점수가 아니라 내 답안 점검 결과예요.<//>`
        : html`<div class="big-score">${good}<span> / ${r.results.length}</span></div><${Text} color="secondary">힌트 없이 정확하게 확인한 항목<//>`}
        <div class="stats">
          <div class="stat"><span class="stat-label">정확하게</span><b>${good}</b></div>
          <div class="stat"><span class="stat-label">일부 헷갈림</span><b>${hard}</b></div>
          <div class="stat"><span class="stat-label">다시 연습</span><b>${again}</b></div>
        </div>
      </section>
      <div class="btn-grid">
        <${Button} variant="secondary" label="오늘 화면" onClick=${() => go('')} />
        <${Button} variant="primary" label="오답 노트" onClick=${() => go('review')} />
      </div>
      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>다음에 더 살펴볼 것<//>
          ${Object.keys(by).length ? Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, n]) => html`
            <div key=${k} class="bar-row"><span>${k}</span><div class="mini-bar"><span style=${{width: (n / max * 100) + '%'}}></span></div><b>${n}회</b></div>`)
          : html`<${Text} color="secondary">이번에는 모두 정확하게 확인했어요. 며칠 뒤에도 쓸 수 있는지 다시 확인해 보세요.<//>`}
          <${Text} type="supporting" color="secondary">이번 훈련에서 내가 체크한 항목만 집계했어요. 측정하지 않은 영역의 실력은 추정하지 않아요.<//>
        <//>
      <//>
    <//>`;
}

// ---------- SETTINGS ----------
function SettingsView({ctx}) {
  useInstall();
  const st = store.state;
  const [goal, setGoal] = useState(st.settings.goal);
  const [exam, setExam] = useState(st.settings.examDate || undefined);
  const fileRef = useRef(null);
  const canShare = typeof navigator.canShare === 'function';
  const backupName = () => `중국어_학습백업_${dateKey()}.json`;
  const exportFile = () => { download(store.exportBackup(), backupName(), 'application/json;charset=utf-8'); ctx.say('백업 파일을 저장했어요.'); };
  const shareFile = async () => {
    const file = new File([store.exportBackup()], backupName(), {type: 'application/json'});
    if (!navigator.canShare({files: [file]})) { exportFile(); return; }
    try { await navigator.share({files: [file], title: '중국어 연습실 백업'}); } catch (e) { if (e?.name !== 'AbortError') ctx.say('공유하지 못했어요. 파일 저장을 써 주세요.', 'error'); }
  };
  const onFile = async e => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const next = store.parseBackup(await f.text());
      ctx.setConfirm({title: '백업으로 바꿀까요?', description: `이 기기의 지금 기록이 백업 파일(점검 ${next.log.length}회, 추가 카드 ${next.customCards.length}개)로 바뀌어요.`, actionLabel: '백업으로 바꾸기', onAction: () => { store.replaceState(next); ctx.say('백업을 불러왔어요.'); }});
    } catch (err) { ctx.say('백업을 불러오지 못했어요: ' + (err?.message || '형식 오류'), 'error'); }
  };
  const standalone = isStandalone();
  return html`
    <${VStack} gap=${4}>
      <div><${Heading} level=${1}>설정<//><${Text} color="secondary">계정 없이, 이 기기에만 남는 연습 기록.<//></div>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>학습 설정<//>
          <${NumberInput} label="오늘 훈련 항목 수" description="5~30개" value=${goal} onChange=${v => setGoal(v)} min=${5} max=${30} isIntegerOnly />
          <${DateInput} label="시험일" isOptional description="정하면 위쪽에 D-day가 보여요." value=${exam} onChange=${v => setExam(v)} hasClear />
          <${Button} variant="primary" label="설정 저장" onClick=${() => { store.saveSettings({goal, examDate: exam || ''}); setGoal(store.state.settings.goal); ctx.say('설정을 저장했어요.'); }} />
        <//>
      <//>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${HStack} gap=${2} vAlign="center"><${Smartphone} size=${20} aria-hidden="true" /><${Heading} level=${2}>폰에 설치하기<//><//>
          ${standalone ? html`<${Text} color="secondary">지금 설치된 앱으로 쓰고 있어요. 한 번 열어 둔 뒤에는 인터넷 없이도 열려요.<//>` : html`
            ${install.prompt ? html`<${Button} variant="primary" label="홈 화면에 설치" onClick=${() => install.prompt.prompt()} />` : null}
            <ol class="steps">
              <li><b>아이폰</b>: Safari로 이 주소를 열고 → 아래쪽 공유 버튼 → <b>홈 화면에 추가</b></li>
              <li><b>안드로이드</b>: Chrome으로 열고 → 오른쪽 위 ⋮ → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b></li>
              <li>설치 후 한 번 열어 두면 인터넷이 없어도 열려요.</li>
            </ol>`}
          <${Text} type="supporting" color="secondary">PC와 폰의 기록은 자동으로 합쳐지지 않아요. 옮길 때는 아래 백업 파일을 써 주세요.<//>
        <//>
      <//>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>내 기록 백업<//>
          <${Text} color="secondary">브라우저 데이터를 지우거나 다른 기기로 옮기기 전에 백업해 두세요.<//>
          <div class="btn-grid">
            <${Button} variant="primary" label="백업 파일 저장" icon=${ic(Download)} onClick=${exportFile} />
            <${Button} variant="secondary" label="백업 불러오기" icon=${ic(Upload)} onClick=${() => fileRef.current?.click()} />
          </div>
          ${canShare ? html`<${Button} variant="ghost" label="카톡·드라이브로 보내기" icon=${ic(Share)} onClick=${shareFile} />` : null}
          <input ref=${fileRef} type="file" accept="application/json,.json" class="hidden-file" onChange=${onFile} aria-label="백업 파일 선택" />
          <${Divider} />
          <div class="row"><span>누적 점검</span><b>${st.log.length}회</b></div>
          <div class="row"><span>직접 추가한 카드</span><b>${st.customCards.length}개</b></div>
          <div class="row"><span>자동 저장</span><b>${store.storageOkay ? '사용 중' : '사용 불가'}</b></div>
          <${Button} variant="destructive" size="sm" label="학습 기록 초기화" icon=${ic(Trash2)}
            onClick=${() => ctx.setConfirm({title: '학습 기록을 초기화할까요?', description: '학습 기록과 진행 중인 훈련이 지워져요. 직접 추가한 카드와 설정은 남아요.', actionLabel: '기록 초기화', onAction: () => { store.resetProgress(); ctx.say('학습 기록을 초기화했어요.'); }})} />
        <//>
      <//>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>중국어 음성<//>
          <${Text} color="secondary">기기에 중국어 음성이 있을 때만 들을 수 있어요. 없어도 종이 쓰기와 개념 훈련은 그대로 돼요.<//>
          <${VoiceStatus} />
          <${Button} variant="secondary" label="음성 테스트 · 你好" icon=${ic(Volume2)} onClick=${() => { if (ctx.speakItem({hanzi: '你好'})) ctx.say('재생했어요. 소리가 안 들리면 무음 모드를 확인해 주세요.'); }} />
          <${Button} variant="ghost" label="내 수업 카드 추가" icon=${ic(Plus)} onClick=${() => ctx.openAdd()} />
        <//>
      <//>

      <${Card} padding=${4} style=${CARD_STYLE}>
        <${VStack} gap=${3}>
          <${Heading} level=${2}>자료와 범위<//>
          <${Text}>${DATA.meta.scope}<//>
          <ul class="scope">
            ${ALL_UNITS.map(u => html`<li key=${u}><span class="unit-tag">${unitName(u)}</span><div><b>${UNIT[u].name}</b><small>${
              u === '문화' ? '학습지 원문 미확인. 일반 문화 상식으로 대체하지 않음.'
              : u === '1' ? '병음표·듣기 해설·기출 유형 개념 연습 + 성조 복습퀴즈 단어'
              : u === '6' ? '복습 자료의 본문1 안내 기준. 교재 원문 전체 대조 전.'
              : u === '7' ? '교과서 단어장·본문(그대로) + 단어·정리·외래어 학습지 + 복습 자료 어휘. 학습지 빈칸 답은 앱이 채운 것.'
              : '학습지 사진의 단어·표현 + 복습퀴즈 표현 + 새 연습문항'}</small></div></li>`)}
          </ul>
          <div class="disclosures">
          <${Collapsible} trigger="사용한 자료" defaultIsOpen=${false}>
            <ul class="sources">${DATA.meta.sources.map(x => html`<li key=${x.name}><b>${x.name}</b><small>${x.note}</small></li>`)}</ul>
          <//>
          <${Collapsible} trigger="원문과 새 연습문항의 구분" defaultIsOpen=${false}>
            <${Text} color="secondary">기출의 문장과 문제를 통째로 옮기지 않고, 출제 유형과 개념만 참고해 새 문제를 만들었어요. 새 문항의 답은 교사 공식 모범답안이 아니고, 서술형은 다른 정답이 있을 수 있어요. 수업 자료와 다르면 수업 자료를 따르세요.<//>
          <//>
          <${Collapsible} trigger="성조 표기와 실제 발음" defaultIsOpen=${false}>
            <${Text} color="secondary">3성은 사전의 기본 성조로 표시하고, 발음 변화를 묻는 문제에서 변화형을 설명해요. 不가 4성 앞에 오는 표현 등은 수업 자료의 변조 표기를 따랐어요. 양사 个는 문장 안에서 경성 ge로 써도 돼요.<//>
          <//>
          <${Collapsible} trigger="사진에서 고친 것과 뺀 것" defaultIsOpen=${false}>
            <${Text} color="secondary">爷爷 yéye(할아버지), 奶奶 nǎinai(할머니), 个 gè로 바로잡았어요. 您贵姓은 성을 묻는 표현이에요. 불명확한 감사 대답 1칸, 한자가 특정되지 않은 3인칭 2칸, 빈칸과 친구 이름은 뺐어요.<//>
          <//>
          <${Collapsible} trigger="개인정보와 기록" defaultIsOpen=${false}>
            <${Text} color="secondary">서버, 계정, 광고, 분석 도구, 유료 AI를 쓰지 않아요. 기록은 이 기기의 브라우저 저장소에만 남아요. 음성은 기기의 음성 엔진을 써요.<//>
          <//>
          </div>
        <//>
      <//>
      <${Text} type="supporting" color="secondary">개인 복습용 · 자료 확인 기준 ${DATA.meta.captured} · 자기채점 기록은 실제 시험 점수가 아니에요. · v${globalThis.__APP_VERSION__ || 'dev'}<//>
    <//>`;
}

// ---------- ADD CARD ----------
function AddCardDialog({unit, onClose, say}) {
  const [f, setF] = useState({lesson: unit && UNIT[unit] ? unit : '문화', hanzi: '', pinyin: '', meaning: '', source: ''});
  const [err, setErr] = useState({});
  const set = k => v => setF(x => ({...x, [k]: v}));
  const save = e => {
    e?.preventDefault?.();
    const next = {};
    if (!f.hanzi.trim()) next.hanzi = '중국어나 핵심 표현을 적어 주세요.';
    if (!f.meaning.trim()) next.meaning = '뜻이나 설명을 적어 주세요.';
    setErr(next);
    if (Object.keys(next).length) return;
    const card = store.addCard(f);
    if (card) { say('카드를 추가했어요.'); onClose(); }
  };
  return html`
    <${Dialog} isOpen=${true} onOpenChange=${o => { if (!o) onClose(); }} purpose="form" width=${480}>
      <${DialogHeader} title="내 수업 카드 추가" subtitle="정답 검증은 자동으로 하지 않아요" onOpenChange=${o => { if (!o) onClose(); }} />
      <form onSubmit=${save} class="dialog-form">
        <${VStack} gap=${3}>
          <${Selector} label="과" value=${f.lesson} onChange=${v => v && set('lesson')(v)}
            options=${ALL_UNITS.map(u => ({value: u, label: `${unitName(u)} · ${UNIT[u].name}`}))} />
          <${TextInput} label="중국어 / 핵심 표현" value=${f.hanzi} onChange=${set('hanzi')} isRequired
            status=${err.hanzi ? {type: 'error', message: err.hanzi} : undefined} />
          <${TextInput} label="성조 병음" isOptional description="문화 개념처럼 병음이 필요 없으면 비워 두세요." value=${f.pinyin} onChange=${set('pinyin')} autoCapitalize="none" />
          <${TextArea} label="한국어 뜻 / 문제로 볼 설명" value=${f.meaning} onChange=${set('meaning')} rows=${3} maxLength=${600} isRequired
            status=${err.meaning ? {type: 'error', message: err.meaning} : undefined} />
          <${TextInput} label="자료 메모" isOptional placeholder="예: 해음문화 학습지 2쪽" value=${f.source} onChange=${set('source')} />
          <div class="btn-grid">
            <${Button} variant="ghost" label="취소" onClick=${onClose} />
            <${Button} variant="primary" label="저장" onClick=${save} />
          </div>
        <//>
      </form>
    <//>`;
}

// ---------- boot ----------
const TOAST_CONFIG = {position: 'topEnd', maxVisible: 2};
function Root() {
  return html`
    <${InternationalizationProvider} locale="ko-KR" messages=${{'ko-KR': koKR}}>
      <${Theme} theme=${matchaTheme} mode="system">
        <${LayerProvider} toast=${TOAST_CONFIG}><${App} /><//>
      <//>
    <//>`;
}
const rootEl = document.getElementById('root');
createRoot(rootEl).render(html`<${Root} />`);
document.documentElement.dataset.ready = '1';
