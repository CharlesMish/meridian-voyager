import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, SphereGeometry,
} from 'three';
import { coastRadius, exitLimit, supperRadius } from './interstate';

// The lip lies on the scoring circle. Only its interior recedes away
// from the ship, so the aperture meets the posts even on a diagonal.
function makePassage(own: <T extends {dispose():void}>(asset:T)=>T, radius:number, uniforms:ShaderMaterial["uniforms"]) {
  const limit = exitLimit(radius);
  const span = radius * Math.sin(limit);
  const veil = own(new ShaderMaterial({
    uniforms, transparent:true, side:DoubleSide, depthWrite:false, toneMapped:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=(uv-.5)*3.0;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock, aligned;
      varying vec2 p;
      float hash(float n) {return fract(sin(n*47.88)*2389.731);}
      void main(){
        float r=length(p);
        if (r>1.49) discard;
        float a=atan(p.y,p.x);
        float t=clock*.37;
        float w=a+2.7*log(.085+r)+.21*sin(a*3.-t)+t;
        float h=sin(5.*w+2.*cos(2.*w+t+.5*r));
        // Keep the edges at flight height stationary.
        float drift=smoothstep(.025,.38,abs(p.y))*(.011*h+.006*sin(11.*w-2.*t));
        float d=abs(r-1.+drift);
        float inner=smoothstep(.025,.36,r)*(1.-smoothstep(.85,1.13,r));
        float scroll=log(.04+r)*-4.1-1.15*t+.23*sin(3.*w+t);
        float arcs=pow(.5+.5*cos(6.283*scroll),12.);
        float wisps=pow(.5+.5*sin(w*17.+h*1.5+cos(39.*r+t)-2.*t),3.);
        float cloud=.18+.14*h+.10*cos(7.*w-1.1*t)+wisps*.25;
        float bank=.45+.4*cos(a*2.+t*.5)+.15*cos(7.*w+3.*t);
        vec3 ice=vec3(.26,.86,1.), rose=vec3(1.,.35,.35), sun=vec3(1.,.77,.35);
        vec3 hue=mix(ice,rose,smoothstep(.1,.9,bank));
        vec3 ink=vec3(.012,.020,.074)+vec3(.08,.055,.19)*inner;
        ink+=mix(vec3(.12,.1,.5),hue,.54)*cloud*inner*.89;
        ink+=hue*arcs*(.06+.22*wisps)*inner;
        ink+=hue*(.25+cloud)*exp(-d*6.5);
        ink+=sun*(.62+.52*bank)*exp(-d*44.)+vec3(1.,.89,.7)*exp(-d*154.);
        ink+=mix(ice,sun,.5+.5*cos(w*3.))*exp(-abs(r-.94+drift*.6)*110.)*.54;
        ink*=smoothstep(.0,.28,r);
        // Short pearl streaks spiral down the throat. Keep angular cells
        // periodic so the seam doesn't jump as the view turns.
        float spoke=fract((a+.33*log(.3+r)+.11*t)/6.2831853)*187.;
        float seed=hash(floor(spoke));
        float grain=abs(fract(spoke)-.5);
        float glint=abs(fract(log(.16+r)*1.95-t*(.72+.64*seed)+seed*19.)-.5);
        ink+=mix(ice,vec3(1.),seed)*exp(-grain*12.-glint*26.)*inner*(.3+seed*2.);
        ink+=ice*aligned*.1*exp(-d*3.);
        float edge = smoothstep(.015,.50,abs(p.y));
        gl_FragColor=vec4(ink,1.-smoothstep(.998,1.012+.33*edge,r));
      }`
  }));
  const surface = own(new PlaneGeometry(3,3,96,96));
  const pos = surface.getAttribute('position');
  for (let i=0; i<pos.count; i++) {
    const u=pos.getX(i), v=pos.getY(i);
    const angle=u*limit;
    const depth=span*.86*Math.pow(Math.max(0,1-u*u-v*v),2);
    pos.setXYZ(i, radius*Math.sin(angle), 1.15+span*v, -radius*Math.cos(angle)-depth);
  }
  const mouth = new Mesh(surface,veil);
  mouth.renderOrder = -1;
  return mouth;
}

// A low curtain of light follows the same circular arc that scores the flight.
export function makeExit(track: <T extends {dispose():void}>(item:T)=>T, radius: number) {
  const group = new Group();
  const limit = exitLimit(radius);
  const vertices: number[] = [], coords: number[] = [], indices: number[] = [];
  const count = 120;
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const a = (2*u - 1) * limit;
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
  if (radius >= supperRadius) group.add(makePassage(track, radius, light.uniforms));
  group.add(new Mesh(arc, light));
  const beacon = track(new SphereGeometry(0.95, 14, 10));
  const amber = track(new MeshBasicMaterial({color: 0xffe7a1, toneMapped: false}));
  for (const sign of [-1, 1]) {
    const tip = new Mesh(beacon, amber);
    tip.position.set(sign*radius*Math.sin(limit), 1.15, -radius*Math.cos(limit));
    group.add(tip);
  }
  return {group, update(time: number, aligned = false) {
    light.uniforms.clock.value = time;
    light.uniforms.aligned.value = aligned ? 1 : 0;
  }};
}

export function drawExit(ctx: CanvasRenderingContext2D, x: number, y: number, boundary: number, scale: number, thickness: number, aligned = false) {
  const limit = exitLimit(boundary), radius = boundary * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = '#ffbf52';
  ctx.shadowBlur = thickness * 2;
  ctx.lineWidth = thickness;
  ctx.strokeStyle = aligned ? '#fffbe4' : '#ffd286';
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(0, 0, radius, -Math.PI/2 - limit, -Math.PI/2 + limit);
  ctx.stroke();
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.rotate(sign * limit);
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
