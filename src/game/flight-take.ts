export type FlightFrame = {
  time: number;
  beltTime?:number;
  hail?:import("./signal").Hail;
  heading?: number;
  bank?: number; steer?: number; burning?: boolean;
  coast?: string;
  x: number;
  z: number;
  planets: number[][];
  color: string;
  notes: number;
};

export type FlightTake = {
  departure?: { clean: boolean; speed: number; peak: number };
  replayView?: "front" | "chart" | "onboard";
  name: string;
  types: string[];
  radii: number[];
  frames: FlightFrame[];
  audio: Blob | null;
  duration: number;
  limited: boolean;
  notes: number;
};

// Bound the temporary recording too: every launch can be abandoned without being kept.
const MAX_SECONDS = 10 * 60;
const FRAME_INTERVAL = 1 / 24;

export class FlightCapture {
  private frames: FlightFrame[] = [];
  private startedAt: number;
  private audioClock: AudioContext | null = null;
  private streamNode: MediaStreamAudioDestinationNode | null = null;
  private recorder: MediaRecorder | null = null;
  private encoded: Promise<Blob | null> = Promise.resolve(null);
  private duration: number | null = null;
  private cancelled = false;
  private limited = false;
  private timer: ReturnType<typeof setTimeout>;
  private name: string;
  private types: string[];
  private radii: number[];

  constructor(name: string, types: string[], radii: number[], context?: AudioContext | null, private output?: AudioNode | null) {
    this.name = name;
    this.types = types.slice();
    this.radii = radii.slice();
    this.startedAt = performance.now() / 1000;
    if (context && output && typeof MediaRecorder !== "undefined") {
      try {
        const node = context.createMediaStreamDestination();
        this.streamNode = node;
        output.connect(node);
        const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(type => MediaRecorder.isTypeSupported(type));
        const recorder = new MediaRecorder(node.stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 128000 });
        this.recorder = recorder;
        const chunks: Blob[] = [];
        this.encoded = new Promise(resolve => {
          recorder.ondataavailable = event => {
            if (!this.cancelled && event.data.size) chunks.push(event.data);
          };
          recorder.onerror = () => {
            resolve(null);
            this.disconnect();
          };
          recorder.onstop = () => {
            const blob = !this.cancelled && chunks.length ? new Blob(chunks, { type: recorder.mimeType || chunks[0].type }) : null;
            resolve(blob);
            this.disconnect();
          };
        });
        recorder.start(1000);
        this.audioClock = context;
        this.startedAt = context.currentTime;
      } catch {
        this.recorder = null;
        this.encoded = Promise.resolve(null);
        this.disconnect();
      }
    }
    this.timer = setTimeout(() => this.stop(true), MAX_SECONDS * 1000);
  }

  private elapsed() {
    return Math.max(0, (this.audioClock?.currentTime ?? performance.now() / 1000) - this.startedAt);
  }

  frame(data: Omit<FlightFrame, "time">) {
    if (this.duration !== null || this.cancelled) return;
    const last = this.frames.at(-1);
    const time = this.frames.length ? this.elapsed() : 0;
    if (time >= MAX_SECONDS) { this.stop(true); return; }
    if (last && time - last.time < FRAME_INTERVAL && data.notes === last.notes) return;
    this.frames.push({ ...data, time, planets: data.planets.map(point => point.slice()) });
  }

  private disconnect() {
    if (!this.streamNode) return;
    try { this.output?.disconnect(this.streamNode); } catch { /* may already be disconnected */ }
    for (const track of this.streamNode.stream.getTracks()) track.stop();
    this.streamNode = null;
  }

  private stop(limited = false) {
    if (this.duration !== null) return;
    clearTimeout(this.timer);
    this.limited = limited;
    this.duration = Math.min(MAX_SECONDS, this.elapsed());
    if (this.recorder?.state === "recording") this.recorder.stop();
  }

  async finish(): Promise<FlightTake> {
    this.stop();
    return {
      name: this.name, types: this.types, radii: this.radii, frames: this.frames,
      duration: this.duration!, limited: this.limited, audio: await this.encoded, notes: this.frames.at(-1)?.notes ?? 0,
    };
  }

  cancel() {
    this.cancelled = true;
    this.stop();
    this.disconnect();
  }
}

async function flightDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("meridian-kept-flight", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("flights");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveFlight(take: FlightTake): Promise<void> {
  const db = await flightDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("flights", "readwrite");
      tx.objectStore("flights").put(take, "kept");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error("Flight save aborted"));
    });
  } finally { db.close(); }
}

export async function loadFlight(): Promise<FlightTake | null> {
  const db = await flightDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("flights").objectStore("flights").get("kept");
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
