import { useMemo } from 'react';
import { LEVELS_BY_ID } from '../content/levels';
import type { Chapter } from '../content/types';
import type { LabEntry } from '../labs/types';
import { Topbar } from './Topbar';

const pad2 = (n: number) => String(n).padStart(2, '0');

export function LabEmbed({ labId, labs }: { labId: string; labs: Record<string, LabEntry> }) {
  const lab = labs[labId];
  if (!lab) return null;
  const Component = lab.component;
  return (
    <div className="lab-embed" data-testid={`lab-embed-${labId}`}>
      <div className="lab-embed-head">
        <span className="lab-embed-kicker">Live simulator</span>
        <a className="lab-embed-link" href={`#/labs/${lab.id}`}>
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
    <div className="site-column-wrap">
      <div className="site-column">
        <Topbar active="labs" />
        <div className="list-head list-head--plain">
          <h1 className="list-head-label">Labs</h1>
          <span className="list-head-note">{labList.length} simulators</span>
        </div>
        <p className="page-intro">
          Small sandboxes for the mechanisms in the chapters. Change things, break them, and watch what happens.
        </p>
        <div className="lab-index">
          {labList.map((lab) => {
            const level = LEVELS_BY_ID[lab.level];
            return (
              <a className="lab-row" href={`#/labs/${lab.id}`} key={lab.id}>
                <span className="lab-row-copy">
                  <span className="lab-row-title">{lab.title}</span>
                  <span className="lab-row-sub">{lab.blurb}</span>
                </span>
                <span className="lab-row-meta">
                  {level?.name ?? lab.level}
                  <span aria-hidden="true"> →</span>
                </span>
              </a>
            );
          })}
        </div>
        <footer className="site-footer">
          <span className="footer-note">Runs entirely in this browser.</span>
          <span className="footer-links">
            <a className="footer-link" href="#/">
              Chapters
            </a>
          </span>
        </footer>
      </div>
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
  const related = chapters.filter((chapter) =>
    chapter.sections.some((section) => section.labId === lab.id),
  );
  const Component = lab.component;

  return (
    <div className="site-column-wrap">
      <div className="site-column site-column--wide">
        <Topbar active="labs" />
        <div className="lab-page-head">
          <div className="lab-page-crumb">
            <a href="#/labs">← Labs</a>
            <span>
              {level?.name ?? lab.level} · {pad2(index + 1)}/{pad2(labList.length)}
            </span>
          </div>
          <h1 className="lab-page-title">{lab.title}</h1>
          <p className="lab-page-blurb">{lab.blurb}</p>
          {related.length > 0 && (
            <div className="lab-page-related">
              <span>In chapters:</span>
              {related.map((chapter) => (
                <a key={chapter.id} href={`#/lesson/${chapter.id}`}>
                  {chapter.title}
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="lab-stage" aria-label={`${lab.title} simulator`}>
          <Component />
        </div>
        <nav className="lab-page-nav" aria-label="Lab navigation">
          {prev ? (
            <a href={`#/labs/${prev.id}`}>
              <span className="lab-page-nav-label">← previous</span>
              <span>{prev.title}</span>
            </a>
          ) : (
            <a href="#/labs">
              <span className="lab-page-nav-label">← back</span>
              <span>All labs</span>
            </a>
          )}
          {next ? (
            <a className="lab-page-nav-next" href={`#/labs/${next.id}`}>
              <span className="lab-page-nav-label">next →</span>
              <span>{next.title}</span>
            </a>
          ) : (
            <a className="lab-page-nav-next" href="#/">
              <span className="lab-page-nav-label">next →</span>
              <span>Back to chapters</span>
            </a>
          )}
        </nav>
      </div>
    </div>
  );
}
