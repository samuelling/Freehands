// The curriculum. Plain data (JSON-shaped) so the iPad port can load the same file.
// Two axes: skill tracks (hand, technique, seeing, form, light) that are trained and
// measured with staircases, and subject tracks (nature, animals, humans) plus style,
// which draw on those skills. status: 'live' = built, 'soon' = planned.

// tier: 1 = Foundation, 2 = Intermediate, 3 = Advanced.
export const TIERS = { 1: 'Foundation', 2: 'Intermediate', 3: 'Advanced' };

export const CURRICULUM = {
  version: 2,
  tracks: [
    {
      id: 'hand', name: 'Hand control', kind: 'skill',
      blurb: 'Confident lines, ellipses and curves.',
      lessons: [
        { id: 'hand-lines', tier: 1, name: 'Straight lines', status: 'live', exercises: ['lines'] },
        { id: 'hand-ellipses', tier: 1, name: 'Ellipses', status: 'live', exercises: ['ellipses'] },
        { id: 'hand-curves', tier: 1, name: 'C and S curves', status: 'live', exercises: ['curves'] },
        { id: 'hand-weight', tier: 2, name: 'Line weight and taper', status: 'live', exercises: ['weight'], needsPen: true },
      ],
    },
    {
      id: 'seeing', name: 'Seeing', kind: 'skill',
      blurb: 'Most drawing errors are errors of seeing, not of the hand. Measure angles and proportions by eye.',
      lessons: [
        { id: 'see-angles', tier: 1, name: 'Angles', status: 'live', exercises: ['angles'] },
        { id: 'see-proportion', tier: 2, name: 'Proportion', status: 'live', exercises: ['proportion'] },
        { id: 'see-copy', tier: 2, name: 'Shape copy (block-in)', status: 'live', exercises: ['shapecopy'] },
        { id: 'see-negative', tier: 3, name: 'Negative space', status: 'soon', plan: 'Draw the gaps between things; overlap score against the true shapes.' },
        { id: 'see-contour', tier: 3, name: 'Curved contour copy', status: 'soon', plan: 'Copy an organic contour freehand, then see it aligned over the original with an error map.' },
      ],
    },
    {
      id: 'technique', name: 'Technique', kind: 'skill',
      blurb: 'Mark-making: the vocabulary that tone, texture and style are built from.',
      lessons: [
        { id: 'tech-hatching', tier: 1, name: 'Hatching', status: 'live', exercises: ['hatching'] },
        { id: 'tech-crosshatch', tier: 2, name: 'Cross-hatching', status: 'live', exercises: ['crosshatch'] },
        { id: 'tech-value', tier: 3, name: 'Value steps from hatching', status: 'soon', plan: 'Build a 5-step value scale from layered hatching; scored by measured ink density per step.' },
        { id: 'tech-contour', tier: 3, name: 'Cross-contour', status: 'soon', plan: 'Lines that wrap a form to show its volume; scored against the surface they should follow.' },
        { id: 'tech-texture', tier: 3, name: 'Texture marks', status: 'soon', plan: 'Stipple, scribble, leaf and fur marks; scored for density and directional consistency.' },
      ],
    },
    {
      id: 'form', name: 'Form', kind: 'skill',
      blurb: 'Thinking in 3D: edges that converge, then boxes, cylinders and organic forms.',
      lessons: [
        { id: 'form-converge', tier: 2, name: 'Converging lines', status: 'live', exercises: ['perspective'], requires: ['hand-lines'] },
        { id: 'form-boxes', tier: 3, name: 'Boxes in perspective', status: 'soon', plan: 'Draw whole boxes; scored by how consistently each set of edges converges.' },
        { id: 'form-cylinders', tier: 3, name: 'Cylinders and ellipses in space', status: 'soon', plan: 'Ellipse minor axis must align with the cylinder axis; degree must change with depth.' },
        { id: 'form-organic', tier: 3, name: 'Organic forms', status: 'soon', plan: 'Sausages, eggs and overlaps: the building blocks of animals and people.' },
      ],
    },
    {
      id: 'composition', name: 'Composition', kind: 'skill',
      blurb: 'Designing the picture: big value shapes, where the eye goes, and choosing between layouts before you commit.',
      lessons: [
        { id: 'comp-notan', tier: 2, name: 'Notan: two-value design', status: 'live', exercises: ['notan'], requires: ['tech-hatching'] },
        { id: 'comp-thumbs', tier: 3, name: 'Thumbnails: five layouts, pick one', status: 'soon', plan: 'Five small layouts of one subject in two minutes; you pick, then see where each one leads the eye.' },
        { id: 'comp-focal', tier: 3, name: 'Focal point by contrast', status: 'soon', plan: 'Put the strongest light-dark edge where you want the eye to land; scored by where the highest contrast falls.' },
        { id: 'comp-path', tier: 3, name: 'Leading the eye', status: 'soon', plan: 'Lines, overlaps and value steps that carry the eye through the picture and back to the focal point.' },
      ],
    },
    {
      id: 'light', name: 'Light and value', kind: 'skill',
      blurb: 'Seeing tone instead of lines.',
      lessons: [
        { id: 'light-scale', tier: 3, name: 'Value matching', status: 'soon', plan: 'Match target greys; staircase on the luminance step.' },
        { id: 'light-sphere', tier: 3, name: 'Shading a sphere', status: 'soon', plan: 'Light, halftone, core shadow, reflected light, cast shadow.' },
        { id: 'light-atmos', tier: 3, name: 'Atmospheric perspective', status: 'soon', plan: 'Value and contrast falling off with distance: the key to landscapes.' },
      ],
    },
    {
      id: 'nature', name: 'Nature', kind: 'subject',
      blurb: 'Trees, rocks, water and landscapes.',
      lessons: [
        { id: 'nat-trees', tier: 3, name: 'Trees as silhouette and masses', status: 'soon' },
        { id: 'nat-foliage', tier: 3, name: 'Foliage and bark texture', status: 'soon' },
        { id: 'nat-rocks', tier: 3, name: 'Rocks as planes', status: 'soon' },
        { id: 'nat-water', tier: 3, name: 'Water and reflections', status: 'soon' },
        { id: 'nat-landscape', tier: 3, name: 'Landscape composition', status: 'soon' },
      ],
    },
    {
      id: 'animals', name: 'Animals', kind: 'subject',
      blurb: 'Gesture first, then construction, then anatomy and fur.',
      lessons: [
        { id: 'ani-gesture', tier: 3, name: 'Gesture and line of action', status: 'soon' },
        { id: 'ani-construct', tier: 3, name: 'Construction from simple forms', status: 'soon' },
        { id: 'ani-heads', tier: 3, name: 'Heads and faces', status: 'soon' },
        { id: 'ani-legs', tier: 3, name: 'Legs and joints (comparative anatomy)', status: 'soon' },
        { id: 'ani-fur', tier: 3, name: 'Fur, feathers and scales', status: 'soon' },
      ],
    },
    {
      id: 'humans', name: 'Humans', kind: 'subject',
      blurb: 'Gesture, proportion, heads, hands and the figure in space.',
      lessons: [
        { id: 'hum-gesture', tier: 3, name: 'Figure gesture', status: 'soon' },
        { id: 'hum-proportion', tier: 3, name: 'Proportion', status: 'soon' },
        { id: 'hum-head', tier: 3, name: 'The head (Loomis method)', status: 'soon' },
        { id: 'hum-hands', tier: 3, name: 'Hands and feet', status: 'soon' },
        { id: 'hum-scene', tier: 3, name: 'Figures in a scene', status: 'soon' },
      ],
    },
    {
      id: 'style', name: 'Voice', kind: 'subject',
      blurb: 'Your own way of seeing and marking. Built by copying masters, working under limits, then choosing deliberately.',
      lessons: [
        { id: 'sty-master', tier: 3, name: 'Master copies', status: 'soon', plan: 'Copy public-domain drawings (Dürer, Rembrandt, Hokusai, Leonardo studies); overlay comparison plus a critique of mark choices.' },
        { id: 'sty-constraint', tier: 3, name: 'Constraint studies', status: 'soon', plan: 'One continuous line; ten strokes only; blind contour; 30-second gesture.' },
        { id: 'sty-vocab', tier: 3, name: 'Mark vocabularies', status: 'soon', plan: 'The same subject in three masters’ mark systems.' },
        { id: 'sty-journal', tier: 3, name: 'Then and now', status: 'live', studio: true, plan: 'Studio projects come back after four weeks, shown side by side with your earlier attempt and what you said you would change.' },
      ],
    },
  ],
};

