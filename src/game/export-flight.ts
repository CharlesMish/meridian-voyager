import type { FlightTake } from "./flight-take";

declare const __REPLAY_JS__: string;
declare const __REPLAY_CSS__: string;

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function wave(recording: Blob): Promise<Blob> {
  const decoder = new OfflineAudioContext(2, 1, 48000);
  const buffer = await decoder.decodeAudioData(await recording.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const stride = channels.length * 2;
  const block = new ArrayBuffer(44 + buffer.length * stride);
  const view = new DataView(block);
  function tag(at: number, text: string) {
    for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
  }
  tag(0, "RIFF"); view.setUint32(4, block.byteLength - 8, true);
  tag(8, "WAVE"); tag(12, "fmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, channels.length, true);
  view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * stride, true);
  view.setUint16(32, stride, true); view.setUint16(34, 16, true);
  tag(36, "data"); view.setUint32(40, block.byteLength - 44, true);
  let at = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (const samples of channels) {
      const v = Math.min(1, Math.max(-1, samples[i]));
      view.setInt16(at, Math.round(v * (v < 0 ? 32768 : 32767)), true);
      at += 2;
    }
  }
  return new Blob([block], { type: "audio/wav" });
}

export async function portableReplay(take: FlightTake) {
  let dataURL: string | null = null;
  if (take.audio) {
    const reader = new FileReader();
    dataURL = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(take.audio!);
    });
  }
  const data = JSON.stringify({ ...take, audio: dataURL }).replaceAll("<", "\\u003c");
  return new Blob([
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Meridian · Flight replay</title><style>body{margin:0;background:#080b1a}*{box-sizing:border-box}',
    __REPLAY_CSS__, '</style></head><body><div id="root"></div><script id="take" type="application/json">',
    data, '</script><script>', __REPLAY_JS__.replace(/<\/script/gi, "<\\/script"), '</script></body></html>'
  ], {type: "text/html"});
}
