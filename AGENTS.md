# Agent workflow — interactive-kubernetes

- **Baseline branch:** `main`. Keep it green at all times.
- **Parallel work uses branches + git worktrees.** Never let two agents edit the same checkout.
  ```bash
  git worktree add .worktrees/<topic> -b feat/<topic>
  # work inside .worktrees/<topic>, commit there
  ```
- **One topic per branch** (`feat/<topic>`, `fix/<topic>`, `docs/<topic>`). Keep commits scoped to owned paths.
- **Integrate with merge commits**, not fast-forwards:
  ```bash
  git checkout main
  git merge --no-ff feat/<topic>
  npm run typecheck
  npm run test:e2e
  git push origin main
  git worktree remove .worktrees/<topic>
  ```
- **Before merging:** run `npm run typecheck`, `npm run build`, and `npm run test:e2e`; resolve overlaps in shared content/registries in the merge commit.
- **Ownership boundaries:**
  - `src/content/**` — chapters, diagrams, levels, content types (lesson content)
  - `src/guide/**` — transcript timing/parser and syntax highlighter
  - `src/components/**` + `src/hooks/**` + `src/styles.css` — shell and chapter player
  - `src/labs/**` — six interactive simulators (keep standalone pages and embedded use working)
  - `tests/**` + `playwright.config.ts` — smoke coverage
- **Content rules:**
  - No voiceover, audio files, speech synthesis, TTS, or fake audio UI. Timing is deterministic from transcript length/punctuation.
  - Every chapter keeps multiple sections; code/YAML scenes need step annotations and transcript-verbatim `at` phrases; every chapter has a `DiagramSpec` and a checkpoint.
  - Preserve factual accuracy and the full 17-chapter curriculum; keep all 6 labs functional (labs are embedded in chapters and listed at `#/labs`).
  - No Three.js / R3F / Drei or other 3D stage engine; no runtime CDN or external font fetches. Keep local OpenMono/Inter fonts and default accent `#4F8BFF`.
  - Preserve hash routes (`#/`, `#/lesson/<id>[/<section>]`, `#/labs`, `#/labs/<id>`) for GitHub Pages.
  - Respect `prefers-reduced-motion` (no timers, instant transitions) and keep keyboard shortcuts working outside form controls.
- **CI:** `.github/workflows/deploy.yml` runs typecheck, build, and Playwright before Pages upload; do not weaken these gates.
- Do not commit `node_modules/`, `dist/`, `.worktrees/`, `test-results/`, `playwright-report/`, or local caches.
