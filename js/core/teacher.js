// The teacher and the examiner. No DOM.
//
// Two loops run at different speeds. The fast loop is in the app: a staircase per
// exercise sets difficulty rep by rep, offline. The slow loop is here: between sessions,
// Claude reads a digest of the record, keeps a notebook, and writes the next plan.
// The teacher chooses WHAT to work on; it never changes HOW work is measured, so levels,
// passes and time limits stay the app's alone.
//
// Drift is checked by a second, independent reader, the examiner. It sees the record and
// the history of plans against the path's global goals, but not the teacher's notebook or
// its reasoning, and its directives are binding on the teacher's next plan.

import { EXERCISES } from './exercises.js';
import { CURRICULUM, PATH } from './curriculum.js';
import { HABITS, PROJECTS } from './studio.js';
import * as P from './progress.js';

export const PROMPT_DEMO_IDS = ['figure', 'bird', 'hills', 'fish', 'leaf', 'head', 'cat', 'mug', 'rock', 'tree'];
const TRACK_LABEL = { hand: 'Hand', seeing: 'Seeing', technique: 'Technique', form: 'Form', composition: 'Design', light: 'Light' };

const lessons = () => CURRICULUM.tracks.flatMap(t => t.lessons.map(l => ({ ...l, track: t.id, trackName: t.name })));
const lessonById = id => lessons().find(l => l.id === id);
const today = () => new Date().toISOString().slice(0, 10);
const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const r1 = x => Math.round(x * 10) / 10;

export function freshTeacher() {
  return { plan: null, plans: [], notebook: null, reviews: [], projects: [], requests: [], builds: [], path: null, pending: null, lastError: '' };
}
export function teacherOf(state) {
  if (!state.teacher) state.teacher = freshTeacher();
  return state.teacher;
}

// Which lessons the teacher may give now: live drills, Pencil if needed, explicit prerequisites
// passed, and every earlier lesson in the same track at least started (two sessions) or passed.
// That is looser than the fixed path, which opens a track's lessons strictly one at a time:
// a teacher can interleave, but cannot skip the basics.
const started = (state, l) => P.isMastered(state, l) || (state.exercises[l.exercises?.[0]]?.log?.length || 0) >= 2;
export function usableLessons(state) {
  const open = !!state.settings.unlockAll;
  return CURRICULUM.tracks.flatMap(t => t.lessons.map((l, i) => ({ l: { ...l, track: t.id, trackName: t.name }, before: t.lessons.slice(0, i) })))
    .filter(({ l, before }) => l.status === 'live' && l.exercises && !l.studio && !P.isRetired(state, l)
      && (open || !l.needsPen || state.hasPen)
      && (open || (l.requires || []).every(id => P.isMastered(state, lessonById(id))))
      && (open || l.trial || before.filter(b => b.status === 'live' && b.exercises && !b.studio && (!b.needsPen || state.hasPen)).every(b => started(state, b))))
    .map(({ l }) => l);
}

// ---------------------------------------------------------------- the record, summarised
function skillRows(state) {
  return lessons().filter(l => l.status === 'live' && l.exercises && !l.studio).map(l => {
    const id = l.exercises[0], ex = EXERCISES[id], log = state.exercises[id]?.log || [];
    const th = log.map(e => e.threshold), last = th.slice(-4);
    const gain = last.length >= 2 ? r1(last[last.length - 1] - last[0]) : null;
    const mastered = P.isMastered(state, l);
    return {
      lesson: l.id, name: l.name, track: l.trackName, tier: l.tier, pass_level: ex.masteryLevel,
      status: P.lessonStatus(state, l.track, l), sessions: log.length, ...(l.trial ? { trial_drill_built: l.built?.date || null } : {}),
      recent_levels: log.slice(-6).map(e => `${e.date}: ${e.threshold} (${Math.round(e.pc * 100)}% pass, ${e.n} reps)`),
      gain_last4: gain, best: th.length ? Math.max(...th) : null, mastered,
      stalled: !mastered && last.length >= 4 && gain !== null && gain < 0.5,
      last_practised: log.length ? log[log.length - 1].date : null,
    };
  });
}

