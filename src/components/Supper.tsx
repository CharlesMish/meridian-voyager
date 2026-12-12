import { suppers, nextSupperNight } from "../game/interstate";
import type { HudSnapshot, OrbitWorld } from "../game/world";

type Road = NonNullable<HudSnapshot["road"]>;

function Paw() {
  return <svg viewBox="0 0 26 25" width="22" height="22" fill="currentColor" aria-hidden="true">
    <ellipse cx="4" cy="10" rx="2.6" ry="3.6" transform="rotate(-25 4 10)" />
    <ellipse cx="9.7" cy="5.2" rx="2.7" ry="3.9" transform="rotate(-9 9.7 5.2)" />
    <ellipse cx="16.7" cy="5.2" rx="2.7" ry="3.9" transform="rotate(9 16.7 5.2)" />
    <ellipse cx="22" cy="10" rx="2.6" ry="3.6" transform="rotate(25 22 10)" />
    <path d="M13 10c3.1 0 4.6 3 7 5.6 3.6 4 .1 8.6-3.8 7L13 21.5l-3.2 1.1c-3.9 1.6-7.4-3-3.8-7C8.4 13 9.9 10 13 10Z" />
  </svg>;
}

export function GuestCheck({road, accept}: {road:Road; accept:()=>void}) {
  return <section className="counter" aria-label="Clementine’s order">
    <div className="guest-check">
      <div className="check-head"><Paw/> Interstate 8 Diner <Paw/></div>
      <div className="check-line">Guest check <b>Nº 00{road.night+1}</b></div>
      <h1>Supper Run</h1>
      <p>Clementine’s bowl is empty. Fly through the wormhole, pick up her tin and land back here.</p>
      <div className="check-order">
        <span>1 ×</span> <strong>{suppers[road.night].meal}</strong>
        <em>To go</em>
      </div>
      <button type="button" onClick={accept}>To the launchpad <span aria-hidden="true">→</span></button>
    </div>
  </section>;
}

export function NightStrip({road, choose}: {road:Road; choose:(i:number)=>void}) {
  return <div className="night-strip" role="group" aria-label="Choose a supper run">
    {suppers.map(({radius,meal},i)=>{
      const done = !!(road.stamps & (1<<i));
      const title = "Night " + (i+1) + " · " + meal + " · Radius " + radius + (done ? " · Served" : "");
      return <button type="button" key={radius} title={title} aria-label={title} aria-pressed={i===road.night}
        onClick={()=>choose(i)}>{done ? <Paw/> : i+1}</button>;
    })}
  </div>;
}

export function SupperServed({road, results, diner, next}: {
  road:Road; results:()=>void; diner:()=>void; next:()=>void;
}) {
  const nextNight = nextSupperNight(road.stamps, road.night);
  const complete = nextNight < 0;
  return <section className="supper-served">
    {complete ? <div className="supper-stars" aria-hidden="true">
      {suppers.map(({radius}, i) => <svg key={radius} viewBox="0 0 24 24" width="22" height="22" style={{animationDelay:(i*110)+"ms"}}>
        <path fill="currentColor" d="M12 1 15.3 8.1 23 9 17.25 14.4 18.8 22 12 18.2 5.2 22 6.75 14.4 1 9 8.7 8.1Z"/>
      </svg>)}
    </div> : <div className="mile">Night {road.night+1} · {suppers[road.night].meal}</div>}
    <h2>{complete ? "Five stars from Clementine" : "Supper for Clementine"}</h2>
    <div>
      <button className="btn" onClick={results}>Flight results</button>
      <button className="btn btn-primary" onClick={complete ? diner : next}>
        {complete ? "Back to diner" : "Night " + (nextNight+1) + " →"}
      </button>
    </div>
  </section>;
}

export function MarketHUD({road,world,muted}:{road:Road;world:OrbitWorld;muted:boolean}) {
  const e=road.trip!;
  const shop=e.phase==="shop", ready=e.phase==="approach", down=ready||e.phase==="landing";
  const missed=e.phase==="miss";
  const meal=suppers[road.night].meal;
  const title=shop ? meal : missed ? e.reason : e.phase==="loaded" ? "Supper aboard!" :
    e.phase==="outbound" ? "Through the wormhole" : e.phase==="inbound" ? "Homeward bound" :
    down ? "Interstate 8 Diner" : "Welcome home";
  function pad(label:string,code:number) {
    const press=(held:boolean)=>code===0 ? world.holdTrip(held) : world.setTouchThrust(held?code:0);
    return <button type="button" className="btn" aria-label={label} tabIndex={-1} onPointerDown={ev=>{
      ev.preventDefault();ev.currentTarget.setPointerCapture(ev.pointerId);press(true);
    }} onLostPointerCapture={()=>press(false)} onContextMenu={ev=>ev.preventDefault()}>{label}</button>;
  }
  const hint=shop ? "Steer over the tin. Coast until the bar fills." : ready ?
    "Steer left to begin. Hold Lift to slow down." :
    !e.centered ? "Steer "+e.side+" toward the lit pad" : Math.abs(e.horizontal)>2.35 ?
    "Ease off the turn" : !e.slow ? "Hold Lift to slow down" : "On target · Keep it gentle";
  return <section className="trip-hud" aria-label="Supper delivery">
    <div className="trip-nav">
      <button className="btn" onClick={()=>world.tripCommand("back")}>Results</button>
      <button className="btn" onClick={ev=>{world.toggleMute(); ev.currentTarget.blur();}}>{muted?"Unmute":"Mute"}</button>
    </div>
    <div className="trip-head">
      <div>Night {road.night+1} · {e.loaded ? meal : "Fish market"}</div>
      <h2 aria-live="polite">{title}</h2>
      {shop && <div className="beam-meter"><i style={{width:e.lock*100+"%"}}/></div>}
      {down && <div className="trip-gauges">
        <span>Altitude {e.height.toFixed(1)}</span>
        <span className={e.speed>e.limit ? "hot" : "mint"}>↓ {Math.max(0,e.speed).toFixed(2)} / {e.limit.toFixed(2)}</span>
        {road.night>1 && <span>Wind {e.wind>0?"→":"←"} {Math.abs(e.wind).toFixed(1)}</span>}
      </div>}
    </div>
    <div className="trip-foot">
      {missed ? <p>{meal} is safe. Try the landing again.</p> :
        shop||down ? <p>{e.auto ? "Autopilot is flying" : hint}</p> : null}
      {(missed||shop||down) && <div className="trip-controls">
        {missed ? <button className="btn btn-primary" onClick={()=>world.tripCommand("retry")}>Try landing again</button> :
          !e.auto && <>{pad("← Left",-1)}{down && pad("Lift · Space",0)}{pad("Right →",1)}</>}
        <button className="btn trip-pilot" aria-pressed={e.auto} onClick={()=>world.tripCommand("pilot")}>{e.auto ? "Take over":"Autopilot"}</button>
      </div>}
    </div>
  </section>;
}
