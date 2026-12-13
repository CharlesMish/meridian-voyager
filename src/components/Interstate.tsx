import type { HudSnapshot } from "../game/world";
import { chordNames, exitHalfAngle, exitLimit, missLabel, roadCues, fastCues, roadTarget } from "../game/interstate";

type Road = NonNullable<HudSnapshot["road"]>;
const speed = (value: number | null) => value == null ? "—" : value.toFixed(1);
const peak = (value: number) => value < roadTarget && value >= roadTarget-.05 ? "<130" : speed(value);

export function EscapeResult({ road, time }: { road: Road; time: number }) {
  const records = road.records;
  if (!road.escaped) {
    const angle = road.angle;
    if (angle == null) return <p>Peak speed {peak(road.peak)} · {time.toFixed(2)} s</p>;
    const wide = (Math.abs(angle)-exitLimit(road.radius))*180/Math.PI;
    return <>
      {road.supper && wide<6 && <svg className="post-detail" aria-hidden="true" viewBox="-114 -6 228 33">
        <g transform={angle<0 ? "scale(-1 1)" : undefined}>
          <path d="M-110 14H110" stroke="#7e839a" strokeDasharray="4 4" />
          <path d="M-110 14H0" stroke="#ffcd7a" strokeWidth="3" />
          <path d="M0 3V25" stroke="#fff0b8" strokeWidth="2" />
          <path d={'M'+(wide*17)+' 13l-5 -10h10Z'} fill="#ff9584"/>
        </g>
      </svg>}
      <p>{missLabel(angle,road.radius)} of the gold arc.<br/>Peak speed {peak(road.peak)} · {time.toFixed(2)} s</p>
    </>;
  }
  return <>
    {!!road.extra && <div className="departure-note">
      {!road.clean && <div>{road.phase === "boosted" ? "Boost was active beyond the mint ring."
        : road.phase === "steered" ? "You steered beyond the mint ring."
        : "Fly inside the mint ring to try a Clean Break."}</div>}
      {records.cleanExit != null && <div className="mint">
        {road.record ? "New best clean exit" : "Best clean exit"} · {speed(records.cleanExit)}
      </div>}
      {road.peak >= roadTarget && <div className="peak-badge">130 &amp; out</div>}
    </div>}
    {road.supper && <small>Night {road.night+1} · Radius {road.radius}{Math.abs(road.angle ?? 0)>exitHalfAngle && " · Wingtip catch"}{road.treat && <b className="dessert"> · Dessert aboard</b>}</small>}
    <table className="escape-results">
      <thead><tr><th>{road.extra ? "+" + road.extra + "%" : road.moving ? "Drift" : "Fixed"}</th><th>This flight</th><th>Best</th></tr></thead>
      <tbody>
        {!!road.extra && <tr><th>At exit</th><td>{speed(road.exitSpeed)}</td><td>{speed(records.exitSpeed)}</td></tr>}
        {road.extra ? <tr><th title="Speed leaving the dashed mint ring">At mint ring</th><td>{speed(road.mintSpeed)}</td><td>{speed(records.mintSpeed)}</td></tr> :
          <tr><th>Crossing</th><td>{speed(road.crossing)}</td><td>{speed(records.crossing)}</td></tr>}
        <tr><th>Peak speed</th><td>{peak(road.peak)}</td><td>{records.peak == null ? "—" : peak(records.peak)}</td></tr>
        <tr><th>Time</th><td>{time.toFixed(2)} s</td><td>{records.time?.toFixed(2)} s</td></tr>
      </tbody>
    </table>
    {!!road.extra && <details className="middle-pass"><summary>Center pass · {speed(road.crossing)}</summary>
      Last northbound crossing within 20 units of center. Going south or more than 48 units to either side clears it. Best {speed(records.crossing)}.
    </details>}
  </>;
}