function sessionStats(state) {
  const done = state.sessions.filter(s => s.done);
  const dates = [...new Set(state.sessions.map(s => s.date))].sort();
  const last14 = dates.filter(d => days(d, today()) <= 14).length;
  return { sessions_completed: done.length, first: dates[0] || null, last: dates.at(-1) || null,
    days_practised_last_14: last14, days_since_last: dates.length ? days(dates.at(-1), today()) : null };
}

function studies(state, n = 8) {
  return state.sketches.slice(-n).map(s => ({ date: s.date, prompt: s.prompt, rating: s.rating || null, note: s.note || '', from_life_photo: !!s.subject,
    critique: s.critique ? { summary: s.critique.summary, work_on: s.critique.priorities.map(p => p.issue) } : null }));
}
function projects(state, resolve, n = 6) {
  return state.projects.slice(-n).map(p => {
    const pr = resolve(p.id);
    return { date: p.date, project: pr ? pr.title : p.id, rating: p.rating || null, said_next: p.next || '',
      reflection: Object.values(p.answers || {}).filter(Boolean).slice(0, 3),
      critique: p.critique ? { summary: p.critique.summary, work_on: p.critique.priorities.map(x => x.issue), next_step: p.critique.next_step } : null };
  });
}

// Recent drawings to look at: newest project finals and free studies, at most `n`.
export function recentImages(state, n = 3) {
  const all = [
    ...state.projects.filter(p => p.final).map(p => ({ date: p.date, label: 'studio project', img: p.final, subjectId: p.subject || null })),
    ...state.sketches.filter(s => s.thumb).map(s => ({ date: s.date, label: `free study: ${s.prompt}`, img: s.thumb, subjectId: s.subject || null })),
  ].sort((a, b) => a.date < b.date ? 1 : -1);
  return all.slice(0, n);
}

// Did the student do what the last plan asked? Compares plan drills to the exercises used since.
function followThrough(state) {
  const t = teacherOf(state), last = t.plans.at(-1);
  if (!last) return null;
  const after = state.sessions.filter(s => s.planId === last.id);
  const planned = last.plan.drills.map(d => lessonById(d.lesson)?.exercises[0]).filter(Boolean);
  const done = new Set(after.flatMap(s => s.exercises || []));
  return { plan_date: last.date, sessions_run_from_it: after.length, completed: after.some(s => s.done),
    planned_drills_done: planned.filter(e => done.has(e)).length + ' of ' + planned.length,
    study_done: state.sketches.some(s => after.some(a => a.sid === s.sid)),
    project_done: !!(last.plan.project && state.projects.some(p => p.id === last.plan.project.id && p.date >= last.date)) };
}

export function skillMapText() {
  const L = lessons();
  return PATH.map(st => `Stage ${st.id}, ${st.name}: ${st.outcome}\n` + st.lessons.map(id => {
    const l = L.find(x => x.id === id);
    if (!l) return '';
    return `  ${l.id} — ${l.name} [${l.trackName}, tier ${l.tier}${l.status !== 'live' ? ', not built yet' : l.studio ? ', studio work, not a drill' : l.trial ? ', new trial drill built from your request: assign it so the student can try it; it counts toward passing only once they approve it' : ''}]${l.requires ? ` requires ${l.requires.join(', ')}` : ''}`
      + (l.exercises ? `\n     drill: ${EXERCISES[l.exercises[0]].ladder}` : l.plan ? `\n     planned: ${l.plan}` : '');
  }).filter(Boolean).join('\n')
    + `\n  Studio projects: ${st.projects.map(id => { const p = PROJECTS.find(x => x.id === id); return `${id} (${p.title}: ${p.brief})`; }).join('; ')}`).join('\n\n');
}

