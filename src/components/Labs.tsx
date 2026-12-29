import { useMemo } from 'react';
import { LEVELS_BY_ID } from '../content/levels';
import type { Chapter } from '../content/types';
import type { LabEntry } from '../labs/types';

const pad2 = (n: number) => String(n).padStart(2, '0');

export function LabEmbed({ labId, labs }: { labId: string; labs: Record<string, LabEntry> }) {
  const lab = labs[labId];
  if (!lab) return null;
  const Component = lab.component;
  return (
    <div className="lab-embed" data-testid={`lab-embed-${labId}`}>
      <div className="lab-embed-head">
        <span className="anno anno-weak">Live simulator · runs in your browser</span>
        <a className="mini-link" href={`#/labs/${lab.id}`}>
          Open full page ↗
        </a>
      </div>
      <Component />
    </div>
  );
}

export function LabsPage({ labs }: { labs: Record<string, LabEntry> }) {
  const labList = useMemo(() => Object.values(labs), [labs]);
  return (
    <div className="page">
      <section className="page-head">
        <div className="page-crumb anno anno-weak">
          <a href="#/">Cover</a> / labs
        </div>
        <div className="page-head-row">
          <h1 className="page-title">Interactive labs</h1>
          <span className="anno anno-weak">{labList.length} simulators · run in browser</span>
        </div>
        <p className="page-lede">
          Sandboxes for the mechanisms behind the chapters. Change parameters, step through time and watch how the
          system responds. Every lab is also embedded in its chapter, and nothing here can touch a real cluster.
        </p>
      </section>
      <section className="page-body">
        <div className="lab-grid">
          {labList.map((lab, index) => {
            const level = LEVELS_BY_ID[lab.level];
            return (
              <a className="lab-card" href={`#/labs/${lab.id}`} key={lab.id}>
                <div className="lab-card-top">
                  <span className="anno anno-weak">lab {pad2(index + 1)}</span>
                  <span className="anno anno-weak">
                    {level?.code ?? lab.level} · {lab.concept}
                  </span>
                </div>
                <h2>{lab.title}</h2>
                <p>{lab.blurb}</p>
                <span className="text-link">Open simulator →</span>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function LabPage({
  lab,
  labs,
  chapters,
}: {
  lab: LabEntry;
  labs: Record<string, LabEntry>;
  chapters: Chapter[];
}) {
  const labList = useMemo(() => Object.values(labs), [labs]);
  const index = labList.findIndex((item) => item.id === lab.id);
  const prev = index > 0 ? labList[index - 1] : null;
  const next = index >= 0 && index < labList.length - 1 ? labList[index + 1] : null;
  const level = LEVELS_BY_ID[lab.level];
  const related = chapters.filter((chapter) => chapter.labId === lab.id);
  const Component = lab.component;
  return (
    <div className="page">
      <section className="page-head">
        <div className="page-crumb anno anno-weak">
          <a href="#/">Cover</a> / <a href="#/labs">Labs</a> / {lab.title}
        </div>
        <div className="page-head-row">
          <h1 className="page-title">{lab.title}</h1>
          <span className="anno anno-weak">
            lab {pad2(index + 1)}/{pad2(labList.length)} · {level?.code ?? lab.level} · {lab.concept}
          </span>
        </div>
        <p className="page-lede">{lab.blurb}</p>
        {related.length > 0 && (
          <div className="related-row">
            <span className="anno anno-weak">related chapters</span>
            <div className="chip-row">
              {related.map((chapter) => (
                <a className="chip" key={chapter.id} href={`#/lesson/${chapter.id}`}>
                  {pad2(chapter.order)} · {chapter.title}
                </a>
              ))}
            </div>
          </div>
        )}
      </section>
      <section className="lab-stage" aria-label={`${lab.title} simulator`}>
        <Component />
      </section>
      <nav className="page-nav" aria-label="Lab navigation">
        {prev ? (
          <a className="page-nav-link" href={`#/labs/${prev.id}`}>
            <span className="anno anno-weak">← previous lab</span>
            <span>{prev.title}</span>
          </a>
        ) : (
          <a className="page-nav-link" href="#/labs">
            <span className="anno anno-weak">← back</span>
            <span>All labs</span>
          </a>
        )}
        {next ? (
          <a className="page-nav-link page-nav-next" href={`#/labs/${next.id}`}>
            <span className="anno anno-weak">next lab →</span>
            <span>{next.title}</span>
          </a>
        ) : (
          <a className="page-nav-link page-nav-next" href="#/">
            <span className="anno anno-weak">next →</span>
            <span>Back to cover</span>
          </a>
        )}
      </nav>
    </div>
  );
}


