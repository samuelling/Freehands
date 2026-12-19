// Learner state: staircases per exercise, per-session thresholds, mastery, sketches.
// Plain JSON in and out; storage is injected so the iPad port can swap it.

import { Staircase } from './staircase.js';
import { EXERCISES } from './exercises.js';
import { CURRICULUM, PROMPTS, PATH } from './curriculum.js';
import { PROJECTS, projectById } from './studio.js';

export const MASTERY_SESSIONS = 3; // threshold must clear mastery level in this many sessions

export function freshState() {
  return {
    version: 1,
    settings: { target: 0.8, hand: 'right', autoAdvance: true },
    exercises: {}, // id -> {stair, log: [{sid, date, threshold, n, pc}]}
    sessions: [],  // {sid, date, steps: [...], done}
    sketches: [],  // {sid, date, prompt, track, rating, note, thumb}
    projects: [],  // {id, date, thumbs, final, rating, answers, next}
    trials: { approved: {}, retired: {} }, // drop-in drills: lesson id -> date approved / retired
    hasPen: false,
  };
}

export function getStair(state, id) {
  let e = state.exercises[id];
  if (!e) e = state.exercises[id] = { stair: null, log: [] };
  if (!(e.stair instanceof Staircase)) {
    e.stair = new Staircase({ ...(e.stair || {}), target: state.settings.target, max: 12 });
  }
  return e.stair;
}

export function recordSessionThreshold(state, id, sid) {
  const st = getStair(state, id);
  const th = st.sessionThreshold(sid);
  if (th == null) return;
  const tr = st.trials.filter(t => t.session === sid);
  const e = state.exercises[id];
  e.log = e.log.filter(l => l.sid !== sid);
  e.log.push({ sid, date: new Date().toISOString().slice(0, 10), threshold: +th.toFixed(2), n: tr.length,
    pc: +(tr.filter(t => t.pass).length / tr.length).toFixed(2) });
}

// Drop-in drills are trials until approved: scored, but they count toward nothing.
export const isTrial = (state, l) => !!l?.trial && !state.trials?.approved?.[l.id];
export const isRetired = (state, l) => !!l?.trial && !!state.trials?.retired?.[l.id];

export function isMastered(state, lesson) {
  if (!lesson.exercises || isTrial(state, lesson) || isRetired(state, lesson)) return false;
  return lesson.exercises.every(id => {
    const log = state.exercises[id]?.log || [];
    const last = log.slice(-MASTERY_SESSIONS);
    return last.length >= MASTERY_SESSIONS && last.every(l => l.threshold >= EXERCISES[id].masteryLevel);
  });
}

// Mastery progress 0..1 for display: best recent threshold over mastery level.
export function masteryProgress(state, lesson) {
  if (!lesson.exercises) return 0;
  return Math.min(...lesson.exercises.map(id => {
    const log = state.exercises[id]?.log || [];
    const last = log.slice(-MASTERY_SESSIONS);
    if (!last.length) return 0;
    const ok = last.filter(l => l.threshold >= EXERCISES[id].masteryLevel).length;
    const th = Math.min(...last.map(l => l.threshold));
    return Math.min(1, 0.7 * Math.min(1, th / EXERCISES[id].masteryLevel) + 0.3 * ok / MASTERY_SESSIONS);
  }));
}

const lessonById = id => CURRICULUM.tracks.flatMap(t => t.lessons).find(l => l.id === id);
// Debug: settings.unlockAll opens every live lesson (no prerequisites, no Pencil requirement).
const open = state => !!state.settings?.unlockAll;
const prereqsMet = (state, l) => open(state) || (l.requires || []).every(id => isMastered(state, lessonById(id)));

// First live, unmastered lesson in a track that you are able to do right now
// (skips pen-only lessons without a pen, and lessons whose prerequisites are not passed).
export function currentLesson(state, trackId) {
  const track = CURRICULUM.tracks.find(t => t.id === trackId);
  const usable = track.lessons.filter(l => l.status === 'live' && !l.studio && !isTrial(state, l) && !isRetired(state, l) && (!l.needsPen || state.hasPen || open(state)) && prereqsMet(state, l));
  return usable.find(l => !isMastered(state, l)) || usable[usable.length - 1] || null;
}

export function lessonStatus(state, trackId, lesson) {
  if (lesson.status !== 'live') return 'soon';
  if (lesson.studio) return 'studio';
  if (isRetired(state, lesson)) return 'retired';
  if (isTrial(state, lesson)) return 'trial';
  if (lesson.trial) return isMastered(state, lesson) ? 'mastered' : prereqsMet(state, lesson) ? 'open' : 'locked'; // approved drop-in
  if (lesson.needsPen && !state.hasPen && !open(state)) return 'needs-pen';
  if (isMastered(state, lesson)) return 'mastered';
  if (!prereqsMet(state, lesson)) return 'locked';
  const cur = currentLesson(state, trackId);
  return cur && cur.id === lesson.id ? 'current' : open(state) ? 'open' : 'locked';
}

