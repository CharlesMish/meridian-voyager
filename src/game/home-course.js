// The facing angle points through the arch. Width is the distance from its centre to either post.
function arch(name, x, z, degrees, width, color) {
  const angle = degrees * Math.PI / 180;
  return { name, x, z, nx: Math.cos(angle), nz: Math.sin(angle), width, color };
}

export const homeGates = [
  arch('Depart', -59, 6, -16, 12, '#f8d398'),
  arch('Skim', 15, -18, 0, 10, '#ff94aa'),
  arch('Turn home', 15.5, 74.5, 152, 11, '#8edccc'),
  arch('Arrive', -82, 14, -90, 22, '#dde0ff'),
];

function body(type, mass, radius, cx, cz, rx, rz, period, phase) {
  return { type, mass, radius, path: { kind: 'ellipse', cx, cz, rx, rz, period, phase } };
}

export const homePreset = {
  id: 'the-long-way-home', name: 'The Long Way Home',
  blurb: 'Four arches trace a return flight around the Bass Star.',
  bpm: 90, meter: 4, scale: 'dorian', sound: 'voyage-reed',
  pad: { x: -83, z: 10, angle: 0, speed: 12 },
  planets: [
    body('chime', 0.65, 3.9564, -64, -36, 5, 6, 21, 25),
    body('arp', 1.6, 6.7982, -25, 62, 10, 8, 15, 74),
    body('giant', 2.7, 9.6358, -35, -68, 8, 9, 17, 32),
    body('bass', 5.8, 9.5606, 26, 0, 7, 8, 12, 315),
  ],
};

// Shared by the scanner and the replay chart, including the original +X-facing Needle arches.
export function gatePost(gate, side) {
  const { x, z, nx = 1, nz = 0, width } = gate;
  return { x: x - nz * width * side, z: z + nx * width * side };
}

export class HomeRun {
  next = 0;
  lastMiss = null;

  recentMiss(time) {
    if (this.lastMiss && time - this.lastMiss.t < 1.4) return this.lastMiss;
    return null;
  }

  advance(oldX, oldZ, flight, events) {
    const gate = homeGates[this.next];
    if (!gate) return;
    const before = (oldX - gate.x) * gate.nx + (oldZ - gate.z) * gate.nz;
    const after = (flight.x - gate.x) * gate.nx + (flight.z - gate.z) * gate.nz;
    if (before >= 0 || after < 0) return;

    const fraction = before / (before - after);
    const dx = oldX + (flight.x - oldX) * fraction - gate.x;
    const dz = oldZ + (flight.z - oldZ) * fraction - gate.z;
    const across = -dx * gate.nz + dz * gate.nx;
    const outside = Math.abs(across) - gate.width;
    if (outside > 1e-8) {
      if (outside <= 3.5) {
        const side = Math.sign(across);
        this.lastMiss = { side, t: flight.t };
        events.push({ type: 'homePost', side });
      }
      return;
    }

    this.lastMiss = null;
    this.next++;
    events.push({ type: 'homeGate', number: this.next });
  }
}
