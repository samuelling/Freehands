// Piano: placement, teacher, examiner, route, and Dropbox sync. UI side of sensei.js.
import { h, toast } from './ui.js';
import * as store from './store.js';
import * as S from './sensei.js';
import { TechniqueDrill, SightDrill, RhythmDrill, ReadDrill, techStair, sightStair, notesStair, RHYTHMS } from './drills.js';
import { GenericDrill } from './generic.js';
import { DROPS } from './drops/index.js';
import { PIANO_PATH, WHY_PIANO } from './curriculum.js';
import * as T from './theory.js';
import { claudeSettings, callClaude } from '../../js/ui/claude.js';
import { dropbox, upload, download, connect as dbxConnect } from '../../js/ui/dropbox.js';

const db = store.db;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const html = (tag, cls, inner) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = inner; return e; };
export const teacherOn = () => db().settings.teacherOn !== false && claudeSettings.ready;
const online = () => navigator.onLine;

// ---------------------------------------------------------------- why panel
export function whyPanel(kind) {
  const w = WHY_PIANO[kind];
  if (!w) return null;
  const row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
  return html('details', 'why', `<summary>Why are we doing this?</summary><dl>${row('What it trains', w.trains)}${row('Why it matters', w.why)}${row('How it is scored', w.scored)}${row('Where it shows up', w.later)}</dl>`);
}

// ---------------------------------------------------------------- teacher calls
let busy = '';
const statusEls = () => document.querySelectorAll('.t-status');
function setStatus(m) { busy = m; statusEls().forEach(e => { e.textContent = m; e.hidden = !m; }); }
export async function runTeacher({ note = '', reviewOnly = false, rerender } = {}) {
  const t = S.teacherOf(db());
  if (!claudeSettings.ready || busy) return;
  if (!online()) { if (!reviewOnly) { t.pending = { note }; store.save(true); } toast('No connection: the plan will be written when you are back online.'); rerender?.(); return; }
  try {
    if (reviewOnly || S.reviewDue(db())) {
      setStatus('The examiner is reviewing your route…');
      S.adoptReview(db(), S.parseReview(await callClaude(S.buildReviewRequest(db(), { model: claudeSettings.model }))));
      store.save(true);
    }
    if (!reviewOnly) {
      setStatus('Your teacher is reading your record and writing the next session…');
      const parsed = S.parseTeacher(await callClaude(S.buildTeacherRequest(db(), { note, model: claudeSettings.model })), db());
      S.adoptPlan(db(), parsed, note); store.save(true);
      toast(parsed.path ? 'Your teacher wrote the next session and reshaped your route.' : 'Your teacher has written the next session.');
    }
  } catch (e) {
    if (!online() && !reviewOnly) t.pending = { note };
    t.lastError = e.message; store.save(true); toast('Teacher: ' + e.message);
  } finally { setStatus(''); queueSync(); rerender?.(); }
}
window.addEventListener('online', () => { const p = S.teacherOf(db()).pending; if (p && teacherOn()) runTeacher({ note: p.note }); });

// ---------------------------------------------------------------- Dropbox
let syncTimer = 0;
export function queueSync() { if (!dropbox.connected) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 6000); }
export async function syncNow() {
  if (!dropbox.connected || !online()) return false;
  try {
    // Never replace a backup that holds more practice than this device (see the drawing app).
    const remote = await download('/pianono-state.json').catch(() => null);
    if (remote) {
      let theirs = 0; try { theirs = store.practiceCount(JSON.parse(remote).data); } catch { /* unreadable: overwrite */ }
      if (theirs > store.practiceCount(db())) {
        toast('Dropbox has more piano practice than this device, so nothing was uploaded. Bring it here first: Settings → Restore from Dropbox.');
        return false;
      }
    }
    await upload('/pianono-state.json', store.exportAll());
    await upload('/piano-teacher.json', JSON.stringify(S.teacherExport(db()), null, 1));
    const text = await download('/piano-builds.json').catch(() => null);
    if (text) {
      const runs = JSON.parse(text).runs || [], t = S.teacherOf(db());
      const seen = new Set((t.builds || []).map(b => b.date + '|' + (b.built || []).map(x => x.exercise || x.lesson).join()));
      const fresh = runs.filter(r => !seen.has(r.date + '|' + (r.built || []).map(x => x.exercise || x.lesson).join())).flatMap(r => r.built || []);
      t.builds = runs.slice(-20); store.save(true);
      if (fresh.length) toast(`New trial drill${fresh.length > 1 ? 's' : ''}: ${fresh.map(b => b.name).join(', ')}. ${fresh.every(b => DROPS.some(d => d.exercise.id === b.exercise)) ? 'See the Path.' : 'Reload to load it.'}`);
    }
    return true;
  } catch (e) { console.warn('piano sync', e); return false; }
}
if (dropbox.connected) setTimeout(syncNow, 1500);

