import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'lesson'; id: string; section?: string }
  | { name: 'labs' }
  | { name: 'lab'; id: string };

export function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  if (!clean) return { name: 'home' };
  const parts = clean.split('/').map(decodeURIComponent);
  if ((parts[0] === 'lesson' || parts[0] === 'chapter') && parts[1]) {
    return { name: 'lesson', id: parts[1], section: parts[2] || undefined };
  }
  if (parts[0] === 'labs') {
    if (parts[1]) return { name: 'lab', id: parts[1] };
    return { name: 'labs' };
  }
  return { name: 'home' };
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(hash: string): void {
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}

export function routeKey(route: Route): string {
  if (route.name === 'lesson') return `lesson:${route.id}`;
  if (route.name === 'lab') return `lab:${route.id}`;
  return route.name;
}