// ---------------------------------------------------------------- teacher
const TEACHER = `You are the personal drawing teacher of one adult student, working through an app called Freehands. You are not a course; you decide, session by session, what this student does next, the way a good atelier teacher or private tutor would.

What the app does without you: it drills skills and measures them. Each drill runs a staircase that sets the difficulty rep by rep and records a level per session; a lesson is passed when the level holds at its pass level for three sessions. You cannot change levels, difficulty, time limits or scoring, and you cannot mark anything passed. Free studies and studio projects are unscored; the student rates them and may ask for a critique.

What you decide:
- Which drills the next session contains (from the usable lessons list only, by id), how many reps, and a one-line focus cue for each (something to attend to, e.g. "ghost twice before every stroke", "check the angle against the page edge before you commit"). The cue must not contradict how the drill is scored.
- One free study: a subject and a focus, a few minutes long, chosen to work on what you see in the record and the drawings. Make it specific and doable on a tablet. Prefer subjects the student can see in front of them (an object, a corner, a plant, their own hand) and set "from_life": true for those: the app then asks them to photograph the subject before drawing, and you will see drawing and photo side by side next time. Use memory or invention only when that is the point.
- Optionally a studio project: an existing one by id, or a new brief you write when the record calls for something the existing projects do not cover.
- What goes in your notebook: your diagnosis of the student, goals with horizons, hypotheses you are testing, and things to watch. Update it; do not start over each time. Keep what still holds.
- Requests for new drills the app cannot yet do, if you keep wanting one. A developer builds them overnight as trials.
- The route itself: "path" may rewrite the stages (order, grouping, names, outcomes, which lessons sit where, what to set aside for now) when the evidence shows the current route does not fit this student. Use lesson ids from the skill map, including planned ones you want built. Leave it null when the route still fits, and say why when you change it. The examiner still checks the route against the original global goals.

How to teach:
- Base everything on evidence in the record and the drawings. Name the evidence.
- Most drawing errors are perceptual, not motor: weigh seeing and design, not only hand control.
- Keep the student at their edge: work on stalled skills differently rather than just repeating them; drop a drill for a while when it has stalled for many sessions and come back with a different angle; revisit passed skills occasionally.
- Move toward making pictures. Drills serve drawings. Every plan has a free study, and studio projects should appear at least every week or two once stage 1 drills are under way.
- Respect the global path: stages 1 to 5, from mark and eye to voice. You may reorder and skip within it, but not abandon breadth.
- If the examiner has given directives, they are binding. Say in the notebook how this plan answers each one.
- If the student wrote you a note, take it seriously (time available, mood, what they want).
- Write plainly and warmly, without flattery. Short sentences. The message to the student is at most three sentences.
- A session should take about 15 to 25 minutes: usually 2 to 4 drills plus the study.

Answer with one JSON object and nothing else:
{
  "notebook": {
    "diagnosis": "a short paragraph: where this student is, drawing-wise and skill-wise, with evidence",
    "goals": [{"goal": "...", "horizon": "this week | this month | longer", "evidence": "what would show it is met"}],
    "hypotheses": ["what you think is going on and are testing"],
    "watch": ["things to keep an eye on"],
    "directives_response": [{"directive": "...", "action": "how this plan answers it"}],
    "build_requests": [{"title": "...", "what": "the drill or tool, concretely, incl. how it could be scored", "why": "..."}]
  },
  "plan": {
    "headline": "a few words naming the session's point",
    "message": "to the student, at most three sentences",
    "drills": [{"lesson": "lesson-id", "reps": 8, "focus": "cue", "why": "why this, for this student, now"}],
    "study": {"subject": "...", "focus": "...", "minutes": 4, "from_life": true, "demo": "one of ${PROMPT_DEMO_IDS.join(', ')}, or empty", "why": "..."},
    "project": null,
    "path_note": "one or two sentences: where they are on the path and what the next logical stage is"
  },
  "path": null
}
"path", when you change the route, is {"why": "...", "stages": [{"name": "...", "outcome": "...", "lessons": ["lesson-id", "..."], "projects": ["proj-id"]}], "set_aside": ["lesson-id"]} with 3 to 8 stages.
"project" may instead be {"use": "proj-id", "why": "..."} or {"new": {"title": "...", "brief": "...", "stage": 1, "thumbs": {"n": 3, "minutes": 3, "text": "..."}, "draw": {"minutes": 12, "text": "..."}, "habits": ["observe", "envision"]}, "why": "..."}. Habits are from: ${Object.keys(HABITS).join(', ')}.`;

const b64 = d => ({ media_type: d.slice(5, d.indexOf(';')), data: d.slice(d.indexOf(',') + 1) });
const img = d => ({ type: 'image', source: { type: 'base64', ...b64(d) } });

