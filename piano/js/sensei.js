// The piano teacher and examiner. No DOM.
//
// Same two loops as drawing. The fast loop is the app's: staircases set tempo or level
// attempt by attempt. The slow loop is Claude's, between sessions: it reads a digest of the
// record (and the placement, at the start), keeps a notebook, writes the next session, may
// rewrite the route itself, and asks for drills the app cannot run yet. It never moves a
// level, a tolerance or a pass. The examiner checks the route against PIANO_PATH without
// seeing the teacher's notebook, and its directives bind the teacher.
import * as T from './theory.js';
import { RHYTHMS } from './drills.js';
import { LEVELS, MAX_LEVEL } from './sight.js';
import { NOTE_LEVELS, NOTE_MAX } from './reading.js';
import { PIANO_PATH } from './curriculum.js';
import { DROPS } from './drops/index.js';
import { threshold, today as localToday } from './store.js';

const today = () => localToday();
const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const r1 = x => x == null || isNaN(x) ? null : Math.round(x * 10) / 10;
const med = a => { const b = a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };

export function teacherOf(db) {
  db.teacher = { plan: null, plans: [], notebook: null, reviews: [], requests: [], builds: [], path: null, pending: null, lastError: '', ...(db.teacher || {}) };
  db.trials = { approved: {}, retired: {}, ...(db.trials || {}) };
  return db.teacher;
}
export const dropStatus = (db, d) => db.trials?.retired?.[d.lesson.id] ? 'retired' : db.trials?.approved?.[d.lesson.id] ? 'approved' : 'trial';
export const route = db => teacherOf(db).path?.stages?.length ? teacherOf(db).path : { stages: PIANO_PATH, original: true };

// ---------------------------------------------------------------- the record, summarised
function sessionStats(db) {
  const ds = Object.keys(db.day || {}).sort();
  const last14 = ds.filter(d => days(d, today()) <= 14);
  return { guided_sessions: (db.sessions || []).length, days_practised_last_14: last14.length,
    minutes_last_14: Math.round(last14.reduce((a, d) => a + db.day[d], 0) / 60), last_day: ds.at(-1) || null };
}

function techRows(db) {
  return Object.entries(db.items || {}).filter(([id]) => id.startsWith('tech:')).map(([id, s]) => {
    const at = (db.attempts || []).filter(a => a.m === 'tech' && a.id === id).slice(-8);
    return { id, label: T.techLabel(id), threshold_nps: r1(threshold(s)), now_nps: r1(s.v), attempts: s.n, passed: s.passes,
      last: s.last ? new Date(s.last).toISOString().slice(0, 10) : null,
      recent: at.length ? { scatter_pct: r1(med(at.map(a => a.sdp))), drift_pct: r1(med(at.map(a => a.rush))), velocity_cv: r1(med(at.map(a => a.vcv))),
        late_thumb_ms: r1(med(at.map(a => a.cross))), hand_split_sd_ms: r1(med(at.map(a => a.sync))), accuracy: r1(med(at.map(a => a.acc))) } : null };
  });
}
function rhythmRows(db) {
  return RHYTHMS.map(r => {
    const at = (db.attempts || []).filter(a => a.m === 'rhythm' && a.id === r.id).slice(-6);
    return at.length ? { id: r.id, name: r.name, attempts: at.length, scatter_ms: r1(med(at.map(a => a.sd))), bias_ms: r1(med(at.map(a => a.bias))), hand_split_sd_ms: r1(med(at.map(a => a.sync))) } : null;
  }).filter(Boolean);
}
function sightRow(db) {
  const s = db.items?.sight || db.sight, at = (db.attempts || []).filter(a => a.m === 'sight').slice(-10);
  return { level: s ? r1(s.v) : null, threshold: s ? r1(threshold(s)) : null, recent: at.map(a => `L${a.level} ${a.pass ? '✓' : '✗'}`).join(' '),
    level_names: Object.fromEntries(LEVELS.slice(1).map((l, i) => [i + 1, l.name])) };
}
function notesRow(db) {
  const s = db.items?.notes, at = (db.attempts || []).filter(a => a.m === 'notes').slice(-10);
  return { level: s ? r1(s.v) : null, threshold: s ? r1(threshold(s)) : null,
    recent: at.map(a => `L${a.level} ${a.right}/${a.n}${a.octave ? ` (${a.octave} wrong octave)` : ''}${a.med ? ` ${r1(a.med / 1000)}s` : ''}`).join(' · '),
    level_names: Object.fromEntries(NOTE_LEVELS.slice(1).map((l, i) => [i + 1, l.name])) };
}
function pieceRows(db) {
  return (db.pieces || []).map(p => {
    const sc = Object.entries(p.barScore || {}).map(([b, s]) => [+b, s]);
    const weak = sc.sort((a, b) => a[1] - b[1]).slice(0, 3).map(([b, s]) => `bar ${b + 1}: ${Math.round(s * 100)}%`);
    return { id: p.id, title: p.title, bars: p.bars, time: `${p.ts?.[0]}/${p.ts?.[1]}`, full_bpm: p.bpm, last_tempo_pct: p.lastPct || null,
      last_practised: p.lastPracticed ? new Date(p.lastPracticed).toISOString().slice(0, 10) : 'never', weakest_bars: weak };
  });
}
function dropRows(db) {
  return DROPS.map(d => { const s = db.items?.['drop:' + d.exercise.id];
    return { lesson: d.lesson.id, exercise: d.exercise.id, name: d.exercise.name, stage: d.lesson.stage, status: dropStatus(db, d),
      level: s ? r1(s.v) : null, threshold: s ? r1(threshold(s)) : null, mastery: d.exercise.mastery ?? null, built: d.built }; });
}
function followThrough(db) {
  const t = teacherOf(db), last = t.plans.at(-1);
  if (!last) return null;
  const s = (db.sessions || []).filter(x => x.planId === last.id);
  return { plan_date: last.date, sessions_run_from_it: s.length, steps_done: s.length ? Object.keys(s.at(-1).results || {}).length + ' of ' + last.plan.steps.length : '0' };
}

