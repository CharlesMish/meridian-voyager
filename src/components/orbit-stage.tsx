import {mixLabels} from "../game/cues"
import { useEffect, useRef, useState } from "react";
import { FlightReplay } from "./FlightReplay";
import { loadFlight, saveFlight, type FlightTake } from "../game/flight-take";
import { Postcard } from "./Postcard";
import { suppers, desserts, fullCard, interstateId, driftId, openIds } from "../game/interstate";
import { MarketHUD, GuestCheck, NightStrip, SupperServed } from "./Supper";
import { EscapeResult, FlightStatus } from "./Interstate";
import { homeGates } from "../game/home-course";
import { routes } from "../game/errand";
import { PRESETS } from "@/vendor/meridian-orbit-kit.js";
import { OrbitWorld, type HudSnapshot } from "@/game/world";

const PRESET_SHORT = ["Heavy", "Poles", "Waltz", "Cascade", "Binary", "Tide", "Needle", "Home", "I-8", "Drift", "Supper", "Supper"];

const SCALES = [
  ["lydian", "Cosmic Lydian"],
  ["pentatonic", "Dreamy Pentatonic"],
  ["dorian", "Sci-Fi Dorian"],
] as const;

const SOUNDS = [
  ["voyage-reed", "Voyage · soft reed"],
  ["voyage", "Voyage · bell"],
  ["orbit", "Planet voices"],
  ["still", "Still"],
  ["quartet", "Quartet"],
  ["reed", "Reed"],
  ["bell", "Bell"],
  ["current", "Current"],
  ["glass", "Glass"],
] as const;

const TYPES = [
  { id: "giant", name: "Chord Giant", short: "Giant", blurb: "Warm pad that swells as the rocket nears.", swatch: "var(--color-giant)" },
  { id: "arp", name: "Ringed Arp", short: "Arp", blurb: "Rings fire a quantized arpeggio.", swatch: "var(--color-arp)" },
  { id: "chime", name: "Chime Moon", short: "Moon", blurb: "Crisp bell plucks.", swatch: "var(--color-chime)" },
  { id: "bass", name: "Bass Star", short: "Bass", blurb: "Deep pulsing sub-bass.", swatch: "var(--color-bass)" },
] as const;

const CAMERA_LABEL: Record<HudSnapshot["camera"], string> = {
  chase: "Chase",
  onboard: "Onboard",
  overview: "Overview",
  flyby: "Flyby",
};

const INITIAL: HudSnapshot = {
  road: null,
  needle: null,
  home: null,
  mode: "edit",
  presetIndex: 0,
  camera: "overview",
  boostState: "ready",
  muted: false,
  percussion: true,
  bpm: 100,
  scale: "lydian",
  sound: "voyage",
  meter: 4,
  bar: -1,
  beat: -1,
  time: 0,
  speed: 34.5,
  notes: 0,
  audio: false,
  selected: null,
  planet: null,
  endPlanet: null,
  endName: null,
  best: 0,
  newBest: false,
  takeId: 0,
  takeReady: false,
  blurb: "Meridian's own layout: four voices drifting around their homes. The starter system.",
};

function formatTime(seconds: number) {
  return `${seconds.toFixed(1)}s`;
}

function formatPeriod(period: number) {
  if (Math.abs(period) < 0.05) return "still";
  const sign = period < 0 ? "−" : "";
  return `${sign}${Math.abs(period).toFixed(1)}s`;
}