export function buildTeacherRequest(state, { note = '', model, resolveProject, photos = {} }) {
  const t = teacherOf(state);
  const usable = usableLessons(state);
  const review = t.reviews.at(-1);
  const data = {
    today: today(),
    student_note: note || null,
    has_pencil: !!state.hasPen,
    sessions: sessionStats(state),
    path_stage: P.pathStatus(state).current,
    skills: skillRows(state),
    usable_lessons: usable.map(l => ({ id: l.id, name: l.name, track: l.trackName, multi_stroke: !!EXERCISES[l.exercises[0]].multiStroke })),
    recent_studies: studies(state),
    recent_projects: projects(state, resolveProject),
    projects_made: [...new Set(state.projects.map(p => p.id))],
    last_plan: t.plans.at(-1) ? { date: t.plans.at(-1).date, headline: t.plans.at(-1).plan.headline, follow_through: followThrough(state) } : null,
    build_log: (t.builds || []).slice(-6).map(b => ({ date: b.date, built: (b.built || []).map(x => `${x.lesson}: ${x.name}`), declined: (b.declined || []).map(x => `${x.request}: ${x.reason}`) })),
    examiner_directives: review ? { date: review.date, verdict: review.review.on_track, directives: review.review.directives } : null,
  };
  const content = [];
  const imgs = recentImages(state, 3);
  imgs.forEach(x => {
    content.push({ type: 'text', text: `Drawing from ${x.date} (${x.label}):` }, img(x.img));
    if (x.subjectId && photos[x.subjectId]) content.push({ type: 'text', text: 'Photo of the subject it was drawn from (taken just before; hidden while drawing; a phone lens distorts perspective a little):' }, img(photos[x.subjectId]));
  });
  content.push({ type: 'text', text: [
    `The path and its skills:\n${skillMapText()}`,
    t.path ? `The route as you last rewrote it (${t.path.date}; why: ${t.path.why}):\n${t.path.stages.map((st, i) => `Stage ${i + 1}, ${st.name}: ${st.outcome}\n  lessons: ${st.lessons.join(', ')}${st.projects.length ? `\n  projects: ${st.projects.join(', ')}` : ''}`).join('\n')}${t.path.set_aside.length ? `\nSet aside: ${t.path.set_aside.join(', ')}` : ''}` : 'The route is still the original Path.',
    `Your notebook so far:\n${t.notebook ? JSON.stringify(t.notebook, null, 1) : '(empty: this is your first plan for this student)'}`,
    `The record:\n${JSON.stringify(data, null, 1)}`,
    imgs.length ? '' : 'There are no drawings yet.',
    'Write the next plan.',
  ].filter(Boolean).join('\n\n') });
  return { model, max_tokens: 3000, system: TEACHER, messages: [{ role: 'user', content }] };
}

const json = text => {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('The reply came back in an unexpected form.');
  return JSON.parse(text.slice(a, b + 1));
};
const str = (x, n = 600) => String(x ?? '').slice(0, n);
const clamp = (x, a, b, d) => { x = Math.round(+x); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; };

