import { BOOK } from '../book';
import { SoundToggle } from './SoundToggle';

export function Topbar({ active }: { active?: 'home' | 'labs' }) {
  return (
    <header className="site-topbar">
      <a className="site-brand" href="#/">
        {BOOK.title}
      </a>
      <nav className="site-nav" aria-label="Primary">
        <a href="#/" className={active === 'home' ? 'is-active' : undefined}>
          Chapters
        </a>
        <a href="#/labs" className={active === 'labs' ? 'is-active' : undefined}>
          Labs
        </a>
        <a href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
        <SoundToggle />
      </nav>
    </header>
  );
}
