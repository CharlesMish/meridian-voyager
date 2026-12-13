// Half the width of the opening, measured either side of -Z (scanner north).
export const exitHalfAngle = Math.PI / 12;
export const interstateId = 'interstate-8';
export const driftId = 'interstate-8-drift';
export const openIds = ['open-road', 'open-road-15'];
export const roadTarget = 130;
export const coastRadius = 100;
export const supperRadius = 185;
// The diner keeps one punch card, but each night and mass has its own times.
export const suppers = [
  { radius: 185, meal: 'Tuna in gravy', color: 0xe74d41, ink: '#ffad77' },
  { radius: 190, meal: 'Salmon pâté', color: 0xf27786, ink: '#ffa4b5' },
  { radius: 195, meal: 'Trout in broth', color: 0x14a699, ink: '#85ead6' },
  { radius: 200, meal: 'Ocean whitefish', color: 0x8171c9, ink: '#c3b4ff' },
  { radius: 205, meal: 'Sardine supper', color: 0xf59426, ink: '#ffd986' },
  { radius: 210, meal: 'Mackerel mousse', color: 0x457cdd, ink: '#a6c8ff' },
  { radius: 215, meal: 'Seaside stew', color: 0xe55888, ink: '#ffa7c5' },
  { radius: 220, meal: 'Midnight tuna', color: 0x1e999d, ink: '#82eceb' },
];
// Relative to the orbital center, with north toward negative Z. Each
// packet can be reached on the way to a full escape at either mass.
export const desserts = [
  {x:-10, z:-111, r:10.5, lane:'North, left of center'},
  {x:111, z:-21, r:10, lane:'East of the red star'},
  {x:91, z:58, r:10, lane:'Southeast sweep'},
  {x:32, z:-111, r:10, lane:'North, right of center'},
  {x:65, z:-27, r:9, lane:'Beside the red star'},
  {x:5, z:46, r:10, lane:'South of the crossing'},
  {x:-61, z:-15, r:10, lane:'West of the giant'},
  {x:79, z:-107, r:11, lane:'Northeast loop'},
];
export const fullCard = (1 << suppers.length) - 1;
export const lastNight = suppers.length - 1;
// Start just after the last delivery so a player can serve nights in any order.
export function nextSupperNight(stamps, current = -1) {
  for (let offset = 1; offset <= suppers.length; offset++) {
    const n = (current + offset) % suppers.length;
    if (!(stamps & (1 << n))) return n;
  }
  return -1;
}
export const validNight = n => Number.isInteger(n) && n >= 0 && n <= lastNight;
export const supperSlot = (extra, night) => 100 * (night + 1) + extra;
// Keep the original take names and record keys for the first night.
export const supperName = (extra, night = 0) =>
  'Supper Run · ' + (night ? 'Night ' + (night + 1) + ' · ' : '') + '+' + extra + '%';
const routes = new Map(suppers.flatMap((s, i) => [10, 15].map(m => [supperName(m, i), s.radius])));
export const isSupperTake = name => routes.has(name);
export const takeRadius = (name, local) => routes.get(name) ?? local;

// Count a wingtip brushing a post. A fixed physical margin keeps this
// equally forgiving across nights. Original courses keep their 15° limit.
export const wingtip = 1.25;
export const exitLimit = radius => exitHalfAngle + (radius >= supperRadius ? wingtip / radius : 0);
export const throughExit = (angle, radius) => Math.abs(angle) <= exitLimit(radius) + 1e-12;
export function missLabel(angle, radius) {
  const d = (Math.abs(angle) - exitLimit(radius)) * 180 / Math.PI;
  return (d < .05 ? '<0.1' : d.toFixed(1)) + '° ' + (angle < 0 ? 'left' : 'right');
}

// Fast line: boost, boost while starting a right turn, boost again, let go.
export const fastCues = {
  10: [2.05, 8.88, 9.60, 10.10],
  15: [2.00, 8.67, 9.40, 9.90],
};
// A suggested line only. Offsets are in simulation seconds from launch.
export const roadCues = {
  10: [2.3, 9.4, 9.85, 10.75],
  15: [2.2, 9.15, 9.8, 10.4],
};
export const roadChords = [[43, 50, 54, 59], [38, 50, 54, 59]];
export const chordNames = ['Gmaj7', 'D6'];