// ---------------------------------------------------------------- placement
const READ_START = { no: 1, slow: 3, yes: 6 };
const NOTES_START = { no: 1, slow: 4, yes: 7 };
const PLACEMENT = [
  { key: 'pulse', title: 'Pulse: eighth notes', kind: 'rhythm', pattern: 'e', attempts: 2, why: 'A steady pulse first: any key, in time with the click.' },
  { key: 'sync', title: 'Syncopation', kind: 'rhythm', pattern: 'sync', attempts: 2, why: 'Off-beat placement, without notes to think about.' },
  { key: 'cR', title: 'C major scale, right hand', kind: 'tech', id: 'tech:major:C:R', attempts: 8, why: 'The tempo climbs fast at first and settles where you stay clean.' },
  { key: 'cL', title: 'C major scale, left hand', kind: 'tech', id: 'tech:major:C:L', attempts: 8, why: 'The same for the left hand, which is usually behind.' },
  { key: 'cB', title: 'C major scale, hands together', kind: 'tech', id: 'tech:major:C:B', attempts: 6, why: 'Two hands at once: where coordination shows.' },
  { key: 'p32', title: 'Three against two', kind: 'rhythm', pattern: 'p32', attempts: 2, why: 'Hands independence. Skip it if it is beyond you today; that is information too.' },
  { key: 'notes', title: 'Note reading', kind: 'notes', rounds: 3, why: 'One note at a time: see it, play that key. It finds where your reading starts, from a few landmark notes up. "Show me" teaches each level first.' },
  { key: 'read', title: 'Sight-reading', kind: 'sight', count: 6, why: 'Short pieces you have never seen; the level moves with you.' },
];
export function viewPlacement(main, { setCurrent, done }) {
  const p = db().placement = db().placement || { answers: null, results: {}, done: false };
  const wrap = html('section', 'placement', `<h2>Placement</h2><p class="muted">About 12 minutes. It finds your level in pulse, technique, coordination and reading, so your teacher can plan your first lessons from evidence rather than guesses. Every step adapts as you go; skip anything.</p>`);
  main.append(wrap);
  if (!p.answers) {
    const f = html('div', 'card', `
      <label class="pl-q">What do you play now? <textarea id="pl-now" placeholder="e.g. I can riff in a few scales, some chords, no pieces from start to finish"></textarea></label>
      <label class="pl-q">Which scales or keys do you riff in? <input id="pl-keys" placeholder="e.g. C major, A minor pentatonic, blues in E"></label>
      <div class="pl-q">Do you read music? <span class="pl-r">${[['no', 'Not really'], ['slow', 'Slowly'], ['yes', 'Yes']].map(([v, l]) => `<label><input type="radio" name="pl-read" value="${v}" ${v === 'no' ? 'checked' : ''}> ${l}</label>`).join('')}</span></div>
      <div class="pl-q">What do you want from piano? <span class="pl-r">${['Pieces I love', 'Sight-reading', 'Technique', 'Improvising and jamming', 'Playing with others'].map(x => `<label><input type="checkbox" value="${esc(x)}" class="pl-want"> ${esc(x)}</label>`).join('')}</span></div>
      <button class="btn primary" id="pl-go">Start the placement</button>`);
    wrap.append(f);
    f.querySelector('#pl-go').onclick = () => {
      p.answers = { now: f.querySelector('#pl-now').value.trim(), keys: f.querySelector('#pl-keys').value.trim(),
        reads: f.querySelector('input[name=pl-read]:checked').value, wants: [...f.querySelectorAll('.pl-want:checked')].map(x => x.value) };
      p.date = store.today(); store.save(true); wrap.remove(); viewPlacement(main, { setCurrent, done });
    };
    return;
  }
  const i = PLACEMENT.findIndex(s => !(s.key in p.results));
  if (i < 0) return placementResults(wrap, p, done);
  const st = PLACEMENT[i];
  wrap.append(html('div', 'pl-prog', PLACEMENT.map((s, k) => `<span class="${k < i ? 'done' : k === i ? 'on' : ''}">${k + 1}</span>`).join('')),
    html('h3', '', esc(st.title)), html('p', 'muted', esc(st.why)));
  const el = h('div', { class: 'card' }); wrap.append(el);
  const skip = h('button', { class: 'btn ghost', onclick: () => next(null) }, 'Skip this step');
  wrap.append(h('div', { class: 'row next' }, skip));
  const next = res => { p.results[st.key] = res; store.save(true); main.innerHTML = ''; viewPlacement(main, { setCurrent, done }); };
  if (st.kind === 'rhythm') setCurrent(new RhythmDrill(el, { pattern: st.pattern, attempts: st.attempts, onDone: next }));
  else if (st.kind === 'tech') {
    const s = techStair(st.id);
    if (!s.n) s.step = 0.3; // big steps first, so a few attempts find the level
    setCurrent(new TechniqueDrill(el, { id: st.id, attempts: st.attempts, onDone: next }));
  } else if (st.kind === 'notes') {
    const s = notesStair();
    if (!s.n) s.v = NOTES_START[p.answers.reads] || 1;
    setCurrent(new ReadDrill(el, { rounds: st.rounds, onDone: next }));
  } else {
    // sight-reading level 1 assumes the treble C position reads; until then it only frustrates
    if (notesStair().n && notesStair().v < 3) return next({ notYet: true });
    const s = sightStair();
    if (!s.n) s.v = READ_START[p.answers.reads] || 1;
    setCurrent(new SightDrill(el, { count: st.count, onDone: next }));
  }
}
function placementResults(wrap, p, done) {
  const r = p.results, line = (k, f) => r[k] ? f(r[k]) : 'skipped';
  const rows = [
    ['Pulse (eighths)', line('pulse', x => `scatter ±${Math.round(x.sd)} ms`)],
    ['Syncopation', line('sync', x => `scatter ±${Math.round(x.sd)} ms`)],
    ['C major, right hand', line('cR', x => x.threshold ? `${x.threshold.toFixed(1)} notes/s` : `${x.passes}/${x.attempts} clean`)],
    ['C major, left hand', line('cL', x => x.threshold ? `${x.threshold.toFixed(1)} notes/s` : `${x.passes}/${x.attempts} clean`)],
    ['Hands together', line('cB', x => x.threshold ? `${x.threshold.toFixed(1)} notes/s` : `${x.passes}/${x.attempts} clean`)],
    ['Three against two', line('p32', x => `scatter ±${Math.round(x.sd)} ms`)],
    ['Note reading', line('notes', x => `level ${x.level}${x.med ? `, ${(x.med / 1000).toFixed(1)} s a note` : ''}`)],
    ['Sight-reading', line('read', x => x.notYet ? 'not yet: note reading comes first' : `level ${x.level}`)],
  ];
  p.done = true; store.save(true);
  wrap.append(html('div', 'card', `<h3>Where you are</h3><table class="pl-tab">${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>
    <p class="muted small">These are first estimates; they sharpen over the next few sessions.</p>
    ${claudeSettings.ready ? '<p class="t-status"></p>' : '<p>Add your Claude key on the Teacher page and your teacher will plan your first lessons from this.</p>'}
    <div class="row"><a class="btn primary" href="#today">Go to Today</a> <a class="btn" href="#teacher">Teacher</a></div>`));
  if (claudeSettings.ready && db().settings.teacherOn !== false && !p.handedOff) {
    p.handedOff = true; store.save(true); // once: the hand-off re-renders this page
    runTeacher({ note: 'This is the placement, just finished. Plan the first lessons from it; request any drills the student needs that the app does not have yet.', rerender: done });
  }
}

