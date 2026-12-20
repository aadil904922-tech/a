import type { DreamEntry, FocusTask, WorldPreset } from '../types/os';

export const WORLD_PRESETS: WorldPreset[] = [
  {
    id: 'monsoon-courtyard',
    title: 'Monsoon Courtyard',
    location: 'Western Ghats, Dusk',
    atmosphere: 'Steady rain over black basalt, brass lanterns, reflective pool',
    imageUrl: '/src/assets/images/world_monsoon_courtyard_1797757659139.jpg',
    prompt:
      'Continuous first-person slow walk beneath a dark carved basalt colonnade overlooking a serene Indian stone courtyard during gentle monsoon dusk rain. Raindrops ripple steadily across a shallow black-slate reflection pool lit by warm brass lanterns. Lush wet ferns sway slightly at the edges. Natural tactile contact audio of gentle rain pattering on stone slabs, soft drips from tiled eaves, and damp footsteps along the corridor.',
    steerActions: [
      { keyHint: 'E', label: 'Step into rain', impulse: 'Walk forward onto the wet courtyard stones beside the shallow pool as rain streaks fall past the lanterns.' },
      { keyHint: 'Q', label: 'Pause by pool', impulse: 'Slow down and look gently downward across the lantern reflections rippling on the dark rain-filled pool.' },
      { keyHint: 'R', label: 'Evening clears', impulse: 'The monsoon shower tapers to a light mist as twilight indigo clouds part slightly overhead.' },
    ],
  },
  {
    id: 'alpine-observatory',
    title: 'Alpine Observatory',
    location: 'High Altitude Ridge',
    atmosphere: 'Starlight horizon above twilight cloud sea, crisp cold glass',
    imageUrl: '/src/assets/images/world_alpine_observatory_1797757660796.jpg',
    prompt:
      'Continuous first-person walk across a dark slate terrace of a minimalist glass mountain observatory perched high above a vast sea of twilight clouds and distant snow-dusted peaks. Crisp stars shimmer in a deep indigo sky above a thin amber afterglow horizon. Tactile contact audio of faint high-altitude wind brushing past glass railings and crisp boots stepping on slate.',
    steerActions: [
      { keyHint: 'E', label: 'Approach railing', impulse: 'Move smoothly to the edge of the glass balcony overlooking the rolling sea of twilight clouds.' },
      { keyHint: 'Q', label: 'Scan peaks', impulse: 'Turn the view steadily along the distant snow-capped horizon line and deep starfield.' },
      { keyHint: 'R', label: 'Aurora drift', impulse: 'Subtle pale-emerald aurora bands drift slowly across the northern indigo sky above the peaks.' },
    ],
  },
  {
    id: 'reef-sanctuary',
    title: 'Reef Sanctuary',
    location: 'Open Atoll Arch',
    atmosphere: 'Sunlit caustic beams, drifting silver schools, weightless calm',
    imageUrl: '/src/assets/images/world_reef_sanctuary_1797757661009.jpg',
    prompt:
      'Continuous first-person underwater glide moving gently toward a sunlit limestone coral arch in clear turquoise-sapphire water. Natural golden caustic sunbeams pierce from the rippling ocean surface above while distant silver fish drift calmly through the arch. Tactile underwater audio of soft water currents, muffled surface swells, and tiny rising bubbles.',
    steerActions: [
      { keyHint: 'E', label: 'Glide through arch', impulse: 'Swim gently forward directly beneath the sunlit limestone coral arch into the open blue.' },
      { keyHint: 'Q', label: 'Look to surface', impulse: 'Tilt upward smoothly toward the shimmering sunlit ocean surface and dancing caustic rays.' },
      { keyHint: 'R', label: 'Silver school passes', impulse: 'A calm shimmering school of small silver fish curves gracefully across the sunlit archway.' },
    ],
  },
  {
    id: 'botanical-glasshouse',
    title: 'Botanical Glasshouse',
    location: 'Morning Conservatory',
    atmosphere: 'Warm sunbeams through mist, towering ferns, damp flagstone',
    imageUrl: '/src/assets/images/world_botanical_glasshouse_1797757662069.jpg',
    prompt:
      'Continuous first-person slow walk down a damp flagstone pathway inside a soaring dark-steel glass botanical conservatory at golden hour. Giant tree ferns and palms arch overhead while warm morning sunbeams slant through light condensation mist. Tactile contact audio of quiet footsteps on wet stone, gentle leaf rustling, and occasional water droplets falling from glass arches.',
    steerActions: [
      { keyHint: 'E', label: 'Follow mist path', impulse: 'Walk steadily down the winding flagstone path straight toward the bright golden sunlit mist.' },
      { keyHint: 'Q', label: 'Look to canopy', impulse: 'Tilt upward gently along the dark steel glasshouse arches and sunlit palm fronds overhead.' },
      { keyHint: 'R', label: 'Fine mist release', impulse: 'A delicate burst of cool watering mist diffuses through the warm golden sunbeams around the ferns.' },
    ],
  },
];

