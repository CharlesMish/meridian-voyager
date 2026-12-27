import {useState} from "react"
import {rows} from "../game/cabin"
import {BOWL} from "../game/sound-settings.js"
import {mixLabels} from "../game/cues"
import { suppers, fullCard, nextSupperNight } from "../game/interstate";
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

export function GuestCheck({road,accept,hear,mix,cue,pet,sounds,setSounds}: {
  sounds:boolean; setSounds:(open:boolean)=>void;
  pet:()=>void;road:Road;accept:()=>void;hear:()=>void;mix:()=>void;cue:(i:number,cycle:boolean)=>void
}) {
  const [section, setSection] = useState(0);
  const current = road.solo;
  const stop = () => { if (current >= 0) cue(current, false); };
  const jukebox = <a href="#jukebox" className="to-juke">
    <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M4 24V13a10 10 0 0 1 20 0v11H4ZM7 23V13a7 7 0 0 1 14 0v10M7 17h14M11 20h6"/>
      <circle cx="14" cy="12" r="2.3"/>
    </svg>{sounds ? "Sit at the jukebox" : "Jukebox"} <span aria-hidden="true">↗</span>
  </a>;
  return <section className="counter" aria-label={sounds ? "Flight sounds" : "Clementine’s order"}>
    <nav className="counter-tools" aria-label="Diner activities">
       <button type="button" onClick={pet}><Paw/>Pet Clementine</button>
       <a href="#diner">Tour diner <span aria-hidden="true">↗</span></a>
    </nav>
    {!sounds ? <div className="guest-check run-order">
      <div className="check-head"><Paw/> Interstate 8 Diner <Paw/></div>
      <div className="check-line">Guest check <b>Night {road.night+1} of {suppers.length}</b></div>
      <h1>Supper Run</h1>
      <p>Clementine’s bowl is empty. Fly through the wormhole, pick up her tin and land back here. Catch the pink ring on the way out for dessert.</p>
      <div className="check-order">
        <span>1 ×</span> <strong>{suppers[road.night].meal}</strong>
        <em>To go</em>
      </div>
      <button type="button" onClick={accept}>To the launchpad <span aria-hidden="true">→</span></button>
      <div className="check-tools">
        <button type="button" onClick={()=>setSounds(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4"/></svg>
          Flight sounds
        </button>
        {jukebox}
      </div>
    </div> : <div className="guest-check sound-order night-order">
      <div className="check-head"><Paw/> Interstate 8 Diner <Paw/></div>
      <div className="check-line"><button type="button" onClick={()=>{stop();setSounds(false)}}>← Guest check</button><b>Night {road.night+1} of {suppers.length}</b></div>
      <h1>Flight sounds</h1>
      <div className="menu-tabs" role="group" aria-label="Sound sets">
        {["Side B","Encounters","Window Seat"].map((name,i)=>
          <button key={name} type="button" aria-pressed={section===i}
            onClick={()=>{if(section!==i)stop();setSection(i)}}>{name}</button>)}
      </div>
      <div className="flight-menu">
      {rows.map((row,i)=>{
          if(section !== (i >= BOWL ? 0 : i >= 5 ? 1 : 2))return null;
          const mode=row.modes[road.sounds[i]],on=current===i;
          return <div className={"flight-line"+(on?" solo":"")} key={row.name}>
             <button type="button" className="ear" aria-label={(on?"Stop ":"Play ")+row.name} onClick={()=>cue(i,false)} title={row.desc}>
               <i aria-hidden="true">{on?<svg viewBox="0 0 16 16"><rect x="4" y="4" width="8" height="8" rx="1"/></svg>:<svg viewBox="0 0 16 16"><path d="M5 3L13 8L5 13Z"/></svg>}</i>
               {row.name}
             </button>
             <button className={"take"+(mode==="Off"?" off":"")} type="button" onClick={()=>cue(i,true)}
                title={row.modes.join(" · ")} aria-label={row.name+" setting, "+mode+". Change setting."}>
               {mode} <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7 5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
             </button>
          </div>
      })}
      {section===0 && jukebox}
      </div>
      <div role="status" className="cue-note">{current<0?"Play a sound on the left. Change it on the right.":rows[current].desc}</div>
      <button className="supper-sample" type="button" onClick={hear}>Play the return trip <span aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M4 2L14 8L4 14Z"/></svg></span></button>
      <div className="check-tools"><button type="button" onClick={mix} title="Cycle return trip mixes">{mixLabels[road.mix]} ↻</button>
      <button type="button" onClick={accept}>To the launchpad →</button></div>
    </div>}
  </section>;
}

export function NightStrip({road, choose}: {road:Road; choose:(i:number)=>void}) {
  return <div className="night-strip" role="group" aria-label="Choose a supper run">
    {suppers.map(({radius,meal},i)=>{
      const done = !!(road.stamps & (1<<i));
      const sweet=!!(road.desserts & (1<<i));
      const title = "Night " + (i+1) + " · " + meal + " · Radius " + radius + (done ? " · Served" : "") + (sweet ? " with dessert" : "");
      return <button type="button" key={radius} className={sweet ? "has-treat" : ""} title={title} aria-label={title} aria-pressed={i===road.night}
        onClick={()=>choose(i)}>{done ? <Paw/> : i+1}</button>;
    })}
  </div>;
}

export function SupperServed({road, results, diner, next, pet, card}: {
  road:Road; card:()=>void; pet:()=>void; results:()=>void; diner:()=>void; next:()=>void;
}) {
  const nextNight = nextSupperNight(road.stamps, road.night);
  const complete = nextNight < 0;
  return <section className="supper-served">
    {complete && <button className="souvenir" onClick={card}>
      ✦ {road.desserts===fullCard ? "Open dessert postcard" : "Open Clementine’s postcard"} ✦
    </button>}
    {complete ? <div className="supper-stars" aria-hidden="true">
      {suppers.slice(0,5).map(({radius}, i) => <svg key={radius} viewBox="0 0 24 24" width="22" height="22" style={{animationDelay:(i*110)+"ms"}}>
        <path fill="currentColor" d="M12 1 15.3 8.1 23 9 17.25 14.4 18.8 22 12 18.2 5.2 22 6.75 14.4 1 9 8.7 8.1Z"/>
      </svg>)}
    </div> : <div className="mile">Night {road.night+1} · {suppers[road.night].meal}{road.treat && " + dessert"}</div>}
    <h2>{complete ? "Five stars from Clementine" : "Supper for Clementine"}</h2>
    <div>
      <button className="btn" onClick={results}>Results</button>
      <button className="btn" onClick={pet}>Pet Clementine</button>
      <button className="btn btn-primary" onClick={complete ? diner : next}>
        {complete ? "Back to diner" : "Night " + (nextNight+1) + " →"}
      </button>
    </div>
  </section>;
}

function Gauge({label,speed,limit}:{label:string;speed:number;limit:number}) {
  // A narrow miss must never look like an exact match on the instrument.
  const reading=speed>limit ? Math.max(limit+.01,speed) : speed;
  return <div className={"land-gauge "+(speed>limit ? "hot" : "mint")}>
    <div>{label} <b>{reading.toFixed(2)}</b> / {limit.toFixed(2)}</div>
    <div className="land-bar"><i style={{width:Math.min(100,62*speed/limit)+"%"}}/></div>
  </div>;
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
  const fast=e.speed>e.limit, slipping=Math.abs(e.horizontal)>e.driftLimit;
  const counter=e.horizontal>0 ? "left" : "right";
  const hint=shop ? (!e.beam ? "Steer "+e.tinSide+" to line up with the tin" :
    e.lift ? "Keep holding to reel it in" : "Hold Hoist or Space to lift the tin") :
    ready ? "Steer left to start. Hold Lift or Space to brake." :
    fast ? "Falling too fast · Hold Lift or Space" :
    !e.centered ? "Steer "+e.side+" toward the pad" :
    slipping ? "Drifting · Tap "+counter+" to match the pad" :
    e.speed<0 ? "Release Lift to descend" : "On target · Keep it gentle";
  const reason=!e.centered && fast ? "Aim between the lights and brake with Lift." :
    !e.centered ? "Touch down between the lights." : slipping ?
    "Tap "+counter+" to slow your drift." : "Hold Lift or Space sooner to brake.";
  return <section className="trip-hud" aria-label="Supper delivery">
    <div className="trip-nav">
      <button className="btn" onClick={()=>world.tripCommand("back")}>{road.listen?"Launchpad":"Results"}</button>
      <div className="trip-sound"><button type="button" className="btn" onClick={ev=>{world.changeMix();ev.currentTarget.blur()}}>{mixLabels[road.mix]} ↻</button>
      <button className="btn" onClick={ev=>{world.toggleMute(); ev.currentTarget.blur();}}>{muted?"Unmute":"Mute"}</button></div>
    </div>
    <div className="trip-head">
      <div>Night {road.night+1} · {e.loaded ? meal : "Fish market"}</div>
      <h2 aria-live="polite">{title}</h2>
      {shop && <div className="beam-meter"><i style={{width:e.lock*100+"%"}}/></div>}
      {(down||missed) && !(road.listen&&e.auto&&!missed) && <div className="trip-gauges">
        <span>Altitude {e.height.toFixed(1)}{e.mobile && " · Moving pad"}</span>
        <div className="landing-pair">
          <Gauge label="Descent" speed={Math.max(0,e.speed)} limit={e.limit}/>
          <Gauge label={"Drift "+(Math.abs(e.horizontal)<.05?"·":e.horizontal>0?"→":"←")} speed={Math.abs(e.horizontal)} limit={e.driftLimit}/>
        </div>
        <span>{e.centered ? "Over pad" : "Pad "+Math.abs(e.offset).toFixed(1)+" "+e.side}{e.wind!==0 && <> · Wind {e.wind>0?"→":"←"} {Math.abs(e.wind).toFixed(1)}</>}</span>
      </div>}
    </div>
    <div className="trip-foot">
      {missed ? <p>Supper is safe. {reason}</p> :
        shop||down ? <p className={fast && down && !e.auto ? "brake" : ""}>{e.auto ? "Autopilot is flying" : hint}</p> : null}
      {(missed||shop||down) && <div className="trip-controls">
        {missed ? <button className="btn btn-primary" onClick={()=>world.tripCommand("retry")}>Try landing again</button> :
          !e.auto && <>{pad("← Left",-1)}{pad(shop?"Hoist · Space":"Lift · Space",0)}{pad("Right →",1)}</>}
        <button className="btn trip-pilot" aria-pressed={e.auto} onClick={()=>world.tripCommand("pilot")}>{e.auto ? "Take over":"Autopilot"}</button>
      </div>}
    </div>
  </section>;
}
