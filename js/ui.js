'use strict';
// ───────────── ウィンドウ・会話・選択肢 ─────────────
const UI = { dlg: null, menus: [], toast: null, drawers: [] };

function box(x, y, w, h) {
  R(x + 2, y, w - 4, h, '#f3e9d2'); R(x, y + 2, w, h - 4, '#f3e9d2'); R(x + 1, y + 1, w - 2, h - 2, '#f3e9d2');
  R(x + 2, y + 2, w - 4, h - 4, '#b5384c'); R(x + 4, y + 3, w - 8, h - 6, '#17152b'); R(x + 3, y + 4, w - 6, h - 8, '#17152b');
}
const NOHEAD = '、。！？」』）ー…っゃゅょッャュョ・〜～)!?,.';
function wrap(str, width) {          // 空白で折り返す。長い語だけ文字単位で割る
  const lines = [];
  for (const para of str.split('\n')) {
    let line = '';
    for (const word of para.split(/(?<=[ 　])/)) {
      if (textW((line + word).trimEnd()) <= width) { line += word; continue; }
      if (line && textW(word.trimEnd()) <= width) { lines.push(line.trimEnd()); line = word; continue; }
      for (const ch of word) {
        if (textW(line + ch) > width && !NOHEAD.includes(ch)) { lines.push(line.trimEnd()); line = ''; }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
// 文の切れ目（改行）を優先してページに分ける
function paginate(text, per) {
  const pages = [[]];
  for (const para of text.split('\n')) {
    const ls = wrap(para, 280); let p = pages[pages.length - 1];
    if (p.length && p.length + ls.length > per) pages.push(p = []);
    for (const l of ls) { if (p.length === per) pages.push(p = []); p.push(l); }
  }
  return pages;
}
// 会話。opt: pos(bottom/top/cap) keep(閉じずに残す) auto(自動で進むコマ数)
async function say(name, text, opt = {}) {
  const pos = opt.pos || (Game.mode === 'movie' ? 'cap' : Game.mode === 'battle' ? 'top' : 'bottom');
  const pages = paginate(text, pos === 'top' ? 2 : 3);
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i], total = page.join('').length;
    const d = UI.dlg = { name, page, pos, n: 0, total, t: 0, done: false };
    await until(() => {
      d.t++;
      if (d.n < total) {
        if (In.take('a') || In.take('b')) d.n = total;
        else { d.n += In.held.b ? 4 : 1; if (d.t % 4 === 1 && name) Snd.sfx('blip'); }
        return false;
      }
      return true;
    });
    d.done = true; d.t = 0;
    if (opt.keep && i === pages.length - 1) return;
    await until(() => In.take('a') || In.take('b') || (opt.auto && ++d.t > opt.auto));
  }
  UI.dlg = null;
}
const tell = (text, opt) => say('', text, opt);

// 選択肢。戻り値は番号（キャンセルは -1）。表示は js/touch.js がボタンで行う
async function menu(items, o = {}) {
  items = items.map(i => typeof i === 'string' ? { t: i } : i);
  const cols = o.cols || 1, m = { items, cols, sel: o.sel || 0, t: 0, desc: o.desc, cancel: o.cancel !== false, foes: o.foes, pick: null };
  UI.menus.push(m);
  const r = await until(() => {
    m.t++; if (UI.menus[UI.menus.length - 1] !== m) return false;
    if (m.pick !== null) {                  // ボタンが押された
      const p = m.pick; m.pick = null; if (p < 0) { Snd.sfx('no'); return -1; }
      m.sel = p; if (items[p].dis) { Snd.sfx('buzz'); return false; } Snd.sfx('ok'); return p + 1;
    }
    let s = m.sel; const n = items.length;
    if (In.take('up')) s = s - cols < 0 ? (Math.ceil(n / cols) - 1) * cols + s : s - cols;
    if (In.take('down')) s = s + cols >= n ? s % cols : s + cols;
    if (cols > 1) { if (In.take('left')) s = (s + n - 1) % n; if (In.take('right')) s = (s + 1) % n; }
    s = Math.min(s, n - 1);
    if (s !== m.sel) { m.sel = s; Snd.sfx('cur'); }
    if (In.take('a')) { if (items[m.sel].dis) { Snd.sfx('buzz'); return false; } Snd.sfx('ok'); return m.sel + 1; }
    if (m.cancel && In.take('b')) { Snd.sfx('no'); return -1; }
    return false;
  });
  UI.menus.splice(UI.menus.indexOf(m), 1);
  return r > 0 ? r - 1 : -1;
}
// 質問つき選択肢（会話まどを残したまま選ぶ）
async function ask(name, text, items, o = {}) {
  await say(name, text, { keep: true, pos: o.pos });
  const r = await menu(items, { cancel: false, ...o }); UI.dlg = null; return r;
}
function toast(text) { UI.toast = { text, t: 0 }; }

function drawUI() {
  const d = UI.dlg;
  if (d) {
    const top = d.pos === 'top', lh = 18, h = top ? 46 : d.pos === 'cap' ? 14 + 18 * Math.max(2, d.page.length) : 66, y = top ? 5 : H - h - 6;
    if (d.pos === 'cap' && !d.name) { R(0, y, W, H - y, '#0b0a16'); } else box(8, y, 304, h);
    if (d.name) { const w = textW(d.name, SM) + 14; R(16, y - 9, w, 15, '#f3e9d2'); R(17, y - 8, w - 2, 13, '#b5384c'); T(d.name, 23, y - 7.5, '#fff', SM); }
    let n = d.n; const ty = y + (d.pos === 'bottom' ? 7 : d.pos === 'cap' ? 8 : 6);
    d.page.forEach((l, i) => { if (n > 0) T(l.slice(0, n), 20, ty + i * lh, '#fdf8ec'); n -= l.length; });
    if (d.done && !UI.menus.length && Game.t % 40 < 26) { const a = 296, b = y + h - 11; R(a, b, 8, 2, '#ffd65a'); R(a + 1, b + 2, 6, 1, '#ffd65a'); R(a + 2, b + 3, 4, 1, '#ffd65a'); R(a + 3, b + 4, 2, 1, '#ffd65a'); }
  }
  for (const f of UI.drawers) f();
}
function drawToast(x0) {
  const o = UI.toast; if (!o || o.t > 170) return;
  const k = Math.min(1, o.t / 12, (170 - o.t) / 12), w = textW(o.text, SM) + 38 + x0, x = -w + w * k;
  R(x, 10, w, 18, '#17152bee'); R(x, 10, w, 1, '#ffd65a'); R(x, 27, w, 1, '#ffd65a'); T('目的', x + x0 + 6, 13.5, '#ffd65a', SM); T(o.text, x + x0 + 32, 13.5, '#fff', SM);
}
