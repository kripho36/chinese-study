# AGENTS.md

The full instructions for coding agents are in [CLAUDE.md](CLAUDE.md). The short version:

- Reply to the owner in Korean.
- Edit `src/`, then run `node tools/build.cjs` and `node --test tests/`. Commit the rebuilt `index.html` with the source change.
- No npm dependencies, no bundler, no CDN. `vendor/` is read-only.
- UI uses Astryx (`@astryxdesign/core` 0.7.22) through htm templates. Use `is*`/`has*` props and give every `Button` a `label`.
- Never paste past-exam text, never claim automatic grading of written answers, never let a hint-assisted answer count as fully correct, and never add personal or school identifiers or private links (the repo is public).