// The path from first marks to your own work. Each stage names what you can do at the
// end of it, the lessons that build it, and the studio projects that put it to use.
// Skills are drilled; projects are where they turn into pictures.
export const PATH = [
  { id: 1, name: 'Mark and eye', outcome: 'You put down a confident line where you mean it, and judge angles by eye.',
    lessons: ['hand-lines', 'hand-ellipses', 'hand-curves', 'see-angles', 'tech-hatching'], projects: ['proj-object'] },
  { id: 2, name: 'Measure and build', outcome: 'You block in what you see, and build simple forms in space.',
    lessons: ['see-proportion', 'see-copy', 'form-converge', 'tech-crosshatch', 'hand-weight', 'form-boxes', 'form-cylinders'], projects: ['proj-corner'] },
  { id: 3, name: 'Light and design', outcome: 'You see in big value shapes, and design a picture before you draw it.',
    lessons: ['comp-notan', 'light-scale', 'light-sphere', 'comp-thumbs', 'comp-focal', 'light-atmos'], projects: ['proj-landscape'] },
  { id: 4, name: 'Nature, animals, people', outcome: 'You draw living things from gesture and construction, and from life.',
    lessons: ['nat-trees', 'nat-rocks', 'ani-gesture', 'ani-construct', 'hum-gesture', 'hum-proportion', 'hum-head', 'nat-landscape'], projects: ['proj-animal', 'proj-head'] },
  { id: 5, name: 'Voice', outcome: 'You make deliberate choices of subject, mark and composition, and they look like yours.',
    lessons: ['sty-master', 'sty-constraint', 'sty-vocab', 'sty-journal', 'comp-path'], projects: ['proj-series', 'proj-story'] },
];

