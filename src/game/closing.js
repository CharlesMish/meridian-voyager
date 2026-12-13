import { fullCard } from './interstate.js';

// Compare the cards, not the selected night. Dessert can be earned much later,
// and opening Results and returning to the counter must never repeat the scene.
export function stampOrder(stamps, desserts, night, treat) {
  const bit = 1 << night;
  const served = stamps | bit;
  const sweets = treat ? desserts | bit : desserts;
  const ending = (stamps !== fullCard && served === fullCard) ||
    (desserts !== fullCard && sweets === fullCard);
  return { stamps: served, desserts: sweets, ending };
}

function ease(t, start, end) {
  const u = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

export const closingDuration = 12;
export function closingFrame(time, still = false) {
  const t = still ? closingDuration : time;
  return {
    bite: (1 - ease(t, 1.12, 1.84)) * (.5 - .5 * Math.cos(3.65 * t)) ** 2,
    tuck: ease(t, 1.8, 3.32),
    curl: ease(t, 2.24, 3.52),
    hush: ease(t, 3.1, 5.18),
    pull: ease(t, 4.24, 7.5),
    flip: ease(t, 7.45, 7.97),
    away: ease(t, 8.32, 12),
    caption: still || t >= 8.74,
    card: time >= (still ? 4 : closingDuration),
  };
}
