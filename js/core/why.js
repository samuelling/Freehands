// "Why are we doing this?" — what each stage, lesson and session step trains, why it
// matters for drawing, how it is scored, and where it shows up later. Plain data.

export const WHY_STAGE = {
  1: 'The two abilities under everything else: putting a mark exactly where you mean it, and seeing angles as they are. The hand improves fastest early on, but most drawing errors come from misjudging what you see rather than from the hand, so the eye is trained from the first day too.',
  2: 'From single marks to whole shapes in space. Proportion, block-in and perspective are what make a drawing look "right" before any detail goes in. Most drawings that feel off are off here, not in their rendering.',
  3: 'Value (light and dark) carries form and mood more than line does, and composition is deciding where the values go. This stage moves you from recording what is in front of you to designing a picture.',
  4: 'Living things move and are not built from straight edges. Gesture catches the movement; construction from simple forms keeps it solid; observation from life keeps it true.',
  5: 'Style is a set of choices made on purpose: which marks, how much value, what to leave out. Copying masters borrows their choices so you can see them from the inside; constraints force choices you would not otherwise make; then-and-now shows you which ones are becoming yours.',
};

export const WHY_STEP = {
  warmup: { trains: 'Getting the arm moving before anything is measured.', why: 'The first few minutes of any session are worse than the rest. Warm-up reps sit a little below your level and do not count, so a slow start does not pull your staircase down.' },
  review: { trains: 'Lessons you have already passed.', why: 'A skill that was solid last week can slip. A few catch trials from passed lessons check that it held, and recalling a skill after a gap strengthens it more than repeating it the same day.' },
  sketch: { trains: 'Putting the drills to use on a real subject, with no score.', why: 'Drills only matter if they show up in drawings. Each prompt pairs a subject with a way of working (silhouette first, one continuous line, big shapes before details) so you practise a habit, not just a picture.' },
  practice: null,
};

