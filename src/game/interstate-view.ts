import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry,
} from 'three';
import { exitHalfAngle } from './interstate';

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
