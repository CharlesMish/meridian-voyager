import { isSupperTake, supperRadius, isOpenTake, isHighwayTake, coastRadius } from "../game/interstate";
import { BOUNDS } from "../vendor/meridian-orbit-kit.js";
import { drawExit, drawCoastRing } from "../game/interstate-view";
import { homeGates, homePreset, gatePost } from "../game/home-course";
import { gates } from "../game/needle";
import { flightMovie, videoType } from "../game/flight-video";
import { makeFrontReplay } from "../game/front-replay";
import { useEffect, useRef, useState } from "react";
import type { FlightTake } from "../game/flight-take";
import "../game/replay.css";
import { portableReplay, saveBlob, wave } from "../game/export-flight";

const colors: Record<string, string> = {
  giant: "#f2a65a", arp: "#7fd1b9", chime: "#c9b8ff", bass: "#ff6b8b",
};

function makeChart(canvas: HTMLCanvasElement, take: FlightTake) {
  const { frames } = take;
  const surface = canvas.getContext("2d");
  const track = document.createElement("canvas");
  const lines = track.getContext("2d");
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  function include(x: number, z: number, r = 0) {
    left = Math.min(left, x - r); right = Math.max(right, x + r);
    top = Math.min(top, z - r); bottom = Math.max(bottom, z + r);
  }
  for (const f of frames) {
    include(f.x, f.z);
    f.planets.forEach(([x, z], i) => include(x, z, take.radii[i] || 0));
  }

  const highway = isHighwayTake(take.name);
  const boundary = isSupperTake(take.name) ? supperRadius : BOUNDS;
  if (highway) {
    include(-boundary*.27, -boundary);
    include(boundary*.27, -boundary);
  }
  if (frames[0]?.coast) include(0, 0, coastRadius);
  const courseGates = take.name === homePreset.name ? homeGates : take.name === "Thread the Needle" ? gates : [];
  const arches = courseGates.map(g => ({left: gatePost(g,-1), right: gatePost(g,1), color:g.color}));
  arches.forEach(({left,right}) => { include(left.x,left.z); include(right.x,right.z); });
  let end = 0;
  let previousTime = 0;
  return (time: number) => {
    if (!surface || !lines || !frames.length) return 0;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (w !== canvas.width || h !== canvas.height || track.width !== w || time < previousTime) {
      canvas.width = track.width = w;
      canvas.height = track.height = h;
      end = 0;
    }
    previousTime = time;
    const scale = Math.min(w / Math.max(1, right - left), h / Math.max(1, bottom - top)) * 0.86;
    const X = (x: number) => w / 2 + (x - (left + right) / 2) * scale;
    const Z = (z: number) => h / 2 + (z - (top + bottom) / 2) * scale;
    function line(c: CanvasRenderingContext2D, x1: number, z1: number, x2: number, z2: number, color: string) {
      c.strokeStyle = color;
      c.lineWidth = 2.2 * dpr;
      c.lineCap = "round";
      c.beginPath(); c.moveTo(X(x1), Z(z1)); c.lineTo(X(x2), Z(z2)); c.stroke();
    }

    while (end + 1 < frames.length && frames[end + 1].time <= time) {
      const a = frames[end], b = frames[++end];
      line(lines, a.x, a.z, b.x, b.z, b.color);
    }
    const a = frames[end], b = frames[Math.min(end + 1, frames.length - 1)];
    const blend = Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time || 1)));
    const mix = (a: number, b: number) => a + (b - a) * blend;
    surface.clearRect(0, 0, w, h);
    a.planets.forEach(([x, z], i) => {
      const next = b.planets[i] || [x, z];
      const cx = X(mix(x, next[0])), cy = Z(mix(z, next[1]));
      const r = Math.max(3 * dpr, (take.radii[i] || 1) * scale);
      surface.strokeStyle = surface.fillStyle = colors[take.types[i]] || "#babacc";
      surface.globalAlpha = 0.18;
      surface.beginPath(); surface.arc(cx, cy, r * 1.6, 0, 2 * Math.PI); surface.stroke();
      surface.globalAlpha = 0.78;
      surface.beginPath(); surface.arc(cx, cy, r, 0, 2 * Math.PI); surface.fill();
      surface.globalAlpha = 1;
    });
    arches.forEach(({left,right,color}) => line(surface,left.x,left.z,right.x,right.z,color));
    if (isOpenTake(take.name) && frames.length) {
      surface.fillStyle="#ffe1a7"; surface.textAlign="center"; surface.font=(11*dpr)+"px system-ui";
      const x=X(frames[0].x), y=Z(frames[0].z);
      surface.beginPath(); surface.arc(x,y,3*dpr,0,2*Math.PI); surface.fill();
      surface.fillText("Diner",x,y-9*dpr);
    }
    if (a.coast) drawCoastRing(surface, X(0), Z(0), scale, a.coast, false, dpr);
    if (highway) drawExit(surface, X(0), Z(0), boundary * scale, 2.4 * dpr);
    surface.drawImage(track, 0, 0);
    const x = mix(a.x, b.x), z = mix(a.z, b.z);
    line(surface, a.x, a.z, x, z, a.color);
    surface.fillStyle = "#fff4dc";
    surface.beginPath(); surface.arc(X(x), Z(z), 3.5 * dpr, 0, 2 * Math.PI); surface.fill();
    return a.notes;
  };
}

