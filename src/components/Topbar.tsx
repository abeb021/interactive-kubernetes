import { useEffect, useRef, useState } from 'react';
import { BOOK } from '../book';
import { ACCENTS } from '../hooks/useAccent';

export function Topbar({
  accent,
  onAccent,
  active,
}: {
  accent: string;
  onAccent: (color: string) => void;
  active?: 'home' | 'labs' | 'chapter';
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) setPickerOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  return (
    <header className="topbar">
      <a className="top-logo" href="#/" aria-label={`${BOOK.title} study book home`}>
        <span className="top-logo-mark" aria-hidden="true">
          /
        </span>
        <span className="top-logo-word">
          {BOOK.wordmark}
          <span className="top-logo-suffix">{BOOK.suffix}</span>
        </span>
      </a>
      <nav className="top-nav" aria-label="Primary">
        <a href="#/" className={active === 'home' || active === 'chapter' ? 'is-active' : undefined}>
          Chapters
        </a>
        <a href="#/labs" className={active === 'labs' ? 'is-active' : undefined}>
          Labs
        </a>
      </nav>
      <div className="top-right">
        <div className="top-swatches" role="group" aria-label="Accent color">
          {ACCENTS.map((color) => (
            <button
              key={color}
              type="button"
              className={`color-swatch${accent === color ? ' active' : ''}`}
              style={{ background: color }}
              onClick={() => onAccent(color)}
              aria-label={`Accent ${color}`}
              aria-pressed={accent === color}
            />
          ))}
        </div>
        <div className="top-mobile-picker" ref={pickerRef}>
          <button
            type="button"
            className="top-picker-btn"
            onClick={() => setPickerOpen((v) => !v)}
            aria-expanded={pickerOpen}
            aria-label="Accent color"
          >
            <span className="top-picker-dot" style={{ background: accent }} aria-hidden="true" />
            <span aria-hidden="true">color</span>
          </button>
          {pickerOpen && (
            <div className="top-picker-pop" role="group" aria-label="Accent color">
              {ACCENTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`color-swatch${accent === color ? ' active' : ''}`}
                  style={{ background: color }}
                  onClick={() => {
                    onAccent(color);
                    setPickerOpen(false);
                  }}
                  aria-label={`Accent ${color}`}
                  aria-pressed={accent === color}
                />
              ))}
            </div>
          )}
        </div>
        <a className="top-github" href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
      </div>
    </header>
  );
}