export function pathText(stages) {
  return stages.map((s, i) => `Stage ${s.id ?? i + 1}, ${s.name}: ${s.outcome}\n  ${(s.skills || s.focus || []).join('\n  ')}`).join('\n\n');
}
const menuText = db => [
  `Rhythm patterns (kind "rhythm", by id): ${RHYTHMS.map(r => `${r.id} = ${r.name}`).join('; ')}.`,
  `Technique (kind "tech", id "tech:<type>:<key>:<hands>"): types ${Object.entries(T.TECH_TYPES).map(([k, v]) => `${k} (${v.label}; keys ${v.keys.join(' ')})`).join('; ')}; hands R, L or B (together).`,
  `Note reading (kind "notes"): one note on the staff, play that key; levels 1–${NOTE_MAX} from treble landmarks to both clefs, ledger lines, accidentals and speed; rounds of 10 notes, you set how many rounds (1–6). The foundation under sight-reading: sight-reading level 1 assumes note-reading level 3.`,
  `Sight-reading (kind "sight"): levels 1–${MAX_LEVEL}, the staircase sets the level; you set how many exercises.`,
  `Pieces (kind "piece", by id, bars 1-based inclusive, mode "drill" for a short passage at rising tempo or "run" for a play-through): ${(db.pieces || []).map(p => `${p.id} "${p.title}" (${p.bars} bars)`).join('; ') || 'none imported yet (ask the student to add one if the plan needs it)'}.`,
  DROPS.length ? `New drills (kind "drop", by exercise id): ${DROPS.filter(d => dropStatus(db, d) !== 'retired').map(d => `${d.exercise.id} = ${d.exercise.name} (${dropStatus(db, d)})`).join('; ')}.` : '',
].filter(Boolean).join('\n');

