import type { HudSnapshot } from "../game/world";
import { chordNames, exitHalfAngle } from "../game/interstate";

type Road = NonNullable<HudSnapshot["road"]>;
const speed = (value: number | null) => value == null ? "—" : value.toFixed(1);

export function EscapeResult({ road, time }: { road: Road; time: number }) {
  const records = road.records;
  if (!road.escaped) {
    const angle = road.angle;
    const miss = angle == null ? "" : Math.ceil((Math.abs(angle) - exitHalfAngle) * 180 / Math.PI) + "° " +
      (angle < 0 ? "left" : "right") + " of the gold arc.";
    return <p>{miss} Peak speed {speed(road.peak)} · {time.toFixed(2)} s</p>;
  }
  return <table className="escape-results">
    <thead><tr><th>{road.moving ? "Drift" : "Fixed"}</th><th>This flight</th><th>Best</th></tr></thead>
    <tbody>
      <tr><th>Crossing</th><td>{speed(road.crossing)}</td><td>{speed(records.crossing)}</td></tr>
      <tr><th>Peak speed</th><td>{speed(road.peak)}</td><td>{speed(records.peak)}</td></tr>
      <tr><th>Time</th><td>{time.toFixed(2)} s</td><td>{records.time?.toFixed(2)} s</td></tr>
    </tbody>
  </table>;
}

// Optional timing marks describe one line from launch. They never steer the ship.
function nextCue(time: number, moving: boolean) {
  const turn = moving ? 7.45 : 6.85;
  // Keep each prompt through the instant of the action, so the intended
  // response stays visible when a frame lands just past the countdown.
  const cues = [
    { at: 1.9, label: "Boost", duration: 1.9 },
    { at: turn, label: "Hold right", duration: turn - 1.9 },
    { at: turn + 0.4, label: "Boost · keep right", duration: 0.4 },
    { at: turn + 0.75, label: "Release right", duration: 0.35 },
  ];
  return cues.find(cue => time < cue.at + 0.12);
}

export function FlightStatus({road, time, cues, harmony}: {
  road: Road; time: number; cues: boolean; harmony: boolean;
}) {
  const cue = cues ? nextCue(time, road.moving) : null;
  const left = cue ? cue.at - time : 0;
  const now = left <= 0.08;
  return <aside className="road-status">
    <div className="road-label">{road.moving ? "Interstate 8 · Drift" : "Interstate 8"}</div>
    {harmony && <div className="road-chords">
      {chordNames.map((name, i) => <b key={name} className={road.lobe === i ? "sounding" : ""}>{name}</b>)}
    </div>}
    {cue ? <div className="road-cue">
      <strong>{cue.label}</strong> <span>{now ? "now" : "in " + left.toFixed(1) + " s"}</span>
      <div><i className={now ? "go" : ""} style={{transform: 'scaleX(' + (now ? 1 : Math.min(1, left / cue.duration)) + ')'}} /></div>
    </div> : road.aligned ? <strong className="aligned">On course · coast</strong> :
      <span>{time < 1.6 ? "Aim for the gold arc" : "Peak " + speed(road.peak)}</span>}
    {road.crossing != null && <small>Crossing {speed(road.crossing)}</small>}
  </aside>;
}