export const DREAM_HERO_IMAGE = '/src/assets/images/dream_memory_horizon_1797757659907.jpg';
export const CAPSULE_HERO_IMAGE = '/src/assets/images/capsule_obsidian_artifact_1797757662029.jpg';

export const INITIAL_DREAMS: DreamEntry[] = [
  {
    id: 'dream-monoliths-01',
    title: 'Glass Monoliths at Low Tide',
    dateISO: '2026-12-19',
    mood: 'Still',
    themes: ['Architecture', 'Water', 'Dawn'],
    notes:
      'I walked out onto a shallow ocean flat where seven tall smoked-glass towers stood completely still in the mirror water. Each tower held a warm amber reflection of sunrise that did not match the pale silver sky.',
    reflection:
      'Recurring vertical stillness paired with mirrored water often reflects a wish to pause and inspect multiple chapters side by side without urgency.',
    worldPrompt:
      'Continuous first-person slow wade across a mirror-still shallow slate ocean at dawn toward tall translucent smoked-glass monoliths rising through soft silver coastal fog. Gentle footsteps ripple shallow water with quiet lapping contact sounds.',
    sleepHours: 7.5,
    vividness: 4,
    imageUrl: DREAM_HERO_IMAGE,
  },
  {
    id: 'dream-courtyard-02',
    title: 'Lanterns Beneath the Banyan',
    dateISO: '2026-12-17',
    mood: 'Grounded',
    themes: ['Rain', 'Home', 'Memory'],
    notes:
      'An old stone veranda stretched further than I remembered. Brass lamps stayed warm and dry while monsoon rain swept around the outer garden steps.',
    reflection:
      'Shelter framed against moving weather hints at valuing a quiet, familiar anchor while everything external shifts quickly.',
    worldPrompt: WORLD_PRESETS[0].prompt,
    sleepHours: 6.8,
    vividness: 3,
    imageUrl: WORLD_PRESETS[0].imageUrl,
  },
];

export const INITIAL_TASKS: FocusTask[] = [
  {
    id: 'task-1',
    title: 'Seal one reflection in the 10-year Time Capsule',
    reason: 'Captures how you think about your projects before the year turns.',
    priority: 'medium',
    minutes: 5,
    completed: false,
  },
  {
    id: 'task-2',
    title: 'Log last night’s dream before details fade',
    reason: 'Morning recall stays sharpest in the first hour after waking.',
    priority: 'high',
    minutes: 3,
    completed: false,
  },
  {
    id: 'task-3',
    title: 'Run a 5-year path test for your next career move',
    reason: 'Comparing daily realities clarifies trade-offs early.',
    priority: 'low',
    minutes: 10,
    completed: false,
  },
];

export const COMMON_PANTRY_STAPLES = [
  'eggs',
  'rice',
  'spinach',
  'garlic',
  'ginger',
  'onion',
  'tomatoes',
  'paneer',
  'chickpeas',
  'yogurt',
  'lemon',
  'pasta',
  'oats',
  'mushrooms',
  'potatoes',
  'coriander',
];
