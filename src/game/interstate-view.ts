import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, RingGeometry, ShaderMaterial, SphereGeometry,
} from 'three';
import { coastRadius, exitHalfAngle } from './interstate';

// A low curtain of light follows the same circular arc that scores the flight.
export function makeExit(track: <T extends {dispose():void}>(item:T)=>T, radius: number) {
  const group = new Group();
  const vertices: number[] = [], coords: number[] = [], indices: number[] = [];
  const count = 120;
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const a = (2*u - 1) * exitHalfAngle;
    for (const y of [-5, 24]) {
      vertices.push(radius * Math.sin(a), y, -radius * Math.cos(a));
      coords.push(u, y);
    }
    const j = 2*i;
    if (i < count) indices.push(j, j+1, j+2, j+2, j+1, j+3);
  }
  const arc = track(new BufferGeometry());
  arc.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  arc.setAttribute('uv', new Float32BufferAttribute(coords, 2));
  arc.setIndex(indices);
  const light = track(new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
    blending: AdditiveBlending, uniforms: { clock: {value:0}, aligned: {value:0} },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float clock, aligned;
      void main() {
        float u = v.x;
        float y = v.y - 0.7;
        float side = min(u, 1.-u);
        float ray = sin(153.*u + sin(42.*u - clock*.9)*2. + clock);
        float h = 5. + sin(29.*u + clock) + 2.*sin(17.*u - clock*.65) + ray;
        float glow = exp(-abs(y)*.53) * .65 + exp(-abs(y)*3.1);
        float edge = exp(-side*64.) * exp(-abs(y)*.1);
        float wave = exp(-abs(y - 0.48*sin(12.*u-clock) - 1.25)*6.);
        float veil = exp(-abs(y) / h) * (.21 + .12*ray) * smoothstep(-2., 1., y);
        float spark = pow(max(0., cos(30.*side + clock*2.)), 14.);
        float intensity = glow + edge + veil + wave * (.16 + .44*spark);
        intensity *= smoothstep(-5., -2., v.y) * (1.-smoothstep(12.,24.,v.y));
        vec3 gold = mix(vec3(1.,.54,.16), vec3(1.,.9,.55), min(1., glow*.55 + aligned*.48));
        gl_FragColor = vec4(gold, min(1., intensity * (1. + aligned*.55)));
      }`,
  }));
  group.add(new Mesh(arc, light));
  const beacon = track(new SphereGeometry(0.95, 14, 10));
  const amber = track(new MeshBasicMaterial({color: 0xffe7a1, toneMapped: false}));
  for (const sign of [-1, 1]) {
    const tip = new Mesh(beacon, amber);
    tip.position.set(sign*radius*Math.sin(exitHalfAngle), 0.7, -radius*Math.cos(exitHalfAngle));
    group.add(tip);
  }
  return {group, update(time: number, aligned = false) {
    light.uniforms.clock.value = time;
    light.uniforms.aligned.value = aligned ? 1 : 0;
  }};
}

export function drawExit(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, thickness: number, aligned = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = '#ffbf52';
  ctx.shadowBlur = thickness * 2;
  ctx.lineWidth = thickness;
  ctx.strokeStyle = aligned ? '#fffbe4' : '#ffd286';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, radius, -Math.PI/2 - exitHalfAngle, -Math.PI/2 + exitHalfAngle);
  ctx.stroke();
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.rotate(sign * exitHalfAngle);
    ctx.beginPath();
    ctx.moveTo(0, -radius + thickness * 1.25);
    ctx.lineTo(0, -radius - thickness * 0.7);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// The world, scanner and exported chart all share the same commitment line.
// A broken dash pattern keeps it distinct from the solid musical rings.
export function makeCoastRing(track: <T extends {dispose():void}>(item:T)=>T) {
  const geometry = track(new RingGeometry(coastRadius-2.2, coastRadius+2.2, 384));
  const light = track(new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
    blending: AdditiveBlending,
    uniforms: { radius: {value:coastRadius}, lit:{value:0}, spent:{value:0} },
    vertexShader: `
      varying vec2 loc;
      void main() {
        loc = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 loc;
      uniform float radius, lit, spent;
      void main() {
        float dist = abs(length(loc)-radius);
        float theta = atan(loc.y,loc.x);
        float dashes = smoothstep(-.24,.14,cos(96.*theta)+.16);
        float notches = smoothstep(.991,.9995,cos(24.*theta));
        float width = max(.17, fwidth(dist)*.8);
        float core = 1.-smoothstep(0.,width*1.6,dist);
        float ink = core*(.08+.78*dashes) + .24*exp(-2.*dist) + notches*exp(-dist*.8);
        float power = (.63+.56*lit-.28*spent)*(1.-smoothstep(1.2,2.2,dist));
        vec3 color = mix(vec3(.31,1.,.83),vec3(.63,.70,.85),spent);
        gl_FragColor = vec4(color, min(1., ink*power));
      }`,
  }));
  const ring = new Mesh(geometry, light);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = .12;
  return { ring, update(phase:string, aligned=false) {
    light.uniforms.lit.value = phase === 'coast' || aligned ? 1 : 0;
    light.uniforms.spent.value = phase === 'steered' || phase === 'boosted' ? 1 : 0;
  }};
}

export function drawCoastRing(ctx: CanvasRenderingContext2D, x:number, y:number, scale:number,
  phase:string, aligned=false, weight=1) {
  const r = coastRadius*scale;
  const spent = phase === 'steered' || phase === 'boosted';
  const bright = phase === 'coast' || aligned;
  ctx.save();
  ctx.lineWidth = (bright ? 1.7 : 1.1)*weight;
  ctx.strokeStyle = spent ? '#a8b0cb80' : bright ? '#9effe8' : '#7fe9cfc9';
  ctx.setLineDash([.135*r,.06135*r]);
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.stroke();
  ctx.restore();
}