// ---------------------------------------------------------------- teacher page
export function viewTeacher(main, { rerender }) {
  const t = S.teacherOf(db()), nb = t.notebook, rv = t.reviews.at(-1), pl = t.plan?.plan;
  const li = a => a.map(x => `<li>${esc(x)}</li>`).join('');
  const stepLine = s => s.kind === 'tech' ? T.techLabel(s.id) + ` · ${s.attempts} attempts` : s.kind === 'rhythm' ? (RHYTHMS.find(r => r.id === s.pattern)?.name || s.pattern) + ` · ${s.attempts}` :
    s.kind === 'sight' ? `Sight-reading · ${s.count} pieces` : s.kind === 'notes' ? `Note reading · ${s.rounds} rounds` : s.kind === 'piece' ? `${db().pieces.find(p => p.id === s.piece)?.title || 'Piece'}, bars ${s.bars[0] + 1}–${s.bars[1] + 1} (${s.mode})` :
    `${DROPS.find(d => d.exercise.id === s.exercise)?.exercise.name || s.exercise} · ${s.attempts}`;
  const sec = html('section', 'teacher', `<h2>Teacher</h2>
    <p class="muted">Between sessions your piano teacher reads your levels, timing measures, pieces and what you write; keeps a notebook; plans the next session; and can reshape your route. An independent examiner checks the route against the global goals every few weeks without seeing the notebook. Only measurement moves a level.</p>`);
  if (!claudeSettings.ready) {
    sec.append(html('div', 'card', `<p>The teacher uses your Claude API key (the same one as Drawing). Paste it here, or in Drawing → Workshop.</p>
      <div class="row"><input type="password" id="t-key" placeholder="sk-ant-…" autocomplete="off"><button class="btn primary" id="t-key-save">Save key</button></div>`));
    main.append(sec);
    sec.querySelector('#t-key-save').onclick = () => { claudeSettings.key = sec.querySelector('#t-key').value; rerender(); };
    return;
  }
  sec.append(html('div', 'card', pl ? `<div class="k">Plan of ${esc(t.plan.date)}${t.plan.used ? ' · done' : ' · up next'}</div><h3>${esc(pl.headline)}</h3><p>${esc(pl.message)}</p>
    <ol class="tsteps">${pl.steps.map(s => `<li><b>${esc(stepLine(s))}</b><div class="small">${esc(s.why)}</div>${s.focus ? `<div class="focusline">Focus: ${esc(s.focus)}</div>` : ''}</li>`).join('')}</ol>
    ${pl.path_note ? `<p class="small"><b>On the route:</b> ${esc(pl.path_note)}</p>` : ''}${t.plan.dropped?.length ? `<p class="small muted">Left out because the app cannot run them: ${esc(t.plan.dropped.join('; '))}.</p>` : ''}` : '<p>No plan yet.</p>'));
  const talk = html('div', 'card', `<div class="k">Talk to your teacher</div>
    <textarea class="t-note" placeholder="Only 10 minutes today, I want to learn a particular piece, the left hand drills feel pointless…"></textarea>
    <div class="row"><button class="btn primary" id="t-plan">Write a new session</button><button class="btn" id="t-rev">Ask the examiner for a review</button></div>
    <p class="t-status" ${busy ? '' : 'hidden'}>${esc(busy)}</p>${t.lastError ? `<p class="small bad">Last try failed: ${esc(t.lastError)}</p>` : ''}
    <label class="small"><input type="checkbox" id="t-on" ${db().settings.teacherOn !== false ? 'checked' : ''}> Let the teacher plan my sessions</label>`);
  sec.append(talk);
  if (nb) sec.append(html('div', 'card', `<div class="k">Notebook</div><p>${esc(nb.diagnosis)}</p>
    ${nb.goals.length ? `<div class="k">Goals</div><ul>${nb.goals.map(g => `<li><b>${esc(g.goal)}</b> <span class="muted small">(${esc(g.horizon)})</span><div class="small muted">Met when: ${esc(g.evidence)}</div></li>`).join('')}</ul>` : ''}
    ${nb.hypotheses.length ? `<div class="k">Testing</div><ul>${li(nb.hypotheses)}</ul>` : ''}${nb.watch.length ? `<div class="k">Watching</div><ul>${li(nb.watch)}</ul>` : ''}
    ${nb.directives_response.length ? `<div class="k">Answering the examiner</div><ul>${nb.directives_response.map(d => `<li><b>${esc(d.directive)}</b><div class="small">${esc(d.action)}</div></li>`).join('')}</ul>` : ''}`));
  if (t.requests.length) sec.append(html('div', 'card', `<div class="k">Asked to be built</div><p class="small muted">The nightly build reads these from Dropbox and adds drills as trials.${dropbox.connected ? '' : ' Dropbox is not connected yet (Drawing → Workshop → Dropbox sync), so they wait here.'}</p>
    <ul>${t.requests.map(r => { const b = (t.builds || []).flatMap(x => [...(x.built || []).map(y => ({ ...y, ok: 1 })), ...(x.declined || [])]).find(x => x.request_id === r.id);
      return `<li><b>${esc(r.title)}</b>${b ? ` <span class="small ${b.ok ? 'ok' : 'muted'}">${b.ok ? 'built' : 'declined: ' + esc(b.reason)}</span>` : ''}<div class="small">${esc(r.what)}</div></li>`; }).join('')}</ul>`));
  sec.append(html('div', 'card', rv ? `<div class="k">Examiner · ${esc(rv.date)} · ${esc(rv.review.on_track)} · stage ${rv.review.stage_estimate}</div><p>${esc(rv.review.assessment)}</p>
    ${rv.review.drift.length ? `<div class="k">Drift</div><ul>${li(rv.review.drift)}</ul>` : ''}${rv.review.neglected.length ? `<div class="k">Neglected</div><ul>${li(rv.review.neglected)}</ul>` : ''}
    ${rv.review.directives.length ? `<div class="k">Directives to the teacher</div><ol>${li(rv.review.directives)}</ol>` : ''}${rv.review.student_note ? `<p class="small"><b>To you:</b> ${esc(rv.review.student_note)}</p>` : ''}`
    : `<div class="k">Examiner</div><p class="small muted">The first review comes after three plans, then every ${S.REVIEW_EVERY.plans} plans, ${S.REVIEW_EVERY.sessions} sessions or ${S.REVIEW_EVERY.days} days.</p>`));
  main.append(sec);
  talk.querySelector('#t-plan').onclick = () => runTeacher({ note: talk.querySelector('.t-note').value.trim(), rerender });
  talk.querySelector('#t-rev').onclick = () => runTeacher({ reviewOnly: true, rerender });
  talk.querySelector('#t-on').onchange = e => { db().settings.teacherOn = e.target.checked; store.save(true); };
}

