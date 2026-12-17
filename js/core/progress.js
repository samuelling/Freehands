// Learner state: staircases per exercise, per-session thresholds, mastery, sketches.
// Plain JSON in and out; storage is injected so the iPad port can swap it.

import { Staircase } from './staircase.js';
import { EXERCISES } from './exercises.js';
import { CURRICULUM, PROMPTS } from './curriculum.js';

export const MASTERY_SESSIONS = 3; // threshold must clear mastery level in this many sessions

export function freshState() {
  return {
    version: 1,
    settings: { target: 0.8, hand: 'right', autoAdvance: true },
    exercises: {}, // id -> {stair, log: [{sid, date, threshold, n, pc}]}
    sessions: [],  // {sid, date, steps: [...], done}
    sketches: [],  // {sid, date, prompt, track, rating, note, thumb}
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

export function isMastered(state, lesson) {
  if (!lesson.exercises) return false;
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

// First live, unmastered lesson in a track (skipping pen-only lessons without a pen).
export function currentLesson(state, trackId) {
  const track = CURRICULUM.tracks.find(t => t.id === trackId);
  const usable = track.lessons.filter(l => l.status === 'live' && (!l.needsPen || state.hasPen));
  return usable.find(l => !isMastered(state, l)) || usable[usable.length - 1];
}

export function lessonStatus(state, trackId, lesson) {
  if (lesson.status !== 'live') return 'soon';
  if (lesson.needsPen && !state.hasPen) return 'needs-pen';
  if (isMastered(state, lesson)) return 'mastered';
  const cur = currentLesson(state, trackId);
  if (cur && cur.id === lesson.id) return 'current';
  const track = CURRICULUM.tracks.find(t => t.id === trackId);
  const idx = track.lessons.indexOf(lesson), curIdx = track.lessons.findIndex(l => l.id === cur?.id);
  return idx < curIdx ? 'mastered' : 'locked';
}

// Today's guided session: warm-up → focus → technique → review → free study.
export function planSession(state) {
  const steps = [];
  steps.push({ kind: 'warmup', title: 'Warm-up', exercise: 'lines', reps: 6, adaptive: false,
    why: 'Easy reps a little below your level. Not scored toward progress.' });
  const focus = currentLesson(state, 'hand');
  steps.push({ kind: 'focus', title: `Focus: ${focus.name}`, exercise: focus.exercises[0], reps: 16, adaptive: true,
    why: 'The staircase keeps you right at the edge: about 4 passes for every miss.' });
  const tech = currentLesson(state, 'technique');
  steps.push({ kind: 'technique', title: `Technique: ${tech.name}`, exercise: tech.exercises[0], reps: 4, adaptive: true,
    why: 'Marks as a set: angle, spacing, straightness, coverage.' });
  const mastered = CURRICULUM.tracks.filter(t => t.kind === 'skill')
    .flatMap(t => t.lessons.filter(l => l.status === 'live' && isMastered(state, l) && l.id !== focus.id))
    .flatMap(l => l.exercises);
  if (mastered.length) steps.push({ kind: 'review', title: 'Review', exercises: mastered, reps: 4, adaptive: true,
    why: 'Catch trials from lessons you have already passed, to check they have held.' });
  const recent = new Set(state.sketches.slice(-6).map(s => s.prompt));
  const pool = PROMPTS.filter(p => !recent.has(p.text));
  const prompt = pool[Math.floor(Math.random() * pool.length)] || PROMPTS[0];
  steps.push({ kind: 'sketch', title: 'Free study', prompt, why: 'Unscored. This is where the drills have to show up.' });
  return steps;
}

// Serialization. Staircases become plain objects via toJSON.
export function serialize(state) { return JSON.stringify(state); }
export function deserialize(text) {
  const s = { ...freshState(), ...JSON.parse(text) };
  s.settings = { ...freshState().settings, ...s.settings };
  return s;
}
