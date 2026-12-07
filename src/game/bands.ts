import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
export function bandTexture(seed: number, contrast: number) {
  const w = 512, h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) return null;
  const img = g.createImageData(w, h);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const f = [3 + rnd() * 4, 9 + rnd() * 8, 19 + rnd() * 10];
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x / w) * Math.PI * 2;
      const v = y / h + 0.018 * Math.sin(u * 3 + y * 0.09) + 0.01 * Math.sin(u * 7 + ph[2]);
      const band = 0.5 * Math.sin(v * f[0] * Math.PI + ph[0]) + 0.32 * Math.sin(v * f[1] * Math.PI + ph[1]) + 0.18 * Math.sin(v * f[2] * Math.PI + ph[2]);
      const k = Math.round(255 * Math.min(1, Math.max(0, 1 - contrast * 0.5 + band * contrast * 0.5)));
      const o = (y * w + x) * 4;
      img.data[o] = k;
      img.data[o + 1] = k;
      img.data[o + 2] = k;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  return tex;
}

// The Chime Moon's surface (no image files): pale, softly mottled ground with shallow craters, drawn on
// an equirectangular map with each crater widened towards the poles so it stays round on the sphere.
export function craterTexture(seed: number) {
  const w = 512, h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) return null;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "rgb(214,214,214)";
  g.fillRect(0, 0, w, h);
  // broad mottling: large, faint light and dark patches
  for (let i = 0; i < 70; i++) {
    const y = rnd() * h, lat = (y / h - 0.5) * Math.PI, r = 18 + rnd() * 46, stretch = 1 / Math.max(0.25, Math.cos(lat));
    const x = rnd() * w, tone = rnd() < 0.5 ? "120,120,120" : "255,255,255";
    for (const dx of [-w, 0, w]) {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, `rgba(${tone},0.10)`);
      grad.addColorStop(1, `rgba(${tone},0)`);
      g.save(); g.translate(x + dx, y); g.scale(stretch, 1); g.fillStyle = grad; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  // craters: a darker floor, a lit rim on the upper edge and a soft shadow on the lower
  for (let i = 0; i < 150; i++) {
    const y = 10 + rnd() * (h - 20), lat = (y / h - 0.5) * Math.PI, r = 1.5 + Math.pow(rnd(), 2.6) * 15, stretch = 1 / Math.max(0.3, Math.cos(lat));
    const x = rnd() * w;
    for (const dx of [-w, 0, w]) {
      g.save(); g.translate(x + dx, y); g.scale(stretch, 1);
      const floor = g.createRadialGradient(0, 0, 0, 0, 0, r);
      floor.addColorStop(0, "rgba(90,90,90,0.30)");
      floor.addColorStop(0.75, "rgba(110,110,110,0.20)");
      floor.addColorStop(1, "rgba(110,110,110,0)");
      g.fillStyle = floor; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.lineWidth = Math.max(0.8, r * 0.16);
      g.strokeStyle = "rgba(255,255,255,0.32)"; g.beginPath(); g.arc(0, 0, r * 0.92, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      g.strokeStyle = "rgba(70,70,70,0.22)"; g.beginPath(); g.arc(0, 0, r * 0.92, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
      g.restore();
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  return tex;
}