// Optional timing marks describe one line from launch. They never steer the ship.
function nextCue(time: number, road: Road, fast: boolean) {
  const turn = road.moving ? 7.45 : 6.85;
  const [first, start, second, end] = (fast ? fastCues : roadCues)[road.extra] ?? [1.9, turn, turn + .4, turn + .75];
  const cues = [
    { at: first, label: "Boost", duration: first },
    { at: start, label: fast ? "Boost + hold right" : "Hold right", duration: start - first },
    { at: second, label: "Boost · keep right", duration: second - start },
    { at: end, label: "Release right", duration: end - second },
  ];
  return cues.find(cue => time < cue.at + 0.12);
}

function Departure({road, time}: {road: Road; time: number}) {
  if (road.aligned) return <div className={road.cleanAhead ? "mint" : "aligned"}>
    <strong>{road.cleanAhead ? (road.steering ? "Release now" : "Coast to gold") : "On course · coast"}</strong>
    <small>Exit ≈ {speed(road.forecastSpeed)}</small>
  </div>;
  if (road.supper && road.forecastAngle != null && Math.abs(road.forecastAngle)-exitLimit(road.radius) < Math.PI/18)
    return <strong className="off-course">Coast misses {missLabel(road.forecastAngle,road.radius)}</strong>;
  if (road.rejoin && road.steering) return <strong className="mint">Release for notes</strong>;
  if (road.phase === "coast") return <strong className="mint">Coasting outside</strong>;
  if (road.phase === "boosted" || road.phase === "steered") return <>
    <strong>{road.phase === "boosted" ? "Boost past ring" : "Turn past ring"}</strong>
    <small>Re-enter mint to retry</small>
  </>;
  return <span>{time < 1.6 ? "Aim for the gold arc" : "Peak " + peak(road.peak)}</span>;
}

export function FlightStatus({road, time, cues, harmony, target, fast}: {
  road: Road; time: number; cues: boolean; harmony: boolean; target: boolean; fast: boolean;
}) {
  const cue = cues ? nextCue(time, road, fast) : null;
  const left = cue ? cue.at - time : 0;
  const now = left <= 0.08;
  return <aside className="road-status">
    <div className="road-label">{road.extra ? (road.supper ? "Night "+(road.night+1)+" · "+road.radius+" · +" : "Open Road · +") + road.extra + "%" : road.moving ? "Interstate 8 · Drift" : "Interstate 8"}</div>
    {road.supper && <small className="dessert">{road.treat ? "♥ Dessert aboard" : "◆ Bonus treat"}</small>}
    {harmony && <div className="road-chords">
      {chordNames.map((name, i) => <b key={name} className={road.lobe === i ? "sounding" : ""}>{name}</b>)}
    </div>}
    {cue ? <div className="road-cue">
      <strong>{cue.label}</strong> <span>{now ? "now" : "in " + left.toFixed(1) + " s"}</span>
      <div><i className={now ? "go" : ""} style={{transform: 'scaleX(' + (now ? 1 : Math.min(1, left / cue.duration)) + ')'}} /></div>
    </div> : road.extra ? <Departure road={road} time={time} /> : road.aligned ? <strong className="aligned">On course · coast</strong> :
      <span>{time < 1.6 ? "Aim for the gold arc" : "Peak " + peak(road.peak)}</span>}
    {!!road.extra && <>
      {target && <small className={road.peak >= roadTarget ? "target-hit" : ""}>
        {road.peak >= roadTarget ? "130 reached" : "Tone at 130"}
      </small>}
      <div className="reserve" title="Skim close, then leave the inner ring to bank an extra boost">
        <small>{road.reserve === 1 ? "Extra boost ready" : "Reserve " + Math.floor(road.reserve * 100) + "%"}</small>
        <div>
          <i className="pending" style={{transform:"scaleX(" + road.pending + ")"}} />
          <i style={{transform:"scaleX(" + road.reserve + ")"}} />
        </div>
      </div>
    </>}
    {road.extra ? <small className={road.phase === "coast" ? "mint" : ""}>
      {road.mintSpeed != null ? "At mint ring " + speed(road.mintSpeed) : "Coast from mint to gold"}
    </small> : road.crossing != null && <small>Crossing {speed(road.crossing)}</small>}
  </aside>;
}