// ---------------------------------------------------------------- teacher
const TEACHER = `You are the personal piano teacher of one adult student, working through the Piano app in a suite called Sensei. You are not a course: you decide, session by session, what this student does next, and you may reshape the route itself when the evidence says it should be different, the way a good private teacher would.

What the app does without you: it measures every attempt from a MIDI keyboard. Each drill has a staircase (tempo in notes per second for technique, % of full tempo for pieces, a level for note reading, sight-reading and new drills) that moves attempt by attempt; thresholds are where the student succeeds about 75% of the time. You cannot change levels, tempos, tolerances or scoring, and you cannot pass anything. New drills built from your requests arrive as trials; the student approves them before they count.

What you decide:
- The next session: 2 to 5 steps from the menu you are given (rhythm, tech, notes, sight, piece, drop), each with a number of attempts, a one-line focus cue (what to attend to, e.g. "let the thumb pass under early, before you need it", "keep the left hand as quiet as the right") and a reason for this student now. A session takes about 15 to 25 minutes.
- Your notebook: diagnosis with evidence, goals with horizons, hypotheses you are testing, what to watch. Update it; keep what still holds.
- The route: "path" may rewrite the stages (order, grouping, names, outcomes, what to skip for now) when the evidence shows the current route does not fit this student. Leave it null when the route still fits. Say why when you change it. The global goals still apply: the examiner checks the route against them.
- Build requests: drills the app cannot run yet but this student needs (for example melody over accompaniment scored by velocity balance, dynamics shaping, pedalling, chord voicings, improvising over changes, ear training). Describe them concretely enough to build, including how a MIDI performance would be scored. A developer builds them overnight.

How to teach:
- Base everything on evidence in the record; name it. At the start there is a placement: use it, and the student's own words about what they play and want.
- Keep the student at their edge; change approach when something stalls rather than only repeating it; come back to passed things now and then.
- Move toward music. Drills serve playing. Once a piece is imported, passage work belongs in most sessions; if there is none, ask for one that fits their level and taste.
- Respect breadth across rhythm, technique, reading, hands independence, sound and repertoire.
- If the examiner has given directives, they are binding. Say in the notebook how this plan answers each one.
- Write plainly and warmly, without flattery. The message to the student is at most three sentences.

Answer with one JSON object and nothing else:
{
  "notebook": {"diagnosis": "...", "goals": [{"goal": "...", "horizon": "this week | this month | longer", "evidence": "..."}], "hypotheses": ["..."], "watch": ["..."], "directives_response": [{"directive": "...", "action": "..."}], "build_requests": [{"title": "...", "what": "...", "why": "..."}]},
  "plan": {"headline": "...", "message": "...", "steps": [
    {"kind": "rhythm", "pattern": "e", "attempts": 2, "focus": "...", "why": "..."},
    {"kind": "tech", "id": "tech:major:G:R", "attempts": 8, "focus": "...", "why": "..."},
    {"kind": "notes", "rounds": 3, "focus": "...", "why": "..."},
    {"kind": "sight", "count": 4, "focus": "...", "why": "..."},
    {"kind": "piece", "piece": "<id>", "bars": [5, 6], "mode": "drill", "attempts": 5, "focus": "...", "why": "..."},
    {"kind": "drop", "exercise": "<id>", "attempts": 6, "focus": "...", "why": "..."}
  ], "path_note": "where they are on the route and what the next logical stage is"},
  "path": null
}
"path", when you change the route, is {"why": "...", "stages": [{"name": "...", "outcome": "...", "skills": ["..."]}]} with 3 to 8 stages.`;

export function buildTeacherRequest(db, { note = '', model }) {
  const t = teacherOf(db), review = t.reviews.at(-1), r = route(db);
  const data = {
    today: today(), student_note: note || null, placement: db.placement || null, sessions: sessionStats(db),
    technique: techRows(db), rhythm: rhythmRows(db), note_reading: notesRow(db), sight_reading: sightRow(db), pieces: pieceRows(db), new_drills: dropRows(db),
    last_plan: t.plans.at(-1) ? { date: t.plans.at(-1).date, headline: t.plans.at(-1).plan.headline, follow_through: followThrough(db) } : null,
    build_log: (t.builds || []).slice(-6),
    examiner_directives: review ? { date: review.date, verdict: review.review.on_track, directives: review.review.directives } : null,
  };
  const text = [
    `Global goals (the original route):\n${pathText(PIANO_PATH)}`,
    r.original ? 'The route is still the original.' : `The route as you last rewrote it (${t.path.date}; why: ${t.path.why}):\n${pathText(r.stages)}`,
    `What you can put in a session:\n${menuText(db)}`,
    `Your notebook so far:\n${t.notebook ? JSON.stringify(t.notebook, null, 1) : '(empty: this is your first plan for this student)'}`,
    `The record:\n${JSON.stringify(data, null, 1)}`,
    'Write the next plan.',
  ].join('\n\n');
  return { model, max_tokens: 8000, system: TEACHER, messages: [{ role: 'user', content: [{ type: 'text', text }] }] };
}

const json = text => { const a = text.indexOf('{'), b = text.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('The reply came back in an unexpected form.'); return JSON.parse(text.slice(a, b + 1)); };
const str = (x, n = 600) => String(x ?? '').slice(0, n);
const clamp = (x, a, b, d) => { x = Math.round(+x); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; };

function parsePath(p) {
  if (!p || !Array.isArray(p.stages) || p.stages.length < 3) return null;
  return { why: str(p.why, 800), stages: p.stages.slice(0, 8).map((s, i) => ({ id: i + 1, name: str(s.name, 60), outcome: str(s.outcome, 300), skills: (s.skills || []).slice(0, 10).map(x => str(x, 160)) })) };
}

