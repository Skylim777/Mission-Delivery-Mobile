'use strict';
// ───────────── スマホ専用：画面の割りつけ・タッチ操作・選択肢ボタン・名前入力 ─────────────
// View は端末に合わせた「見える範囲」。フィールドとバトルの背景は View 全体に、
// ムービーや会話は 320×224 の「枠」に描く。枠の位置は frameAt() が決める。
const $ = id => document.getElementById(id);
const View = {
  w: BW, h: BH, k: 1, wide: false, sl: 0, side: 0, shift: 0, fx: 0,
  layout() {
    const app = $('app'), cs = getComputedStyle($('probe')), px = k => parseFloat(cs[k]) || 0;
    const w = app.clientWidth, h = app.clientHeight, st = px('paddingTop'), sr = px('paddingRight'), sb = px('paddingBottom'), sl = px('paddingLeft');
    if (!w || !h) return;
    this.wide = w > h; let top = 0, k;
    const SIDE = 150;                                   // 横持ちで選択肢を出す幅
    if (this.wide) {
      k = Math.min(h / BH, (w - sl - sr - SIDE) / BW); this.w = Math.ceil(w / k); this.h = Math.ceil(h / k); this.sl = sl / k;
      this.side = clamp(w - sl - sr - BW * k - 8, SIDE, 280); this.shift = sl / k;
    } else {
      // 縦持ち：下に操作パネルを 230px 以上のこし、残りをゲーム画面にする。背の低い端末では横に余白をとる
      const room = h - st - sb - 230; k = Math.min(w / BW, room / BH); top = st;
      this.w = Math.ceil(w / k); this.h = clamp(Math.floor(room / k), BH, 360); this.sl = 0; this.shift = (this.w - BW) / 2;
    }
    this.k = k; app.classList.toggle('wide', this.wide); app.classList.toggle('tall', !this.wide);
    const cw = this.w * k, ch = this.h * k;
    if (cv.width !== this.w * S || cv.height !== this.h * S) { cv.width = this.w * S; cv.height = this.h * S; }
    Object.assign(cv.style, { width: cw + 'px', height: ch + 'px', left: '0', top: top + 'px' });
    const p = $('panel').style; if (this.wide) { p.top = p.left = p.right = p.bottom = ''; } else { p.top = top + ch + 'px'; p.left = p.right = p.bottom = '0'; }
    $('sheet').style.width = this.wide ? this.side + 'px' : '';
    this.fx = this.frameX(); Stick.home(); if (F.map) { fitZoom(); camera(); } if (Game.mode !== 'boot') render();
  },
  frameX() { return this.wide && !(UI.menus.length || Game.mode === 'battle') ? (this.w - BW) / 2 : this.shift; },
  tick() { const t = this.frameX(); this.fx = Math.abs(t - this.fx) < .5 ? t : this.fx + (t - this.fx) * .25; },
  // フィールドの会話とタイトルは下づめ、ムービーとバトルは中央
  frameY() { return Math.floor(Game.mode === 'field' || Game.mode === 'title' ? this.h - BH : (this.h - BH) / 2); },
  // 画面上の位置 → 枠の中の座標
  toFrame(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / this.k - this.fx, (e.clientY - r.top) / this.k - this.frameY()]; },
};
function inView(f) { W = View.w; H = View.h; try { f(); } finally { W = BW; H = BH; } }
function inFrame(f, clip) {
  ctx.save(); ctx.translate(Math.round(View.fx * S) / S, View.frameY());
  if (clip) { ctx.beginPath(); ctx.rect(0, 0, BW, BH); ctx.clip(); }
  f(); ctx.restore();
}

