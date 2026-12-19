// Sensei home: a menu of two apps (Drawing, Piano), what each has next, and one line
// about time spent. It also finishes a Dropbox sign-in (Dropbox returns here) and sends
// you back to the app you started it from.
import { finishConnect } from './ui/dropbox.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isoDay = d => d.toISOString().slice(0, 10);
const mins = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}`.trim(); };
function toast(t, ms = 5000) { const el = $('#toast'); el.textContent = t; el.hidden = false; setTimeout(() => { el.hidden = true; }, ms); }

// Dropbox comes back to this page with ?code=…; finish, then return to the app that asked.
finishConnect().then(back => { if (typeof back === 'string') location.replace(back); })
  .catch(e => toast('Dropbox: ' + e.message, 9000));

const draw = read('freehands.v1') || {}, piano = read('pianono.v1') || {};

function drawNext() {
  const t = draw.teacher, p = t?.plan;
  if (p && !p.used) return { k: 'Your teacher’s plan', text: p.plan.headline };
  const last = (draw.sessions || []).at(-1);
  return { k: last ? 'Next' : 'Start', text: last ? 'Today’s session' : 'Your first session sets your starting levels' };
}
function pianoNext() {
  const t = piano.teacher, p = t?.plan;
  if (p && !p.used) return { k: 'Your teacher’s plan', text: p.plan.headline };
  if (!piano.placement?.done) return { k: 'Start', text: 'A short placement: it finds your level at the keyboard' };
  return { k: 'Next', text: 'Today’s session' };
}
const lastDrew = (draw.sessions || []).at(-1)?.date, lastPlayed = piano.sessions?.at?.(-1)?.date || Object.keys(piano.day || {}).sort().at(-1);

// Seconds per day for the last 7 days. Drawing keys days in UTC (ISO), piano in local time.
const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
const dSec = days.map(d => draw.days?.[isoDay(d)] || 0), pSec = days.map(d => piano.day?.[ymd(d)] || 0);
const dWeek = dSec.reduce((a, b) => a + b, 0), pWeek = pSec.reduce((a, b) => a + b, 0);
const max = Math.max(1, ...days.map((_, i) => dSec[i] + pSec[i]));
const midi = !!navigator.requestMIDIAccess;
const dn = drawNext(), pn = pianoNext();

const pencil = `<svg viewBox="0 0 120 100" width="150" height="110" aria-hidden="true"><path d="M14 74 C 34 30, 58 84, 80 44 S 106 30, 110 22" fill="none" stroke="#2a2620" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="44" cy="40" rx="20" ry="11" fill="none" stroke="#b5532d" stroke-width="2" transform="rotate(-14 44 40)"/></svg>`;
const keys = `<svg viewBox="0 0 140 90" width="160" height="104" aria-hidden="true">${[...Array(7)].map((_, i) => `<rect x="${8 + i * 18}" y="14" width="17" height="64" rx="2" fill="#fffdf8" stroke="#2a2620" stroke-width="1.4"/>`).join('')}${[0, 1, 3, 4, 5].map(i => `<rect x="${20 + i * 18}" y="14" width="11" height="40" rx="1.5" fill="#2a2620"/>`).join('')}</svg>`;

$('#home').innerHTML = `
  <div class="muted small">${esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}</div>
  <h1>What are we practising?</h1>
  <div class="apps">
    <a class="app" href="draw/">
      <div class="glyph">${pencil}</div>
      <h2>Drawing</h2>
      <div class="k">${esc(dn.k)}</div><div class="next">${esc(dn.text)}</div>
      <div class="note">${lastDrew ? 'Last drew ' + esc(lastDrew) : 'Works on iPad with Apple Pencil, or any browser.'}</div>
    </a>
    <a class="app" href="piano/">
      <div class="glyph">${keys}</div>
      <h2>Piano</h2>
      <div class="k">${esc(pn.k)}</div><div class="next">${esc(pn.text)}</div>
      <div class="note">${midi ? (lastPlayed ? 'Last played ' + esc(lastPlayed) : 'Plug in your MIDI keyboard.') : 'Needs Chrome on your Mac and a MIDI keyboard. This browser cannot read MIDI.'}</div>
    </a>
  </div>
  <div class="timeline">
    <div><b>This week:</b> ${dWeek || pWeek ? `drawing ${mins(dWeek)}, piano ${mins(pWeek)}.` : 'nothing yet.'}
      <span class="small muted"><i class="sw" style="background:var(--accent)"></i>drawing<i class="sw" style="background:#3d5a80"></i>piano</span></div>
    <div class="bars">${days.map((_, i) => `<div class="day" title="${esc(days[i].toDateString())}: drawing ${mins(dSec[i])}, piano ${mins(pSec[i])}"><i class="d" style="height:${100 * dSec[i] / max}%"></i><i class="p" style="height:${100 * pSec[i] / max}%"></i></div>`).join('')}</div>
    <div class="labels">${days.map(d => `<span>${d.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>`).join('')}</div>
  </div>`;

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