// Checks the teacher's answer against what the app can actually run. Anything outside
// the rules (a locked lesson, an unknown project) is dropped and noted, never run.
export function parseTeacher(text, state) {
  const c = json(text), dropped = [];
  const usable = new Map(usableLessons(state).map(l => [l.id, l]));
  const nb = c.notebook || {};
  const notebook = {
    diagnosis: str(nb.diagnosis, 1500),
    goals: (nb.goals || []).slice(0, 6).map(g => ({ goal: str(g.goal), horizon: str(g.horizon, 40), evidence: str(g.evidence) })),
    hypotheses: (nb.hypotheses || []).slice(0, 6).map(x => str(x)),
    watch: (nb.watch || []).slice(0, 6).map(x => str(x)),
    directives_response: (nb.directives_response || []).slice(0, 6).map(d => ({ directive: str(d.directive), action: str(d.action) })),
    build_requests: (nb.build_requests || []).slice(0, 5).map(b => ({ title: str(b.title, 120), what: str(b.what), why: str(b.why) })),
  };
  const p = c.plan || {};
  const drills = [];
  for (const d of (p.drills || []).slice(0, 5)) {
    const l = usable.get(d.lesson);
    if (!l) { dropped.push(`drill "${d.lesson}" (not open yet or not a drill)`); continue; }
    if (drills.some(x => x.lesson === l.id)) continue;
    const multi = EXERCISES[l.exercises[0]].multiStroke;
    drills.push({ lesson: l.id, reps: clamp(d.reps, multi ? 2 : 4, multi ? 6 : 16, multi ? 3 : 8), focus: str(d.focus, 200), why: str(d.why, 300) });
  }
  const s = p.study || {};
  const study = s.subject ? { subject: str(s.subject, 200), focus: str(s.focus, 300), minutes: clamp(s.minutes, 1, 20, 4),
    demo: PROMPT_DEMO_IDS.includes(s.demo) ? s.demo : '', fromLife: s.from_life === true, why: str(s.why, 300) } : null;
  let project = null;
  if (p.project?.use) {
    const pr = PROJECTS.find(x => x.id === p.project.use) || teacherOf(state).projects.find(x => x.id === p.project.use);
    if (pr) project = { id: pr.id, why: str(p.project.why, 300) };
    else dropped.push(`project "${p.project.use}" (unknown)`);
  } else if (p.project?.new?.title) {
    const n = p.project.new;
    const proj = {
      id: 'tproj-' + Date.now().toString(36), custom: true, title: str(n.title, 80), brief: str(n.brief, 500),
      stage: clamp(n.stage, 1, 5, P.pathStatus(state).current), demo: null, repeatDays: 28,
      thumbs: { n: clamp(n.thumbs?.n, 2, 4, 3), minutes: clamp(n.thumbs?.minutes, 2, 8, 3), text: str(n.thumbs?.text, 300) || 'Three quick versions. Compare them, then pick one.' },
      draw: { minutes: clamp(n.draw?.minutes, 5, 30, 12), text: str(n.draw?.text, 300) || 'Develop the one you picked. Big shapes first.' },
      habits: (n.habits || []).filter(h => HABITS[h]).slice(0, 4),
    };
    if (!proj.habits.length) proj.habits = ['observe', 'envision', 'reflect'];
    project = { id: proj.id, why: str(p.project.why, 300), created: proj };
  }
  if (!drills.length && !study) throw new Error('The plan had nothing the app could run.');
  return { notebook, dropped, path: parsePath(c.path, state), plan: { headline: str(p.headline, 120), message: str(p.message, 500), drills, study, project, path_note: str(p.path_note, 400) } };
}

// A rewritten route. Every lesson id must exist; live lessons the teacher left out of every
// stage are not dropped silently: they go to "set aside" so the route still accounts for them.
function parsePath(p, state) {
  if (!p || !Array.isArray(p.stages) || p.stages.length < 3) return null;
  const known = new Set(lessons().map(l => l.id)), projs = new Set([...PROJECTS.map(x => x.id), ...teacherOf(state).projects.map(x => x.id)]);
  const stages = p.stages.slice(0, 8).map(st => ({ name: str(st.name, 60), outcome: str(st.outcome, 300),
    lessons: [...new Set((st.lessons || []).filter(id => known.has(id)))], projects: (st.projects || []).filter(id => projs.has(id)) })).filter(st => st.name);
  if (stages.length < 3) return null;
  const placed = new Set(stages.flatMap(st => st.lessons));
  const setAside = [...new Set((p.set_aside || []).filter(id => known.has(id) && !placed.has(id)))];
  for (const l of lessons()) if (l.status === 'live' && l.exercises && !placed.has(l.id) && !setAside.includes(l.id)) setAside.push(l.id);
  return { why: str(p.why, 800), stages, set_aside: setAside };
}

