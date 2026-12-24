// 公開前に実行する： node tools/build.mjs
//  - sw.js を作り直す（中身が変わったときだけ版が変わり、遊んでいる人の端末にも新しい版が届く）
//  - --single 出力先.html を付けると、1ファイル版も書き出す
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = rd('index.html'), refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]), icons = JSON.parse(rd('manifest.webmanifest')).icons.map(i => i.src);
const files = [...new Set(['index.html', ...refs, ...icons])], hash = crypto.createHash('sha256');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const sw = `// tools/build.mjs が作るファイル。直接編集しない
const PREFIX = 'delivery-mobile-', CACHE = PREFIX + '${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./', ...files.filter(f => f !== 'index.html')], null, 2)};
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (e.request.mode === 'navigate' ? await c.match('./') : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
`;
fs.writeFileSync(path.join(root, 'sw.js'), sw); console.log('sw.js', files.length + 'ファイル');
const i = process.argv.indexOf('--single');
if (i > 0) {
  const one = html.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n/g, '')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>\n${rd(f)}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${rd(f)}</script>`);
  fs.writeFileSync(process.argv[i + 1], one); console.log(process.argv[i + 1], Math.round(one.length / 1024) + 'KB');
}
