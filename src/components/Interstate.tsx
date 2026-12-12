import type { HudSnapshot } from "../game/world";
import { chordNames, exitHalfAngle, roadCues, roadTarget } from "../game/interstate";

type Road = NonNullable<HudSnapshot["road"]>;
const speed = (value: number | null) => value == null ? "—" : value.toFixed(1);
const peak = (value: number) => value < roadTarget && value >= roadTarget-.05 ? "<130" : speed(value);

export function EscapeResult({ road, time }: { road: Road; time: number }) {
  const records = road.records;
  if (!road.escaped) {
    const angle = road.angle;
    const miss = angle == null ? "" : Math.ceil((Math.abs(angle) - exitHalfAngle) * 180 / Math.PI) + "° " +
      (angle < 0 ? "left" : "right") + " of the gold arc.";
    return <p>{miss} Peak speed {peak(road.peak)} · {time.toFixed(2)} s</p>;
  }
  return <table className="escape-results">
    <thead><tr><th>{road.extra ? "+" + road.extra + "%" : road.moving ? "Drift" : "Fixed"}</th><th>This flight</th><th>Best</th></tr></thead>
    <tbody>
      <tr><th>Crossing</th><td>{speed(road.crossing)}</td><td>{speed(records.crossing)}</td></tr>
      <tr><th>Peak speed</th><td>{peak(road.peak)}</td><td>{records.peak == null ? "—" : peak(records.peak)}</td></tr>
      {!!road.extra && <tr><th>At exit</th><td>{speed(road.exitSpeed)}</td><td>{speed(records.exitSpeed)}</td></tr>}
      <tr><th>Time</th><td>{time.toFixed(2)} s</td><td>{records.time?.toFixed(2)} s</td></tr>
    </tbody>
  </table>;
}

// Optional timing marks describe one line from launch. They never steer the ship.
function nextCue(time: number, road: Road) {
  const turn = road.moving ? 7.45 : 6.85;
  const [first, start, second, end] = roadCues[road.extra] ?? [1.9, turn, turn + .4, turn + .75];
  const cues = [
    { at: first, label: "Boost", duration: first },
    { at: start, label: "Hold right", duration: start - first },
    { at: second, label: "Boost · keep right", duration: second - start },
    { at: end, label: "Release right", duration: end - second },
  ];
  return cues.find(cue => time < cue.at + 0.12);
}

export function FlightStatus({road, time, cues, harmony, target}: {
  road: Road; time: number; cues: boolean; harmony: boolean; target: boolean;
}) {
  const cue = cues ? nextCue(time, road) : null;
  const left = cue ? cue.at - time : 0;
  const now = left <= 0.08;
  return <aside className="road-status">
    <div className="road-label">{road.extra ? "Open Road · +" + road.extra + "%" : road.moving ? "Interstate 8 · Drift" : "Interstate 8"}</div>
    {harmony && <div className="road-chords">
      {chordNames.map((name, i) => <b key={name} className={road.lobe === i ? "sounding" : ""}>{name}</b>)}
    </div>}
    {cue ? <div className="road-cue">
      <strong>{cue.label}</strong> <span>{now ? "now" : "in " + left.toFixed(1) + " s"}</span>
      <div><i className={now ? "go" : ""} style={{transform: 'scaleX(' + (now ? 1 : Math.min(1, left / cue.duration)) + ')'}} /></div>
    </div> : road.aligned ? <strong className="aligned">On course · coast</strong> :
      <span>{time < 1.6 ? "Aim for the gold arc" : "Peak " + peak(road.peak)}</span>}
    {!!road.extra && <>
      {target && <small className={road.peak >= roadTarget ? "target-hit" : ""}>
        {road.peak >= roadTarget ? "130 reached · escape" : "Peak target 130"}
      </small>}
      <div className="reserve" title="Skim close, then leave the inner ring to bank an extra boost">
        <small>{road.reserve === 1 ? "Extra boost ready" : "Reserve " + Math.floor(road.reserve * 100) + "%"}</small>
        <div>
          <i className="pending" style={{transform:"scaleX(" + road.pending + ")"}} />
          <i style={{transform:"scaleX(" + road.reserve + ")"}} />
        </div>
      </div>
    </>}
    {road.crossing != null && <small>Crossing {speed(road.crossing)}</small>}
  </aside>;
}