export function FlightReplay({ take, onClose }: { take: FlightTake; onClose?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frontCanvas = useRef<HTMLCanvasElement>(null);
  const [viewMode, setViewMode] = useState<"front" | "chart" | "onboard">(take.replayView ?? "front");
  const [frontFailed, setFrontFailed] = useState(false);
  const activeView = useRef(viewMode);
  const refresh = useRef<() => void>(() => {});
  useEffect(() => { activeView.current = viewMode; refresh.current(); }, [viewMode]);
  const toggle = useRef<() => void>(() => {});
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notes, setNotes] = useState(0);
  const [audioFailed, setAudioFailed] = useState(false);

  const movieJob = useRef<AbortController | null>(null);
  const [movieSecond, setMovieSecond] = useState<number | null>(null);
  useEffect(() => () => movieJob.current?.abort(), []);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [original, setOriginal] = useState(false);
  async function download(kind: "audio" | "replay" | "movie") {
    setExporting(true);
    setExportError("");
    const name = "Meridian-" + take.name.replace(/[^a-zA-Z0-9_-]+/g, "-");
    try {
      if (kind === "replay") saveBlob(await portableReplay({ ...take, replayView: viewMode }), name + "-Replay.html");
      else if (kind === "movie") {
        if (playing) toggle.current();
        const controller = new AbortController();
        movieJob.current = controller;
        setMovieSecond(0);
        const camera = viewMode === "onboard" ? "onboard" : "front";
        const file = await flightMovie(take,camera,controller.signal,t => setMovieSecond(Math.floor(t)));
        saveBlob(file, name + (camera === "onboard" ? "-Onboard." : "-Front.") + (file.type.includes("mp4") ? "mp4" : "webm"));
      } else if (take.audio) {
        if (original) saveBlob(take.audio, name + (/mp4/i.test(take.audio.type) ? ".m4a" : ".webm"));
        else saveBlob(await wave(take.audio), name + ".wav");
      }
    } catch {
      if (kind === "movie" && movieJob.current?.signal.aborted) return;
      if (kind === "movie") setExportError("Video recording is unavailable. Download replay to keep the selected view and its soundtrack.");
      else if (kind === "audio" && take.audio) {
        setOriginal(true);
        setExportError("WAV conversion is unavailable. You can download the original recording.");
      } else setExportError("Download failed. Please try again.");
    } finally { movieJob.current = null; setMovieSecond(null); setExporting(false); }
  }

  useEffect(() => {
    const panel = dialog.current;
    const view = canvas.current;
    if (!panel || !view) return;
    panel.showModal();
    const chart = makeChart(view, take);
    let front: ReturnType<typeof makeFrontReplay> | null = null;
    let unavailable = false;
    function draw(time: number) {
      if (activeView.current !== "chart" && frontCanvas.current && !unavailable) {
        try {
          front ??= makeFrontReplay(frontCanvas.current, take);
          return front.draw(time, activeView.current);
        } catch {
          unavailable = true;
          setFrontFailed(true);
          setViewMode("chart");
        }
      }
      return chart(time);
    }
    const url = take.audio ? URL.createObjectURL(take.audio) : null;
    let media = url ? new Audio(url) : null;
    let running = false, stopped = false, animation = 0;
    let offset = 0, started = 0, lastUpdate = -1;
    const duration = take.duration;
    const clock = () => media ? media.currentTime : running ? offset + (performance.now() - started) / 1000 : offset;
    const show = (t: number) => {
      const count = draw(t);
      if (Math.abs(t - lastUpdate) > 0.08 || !running) {
        setElapsed(t); setNotes(count); lastUpdate = t;
      }
    };
    function finish() {
      running = false; offset = duration; setPlaying(false);
      cancelAnimationFrame(animation); media?.pause(); show(duration);
    }
    function step() {
      if (!running || stopped) return;
      const t = clock();
      if (t >= duration || media?.ended) { finish(); return; }
      show(t);
      animation = requestAnimationFrame(step);
    }
    function switchPlay() {
      if (running) {
        offset = Math.min(duration, clock()); running = false;
        media?.pause(); cancelAnimationFrame(animation); setPlaying(false); show(offset);
        return;
      }
      if (offset >= duration) offset = 0;
      running = true; started = performance.now(); setPlaying(true);
      if (media) {
        media.currentTime = offset;
        void media.play().catch((error: DOMException) => {
          if (stopped || !running || error.name === "AbortError") return;
          if (error.name === "NotAllowedError") { running = false; setPlaying(false); return; }
          media = null; started = performance.now(); setAudioFailed(true);
        });
      }
      step();
    }
    toggle.current = switchPlay;
    const resize = new ResizeObserver(() => show(running ? Math.min(duration, clock()) : offset));
    refresh.current = () => show(running ? Math.min(duration, clock()) : offset);
    resize.observe(view);
    if (frontCanvas.current) resize.observe(frontCanvas.current);
    setAudioFailed(false); show(0); switchPlay();
    return () => {
      stopped = true; running = false; media?.pause();
      cancelAnimationFrame(animation); resize.disconnect();
      if (url) URL.revokeObjectURL(url);
      front?.dispose();
      refresh.current = () => {};
      panel.close();
    };
  }, [take]);

  return (
    <dialog ref={dialog} className="flight-replay" aria-labelledby="flight-replay-title"
      onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()}
      onCancel={e => { e.preventDefault(); onClose?.(); }}>
      <header>
        <div><small>Kept flight</small><h2 id="flight-replay-title">{take.name}</h2>
          {take.departure && <small>{take.departure.clean ? "Clean Break" : "Escape"} · Exit {take.departure.speed.toFixed(1)} · Peak {take.departure.peak.toFixed(1)}</small>}
        </div>
        {onClose && <button onClick={onClose} type="button">Close</button>}
      </header>
      <div className="replay-views" role="group" aria-label="Replay camera">
        <button type="button" aria-pressed={viewMode === "front"} disabled={frontFailed} onClick={() => setViewMode("front")}>Front camera</button>
        <button type="button" aria-pressed={viewMode === "onboard"} disabled={frontFailed} onClick={() => setViewMode("onboard")}>Onboard</button>
        <button type="button" aria-pressed={viewMode === "chart"} onClick={() => setViewMode("chart")}>Overhead chart</button>
      </div>
      {frontFailed && <p role="status">Showing the overhead chart. This browser could not start the 3D replay.</p>}
      <canvas ref={frontCanvas} hidden={viewMode === "chart"} aria-label={viewMode === "onboard" ? "Looking ahead from the rocket" : "Front view of the rocket and its trail"} />
      <canvas hidden={viewMode !== "chart"} ref={canvas} aria-label="Overhead replay of the recorded flight and its color trail" />
      <footer>
        <button disabled={movieSecond !== null} onClick={() => toggle.current()} type="button">
          {playing ? "Pause" : elapsed >= take.duration ? "Play again" : "Play"}
        </button>
        <span>{elapsed.toFixed(1)} / {take.duration.toFixed(1)} s · {notes} {notes === 1 ? "note" : "notes"}</span>
      </footer>
      <div className="replay-downloads">
        {videoType(!!take.audio) && !frontFailed && <button disabled={exporting} onClick={() => void download("movie")}>Save {viewMode === "onboard" ? "onboard" : "front"} video</button>}
        {take.audio && <button disabled={exporting} onClick={() => void download("audio")}>{original ? "Download recording" : "Download WAV"}</button>}
        {onClose && <button disabled={exporting} onClick={() => void download("replay")}>Download replay</button>}
      </div>
      {movieSecond !== null && <p>Rendering video · {movieSecond} / {Math.ceil(take.duration)} s. <button onClick={() => movieJob.current?.abort()}>Cancel</button></p>}
      {exportError && <p role="status">{exportError}</p>}
      {(!take.audio || audioFailed) && <p>Visual replay · audio unavailable</p>}
    </dialog>
  );
}

export default FlightReplay;
