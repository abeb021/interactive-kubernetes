// Content guard: word caps, trigger phrases, step counts and every section having a visual.
// Uses esbuild (already installed with Vite) to bundle the TS content for Node.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const work = mkdtempSync(join(tmpdir(), 'k8s-content-'));
const entry = join(work, 'entry.ts');
const out = join(work, 'entry.mjs');

writeFileSync(
  entry,
  `import { CHAPTERS } from ${JSON.stringify(join(root, 'src/content/chapters/index.ts'))};
import { buildTimeline } from ${JSON.stringify(join(root, 'src/guide/transcript.ts'))};
export { CHAPTERS, buildTimeline };
`,
);

esbuild.buildSync({
  entryPoints: [entry],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'silent',
});

const { CHAPTERS, buildTimeline } = await import(pathToFileURL(out).href);
rmSync(work, { recursive: true, force: true });

const issues = [];
const warnings = [];
let totalSections = 0;
let contentSections = 0;
let codeSections = 0;
let totalWords = 0;
let maxWords = 0;

const normalize = (word) => word.toLowerCase().replace(/[^a-z0-9-]/g, '');

for (const chapter of CHAPTERS) {
  const seenIds = new Set();
  for (const section of chapter.sections) {
    totalSections += 1;
    if (seenIds.has(section.id)) issues.push(`${chapter.id}: duplicate section id "${section.id}"`);
    seenIds.add(section.id);

    const timeline = buildTimeline(section);
    const isContent = !section.labId && !section.checkpoint;
    if (isContent) {
      contentSections += 1;
      const words = timeline.parsed.words.length;
      totalWords += words;
      maxWords = Math.max(maxWords, words);
      if (words > 70) issues.push(`${chapter.id}/${section.id}: ${words} words (cap is 70)`);
      else if (words > 50) warnings.push(`${chapter.id}/${section.id}: ${words} words (target <= 50)`);
    }

    if (!section.code && !section.labId && !section.checkpoint && !section.demo && section.diagramStep === undefined) {
      issues.push(`${chapter.id}/${section.id}: no visual (code, diagramStep, demo, lab or checkpoint)`);
    }

    if (section.code) {
      codeSections += 1;
      const steps = section.code.steps ?? [];
      if (steps.length < 1 || steps.length > 4) {
        issues.push(`${chapter.id}/${section.id}: ${steps.length} code steps (expected 1-4)`);
      }
      const normalizedWords = timeline.parsed.words.map((word) => normalize(word.text));
      steps.forEach((step, stepIndex) => {
        const phrase = step.at.split(/\s+/).map(normalize).filter(Boolean);
        let seen = 0;
        let found = false;
        for (let i = 0; i + phrase.length <= normalizedWords.length; i += 1) {
          let ok = true;
          for (let j = 0; j < phrase.length; j += 1) {
            if (normalizedWords[i + j] !== phrase[j]) {
              ok = false;
              break;
            }
          }
          if (ok) {
            seen += 1;
            if (seen === (step.occurrence ?? 1)) {
              found = true;
              break;
            }
          }
        }
        if (!found) {
          issues.push(`${chapter.id}/${section.id} step ${stepIndex + 1}: trigger "${step.at}" not found in transcript`);
        }
      });
      let lines = section.code.source.split('\n');
      for (const step of steps) {
        if (step.source !== undefined) lines = step.source.split('\n');
        for (const snippet of step.focus ?? []) {
          if (snippet && !lines.some((line) => line.includes(snippet))) {
            issues.push(`${chapter.id}/${section.id}: focus "${snippet}" matches no line in the frame source`);
          }
        }
        if (step.cursor && !lines.some((line) => line.includes(step.cursor))) {
          issues.push(`${chapter.id}/${section.id}: cursor "${step.cursor}" not in the frame source`);
        }
      }
    }
  }
}

const avgWords = contentSections ? (totalWords / contentSections).toFixed(1) : '0';
console.log(
  `Content: ${CHAPTERS.length} chapters, ${totalSections} sections (${contentSections} content, ${codeSections} code scenes).`,
);
console.log(`Prose: ${totalWords} words, average ${avgWords}, longest ${maxWords}.`);
if (warnings.length) console.log(`Warnings:\n  ${warnings.join('\n  ')}`);
if (issues.length) {
  console.error(`Issues (${issues.length}):\n  ${issues.join('\n  ')}`);
  process.exit(1);
}
console.log('Content checks passed.');
