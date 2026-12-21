# Interactive Kubernetes Study Book

**Live:** https://abeb021.github.io/interactive-kubernetes/ — also linked from https://abeb.tech/study/kubernetes/.

A browser-based study book for Kubernetes: concepts are split by **level** and **topic**, every lesson is a real 3D WebGL stage with a checkpoint, and each mechanism has a live simulator you can break and replay.

Built with Vite + React + TypeScript. No backend, no account — progress is stored locally in the browser.

## What is inside

- **17 lessons across 3 levels**
  - `L1 Foundations` — cluster anatomy, API objects, pods, selectors, declarative workflow
  - `L2 Operator` — deployments and rollouts, services, ingress, configuration, probes, scheduling, stateful workloads
  - `L3 Architect` — pod networking and policies, RBAC and admission, observability, high availability, GitOps and progressive delivery
- **Real 3D WebGL stages for every lesson**: each scene is an isometric Three.js / React Three Fiber stage with extruded servers, databases and pods, floor grid, pedestal pads, lighting, shadows and animated packet paths. Drag to orbit, reset the view, and step through choreography that moves, reveals and highlights real objects as the explanation advances — plus keyboard arrows and scene scrubbing.
- **Checkpoints** after each lesson with immediate feedback and explanations; a correct answer marks the lesson complete.
- **6 interactive labs**
  - Scheduler Lab — filter/score/bind pods across nodes with taints, labels and capacity
  - Rollout Lab — `maxSurge` / `maxUnavailable` rolling updates and rollback
  - Service & Ingress Lab — selectors, readiness, endpoint routing and ingress paths
  - Probe Lab — liveness, readiness and startup probes on a simulated app
  - Resources & QoS Lab — requests, limits, throttling, OOMKill and QoS classes
  - NetworkPolicy Lab — default-allow vs isolation, peer and port rules
- **Progress tracking** with per-level meters, resume and reset.
- **Filterable curriculum** by level and concept, a full-screen contents sheet, and accent colour swatches.

## Design

The visual system matches the author's portfolio specimen style: near-black `#0c0c0c` plates, `#fafafa` ink, hairline rules, 11px mono annotations, square edges, local OpenMono + Inter fonts, and a switchable accent (default `#4F8BFF`). It supports keyboard navigation, focus-visible outlines, semantic landmarks, reduced-motion preferences and mobile layouts.

## Run locally

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Structure

```
src/
  components/   shell: cover, contents, lesson player, labs pages
  data/         levels + lesson content (types in src/data/types.ts)
  visuals/      Three.js / R3F engine + 17 step-driven 3D scenes (VISUALS registry)
  labs/         interactive simulators (LABS registry)
  hooks/        hash routing, localStorage progress, accent
  styles.css    design tokens + layout + shared lab helpers
```

Routes use hashes (`#/`, `#/lesson/<id>`, `#/labs`, `#/labs/<id>`) so the static build works from GitHub Pages or any subpath.

## Deploy

This public repo deploys its own static build with GitHub Actions Pages (`.github/workflows/deploy.yml`) on every push to `main`. The portfolio's Study Books landing page links here via `https://abeb.tech/study/kubernetes/`.