// Today's guided session: warm-up → hand → seeing → technique or form → review → free study.
// Seeing is in every session from day one: measuring by eye is where most drawing error comes from.
export function planSession(state) {
  const steps = [];
  const nDone = state.sessions.filter(s => s.done).length;
  steps.push({ kind: 'warmup', title: 'Warm-up', exercise: 'lines', reps: 5, adaptive: false,
    why: 'Easy reps a little below your level. Not scored.' });
  const add = (kind, label, lesson, reps, why) => lesson && steps.push({ kind, title: `${label}: ${lesson.name}`, exercise: lesson.exercises[0], reps, adaptive: true, why, lesson: lesson.id });
  const hand = currentLesson(state, 'hand'), see = currentLesson(state, 'seeing');
  const tech = currentLesson(state, 'technique'), form = currentLesson(state, 'form');
  add('focus', 'Hand', hand, 12, 'Four passes for every miss keeps you at your edge.');
  add('seeing', 'Seeing', see, see && EXERCISES[see.exercises[0]].multiStroke ? 5 : 10, 'Measure by eye, then check against the truth.');
  const comp = currentLesson(state, 'composition');
  const slot = [['technique', tech], ['form', form], ['composition', comp]].filter(([, l]) => l);
  const [kind, lesson] = slot[nDone % slot.length] || ['technique', tech];
  if (kind === 'form') add('form', 'Form', lesson, 8, 'Edges in depth.');
  else if (kind === 'composition') add('composition', 'Design', lesson, 3, 'Squint. See the picture as a few big shapes.');
  else add('technique', 'Technique', lesson, 4, 'Marks as a set: angle, spacing, coverage.');
  const inPlan = new Set(steps.map(s => s.lesson));
  const mastered = CURRICULUM.tracks.filter(t => t.kind === 'skill')
    .flatMap(t => t.lessons.filter(l => l.status === 'live' && isMastered(state, l) && !inPlan.has(l.id)))
    .flatMap(l => l.exercises).filter(id => !EXERCISES[id].multiStroke);
  if (mastered.length) steps.push({ kind: 'review', title: 'Review', exercises: mastered, reps: 4, adaptive: true,
    why: 'Catch trials from lessons you have passed, to check they have held.' });
  const recent = new Set(state.sketches.slice(-6).map(s => s.prompt));
  const pool = PROMPTS.filter(p => !recent.has(p.text));
  const prompt = pool[Math.floor(Math.random() * pool.length)] || PROMPTS[0];
  steps.push({ kind: 'sketch', title: 'Free study', prompt, why: 'Unscored. This is where the drills have to show up.' });
  return steps;
}

// ---------------------------------------------------------------- path and studio
const daysSince = d => (Date.now() - new Date(d + 'T12:00:00').getTime()) / 864e5;

// Progress through each stage of the path: live lessons passed out of live lessons.
export function pathStatus(state) {
  let current = null;
  const stages = PATH.map(st => {
    const lessons = st.lessons.map(lessonById).filter(Boolean);
    const live = lessons.filter(l => l.status === 'live' && !l.studio && !isTrial(state, l) && !isRetired(state, l));
    const passed = live.filter(l => isMastered(state, l)).length;
    const projectsDone = st.projects.filter(id => state.projects.some(p => p.id === id)).length;
    const done = live.length > 0 && passed === live.length && projectsDone === st.projects.length;
    if (!done && current === null) current = st.id;
    return { ...st, lessonsFull: lessons, live: live.length, passed, projectsDone };
  });
  return { stages, current: current ?? PATH[PATH.length - 1].id };
}

export function projectHistory(state, id) { return state.projects.filter(p => p.id === id); }

// What to make next in the studio: a project coming back for "then and now" first,
// else the first project of the current stage not yet made. Null if one was made this week.
export function suggestedProject(state) {
  const last = state.projects[state.projects.length - 1];
  if (last && daysSince(last.date) < 6) return null;
  const back = PROJECTS.find(p => { const h = projectHistory(state, p.id); return h.length && daysSince(h[h.length - 1].date) >= p.repeatDays; });
  if (back) return { project: back, again: true };
  const { current } = pathStatus(state);
  const forStage = PROJECTS.filter(p => p.stage <= current && !projectHistory(state, p.id).length);
  return forStage.length ? { project: forStage[0], again: false } : null;
}
export function lastNextStep(state) {
  for (let i = state.projects.length - 1; i >= 0; i--) if (state.projects[i].next) return state.projects[i];
  return null;
}

// Serialization. Staircases become plain objects via toJSON.
export function serialize(state) { return JSON.stringify(state); }
// How much practice a state holds: reps, sessions, sketches and projects. It only ever grows on
// one device, so sync uses it to avoid replacing a fuller backup with an emptier copy.
export function practiceCount(state) {
  const reps = Object.values(state.exercises || {}).reduce((n, e) => n + ((e.stair && e.stair.trials) || []).length, 0);
  return reps + (state.sessions || []).length + (state.sketches || []).length + (state.projects || []).length;
}
export function deserialize(text) {
  const s = { ...freshState(), ...JSON.parse(text) };
  s.settings = { ...freshState().settings, ...s.settings };
  s.projects = s.projects || [];
  s.trials = { approved: {}, retired: {}, ...(s.trials || {}) };
  if (s.teacher) s.teacher = { plan: null, plans: [], notebook: null, reviews: [], projects: [], requests: [], builds: [], pending: null, lastError: '', ...s.teacher };
  return s;
}
