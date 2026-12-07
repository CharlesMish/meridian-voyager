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
