# Interactive Kubernetes Study Book

**Live:** https://abeb021.github.io/interactive-kubernetes/ — also linked from https://abeb.tech/study/kubernetes/.

A browser-based study book for Kubernetes built around **guided chapters**. Each chapter is a split-screen player: a continuous scrollable transcript on the left, synchronized code, YAML and a step-driven architecture diagram (or a live lab) on the right. There is no voiceover, audio or speech synthesis — reading pace is derived deterministically from the transcript itself.

Built with Vite + React + TypeScript. No backend, no account, no runtime CDN requests. Progress is stored locally in the browser.

## What is inside

- **17 chapters across 3 levels — 112 guided sections**
  - `L1 Foundations` (5 chapters) — cluster anatomy, API objects, pods, labels/selectors/namespaces, declarative kubectl workflow
  - `L2 Operator` (7 chapters) — Deployments/rollouts, Services, Ingress/Gateway, ConfigMaps/Secrets/volumes, probes, scheduling/QoS, StatefulSets/storage
  - `L3 Architect` (5 chapters) — pod networking/DNS/NetworkPolicy, RBAC/admission, observability, HA/etcd/upgrades, GitOps/progressive delivery
  - 88 concept sections + 7 embedded hands-on lab sections + 17 chapter checkpoints
- **Guided chapter player**
  - Deterministic pseudo-timing from transcript word/character counts; words highlight at reading pace
  - Animated, syntax-highlighted code panel: frames reveal lines, focus lines (unrelated lines dim), annotate steps, and can morph to a replacement snapshot
  - Step-driven SVG diagrams (one per chapter) whose nodes/edges follow the section; nodes are clickable for details
  - Transport controls: play/pause, previous/next section, animation step forward/back, restart, first/last, home, scrubber with step markers
  - Outline drawer with chapter objectives, section list, completion state and kubectl command reference
  - Keyboard-first: `Space` play/pause, `↓`/`j` next block (section), `↑`/`k` previous block, `→`/`←` next/previous animation step inside the block, `r` restart, `g g` first, `G`/`End` last, `Home` first, `g h` home, `?` shortcut help
  - `prefers-reduced-motion`: no timers; `Space`/Play becomes a manual step control and transitions are instant
  - Progress persists in `localStorage` per section and per chapter; the cover shows completion meters and a Continue target
- **Embedded interactive demos**
  - Labels chapter includes a selector playground where you edit pod labels and switch selector expressions
  - Rollout, Service & Ingress, Probe, Scheduler, Resources/QoS and NetworkPolicy labs are embedded directly inside their chapters (Scheduling embeds both Scheduler and Resources labs)
- **6 standalone live labs** at `#/labs` — Scheduler, Rollout, Service & Ingress, Probes, Resources & QoS, NetworkPolicy
- **Checkpoints** — one question per chapter with explanations; a correct answer marks the chapter complete

## How a chapter works

```text
┌ chapterbar: crumb · level · progress · outline ──────────────────────────────┐
├───────────────────────────────┬──────────────────────────────────────────────┤
│ transcript (scrollable)       │ code / YAML panel (morph + focus + notes)    │
│  · active word highlighted    │ selector demo or live lab when applicable    │
│  · click a section or word    │ step-driven SVG diagram (clickable nodes)    │
│  · completed sections marked  │ kubectl reference (collapsible)              │
├───────────────────────────────┴──────────────────────────────────────────────┤
│ transport: scrubber + beat markers · Home « ‹ Play › » ↺ −1 +1 ?            │
└──────────────────────────────────────────────────────────────────────────────┘
```

There is no audio. `src/guide/transcript.ts` splits each section transcript into timed words (length + punctuation based) and resolves each code step's `at` phrase to a word start time. Code frames, transcript highlight and beat navigation share that same timeline. Steps can run automatically while playing or be jumped manually. On small screens the layout stacks code/demo above the transcript with a sticky transport bar.

## Routes

Hash routing keeps the static build portable under GitHub Pages or any subpath:

- `#/` — cover: chapters grouped by level, progress, Continue, labs, reset
- `#/lesson/<chapter-id>` — open a chapter (resumes the last visited section for that chapter)
- `#/lesson/<chapter-id>/<section-id>` — deep link to a section (checkpoint is `checkpoint`, labs use their section ids)
- `#/labs` — all labs · `#/labs/<lab-id>` — standalone lab

`#/chapter/<chapter-id>` is accepted as an alias.

## Commands