export function highwayPreset(moving, makePlanet, setMass) {
  function body(type, cx, cz, phase) {
    const path = { kind: 'fixed', cx, cz };
    if (moving && cx > 0) {
      Object.assign(path, { kind: 'ellipse', rx: 3, rz: 3, period: -10, phase });
    }
    return setMass(makePlanet(type, path), 6.25);
  }
  return {
    id: moving ? driftId : interstateId,
    name: moving ? 'Interstate 8 · Drift' : 'Interstate 8',
    blurb: 'Ride the figure eight, then escape through the gold arc.',
    sound: 'voyage-reed', scale: 'highway', bpm: 116, meter: 4,
    // This launch crosses the origin after 498 gravity steps. Keep the precision
    // here: the slightest difference accumulates on each trip around the eight.
    pad: { x: -90.54049341116752, z: 0, angle: 90, speed: 34.34202779996439 },
    planets: [
      body('bass', 32, -15, 240), body('arp', 32, 15, 420),
      body('giant', -32, -15), body('chime', -32, 15),
    ],
  };
}

const openName = extra => 'The Open Road · +' + extra + '%';
export const isOpenTake = name => isSupperTake(name) || name === openName(10) || name === openName(15);

export function openPreset(extra, makePlanet, setMass) {
  const road = highwayPreset(true, makePlanet, setMass);
  const scale = 1.16, gravity = 1 + extra / 100;
  // Preserve the character of the starting orbit, leaving the excursion
  // of the dancing pair, the steering force and the boundary unchanged.
  const period = Math.sqrt(scale ** 3 / gravity);
  road.pad.x *= scale;
  road.pad.speed *= scale / period;
  for (const body of road.planets) {
    body.path.cx *= scale;
    body.path.cz *= scale;
    if (body.path.kind === 'ellipse') body.path.period *= period;
    body.mass *= gravity;
    body.radius *= Math.cbrt(gravity);
  }
  return { ...road, name: openName(extra), id: openIds[extra === 10 ? 0 : 1],
    blurb: 'Leave the diner. Find your line through the gold arc to the north.' };
}

export function isHighwayTake(name) {
  return isOpenTake(name) || name === 'Interstate 8' || name === 'Interstate 8 · Drift';
}

// Locate the true crossing on the boundary, even for a fast, oblique approach.
function boundaryFraction(x, z, end, radius) {
  const dx = end.x - x, dz = end.z - z;
  const a = dx * dx + dz * dz;
  const b = x * dx + z * dz;
  const c = x * x + z * z - radius * radius;
  return a ? (-b + Math.sqrt(Math.max(0, b*b - a*c))) / a : 0;
}

export function boundaryAngle(x, z, end, radius) {
  const dx = end.x - x, dz = end.z - z;
  const u = boundaryFraction(x, z, end, radius);
  return Math.atan2(x + u * dx, -(z + u * dz));
}

export function boundarySpeed(x, z, speed, end, radius) {
  return speed + boundaryFraction(x, z, end, radius) * (Math.hypot(end.vx, end.vz) - speed);
}

// The diner is OUTSIDE the line at launch. Only an outward crossing after
// entering the field can start a coast. Every return gives a fresh attempt.
// "burning" is sampled before the integrator spends the last burn step.
export function coastPhase(phase, f, burning) {
  if (f.x * f.x + f.z * f.z <= coastRadius * coastRadius) return 'inside';
  if (phase !== 'inside' && phase !== 'coast') return phase;
  if (burning) return 'boosted';
  if (f.thrust) return 'steered';
  return 'coast';
}

function skimCredit(distance) {
  if (distance == null || distance >= 1.65) return 0;
  return distance <= 1.1 ? 1 : (1.65 - distance) / .55;
}

export class InterstateRun {
  peak = 0;
  crossing = null;
  angle = null;
  lobe = 0;
  escaped = false;

  exitSpeed = null;
  mintSpeed = null;
  phase = 'launch';

  get cleanBreak() {
    return !!this.extra && this.escaped && this.phase === 'coast';
  }

  reserve = 0;
  closest = [];

  constructor(moving, speed, extra = 0, supper = false, night = 0) {
    this.supper = !!extra && supper;
    this.extra = extra;
    this.night = this.supper && validNight(night) ? night : 0;
    // A detour, never a gate. Fly through the pink ring on the way to supper.
    this.snack = this.supper ? desserts[this.night] : null;
    this.treat = false;
    this.slot = this.supper ? supperSlot(extra, this.night) : extra || Number(moving);
    this.moving = moving;
    this.peak = speed;
  }

