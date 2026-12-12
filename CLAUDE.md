# CLAUDE.md

Guidance for Claude Code (and other coding agents) working in this repository.
The owner is a Korean high-school student. **All user-facing text and replies are in Korean.**

## What this is

A personal, offline-first PWA for a Chinese final exam: paper-first recall, then self-grading per criterion.
Static site, deployed as-is to GitHub Pages. No server, no accounts, no analytics, no paid APIs.

## Commands

```bash
node tools/build.cjs   # rebuild index.html + sw.js from src/ and vendor/ (always run after editing src/)
node --test tests/     # logic tests; must stay green
```

There is no package install step. Do not add npm dependencies, a bundler, or a CDN.

## Architecture

- `src/logic.mjs` - `StudyStore` class: state, spaced repetition, sessions, grading, backup validation. Pure JS, no DOM. UI subscribes via `subscribe`/`getVersion` (`useSyncExternalStore`). Every mutation ends in `commit()` (persists to localStorage key `chinese-study-room-v1`).
- `src/app.mjs` - UI. React 19 + [htm](https://github.com/developit/htm) tagged templates (`html\`<${Button} label="..." />\``), no JSX. Hash routes: `#/`, `#/units`, `#/unit/<id>`, `#/review`, `#/mock`, `#/settings`, `#/session`, `#/result`.
- `src/data.json` - 280 cards, 60 questions, `meta`. Card: `{id, lesson, hanzi, pinyin, meaning, sourceLabel, note?}`. Question: `{id, lesson, kind: 'choice'|'writing', skill, prompt, choices?, answerIndex?, answer, explanation, criteria: [{key, label, guide}], sourceLabel}`.
- `tools/build.cjs` - walks the import graph from `src/app.mjs`, tree-shakes `@astryxdesign/core` down to the component entry files actually imported, rewrites imports to `@m/<path>`, inlines everything into `index.html`. At runtime `src/shell.html` turns modules into Blob URLs and registers an import map.
- `vendor/` - frozen esm.sh builds (React 19.2.0, @astryxdesign/core + theme-matcha 0.7.22, lucide-react, htm 3.1.1) and the Korean Astryx catalog. Treat as read-only.

## Astryx conventions (v0.7.22)

- Wrap order: `InternationalizationProvider(locale="ko-KR")` > `Theme(theme=matchaTheme, mode="system")` > `LayerProvider` > app.
- Boolean props use `is*`/`has*`: `isDisabled`, `isOpen`, `isLabelHidden`, `hasClear`. There is no `disabled` or `onPress`.
- `Button` and `IconButton` require `label`. Button variants: `primary | secondary | ghost | destructive`. Icons: `icon=${html\`<${Icon} icon=${LucideIcon} size="sm" />\`}`.
- Inputs need `label` + `value`. `TextInput/TextArea onChange(value, event)`, `CheckboxInput value={bool} onChange(checked)`, `SegmentedControl/Selector onChange(value)`, `NumberInput onChange(number)`, `DateInput value="YYYY-MM-DD"`.
- `Dialog`/`AlertDialog` are controlled with `isOpen` + `onOpenChange`. Toasts: `const showToast = useToast(); showToast({body, type})`.
- Docs for any component: `packages/core/src/<Name>/<Name>.doc.mjs` in https://github.com/meta/astryx (same files ship in the npm package under `src/`). If a new component is not in `vendor/modules.json`, the build fails with a clear message: do not hand-write a replacement module.
- Style app-specific pieces in `src/app.css` with Astryx tokens only (`--color-*`, `--radius-*`, `--shadow-*`) so light/dark both work.

## Mobile rules

- Design for a 360-430px wide phone first. No horizontal scroll. Touch targets at least 44px.
- Bottom tab bar (5 tabs) is hidden during a session; session actions live in the sticky `.action-bar`.
- Respect `env(safe-area-inset-*)`. Chinese text gets `lang="zh-CN"` (font stack in `--hz-font`).

## Content and honesty rules (do not break)

1. Practice questions are newly written, modelled on past exam *types*. Never paste past-exam text verbatim. Keep the label "교사 공식 정답 아님".
2. Never claim AI handwriting recognition or automatic grading of written answers.
3. Hint-assisted, skipped, or audio-unavailable answers must never be recorded as grade 3 (tests cover this).
4. 해음문화 stays "확인 대기" until the owner supplies the worksheet. Do not fill it with general knowledge.
5. The repo is public: no personal names, school names, student IDs, Google Drive/Classroom links, or teacher site URLs in any file.
6. Exam facts that are confirmed: 30 questions = 18 choice + 12 written; range = lessons 1-4, lesson 6 text 1, lesson 7, worksheets, 해음문화. Point values are not confirmed.

## Before you finish a change

1. `node --test tests/` passes.
2. `node tools/build.cjs` succeeds and `index.html` is committed together with the `src/` change.
3. If behaviour changed, add or update a test in `tests/logic.test.mjs`.
4. Summarise the change for the owner in Korean.