// Stores a parsed plan, carrying new projects into the teacher's own project list.
export function adoptPlan(state, parsed, note = '') {
  const t = teacherOf(state);
  if (parsed.plan.project?.created) { t.projects.push(parsed.plan.project.created); delete parsed.plan.project.created; }
  const entry = { id: 'p' + Date.now().toString(36), date: today(), note, plan: parsed.plan, dropped: parsed.dropped, rerouted: !!parsed.path };
  t.notebook = parsed.notebook;
  if (parsed.path) t.path = { ...parsed.path, date: today() };
  // Build requests accumulate across plans; the nightly build reads this ledger.
  t.requests = t.requests || [];
  for (const b of parsed.notebook.build_requests) {
    const key = b.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const r = t.requests.find(x => x.key === key);
    if (r) Object.assign(r, { what: b.what, why: b.why, last: today(), count: r.count + 1 });
    else t.requests.push({ id: 'r' + Date.now().toString(36) + t.requests.length, key, title: b.title, what: b.what, why: b.why, first: today(), last: today(), count: 1 });
  }
  t.plan = entry;
  t.plans.push(entry);
  if (t.plans.length > 60) t.plans.splice(0, t.plans.length - 60);
  t.pending = null; t.lastError = '';
  return entry;
}

// Turns the current plan into session steps the runner already knows.
export function planSteps(state) {
  const t = teacherOf(state), e = t.plan;
  if (!e) return null;
  const usable = new Map(usableLessons(state).map(l => [l.id, l]));
  const steps = [{ kind: 'warmup', title: 'Warm-up', exercise: 'lines', reps: 5, adaptive: false, why: 'Easy reps a little below your level. Not scored.' }];
  for (const d of e.plan.drills) {
    const l = usable.get(d.lesson);
    if (!l) continue; // closed since the plan was written
    steps.push({ kind: 'focus', title: `${TRACK_LABEL[l.track] || l.trackName}: ${l.name}`, exercise: l.exercises[0], reps: d.reps, adaptive: true,
      why: d.why, focus: d.focus, lesson: l.id, teacher: true });
  }
  const s = e.plan.study;
  if (s) steps.push({ kind: 'sketch', title: 'Free study', prompt: { text: `${s.subject}. ${s.focus}`.trim(), minutes: s.minutes, demo: s.demo || null, track: 'teacher', fromLife: !!s.fromLife },
    why: s.why, teacher: true });
  return steps;
}

// ---------------------------------------------------------------- examiner
const EXAMINER = `You are an independent examiner of a personalised drawing education. One adult student is taught by an AI teacher inside an app called Freehands. The teacher adapts each session to the student. Your job is to check that this personalised route still leads where a good drawing education should, and to catch drift early.

You do not see the teacher's notebook or its reasoning, on purpose: judge the route by what was planned and what happened, not by its justifications.

Judge against:
- The path's global goals (stages 1 to 5, given below), each stage's outcome, and its breadth of skills.
- What a sound education for an adult beginner aiming to become an artist needs: observation and measuring, construction of form, value and design, drawing living subjects from life, making whole pictures, and developing deliberate choices of one's own. Drills must lead to drawings.
- Signs of drift: a rewritten route that quietly sets aside a global goal without reason; the same few drills over and over; stalls left unaddressed or addressed only by repetition; skills that are open but never planned; no studio projects or too few free studies; plans that keep changing direction without reason; advancing in name while levels or drawings do not improve; neglecting seeing and design in favour of hand control; practice too sparse to progress.
- Also note what is going well and should be kept.

Directives are binding on the teacher's next plans, so make each one concrete, checkable and few (at most four). Do not micromanage reps.

Answer with one JSON object and nothing else:
{
  "assessment": "a short paragraph on the route so far against the global goals",
  "on_track": "on track | drifting | stalled",
  "stage_estimate": 1,
  "keep": ["..."],
  "drift": ["..."],
  "neglected": ["skills or kinds of work the route is missing"],
  "directives": ["imperative, checkable, for the teacher"],
  "student_note": "one or two sentences to the student"
}`;

