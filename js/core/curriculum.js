// The curriculum. Plain data (JSON-shaped) so the iPad port can load the same file.
// Two axes: skill tracks (hand, technique, seeing, form, light) that are trained and
// measured with staircases, and subject tracks (nature, animals, humans) plus style,
// which draw on those skills. status: 'live' = built, 'soon' = planned.

export const CURRICULUM = {
  version: 1,
  tracks: [
    {
      id: 'hand', name: 'Hand control', kind: 'skill',
      blurb: 'Confident lines, ellipses and curves. Measured exactly, so every rep has a number.',
      lessons: [
        { id: 'hand-lines', name: 'Straight lines', status: 'live', exercises: ['lines'] },
        { id: 'hand-ellipses', name: 'Ellipses', status: 'live', exercises: ['ellipses'] },
        { id: 'hand-curves', name: 'C and S curves', status: 'live', exercises: ['curves'] },
        { id: 'hand-weight', name: 'Line weight and taper', status: 'live', exercises: ['weight'], needsPen: true },
      ],
    },
    {
      id: 'technique', name: 'Technique', kind: 'skill',
      blurb: 'Mark-making: the vocabulary that tone, texture and style are built from.',
      lessons: [
        { id: 'tech-hatching', name: 'Hatching', status: 'live', exercises: ['hatching'] },
        { id: 'tech-crosshatch', name: 'Cross-hatching and value steps', status: 'soon',
          plan: 'Build a 5-step value scale from layered hatching; scored by measured ink density per step.' },
        { id: 'tech-contour', name: 'Contour and cross-contour', status: 'soon',
          plan: 'Lines that wrap a form to show its volume; scored against the 3D surface they should follow.' },
        { id: 'tech-texture', name: 'Texture marks', status: 'soon',
          plan: 'Stipple, scribble, dashes, leaf and fur marks; scored for density and directional consistency.' },
      ],
    },
    {
      id: 'seeing', name: 'Seeing', kind: 'skill',
      blurb: 'Drawing is mostly measuring. Angles, proportions and negative space, judged against the reference.',
      lessons: [
        { id: 'see-angles', name: 'Angle judgment', status: 'soon', plan: 'Copy an angle from the reference; staircase on angle difference and display separation.' },
        { id: 'see-proportion', name: 'Proportion and sight-size', status: 'soon', plan: 'Mark landmarks of a reference; error after Procrustes alignment (position, scale, rotation removed).' },
        { id: 'see-negative', name: 'Negative space', status: 'soon', plan: 'Draw the gaps between things; overlap score against the true shapes.' },
        { id: 'see-copy', name: 'Contour copy with overlay', status: 'soon', plan: 'Copy a contour freehand, then see it aligned over the original with an error map.' },
      ],
    },
    {
      id: 'form', name: 'Form', kind: 'skill',
      blurb: 'Thinking in 3D: boxes, cylinders and organic forms in perspective.',
      lessons: [
        { id: 'form-boxes', name: 'Boxes in perspective', status: 'soon', plan: 'Scored by how consistently your edges converge to vanishing points.' },
        { id: 'form-cylinders', name: 'Cylinders and ellipses in space', status: 'soon', plan: 'Ellipse minor axis must align with the cylinder axis; degree must change with depth.' },
        { id: 'form-organic', name: 'Organic forms', status: 'soon', plan: 'Sausages, eggs and overlaps: the building blocks of animals and people.' },
      ],
    },
    {
      id: 'light', name: 'Light and value', kind: 'skill',
      blurb: 'Seeing tone instead of lines.',
      lessons: [
        { id: 'light-scale', name: 'Value matching', status: 'soon', plan: 'Match target greys; staircase on the luminance step.' },
        { id: 'light-sphere', name: 'Shading a sphere', status: 'soon', plan: 'Light, halftone, core shadow, reflected light, cast shadow.' },
        { id: 'light-atmos', name: 'Atmospheric perspective', status: 'soon', plan: 'Value and contrast falling off with distance: the key to landscapes.' },
      ],
    },
    {
      id: 'nature', name: 'Nature', kind: 'subject',
      blurb: 'Trees, rocks, water and landscapes.',
      lessons: [
        { id: 'nat-trees', name: 'Trees as silhouette and masses', status: 'soon' },
        { id: 'nat-foliage', name: 'Foliage and bark texture', status: 'soon' },
        { id: 'nat-rocks', name: 'Rocks as planes', status: 'soon' },
        { id: 'nat-water', name: 'Water and reflections', status: 'soon' },
        { id: 'nat-landscape', name: 'Landscape composition', status: 'soon' },
      ],
    },
    {
      id: 'animals', name: 'Animals', kind: 'subject',
      blurb: 'Gesture first, then construction, then anatomy and fur.',
      lessons: [
        { id: 'ani-gesture', name: 'Gesture and line of action', status: 'soon' },
        { id: 'ani-construct', name: 'Construction from simple forms', status: 'soon' },
        { id: 'ani-heads', name: 'Heads and faces', status: 'soon' },
        { id: 'ani-legs', name: 'Legs and joints (comparative anatomy)', status: 'soon' },
        { id: 'ani-fur', name: 'Fur, feathers and scales', status: 'soon' },
      ],
    },
    {
      id: 'humans', name: 'Humans', kind: 'subject',
      blurb: 'Gesture, proportion, heads, hands and the figure in space.',
      lessons: [
        { id: 'hum-gesture', name: 'Figure gesture', status: 'soon' },
        { id: 'hum-proportion', name: 'Proportion', status: 'soon' },
        { id: 'hum-head', name: 'The head (Loomis method)', status: 'soon' },
        { id: 'hum-hands', name: 'Hands and feet', status: 'soon' },
        { id: 'hum-scene', name: 'Figures in a scene', status: 'soon' },
      ],
    },
    {
      id: 'style', name: 'Style', kind: 'subject',
      blurb: 'Style is technique under constraint. Copy masters, work under limits, then choose your own marks.',
      lessons: [
        { id: 'sty-master', name: 'Master copies', status: 'soon', plan: 'Copy public-domain drawings (Dürer, Rembrandt, Hokusai, Leonardo studies); overlay comparison plus a critique of mark choices.' },
        { id: 'sty-constraint', name: 'Constraint studies', status: 'soon', plan: 'One continuous line; ten strokes only; blind contour; 30-second gesture.' },
        { id: 'sty-vocab', name: 'Mark vocabularies', status: 'soon', plan: 'The same subject in three masters’ mark systems.' },
        { id: 'sty-journal', name: 'Your style journal', status: 'soon', plan: 'Repeated subjects over months, side by side, with an optional critique.' },
      ],
    },
  ],
};