// ---------------------------------------------------------------- route (Path)
export function viewPath(main, { rerender }) {
  const t = S.teacherOf(db()), r = S.route(db()), showOrig = location.hash.includes('original');
  const stages = showOrig ? PIANO_PATH : r.stages;
  const sec = html('section', 'path', `<h2>Path</h2>
    ${r.original ? '<p class="muted">The global route from notes to music. Your teacher may reshape it as it learns how you learn.</p>'
      : `<p class="muted">Your teacher reshaped this route on ${esc(t.path.date)}: ${esc(t.path.why)}</p><p class="small"><a href="#path${showOrig ? '' : '/original'}">${showOrig ? 'Show your route' : 'Show the original route'}</a></p>`}
    <ol class="route">${stages.map((s, i) => `<li><div class="st-n">${i + 1}</div><div><h3>${esc(s.name)}</h3><p>${esc(s.outcome)}</p><ul class="small">${(s.skills || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></li>`).join('')}</ol>`);
  if (DROPS.length) {
    const box = html('div', 'card', `<div class="k">New drills</div>${DROPS.map(d => { const st = S.dropStatus(db(), d);
      return `<div class="drop-row"><div><b>${esc(d.exercise.name)}</b> <span class="small muted">stage ${d.lesson.stage} · built ${esc(d.built?.date || '')} · ${st}</span><div class="small">${esc(d.exercise.verb)}</div></div>
        <div class="row"><a class="btn small" href="#workshop/drop:${esc(d.exercise.id)}">Try it</a>${st === 'trial' ? `<button class="btn small primary" data-approve="${esc(d.lesson.id)}">Approve</button>` : ''}${st !== 'retired' ? `<button class="btn small ghost" data-retire="${esc(d.lesson.id)}">Retire</button>` : `<button class="btn small" data-unretire="${esc(d.lesson.id)}">Bring back</button>`}</div></div>`; }).join('')}
      <p class="small muted">A new drill is measured and your teacher may assign it, but it counts toward nothing until you approve it.</p>`);
    sec.append(box);
    box.querySelectorAll('[data-approve]').forEach(b => b.onclick = () => { db().trials.approved[b.dataset.approve] = store.today(); store.save(true); rerender(); });
    box.querySelectorAll('[data-retire]').forEach(b => b.onclick = () => { db().trials.retired[b.dataset.retire] = store.today(); delete db().trials.approved[b.dataset.retire]; store.save(true); rerender(); });
    box.querySelectorAll('[data-unretire]').forEach(b => b.onclick = () => { delete db().trials.retired[b.dataset.unretire]; store.save(true); rerender(); });
  }
  main.append(sec);
}

// A drop-in drill in the workshop.
export function mountDrop(el, id, opts = {}) {
  const d = DROPS.find(x => x.exercise.id === id);
  if (!d) { el.append(html('p', 'muted', 'That drill is not loaded. Reload the page.')); return null; }
  return new GenericDrill(el, { drop: d, attempts: opts.attempts ?? 0, onDone: opts.onDone, focus: opts.focus });
}
export { DROPS, dbxConnect };