export function OrbitStage() {
  const scannerRef = useRef<HTMLCanvasElement>(null);
  const [target, setTarget] = useState(false);
  const [cues, setCues] = useState(false);
  const [line, setLine] = useState("off");
  const [sounds,setSounds] = useState(false);
  const [mixOpen, setMixOpen] = useState(false);
  const [postcard,setPostcard]=useState(false);
  const [scanner, setScanner] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<OrbitWorld | null>(null);
  const pipRef = useRef<HTMLSpanElement>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL);
  const [failed, setFailed] = useState<string | null>(null);

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [dockRight, setDockRight] = useState(false);
  const [guides, setGuides] = useState(true);
  const [kept, setKept] = useState<FlightTake | null>(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [keptId, setKeptId] = useState(-1);
  const [keepMessage, setKeepMessage] = useState("");
  const saveGeneration = useRef(0);
  const savingNow = useRef(false);

  useEffect(() => {
    let active = true;
    const generation = saveGeneration.current;
    void loadFlight().then(take => {
      if (active && saveGeneration.current === generation) setKept(take);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function keep() {
    if (savingNow.current) return;
    savingNow.current = true;
    saveGeneration.current++;
    setSaving(true);
    setKeepMessage("");
    try {
      const take = await worldRef.current?.takeForKeeping();
      if (!take) return;
      setKept(take);
      setKeptId(hud.takeId);
      try {
        await saveFlight(take);
        setKeepMessage(take.limited ? "Kept the first ten minutes." : "Flight kept in this browser.");
      } catch {
        setKeepMessage("Kept for this visit. Browser storage is unavailable.");
      }
    } catch {
      setKeepMessage("Couldn’t finish this recording.");
    } finally {
      savingNow.current = false;
      setSaving(false);
    }
  }

  function openReplay(open: boolean) {
    worldRef.current?.showReplay(open);
    setReplayOpen(open);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let world: OrbitWorld;
    try {
      world = new OrbitWorld(canvas, {
        scannerCanvas: () => scannerRef.current,
        onHud: setHud,
        onBeat: () => {
          const pip = pipRef.current;
          if (!pip) return;
          pip.classList.remove("on");
          void pip.offsetWidth;
          pip.classList.add("on");
        },
      });
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "The scene failed to start.");
      return;
    }
    worldRef.current = world;
    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  const world = () => worldRef.current;
  const editing = hud.mode === "edit";
  const flying = hud.mode === "flight";
  const ended = hud.mode === "crashed" || hud.mode === "lost" || hud.mode === "arrived";
  const activeGate = hud.home && homeGates[hud.home.next];
  const followingGate = hud.home && homeGates[hud.home.next + 1];
  const typeInfo = TYPES.find((type) => type.id === hud.planet?.type);
  const road = hud.road;
  const open = !!road?.extra;
  const supper = !!road?.supper;
  const presets = PRESETS as { id: string; name: string; blurb: string }[];
  // Both mass settings share one entry. Old Open Road recordings
  // retain the original name and boundary in the replay viewer.
  const worlds=presets.map((p,i)=>({...p,i})).filter(p=>p.id!==openIds[1]);
  const complete=road?.stamps===fullCard;
  const special=road?.desserts===fullCard;
  const cardLabel=special ? "Dessert postcard" : "Postcard";
  function selectPreset(index: number) {
    setMixOpen(false);
    world()?.loadPreset(index);
  }
  function launch() {
    setMixOpen(false);
    world()?.launch();
  }

  return (
    <main className={open ? "stage interstate open-road" : road ? "stage interstate" : "stage"}>
      {(postcard || road?.ending==="card") && <Postcard special={special}
        close={()=>{setPostcard(false);world()?.closeEnding()}}
        watch={()=>{setPostcard(false);setMixOpen(false);world()?.playEnding()}}/>}
      {replayOpen && kept && <FlightReplay take={kept} onClose={() => openReplay(false)} />}
      <canvas ref={canvasRef} tabIndex={-1} aria-label="Orbital field" />
      <div className="vignette" />
      {road?.ending && road.ending!=="card" && <section className="last-call" aria-label="Closing time">
        <div>
          <button className="btn" onClick={()=>world()?.toggleMute()}>{hud.muted?"Unmute":"Mute"}</button>
          <button className="btn" onClick={()=>world()?.skipEnding()}>Skip to postcard</button>
        </div>
        {road.ending==="caption" && <footer role="status">
          <h2>Kitten accomplished!</h2>
          <p>{special ? "Eight suppers, eight desserts." : "Eight suppers, eight happy nights."}</p>
          <em>Love, Clementine</em>
        </footer>}
      </section>}
      {failed ? (
        <div className="boot-error">
          <p>{failed}</p>
        </div>
      ) : null}
      {road?.ordering && <GuestCheck sounds={sounds} setSounds={setSounds} road={road} pet={()=>world()?.petCat()} cue={(i,c)=>world()?.hearCue(i,c)} hear={()=>world()?.previewHome()} mix={()=>world()?.changeMix()} accept={()=>world()?.showOrder(false)} />}
      {road?.listen&&road.delivered&&!road.visit&&<section className="home-receipt" aria-label="Return trip preview">
        <div><small>Interstate 8 Diner · Night {road.night+1}</small><h2>Home for supper</h2></div>
        <footer>
          <button className="btn" onClick={()=>{setSounds(true);world()?.leavePreview();world()?.showOrder(true)}}>Flight sounds</button>
          <button className="btn" onClick={()=>world()?.petCat()}>Pet Clementine</button>
          <button className="btn" onClick={()=>world()?.leavePreview()}>Launchpad</button>
          <button className="btn" onClick={()=>world()?.changeMix()} title="Choose the next mix">{mixLabels[road.mix]} ↻</button>
          <button className="btn btn-primary" onClick={()=>world()?.previewHome()}>Play again</button>
        </footer>
      </section>}
      {road?.trip && <MarketHUD road={road} world={world()!} muted={hud.muted}/>}
      {road?.visit && <section className="cat-visit" aria-label="Visiting Clementine">
        {road.visit==="pet" && <>
          <button className="btn btn-primary" onClick={()=>world()?.petCat()}>Pet again ♥</button>
          {!road.delivered && <button className="btn" onClick={()=>world()?.boardShip()}>Board ship</button>}
        </>}
        <button className="btn" onClick={()=>world()?.endVisit()}>{road.visit==="board" ? "Skip" : road.delivered ? "Back to supper" : "Back"}</button>
      </section>}
      <div className="hud" hidden={road?.listen||road?.ordering || !!road?.trip || !!road?.visit || !!road?.ending}>
        <header className="top">
          <div className="brand">
            <span className="mark" aria-hidden="true">
              <i /><i /><i /><i />
            </span>
            <div>
              <p className="eyebrow">{supper ? "Eight Nights of Supper" : road ? "Orbital flight" : hud.needle || hud.home ? "Slingshot course" : "Orbital slingshot"}</p>
              <h1>Meridian Voyager</h1>
            </div>
          </div>
          {road ? <>
            {open && editing && <div className="station-tools">
              <button className="btn" onClick={() => world()?.toggleDiner()}>
                {road.docked ? "Flight chart" : "Diner"}
              </button>
              <button className="btn" aria-pressed={road.closeup} onClick={() => world()?.inspectShip()}>
                {road.closeup ? "Zoom out" : "Ship"}
              </button>
              <button className="btn radio" disabled={hud.scale !== "highway"} title="Plucked strings near the diner in Gmaj7 / D6"
                aria-pressed={road.radio && hud.scale === "highway"} onClick={() => world()?.toggleRadio()}>
                <span aria-hidden="true">♫</span> Diner radio
              </button>
            </div>}
            {flying ? <div className="road-nav">
              <button className="btn" onClick={() => world()?.reset()}>Plot</button>
              <button className="btn" onClick={launch}>Retry</button>
            </div> : <label className="world-switch">
              <select aria-label="Choose world" value="" onChange={e => selectPreset(Number(e.target.value))}>
                <option value="" disabled>Worlds</option>
                {worlds.map(p => <option key={p.id} value={p.i}>{p.id===openIds[0] ? "Supper Run" : p.name}</option>)}
              </select>
            </label>}
            <button className="btn mix-toggle" aria-expanded={mixOpen} aria-controls="flight-mix"
              onClick={() => setMixOpen(!mixOpen)}>{mixOpen ? "Close mix" : hud.muted ? "Sound off" : "Sound"}</button>
          </> : <>
          <div className="modes" role="group" aria-label="Mode">
            <button type="button" className="btn" aria-pressed={editing} onClick={() => world()?.reset()}>
              Plot
            </button>
            <button type="button" className="btn" aria-pressed={flying} onClick={() => { if (!flying) world()?.launch(); }}>
              Fly
            </button>
          </div>
          <div className="presets" role="group" aria-label="Presets">
            {worlds.map(({i:index,...preset}) => (
              <button
                key={preset.name}
                type="button"
                className="btn"
                aria-pressed={hud.presetIndex === index}
                aria-label={preset.id===openIds[0] ? "Supper Run" : preset.name}
                title={preset.id===openIds[0] ? "Eight Nights of Supper" : preset.blurb}
                onClick={() => world()?.loadPreset(index)}
              >
                <span className="long">{preset.id===openIds[0] ? "Supper Run" : preset.name}</span>
                <span className="short">{PRESET_SHORT[index] ?? preset.name}</span>
              </button>
            ))}
          </div>
          </>}
          <div className="music" id="flight-mix" hidden={!!road && !mixOpen}>
            {supper&&<button className="btn" type="button" aria-pressed={road.field} onClick={()=>world()?.toggleField()}>Chime belt</button>}
            <button type="button" className="btn" aria-pressed={hud.muted} onClick={() => world()?.toggleMute()}>
              {hud.muted ? "Unmute" : "Mute"}
            </button>
            <button type="button" className="btn" aria-pressed={guides}
              title="Show bright musical rings, dashed collision rims, and the first reachable note after eight quiet seconds"
              onClick={() => { world()?.setGuides(!guides); setGuides(!guides); }}>
              Guides
            </button>
            <button type="button" className="btn" aria-pressed={hud.percussion}
              title="Toggle the automatic beat percussion" onClick={() => world()?.togglePercussion()}>
              Percussion
            </button>
            <label className="field tempo">
              <span>Tempo <b>{Math.round(hud.bpm)}</b></span>
              <input
                type="range"
                min={75}
                max={135}
                step={1}
                value={Math.round(hud.bpm)}
                aria-label="Tempo"
                onChange={(event) => world()?.setBpm(Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span>Key</span>
              <select aria-label="Key" value={hud.scale} onChange={(event) => world()?.setScale(event.target.value)}>
                {road && <option value="highway">Gmaj7 / D6</option>}
                {SCALES.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Voices</span>
              <select aria-label="Voices" value={hud.sound} onChange={(event) => world()?.setSound(event.target.value)}>
                {SOUNDS.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>
          </div>
        </header>

        <div className="mid">
          {road && flying && <FlightStatus road={road} time={hud.time} target={target} cues={open ? line !== "off" : cues} fast={open && (supper || line === "fast")} harmony={hud.scale === "highway"} />}
          {hud.home && activeGate && !ended && <section className="course-panel" aria-label="Route progress">
            <strong>{editing ? "The Long Way Home" : (hud.home.next + 1) + " / 4 · " + activeGate.name}</strong>
            <span>{editing ? "Fly the four arches in order. The last brings the tune home." :
              hud.home.missSide ? (hud.home.missSide < 0 ? "Left" : "Right") + " post · circle back for this arch." :
              ["Coast through the gold arch.", "Choose a wide or close pass by the Bass Star.",
               "Bend back through the green arch.", "Cross the pale arch by the launch pad."][hud.home.next]}</span>
            {flying && <small>{followingGate ? "Then · " + followingGate.name : "Final gate"}</small>}
            {flying && <button type="button" className="btn" onClick={() => world()?.launch()}>Retry route</button>}
          </section>}
          {hud.needle && !ended && <section className="course-panel" aria-label="Course progress">
            <strong>{editing ? "Thread the Needle" : hud.needle.score ? "Course clear" : hud.needle.next ? "02 · Mint gate" : "01 · Amber gate"}</strong>
            <span>{editing ? "Fly through amber, then mint. Speed at mint scores." : hud.needle.score ?
              `${hud.needle.score.toFixed(1)} exit speed${hud.needle.record ? " · Personal best" : ""}` :
              hud.needle.missed ? "Missed wide · circle back or retry" : hud.needle.next ? "Carry your speed through the opening." : "Aim between the amber pylons."}</span>
            {hud.needle.best > 0 && !hud.needle.score && <small>Best {hud.needle.best.toFixed(1)} · pale trail</small>}
            {flying && <button type="button" className="btn" onClick={() => world()?.launch()}>Retry course</button>}
          </section>}
          {flying && <aside className="scanner">
            <button type="button" className="btn" aria-expanded={scanner} onClick={() => setScanner(!scanner)}>Scanner</button>
            {scanner && <canvas ref={scannerRef} aria-label="Fixed overhead scanner showing planets, ship heading, trail and six-second coast forecast" />}
          </aside>}
          {editing && hud.planet && typeInfo ? (
            <aside className={`inspector ${dockRight ? "dock-right" : ""} ${inspectorOpen ? "" : "compact"}`} aria-label="Selected planet">
              <div className="inspector-tools">
                <button className="btn" type="button" aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(!inspectorOpen)}>
                  {inspectorOpen ? "Hide controls" : "Edit " + typeInfo.name}
                </button>
                {inspectorOpen && <button type="button" className="btn dock-action" onClick={() => setDockRight(!dockRight)}>
                  Move {dockRight ? "left" : "right"}
                </button>}
              </div>
              {inspectorOpen && <><h2>{typeInfo.name}</h2>
              <p>{typeInfo.blurb}</p>
              <div className="typegrid">
                {TYPES.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    className={type.id === hud.planet?.type ? "type is-on" : "type"}
                    style={{ ["--swatch" as string]: type.swatch }}
                    onClick={() => world()?.setPlanetType(type.id)}
                  >
                    <i />
                    {type.short}
                  </button>
                ))}
              </div>
              <label className="slider-row">
                <span>Mass <b>{hud.planet.mass.toFixed(2)}</b></span>
                <input
                  type="range"
                  min={0.1}
                  max={6.25}
                  step={0.05}
                  value={hud.planet.mass}
                  aria-label="Mass"
                  onChange={(event) => world()?.setMass(Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span>Planet motion</span>
                <select aria-label="Planet motion" value={hud.planet.kind} onChange={e => world()?.setMotion(e.target.value)}>
                  <option value="fixed">Stationary</option>
                  <option value="ellipse">Ellipse</option>
                  <option value="eight">Figure eight</option>
                  <option value="drift">Drift · back and forth</option>
                </select>
              </label>
              {hud.planet.kind !== "fixed" && <>
                <label className="slider-row">
                  <span>{hud.planet.kind === "drift" ? "Drift reach" : "Horizontal radius"} <b>{hud.planet.rx.toFixed(1)}</b></span>
                  <input type="range" min={0} max={96} step={0.5} value={hud.planet.rx}
                    aria-label={hud.planet.kind === "drift" ? "Drift reach" : "Horizontal radius"}
                    onChange={e => world()?.setPathSize("rx", Number(e.target.value))} />
                </label>
                {hud.planet.kind === "drift" ? (
                  <label className="slider-row">
                    <span>Drift heading <b>{hud.planet.bearing}°</b></span>
                    <input type="range" min={-180} max={180} step={1} value={hud.planet.bearing}
                      aria-label="Drift heading" onChange={e => world()?.setDriftBearing(Number(e.target.value))} />
                  </label>
                ) : (
                  <label className="slider-row">
                    <span>Depth radius <b>{hud.planet.rz.toFixed(1)}</b></span>
                    <input type="range" min={0} max={96} step={0.5} value={hud.planet.rz}
                      aria-label="Depth radius" onChange={e => world()?.setPathSize("rz", Number(e.target.value))} />
                  </label>
                )}
                <label className="slider-row">
                  <span>Cycle time <b>{formatPeriod(hud.planet.period)}</b></span>
                  <input type="range" min={-36} max={36} step={0.5} value={hud.planet.period}
                    aria-label="Cycle time" title="Seconds per cycle. Negative reverses direction; zero holds still."
                    onChange={e => world()?.setPeriod(Number(e.target.value))} />
                </label>
              </>}
              </>}
            </aside>
          ) : null}

          {ended && !road?.delivered ? (
            <div className="endcard" role="status">
              <h2>{road?.escaped ? (supper ? "Wormhole reached" : "Orbit broken") : road && hud.mode === "lost" ? "Wide of the exit" : hud.mode === "arrived" ? "Home again" : hud.needle?.score ? "Course clear" : hud.mode === "crashed" ? `Caught by ${hud.endName ?? "a planet"}` : "Drifted out of the field"}</h2>
              {road ? <EscapeResult road={road} time={hud.time} /> : hud.home ? <p>{hud.mode === "arrived" ? "All four gates cleared." :
                hud.home.next + " of 4 gates cleared. Next was " + homeGates[hud.home.next].name + "."}</p> : hud.needle ? <p>{hud.needle.score ? `Exit speed ${hud.needle.score.toFixed(1)} · Best ${hud.needle.best.toFixed(1)}` :
                `${hud.needle.next} of 2 gates cleared. Relaunch for another pass.`}</p> : <p>
                {hud.notes} {hud.notes === 1 ? "note" : "notes"} along the way.{" "}
                {hud.newBest ? (
                  <b className="best">A new best for this system.</b>
                ) : hud.best > 0 ? (
                  <>Best here: {hud.best}.</>
                ) : null}{" "}
                The layout is still yours.
              </p>}
              {supper && road?.escaped && <button className="btn btn-primary bring-home" type="button"
                onClick={() => {setMixOpen(false);world()?.visitMarket()}}>
                  {road.served ? "See Clementine" : road.returning ? "Resume delivery" : "Through the wormhole →"}
                </button>}
              <div className="end-actions">
                {hud.takeId !== keptId &&
                  <button type="button" className="btn" disabled={!hud.takeReady || saving} onClick={keep}>
                    {saving ? "Keeping…" : !hud.takeReady ? "Finishing recording…" : kept ? "Replace kept flight" : "Keep this flight"}
                  </button>}
                <button type="button" className={supper && road?.escaped ? "btn" : "btn btn-primary"} onClick={launch}>Relaunch</button>
                <button type="button" className="btn" onClick={() => world()?.reset()}>{open ? "Back to start" : road || hud.needle || hud.home ? "Course overview" : "Edit orbit"}</button>
              </div>
            </div>
          ) : null}
        </div>

        <footer className={flying ? "bottom in-flight" : "bottom"}>
          {flying ? (
            <div className="thrust">
              <button
                type="button"
                className="btn"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  world()?.setTouchThrust(-1);
                }}
                onPointerUp={() => world()?.setTouchThrust(0)}
                onPointerCancel={() => world()?.setTouchThrust(0)}
              >
                Left
              </button>
              <button
                type="button"
                className="btn"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  world()?.setTouchThrust(1);
                }}
                onPointerUp={() => world()?.setTouchThrust(0)}
                onPointerCancel={() => world()?.setTouchThrust(0)}
              >
                Right
              </button>
            </div>
          ) : null}
          {road?.delivered && <SupperServed card={()=>setPostcard(true)} road={road} pet={()=>world()?.petCat()} results={()=>world()?.bringSupper()}
            diner={()=>world()?.reset()} next={()=>world()?.nextSupper()} />}
          {road && editing && <section className="road-intro">
            {supper ? <>
              <div className="mile">Night {road.night+1} of {suppers.length} · {suppers[road.night].meal}</div>
              <div className="supper-title">
                <h2>Supper Run</h2>
                <button className="check-again pet-cat" onClick={()=>{setMixOpen(false);world()?.petCat()}}>Pet Clementine</button>
                <button className="check-again" onClick={()=>{setMixOpen(false);setSounds(true);world()?.showOrder(true)}}>Flight sounds</button>
              </div>
              <NightStrip road={road} choose={n=>world()?.setSupper(true,n)} />
              <p>North exit · Radius {road.radius} · {routes[road.night].name}</p>
              <p><b className="dessert">◆ Dessert</b> · {desserts[road.night].lane}</p>
            </> : <>
              <h2>Interstate 8</h2>
              <p>{road.moving ? "The right pair drifts. Find a new line to the gold arc." : "Ride the figure eight. Escape through the gold arc."}</p>
            </>}
            {road.records.time != null && <small>Best escape {road.records.time.toFixed(2)} s · Peak {road.records.peak?.toFixed(1)}</small>}
          </section>}
          {road && editing && <div className="road-options">
            {open ? <>
              <div role="group" aria-label="Planet mass">
                <span>Mass</span>
                {openIds.map((id,i) => <button key={id} className="btn" aria-pressed={road.extra === (i ? 15 : 10)}
                  onClick={() => selectPreset(presets.findIndex(p => p.id === id))}>{i ? "+15%" : "+10%"}</button>)}
              </div>
              <label title="Sound a cue the first time your speed reaches 130. All escapes count."><input type="checkbox" checked={target}
                onChange={e => { setTarget(e.target.checked); world()?.setSpeedGoal(e.target.checked); }} /> Tone at 130</label>
              {supper&&<label className="belt-tick" title="The stones stay above and below your flight. A close pass adds a brighter jingle."><input type="checkbox" checked={road.field} onChange={()=>world()?.toggleField()} /> Chime belt</label>}
            </> : <div role="group" aria-label="Planet motion">
              <button className="btn" aria-pressed={!road.moving} onClick={() => selectPreset(presets.findIndex(p => p.id === interstateId))}>Fixed</button>
              <button className="btn" aria-pressed={road.moving} onClick={() => selectPreset(presets.findIndex(p => p.id === driftId))}>Drift</button>
            </div>}
            {open ? <label>Timing cues
              <select value={line} onChange={e => setLine(e.target.value)}>
                <option value="off">Off</option>
                <option value="fast">Fast exit</option>
              </select>
            </label> : <label><input type="checkbox" checked={cues} onChange={e => setCues(e.target.checked)} /> Show timing cues</label>}
          </div>}
          {(!road || flying) && <div className="readout" aria-live="off">
            <span ref={pipRef} className="pip" aria-hidden="true" />
            <div>
              <b>{hud.bar < 0 ? "—" : `${hud.bar + 1} · ${hud.beat + 1}`}</b>
              <span>Bar beat</span>
            </div>
            <div>
              <b>{formatTime(hud.time)}</b>
              <span>Time</span>
            </div>
            <div>
              <b>{hud.speed.toFixed(1)}</b>
              <span>Speed</span>
            </div>
            <div>
              <b>{hud.notes}</b>
              <span>Notes</span>
            </div>
          </div>}
          <div className="dock" hidden={road?.delivered}>
            {supper && (flying || (editing&&road?.docked)) && <button type="button" className="btn hail" disabled={hud.waitingForReply} aria-label="Hail" aria-keyshortcuts="H" title={flying?"Flash the wing lamps and hail a shooting star":"Say hello to Clementine"} onClick={()=>world()?.hail()}>
              <svg aria-hidden="true" viewBox="0 0 24 20" width="21" height="18"><path d="M5 7h4l7-4v14l-7-4H5ZM19 7q2 3 0 6M22 5q3 5 0 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round" strokeLinecap="round"/><circle cx="4" cy="10" r="3.4" fill="currentColor"/></svg>
              Hail <kbd>H</kbd></button>}
            {editing && supper && complete && <button type="button" className="btn switch-run"
              onClick={()=>setPostcard(true)}>★ {cardLabel}</button>}
            {editing ? (
              <button type="button" className="btn btn-primary" onClick={launch}>Launch{open && <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20">
                <path d="M3 10H16 M10 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>}</button>
            ) : null}
            {!editing && (!road || flying) ? (
              <button type="button" className="btn" onClick={() => world()?.cycleCamera()} aria-label={`Camera ${CAMERA_LABEL[hud.camera]}`}>
                {CAMERA_LABEL[hud.camera]}
              </button>
            ) : null}
            {flying && (
              <button type="button" className="btn" disabled={hud.boostState !== "ready"}
                aria-keyshortcuts="Space" title="Space: short forward burn. Cross in and out of one inner ring to refill."
                onClick={() => world()?.boost()}>
                {{ ready: road?.usingReserve ? "Reserve · Space" : "Boost · Space", burning: "Burning", inside: "Exit ring to refill", spent: "Skim inner ring" }[hud.boostState]}
              </button>
            )}
            {flying && <button type="button" className="btn" disabled={saving} onClick={keep}>
              {kept ? "Finish & replace kept flight" : "Finish & keep"}
            </button>}
            {!flying && kept && <button type="button" className="btn" onClick={() => openReplay(true)}>Watch kept flight</button>}
            {!flying && keepMessage && <small className="keep-message" role="status">{keepMessage}</small>}
            {(!road || !ended) && <p className="hint">
              {road && editing ? "A / D steer · Space boosts" : editing
                ? hud.blurb || "Drag a planet, or the arrow, then launch."
                : "A/D or ←/→ to steer. Release to follow the dotted path. Space boosts. C changes camera."}
            </p>}
          </div>
        </footer>
      </div>


    </main>
  );
}