// Free-study prompts for Step 5. Each pairs a subject with a technique constraint,
// so the free drawing also practises a way of marking, not just a thing.
export const PROMPTS = [
  { track: 'nature', text: 'A tree as one dark silhouette, no outline. Then add three lighter masses inside it.', minutes: 4 },
  { track: 'nature', text: 'A rock: draw it as flat planes only, like it was carved. Hatch the planes facing away from the light.', minutes: 4 },
  { track: 'nature', text: 'Three rows of hills fading into the distance. Each row lighter and less detailed than the one in front.', minutes: 4 },
  { track: 'nature', text: 'A leaf from memory, then its veins with tapered lines (thick at the stem, thin at the tips).', minutes: 3 },
  { track: 'animals', text: 'A sleeping cat in under 10 strokes. Find the one curve that runs through its whole body.', minutes: 2 },
  { track: 'animals', text: 'A bird on a branch: start with an egg for the body and a smaller ball for the head.', minutes: 4 },
  { track: 'animals', text: 'A horse or dog from memory, built only from sausage shapes. Don’t add detail.', minutes: 4 },
  { track: 'animals', text: 'A fish in one continuous line, without lifting the pen.', minutes: 2 },
  { track: 'humans', text: 'A standing figure in 5 lines: line of action, shoulders, hips, two legs.', minutes: 2 },
  { track: 'humans', text: 'Your non-drawing hand, looking at it, not at the screen, for the first minute (blind contour).', minutes: 4 },
  { track: 'humans', text: 'A head as a ball with the sides sliced off (Loomis), facing three-quarters.', minutes: 4 },
  { track: 'humans', text: 'Someone sitting, seen from the side. Boxes for the chest and pelvis, then join them.', minutes: 4 },
  { track: 'style', text: 'Any object on your desk, drawn with hatching only. No outlines at all.', minutes: 4 },
  { track: 'style', text: 'A mug in one continuous line. Let the line be loose and expressive.', minutes: 2 },
];

export function allLessons() {
  return CURRICULUM.tracks.flatMap(t => t.lessons.map(l => ({ ...l, track: t.id, trackName: t.name })));
}
