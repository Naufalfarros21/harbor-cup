// Fixed dimensions, colours, team definitions and tuning numbers.
// Nothing in this file changes while a match runs.

export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 600;

// The pitch sits inside the crowd stands.
export const PITCH = { x: 50, y: 80, w: 860, h: 440 };
export const PITCH_CENTER_X = PITCH.x + PITCH.w / 2;
export const PITCH_CENTER_Y = PITCH.y + PITCH.h / 2;

// Goal mouths: centred vertically, on the left and right pitch edges.
export const GOAL_HALF_HEIGHT = 55;
export const GOAL_DEPTH = 26;

export const MATCH_SECONDS = 120;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;
export const PLAYER_SPEED = 178;
export const AI_SPEED = 158;
export const GOALKEEPER_SPEED = 185;

export const PASS_SPEED = 400;
export const SHOT_SPEED = 660;
export const SHOOT_RANGE = 280;

export const TEAMS = {
  azure: {
    key: 'azure',
    name: 'Azure FC',
    short: 'AZU',
    colour: '#2563eb',
    dark: '#1e40af',
    trim: '#bfdbfe',
    attacksRight: true,
  },
  crimson: {
    key: 'crimson',
    name: 'Crimson Rovers',
    short: 'CRI',
    colour: '#dc2626',
    dark: '#991b1b',
    trim: '#fecaca',
    attacksRight: false,
  },
};

// Home spots for a 5-a-side team, as fractions of the pitch, attacking right.
// The crimson side mirrors them. Roles: 0 goalkeeper, 1-2 defenders, 3 midfield, 4 forward.
export const FORMATION = [
  { fx: 0.06, fy: 0.5, role: 'goalkeeper' },
  { fx: 0.28, fy: 0.26, role: 'defender' },
  { fx: 0.28, fy: 0.74, role: 'defender' },
  { fx: 0.5, fy: 0.5, role: 'midfield' },
  { fx: 0.68, fy: 0.5, role: 'forward' },
];

export const CROWD_COLOURS = [
  '#f59e0b', '#f8fafc', '#38bdf8', '#f472b6', '#a3e635', '#facc15',
  '#fb923c', '#e879f9', '#34d399', '#fca5a5', '#93c5fd', '#fdba74',
];
