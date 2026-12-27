// Flight and landing observers. No changes to the controller or physics.
export class LidMotion {
  constructor() {
    this.reset();
  }
  reset() {
    this.last = -Infinity;
    this.pending = null;
    this.done = false;
  }
  brake(time, force) {
    if (force > 0.87) {
      this.pending = null;
      this.last = -Infinity;
      return;
    }
    const dt = time - this.last;
    this.pending = force < 0.48 && dt >= 0.41 && dt < 1.18 ? time : null;
    this.last = time;
  }
  coast({ time, lift, h, vy, vx }) {
    if (this.done || this.pending === null) return false;
    const age = time - this.pending;
    if (age > 1.15) this.pending = null;
    if (this.pending === null || age <= 0.245 || lift || h <= 0.44 || Math.abs(vy) >= 2.85 || Math.abs(vx) >= 3.3)
      return false;
    this.done = true;
    return true;
  }
}

const ease = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));

export class BowlMotion {
  seen = new WeakSet();
  prior = 0;
  eligible = false;
  at = null;
  // An order may be reopened from Results. Only the first homecoming counts.
  update(trip, age, bite, allowed, previewTime = null) {
    if (!trip) {
      this.eligible = false;
      this.at = null;
    } else if (!this.seen.has(trip)) {
      this.seen.add(trip);
      this.eligible = allowed;
      this.at = null;
    }
    if (!allowed || age > 5.4) this.eligible = false;
    const contact = this.eligible && age > 1.78 && this.prior < 0.63 && bite >= 0.63;
    if (contact) {
      this.eligible = false;
      this.at = age;
    }
    this.prior = bite;
    if (previewTime !== null) {
      const t = previewTime;
      return {
        contact: false,
        slide: ease(t / 0.285) * (1 - ease((t - 0.56) / 0.4)),
        dip: ease((t + 0.42) / 0.56) * (1 - ease((t - 0.2) / 0.57)),
      };
    }
    return { contact, slide: this.at === null ? 0 : ease((age - this.at) / 0.285), dip: 0 };
  }
}

// A close pass must actually turn outwards. Wait through a short wobble or boost.
export class StringPass {
  constructor(index, gap, time) {
    this.index = index;
    this.min = gap;
    this.start = time;
    this.away = null;
  }
  update(index, gap, time, burning) {
    if (index !== this.index || time - this.start > 3.32) return "discard";
    this.min = Math.min(this.min, gap);
    if (gap <= this.min + 0.06) this.away = null;
    else this.away ??= time;
    return !burning && this.away !== null && time - this.away >= 0.08 ? "recede" : "wait";
  }
}

export const receptionRadius = 70;
export class Departure {
  distance = 0;
  departed = false;
  update(distance, now, pluck, clear) {
    const crossed =
      !this.departed && this.distance > 0 && this.distance < receptionRadius && distance >= receptionRadius;
    this.distance = distance;
    if (!crossed) return null;
    this.departed = true;
    return clear && pluck && now - pluck.time < 1.6 ? pluck.note : null;
  }
}
