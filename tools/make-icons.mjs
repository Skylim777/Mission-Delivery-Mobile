// ゲームのドット絵からアイコンを作る： node tools/make-icons.mjs（要 playwright）
import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch(), p = await b.newPage(); await p.goto(pathToFileURL(path.join(root, 'index.html')).href); await p.waitForFunction(() => typeof Game !== 'undefined' && Game.mode === 'title');
fs.mkdirSync(path.join(root, 'icons'), { recursive: true });
for (const [name, size, k] of [['icon-192', 192, 1.25], ['icon-512', 512, 1.25], ['maskable-512', 512, 1], ['apple-touch-icon', 180, 1.25]]) {
  const url = await p.evaluate(([size, k]) => {
    const art = mk(64, 64, p => {
      ['#0f1430', '#1a2048', '#272c60', '#343a76'].forEach((c, i) => p.r(0, i * 12, 64, 12, c));
      for (const [x, y] of [[6, 8], [16, 20], [54, 6], [47, 17], [9, 34], [57, 30], [30, 5]]) p.r(x, y, 2, 2, '#fff');
      p.r(0, 48, 64, 16, '#e4ebf5'); p.r(0, 48, 64, 1, '#fff'); const g = giftBox(1), w = Math.round(g.width * k), h = Math.round(g.height * k);
      p.g.drawImage(g, 32 - (w >> 1), 57 - h, w, h);
    });
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(art, 0, 0, size, size); return c.toDataURL();
  }, [size, k]);
  fs.writeFileSync(path.join(root, 'icons', name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