// ── 移動スティック：触れた場所が中心になる。大きく倒すとダッシュ ──
const DIRS = ['up', 'down', 'left', 'right'];
const Stick = {
  id: null, x: 0, y: 0, t: 0, moved: false,
  home() {
    const z = $('zone'), w = z.clientWidth, h = z.clientHeight; if (!w) { this.lost = true; return; } this.lost = false;
    const sb = parseFloat(getComputedStyle($('probe')).paddingBottom) || 0;
    this.put(View.wide ? View.sl * View.k + 92 : Math.min(w / 2, 112), View.wide ? h - sb - 84 : (h - sb) / 2);
  },
  put(x, y) { this.x = x; this.y = y; $('stick').style.left = x + 'px'; $('stick').style.top = y + 'px'; },
  start(e) {
    const r = $('zone').getBoundingClientRect(); this.id = e.pointerId; this.moved = false; this.t = performance.now();
    this.put(clamp(e.clientX - r.left, 50, r.width), clamp(e.clientY - r.top, 50, Math.max(50, r.height - 50))); this.cx = r.left + this.x; this.cy = r.top + this.y; this.move(e);
  },
  move(e) {
    const dx = e.clientX - this.cx, dy = e.clientY - this.cy, d = Math.hypot(dx, dy), on = {};
    if (d > 12) {
      this.moved = true; const a = Math.atan2(dy, dx), c = Math.cos(a), s = Math.sin(a);   // 8方向
      on.right = c > .383; on.left = c < -.383; on.down = s > .383; on.up = s < -.383; on.dash = d > 50;
    }
    for (const k of [...DIRS, 'dash']) on[k] ? In.press(k) : In.release(k);
    const q = Math.min(1, 46 / (d || 1)); $('stick').firstElementChild.style.transform = `translate(${dx * q}px,${dy * q}px)`; $('stick').classList.toggle('dash', !!on.dash);
  },
  end() {
    if (this.id === null) return; this.id = null; for (const k of [...DIRS, 'dash']) In.release(k);
    $('stick').firstElementChild.style.transform = ''; $('stick').classList.remove('dash'); this.home();
  },
};
(function bind() {
  const zone = $('zone'), panel = $('panel'); let holdT = 0;
  const grab = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (x) { /* すでに離れている */ } };
  zone.addEventListener('pointerdown', e => { if (Stick.id !== null) return; e.stopPropagation(); grab(zone, e); Stick.start(e); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === Stick.id) Stick.move(e); });
  zone.addEventListener('pointerup', e => { if (e.pointerId !== Stick.id) return; const tap = !Stick.moved && performance.now() - Stick.t < 260; Stick.end(); if (tap) In.queue.a = true; });
  zone.addEventListener('pointercancel', e => { if (e.pointerId === Stick.id) Stick.end(); });
  // 画面タップ：会話送り、バトルのタイミング、調べる。長押しで文字の早送り
  const tap = e => {
    if ($('app').dataset.state === 'menu') { if (e.currentTarget === cv) pickFoe(e); return; }
    In.queue.a = true; clearTimeout(holdT); holdT = setTimeout(() => { if (Game.mode !== 'field' || Game.busy) In.held.b = true; }, 350);
  };
  const up = () => { clearTimeout(holdT); In.held.b = false; };
  cv.addEventListener('pointerdown', tap); panel.addEventListener('pointerdown', e => { if (e.target === panel) tap(e); });
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  $('btnA').addEventListener('pointerdown', e => { e.stopPropagation(); In.queue.a = true; });
  $('btnM').addEventListener('pointerdown', e => { e.stopPropagation(); In.queue.menu = true; });
  // iOS は指を離したときにしか音を出せるようにならない
  for (const k of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(k, () => Snd.unlock(), { passive: true });
  for (const k of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(k, e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  // キーボードで選んでいるときだけ、選択中のボタンに色をつける
  addEventListener('keydown', () => $('app').classList.add('keys')); addEventListener('pointerdown', () => $('app').classList.remove('keys'));
  addEventListener('blur', () => Stick.end());
  // 裏に回ったら音を止めてセーブ
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { Stick.end(); In.clear(); if (Game.mode === 'field' && !Game.busy && F.map) save(); if (Snd.ac) Snd.ac.suspend(); } else if (Snd.ac) Snd.ac.resume();
  });
})();
function pickFoe(e) {
  const m = UI.menus[UI.menus.length - 1]; if (!m || !m.foes || m.t < GUARD) return;
  const [x, y] = View.toFrame(e); let best = -1, bd = 1e9; if (y < 20 || y > 180) return;
  m.foes.forEach((f, i) => { const d = Math.abs(f.x - x); if (d < bd && d < f.img.width / 2 + 16) { bd = d; best = i; } });
  if (best >= 0) m.pick = best;
}

