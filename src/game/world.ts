import {HomeSound} from './home-sound';
import {Chimes} from './chime';
import {makeField} from './pebbles';
import {Signal} from "./hail"
import {lamps} from "./signal"
import { closingFrame, closingDuration, stampOrder } from "./closing";
import { goodnight } from "./diner-radio";
import { type Visit, boardDuration } from "./courier";
import { makeTreat } from "./treat";
import { Errand } from "./errand";
import { Cabin,rows } from "./cabin";
import { BowlMotion } from "./supper-events.js";
import { click, porcelain } from "./side-b";
import { RADIO, JUKEBOX, BOWL, loadSounds, saveSounds, setRadio } from "./sound-settings.js";
import { makeMarket } from "./market";
import { makeDiner } from "./diner";
import { fullCard, supperName, suppers, supperSlot, lastNight, nextSupperNight, openIds, readRecords, saveEscape, type InterstateRun } from "./interstate";
import { makeExit, makeCoastRing } from "./interstate-view";
import { homeGates, type HomeRun } from "./home-course";
import { loadBest, saveBest, type NeedleRun } from "./needle";
import { buildNeedleView } from "./needle-view";
import { KEY_POS, arpRingMaterial, atmosphereMaterial, crystalGeometry, crystalMaterial, noteRingMaterial } from "./planet-materials";
import { onboardCamera } from "./onboard";
import { bandTexture, craterTexture } from "./bands";
import { buildRocketHull } from "./rocket-hull";
import { drawScanner } from "./scanner";
import {
  AmbientLight,
  AdditiveBlending,
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  EquirectangularReflectionMapping,
  Group,
  HemisphereLight,
  InstancedMesh,
  Line,
  LineDashedMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PointLight,
  Points,
  Raycaster,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
  Timer,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  BoxGeometry,
  CircleGeometry,
  CanvasTexture,
  RepeatWrapping,
  Sprite,
  SpriteMaterial,
} from "three";
import galacticDust from "../assets/galactic-dust.webp";
import bassPhotosphere from "../assets/bass-photosphere.webp";
import { FlightCapture, type FlightTake } from "./flight-take";
import {
  BOUNDS,
  MeridianOrbit,
  OrbitSystem,
  PLANET_TYPES,
  PRESETS,
  pathPosition,
  setMass as applyMass,
  setType as applyType,
} from "@/vendor/meridian-orbit-kit.js";

const MIN_LEN = 9;
const MAX_LEN = 48;
const TRAIL_MAX = 480;
const PREVIEW_MAX = 420;
const MARKER_MAX = 96;

export type CameraMode = "chase" | "overview" | "flyby" | "onboard";

export type HudSnapshot = {
  road: null | {
    listen:boolean;field:boolean;mix:number; sounds:number[];solo:number;
    ending: "playing"|"caption"|"card"|null;
    trip: ReturnType<Errand["snapshot"]> | null; returning: boolean; served: boolean;
    visit: "pet"|"board"|null; treat: boolean; desserts: number;
    supper: boolean; delivered: boolean; ordering: boolean; night: number; stamps: number;
    radius: number; forecastAngle: number | null; mintSpeed: number | null;
    extra: number; reserve: number; pending: number; usingReserve: boolean; exitSpeed: number | null; docked: boolean; closeup: boolean; radio: boolean;
    phase: string; clean: boolean; cleanAhead: boolean; forecastSpeed: number | null;
    rejoin: boolean; steering: boolean; record: boolean;
    moving: boolean; lobe: number; crossing: number | null; peak: number;
    escaped: boolean; angle: number | null; aligned: boolean;
    records: ReturnType<typeof readRecords>;
  };
  needle: { next:number; score:number; best:number; missed:boolean; record:boolean } | null;
  home: { next:number; missSide:number } | null;
  mode: "edit" | "flight" | "crashed" | "lost" | "arrived";
  presetIndex: number;
  camera: CameraMode;
  boostState: "ready" | "burning" | "inside" | "spent";
  muted: boolean;
  percussion: boolean;
  bpm: number;
  scale: string;
  sound: string;
  meter: number;
  bar: number;
  beat: number;
  time: number;
  speed: number;
  notes: number;
  audio: boolean;
  waitingForReply?:boolean;
  selected: number | null;
  planet: null | { type: string; mass: number; rx: number; rz: number; bearing: number; period: number; kind: string };
  endPlanet: number | null;
  endName: string | null;
  blurb: string;
  best: number;
  newBest: boolean;
  takeId: number;
  takeReady: boolean;
};

type PlanetPath = {
  kind: string;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  period: number;
  phase?: number;
  bearing?: number;
};

type Planet = { type: string; mass: number; radius: number; path: PlanetPath };

type SystemLike = {
  interstate: InterstateRun | null;
  bounds: number;
  setSupper: (enabled: boolean, night?:number) => void;
  radio: boolean;
  closing?: boolean;
  speedGoal: boolean;
  usingReserve: boolean;
  isHome: boolean;
  home: HomeRun | null;
  isNeedle: boolean;
  needle: NeedleRun | null;
  load: (preset: unknown) => void;
  planets: Planet[];
  pad: { x: number; z: number; angle: number; speed: number };
  music: { bpm: number; scale: string; meter: number; sound: string };
  mode: HudSnapshot["mode"];
  t: number;
  thrust: number;
  launch: () => void;
  step: (dt: number) => { type: string; planet?: number }[];
  boost: () => boolean;
  boostState: HudSnapshot["boostState"];
  setThrust: (v: number) => void;
  reset: () => void;
  predict: (seconds?: number) => {
    points: { x: number; z: number; t: number }[];
    rings: { planet: number; ring: number; x: number; z: number }[];
    end: string | null; exitAngle: number | null; exitSpeed: number | null; cleanBreak: boolean;
  };
  planetPositions: () => { x: number; z: number }[];
  rocket: { x: number; z: number; speed: number; heading: number; turn: number };
  nearest: () => { index: number; distance: number };
};

type SoundEvent = { type: string; planet?: number; ring?: number; when?: number };

type SoundLike = {
  ctx?: AudioContext;
  recordingOutput?: AudioNode;
  out: AudioNode;
  _fm: (time:number,note:number,options:object)=>void;
  start: () => Promise<unknown>;
  update: (system: SystemLike, events: unknown[]) => void;
  setBpm: (n: number) => void;
  setScale: (s: string) => void;
  setSound: (s: string) => void;
  setMusic: (m: unknown) => void;
  setMuted: (m: boolean) => void;
  percussion: boolean;
  setPercussion: (enabled: boolean) => void;
  on: (fn: (e: SoundEvent) => void) => void;
  now: () => number;
  position: () => { bar: number; inBar: number };
  live?: { brightness?: number }[];
  ready: boolean;
  bpm: number;
  scale: string;
  sound: string;
  meter: number;
  origin?: number;
  dispose: () => void;
};

type PresetLike = { name?: string; blurb?: string };

type TypeInfo = { name: string; color: string; rings: number[] };

type PlanetViz = {
  root: Group;
  spin: Group;
  scaled: Group;
  body: Mesh;
  bodyMat: MeshStandardMaterial;
  halo: Mesh;
  haloMat: ShaderMaterial;
  ringMat: ShaderMaterial;
  crystalMat: ShaderMaterial;
  rings: Mesh[];
  ringMats: ShaderMaterial[];
  clearance: Mesh<RingGeometry, ShaderMaterial>;
  ringAnchor: Group;
  path: Line;
  shadow: Mesh;
  select: Mesh;
  light: PointLight;
  arp: Group;
  crystal: Mesh;
  shown: string;
};

type Disposable = { dispose: () => void };

const TYPES = PLANET_TYPES as Record<string, TypeInfo>;
const PRESET_LIST = PRESETS as PresetLike[];

function lenForSpeed(speed: number) {
  return MIN_LEN + ((speed - 8) / 52) * (MAX_LEN - MIN_LEN);
}

function speedForLen(len: number) {
  const t = (len - MIN_LEN) / (MAX_LEN - MIN_LEN);
  return MathUtils.clamp(8 + t * 52, 8, 60);
}

function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

const starVert = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  varying vec3 vColor;
  varying float vPhase, vSize;
  void main() {
    vColor = color;
    vPhase = aPhase; vSize = aSize;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (440.0 / max(1.0, -mv.z)), 1.2, 15.);
    gl_Position = projectionMatrix * mv;
  }
`;

const starFrag = /* glsl */ `
  uniform float uTime;
  varying vec3 vColor;
  varying float vPhase, vSize;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float tw = 0.84 + 0.16 * sin(uTime * 0.8 + vPhase);
    float a = (.93*exp(-38.*d*d) + .21*exp(-9.*d)) * tw;
    a += smoothstep(5.,10.,vSize) * .28 * exp(-42.*min(abs(p.x),abs(p.y))) * (1.-2.*d);
    gl_FragColor = vec4(vColor, a);
  }
`;

const groundVert = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const groundFrag = /* glsl */ `
  uniform float boundary;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    float field = (1.0 - smoothstep(0.0, 1.35, abs(r - 100.0)));
    float bound = (1.0 - smoothstep(0.0, 1.8, abs(r - boundary)));
    float fade = (1.0 - smoothstep(18.0, 168.0, r));
    float lineX = 1.0 - smoothstep(0.0, 0.4, abs(mod(vP.x + 10.0, 20.0) - 10.0));
    float lineY = 1.0 - smoothstep(0.0, 0.4, abs(mod(vP.y + 10.0, 20.0) - 10.0));
    float lines = clamp(lineX + lineY, 0.0, 1.0);
    float radial = (1.0 - smoothstep(0.0, 110.0, r));
    vec3 col = vec3(0.05, 0.06, 0.11);
    col += vec3(0.045, 0.06, 0.11) * radial;
    col += vec3(0.62, 0.7, 0.95) * field;
    col += vec3(0.45, 0.32, 0.42) * bound;
    float alpha = fade * 0.26 + field * 0.30 + bound * 0.18 + lines * 0.13 * (1.0 - smoothstep(8.0, 150.0, r));
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const pointVert = /* glsl */ `
  attribute float aFade;
  varying float vFade;
  varying vec3 vColor;
  void main() {
    vFade = aFade;
    vColor = color;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(mix(3.4, 1.85, aFade) * (210.0 / max(1.0, -mv.z)), 1.45, 16.);
    gl_Position = projectionMatrix * mv;
  }
`;

const pointFrag = /* glsl */ `
  varying float vFade;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = (1.0 - smoothstep(0.05, 0.5, d)) * (1.0 - vFade * 0.72);
    gl_FragColor = vec4(vColor, a);
  }
`;

// The ribbon: soft across its width, and fading where it passes under the camera (chase view).
const ribbonVert = /* glsl */ `
  attribute float alpha;
  attribute float side;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSide;
  varying float vDist;
  void main() {
    vColor = color;
    vAlpha = alpha;
    vSide = side;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDist = distance(cameraPosition, world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const ribbonFrag = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSide;
  varying float vDist;
  void main() {
    float edge = (1.0 - smoothstep(0.15, 1.0, abs(vSide)));
    float near = smoothstep(4.0, 15.0, vDist);
    gl_FragColor = vec4(vColor * (0.75 + 0.5 * edge), vAlpha * edge * near);
  }
`;

// A soft round glow for the rocket's beacon.
function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  if (!g) return null;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,240,225,0.8)");
  grad.addColorStop(1, "rgba(255,220,200,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export type WorldHooks = {
  scannerCanvas?: () => HTMLCanvasElement | null;
  onHud: (snap: HudSnapshot) => void;
  onBeat: () => void;
};

export class OrbitWorld {
  private canvas: HTMLCanvasElement;
  private hooks: WorldHooks;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private timer = new Timer();
  private raf = 0;
  private ro: ResizeObserver;
  private disposables: Disposable[] = [];

  private system: SystemLike;
  private sound: SoundLike;

  private keys = new Set<string>();
  private keyOverride: Set<string> | null = null;
  private steerOverride: number | null = null;
  private touchThrust = 0;

