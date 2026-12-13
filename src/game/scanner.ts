import { PLANET_TYPES } from "../vendor/meridian-orbit-kit.js";
import { coastRadius } from "./interstate";
import { drawExit, drawCoastRing } from "./interstate-view";
import { gates } from "./needle";
import { homeGates, gatePost, type HomeRun } from "./home-course";
type Point = {x: number; z: number};
type Forecast = {cleanBreak:boolean; end: string | null; points: Point[]; rings: (Point & {planet: number})[]};
type Field = {bounds:number; interstate: {extra:number;phase:string;snack?:Point & {r:number}|null;treat?:boolean} | null; pad:Point; rocket: Point & {heading: number}; planets: {type: string; radius: number}[]; planetPositions(): Point[]};

export function drawScanner(canvas: HTMLCanvasElement, field: Field, forecast: Forecast, trail: Point[], nextGate: number | null = null, ghost: number[][] = [], home: HomeRun | null = null, time = 0, rejoin = false) {
  const width = canvas.clientWidth;
  const size = Math.round(width * Math.min(devicePixelRatio || 1, 2));
  const ctx = canvas.getContext("2d");
  if (!ctx || !size) return;
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
  const scale = width * 0.46 / field.bounds, center = width / 2;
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
  ctx.lineWidth = 1; circle({x:0,z:0}, field.bounds * scale, "#848ca25c");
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
  if (field.interstate?.extra) {
    drawCoastRing(ctx, center, center, scale, field.interstate.phase, forecast.cleanBreak);
    // Mark the outbound intersection of the dotted path and the mint ring.
    const path = forecast.points;
    for (let i=1; i<path.length; i++) {
      const a=path[i-1], b=path[i], r=Math.hypot(a.x,a.z), R=Math.hypot(b.x,b.z);
      if (r>coastRadius || R<=coastRadius) continue;
      const u=(coastRadius-r)/(R-r);
      ctx.save();
      ctx.translate(X(a.x+(b.x-a.x)*u),X(a.z+(b.z-a.z)*u));ctx.rotate(Math.PI/4);
      ctx.fillStyle='#091926';ctx.fillRect(-3,-3,6,6);
      ctx.strokeStyle='#9bffe3';ctx.lineWidth=1.6;ctx.strokeRect(-3,-3,6,6);ctx.restore();
      break;
    }
    circle(field.pad,3.7,"#ffd897");
    circle(field.pad,1.45,"#ffd897",true);
  }
  path(trail, "#9e85d4ae", 1.35);
  ctx.setLineDash([3,2]); path(forecast.points, "#fff3dc", 1.4); ctx.setLineDash([]);
  forecast.rings.forEach(p => circle(p, 1.5, PLANET_TYPES[field.planets[p.planet].type].color, true));
  if (rejoin && forecast.rings.length) circle(forecast.rings[0], 4.2, "#c5fff4");
  if (nextGate !== null) gates.forEach((g,i) => {
    ctx.strokeStyle = i < nextGate ? "#849fb0" : g.color;
    ctx.lineWidth = 2;
    const x = X(g.x), top = X(g.z - g.width), bottom = X(g.z + g.width);
    ctx.beginPath(); ctx.moveTo(x-2,top); ctx.lineTo(x,top); ctx.lineTo(x,bottom); ctx.lineTo(x-2,bottom); ctx.stroke();
  });
  if (home) {
    for (let i = Math.min(home.next + 1, homeGates.length - 1); i >= home.next; i--) {
      const gate = homeGates[i], active = i === home.next;
      const left = gatePost(gate, -1), right = gatePost(gate, 1);
      ctx.save();
      ctx.globalAlpha = active ? 1 : 0.68;
      if (!active) ctx.setLineDash([2, 2]);
      path([left, right], gate.color, active ? 2.6 : 1.5);
      ctx.setLineDash([]);
      const miss = active && home.recentMiss(time);
      for (const [j, post] of [left, right].entries()) {
        const flash = miss && miss.side === (j === 0 ? -1 : 1);
        circle(post, flash ? 4 : 1.7, flash ? "#fff7e3" : gate.color, true);
      }
      // A small arrow shows the accepted direction independent of camera heading.
      ctx.translate(X(gate.x), X(gate.z)); ctx.rotate(Math.atan2(gate.nz, gate.nx));
      ctx.beginPath(); ctx.moveTo(-2,-2.5); ctx.lineTo(3,0); ctx.lineTo(-2,2.5);
      ctx.strokeStyle = gate.color; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      ctx.font = "bold 11px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.lineWidth = 3; ctx.strokeStyle = "#101526"; ctx.fillStyle = gate.color;
      ctx.strokeText(String(i+1), X(left.x), X(left.z)-3);
      ctx.fillText(String(i+1), X(left.x), X(left.z)-3);
    }
  }
  if (field.interstate) {
    const packet=field.interstate.snack;
    if (packet && !field.interstate.treat) {
      ctx.save();ctx.translate(X(packet.x),X(packet.z));ctx.rotate(Math.PI/4);
      ctx.fillStyle="#ff729e";ctx.fillRect(-3.1,-3.1,6.2,6.2);
      ctx.lineWidth=1;ctx.strokeStyle="#fff4c6";ctx.strokeRect(-3,-3,6,6);ctx.restore();
    }
    const aligned = forecast.end === "escaped";
    drawExit(ctx, center, center, field.bounds, scale, Math.max(2, width * .017), aligned);
    if (aligned || forecast.end === "lost") {
      circle(forecast.points.at(-1)!, 3.2, aligned ? "#fffce8" : "#ff9a86", true);
    }
  }
  const r = field.rocket; ctx.save(); ctx.translate(X(r.x), X(r.z)); ctx.rotate(r.heading * Math.PI / 180);
  ctx.beginPath(); ctx.moveTo(5,0); ctx.lineTo(-3.5,3); ctx.lineTo(-2,0); ctx.lineTo(-3.5,-3); ctx.closePath();
  ctx.fillStyle = "#fff9e8"; ctx.strokeStyle = "#101526"; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fill(); ctx.restore();
}
