import { BOUNDS, PLANET_TYPES } from "../vendor/meridian-orbit-kit.js";
import { gates } from "./needle";
type Point = {x: number; z: number};
type Forecast = {points: Point[]; rings: (Point & {planet: number})[]};
type Field = {rocket: Point & {heading: number}; planets: {type: string; radius: number}[]; planetPositions(): Point[]};

export function drawScanner(canvas: HTMLCanvasElement, field: Field, forecast: Forecast, trail: Point[], nextGate: number | null = null, ghost: number[][] = []) {
  const width = canvas.clientWidth;
  const size = Math.round(width * Math.min(devicePixelRatio || 1, 2));
  const ctx = canvas.getContext("2d");
  if (!ctx || !size) return;
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
  const scale = width * 0.46 / BOUNDS, center = width / 2;
  ctx.setTransform(size / width, 0, 0, size / width, 0, 0);
  ctx.clearRect(0, 0, width, width);
  const X = (x: number) => center + x * scale;
  function circle(p: Point, r: number, color: string, fill = false) {
    ctx.beginPath(); ctx.arc(X(p.x), X(p.z), r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.stroke(); }
  }
  function path(points: Point[], color: string, lineWidth: number) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(X(p.x), X(p.z)) : ctx.moveTo(X(p.x), X(p.z)));
    ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.stroke();
  }
  ctx.lineWidth = 1; circle({x:0,z:0}, BOUNDS * scale, "#848ca25c");
  field.planetPositions().forEach((p, i) => {
    const planet = field.planets[i], type = PLANET_TYPES[planet.type];
    circle(p, planet.radius * type.rings.at(-1) * scale, type.color + "60");
    circle(p, Math.max(1.4, planet.radius * scale), type.color, true);
  });
  if (nextGate !== null && ghost.length) {
    ctx.beginPath();
    ghost.forEach(([x,z],i) => i ? ctx.lineTo(X(x),X(z)) : ctx.moveTo(X(x),X(z)));
    ctx.strokeStyle = "#b4c6ff80"; ctx.lineWidth = 1; ctx.stroke();
  }
  path(trail, "#9e85d4ae", 1.35);
  ctx.setLineDash([3,2]); path(forecast.points, "#fff3dc", 1.4); ctx.setLineDash([]);
  forecast.rings.forEach(p => circle(p, 1.5, PLANET_TYPES[field.planets[p.planet].type].color, true));
  if (nextGate !== null) gates.forEach((g,i) => {
    ctx.strokeStyle = i < nextGate ? "#849fb0" : g.color;
    ctx.lineWidth = 2;
    const x = X(g.x), top = X(g.z - g.width), bottom = X(g.z + g.width);
    ctx.beginPath(); ctx.moveTo(x-2,top); ctx.lineTo(x,top); ctx.lineTo(x,bottom); ctx.lineTo(x-2,bottom); ctx.stroke();
  });
  const r = field.rocket; ctx.save(); ctx.translate(X(r.x), X(r.z)); ctx.rotate(r.heading * Math.PI / 180);
  ctx.beginPath(); ctx.moveTo(5,0); ctx.lineTo(-3.5,3); ctx.lineTo(-2,0); ctx.lineTo(-3.5,-3); ctx.closePath();
  ctx.fillStyle = "#fff9e8"; ctx.strokeStyle = "#101526"; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fill(); ctx.restore();
}