  get pending() {
    return Math.min(1, this.closest.reduce((total, d) => total + skimCredit(d), this.reserve));
  }

  // Each visit pays once, after leaving the inner ring alive. No credit
  // for hovering. A brush within 10% of one radius fills the whole tank.
  skim(f) {
    for (let i = 0; i < f.planets.length; ++i) {
      const d = Math.hypot(f.x - f.pos[i].x, f.z - f.pos[i].z);
      if (d < f.rings[i][0]) {
        this.closest[i] = Math.min(this.closest[i] ?? Infinity, d / f.planets[i].radius);
      } else if (this.closest[i] != null) {
        const earned = skimCredit(this.closest[i]);
        this.reserve = Math.min(1, this.reserve + earned);
        this.closest[i] = null;
      }
    }
  }

  advance(x, z, speed, f, radius, burning = false) {
    const packet = this.snack;
    if (packet && !this.treat && Math.min(z,f.z)<=packet.z+packet.r) {
      const dx=f.x-x, dz=f.z-z;
      const u=Math.max(0, Math.min(1, ((packet.x-x)*dx+(packet.z-z)*dz)/(dx*dx+dz*dz || 1)));
      this.treat=Math.hypot(x+u*dx-packet.x,z+u*dz-packet.z)<=packet.r;
    }
    if (this.extra) {
      const next = coastPhase(this.phase, f, burning);
      if (next === 'inside') this.mintSpeed = null;
      else if (this.phase === 'inside') this.mintSpeed = boundarySpeed(x,z,speed,f,coastRadius);
      this.phase = next;
    }
    if (this.extra && !f.done) this.skim(f);
    const v = Math.hypot(f.vx, f.vz);
    this.peak = Math.max(this.peak, v);
    // Keep shared notes stable when the pilot skims the seam.
    if (f.x < -4) this.lobe = 0;
    if (f.x > 4) this.lobe = 1;
    if (z >= 0 && f.z < 0) {
      const u = z / (z - f.z);
      const at = x + u * (f.x - x);
      this.crossing = Math.abs(at) <= 20 ? speed + u * (v - speed) : null;
    }
    // A new trip around either lobe invalidates a previous departure.
    if (f.z > 0 || Math.abs(f.x) > 48) this.crossing = null;
    if (f.done === 'lost') {
      this.exitSpeed = boundarySpeed(x, z, speed, f, radius);
      this.angle = boundaryAngle(x, z, f, radius);
      this.escaped = throughExit(this.angle, radius);
    }
  }
}

export function readRecords(slot) {
  try {
    const stored = JSON.parse(localStorage.getItem(recordKey(slot)) || '{}');
    const valid = value => Number.isFinite(value) && value > 0 ? value : null;
    return { mintSpeed: valid(stored.mintSpeed), crossing: valid(stored.crossing), peak: valid(stored.peak), exitSpeed: valid(stored.exitSpeed),
      cleanExit: valid(stored.cleanExit), time: valid(stored.time) };
  } catch {
    return { mintSpeed: null, crossing: null, peak: null, exitSpeed: null, cleanExit: null, time: null };
  }
}

function recordKey(slot) {
  const base = 'meridian.interstate.v1.';
  if (slot >= 200) return base + 'supper-night-' + Math.floor(slot / 100) + '-' + slot % 100;
  if (slot >= 100) return base + 'supper-' + (slot - 100);
  return base + (slot > 1 ? 'open-' + slot : slot ? 'drift' : 'fixed');
}

export function saveEscape(run, time, previous) {
  if (!run.escaped) return previous;
  const best = {
    mintSpeed: Math.max(previous.mintSpeed || 0, run.mintSpeed || 0) || null,
    crossing: Math.max(previous.crossing || 0, run.crossing || 0) || null,
    // An existing best has no input history and cannot establish a clean result.
    cleanExit: run.cleanBreak ? Math.max(previous.cleanExit || 0, run.exitSpeed) : previous.cleanExit ?? null,
    exitSpeed: Math.max(previous.exitSpeed || 0, run.exitSpeed || 0) || null,
    peak: Math.max(previous.peak || 0, run.peak),
    time: Math.min(previous.time || Infinity, time),
  };
  try { localStorage.setItem(recordKey(run.slot), JSON.stringify(best)); } catch { /* Use the session result. */ }
  return best;
}