// keyed by lesson id
export const WHY = {
  'hand-lines': {
    trains: 'One fast stroke that lands where you aimed, moved from the elbow and shoulder rather than the wrist.',
    why: 'Lines are the unit of every drawing. Slow, careful lines wobble because the hand keeps correcting mid-stroke; a planned, committed stroke comes out straighter and reads as confident. Ghosting the motion first rehearses the path before the pen touches down.',
    scored: 'How far your line strays from the true straight line (as a share of its length), how close both ends land to the dots, and a time limit, so you cannot win by going slowly. Wobble is shown but not scored.',
    later: 'Every edge, box, block-in and perspective line you draw from here on.',
  },
  'hand-ellipses': {
    trains: 'Ellipses of any width and tilt in one continuous motion.',
    why: 'An ellipse is a circle seen at an angle: the rim of a cup, a wheel, the cross-section of an arm or a tree trunk. Going round twice, quickly, from the shoulder averages out lumps and flat spots that a slow single pass leaves.',
    scored: 'Average distance from the true ellipse, the worst single bulge, whether you went all the way round, and a time limit.',
    later: 'Cylinders, heads, animal bodies, and anything round in perspective.',
  },
  'hand-curves': {
    trains: 'One smooth curve through set points: C-curves, then S-curves.',
    why: 'Organic contours (a back, a leaf, a hill) are long curves. Drawn dot to dot they become a lumpy chain of short segments. Seeing the whole path before you move gives one continuous trajectory.',
    scored: 'Distance between your stroke and the target curve, measured both ways so that drawing only part of it counts against you, how well the ends land, and a time limit.',
    later: 'Gesture lines, figure contours, landscapes.',
  },
  'hand-weight': {
    trains: 'Changing pressure along a single stroke: swells, tapers, thick-thin-thick.',
    why: 'Thick and thin carry meaning. Heavier lines come forward or sit in shadow, lighter lines recede or face the light, and tapered ends make a line look drawn rather than traced. This is the first step from correct to expressive, and it is where a lot of personal style lives.',
    scored: 'How closely your pressure follows the band along the stroke, staying on the line, covering its length, and a time limit. Needs an Apple Pencil.',
    later: 'Contour drawing, ink work, and the Voice stage.',
  },
  'see-angles': {
    trains: 'Judging how far a line tilts and reproducing that tilt somewhere else.',
    why: 'Studies of drawing errors find that most come from misperceiving the subject, not from the hand, and people who draw accurately also tend to judge angles and proportions accurately. Comparing every edge to vertical and horizontal is the standard studio fix. The tilted-frame levels train you to ignore a misleading surround, like a tilted table edge in a real scene.',
    scored: 'Angle error in degrees and which way you erred, starting at the dot, a minimum length, and a time limit.',
    later: 'Block-in, perspective, gesture: anywhere an edge has to go in at the right tilt.',
  },
  'see-proportion': {
    trains: 'Carrying a ratio from one length to another of a different size.',
    why: 'Comparative measuring is how ateliers teach proportion: the head goes into the body seven times, the handle is a third of the mug. Relative sizes matter more than any one edge. The eye forgives a wobbly line but not a head that is too big.',
    scored: 'How far your mark is from the true proportion, as a share of the line, staying on the line, and a time limit.',
    later: 'Figure proportions, faces, still lifes, architecture.',
  },
  'see-copy': {
    trains: 'Blocking in a shape with straight lines, checking against the original as you go.',
    why: 'Trained artists tend to start with the overall shape and refine inward; beginners start with details and drift. Straight lines turn curves into angles you can measure. Looking back at the subject after every stroke, rather than drawing from memory, is one of the habits that separates accurate drawers.',
    scored: 'Your shape is laid over the original: average error in both directions, the largest stretch with no ink near it, and a time limit.',
    later: 'The start of every observational drawing.',
  },
  'tech-hatching': {
    trains: 'Parallel, evenly spaced strokes that fill an area edge to edge.',
    why: 'Hatching is how line makes tone. It only reads as a value if it is even: irregular spacing and fanning angles read as texture or scribble instead. It is also the first mark vocabulary, the basis of engraving-like styles from Dürer onward.',
    scored: 'Angle, how parallel the strokes are, how even the gaps are, how straight each stroke is, staying in the box, filling it, and a time limit.',
    later: 'Shading, value scales, cross-hatching, texture.',
  },
  'tech-crosshatch': {
    trains: 'Building a darker value from two even layers at different angles.',
    why: 'Layering is how line drawings reach their darkest values while staying clean. Each layer has to be even on its own or the combined tone goes blotchy. Changing the crossing angle changes the texture, which is a style decision.',
    scored: 'Each layer is scored like hatching (angle, parallel, spacing, coverage), and both layers must be there.',
    later: 'Shading form, value studies, ink and etching styles.',
  },
  'form-converge': {
    trains: 'Aiming a line at a vanishing point you cannot see.',
    why: 'Edges that are parallel in space converge on the page. Get the convergence wrong and boxes, rooms and buildings look warped even when every line is clean. Real vanishing points are usually off the page, so the hard levels hide them.',
    scored: 'Aim error in degrees, starting at the dot, straightness, a minimum length, and a time limit. Feedback extends all three lines so you can see where they really meet.',
    later: 'Boxes, interiors, architecture, and any form in perspective, including heads and bodies.',
  },
  'comp-notan': {
    trains: 'Seeing a scene as a few big light and dark shapes, and laying them down flat.',
    why: 'Squinting removes detail and shows the value masses, which is what makes a picture read from across a room. Arthur Wesley Dow taught notan (Japanese for light-dark harmony) as the foundation of composition. Choosing the darks before drawing any edge is the step from copying what is there to designing what the picture is.',
    scored: 'Overlap between your dark masses and the scene\'s designed dark shapes, with missed and extra darks shown in blue and red, and a time limit. Harder scenes have more shapes, values closer to middle grey, and more texture to look past.',
    later: 'Every studio project from stage 3 on, and the Composition lessons.',
  },
};

export const whyForLesson = id => WHY[id] || null;

export const WHY_STUDIO = {
  trains: 'Making a whole picture: planning it, drawing it, and judging it against what you meant.',
  why: 'Drills build parts; pictures need choices. Quick thumbnails let you compare several ideas before committing to one, which is how illustrators and painters plan. Reflecting afterwards, and redrawing the same brief weeks later, is how you see your own progress and start to steer it.',
  scored: 'Not scored. You rate it against your own aim, and you can ask Claude for a critique.',
  later: 'Each stage ends in projects like this; repeats show then and now side by side.',
};

// Drop-in drills bring their own.
import { DRILLS } from '../drills/index.js';
for (const d of DRILLS) if (d.why && !WHY[d.lesson.id]) WHY[d.lesson.id] = d.why;