  private elapsed = 0;
  private notes = 0;
  private selected: number | null = null;
  private presetIndex = PRESETS.findIndex((p: {id: string}) => p.id === openIds[0]);
  private exit!: ReturnType<typeof makeExit>;
  private passages: ReturnType<typeof makeExit>[] = [];
  private forecastAngle: number | null = null;
  private ordering = true;
  private stamps = 0;
  private visit: Visit|null = null;
  private treat!:ReturnType<typeof makeTreat>;
  private desserts=0;
  private dessertKey="meridian.supper.dessert.v1";
  private orderKey = "meridian.supper.delivery.v1";
  private lastNightChosen = 0;
  private delivered = false;
  private ending: { time:number; still:boolean; stop?:()=>void } | null = null;
  private get closing() {
    return this.ending && closingFrame(this.ending.time, this.ending.still);
  }
  private trip: Errand | null = null;
  private ferry: ReturnType<typeof makeMarket> | null = null;
  private inTransit = false;
  private touchLift = false;
  private tripNote = 0;
  private returningSound=new HomeSound();
  private cabin=new Cabin()
  private bowl = new BowlMotion();
  private bowlPose(bite: number, age: number, served: boolean) {
    const { cabin, sound } = this;
    const solo = this.ordering && cabin.audition === BOWL;
    const preview = solo ? sound.now() - cabin.until + rows[BOWL].length - .45 : null;
    const enabled = !this.visit && !this.ending && !document.hidden && cabin.choices[BOWL] === 0;
    const pose = this.bowl.update(served ? this.trip : null, age, bite, enabled, preview);
    if (pose.contact && sound.ready && !(this.listen && this.returningSound.mode === 2)) {
      const bus = this.returningSound.effects;
      porcelain(bus ?? sound.out, 0, bus ? .84 : 1.5);
    }
    return pose;
  }
  private chimes=new Chimes()
  hearCue(i:number,cycle=false){
    if(!this.ordering || !rows[i])return
    const c=this.cabin
    if(cycle){
      c.choices[i]=(c.choices[i]+1)%rows[i].modes.length
      if (i === RADIO || i === JUKEBOX) {
        this.system.radio = c.choices[i] === 0;
        setRadio(c.choices, this.system.radio);
      }
      if(i===2){this.chimes.enabled=c.choices[2]===0;this.chimes.stop()}
    }
    if(this.muted)this.toggleMute()
    if((!cycle&&c.audition===i)||(cycle&&rows[i].modes[c.choices[i]]==='Off')) {
      c.stopDemo();
      if (cycle && (i === RADIO || i === JUKEBOX) && this.sound.ready) click(this.sound.out, false);
    }
    else{void this.sound.start().catch(()=>{});c.auditionCue(this.sound,i)}
    this.pushHud()
  }
  private returnOrder=false
  private field!:ReturnType<typeof makeField>
  private listen=false
  private smile=-20
  toggleField(){ this.chimes.enabled=!this.chimes.enabled;this.cabin.choices[2]=this.chimes.enabled?0:1;this.chimes.stop();this.pushHud(); }
  changeMix(){ this.returningSound.change();this.pushHud(); }
  previewHome(){
    const run=this.system.interstate;
    if(!run?.supper||this.system.mode!=="edit")return
    this.onBlur();this.signal.stop();this.returningSound.stop();
    this.cabin.stop();this.listen=true;this.delivered=this.ordering=this.closeup=false;
    this.smile=-20;this.visit=null
    this.showDiner=true;this.snapView=true;
    this.canvas.focus({preventScroll:true})
    void this.sound.start().catch(()=>{})
    const snd=this.sound as any
    if(snd.instrumentMix)snd.instrumentMix.gain.setTargetAtTime(0,snd.now(),.035)
    this.diner.update(this.elapsed,true)
    this.ferry ??= makeMarket(item=>this.track(item),this.diner.group)
    this.trip=new Errand(run.night);
    this.trip.switchTo('shop');this.trip.auto=true;
    this.tripNote=0;this.inTransit=true;
    this.pushHud()
  }
  leavePreview(){
    if(!this.listen)return
    this.cabin.stop();this.returningSound.stop()
    const snd=this.sound as any
    if(snd.instrumentMix)snd.instrumentMix.gain.setTargetAtTime(1,snd.now(),.12)
    this.onBlur();this.listen=this.inTransit=this.delivered=this.ordering=false;
    this.trip=null;this.smile=-20;this.showDiner=this.snapView=true
    this.canvas.focus({preventScroll:true});this.pushHud()
  }
  private aligned = false;
  private coast!: ReturnType<typeof makeCoastRing>;
  private forecastSpeed: number | null = null;
  private cleanAhead = false;
  private cleanRecord = false;
  private rejoin = false;
  private roadRecords: Record<number, ReturnType<typeof readRecords>> = {
    0: readRecords(false), 1: readRecords(true), 10: readRecords(10), 15: readRecords(15),
    ...Object.fromEntries(suppers.flatMap((_, night) => [10,15].map(extra => {
      const slot=supperSlot(extra,night);
      return [slot,readRecords(slot)];
    }))),
  };
  private diner!: ReturnType<typeof makeDiner>;
  private showDiner = true;
  private closeup = false;
  private apronLight!: PointLight;
  private ground!: Mesh;
  private snapView = true;
  private get docked() {
    return !!this.ending || this.delivered || this.showDiner && !!this.system.interstate?.extra && this.system.mode === "edit";
  }
  private homeView!: ReturnType<typeof buildNeedleView>;
  private needleView!: ReturnType<typeof buildNeedleView>;
  private needleBest: {speed:number;line:number[][]} | null = loadBest();
  private needleRecord = false;
  private racingLine: number[][] = [];
  private cameraMode: CameraMode = "overview";
  private muted = false;
  private endPlanet: number | null = null;
  private endName: string | null = null;
  private hudAcc = 0;
  private hudForce = true;
  private lastMode: HudSnapshot["mode"] = "edit";
  private bankAngle = 0;
  private camRoll = 0;
  private flyAngle = 0;
  private camPos = new Vector3(78, 96, 132);
  private lookPos = new Vector3(0, 0, 6);
  private desiredPos = new Vector3();
  private desiredLook = new Vector3();
  private fitCam = new PerspectiveCamera(42, 1, 0.1, 2000);
  private fitPts: Vector3[] = Array.from({ length: 40 }, () => new Vector3());
  private fitDir = new Vector3();
  private fitCenter = new Vector3();
  private fitD = 190;
  private tmpV = new Vector3();
  private viewShift = 0;
  private endAt = -1;
  private crashed = false;
  private beatPulse = 0;
  private notePulse = [0, 0, 0, 0];
  private trailTint = new Color(0xffffff);
  private trailTintAmt = 0;
  private trailBase = new Color(0.72, 0.68, 0.95);
  private beacon!: Sprite;
  private bands: Record<string, Texture | null> = {};
  private guides = true;
  private nextScannerFrame = 0;
  private lastNoteTime = 0;
  private returnGlow!: Sprite;
  private best = 0;
  private newBest = false;
  private capture: FlightCapture | null = null;
  private completedTake: FlightTake | null = null;
  private takeId = 0;
  private tailTimer = 0;
  private showingReplay = false;
  private takeColor = "#c5c8f0";

  private planets: PlanetViz[] = [];
  private ringGlow = [0, 0, 0, 0].map(() => [0, 0, 0]);
  private pendingNotes: { planet: number; ring: number; when: number; armed: boolean; life: number }[] = [];
  private pendingBeats: { when: number; armed: boolean }[] = [];

  private padGroup = new Group();
  private padYaw = new Group();
  private padShaft!: Mesh;
  private padHead!: Mesh;
  private padHandle!: Mesh;
  private padPole!: Mesh;
  private padMats: MeshBasicMaterial[] = [];

  private yaw = new Group();
  private bank = new Group();
  private courier!: ReturnType<typeof buildRocketHull>;
  private trail: { x: number; y: number; z: number; r: number; g: number; b: number }[] = [];
  private ribbon!: Mesh;
  private ribbonPos!: Float32Array;
  private ribbonCol!: Float32Array;
  private ribbonAlpha!: Float32Array;
  private ribbonSide!: Float32Array;

  private previewLine!: Line;
  private previewPoints!: Points;
  private previewPos!: Float32Array;
  private previewFade!: Float32Array;
  private previewCol!: Float32Array;
  private markers!: InstancedMesh;
  private crashRing!: Mesh;
  private crashOrb!: Mesh;
  private dummy = new Object3D();
  private starMat!: ShaderMaterial;

  private raycaster = new Raycaster();
  private ndc = new Vector2();
  private plane = new Plane(new Vector3(0, 1, 0), 0);
  private hitPoint = new Vector3();
  private drag: null | { kind: "aim" | "planet" | "empty"; index: number; moved: boolean; sx: number; sy: number; y: number; ox: number; oz: number } = null;
  private tmp = new Color();
  private white = new Color(0xffffff);

  private signal=new Signal()
  private lighting!:ReturnType<typeof lamps>
  private still=matchMedia('(prefers-reduced-motion: reduce)').matches
  hail(){
    if(this.visit || this.ending || this.inTransit || this.ordering || this.delivered || this.showingReplay || !this.system.interstate?.supper)return
    if(!this.docked && this.system.mode!=="flight")return
    void this.sound.start().catch(()=>{})
    this.cabin.night.stopStars();this.signal.play(this.sound,this.docked); this.hudForce=true
    this.canvas.focus({preventScroll:true})
  }
  constructor(canvas: HTMLCanvasElement, hooks: WorldHooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.system = new OrbitSystem(PRESETS[this.presetIndex]) as SystemLike;
    try {
      const value = localStorage.getItem(this.orderKey);
      if (value != null && /^\d+$/.test(value) && Number(value) < (1<<suppers.length)) {
        this.stamps = Number(value);
        this.desserts = Number(localStorage.getItem(this.dessertKey)) & this.stamps;
        this.ordering = false;
      }
    } catch { /* Play the whole run with an in-memory card. */ }
    this.lastNightChosen = Math.max(0, nextSupperNight(this.stamps));
    this.system.setSupper(true, this.lastNightChosen);
    if(location.hash==='#play')this.ordering=true
    this.cabin.choices = loadSounds(rows);
    this.system.radio = this.cabin.choices[RADIO] === 0;
    this.chimes.enabled = this.cabin.choices[2] === 0;
    window.addEventListener("pagehide",this.keepMenu);
    this.sound = new MeridianOrbit(this.system.music) as SoundLike;
    this.sound.on((e) => this.onSound(e));

    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x07091a, 1);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.camera = new PerspectiveCamera(42, 1, 0.1, 900);
    this.camera.position.copy(this.camPos);
    this.timer.connect(document);

