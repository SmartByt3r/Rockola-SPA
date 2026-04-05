import { readdirSync, statSync, writeFileSync } from 'fs';
import { join, relative } from 'path';

const DIST = join(import.meta.dirname, '..', 'dist');

function walk(dir: string): string[] {
  const entries: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      entries.push(...walk(full));
    } else if (!name.endsWith('.gz') && !name.endsWith('.map')) {
      entries.push('/' + relative(DIST, full));
    }
  }
  return entries;
}

const files = walk(DIST).filter((f) => f !== '/sw.js');
const version = Date.now().toString(36);

const sw = `const CACHE_NAME = 'rockola-v${version}';
const PRECACHE_URLS = ${JSON.stringify(files, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html').then((cached) => cached || fetch(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
`;

writeFileSync(join(DIST, 'sw.js'), sw);
console.log(`SW generated: ${files.length} files precached, version ${version}`);
