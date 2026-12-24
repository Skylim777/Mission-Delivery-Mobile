// 指での操作と、オフラインで開けることを確かめる： node test/touch.mjs（要 playwright）
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]).replace(/^\/game\//, ''); f = path.join(root, f || 'index.html'); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'text/plain' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://localhost:${srv.address().port}/game/`;
const b = await chromium.launch(); let ng = 0; const ok = (n, v) => { console.log(v ? 'OK' : 'NG', n); if (!v) ng++; };
for (const [name, width, height] of [['縦', 390, 844], ['横', 844, 390]]) {
  const cx = await b.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true }), p = await cx.newPage(), cdp = await cx.newCDPSession(p), errs = []; p.on('pageerror', e => errs.push(e.message));
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const mid = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s);
  const tap = async s => { const [x, y] = typeof s === 'string' ? await mid(s) : s; await touch('touchStart', x, y); await p.waitForTimeout(40); await touch('touchEnd'); };
  const btn = async t => { await p.waitForTimeout(380); await p.locator('#sheet button', { hasText: t }).first().tap(); };
  const is = async f => { try { await p.waitForFunction(f, null, { timeout: 6000 }); return true; } catch (e) { return false; } };
  await p.goto(url); await is(() => Game.mode === 'title' && UI.menus.length);
  await btn('はじめから'); ok(name + ' 名前の画面が出る', await is(() => !$('names').hidden));
  await p.fill('#names input[name=haru]', ' たろう　さんです'); await p.locator('#names button').tap(); ok(name + ' 名前は5文字まで', await is(() => G.names.haru === 'たろうさん' && $('names').hidden));
  ok(name + ' プロローグが始まる', await is(() => Game.mode === 'movie'));
  await p.evaluate(() => { reset(); initVitals('haru'); Game.fade = 0; loadMap('tokyo', 10, 16, 'down'); F.map.foes = []; });
  ok(name + ' 音が出せる状態', await is(() => Snd.ac && Snd.ac.state === 'running'));
  await is(() => $('app').dataset.state === 'move'); const [sx, sy] = await mid('#stick'), x0 = await p.evaluate(() => F.x);
  await touch('touchStart', sx, sy); await touch('touchMove', sx + 30, sy); ok(name + ' スティックで歩く', await is(`F.x > ${x0} + 12 && !In.held.dash`));
  await touch('touchMove', sx + 70, sy); ok(name + ' 大きく倒すとダッシュ', await is(() => In.held.dash && In.held.right));
  await touch('touchMove', sx - 40, sy - 40); ok(name + ' ななめ', await is(() => In.held.left && In.held.up && !In.held.right)); await touch('touchEnd'); ok(name + ' 離すと止まる', await is(() => !DIRS.some(k => In.held[k]) && !In.held.dash));
  await p.evaluate(() => { const e = F.map.ents.find(e => e.id === 'kenta'); F.x = e.x; F.y = e.y + 18; F.dir = 'up'; camera(); });
  ok(name + ' 相手の前で「はなす」が光る', await is(() => $('btnA').classList.contains('on') && $('btnA').textContent === 'はなす')); await tap('#btnA'); ok(name + ' 話しかける', await is(() => UI.dlg));
  await is(() => UI.dlg && UI.dlg.n > 1); await tap([width / 2, 200]); await is(() => UI.dlg.done); const l = await p.evaluate(() => UI.dlg.page.join()); await tap([width / 2, 200]); ok(name + ' タップで会話が進む', await is(`!UI.dlg || UI.dlg.page.join() !== ${JSON.stringify(l)}`));
  await p.evaluate(() => { reset(); Game.fade = 0; loadMap('tokyo', 10, 16, 'down'); F.map.foes = []; }); await is(() => $('app').dataset.state === 'move');
  await tap('#btnM'); ok(name + ' メニューが開く', await is(() => UI.menus.length)); await btn('アイテム'); await btn('缶コーヒー'); ok(name + ' アイテムを使う', await is(() => G.chars.haru.items.length === 2)); await btn('とじる'); ok(name + ' メニューを閉じる', await is(() => !Game.busy));
  await p.evaluate(() => { window.pk = undefined; run(async () => { pk = await ask('', 'テスト', ['い', 'ろ']); }); }); await is(() => UI.menus.length);
  await p.evaluate(() => { syncPanel(); UI.menus[0].t = 0; $('sheet').children[0].click(); }); await p.waitForTimeout(150); ok(name + ' 出た直後の誤タップは無視', await p.evaluate(() => pk === undefined)); await btn('ろ'); ok(name + ' 選択肢を選ぶ', await is(() => pk === 1));
  await p.evaluate(() => { run(() => battle(['crow', 'crow'].map(k => FOES[k] ? k : Object.keys(FOES).find(i => !FOES[i].boss)))); }); await is(() => UI.menus.length && Game.mode === 'battle'); await btn('こうげき'); await is(() => UI.menus.length && UI.menus[0].foes); await p.waitForTimeout(350);
  await tap(await p.evaluate(() => { const r = cv.getBoundingClientRect(), f = B.foes[1]; return [r.x + (f.x + View.fx) * View.k, r.y + (120 + View.frameY()) * View.k]; })); ok(name + ' 敵を直接タップしてねらう', await is(() => B.ring && B.ring.f === B.foes[1]));
  await is(() => B.ring && B.ring.t >= 27); await tap([width / 2, 200]); ok(name + ' 輪のタイミングをタップ', await is(() => B.foes[1].hp < B.foes[1].max));
  await p.setViewportSize({ width: height, height: width }); ok(name + ' 回転に追従する', await is(() => View.wide === (innerWidth > innerHeight) && Math.abs(cv.getBoundingClientRect().width - innerWidth) < 4));
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await cx.setOffline(true); await p.reload(); ok(name + ' オフラインでも開ける', await is(() => typeof Game !== 'undefined' && Game.mode === 'title' && document.fonts.check('16px DotGothic16')));
  ok(name + ' エラーなし ' + errs.join(), !errs.length); await cx.close();
}
await b.close(); srv.close(); console.log(ng ? `NG ${ng}件` : 'すべてOK'); process.exit(ng ? 1 : 0);
