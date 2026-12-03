// NEON DRIFT RACING — config.js
// Every tunable number of the game lives here: canvas size, physics, the three
// original circuits, the six drivers and their cars. No other module hardcodes
// a track shape, a car stat or a race rule.

export const VIEW_W = 1024;
export const VIEW_H = 640;

export const RACE_LAPS = 3;
export const BOOST_MAX = 100;
export const DRIFT_BOOST_GAIN = 26; // boost points earned per second of drift
export const BOOST_DRAIN = 55; // boost points spent per second while boosting
export const BOOST_TOP_SPEED = 1.32; // top-speed multiplier while boosting
export const OFFTRACK_GRIP = 0.45; // grip multiplier on grass / runoff
export const OFFTRACK_DRAG = 0.55; // extra drag multiplier off the asphalt

// A circuit is a closed loop of control points in world space. The spline
// through them is the racing line; the road is drawn around it.
export const TRACKS = [
  {
    id: 'neon-bay',
    name: 'NEON BAY LOOP',
    subtitle: 'Harbour lights · fast sweepers',
    lengthHint: '2.4 km',
    difficulty: 'ROOKIE',
    roadWidth: 150,
    grip: 1.0,
    world: { w: 2500, h: 1500 },
    points: [
      [300, 420], [700, 260], [1250, 240], [1800, 300], [2150, 480],
      [2280, 800], [2050, 1080], [1650, 1220], [1250, 1150], [900, 1280],
      [520, 1180], [280, 900], [240, 640],
    ],
    decor: [
      { kind: 'grandstand', x: 1250, y: 120, w: 420, h: 60 },
      { kind: 'grandstand', x: 2100, y: 700, w: 60, h: 260 },
      { kind: 'billboard', x: 620, y: 1500 - 90, text: 'NEON BAY' },
      { kind: 'billboard', x: 1900, y: 1330, text: 'DRIFT 24' },
      { kind: 'palms', x: 480, y: 700, n: 5 },
      { kind: 'palms', x: 1750, y: 980, n: 6 },
      { kind: 'water', x: 1250, y: 750, r: 130 },
    ],
  },
  {
    id: 'harbor-serpent',
    name: 'HARBOR SERPENT',
    subtitle: 'S-curves · brake late, win early',
    lengthHint: '2.9 km',
    difficulty: 'PRO',
    roadWidth: 132,
    grip: 0.96,
    world: { w: 2500, h: 1500 },
    points: [
      [350, 750], [650, 380], [1050, 330], [1350, 560], [1150, 820],
      [1500, 1050], [1950, 900], [2250, 1050], [2100, 1280], [1500, 1330],
      [1050, 1150], [750, 1300], [420, 1080],
    ],
    decor: [
      { kind: 'grandstand', x: 850, y: 240, w: 380, h: 54 },
      { kind: 'grandstand', x: 1750, y: 1380, w: 420, h: 54 },
      { kind: 'billboard', x: 400, y: 220, text: 'SERPENT' },
      { kind: 'billboard', x: 2050, y: 620, text: 'APEX' },
      { kind: 'crates', x: 1450, y: 700, n: 8 },
      { kind: 'crates', x: 900, y: 1000, n: 6 },
      { kind: 'water', x: 1900, y: 420, r: 110 },
    ],
  },
  {
    id: 'volcano-ridge',
    name: 'VOLCANO RIDGE',
    subtitle: 'Long straights · one hairpin',
    lengthHint: '3.4 km',
    difficulty: 'ACE',
    roadWidth: 140,
    grip: 1.04,
    world: { w: 2500, h: 1500 },
    points: [
      [300, 700], [800, 300], [1500, 260], [2100, 340], [2300, 700],
      [2050, 1050], [2250, 1300], [1600, 1340], [1250, 1050], [900, 1330],
      [450, 1150], [550, 900],
    ],
    decor: [
      { kind: 'grandstand', x: 1250, y: 150, w: 460, h: 60 },
      { kind: 'grandstand', x: 600, y: 1400, w: 380, h: 54 },
      { kind: 'billboard', x: 2100, y: 1180, text: 'RIDGE' },
      { kind: 'billboard', x: 700, y: 480, text: 'MAGMA' },
      { kind: 'rocks', x: 1250, y: 750, n: 9 },
      { kind: 'rocks', x: 1850, y: 620, n: 6 },
      { kind: 'water', x: 950, y: 750, r: 100 },
    ],
  },
];

// Six drivers. The player always drives the first car (VEX-9, cyan). Each AI
// rival has its own racing line offset, aggression and top speed so the field
// stays close for a whole race instead of spreading out.
export const DRIVERS = [
  { id: 'you', name: 'YOU', car: 'VEX-9', color: '#22e6ff', dark: '#0a7ea6', topSpeed: 335, accel: 148, grip: 1.0, aggression: 0.5, line: 0, ai: false },
  { id: 'nova', name: 'NOVA', car: 'NOVA GT', color: '#ff3d6e', dark: '#a3133d', topSpeed: 332, accel: 146, grip: 0.99, aggression: 0.62, line: 26, ai: true },
  { id: 'rex', name: 'REX', car: 'REXOR', color: '#ffb020', dark: '#a86a00', topSpeed: 338, accel: 142, grip: 0.97, aggression: 0.78, line: -30, ai: true },
  { id: 'mira', name: 'MIRA', car: 'MIRAGE S', color: '#b26bff', dark: '#6b2bc0', topSpeed: 330, accel: 150, grip: 1.01, aggression: 0.55, line: 12, ai: true },
  { id: 'kato', name: 'KATO', car: 'KATANA R', color: '#4dff88', dark: '#0f9c46', topSpeed: 336, accel: 144, grip: 0.98, aggression: 0.7, line: -14, ai: true },
  { id: 'zola', name: 'ZOLA', car: 'ZOLA X', color: '#ff7a3d', dark: '#b34a12', topSpeed: 328, accel: 152, grip: 1.02, aggression: 0.48, line: 34, ai: true },
];

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 17;

// Points awarded per finished position (championship table on results).
export const POINTS_TABLE = [25, 18, 15, 12, 10, 8];

// Countdown timing, in seconds.
export const COUNTDOWN = { lights: 0.7, goHold: 0.9 };

export const STORAGE_KEY = 'neon-drift-racing-best-v1';