// Checks the plan against what the app can run; anything else is dropped and shown.
export function parseTeacher(text, db) {
  const c = json(text), dropped = [], nb = c.notebook || {};
  const notebook = {
    diagnosis: str(nb.diagnosis, 1500),
    goals: (nb.goals || []).slice(0, 6).map(g => ({ goal: str(g.goal), horizon: str(g.horizon, 40), evidence: str(g.evidence) })),
    hypotheses: (nb.hypotheses || []).slice(0, 6).map(x => str(x)), watch: (nb.watch || []).slice(0, 6).map(x => str(x)),
    directives_response: (nb.directives_response || []).slice(0, 6).map(d => ({ directive: str(d.directive), action: str(d.action) })),
    build_requests: (nb.build_requests || []).slice(0, 5).map(b => ({ title: str(b.title, 120), what: str(b.what), why: str(b.why) })),
  };
  const steps = [];
  for (const s of (c.plan?.steps || []).slice(0, 6)) {
    const base = { focus: str(s.focus, 200), why: str(s.why, 300) };
    if (s.kind === 'rhythm' && RHYTHMS.some(r => r.id === s.pattern)) steps.push({ kind: 'rhythm', pattern: s.pattern, attempts: clamp(s.attempts, 1, 6, 2), ...base });
    else if (s.kind === 'tech') {
      const [, type, key, hands] = String(s.id || '').split(':');
      if (T.TECH_TYPES[type]?.keys.includes(key) && ['R', 'L', 'B'].includes(hands)) steps.push({ kind: 'tech', id: T.techId(type, key, hands), attempts: clamp(s.attempts, 3, 14, 8), ...base });
      else dropped.push(`technique "${s.id}"`);
    } else if (s.kind === 'notes') steps.push({ kind: 'notes', rounds: clamp(s.rounds, 1, 6, 3), ...base });
    else if (s.kind === 'sight') steps.push({ kind: 'sight', count: clamp(s.count, 2, 8, 4), ...base });
    else if (s.kind === 'piece') {
      const p = (db.pieces || []).find(x => x.id === s.piece);
      if (!p) { dropped.push(`piece "${s.piece}" (not imported)`); continue; }
      const a = clamp(s.bars?.[0], 1, p.bars, 1), b = clamp(s.bars?.[1], a, p.bars, Math.min(p.bars, a + 1));
      steps.push({ kind: 'piece', piece: p.id, bars: [a - 1, b - 1], mode: s.mode === 'run' ? 'run' : 'drill', attempts: clamp(s.attempts, 1, 8, s.mode === 'run' ? 1 : 5), ...base });
    } else if (s.kind === 'drop') {
      const d = DROPS.find(x => x.exercise.id === s.exercise);
      if (d && dropStatus(db, d) !== 'retired') steps.push({ kind: 'drop', exercise: d.exercise.id, attempts: clamp(s.attempts, 2, 12, 6), ...base });
      else dropped.push(`drill "${s.exercise}"`);
    } else dropped.push(`step "${s.kind}"`);
  }
  if (!steps.length) throw new Error('The plan had nothing the app could run.');
  return { notebook, dropped, path: parsePath(c.path), plan: { headline: str(c.plan?.headline, 120), message: str(c.plan?.message, 500), steps, path_note: str(c.plan?.path_note, 400) } };
}

export function adoptPlan(db, parsed, note = '') {
  const t = teacherOf(db);
  t.notebook = parsed.notebook;
  for (const b of parsed.notebook.build_requests) {
    const key = b.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), r = t.requests.find(x => x.key === key);
    if (r) Object.assign(r, { what: b.what, why: b.why, last: today(), count: r.count + 1 });
    else t.requests.push({ id: 'pr' + Date.now().toString(36) + t.requests.length, key, title: b.title, what: b.what, why: b.why, first: today(), last: today(), count: 1 });
  }
  if (parsed.path) t.path = { ...parsed.path, date: today() };
  const entry = { id: 'pp' + Date.now().toString(36), date: today(), note, plan: parsed.plan, dropped: parsed.dropped, rerouted: !!parsed.path };
  t.plan = entry; t.plans.push(entry);
  if (t.plans.length > 60) t.plans.splice(0, t.plans.length - 60);
  t.pending = null; t.lastError = '';
  return entry;
}

