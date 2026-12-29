# Interactive Kubernetes Study Book

**Live:** https://abeb021.github.io/interactive-kubernetes/ — linked from https://abeb.tech/study/kubernetes/.

A quiet, Effect-Institute-style study book for Kubernetes. Every chapter is a near-fullscreen black split: short, human prose on the left; synchronized code, YAML, a step diagram, a lab or a checkpoint on the right. There is no voiceover or audio — reading pace is derived deterministically from the transcript, and every animation is driven by the same timeline.

## What is inside

- **17 chapters across 3 levels — 156 sections**
  - `Foundations` — cluster anatomy, objects/reconciliation, Pods, labels/selectors/namespaces, declarative kubectl workflow
  - `Operator` — Deployments/rollouts, Services, Ingress/Gateway, ConfigMaps/Secrets, probes, resources/scheduling, StatefulSets/storage
  - `Architect` — pod networking/DNS/NetworkPolicy, RBAC/admission, observability, HA/etcd/upgrades, GitOps/progressive delivery
  - **132 content micro-sections** (average ~21 words, longest 33, hard cap ~70), **57 code scenes** with 2–3 word-synced steps, **7 embedded lab sections**, **17 checkpoints**
- **Minimal chapter player**
  - One monospace system (local Commit Mono), near-black `#000` ground, warm off-white `#f1efe8`, hairline `#222` borders, one restrained blue accent for active state, cursor and syntax keys; no cards, gradients, shadows or swatches
  - Word-by-word spring opacity + soft blue glow on the active word while playing; smooth auto-scroll; click a word to seek, click a section to jump, click the active section background to toggle play
  - Code panel with local syntax highlighting, FLIP line layout, reveal/morph snapshots, focus dimming + blue line marker, inline cursor, annotations, step dots and copy
  - Step-driven SVG diagrams; fit-to-screen on mobile with an intentional Zoom/Fit pan control (no clipped initial view)
  - Slim transport bar: restart, play/pause, scrubber with step marks, animation-step arrows, previous/next block, first/last, home
  - Minimal top title bar with outline popover (sections + kubectl reference) and keyboard popover; completion ring + particle burst (no audio)
  - `prefers-reduced-motion`: no timers, instant transitions, a static dot grid, no confetti; Space/Play becomes a manual step control
  - Progress persists locally: per-section completion, chapter completion via checkpoint, last section, quiz choice
- **Cover** — narrow centered column like Effect Institute: rotating circular Kubernetes wordmark over a pulsing dot grid, rotating one-line intro, chapter rows with `done/total` + progress ring, Continue button, three level groups, slim footer with reset
- **6 interactive labs** — Scheduler, Rollout, Service & Ingress, Probes, Resources & QoS, NetworkPolicy; embedded in chapters and available standalone at `#/labs`
- **Checkpoints** — one question per chapter with an explanation; a correct answer marks the chapter complete and triggers the celebration effect

## Keyboard

| Key | Action |
| --- | --- |
| `Space` | play / pause (or advance one beat in reduced-motion mode) |
| `↑` / `k` | previous block (section) |
| `↓` / `j` | next block (section) |
| `←` / `→` | previous / next animation step (also `Alt` + arrows) |
| `r` | restart current block |
| `g g` / `Home` | first block |
| `G` / `End` | last block |
| `g h` | go home |
| `?` | toggle keyboard popover |
| `Esc` | close outline / keyboard popover |

## Routes

Hash routing keeps the static build portable on GitHub Pages:

- `#/` — cover
- `#/lesson/<chapter-id>` — resume a chapter (last visited section if known, else first)
- `#/lesson/<chapter-id>/<section-id>` — deep link (`checkpoint`, lab ids, etc.)
- `#/labs` — lab index · `#/labs/<lab-id>` — standalone lab
- `#/chapter/<chapter-id>` — accepted alias

## Commands

```bash
npm install
npm run dev            # Vite dev server
npm run typecheck      # tsc --noEmit
npm run check:content  # word caps, trigger phrases, step counts, visuals
npm run build          # typecheck + Vite production build
npm run preview        # serve dist/
npm run test:e2e       # content check + build + Playwright (desktop 1440×1000 + mobile 390×844)
```

Local Playwright on NixOS: `playwright.config.ts` uses `/run/current-system/sw/bin/chromium` when present, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. CI installs Chromium with `npx playwright install --with-deps chromium`.

