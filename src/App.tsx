import { useEffect } from 'react';
import { BOOK } from './book';
import { ChapterPlayer } from './components/ChapterPlayer';
import { Home } from './components/Home';
import { LabPage, LabsPage } from './components/Labs';
import { Topbar } from './components/Topbar';
import { CHAPTERS, CHAPTERS_BY_ID } from './content/chapters';
import { useAccent } from './hooks/useAccent';
import { useHashRoute } from './hooks/useHashRoute';
import { useProgress } from './hooks/useProgress';
import { LABS } from './labs/registry';

function NotFound({ message }: { message: string }) {
  return (
    <section className="not-found">
      <span className="anno anno-weak">404 · not found</span>
      <h1 className="page-title">{BOOK.notFoundTitle}</h1>
      <p className="page-lede">{message}</p>
      <div className="hero-actions">
        <a className="btn btn-ink" href="#/">
          Back to cover
        </a>
        <a className="btn btn-ghost" href="#/labs">
          Open labs
        </a>
      </div>
    </section>
  );
}

export default function App() {
  const route = useHashRoute();
  const [accent, setAccent] = useAccent();
  const progress = useProgress();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route.name, route.name === 'lesson' || route.name === 'lab' ? route.id : '']);

  useEffect(() => {
    if (route.name === 'lesson') {
      const chapter = CHAPTERS_BY_ID[route.id];
      document.title = chapter ? `${chapter.title} — ${BOOK.title} study book` : `${BOOK.title} — ${BOOK.tagline}`;
    } else if (route.name === 'labs') {
      document.title = `Labs — ${BOOK.title} study book`;
    } else if (route.name === 'lab') {
      const lab = LABS[route.id];
      document.title = lab ? `${lab.title} — ${BOOK.title} study book` : `${BOOK.title} — ${BOOK.tagline}`;
    } else {
      document.title = `${BOOK.title} — ${BOOK.tagline}`;
    }
  }, [route]);

  const active =
    route.name === 'home' ? 'home' : route.name === 'labs' || route.name === 'lab' ? 'labs' : route.name === 'lesson' ? 'chapter' : undefined;

  let page;
  if (route.name === 'home') {
    page = <Home chapters={CHAPTERS} labs={LABS} accent={accent} progress={progress.state} onReset={progress.reset} />;
  } else if (route.name === 'lesson') {
    const chapter = CHAPTERS_BY_ID[route.id];
    page = chapter ? (
      <ChapterPlayer
        key={`${chapter.id}:${route.section ?? ''}`}
        chapter={chapter}
        initialSectionId={route.section}
        progress={progress.state}
        onSectionComplete={progress.markSection}
        onComplete={progress.markComplete}
        onQuiz={progress.recordQuiz}
        onLast={progress.setLast}
      />
    ) : (
      <NotFound message={`No chapter with id “${route.id}”.`} />
    );
  } else if (route.name === 'labs') {
    page = <LabsPage labs={LABS} />;
  } else if (route.name === 'lab') {
    const lab = LABS[route.id];
    page = lab ? (
      <LabPage lab={lab} labs={LABS} chapters={CHAPTERS} />
    ) : (
      <NotFound message={`No lab with id “${route.id}”.`} />
    );
  } else {
    page = <NotFound message="That page does not exist." />;
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Topbar accent={accent} onAccent={setAccent} active={active} />
      <main id="main">{page}</main>
      {route.name !== 'lesson' && (
        <footer className="site-footer">
          <span className="anno anno-weak">
            © {new Date().getFullYear()} {BOOK.author} · {BOOK.title} study book
          </span>
          <span className="site-footer-links">
            <a href="#/">Cover</a>
            <a href="#/labs">Labs</a>
            <a href={BOOK.portfolioUrl} target="_blank" rel="noopener noreferrer">
              abeb.tech ↗
            </a>
            <a href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
              GitHub ↗
            </a>
          </span>
        </footer>
      )}
    </>
  );
}