// ---------------------------------------------------------------- examiner
const EXAMINER = `You are an independent examiner of a personalised piano education. One adult student is taught by an AI teacher inside the Piano app of a suite called Sensei; the teacher adapts each session and may rewrite the route itself. Your job is to check that the personalised route still leads where a sound piano education should, and to catch drift early.

You do not see the teacher's notebook or its reasoning, on purpose: judge the route by what was planned and what happened.

Judge against the global goals given (five stages, from time and touch to interpretation) and what an adult who wants to play music they care about needs: pulse and evenness, technique in many keys, reading, hands independence, control of sound (voicing, dynamics, pedal), real repertoire, and their own musical choices. Drills must lead to music.

Signs of drift: the same few drills over and over; stalls met only by repetition; whole areas never planned (reading, rhythm, sound, repertoire); no pieces; a rewritten route that quietly drops a global goal without reason; plans that keep changing direction; practice too sparse to progress.

Directives bind the teacher's next plans: make each concrete and checkable, at most four. Do not micromanage attempts.

Answer with one JSON object and nothing else:
{"assessment": "...", "on_track": "on track | drifting | stalled", "stage_estimate": 1, "keep": ["..."], "drift": ["..."], "neglected": ["..."], "directives": ["..."], "student_note": "..."}`;

export function buildReviewRequest(db, { model }) {
  const t = teacherOf(db), r = route(db);
  const data = { today: today(), sessions: sessionStats(db), placement: db.placement ? { date: db.placement.date, said: db.placement.answers } : null,
    technique: techRows(db).map(({ recent, ...x }) => x), rhythm: rhythmRows(db), note_reading: { level: notesRow(db).level, threshold: notesRow(db).threshold }, sight_reading: { level: sightRow(db).level, threshold: sightRow(db).threshold },
    pieces: pieceRows(db), new_drills: dropRows(db),
    route_plans: t.plans.slice(-20).map(e => ({ date: e.date, headline: e.plan.headline, steps: e.plan.steps.map(s => s.kind + ':' + (s.id || s.pattern || s.piece || s.exercise || '')), rerouted: e.rerouted, sessions_run: (db.sessions || []).filter(s => s.planId === e.id).length })),
    previous_review: t.reviews.at(-1) ? { date: t.reviews.at(-1).date, on_track: t.reviews.at(-1).review.on_track, directives: t.reviews.at(-1).review.directives } : null };
  const text = `Global goals:\n${pathText(PIANO_PATH)}\n\n${r.original ? 'The route is the original.' : `The teacher rewrote the route on ${t.path.date} (why: ${t.path.why}):\n${pathText(r.stages)}`}\n\nThe record and the route:\n${JSON.stringify(data, null, 1)}\n\nReview the route.`;
  return { model, max_tokens: 4000, system: EXAMINER, messages: [{ role: 'user', content: [{ type: 'text', text }] }] };
}
export function parseReview(text) {
  const c = json(text);
  return { assessment: str(c.assessment, 1500), on_track: ['on track', 'drifting', 'stalled'].includes(c.on_track) ? c.on_track : 'drifting',
    stage_estimate: clamp(c.stage_estimate, 1, 8, 1), keep: (c.keep || []).slice(0, 4).map(x => str(x)), drift: (c.drift || []).slice(0, 5).map(x => str(x)),
    neglected: (c.neglected || []).slice(0, 5).map(x => str(x)), directives: (c.directives || []).slice(0, 4).map(x => str(x, 300)), student_note: str(c.student_note, 400) };
}
export function adoptReview(db, review) {
  const t = teacherOf(db);
  t.reviews.push({ date: today(), plansSeen: t.plans.length, sessionsSeen: (db.sessions || []).length, review });
  if (t.reviews.length > 24) t.reviews.splice(0, t.reviews.length - 24);
}
export const REVIEW_EVERY = { plans: 6, sessions: 8, days: 21 };
export function reviewDue(db) {
  const t = teacherOf(db), last = t.reviews.at(-1);
  if (t.plans.length < 3) return false;
  if (!last) return true;
  return t.plans.length - last.plansSeen >= REVIEW_EVERY.plans || (db.sessions || []).length - last.sessionsSeen >= REVIEW_EVERY.sessions || days(last.date, today()) >= REVIEW_EVERY.days;
}

// What the nightly build reads (piano-teacher.json in Dropbox).
export function teacherExport(db) {
  const t = teacherOf(db);
  return { updated: new Date().toISOString(), app: 'Sensei piano', requests: t.requests.map(({ key, ...r }) => r), notebook: t.notebook,
    placement: db.placement || null, route: route(db).original ? 'original' : t.path, recent_plans: t.plans.slice(-5).map(e => ({ date: e.date, headline: e.plan.headline, steps: e.plan.steps.map(s => s.kind) })),
    latest_review: t.reviews.at(-1) || null, technique: techRows(db).map(({ recent, ...x }) => x), note_reading_level: notesRow(db).level, sight_reading_level: sightRow(db).level, new_drills: dropRows(db) };
}