## Architecture

```text
src/
  App.tsx                  hash routes + progress wiring
  book.ts                  title, links, progress key, default accent #4F8BFF
  content/
    types.ts               Chapter, Section, CodeScene/CodeStep, DiagramSpec, Checkpoint
    dsl.ts                 code(), codeSection(), diagramSection(), demoSection(), labSection(), checkpointSection()
    levels.ts              Foundations / Operator / Architect
    diagrams.ts            17 hand-authored step-driven SVG diagram specs
    chapters/              17 chapter data files (source of truth) + index.ts
  guide/
    transcript.ts          transcript parsing, deterministic word timing, phrase -> step time
    highlight.ts           local tokenizer (YAML, bash, Go/JSON, plain)
  hooks/
    useChapterPlayer.ts    timeline clock, play/pause, block/step navigation, completion
    useHashRoute.ts        hash router with deep-linked section
    useProgress.ts         localStorage: completed, sections, quiz, last
    usePrefersReducedMotion.ts
  components/
    Home.tsx               cover: DotGrid, RingBadge, RotatingIntro, chapter rows, Continue
    Topbar.tsx             minimal site bar (title, Chapters, Labs, GitHub)
    ChapterPlayer.tsx      split shell, title bar, outline/keys popovers, transport, celebration
    Transcript.tsx         memoized rows, motion word highlight, smooth scroll
    CodePanel.tsx          FLIP lines, syntax colours, focus dim, cursor, annotations, copy
    ChapterDiagram.tsx     step SVG, clickable nodes, fit/zoom on mobile
    SelectorDemo.tsx       embedded label-selector playground
    CheckpointQuiz.tsx     checkpoint + explanation
    Labs.tsx               LabEmbed + lab index/page
    DotGrid.tsx            ambient 2D canvas dot grid (static under reduced motion)
    RingBadge.tsx          rotating circular wordmark
    ProgressRing.tsx       animated chapter progress ring
    Celebration.tsx        completion ring/flash/particles (no audio)
    Icons.tsx, RichText.tsx
  labs/                    6 lab components + labs.css + registry + types
  styles.css               tokens, site column, cover, chapter player, components, lab helpers
  assets/fonts/            CommitMono-Variable.woff2 + CommitMono-LICENSE.txt (MIT)
tests/smoke.spec.ts        Playwright smoke coverage (desktop + mobile)
```

No Three.js/WebGL. Animations use `motion` (Framer Motion) plus CSS; the only canvas is the 2D ambient dot grid. No runtime CDN requests.

## Content rules

- Each chapter file exports a `Chapter` built from helpers in `src/content/dsl.ts`.
- **Prose is the product**: one idea per section, usually 1–3 short sentences, target 15–40 words, hard cap ~70. No bullet dumps, "key points" blocks, roadmaps or reference paragraphs in transcripts. Intuition first, then the YAML or diagram.
- Code scenes sync to a few key words (`step.at` must exist in the transcript; verify after edits). Use 1–4 clear steps per scene: `focus` line substrings, `cursor` text, `source` replacement for morphs, `annotation` as a short caption. No 20-step dumps.
- Diagram-only sections set `diagramStep` to a step index in `src/content/diagrams.ts` (steps are 0-based).
- Lab sections use `labSection(id, title, transcript, labId)` with a short transcript; checkpoints use `checkpointSection()`.
- Keep all 17 chapters, 3 levels, 6 labs, checkpoints and the `commands` arrays. Keep technical claims accurate.
- No audio files, speech synthesis, TTS, or fake voiceover UI. Timing stays deterministic and reduced-motion safe.
- UI stays minimal: no hero marketing copy, stats rows, color swatches, cards, heavy borders, or numbered pills. One mono typography system.

Validate content after edits with `npm run check:content`: it enforces the word cap, checks that every `at`/`cursor`/`focus` matches, requires 1–4 steps per code scene and ensures every section has a visual. It prints chapter/section counts and the average/longest prose length.

## Deploy

`.github/workflows/deploy.yml` runs on pushes to `main` and pull requests: `npm ci`, `npm run typecheck`, `npm run build`, installs Chromium, runs the Playwright smoke suite, and only a green `main` run uploads the Pages artifact and deploys.