// Free-study prompts for Step 5. Each pairs a subject with a technique constraint,
// so the free drawing also practises a way of marking, not just a thing.
// Drop-in drills (js/drills/) join their track and stage as trials.
import { DRILLS } from '../drills/index.js';
for (const d of DRILLS) {
  const t = CURRICULUM.tracks.find(x => x.id === d.lesson.track);
  if (!t || t.lessons.some(l => l.id === d.lesson.id)) continue;
  t.lessons.push({ ...d.lesson, status: 'live', trial: true, built: d.built, exercises: [d.exercise.id] });
  const st = PATH.find(x => x.id === d.lesson.stage);
  if (st && !st.lessons.includes(d.lesson.id)) st.lessons.push(d.lesson.id);
}

export const PROMPTS = [
  { track: 'nature', demo: 'tree', text: 'A tree as one dark silhouette, no outline. Then add three lighter masses inside it.', minutes: 4 },
  { track: 'nature', demo: 'rock', text: 'A rock: draw it as flat planes only, like it was carved. Hatch the planes facing away from the light.', minutes: 4 },
  { track: 'nature', demo: 'hills', text: 'Three rows of hills fading into the distance. Each row lighter and less detailed than the one in front.', minutes: 4 },
  { track: 'nature', demo: 'leaf', text: 'A leaf from memory, then its veins with tapered lines (thick at the stem, thin at the tips).', minutes: 3 },
  { track: 'animals', demo: 'cat', text: 'A sleeping cat in under 10 strokes. Find the one curve that runs through its whole body.', minutes: 2 },
  { track: 'animals', demo: 'bird', text: 'A bird on a branch: start with an egg for the body and a smaller ball for the head.', minutes: 4 },
  { track: 'animals', text: 'A horse or dog from memory, built only from sausage shapes. Don’t add detail.', minutes: 4 },
  { track: 'animals', demo: 'fish', text: 'A fish in one continuous line, without lifting the pen.', minutes: 2 },
  { track: 'humans', demo: 'figure', text: 'A standing figure in 5 lines: line of action, shoulders, hips, two legs.', minutes: 2 },
  { track: 'humans', text: 'Your non-drawing hand, looking at it, not at the screen, for the first minute (blind contour).', minutes: 4 },
  { track: 'humans', demo: 'head', text: 'A head as a ball with the sides sliced off (Loomis), facing three-quarters.', minutes: 4 },
  { track: 'humans', text: 'Someone sitting, seen from the side. Boxes for the chest and pelvis, then join them.', minutes: 4 },
  { track: 'style', text: 'Any object on your desk, drawn with hatching only. No outlines at all.', minutes: 4 },
  { track: 'style', demo: 'mug', text: 'A mug in one continuous line. Let the line be loose and expressive.', minutes: 2 },
];

export function allLessons() {
  return CURRICULUM.tracks.flatMap(t => t.lessons.map(l => ({ ...l, track: t.id, trackName: t.name })));
}