    const loader = new TextureLoader();
    const photosphere = loader.load(bassPhotosphere);
    photosphere.colorSpace = SRGBColorSpace;
    photosphere.wrapS = RepeatWrapping;
    this.bands = { giant: bandTexture(911, 0.42), arp: bandTexture(377, 0.22), chime: craterTexture(4241), bass: photosphere };
    this.track(loader.load(galacticDust, texture => {
      texture.colorSpace = SRGBColorSpace;
      texture.mapping = EquirectangularReflectionMapping;
      this.scene.background = texture;
    }));
    for (const tex of Object.values(this.bands)) if (tex) this.track(tex);
    this.buildLights();
    this.buildStars();
    this.buildGround();
    this.exit = makeExit(item => this.track(item), BOUNDS);
    this.passages = suppers.map(({radius}) => makeExit(item => this.track(item),radius));
    this.scene.add(this.exit.group, ...this.passages.map(m => m.group));
    this.coast = makeCoastRing(item => this.track(item));
    this.scene.add(this.coast.ring);
    this.diner = makeDiner(item => this.track(item), this.bowlPose.bind(this));
    this.scene.add(this.diner.group);
    this.treat = makeTreat(item=>this.track(item));
    this.scene.add(this.treat.group);
    this.apronLight = new PointLight(0xffddc0, 0, 9);
    this.scene.add(this.apronLight);
    this.needleView = buildNeedleView(item => this.track(item));
    this.homeView = buildNeedleView(item => this.track(item), homeGates);
    this.scene.add(this.needleView.group, this.homeView.group);
    this.needleView.setGhost(this.needleBest?.line ?? []);
    this.field=makeField(this.scene,item=>this.track(item));
    this.buildPlanets();
    this.buildPad();
    this.buildRocket();
    this.lighting=lamps(this.scene,this.bank,asset=>this.track(asset))
    this.buildPreview();
    this.buildRibbon();

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onHide);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);

    window.__orbitReady = true;
    if (import.meta.env.DEV) {
      window.__controlsTest = {
        getYaw: () => -MathUtils.degToRad(this.system.rocket.heading),
        getSpeed: () => this.system.rocket.speed,
        setSteer: (v: number) => {
          this.steerOverride = v;
        },
        setKeys: (codes: string[]) => {
          this.keyOverride = new Set(codes);
        },
      };
      window.__orbitDebug = {
        mode: () => this.system.mode,
        select: (index: number | null) => this.select(index),
        load: (index: number) => this.loadPreset(index),
        notes: () => this.notes,
        camera: () => this.cameraMode,
        heading: () => this.system.rocket.heading,
      };
    }

    this.raf = requestAnimationFrame(this.tick);
    this.pushHud();
  }

  private keepMenu = () => saveSounds(this.cabin.choices);
  private saveCard() {
    try { localStorage.setItem(this.orderKey,String(this.stamps)); localStorage.setItem(this.dessertKey,String(this.desserts)); } catch { /* Session only. */ }
  }

  showOrder(open: boolean) {
    this.signal.stop()
    if (!this.system.interstate?.supper || this.system.mode !== "edit") return;
    this.cabin.stopDemo();this.ordering = open;
    this.showDiner = this.hudForce = true;
    this.closeup = false;
    this.snapView = open || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.hudCache.t = -1;
    if (!open) {
      this.saveCard();
      this.canvas.focus({ preventScroll:true });
    }
  }

  petCat() {
    this.signal.stop()
    if (!this.system.interstate?.supper || (this.system.mode!=="edit" && !this.delivered) || this.inTransit) return;
    if (this.visit) {
      if (this.visit.boarding===null && this.visit.rub>1.2){this.visit.rub=.67;this.cabin.pet(this.sound)}
      return;
    }
    this.returnOrder=this.ordering
    this.cabin.stopDemo()
    this.visit={time:0,rub:0,boarding:null};
    this.showDiner=this.snapView=this.hudForce=true;
    this.closeup=this.ordering=false;
    this.onBlur();
    this.canvas.focus({preventScroll:true});
    void this.sound.start().catch(()=>{});
    this.cabin.pet(this.sound);this.pushHud();
  }

  boardShip() {
    if (this.visit?.boarding!==null || this.delivered) return;
    this.cabin.night.endPet();this.returnOrder=false
    this.visit.boarding=0;
    this.pushHud();
  }

  endVisit() {
    this.cabin.night.endPet()
    this.visit=null;
    if(this.returnOrder){this.ordering=true;this.returnOrder=false}
    this.snapView=this.hudForce=true;
    this.hudCache.t=-1;
    this.canvas.focus({preventScroll:true});
    this.pushHud();
  }

  private visitDiner(dt:number) {
    const v=this.visit!;
    v.time+=dt;
    if (v.boarding!==null) {
      v.boarding+=dt;
      if(v.boarding>=boardDuration)this.endVisit();
      return;
    }
    v.rub+=dt;
    // Answer the touch with the two upper notes from Interstate 8.
    const sound=this.sound;
    if (v.rub>=1.08 && v.rub-dt<1.08 && sound.ready && !this.capture) {
      [59,66].forEach((pitch,i)=>sound._fm(sound.now()+.01+i*.12,pitch,{
        index:.27,indexEnd:.04,attack:.04,decay:.83,drive:.05,cutoff:1700,
        level:.075,pan:.14,dest:sound.out
      }));
    }
  }

  nextSupper() {
    const run = this.system.interstate;
    if (!this.delivered || !run?.supper) return;
    const night = nextSupperNight(this.stamps, run.night);
    this.reset();
    if (night >= 0) this.setSupper(true, night);
  }

  setSupper(enabled: boolean, night = this.lastNightChosen) {
    this.system.setSupper(enabled, night);
    if (this.system.interstate?.supper) this.lastNightChosen = this.system.interstate.night;
    this.delivered = false;
    this.snapView = this.hudForce = true;
  }

  visitMarket() {
    this.signal.stop()
    const run = this.system.interstate;
    if (!run?.supper || !run.escaped || this.inTransit) return;
    if (this.trip?.phase === "done") return this.bringSupper();
    this.ferry ??= makeMarket(item => this.track(item), this.diner.group);
    this.trip ??= new Errand(run.night);
    this.inTransit = true;
    this.tripNote = 0;
    this.onBlur();
    this.canvas.focus({preventScroll:true});
    void this.sound.start().catch(()=>{});
    this.pushHud();
  }

  holdTrip(lift:boolean) { this.touchLift = lift; }

  tripCommand(action: "pilot" | "back" | "retry") {
    if (!this.inTransit || !this.trip) return;
    const trip = this.trip;
    this.onBlur();
    if(action==="back"&&this.listen)return this.leavePreview()
    if (action === "back"){this.inTransit = false;this.returningSound.stop()}
    if (action === "pilot") trip.auto = !trip.auto;
    if (action === "retry" || (trip.auto && action === "pilot")) trip.retry();
    this.canvas.focus({preventScroll:true});
    this.pushHud();
  }

  private flyErrand(dt:number) {
    const e = this.trip!;
    const held = (a:string,b:string) => Number(this.keys.has(a) || this.keys.has(b));
    const steer = this.touchThrust + held("KeyD","ArrowRight") - held("KeyA","ArrowLeft");
    const prev = e.phase,oldLock=e.lock,oldVX=e.vx,oldVY=e.vy;
    e.step(dt,MathUtils.clamp(steer,-1,1),this.touchLift || this.keys.has("Space"));
    if (prev !== e.phase) {
      this.hudForce=true;
      if (e.phase==="inbound" || e.phase==="miss") this.onBlur();
    }
    // Keep the escape recording intact including its coda. The pickup and
    // landing use the same muted master after the outbound take has closed.
    const foley=this.returningSound;
    if(this.sound.ready&&!this.capture&&dt>0)foley.update(this.sound,e,prev,dt,oldLock,oldVX,oldVY,this.cabin)
    if (this.sound.ready && !this.capture && dt>0 && (prev!==e.phase || e.time>=this.tripNote)) {
      const sound=this.sound;
      const chord = e.phase==="loaded" ? [54,59,62,66] : e.phase==="parked" ? [43,50,59,66,71] :
        e.phase==="miss" ? [54,50] : [];
      this.tripNote=e.time+60/this.sound.bpm;
      if(!chord.length && ["shop","approach","landing"].includes(e.phase)) {
        const sequence = e.loaded ? [43,50,59,54,62,59,54,50] : [38,50,54,59,66,62,59,54];
        chord.push(sequence[Math.floor(e.time*this.sound.bpm/60)%8]);
      }
      chord.forEach((pitch,i)=>sound._fm(sound.now()+.01+i*.089,pitch,{
        index:.36,indexEnd:.08,attack:.035,decay:1.62,drive:.09,cutoff:1800,
        level:chord.length===1 ? .076 : .114,pan:e.x*.045,dest:foley.music
      }));
    }
    if (e.phase==="done") {
      this.inTransit=false;
      this.onBlur();
      this.smile=this.elapsed;
      if(this.listen){this.delivered=true;this.snapView=true;this.showDiner=true;this.pushHud();return}
      this.bringSupper();
      return;
    }
    this.ferry!(this.renderer,e,foley,this.listen);
    this.hudAcc+=dt;
    if(this.hudForce || this.hudAcc>=.05) this.pushHud();
  }

  bringSupper() {
    if (!this.system.interstate?.supper || !this.system.interstate.escaped || this.trip?.phase !== "done") return;
    this.delivered = !this.delivered;
    if (this.delivered) {
      const order = stampOrder(this.stamps, this.desserts, this.system.interstate.night, this.system.interstate.treat);
      this.stamps = order.stamps;
      this.desserts = order.desserts;
      this.saveCard();
      if (order.ending) this.playEnding();
    }
    this.showDiner = this.snapView = this.hudForce = true;
    this.hudCache.t = -1;
  }

  playEnding() {
    if (this.stamps !== fullCard || !this.system.interstate?.supper ||
        (!this.delivered && this.system.mode !== "edit") || this.inTransit || this.visit) return;
    this.ending?.stop?.();
    const scene = { time:0, still:window.matchMedia("(prefers-reduced-motion: reduce)").matches };
    this.ending = scene;
    this.system.closing = true;
    this.snapView = true;
    this.onBlur();
    this.canvas.focus({preventScroll:true});
    this.pushHud();
    void this.sound.start().then(() => {
      if (this.ending === scene && scene.time < .5 && !this.capture)
        this.ending.stop = goodnight(this.sound, this.desserts === fullCard, scene.still);
    }).catch(()=>{});
  }

  skipEnding() {
    if (!this.ending) return;
    this.ending.stop?.();
    this.ending.time = closingDuration;
    this.pushHud();
  }

  closeEnding() {
    if (!this.ending) return;
    this.ending.stop?.();
    this.ending = null;
    this.system.closing = false;
    this.snapView = true;
    this.hudCache.t = -1;
    this.onBlur();
    this.pushHud();
  }

  inspectShip() {
    this.signal.stop()
    this.delivered = false;
    this.closeup = !this.closeup;
    this.showDiner = this.hudForce = true;
    this.hudCache.t = -1;
  }

  toggleDiner() {
    this.signal.stop()
    this.delivered = false;
    this.closeup = false;
    this.showDiner = !this.showDiner;
    this.snapView = this.hudForce = true;
    this.hudCache.t = -1;
  }

  setSpeedGoal(enabled: boolean) {
    this.system.speedGoal = enabled;
  }

  toggleRadio() {
    this.system.radio = !this.system.radio;
    setRadio(this.cabin.choices, this.system.radio);
    if (this.system.radio) void this.sound.start().catch(() => {});
    this.hudForce = true;
  }

  launch() {
    this.delivered = this.ordering = false;
    this.closeup = false;
    if (this.system.interstate?.extra) this.snapView = true;
    if (this.system.mode === "flight" && (this.system.isNeedle || this.system.isHome || this.system.interstate)) {
      this.system.reset();
      this.sound.update(this.system, []);
    }
    this.clearCapture();
    this.pendingBeats.length = 0;
    void this.sound.start().catch(() => {});
    this.trail.length = 0;
    this.notes = 0;
    this.endPlanet = null;
    this.endName = null;
    this.aligned = false;
    this.cleanRecord = false;
    this.cabin.night.launch();
    this.system.launch();
    this.needleRecord = false;
    if (this.system.isNeedle) {
      this.racingLine = this.needleBest?.line ?? [];
      this.needleView.setGhost(this.racingLine);
    }
    this.lastNoteTime = 0;
    this.pendingNotes.length = 0;
    this.canvas.focus({ preventScroll: true });
    this.takeColor = "#c5c8f0";
    this.capture = new FlightCapture(
      this.system.interstate?.supper ? supperName(this.system.interstate.extra, this.system.interstate.night) : PRESET_LIST[this.presetIndex]?.name ?? "Custom system",
      this.system.planets.map(planet => planet.type),
      this.system.planets.map(planet => planet.radius),
      this.sound.ctx, this.sound.recordingOutput,
    );
    this.sampleCapture();
    this.best = this.readBest();
    this.newBest = false;
    this.cameraMode = "chase";
    this.hudForce = true;
  }

  private sampleCapture() {
    if (!this.capture) return;
    const run = this.system.interstate;
    const hail=this.signal.frame(this.sound)??this.cabin.night.frame(this.sound.now())
    this.capture.frame({
      ...(hail && !hail.home ? {hail}:{}),
      ...(this.chimes.enabled&&run?.supper? {beltTime:this.system.t}:{}),
      ...(run?.extra ? { coast: run.phase } : {}),
      bank: this.bankAngle, steer: this.system.thrust, burning: this.system.boostState === "burning",
      x: this.system.rocket.x, z: this.system.rocket.z, heading: this.system.rocket.heading,
      planets: this.system.planetPositions().map(p => [p.x, p.z]),
      color: this.takeColor, notes: this.notes,
    });
  }

  private clearCapture() {
    this.signal.stop()
    this.cabin.stop();this.returningSound.stop();this.chimes.stop();this.smile=-20;
    this.ending?.stop?.();
    this.ending = null;
    this.system.closing = false;
    this.visit=null;
    this.trip = null;
    this.inTransit = this.touchLift = false;
    window.clearTimeout(this.tailTimer);
    this.takeId++;
    this.capture?.cancel();
    this.capture = null;
    this.completedTake = null;
  }

  private async finishCapture() {
    this.sampleCapture();
    const capture = this.capture;
    const id = this.takeId;
    this.capture = null;
    if (!capture) return;
    const take = await capture.finish();
    if (this.takeId !== id) return;
    const run = this.system.interstate;
    if (run?.extra && run.escaped && !take.limited) {
      take.departure = { clean: run.cleanBreak, speed: run.exitSpeed!, peak: run.peak };
    }
    this.completedTake = take;
    this.hudForce = true;
  }

  async takeForKeeping(): Promise<FlightTake | null> {
    if (this.system.mode === "flight" && this.capture) {
      // An open-ended orbit can be kept at the player's own finishing point.
      const capture = this.capture;
      this.sampleCapture();
      this.capture = null;
      this.reset();
      return capture.finish();
    }
    return this.completedTake;
  }

  showReplay(open: boolean) {
    this.showingReplay = open;
    this.onBlur();
    this.sound.setMuted(open || this.muted);
  }

  reset() {
    this.delivered = false;
    if (this.system.interstate?.extra) this.snapView = true;
    this.clearCapture();
    this.system.reset();
    this.system.setThrust(0);
    if (this.system.isNeedle) this.needleView.setGhost(this.needleBest?.line ?? []);
    this.trail.length = 0;
    this.cameraMode = "overview";
    this.endPlanet = null;
    this.endName = null;
    this.hudForce = true;
  }

  loadPreset(index: number) {
    const preset = PRESETS[index];
    if (!preset) return;
    this.clearCapture();
    const fromOpen = !!this.system.interstate?.extra;
    this.system.load(preset);
    if (this.system.interstate?.extra) this.system.setSupper(true, this.lastNightChosen);
    this.ordering = false;
    this.delivered = false;
    if (fromOpen || this.system.interstate?.extra) this.snapView = true;
    if (!fromOpen) this.showDiner = true;
    this.closeup = false;
    this.aligned = false;
    if (this.system.isNeedle) this.needleView.setGhost(this.needleBest?.line ?? []);
    this.sound.setMusic(this.system.music);
    this.presetIndex = index;
    this.selected = null;
    this.trail.length = 0;
    this.notes = 0;
    this.endPlanet = null;
    this.endName = null;
    this.cameraMode = "overview";
    this.hudForce = true;
  }

  setBpm(value: number) {
    this.sound.setBpm(value);
    this.system.music.bpm = this.sound.bpm;
    this.hudForce = true;
  }

  setScale(id: string) {
    this.sound.setScale(id);
    this.system.music.scale = this.sound.scale;
    this.hudForce = true;
  }

  setSound(id: string) {
    this.sound.setSound(id);
    this.system.music.sound = this.sound.sound;
    this.hudForce = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sound.setMuted(this.muted);
    this.hudForce = true;
  }

  togglePercussion() {
    this.sound.setPercussion(!this.sound.percussion);
    this.hudForce = true;
  }

  cycleCamera() {
    if (this.system.mode === "edit") return;
    const order: CameraMode[] = ["chase", "onboard", "overview", "flyby"];
    const i = order.indexOf(this.cameraMode);
    this.cameraMode = order[(i + 1) % order.length];
    this.hudForce = true;
  }

  boost() {
    if (this.system.boost()) {
      this.hudForce = true;
      if(this.system.interstate?.supper)this.cabin.burn(this.sound)
    }
  }

  setTouchThrust(v: number) {
    this.touchThrust = MathUtils.clamp(v, -1, 1);
  }

  select(index: number | null) {
    this.selected = index;
    this.hudForce = true;
  }

  setMass(mass: number) {
    const planet = this.currentPlanet();
    if (!planet) return;
    applyMass(planet, mass);
    this.presetIndex = -1;
    this.hudForce = true;
  }

  setPlanetType(type: string) {
    const planet = this.currentPlanet();
    if (!planet) return;
    applyType(planet, type);
    this.presetIndex = -1;
    this.hudForce = true;
  }

  private editPath(change: (path: PlanetPath) => void, anchor = false) {
    const planet = this.currentPlanet();
    if (!planet || this.system.mode !== "edit") return;
    const path = planet.path;
    const padPosition = anchor ? pathPosition(path, 0) : null;
    change(path);
    if (padPosition) {
      const next = pathPosition(path, 0);
      path.cx += padPosition.x - next.x;
      path.cz += padPosition.z - next.z;
    }
    this.presetIndex = -1;
    this.hudForce = true;
  }

  setMotion(kind: string) {
    this.editPath(path => {
      path.kind = kind;
      if (kind !== "fixed") {
        if (!path.period) path.period = 14;
        if (!path.rx && !path.rz) path.rx = path.rz = 12;
      }
    }, true);
  }

  setPathSize(axis: "rx" | "rz", value: number) {
    this.editPath(path => { path[axis] = value; });
  }

  setDriftBearing(value: number) {
    this.editPath(path => { path.bearing = value; });
  }

  setGuides(enabled: boolean) {
    this.guides = enabled;
  }

  setPeriod(period: number) {
    this.editPath(path => { path.period = period; }, true);
  }

  dispose() {
    window.removeEventListener("pagehide",this.keepMenu)
    this.signal.stop()
    this.clearCapture();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onHide);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
    this.sound.dispose();
    for (const item of this.disposables) item.dispose();
    this.renderer.dispose();
    if (window.__controlsTest) delete window.__controlsTest;
    delete window.__orbitReady;
    delete window.__orbitDebug;
  }

  private currentPlanet() {
    if (this.selected == null) return null;
    return this.system.planets[this.selected] ?? null;
  }

  private track<T extends Disposable>(item: T) {
    this.disposables.push(item);
    return item;
  }

  private buildLights() {
    this.scene.add(new AmbientLight(0x8d97b8, 0.28));
    this.scene.add(new HemisphereLight(0xc9d4ff, 0x1a1024, 0.62));
    const key = new DirectionalLight(0xfff1e4, 1.35);
    key.position.copy(KEY_POS);
    this.scene.add(key);
    const fill = new DirectionalLight(0x8aa0ff, 0.34);
    fill.position.set(80, 24, -60);
    this.scene.add(fill);
  }

  private buildStars() {
    const n = 1700;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const phases = new Float32Array(n);
    const sizes = new Float32Array(n);
    const color = new Color();
    const normal = new Vector3(0.16, 0.70, -0.695).normalize();
    const arcX = new Vector3(0, 1, 0).cross(normal).normalize();
    const arcY = normal.clone().cross(arcX);
    const direction = new Vector3();
    let seed = 10931;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n; i++) {
      const theta = random() * Math.PI * 2;
      if (i < 420) {
        direction.copy(arcX).multiplyScalar(Math.cos(theta)).addScaledVector(arcY, Math.sin(theta));
        direction.addScaledVector(normal, (random() + random() - 1) * 0.23).normalize();
      } else {
        const y = random() * 2 - 1;
        const span = Math.sqrt(1 - y * y);
        direction.set(span * Math.cos(theta), y, span * Math.sin(theta));
      }
      direction.multiplyScalar(330 + random() * 165).toArray(positions, i * 3);
      const tint = random();
      color.set(tint < 0.16 ? 0xffd2b8 : tint < 0.42 ? 0xb7d6ff : 0xe6eaff).toArray(colors, i * 3);
      phases[i] = random() * Math.PI * 2;
      sizes[i] = i%37 === 0 ? 9.8 : 1.25 + Math.pow(random(), 2.5) * 3.4;
    }
    const geo = this.track(new BufferGeometry());
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("color", new BufferAttribute(colors, 3));
    geo.setAttribute("aPhase", new BufferAttribute(phases, 1));
    geo.setAttribute("aSize", new BufferAttribute(sizes, 1));
    this.starMat = this.track(
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: starVert,
        fragmentShader: starFrag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexColors: true,
        toneMapped: false,
      }),
    );
    const points = new Points(geo, this.starMat);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  private buildGround() {
    const geo = this.track(new CircleGeometry(suppers[lastNight].radius+10, 120));
    const mat = this.track(
      new ShaderMaterial({
        uniforms: {boundary: {value:BOUNDS}},
        vertexShader: groundVert,
        fragmentShader: groundFrag,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const mesh = new Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    this.ground = mesh;
    mesh.position.y = -0.12;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private buildPlanets() {
    for (let i = 0; i < 4; i++) this.planets.push(this.buildPlanet(i));
  }

  private buildPlanet(index: number): PlanetViz {
    const root = new Group();
    const scaled = new Group();
    const spin = new Group();
    spin.userData = { kind: "planet", index };
    scaled.add(spin);
    root.add(scaled);
    this.scene.add(root);

    const bodyMat = this.track(
      new MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.08, emissive: 0xffffff, emissiveIntensity: 0.18 }),
    );
    const body = new Mesh(this.track(new SphereGeometry(1, 48, 32)), bodyMat);
    spin.add(body);

    const arp = new Group();
    arp.rotation.x = 0.62;
    const ringMat = this.track(arpRingMaterial());
    const arpMesh = new Mesh(this.track(new RingGeometry(1.34, 2.08, 160, 4)), ringMat);
    arp.add(arpMesh);
    spin.add(arp);

    const crystalGeo = this.track(crystalGeometry());
    const crystalMat = this.track(crystalMaterial());
    const crystal = new Mesh(crystalGeo, crystalMat);
    spin.add(crystal);

    const haloMat = this.track(atmosphereMaterial());
    const halo = new Mesh(this.track(new SphereGeometry(1, 48, 32)), haloMat);
    halo.scale.setScalar(1.45);
    scaled.add(halo);

    const ringAnchor = new Group();
    ringAnchor.userData = { kind: "planet", index };
    this.scene.add(ringAnchor);
    const rings: Mesh[] = [];
    const ringMats: ShaderMaterial[] = [];
    const ringGeo = this.track(new RingGeometry(0.937, 1.063, 128));
    const guideMaterial = (color: number, dashed: boolean) => this.track(noteRingMaterial(color, dashed));
    // On the flight plane, distance < radius is a crash even though the body floats above it.
    const clearance = new Mesh(ringGeo, guideMaterial(0xffc8a4, true));
    clearance.rotation.x = -Math.PI / 2;
    clearance.renderOrder = 2;
    clearance.raycast = () => {};
    ringAnchor.add(clearance);
    for (let k = 0; k < 3; k++) {
      const mat = guideMaterial(0xffffff, false);
      const mesh = new Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 1;
      ringAnchor.add(mesh);
      rings.push(mesh);
      ringMats.push(mat);
    }

    const pathGeo = this.track(new BufferGeometry());
    const pathPos = new Float32Array(192 * 3);
    pathGeo.setAttribute("position", new BufferAttribute(pathPos, 3));
    const pathMat = this.track(new LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, dashSize: 0.65, gapSize: 0.5, toneMapped: false }));
    const path = new Line(pathGeo, pathMat);
    path.frustumCulled = false;
    path.computeLineDistances();
    this.scene.add(path);

    const shadow = new Mesh(
      this.track(new CircleGeometry(1, 32)),
      this.track(new MeshBasicMaterial({ color: 0x05060e, transparent: true, opacity: 0.28, depthWrite: false })),
    );
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(shadow);

    const select = new Mesh(
      this.track(new RingGeometry(0.92, 1.02, 64)),
      this.track(new MeshBasicMaterial({ color: 0xe7e4dc, transparent: true, opacity: 0.7, side: DoubleSide, depthWrite: false, toneMapped: false })),
    );
    select.rotation.x = -Math.PI / 2;
    select.visible = false;
    this.scene.add(select);

    const light = new PointLight(0xffffff, 0.4, 40, 2);
    root.add(light);

    return {
      root, spin, scaled, body, bodyMat, halo, haloMat, ringMat, crystalMat, rings, ringMats, clearance, ringAnchor, path, shadow, select, light, arp, crystal, shown: "",
    };
  }

  private buildPad() {
    this.scene.add(this.padGroup);
    const deck = new Mesh(
      this.track(new CylinderGeometry(2.15, 2.35, 0.16, 36)),
      this.track(new MeshStandardMaterial({ color: 0x1c2233, metalness: 0.45, roughness: 0.4 })),
    );
    deck.position.y = 0.08;
    this.padGroup.add(deck);
    const rimMat = this.track(new MeshBasicMaterial({ color: 0xe7e4dc, transparent: true, opacity: 0.75, toneMapped: false }));
    const rim = new Mesh(this.track(new TorusGeometry(2.2, 0.045, 8, 48)), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.18;
    this.padGroup.add(rim);
    this.padMats.push(rimMat);

    this.padGroup.add(this.padYaw);
    const shaftMat = this.track(new MeshBasicMaterial({ color: 0xf3efe6, transparent: true, opacity: 0.9, toneMapped: false }));
    this.padShaft = new Mesh(this.track(new BoxGeometry(0.22, 0.05, 1)), shaftMat);
    this.padShaft.position.y = 0.22;
    this.padYaw.add(this.padShaft);
    this.padMats.push(shaftMat);

    const headMat = this.track(new MeshBasicMaterial({ color: 0xf3efe6, transparent: true, opacity: 0.95, toneMapped: false }));
    this.padHead = new Mesh(this.track(new ConeGeometry(0.42, 1.15, 16)), headMat);
    this.padHead.rotation.x = Math.PI / 2;
    this.padHead.position.y = 0.22;
    this.padYaw.add(this.padHead);
    this.padMats.push(headMat);

    const handleMat = this.track(
      new MeshStandardMaterial({ color: 0xfff6ea, emissive: 0xffe2b8, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.1 }),
    );
    this.padHandle = new Mesh(this.track(new SphereGeometry(0.62, 20, 16)), handleMat);
    this.padHandle.position.y = 2.15;
    this.padHandle.userData = { kind: "aim" };
    this.padYaw.add(this.padHandle);

    const poleMat = this.track(new MeshBasicMaterial({ color: 0xe7e4dc, transparent: true, opacity: 0.45, toneMapped: false }));
    this.padPole = new Mesh(this.track(new CylinderGeometry(0.035, 0.035, 2.05, 8)), poleMat);
    this.padPole.position.y = 1.05;
    this.padYaw.add(this.padPole);
    this.padMats.push(poleMat);
  }

  private buildRocket() {
    this.scene.add(this.yaw);
    this.yaw.add(this.bank);
    this.yaw.scale.setScalar(1.28);

    this.courier = buildRocketHull(this.bank, item => this.track(item));

    const glow = glowTexture();
    if (glow) this.track(glow);
    const beaconMat = this.track(new SpriteMaterial({ map: glow, color: 0xfff0e2, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, sizeAttenuation: false, toneMapped: false }));
    this.beacon = new Sprite(beaconMat);
    this.beacon.scale.setScalar(0.05);
    this.beacon.renderOrder = 5;
    this.yaw.add(this.beacon);

  }

  private buildPreview() {
    const lineGeo = this.track(new BufferGeometry());
    const linePos = new Float32Array(PREVIEW_MAX * 3);
    lineGeo.setAttribute("position", new BufferAttribute(linePos, 3));
    const lineMat = this.track(new LineDashedMaterial({ color: 0xf4efe4, transparent: true, opacity: 0.55, dashSize: 0.85, gapSize: 0.55, toneMapped: false }));
    this.previewLine = new Line(lineGeo, lineMat);
    this.previewLine.frustumCulled = false;
    this.scene.add(this.previewLine);

    this.previewPos = new Float32Array(PREVIEW_MAX * 3);
    this.previewFade = new Float32Array(PREVIEW_MAX);
    this.previewCol = new Float32Array(PREVIEW_MAX * 3);
    const geo = this.track(new BufferGeometry());
    geo.setAttribute("position", new BufferAttribute(this.previewPos, 3));
    geo.setAttribute("aFade", new BufferAttribute(this.previewFade, 1));
    geo.setAttribute("color", new BufferAttribute(this.previewCol, 3));
    const mat = this.track(
      new ShaderMaterial({
        vertexShader: pointVert,
        fragmentShader: pointFrag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexColors: true,
        toneMapped: false,
      }),
    );
    this.previewPoints = new Points(geo, mat);
    this.previewPoints.frustumCulled = false;
    this.scene.add(this.previewPoints);

    const markerMat = this.track(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.markers = new InstancedMesh(this.track(new SphereGeometry(0.46, 12, 10)), markerMat, MARKER_MAX);
    this.markers.instanceMatrix.setUsage(DynamicDrawUsage);
    this.markers.count = 0;
    this.markers.frustumCulled = false;
    const blank = new Color(0xffffff);
    for (let i = 0; i < MARKER_MAX; i++) this.markers.setColorAt(i, blank);
    this.scene.add(this.markers);

    const returnMat = this.track(new SpriteMaterial({
      map: this.beacon.material.map, transparent: true, depthWrite: false,
      blending: AdditiveBlending, sizeAttenuation: false, toneMapped: false,
    }));
    this.returnGlow = new Sprite(returnMat);
    this.returnGlow.visible = false;
    this.scene.add(this.returnGlow);

    this.crashRing = new Mesh(
      this.track(new TorusGeometry(1.5, 0.07, 12, 40)),
      this.track(new MeshBasicMaterial({ color: 0xffb4a2, transparent: true, opacity: 0.9, toneMapped: false })),
    );
    this.crashRing.rotation.x = Math.PI / 2;
    this.crashRing.visible = false;
    this.scene.add(this.crashRing);
    this.crashOrb = new Mesh(
      this.track(new SphereGeometry(0.55, 16, 12)),
      this.track(new MeshBasicMaterial({ color: 0xffb4a2, transparent: true, opacity: 0.55, toneMapped: false })),
    );
    this.crashOrb.visible = false;
    this.scene.add(this.crashOrb);
  }

  private buildRibbon() {
    this.ribbonPos = new Float32Array(TRAIL_MAX * 2 * 3);
    this.ribbonCol = new Float32Array(TRAIL_MAX * 2 * 3);
    this.ribbonAlpha = new Float32Array(TRAIL_MAX * 2);
    this.ribbonSide = new Float32Array(TRAIL_MAX * 2);
    for (let i = 0; i < TRAIL_MAX; i++) {
      this.ribbonSide[i * 2] = -1;
      this.ribbonSide[i * 2 + 1] = 1;
    }
    const idx = new Uint32Array((TRAIL_MAX - 1) * 6);
    for (let i = 0; i < TRAIL_MAX - 1; i++) {
      const a = i * 2;
      const o = i * 6;
      idx[o] = a;
      idx[o + 1] = a + 1;
      idx[o + 2] = a + 2;
      idx[o + 3] = a + 1;
      idx[o + 4] = a + 3;
      idx[o + 5] = a + 2;
    }
    const geo = this.track(new BufferGeometry());
    geo.setAttribute("position", new BufferAttribute(this.ribbonPos, 3));
    geo.setAttribute("color", new BufferAttribute(this.ribbonCol, 3));
    geo.setAttribute("alpha", new BufferAttribute(this.ribbonAlpha, 1));
    geo.setAttribute("side", new BufferAttribute(this.ribbonSide, 1));
    geo.setIndex(new BufferAttribute(idx, 1));
    const mat = this.track(
      new ShaderMaterial({
        vertexShader: ribbonVert,
        fragmentShader: ribbonFrag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        vertexColors: true,
        toneMapped: false,
      }),
    );
    this.ribbon = new Mesh(geo, mat);
    this.ribbon.frustumCulled = false;
    this.ribbon.visible = false;
    this.scene.add(this.ribbon);
  }

  private onSound(event: SoundEvent) {
    if (event.type === "note" && event.planet != null && event.ring != null && event.when != null) {
      this.pendingNotes.push({ planet: event.planet, ring: event.ring, when: event.when, armed: true, life: 0 });
      if (this.pendingNotes.length > 80) this.pendingNotes.shift();
    } else if (event.type === "beat" && event.when != null) {
      this.pendingBeats.push({ when: event.when, armed: true });
      if (this.pendingBeats.length > 32) this.pendingBeats.shift();
    }
  }

  private resize = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w < 2 || h < 2) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    if (this.ordering) this.snapView = true;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.showingReplay || (event.target as HTMLElement)?.closest("dialog")) return;
    if(this.listen&&this.delivered&&!this.visit){
      if(!event.repeat&&event.code==="Escape")this.leavePreview();
      if(!event.repeat&&event.code==="KeyR")this.previewHome();
      return
    }
    if (this.ending) {
      if (!event.repeat && event.code==="Escape" && !this.closing?.card) {
        event.preventDefault();
        this.skipEnding();
      }
      return;
    }
    if (this.visit) {
      if (event.code==="Escape") this.endVisit();
      if ((event.target as HTMLElement)?.closest("button")) return;
      if (event.code==="Space" || event.code==="Enter") {
        event.preventDefault();
        if (!event.repeat) event.code==="Space" ? this.petCat() : this.boardShip();
      }
      return;
    }
    if (this.inTransit) {
      if (event.repeat && !this.keys.has(event.code)) return;
      if (event.code==="Escape") this.tripCommand("back");
      if (event.code==="Space" && (event.target as HTMLElement)?.closest("button")) return;
      if (["KeyA","KeyD","ArrowLeft","ArrowRight","Space"].includes(event.code)) {
        event.preventDefault();
        if(this.trip?.phase==="miss" && event.code==="Space" && !event.repeat) this.tripCommand("retry");
        else this.keys.add(event.code);
      }
      return;
    }
    if (this.ordering) {
      if ((event.target as HTMLElement)?.closest('button, a') && event.code !== "Escape") return;
      if (event.code === "Escape" || (!event.repeat && (event.code === "Enter" || event.code === "Space"))) {
        event.preventDefault();
        this.showOrder(false);
      }
      return;
    }
    const target = event.target as HTMLElement | null;
    if (event.code === "Space" && (target?.closest("button") || event.ctrlKey || event.metaKey || event.altKey)) return;
    const field = !!target?.closest("input, textarea, select");
    if (!field) void this.sound.start().catch(() => {});
    if (field) return;
    if (this.keyOverride) return;
    if(event.code==="KeyH"&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      if(!event.repeat)this.hail()
      return
    }
    this.keys.add(event.code);
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) {
        if (this.system.mode === "flight") this.boost();
        else this.launch();
      }
    }
    if (this.system.mode === "flight" && target?.closest("button") &&
        ["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(event.code)) {
      this.canvas.focus({ preventScroll: true });
    }
    if (event.code === "KeyC" && !event.repeat) this.cycleCamera();
    if (event.code === "ArrowLeft" || event.code === "ArrowRight") event.preventDefault();
  };

  private onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.touchThrust = 0;
    this.touchLift = false;
  };

  private onHide = () => {
    if (document.hidden) {
      this.onBlur();
    }
  };

  private onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (this.visit) return this.petCat();
    void this.sound.start().catch(() => {});
    if (this.system.mode !== "edit" || this.system.isNeedle || this.system.isHome || this.system.interstate) return;
    const picked = this.pick(event);
    if (picked.kind === "planet") this.select(picked.index);
    const y = picked.kind === "aim" ? 2.15 : picked.kind === "planet" ? this.planets[picked.index].root.position.y : 0;
    const hit = this.pointerXZ(event, y);
    const planet = picked.kind === "planet" ? this.system.planets[picked.index] : null;
    this.drag = {
      kind: picked.kind,
      index: picked.index,
      moved: false,
      sx: event.clientX,
      sy: event.clientY,
      y,
      ox: planet && hit ? planet.path.cx - hit.x : 0,
      oz: planet && hit ? planet.path.cz - hit.z : 0,
    };
    this.canvas.setPointerCapture?.(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.drag) {
      this.updateCursor(event);
      return;
    }
    if (Math.hypot(event.clientX - this.drag.sx, event.clientY - this.drag.sy) > 5) this.drag.moved = true;
    if (!this.drag.moved) return;
    const hit = this.pointerXZ(event, this.drag.y);
    if (!hit) return;
    if (this.drag.kind === "aim") this.setAim(hit.x, hit.z);
    else if (this.drag.kind === "planet" && this.drag.index >= 0) this.movePlanet(this.drag.index, hit.x + this.drag.ox, hit.z + this.drag.oz);
  };

  private onPointerUp = () => {
    if (this.drag && !this.drag.moved && this.drag.kind === "empty") this.select(null);
    this.drag = null;
    this.canvas.style.cursor = "default";
  };

  private pointerXZ(event: PointerEvent, y: number) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    this.plane.constant = -y;
    const hit = this.raycaster.ray.intersectPlane(this.plane, this.hitPoint);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  private pick(event: PointerEvent): { kind: "aim" | "planet" | "empty"; index: number } {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const objects: Object3D[] = [this.padHandle];
    for (const viz of this.planets) objects.push(viz.spin, viz.ringAnchor);
    const hits = this.raycaster.intersectObjects(objects, true);
    for (const hit of hits) {
      let node: Object3D | null = hit.object;
      while (node) {
        const kind = node.userData?.kind as string | undefined;
        if (kind === "aim") return { kind: "aim", index: -1 };
        if (kind === "planet") return { kind: "planet", index: node.userData.index as number };
        node = node.parent;
      }
    }
    const ground = this.pointerXZ(event, 0);
    if (!ground) return { kind: "empty", index: -1 };
    const handle = this.handleXZ();
    if (Math.hypot(ground.x - handle.x, ground.z - handle.z) < 5) return { kind: "aim", index: -1 };
    const positions = this.system.planetPositions();
    let best = -1;
    let bestD = Infinity;
    this.system.planets.forEach((planet, i) => {
      const d = Math.hypot(positions[i].x - ground.x, positions[i].z - ground.z);
      const grab = Math.max(planet.radius * 1.25, 5.5);
      if (d < grab && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best >= 0 ? { kind: "planet", index: best } : { kind: "empty", index: -1 };
  }

  private updateCursor(event: PointerEvent) {
    if (this.system.mode !== "edit") {
      this.canvas.style.cursor = "default";
      return;
    }
    const picked = this.pick(event);
    this.canvas.style.cursor = picked.kind === "empty" ? "default" : "grab";
  }

  private handleXZ() {
    const angle = MathUtils.degToRad(this.system.pad.angle);
    const len = lenForSpeed(this.system.pad.speed);
    return { x: this.system.pad.x + Math.cos(angle) * len, z: this.system.pad.z + Math.sin(angle) * len };
  }

  private setAim(x: number, z: number) {
    const dx = x - this.system.pad.x;
    const dz = z - this.system.pad.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.5) this.system.pad.angle = (Math.atan2(dz, dx) * 180) / Math.PI;
    this.system.pad.speed = speedForLen(dist);
    this.presetIndex = -1;
    this.hudForce = true;
  }

  private movePlanet(index: number, x: number, z: number) {
    const planet = this.system.planets[index];
    if (!planet) return;
    const reach = Math.hypot(x, z);
    const limit = 96;
    if (reach > limit) {
      x *= limit / reach;
      z *= limit / reach;
    }
    planet.path.cx = x;
    planet.path.cz = z;
    this.presetIndex = -1;
    this.hudForce = true;
  }

  private applyThrust() {
    if (this.steerOverride != null) {
      this.system.setThrust(MathUtils.clamp(this.steerOverride, -1, 1));
      return;
    }
    const keys = this.keyOverride ?? this.keys;
    let thrust = this.touchThrust;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) thrust -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) thrust += 1;
    this.system.setThrust(MathUtils.clamp(thrust, -1, 1));
  }

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick);
    this.timer.update();
    if (this.showingReplay) return;
    const realDelta = Math.max(this.timer.getDelta(), 0);
    if (this.ending && !document.hidden) this.ending.time += Math.min(realDelta, .5);
    const dt = Math.min(realDelta, 0.05);
    this.elapsed += dt;
    try {
      if(this.visit) this.visitDiner(document.hidden ? 0 : dt);
      if (this.inTransit) return this.flyErrand(document.hidden ? 0 : dt);
      this.applyThrust();
      const events = dt > 0 ? this.system.step(dt) : [];
      this.homeView.group.visible = this.system.isHome;
      if (this.system.isHome) {
        const run = this.system.home;
        this.homeView.setProgress(run?.next ?? 0, run?.recentMiss(this.system.t)?.side);
      }
      this.needleView.group.visible = this.system.isNeedle;
      if (this.system.isNeedle) {
        const run = this.system.needle;
        this.needleView.setProgress(run?.next ?? 0);
        if (run?.score && run.score > (this.needleBest?.speed ?? 0)) {
          this.needleBest = {speed: run.score, line: run.line};
          saveBest(this.needleBest);
          this.needleRecord = true;
        }
      }
      ;(this.system as any).atCounter=this.ordering||!!this.visit||this.delivered
      if(!this.listen)this.sound.update(this.system, events);
      const fly=this.system.mode==="flight"&&!!this.system.interstate?.supper
      const before=this.cabin.audition
      this.cabin.advance(this.sound,this.system,events,this.signal)
      if(before!==this.cabin.audition)this.hudForce=true
      if(fly)this.chimes.update(this.sound,this.system)

      for (const event of events) {
        if (event.type === "ring" && this.sound.ctx?.state !== "running") this.lastNoteTime = this.system.t;
        if (event.type === "crash") {
          this.endPlanet = event.planet ?? null;
          this.endName = this.endPlanet != null ? TYPES[this.system.planets[this.endPlanet]?.type]?.name ?? null : null;
        }
        if (event.type === "lost") {
          this.endPlanet = null;
          this.endName = null;
        }
      }
      if(this.system.mode!=="flight"&&this.system.mode!=="edit"&&this.signal.current)this.signal.stop()
      this.syncScheduled(dt);
      this.sampleCapture();
      const showPreview = !this.docked && (this.system.mode === "edit" || this.system.mode === "flight");
      const plottingRoad = this.system.interstate && this.system.mode === "edit";
      const preview = showPreview ? this.system.predict(plottingRoad ? 8.3 : 6) : null;
      this.aligned = preview?.end === "escaped";
      this.forecastSpeed = preview?.exitSpeed ?? null;
      this.forecastAngle = preview?.exitAngle ?? null;
      this.cleanAhead = !!preview?.cleanBreak;
      const road = this.system.interstate;
      this.coast.ring.visible = !!road?.extra && !this.docked;
      if (road?.extra) this.coast.update(road.phase, this.cleanAhead);
      this.rejoin = !!(road?.extra && this.guides && this.system.mode === "flight" &&
        this.system.t - this.lastNoteTime >= 8 && preview?.rings.length && !preview.end);
      this.exit.group.visible = !!road && !road.supper && !this.docked;
      this.passages.forEach((portal, i) => {
        portal.group.visible = !!road?.supper && road.night === i && !this.docked;
        if (portal.group.visible) portal.update(this.elapsed, this.aligned || this.system.mode === "arrived");
      });
      (this.ground.material as ShaderMaterial).uniforms.boundary.value = this.system.bounds;
      this.treat.update(road && !road.treat && !this.docked && (this.system.mode==="flight" || this.system.mode==="edit") ? road.snack : null,this.elapsed);
      const signal=this.signal.frame(this.sound)??this.cabin.night.frame(this.sound.now())
      this.lighting(signal,this.camera.aspect)
      this.diner.group.visible = !!this.system.interstate?.extra;
      if (this.diner.group.visible) {
        this.apronLight.position.set(this.system.pad.x + 2, 3.7, this.system.pad.z + 3.5);
        this.diner.group.position.set(this.system.pad.x, 0, this.system.pad.z);
        this.diner.update(this.docked ? this.elapsed : this.system.t, this.docked, this.delivered || !!this.ending, this.ordering,
          road?.night ?? 0, this.visit, this.ending ? this.desserts === fullCard : road?.treat, this.closing,
          signal?.home ? signal.age - signal.wait : -20,
          this.delivered ? this.elapsed - this.smile : -20, this.cabin.mouth(this.sound.now()),
          (this.visit?.boarding === null && this.cabin.choices[5] === 0) ? this.visit.time :
          this.cabin.audition === 5 ? rows[5].length + this.sound.now() - this.cabin.until : -20);
      }
      if (this.exit.group.visible) this.exit.update(this.elapsed, this.aligned || this.system.mode === "arrived");
      this.ground.visible = !this.docked;
      this.apronLight.intensity = this.docked ? 15 : 0;
      this.updatePlanets(dt);
      for (const body of this.planets) {
        body.root.visible = body.ringAnchor.visible = body.shadow.visible = !this.docked;
        if (this.docked) body.path.visible = false;
      }
      this.updatePad();
      this.updateRocket(dt);
      this.updateTrail();
      const scanner = this.hooks.scannerCanvas?.();
      if (scanner && preview && this.elapsed >= this.nextScannerFrame) {
        drawScanner(scanner, this.system, preview, this.trail, this.system.isNeedle ? this.system.needle?.next ?? 0 : null, this.racingLine, this.system.home, this.system.t, this.rejoin);
        this.nextScannerFrame = this.elapsed + 1 / 20;
      }
      if (preview) this.updatePreview(preview);
      else this.hidePreview();
      this.updateCamera(dt);
      this.field(this.system.t,this.system.rocket.x,this.system.rocket.z,fly&&this.chimes.enabled,this.camera,MathUtils.degToRad(this.system.rocket.heading))
      this.starMat.uniforms.uTime.value = this.elapsed;
      this.renderer.render(this.scene, this.camera);
      if (this.system.mode !== this.lastMode) {
        if (this.system.mode === "crashed" || this.system.mode === "lost" || this.system.mode === "arrived") {
          const run = this.system.interstate;
          if (run?.escaped) {
            const index = run.slot;
            this.cleanRecord = run.cleanBreak && run.exitSpeed! > (this.roadRecords[index].cleanExit ?? 0);
            this.roadRecords[index] = saveEscape(run, this.system.t, this.roadRecords[index]);
          } else if (!run && this.lastMode === "flight") this.recordFlight();
          this.endAt = this.elapsed;
          // Include the cadence and the final positions before offering the take.
          this.tailTimer = window.setTimeout(() => { void this.finishCapture(); }, 2400);
        }
        this.lastMode = this.system.mode;
        this.hudForce = true;
      }
      this.hudAcc += dt;
      if (this.hudForce || this.hudAcc >= (this.system.interstate && this.system.mode === "flight" ? 0.04 : 0.12)) this.pushHud();
    } catch (error) {
      if (!this.crashed) {
        this.crashed = true;
        console.error(error);
      }
      cancelAnimationFrame(this.raf);
    }
  };

  private syncScheduled(dt: number) {
    const now = this.sound.ready ? this.sound.now() : -1;
    for (const row of this.ringGlow) row.fill(0);
    for (let i = this.pendingNotes.length - 1; i >= 0; i--) {
      const note = this.pendingNotes[i];
      if (note.armed && now >= note.when) {
        note.armed = false;
        note.life = 1;
        this.notes += 1;
        this.lastNoteTime = this.system.t;
        this.hudForce = true;
        if (note.planet >= 0 && note.planet < 4) {
          this.notePulse[note.planet] = 1;
          const type = this.system.planets[note.planet]?.type;
          this.takeColor = TYPES[type ?? "arp"]?.color ?? "#ffffff";
          this.trailTint.set(this.takeColor);
          this.trailTintAmt = 1;
        }
      }
      if (!note.armed) {
        note.life = Math.max(0, note.life - dt * 1.35);
        if (note.planet >= 0 && note.planet < 4 && note.ring >= 0 && note.ring < 3) {
          this.ringGlow[note.planet][note.ring] = Math.max(this.ringGlow[note.planet][note.ring], note.life);
        }
        if (note.life <= 0) this.pendingNotes.splice(i, 1);
      }
    }
    for (let i = this.pendingBeats.length - 1; i >= 0; i--) {
      const beat = this.pendingBeats[i];
      if (beat.armed && now >= beat.when) {
        beat.armed = false;
        this.beatPulse = 1;
        this.hooks.onBeat();
      }
      if (!beat.armed) this.pendingBeats.splice(i, 1);
    }
  }

  private updatePlanets(dt: number) {
    const positions = this.system.planetPositions();
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.2);
    for (let i = 0; i < 4; i++) this.notePulse[i] = Math.max(0, this.notePulse[i] - dt * 2.4);
    const live = this.sound.live;
    this.system.planets.forEach((planet, i) => {
      const viz = this.planets[i];
      const pos = positions[i];
      const info = TYPES[planet.type] ?? TYPES.arp;
      const bob = Math.sin(this.elapsed * 0.45 + i * 1.4) * 0.55;
      viz.root.position.set(pos.x, planet.radius * 0.72 + bob, pos.z);
      viz.scaled.scale.setScalar(planet.radius);
      viz.spin.rotation.y += dt * (0.22 + i * 0.05);
      viz.arp.rotation.z += dt * 0.18;
      viz.crystal.rotation.y -= dt * 0.3;
      viz.crystal.rotation.x += dt * 0.12;

      if (viz.shown !== planet.type) {
        viz.shown = planet.type;
        viz.bodyMat.color.set(info.color);
        viz.bodyMat.emissive.set(info.color);
        viz.bodyMat.map = this.bands[planet.type] ?? null;
        viz.bodyMat.emissiveMap = this.bands[planet.type] ?? null;
        viz.bodyMat.needsUpdate = true;
        (viz.haloMat.uniforms.uColor.value as Color).set(info.color);
        (viz.ringMat.uniforms.uColor.value as Color).set(info.color);
        (viz.crystalMat.uniforms.uColor.value as Color).set(info.color).lerp(this.white, 0.35);
        // the Bass Star wears a wider, softer corona; the others a thin atmosphere close to the surface
        viz.haloMat.uniforms.uFalloff.value = planet.type === "bass" ? 2.6 : 4.2;
        viz.light.color.set(info.color);
        (viz.path.material as LineDashedMaterial).color.set(info.color);
        (viz.select.material as MeshBasicMaterial).color.set(info.color);
      }
      viz.arp.visible = planet.type === "arp";
      viz.crystal.visible = planet.type === "chime";

      const brightness = MathUtils.clamp(live?.[i]?.brightness ?? 0.2 + Math.sin(this.elapsed * 0.8 + i) * 0.04, 0, 1);
      const beat = planet.type === "bass" && this.system.mode === "flight" ? this.beatPulse : 0;   // the Bass Star pulses with the beat, as it sounds
      const ping = this.notePulse[i];
      viz.bodyMat.emissiveIntensity = 0.12 + brightness * (planet.type === "bass" ? 1.15 : 0.85) + beat * 0.7 + ping * 0.6;
      const star = planet.type === "bass";
      viz.halo.scale.setScalar((star ? 1.62 : 1.4) + brightness * 0.12 + beat * 0.05 + ping * 0.05);
      viz.haloMat.uniforms.uBody.value = planet.radius;
      viz.haloMat.uniforms.uIntensity.value = (star ? 0.85 : 0.7) + brightness * 0.95 + beat * 0.55 + ping * 0.8;
      viz.ringMat.uniforms.uBody.value = planet.radius;
      viz.ringMat.uniforms.uGlow.value = brightness * 0.6 + ping;
      viz.crystalMat.uniforms.uGlow.value = brightness * 0.6 + ping;
      viz.light.intensity = 0.2 + brightness * 2.1 + ping * 1.5;
      viz.light.distance = planet.radius * 7;

      const multipliers = info.rings;
      viz.ringAnchor.position.set(pos.x, 0.08, pos.z);
      viz.ringAnchor.scale.setScalar(planet.radius);
      const r = this.system.rocket;
      const distance = Math.hypot(r.x - pos.x, r.z - pos.z) / planet.radius;
      const nearby = this.system.mode === "flight" ? 1 - MathUtils.smoothstep(distance, 1.0, 4.2) : 0;
      viz.clearance.visible = this.guides;
      viz.clearance.material.uniforms.uStrength.value = 0.42 + nearby * 0.52;
      for (let k = 0; k < 3; k++) {
        const mesh = viz.rings[k];
        if (k >= multipliers.length) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const glow = this.ringGlow[i][k];
        mesh.scale.setScalar(multipliers[k]);
        const uniforms = viz.ringMats[k].uniforms;
        uniforms.uStrength.value = (this.guides ? 0.34 + nearby * 0.2 : 0.13) + glow * 0.75;
        uniforms.uGlow.value = (this.guides ? 0.19 : 0) + glow * 0.48;
        uniforms.uColor.value.copy(viz.bodyMat.color).lerp(this.white, glow * 0.38);
      }

      this.writePath(viz, planet);
      viz.shadow.position.set(pos.x, 0.02, pos.z);
      viz.shadow.scale.setScalar(planet.radius * 1.55);
      viz.select.visible = this.selected === i && this.system.mode === "edit";
      viz.select.position.set(pos.x, 0.1, pos.z);
      viz.select.scale.setScalar(planet.radius * 1.35);
      (viz.select.material as MeshBasicMaterial).opacity = 0.35 + Math.sin(this.elapsed * 3.2) * 0.15;
    });
  }

  private writePath(viz: PlanetViz, planet: Planet) {
    const path = planet.path;
    const reach = path.kind === "drift" ? path.rx : Math.max(path.rx, path.rz);
    const moving = path.kind !== "fixed" && !!path.period && reach > 0.15;
    const attr = viz.path.geometry.getAttribute("position") as BufferAttribute;
    if (!moving) {
      viz.path.visible = false;
      return;
    }
    viz.path.visible = true;
    const period = Math.abs(path.period);
    // A drift retraces the same segment; draw it once with both physical endpoints.
    const drift = path.kind === "drift";
    const steps = drift ? 1 : 160;
    for (let i = 0; i <= steps; i++) {
      const t = drift ? ((i * 180 - 90 - (path.phase || 0)) / 360) * path.period : period * i / steps;
      const point = pathPosition(path, t) as { x: number; z: number };
      attr.setXYZ(i, point.x, 0.12 + (this.planets.indexOf(viz) % 3) * 0.02, point.z);
    }
    attr.needsUpdate = true;
    viz.path.geometry.setDrawRange(0, steps + 1);
    viz.path.computeLineDistances();
  }

  private updatePad() {
    const pad = this.system.pad;
    const angle = MathUtils.degToRad(pad.angle);
    const len = lenForSpeed(pad.speed);
    const edit = this.system.mode === "edit";
    this.padGroup.visible = !this.system.interstate?.extra;
    this.padGroup.position.set(pad.x, 0, pad.z);
    this.padYaw.rotation.y = Math.PI / 2 - angle;
    this.padShaft.scale.z = Math.max(0.2, len - 0.8);
    this.padShaft.position.z = (len - 0.8) / 2;
    this.padHead.position.z = len - 0.15;
    this.padHandle.position.z = len;
    this.padPole.position.z = len;
    this.padHandle.visible = edit;
    this.padPole.visible = edit;
    const opacity = edit ? 0.92 : 0.28;
    for (const mat of this.padMats) mat.opacity = opacity * (mat === this.padMats[0] ? 1 : 0.9);
    const handleMat = this.padHandle.material as MeshStandardMaterial;
    handleMat.emissiveIntensity = this.drag?.kind === "aim" ? 1.3 : 0.65;
  }

  private updateRocket(dt: number) {
    const rocket = this.system.rocket;
    const heading = MathUtils.degToRad(rocket.heading);
    if (this.delivered) this.yaw.position.set(this.system.pad.x,1.15,this.system.pad.z);
    else this.yaw.position.set(rocket.x, 1.15, rocket.z);
    this.yaw.rotation.y = this.delivered ? 0 : Math.PI / 2 - heading;
    const bankTarget = this.system.mode === "flight"
      ? -MathUtils.clamp(rocket.turn / 76 + this.system.thrust * .41, -1, 1) * .58 : 0;
    this.bankAngle = damp(this.bankAngle, bankTarget, 8, dt);
    this.bank.rotation.z = this.bankAngle;
    const flying = this.system.mode === "flight";
    this.courier.update(this.elapsed, flying, flying && this.system.boostState === "burning", this.system.thrust);
    this.trailTintAmt = Math.max(0, this.trailTintAmt - dt * 1.4);
    const far = MathUtils.clamp((this.camPos.distanceTo(this.yaw.position) - 40) / 70, 0, 1);
    this.beacon.material.opacity = (flying ? 0.9 : 0.45) * far;
    this.beacon.scale.setScalar(0.034 + (flying ? 0.012 * Math.sin(this.elapsed * 9) : 0));
  }

  private updateTrail() {
    const rocket = this.system.rocket;
    if (this.system.mode === "flight") {
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(rocket.x - last.x, rocket.z - last.z) > 0.28) {
        const c = this.tmp.copy(this.trailBase).lerp(this.trailTint, Math.min(1, this.trailTintAmt * 0.85));
        this.trail.push({ x: rocket.x, y: 0.9, z: rocket.z, r: c.r, g: c.g, b: c.b });
        if (this.trail.length > TRAIL_MAX) this.trail.shift();
      }
    }
    const n = this.trail.length;
    if (n < 2) {
      this.ribbon.visible = false;
      return;
    }
    this.ribbon.visible = !this.delivered;
    // Seen from far away (overview), widen it so the whole route reads; up close it stays fine.
    const far = MathUtils.clamp((this.camPos.distanceTo(this.yaw.position) - 30) / 140, 0, 1);
    const widthScale = 1 + far * 1.6;
    for (let i = 0; i < n; i++) {
      const point = this.trail[i];
      const next = this.trail[Math.min(n - 1, i + 1)];
      const prev = this.trail[Math.max(0, i - 1)];
      let dx = next.x - prev.x;
      let dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const u = i / (n - 1);
      const width = (0.16 + u * 0.5) * widthScale;
      const y = point.y + Math.sin(this.elapsed * 2.2 + i * 0.22) * 0.08 * u;
      const sx = -dz * width;
      const sz = dx * width;
      const o = i * 2;
      this.ribbonPos[o * 3] = point.x - sx;
      this.ribbonPos[o * 3 + 1] = y;
      this.ribbonPos[o * 3 + 2] = point.z - sz;
      this.ribbonPos[(o + 1) * 3] = point.x + sx;
      this.ribbonPos[(o + 1) * 3 + 1] = y;
      this.ribbonPos[(o + 1) * 3 + 2] = point.z + sz;
      const lift = 0.55 + 0.45 * u;
      const r = point.r * lift;
      const g = point.g * lift;
      const b = point.b * lift;
      const alpha = 0.22 + 0.7 * Math.pow(u, 1.6);
      for (let v = 0; v < 2; v++) {
        const c = (o + v) * 3;
        this.ribbonCol[c] = r;
        this.ribbonCol[c + 1] = g;
        this.ribbonCol[c + 2] = b;
        this.ribbonAlpha[o + v] = alpha;
      }
    }
    const pos = this.ribbon.geometry.getAttribute("position") as BufferAttribute;
    const col = this.ribbon.geometry.getAttribute("color") as BufferAttribute;
    const alpha = this.ribbon.geometry.getAttribute("alpha") as BufferAttribute;
    pos.needsUpdate = true;
    col.needsUpdate = true;
    alpha.needsUpdate = true;
    this.ribbon.geometry.setDrawRange(0, (n - 1) * 6);
  }

  private hidePreview() {
    this.previewLine.visible = false;
    this.previewPoints.visible = false;
    this.markers.count = 0;
    this.returnGlow.visible = false;
    this.crashRing.visible = false;
    this.crashOrb.visible = false;
  }

  private updatePreview(preview: ReturnType<SystemLike["predict"]>) {
    const points = preview.points;
    const n = Math.min(points.length, PREVIEW_MAX);
    const lineAttr = this.previewLine.geometry.getAttribute("position") as BufferAttribute;
    this.previewLine.visible = n > 1;
    this.previewPoints.visible = n > 1;
    for (let i = 0; i < n; i++) {
      const point = points[i];
      const fade = n <= 1 ? 0 : i / (n - 1);
      lineAttr.setXYZ(i, point.x, 0.4, point.z);
      this.previewPos[i * 3] = point.x;
      this.previewPos[i * 3 + 1] = 0.48;
      this.previewPos[i * 3 + 2] = point.z;
      this.previewFade[i] = fade;
      this.previewCol[i * 3] = 0.97;
      this.previewCol[i * 3 + 1] = 0.93 - fade * 0.15;
      this.previewCol[i * 3 + 2] = 0.86;
    }
    lineAttr.needsUpdate = true;
    this.previewLine.geometry.setDrawRange(0, n);
    this.previewLine.computeLineDistances();
    (this.previewPoints.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
    (this.previewPoints.geometry.getAttribute("aFade") as BufferAttribute).needsUpdate = true;
    (this.previewPoints.geometry.getAttribute("color") as BufferAttribute).needsUpdate = true;
    this.previewPoints.geometry.setDrawRange(0, n);

    const rings = preview.rings;
    const count = Math.min(rings.length, MARKER_MAX);
    const quietSeconds = this.system.t - this.lastNoteTime;
    const returning = this.guides && this.system.mode === "flight" && quietSeconds >= 8 && count > 0;
    this.returnGlow.visible = returning;
    for (let i = 0; i < count; i++) {
      const ring = rings[i];
      const planet = this.system.planets[ring.planet];
      this.dummy.position.set(ring.x, 0.85, ring.z);
      this.tmp.set(TYPES[planet?.type ?? "arp"]?.color ?? "#ffffff");
      const highlight = returning && i === 0;
      if (highlight) {
        this.returnGlow.position.copy(this.dummy.position);
        this.returnGlow.material.color.copy(this.tmp);
        this.returnGlow.material.opacity = 0.85;
        this.returnGlow.scale.setScalar(0.032);
        this.tmp.lerp(this.white, 0.72);
      }
      this.dummy.scale.setScalar(highlight ? 1.8 : 1);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.markers.setMatrixAt(i, this.dummy.matrix);
      this.markers.setColorAt(i, this.tmp);
    }
    this.markers.count = count;
    this.markers.instanceMatrix.needsUpdate = true;
    if (this.markers.instanceColor) this.markers.instanceColor.needsUpdate = true;

    const warn = preview.end === "crash" && n > 0;
    this.crashRing.visible = warn;
    this.crashOrb.visible = warn;
    if (warn) {
      const end = points[points.length - 1];
      const pulse = 1 + Math.sin(this.elapsed * 5) * 0.08;
      this.crashRing.position.set(end.x, 0.55, end.z);
      this.crashRing.scale.setScalar(pulse);
      this.crashOrb.position.set(end.x, 1.05, end.z);
    }
  }

  private updateCamera(dt: number) {
    const rocket = this.system.rocket;
    const portrait = this.camera.aspect < 0.9;
    // After a crash or a drift-away, hold the moment briefly, then pull back to show the whole coloured trail.
    const ended = (this.system.mode === "crashed" || this.system.mode === "lost" || this.system.mode === "arrived") && this.elapsed - this.endAt > 1.4;
    const mode = this.docked || this.system.mode === "edit" || ended ? "overview" : this.cameraMode;
    const leavingOnboard = !this.yaw.visible;
    this.yaw.visible = mode !== "onboard";
    if (mode === "onboard") {
      onboardCamera(this.camera, rocket.x, rocket.z, MathUtils.degToRad(rocket.heading));
      this.camRoll = this.viewShift = 0;
      return;
    }
    const stacked = this.ordering && portrait && this.canvas.clientHeight > 450;
    if (this.docked) {
      const {x,z} = this.system.pad;
      const a = .49 + .045 * Math.sin(this.elapsed * .21);
      const d = Math.max(this.canvas.clientHeight <= 520 ? 25 : 22.9, 29 / this.camera.aspect);
      this.camera.fov = 39;
      this.desiredLook.set(x - 5.6, .28, z);
      this.desiredPos.set(x - 5.6 + d * Math.sin(a), .28 + d * (.29 + .017 * Math.cos(this.elapsed * .33)), z + d * Math.cos(a));
      const end = this.closing;
      if (end) {
        // Move in on the sleepy face, then back out past the apron and the roof sign.
        const width = this.camera.aspect;
        const near = Math.max(2.35, 2.72 / width) * (1 - .24*end.curl);
        const wide = Math.max(20, 27 / width) * (1 + .94*end.away);
        const distance = near + (wide-near)*end.pull;
        const yaw = .21 + .22*end.pull + .14*end.away;
        this.desiredLook.set(x-3.88-.23*end.curl-1.66*end.pull, 1.43-.14*end.curl-.94*end.pull, z+2.12*(1-end.pull));
        this.desiredPos.copy(this.desiredLook);
        this.desiredPos.x += distance*Math.sin(yaw);
        this.desiredPos.y += distance*(.16+.16*end.curl-.1*end.pull);
        this.desiredPos.z += distance*Math.cos(yaw);
      } else if (this.visit) {
        const b=this.visit.boarding??0;
        const pan=MathUtils.smoothstep(b,0,1.49);
        const d=Math.max(4.45,(this.delivered ? 4.62 : 4.11)/this.camera.aspect)+pan*5.1;
        this.desiredLook.set(x-4.52+4.33*pan,1.18+.59*pan,z+2.32-2*pan);
        this.desiredPos.set(x-3.36+5.43*pan,1.83+1.80*pan,z+2.32-2*pan+d);
      } else if (this.ordering || this.delivered) {
        const d = this.ordering ? Math.max(stacked ? 4.9 : 2.55, 3.12/this.camera.aspect) : Math.max(this.canvas.clientHeight < 540 ? 3.9 : 3.05, (this.system.interstate?.treat ? 4.16 : 3.4)/this.camera.aspect);
        const a = .32+.085*Math.sin(this.elapsed*.58);
        this.desiredLook.set(x-(this.delivered && this.system.interstate?.treat ? 3.68 : 3.79), 1.48, z+2.07);
        this.desiredPos.set(x-3.75+d*Math.sin(a),1.43+d*.19,z+2.07+d*Math.cos(a));
      } else if (this.closeup) {
        const orbit = .89+.24*Math.sin(this.elapsed*.31);
        const distance = Math.max(this.canvas.clientHeight < 540 ? 10.4 : 7.25, 7.7/this.camera.aspect);
        this.desiredLook.set(x-.34, 1.33, z);
        this.desiredPos.set(x-.34+distance*Math.sin(orbit),1.25+distance*(.31+.08*Math.sin(this.elapsed*.43)),z+distance*Math.cos(orbit));
      }
      const call=this.signal.frame(this.sound)
      if(call?.home&&!this.still&&!this.visit&&!this.ordering&&!end&&!this.delivered){
        const age=call.age,ring=call.wait
        const u=MathUtils.smootherstep(age,.08,ring+.056)*(1-MathUtils.smootherstep(age,ring+1.19,ring+2.53))
        const d=Math.max(3.35,2.78/this.camera.aspect)
        this.desiredLook.lerp(new Vector3(x-3.975,1.522,z+2.08),u)
        this.desiredPos.lerp(new Vector3(x-3.975+.264*d,1.522+.182*d,z+2.08+.966*d),u)
        if(u>0)this.snapView=true
      }
      this.hudBounds(portrait);
    } else if (mode === "overview") {
      this.camera.fov = portrait ? 52 : 42;
      if (!this.drag) this.fitOverview(portrait);   // hold the frame still while something is being dragged
      this.desiredLook.copy(this.fitCenter);
      this.desiredPos.copy(this.fitCenter).addScaledVector(this.fitDir, this.fitD);
    } else if (mode === "chase") {
      this.camera.fov = portrait ? 58 : 46;
      const heading = MathUtils.degToRad(rocket.heading);
      const fx = Math.cos(heading);
      const fz = Math.sin(heading);
      const rx = -Math.sin(heading);
      const rz = Math.cos(heading);
      const dist = portrait ? 24 : 16.5;
      const turn = MathUtils.clamp(rocket.turn / 80, -1, 1);
      this.desiredPos.set(rocket.x - fx * dist + rx * turn * 1.6, portrait ? 10 : 6.6, rocket.z - fz * dist + rz * turn * 1.6);
      this.desiredLook.set(rocket.x + fx * 7, 1.3, rocket.z + fz * 7);
    } else {
      this.camera.fov = portrait ? 56 : 44;
      this.flyAngle += dt * 0.42;
      const near = this.system.nearest();
      const planet = this.system.planetPositions()[near.index] ?? { x: 0, z: 0 };
      let ax = rocket.x - planet.x;
      let az = rocket.z - planet.z;
      const len = Math.hypot(ax, az) || 1;
      ax /= len;
      az /= len;
      const px = -az;
      const pz = ax;
      const orbit = 14;
      this.desiredPos.set(
        rocket.x + ax * orbit + px * Math.sin(this.flyAngle) * 6.5,
        5.2 + Math.cos(this.flyAngle * 0.7) * 1.5,
        rocket.z + az * orbit + pz * Math.sin(this.flyAngle) * 6.5,
      );
      this.desiredLook.set(rocket.x * 0.55 + planet.x * 0.45, 1.1, rocket.z * 0.55 + planet.z * 0.45);
    }
    // In overview the picture is centred in the space between the top and bottom HUD; other cameras use the whole screen.
    const shiftTarget = this.ending ? .18*this.closing!.away : this.visit ? .11 : this.delivered ? .17 : this.ordering ? (stacked ? .54 : 0) : mode === "overview" ? (this.hudCache.top + this.hudCache.bottom) / 2 : 0;
    this.viewShift = this.snapView ? shiftTarget : damp(this.viewShift, shiftTarget, 3.2, dt);
    const cw = Math.max(1, this.canvas.clientWidth), ch = Math.max(1, this.canvas.clientHeight);
    const left = this.ordering && !stacked ? -Math.min(cw*.232, 292) : 0;
    if (left || Math.abs(this.viewShift) > 1e-3) this.camera.setViewOffset(cw, ch, left, (this.viewShift * ch) / 2, cw, ch);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    const k = leavingOnboard || this.snapView || this.ending ? 1 : 1 - Math.exp(-dt * 3.15);
    this.snapView = false;
    this.camPos.lerp(this.desiredPos, k);
    this.lookPos.lerp(this.desiredLook, k);
    // Keep the camera outside every planet and its atmosphere.
    this.system.planets.forEach((planet, i) => {
      const center = this.planets[i].root.position;
      const keep = planet.radius * 1.9 + 1.5;
      const d = this.camPos.distanceTo(center);
      if (d < keep && d > 1e-3) this.camPos.sub(center).multiplyScalar(keep / d).add(center);
    });
    this.camera.position.copy(this.camPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.lookPos);
    const rollTarget = mode === "chase" && this.system.mode === "flight" ? -MathUtils.clamp(rocket.turn / 60, -1, 1) * 0.18 : 0;
    this.camRoll = damp(this.camRoll, rollTarget, 5, dt);
    if (Math.abs(this.camRoll) > 0.0008) this.camera.rotateZ(this.camRoll);
  }

  // Best note count per preset (or for your own layouts), kept in this browser.
  private bestKey() {
    return this.presetIndex >= 0 ? `p${this.presetIndex}` : "custom";
  }
  private readBest() {
    try {
      const all = JSON.parse(localStorage.getItem("meridian.best.v1") || "{}") as Record<string, number>;
      return Number(all[this.bestKey()]) || 0;
    } catch {
      return 0;
    }
  }
  private recordFlight() {
    const previous = this.readBest();
    this.newBest = this.notes > previous && this.notes > 0;
    this.best = Math.max(previous, this.notes);
    if (!this.newBest) return;
    try {
      const all = JSON.parse(localStorage.getItem("meridian.best.v1") || "{}") as Record<string, number>;
      all[this.bestKey()] = this.notes;
      localStorage.setItem("meridian.best.v1", JSON.stringify(all));
    } catch {
      /* storage unavailable: the best lasts for this visit */
    }
  }

  // Frame the planets, the pad (and its aim) and the rocket: a tilted view from the front, pulled back just far
  // enough that all of them clear the HUD at the top and bottom of the screen, on any screen shape.
  private fitOverview(portrait: boolean) {
    const pts = this.fitPts;
    let n = 0;
    const add = (x: number, y: number, z: number) => { if (n < pts.length) pts[n++].set(x, y, z); };
    const pos = this.system.planetPositions();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const grow = (x: number, z: number) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); };
    this.system.planets.forEach((planet, i) => {
      const r = planet.radius * 1.7, p = pos[i];
      add(p.x - r, 0, p.z); add(p.x + r, 0, p.z); add(p.x, 0, p.z - r); add(p.x, 0, p.z + r); add(p.x, planet.radius * 2.2, p.z);
      grow(p.x - r, p.z - r); grow(p.x + r, p.z + r);
    });
    const pad = this.system.pad, h = this.handleXZ();
    add(pad.x - 4, 0, pad.z - 4); add(pad.x + 4, 0, pad.z + 4); add(h.x, 2.5, h.z);
    grow(pad.x, pad.z); grow(h.x, h.z);
    if (this.system.mode !== "edit") { const r = this.system.rocket; add(r.x, 1.2, r.z); grow(r.x, r.z); }
    if (this.system.interstate) {
      for (const x of [-116, 116]) {
        add(x, 1, 48);
        grow(x, 48);
      }
      const r = this.system.bounds, height = this.system.interstate.supper ? 56 : 9;
      add(-r*.27, height, -r);
      add(r*.27, height, -r);
      grow(0, -r + 30);
    }
    this.fitCenter.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2 + 4);
    this.fitDir.set(portrait ? 0 : 0.42, portrait ? 0.9 : 0.62, portrait ? 0.44 : 0.66).normalize();
    if (this.system.interstate) this.fitDir.set(0, portrait ? 1.3 : 0.97, 0.77).normalize();
    const cam = this.fitCam;
    const { top, bottom } = this.hudBounds(portrait), side = portrait ? 0.92 : 0.9;
    const W = Math.max(1, this.canvas.clientWidth), H = Math.max(1, this.canvas.clientHeight), shift = (top + bottom) / 2;
    cam.fov = this.camera.fov;
    cam.aspect = this.camera.aspect;
    cam.setViewOffset(W, H, 0, (shift * H) / 2, W, H);   // centre the frame in the space the HUD leaves free
    cam.updateProjectionMatrix();
    const fits = (d: number) => {
      cam.position.copy(this.fitCenter).addScaledVector(this.fitDir, d);
      cam.lookAt(this.fitCenter);
      cam.updateMatrixWorld();
      for (let i = 0; i < n; i++) {
        const v = this.tmpV.copy(pts[i]).project(cam);
        if (v.z > 1 || v.y > top || v.y < bottom || Math.abs(v.x) > side) return false;
      }
      return true;
    };
    let lo = 60, hi = 900;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    this.fitD = hi;
  }

  // How much of the screen the HUD covers, as limits in normalised screen height (measured, refreshed twice a second).
  private hudCache = { t: -1, top: 0.66, bottom: -0.74 };
  private hudBounds(portrait: boolean) {
    if (this.elapsed - this.hudCache.t < 0.5) return this.hudCache;
    const rect = this.canvas.getBoundingClientRect();
    const head = document.querySelector(".hud .top")?.getBoundingClientRect();
    const foot = document.querySelector(".hud .bottom")?.getBoundingClientRect();
    const toNdc = (y: number) => 1 - (2 * (y - rect.top)) / Math.max(1, rect.height);
    const top = head?.height ? Math.min(0.8, toNdc(head.bottom) - 0.04) : portrait ? 0.4 : 0.66;
    const bottom = foot?.height ? Math.max(-0.85, toNdc(foot.top) + 0.03) : -0.74;
    this.hudCache = { t: this.elapsed, top, bottom };
    return this.hudCache;
  }

  private pushHud() {
    this.hudAcc = 0;
    this.hudForce = false;
    this.hooks.onHud(this.snapshot());
  }

  private snapshot(): HudSnapshot {
    const planet = this.currentPlanet();
    let bar = -1;
    let beat = -1;
    if (this.sound.ready && Number.isFinite(this.sound.origin)) {
      const position = this.sound.position();
      if (Number.isFinite(position.bar)) {
        bar = position.bar;
        beat = position.inBar;
      }
    }
    const blurb = this.presetIndex >= 0 ? PRESET_LIST[this.presetIndex]?.blurb ?? "" : "A custom four-voice system.";
    const run = this.system.interstate;
    const end = this.closing;
    return {
      road: run ? {
        listen:this.listen,mix:this.returningSound.mode,field:this.chimes.enabled,sounds:[...this.cabin.choices],solo:this.cabin.audition,
        ending: !end ? null : end.card ? "card" : end.caption ? "caption" : "playing",
        trip:this.inTransit ? this.trip!.snapshot() : null, returning:!!this.trip, served:this.trip?.phase==="done",
        supper: run.supper, delivered: this.delivered, mintSpeed: run.mintSpeed,
        visit:this.visit ? (this.visit.boarding===null ? "pet" : "board") : null, treat:run.treat, desserts:this.desserts,
        ordering: this.ordering, stamps:this.stamps, night:run.night,
        radius: this.system.bounds, forecastAngle:this.forecastAngle,
        phase: run.phase, clean: run.cleanBreak, cleanAhead: this.cleanAhead, forecastSpeed: this.forecastSpeed,
        record: this.cleanRecord, rejoin: this.rejoin, steering: !!this.system.thrust,
        moving: run.moving, lobe: run.lobe, peak: run.peak, crossing: run.crossing,
        escaped: run.escaped, angle: run.angle, aligned: this.aligned,
        extra: run.extra, reserve: run.reserve, pending: run.pending, usingReserve: this.system.usingReserve,
        exitSpeed: run.exitSpeed, docked: this.docked, closeup: this.closeup, radio: !!this.system.radio,
        records: this.roadRecords[run.slot],
      } : null,
      home: this.system.isHome ? { next: this.system.home?.next ?? 0, missSide: this.system.home?.recentMiss(this.system.t)?.side ?? 0 } : null,
      needle: this.system.isNeedle ? {next:this.system.needle?.next ?? 0, score:this.system.needle?.score ?? 0,
        best:this.needleBest?.speed ?? 0, missed:this.system.needle?.missed ?? false, record:this.needleRecord} : null,
      mode: this.system.mode,
      presetIndex: this.presetIndex,
      camera: this.cameraMode,
      boostState: this.system.boostState,
      muted: this.muted,
      percussion: this.sound.percussion,
      bpm: this.sound.bpm,
      scale: this.sound.scale,
      sound: this.sound.sound,
      meter: this.sound.meter,
      bar,
      beat,
      time: this.system.t,
      speed: this.system.rocket.speed,
      notes: this.notes,
      audio: this.sound.ready,waitingForReply:this.signal.busy(this.sound),
      selected: this.selected,
      planet: planet
        ? { type: planet.type, mass: planet.mass, rx: planet.path.rx || 0, rz: planet.path.rz ?? planet.path.rx ?? 0, bearing: planet.path.bearing ?? 0, period: planet.path.period || 0, kind: planet.path.kind || "fixed" }
        : null,
      endPlanet: this.endPlanet,
      endName: this.endName,
      blurb,
      best: this.best,
      newBest: this.newBest,
      takeId: this.takeId,
      takeReady: !!this.completedTake,
    };
  }
}

declare global {
  interface Window {
    __orbitReady?: boolean;
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setSteer?: (v: number) => void;
      setKeys?: (codes: string[]) => void;
    };
    __orbitDebug?: {
      mode: () => string;
      select: (index: number | null) => void;
      load: (index: number) => void;
      notes: () => number;
      camera: () => string;
      heading: () => number;
    };
  }
}

