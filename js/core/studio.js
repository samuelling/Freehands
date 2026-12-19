// Studio projects: where drilled skills turn into pictures. Plain data.
//
// Each project runs the way a studio class does: envision (small thumbnails, pick one),
// make (develop it), reflect (a few questions). The questions come from the Studio
// Habits of Mind (Hetland, Winner, Veenema & Sheridan, Studio Thinking), which describe
// what art teachers try to grow besides craft: observing, envisioning, expressing,
// exploring, reflecting, persisting, and knowing what other artists have done.
// Projects come back after a few weeks, so you can see your own progress side by side.

export const HABITS = {
  observe: 'Observe', envision: 'Envision', express: 'Express', craft: 'Develop craft',
  explore: 'Stretch and explore', reflect: 'Reflect', persist: 'Engage and persist', worlds: 'Understand art worlds',
};

export const QUESTIONS = {
  observe: 'What did you notice about the subject that you had not seen before?',
  envision: 'How close is the drawing to the one you pictured? Where does it differ?',
  express: 'What did you want it to feel like? Does it?',
  craft: 'Which part is best made, and which is weakest?',
  explore: 'What did you try that you have not tried before?',
  persist: 'Where did you want to stop, and what did you do then?',
  worlds: 'Which artist does it remind you of? What would they have done differently?',
};

export const PROJECTS = [
  {
    id: 'proj-object', stage: 1, title: 'An object you care about', demo: 'mug',
    brief: 'Pick one object within reach that means something to you. Look at it from three sides before you commit to one.',
    thumbs: { n: 3, minutes: 3, text: 'Three quick versions: from the side, from above, very close up.' },
    draw: { minutes: 12, text: 'Develop the one you like best. Big shapes first, details last. Look up after every few strokes.' },
    habits: ['observe', 'envision', 'craft'], repeatDays: 28,
  },
  {
    id: 'proj-corner', stage: 2, title: 'A corner of a room', demo: null,
    brief: 'Find a corner with some furniture in it. Block it in with straight lines, angles and proportions measured by eye.',
    thumbs: { n: 3, minutes: 4, text: 'Three framings: wide, tall, and one cropped in close.' },
    draw: { minutes: 15, text: 'Block in the big shapes with straight lines first. Check every angle against vertical before you commit.' },
    habits: ['observe', 'craft', 'persist'], repeatDays: 28,
  },
  {
    id: 'proj-landscape', stage: 3, title: 'A landscape in three values', demo: 'hills',
    brief: 'From a window, a photo you took, or memory. Design it as dark, middle and light shapes before you draw a single edge.',
    thumbs: { n: 3, minutes: 4, text: 'Three two-value thumbnails (notan). Move the horizon. Change where the darks are.' },
    draw: { minutes: 15, text: 'Develop the strongest design. Keep three values: hatch the middle, mass the darks, leave the lights alone.' },
    habits: ['envision', 'express', 'craft'], repeatDays: 28,
  },
  {
    id: 'proj-animal', stage: 4, title: 'An animal in motion', demo: 'cat',
    brief: 'A pet, birds at a feeder, or a paused video. Catch the movement before the details.',
    thumbs: { n: 3, minutes: 3, text: 'Three 30-second gestures. One line of action each, then the masses.' },
    draw: { minutes: 12, text: 'Build one pose from simple forms over its line of action. Stop before it gets stiff.' },
    habits: ['observe', 'explore', 'persist'], repeatDays: 28,
  },
  {
    id: 'proj-head', stage: 4, title: 'A head from life', demo: 'head',
    brief: 'Someone at home, yourself in a mirror, or a portrait photo. Structure first, likeness last.',
    thumbs: { n: 3, minutes: 4, text: 'Three heads, three angles: front, three-quarter, profile. Ball, slice, jaw.' },
    draw: { minutes: 15, text: 'Develop one. Place the brow, nose and chin lines on the ball before any feature.' },
    habits: ['observe', 'craft', 'reflect'], repeatDays: 28,
  },
  {
    id: 'proj-series', stage: 5, title: 'One subject, three ways', demo: null,
    brief: 'Choose one subject. Draw it with three different ways of marking, then decide which one is yours.',
    thumbs: { n: 3, minutes: 6, text: 'Same subject three times: pure contour, hatching only, dark masses only.' },
    draw: { minutes: 15, text: 'Make a full drawing in the way of marking you chose. Push it further than the thumbnail.' },
    habits: ['explore', 'express', 'worlds'], repeatDays: 42,
  },
  {
    id: 'proj-story', stage: 5, title: 'A picture that tells something', demo: null,
    brief: 'Pick a feeling: lonely, busy, calm, uneasy. Make a scene that carries it without any words.',
    thumbs: { n: 3, minutes: 5, text: 'Three layouts that push the feeling: change the horizon, the size of the figure, where the darks sit.' },
    draw: { minutes: 18, text: 'Develop the layout that feels strongest. Every choice should serve the feeling.' },
    habits: ['envision', 'express', 'reflect'], repeatDays: 42,
  },
];

export const projectById = id => PROJECTS.find(p => p.id === id);