```bash
npm install
npm run dev            # Vite dev server
npm run typecheck      # tsc --noEmit
npm run build          # typecheck + Vite production build to dist/
npm run preview        # serve dist/
npm run test:e2e       # build + Playwright smoke suite (desktop 1440×1000 + mobile 390×844)
```

Local Playwright note: on NixOS the bundled headless shell may lack system libraries. `playwright.config.ts` automatically uses `/run/current-system/sw/bin/chromium` when present, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium`. CI installs Playwright's Chromium with `npx playwright install --with-deps chromium`.

## Architecture

```text
src/
  App.tsx                  hash routes, progress wiring, topbar/footer
  book.ts                  book identity (title, keys, accent #4F8BFF)
  content/
    types.ts               Chapter, Section, CodeScene/CodeStep, DiagramSpec, Checkpoint
    levels.ts              L1/L2/L3 metadata
    diagrams.ts            17 hand-authored step-driven SVG diagram specs
    chapters/              17 chapter data files + index.ts (source of truth)
  guide/
    transcript.ts          transcript parsing, deterministic word timing, step-time resolution
    highlight.ts           local per-line tokenizer (YAML, bash, Go/JSON, plain)
  hooks/
    useChapterPlayer.ts    timeline clock, play/pause, sections, steps, completion
    useHashRoute.ts        hash router incl. deep-linked section
    useProgress.ts         localStorage schema: completed, sections, quiz, last
    usePrefersReducedMotion.ts
    useAccent.ts           accent swatches (default #4F8BFF)
  components/
    Home.tsx               cover with WaveField, chapter progress, Continue
    ChapterPlayer.tsx      split layout, outline, keyboard shortcuts, transport
    Transcript.tsx         scrolling transcript with active-word highlighting
    CodePanel.tsx          frames, focus/dim, annotations, copy, local highlighting
    ChapterDiagram.tsx     step-driven SVG diagram with clickable nodes
    SelectorDemo.tsx       embedded label-selector playground
    CheckpointQuiz.tsx     checkpoint question + explanation
    Labs.tsx               lab index/page + LabEmbed (used inside chapters)
    RichText.tsx, Topbar.tsx, WaveField.tsx
  labs/                    6 interactive lab components + labs.css + registry
  styles.css               tokens, cover, chapter player, components + lab helpers
tests/smoke.spec.ts        Playwright smoke coverage (desktop + mobile)
```

No Three.js, React Three Fiber, Drei or 3D stage engine remains. The only canvas is the cover's 2D `WaveField`. Fonts (OpenMono, Inter) are local `.woff2` files; syntax highlighting is local.

## Content model & rules

Each chapter in `src/content/chapters/*.ts` is a `Chapter`:

- `id`, `order`, `level`, `concept`, `title`, `subtitle`, `minutes`, `objectives`, `commands`, `checkpoint`, optional `labId`
- `sections[]`: `id`, `title`, `kicker`, `transcript` (paragraphs with `**bold**`, `*italic*`, `` `code` ``), optional `code` scene, optional `demo`/`labId`/`checkpoint`
- A `code` scene has `lang`, `label`, `source`, optional `baseReveal`, and `steps[]` with `at` (a phrase that exists in the transcript), optional `occurrence`, `source` (replace/morph the code), `reveal`, `focus` (line substrings), and `annotation`
- `src/content/diagrams.ts` holds one `DiagramSpec` per chapter (`nodes`, `edges`, `steps`). Section index maps to diagram step; lab/checkpoint sections clamp to the last step or show an overview when extended
- Keep sections short, preserve factual accuracy, keep `at` phrases verbatim in the transcript, and give every code scene steps that reveal/focus something meaningful
- Lab sections (`labId` set) and checkpoints (`checkpoint: true`) carry no code; they render the lab/quiz in the right pane
- No audio files, speech synthesis, TTS or fake voiceover UI; timing stays deterministic and reduced-motion safe

After editing content, run `npm run typecheck` and `npm run test:e2e`. When adding a chapter, add its `DiagramSpec` and register the chapter in `src/content/chapters/index.ts`; when adding a step, make sure the trigger phrase appears in the transcript.

## Deploy

`.github/workflows/deploy.yml` runs on pushes to `main` and pull requests: `npm ci`, `npm run typecheck`, `npm run build`, installs Chromium and runs the Playwright smoke suite; only a green `main` run uploads the Pages artifact and deploys. The portfolio's Study Books landing page links here via `https://abeb.tech/study/kubernetes/`.