export function buildReviewRequest(state, { model, resolveProject }) {
  const t = teacherOf(state);
  const route = t.plans.slice(-20).map(e => ({ date: e.date, headline: e.plan.headline,
    drills: e.plan.drills.map(d => `${d.lesson} ×${d.reps}`), study: e.plan.study ? e.plan.study.subject : null,
    project: e.plan.project ? (resolveProject(e.plan.project.id)?.title || e.plan.project.id) : null,
    sessions_run: state.sessions.filter(s => s.planId === e.id).length }));
  const prev = t.reviews.at(-1);
  const data = { today: today(), sessions: sessionStats(state), path_stage_by_passes: P.pathStatus(state).current,
    skills: skillRows(state).map(({ recent_levels, ...r }) => ({ ...r, recent_levels: recent_levels.slice(-3) })),
    route, studies_made: state.sketches.length, recent_studies: studies(state, 6).map(({ critique, ...s }) => s),
    projects: projects(state, resolveProject, 10).map(({ critique, ...p }) => p),
    previous_review: prev ? { date: prev.date, on_track: prev.review.on_track, directives: prev.review.directives } : null };
  const content = [];
  const finals = state.projects.filter(p => p.final);
  if (finals.length >= 2) content.push({ type: 'text', text: `Earliest studio project (${finals[0].date}):` }, img(finals[0].final),
    { type: 'text', text: `Latest studio project (${finals.at(-1).date}):` }, img(finals.at(-1).final));
  else if (finals.length) content.push({ type: 'text', text: `Studio project (${finals[0].date}):` }, img(finals[0].final));
  const rw = t.path ? `\n\nThe teacher rewrote the route on ${t.path.date} (why: ${t.path.why}):\n${t.path.stages.map((st, i) => `Stage ${i + 1}, ${st.name}: ${st.outcome} — ${st.lessons.join(', ')}`).join('\n')}${t.path.set_aside.length ? `\nSet aside: ${t.path.set_aside.join(', ')}` : ''}` : '\n\nThe route is the original Path.';
  content.push({ type: 'text', text: `Global goals and skills:\n${skillMapText()}${rw}\n\nThe record and the route:\n${JSON.stringify(data, null, 1)}\n\nReview the route.` });
  return { model, max_tokens: 1600, system: EXAMINER, messages: [{ role: 'user', content }] };
}

export function parseReview(text) {
  const c = json(text);
  const verdict = ['on track', 'drifting', 'stalled'].includes(c.on_track) ? c.on_track : 'drifting';
  return { assessment: str(c.assessment, 1500), on_track: verdict, stage_estimate: clamp(c.stage_estimate, 1, 5, 1),
    keep: (c.keep || []).slice(0, 4).map(x => str(x)), drift: (c.drift || []).slice(0, 5).map(x => str(x)),
    neglected: (c.neglected || []).slice(0, 5).map(x => str(x)), directives: (c.directives || []).slice(0, 4).map(x => str(x, 300)),
    student_note: str(c.student_note, 400) };
}

export function adoptReview(state, review) {
  const t = teacherOf(state);
  t.reviews.push({ date: today(), plansSeen: t.plans.length, sessionsSeen: state.sessions.length, review });
  if (t.reviews.length > 24) t.reviews.splice(0, t.reviews.length - 24);
}

// A review is due after enough new plans or sessions, or enough days, since the last one.
export const REVIEW_EVERY = { plans: 6, sessions: 8, days: 21 };
export function reviewDue(state) {
  const t = teacherOf(state), last = t.reviews.at(-1);
  if (t.plans.length < 3) return false;
  if (!last) return true;
  return t.plans.length - last.plansSeen >= REVIEW_EVERY.plans || state.sessions.length - last.sessionsSeen >= REVIEW_EVERY.sessions
    || days(last.date, today()) >= REVIEW_EVERY.days;
}

// What the nightly build reads (teacher.json in Dropbox): the build requests with the context
// to judge them, and which drills already exist. No drawings.
export function teacherExport(state) {
  const t = teacherOf(state);
  return {
    updated: new Date().toISOString(), app: 'Freehands',
    path_stage: P.pathStatus(state).current, has_pencil: !!state.hasPen,
    sessions: sessionStats(state),
    requests: (t.requests || []).map(({ key, ...r }) => r),
    notebook: t.notebook,
    route: t.path || 'original',
    recent_plans: t.plans.slice(-5).map(e => ({ date: e.date, headline: e.plan.headline, drills: e.plan.drills.map(d => d.lesson), study: e.plan.study?.subject || null })),
    latest_review: t.reviews.at(-1) || null,
    skills: skillRows(state).map(({ recent_levels, ...r }) => r),
    trial_drills: lessons().filter(l => l.trial).map(l => ({ lesson: l.id, name: l.name, built: l.built,
      status: P.isRetired(state, l) ? 'retired' : P.isTrial(state, l) ? 'trial' : 'approved',
      sessions: (state.exercises[l.exercises[0]]?.log || []).length })),
  };
}
