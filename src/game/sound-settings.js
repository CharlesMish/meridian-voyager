// Keep the two presentations of the diner radio on the same switch.
export const RADIO = 10,
  BOWL = 11,
  JUKEBOX = 12,
  STRINGS = 13,
  GOODBYE = 14,
  LID = 15;
const key = "meridian.supper.sounds.v1";
export function defaults() {
  const choices = Array(LID + 1).fill(0);
  choices[2] = 1; // Opt-in chime belt.
  setRadio(choices, false);
  return choices;
}
export function setRadio(choices, on) {
  choices[RADIO] = choices[JUKEBOX] = on ? 0 : 1;
}
export function loadSounds(rows) {
  try {
    const values = JSON.parse(sessionStorage.getItem(key));
    if (
      Array.isArray(values) &&
      values.length === rows.length &&
      values.every((n, i) => Number.isInteger(n) && n >= 0 && n < rows[i].modes.length)
    ) {
      setRadio(values, values[RADIO] === 0);
      return values;
    }
  } catch {
    /* File mode or private browsing. */
  }
  return defaults();
}
export function saveSounds(choices) {
  try {
    sessionStorage.setItem(key, JSON.stringify(choices));
  } catch {
    /* Session only. */
  }
}
