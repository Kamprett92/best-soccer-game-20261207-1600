// Kampung Derby — every number that tunes the match lives here, so the
// pitch, the players and the ball all agree on one set of rules.
export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // grass border inside the canvas frame
  goalDepth: 26,
  goalHalf: 78, // half the height of the goal mouth
  lineWidth: 3,
};

export const MATCH = {
  lengthSeconds: 180, // a 3-minute derby
  playersPerTeam: 5, // 4 outfield + 1 goalkeeper
  kickoffPauseSeconds: 1.1,
  goalPauseSeconds: 2.6,
  staminaMax: 100,
  sprintDrainPerSecond: 26,
  staminaRegenPerSecond: 13,
};

export const TEAMS = {
  red: {
    key: 'red',
    name: 'MERAH',
    fullName: 'Kampung Merah',
    kit: '#e23b3b',
    kitTrim: '#ffffff',
    shorts: '#7a1010',
    skinTones: ['#8d5a3b', '#c68e5e', '#6f4423', '#a06a42'],
    attacksRight: true,
  },
  blue: {
    key: 'blue',
    name: 'BIRU',
    fullName: 'Kampung Biru',
    kit: '#2f6fe0',
    kitTrim: '#ffd23e',
    shorts: '#12294f',
    skinTones: ['#8d5a3b', '#c68e5e', '#6f4423', '#a06a42'],
    attacksRight: false,
  },
};

// Where each shirt lines up at kickoff, in pitch coordinates, as a
// fraction of the pitch. The home side (red) attacks to the right.
export const FORMATION = [
  { role: 'GK', x: 0.055, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.42, y: 0.5 },
  { role: 'FW', x: 0.58, y: 0.5 },
];

export const BALL = {
  radius: 9,
  frictionPerSecond: 0.55, // exponential damping of rolling speed
  maxSpeed: 780,
  dribbleDistance: 26,
  shootPower: 640,
  passPower: 430,
  shotRise: 150, // upward velocity given to a driven shot
  bounce: 0.55,
  gravity: 520,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 292,
  acceleration: 1500,
  kickRange: 30,
  tackleRange: 31, // just beyond the separation distance, so a tackle can land
};