// ── 選択肢を大きなボタンで出す ──
const GUARD = 16;        // 会話を連打していて まちがって選ばないための待ち（コマ数）
let shown = null, shownSel = -1;
function syncPanel() {
  const m = UI.menus[UI.menus.length - 1] || null, app = $('app'), sheet = $('sheet');
  const state = m ? 'menu' : Game.mode === 'field' && !Game.busy ? 'move' : 'tap';
  if (app.dataset.state !== state) { if (state !== 'move') Stick.end(); app.dataset.state = state; }
  if (state === 'move') {
    if (Stick.lost) Stick.home();
    const a = findAct(), t = !a ? 'しらべる' : a.talk && a.look ? 'はなす' : 'しらべる', b = $('btnA'); b.classList.toggle('on', !!a); if (b.textContent !== t) b.textContent = t;
  }
  if (state === 'tap') {
    const ring = !!B.ring && Game.mode === 'battle', t = ring ? '輪が かさなったら タップ！' : UI.dlg && UI.dlg.done ? 'タップで つづける' : '', h = $('hint');
    if (h.textContent !== t) h.textContent = t; h.classList.toggle('ring', ring);
  }
  if (m !== shown) {
    shown = m; shownSel = -1; sheet.textContent = ''; if (!m) return;
    const long = Math.max(...m.items.map(i => textW(i.t) + (i.r ? textW(i.r, SM) + 8 : 0))) > 118, desc = !!m.desc, five = m.items.length === 5 && !desc && !long;
    sheet.className = m.items.length > 3 && !long && !desc ? 'two' + (five ? ' lead' : '') : '';
    m.items.forEach((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.append(it.t); if (it.dis) { b.className = 'dis'; b.setAttribute('aria-disabled', 'true'); }
      if (it.r) { const s = document.createElement('small'); s.textContent = it.r; b.append(s); }
      const d = desc && m.desc(i); if (d) { const s = document.createElement('em'); s.textContent = d; b.append(s); }
      b.addEventListener('click', () => { if (m.t >= GUARD) m.pick = i; }); sheet.append(b);
    });
    if (m.cancel && !/^(とじる|やめる|もどる)$/.test(m.items[m.items.length - 1].t)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'back'; b.textContent = 'もどる'; b.addEventListener('click', () => { if (m.t >= GUARD) m.pick = -1; }); sheet.append(b); }
    // はみ出すときは上づめにしてスクロールさせる
    sheet.style.alignContent = ''; if (sheet.scrollHeight > sheet.clientHeight + 1) sheet.style.alignContent = 'start'; sheet.scrollTop = 0;
  }
  if (m && m.sel !== shownSel) { const L = sheet.children; if (L[shownSel]) L[shownSel].classList.remove('sel'); if (L[m.sel]) { L[m.sel].classList.add('sel'); if (shownSel >= 0) L[m.sel].scrollIntoView({ block: 'nearest' }); } shownSel = m.sel; }
}

// ── 名前入力：5人ぶんを1画面で。端末のキーボードで打てる ──
const cleanName = s => [...s.replace(/[\s\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '')].slice(0, 5).join('');
function nameForm() {
  const el = $('names'); el.textContent = ''; const box = document.createElement('div'), add = (tag, text, to = box) => { const x = document.createElement(tag); if (text) x.textContent = text; to.append(x); return x; };
  add('h1', '登場人物の 名前'); add('p', 'そのままでも はじめられます。変えるときは 名前を タップ（5文字まで）。');
  const inp = {};
  for (const [k, q] of [['haru', '主人公'], ['kenta', '数十年来の友人'], ['misaki', '友人の彼女'], ['liam', 'カナダの友だち'], ['jake', 'アメリカの友だち']]) {
    const l = add('label'), c = add('canvas', '', l), s = sprite(k, 'down', 0); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0);
    add('span', q, l); const i = inp[k] = add('input', '', l); i.value = DEFN[k]; i.name = k; i.autocapitalize = 'off'; i.spellcheck = false; i.enterKeyHint = 'done';
    i.addEventListener('focus', () => i.select()); i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); i.blur(); } });
  }
  add('button', 'この名前で はじめる').type = 'submit'; el.append(box); el.hidden = false; el.scrollTop = 0;
  return new Promise(done => { el.onsubmit = e => { e.preventDefault(); if (el.hidden) return; document.activeElement.blur(); el.hidden = true; Snd.sfx('get'); const r = {}; for (const k in inp) r[k] = cleanName(inp[k].value) || DEFN[k]; done(r); }; });
}

// ── 全画面（対応している端末だけ）とオフライン対応 ──
const standalone = () => matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone === true;
const canFull = () => !!document.fullscreenEnabled && !standalone() || !!document.fullscreenElement;
async function toggleFull() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { Snd.sfx('buzz'); } }
const buzz = n => { if (Snd.on && navigator.vibrate) try { navigator.vibrate(n); } catch (e) { /* 振動できない環境 */ } };
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => { /* 使えなくても遊べる */ });

(function start() {
  const p = document.createElement('div'); p.id = 'probe'; p.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;padding:var(--st) var(--sr) var(--sb) var(--sl)'; $('app').append(p);
  View.layout(); new ResizeObserver(() => { if (!$('names').contains(document.activeElement)) View.layout(); }).observe($('app'));
  addEventListener('orientationchange', () => setTimeout(() => View.layout(), 250));
})();
