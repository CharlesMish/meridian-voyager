import {makeField} from "./pebbles"
import {lamps} from "./signal"
import { makeDiner } from "./diner";
import { takeRadius, isOpenTake, isHighwayTake } from "./interstate";
import { BOUNDS } from "../vendor/meridian-orbit-kit.js";
import { makeExit, makeCoastRing } from "./interstate-view";
import { homeGates, homePreset } from "./home-course";
import { buildNeedleView } from "./needle-view";
import { onboardCamera } from "./onboard";
import * as T from "three";
import type { FlightTake } from "./flight-take";
import { buildRocketHull } from "./rocket-hull";
import { bandTexture, craterTexture } from "./bands";
import { KEY_POS, arpRingMaterial, atmosphereMaterial, crystalGeometry, crystalMaterial, noteRingMaterial } from "./planet-materials";
import dust from "../assets/galactic-dust.webp";
import surface from "../assets/bass-photosphere.webp";

const bodies: Record<string, [number, number[]]> = {
  giant: [0xf2a65a,[2.2,3.4,4.8]], arp: [0x7fd1b9,[2.4,3.7,5.2]],
  chime: [0xc9b8ff,[3,5]], bass: [0xff6b8b,[2.6,4.2]],
};
const shortest = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians));

export function makeFrontReplay(canvas: HTMLCanvasElement, take: FlightTake, size?: {width: number; height:number}) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false});
  renderer.setPixelRatio(size ? 1 : Math.min(devicePixelRatio || 1, 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  scene.background = new T.Color(0x090e20);
  const assets = new Set<{dispose(): void}>();
  function own<A extends {dispose():void}>(a: A) { assets.add(a); return a; }
  if (take.name === "Thread the Needle") scene.add(buildNeedleView(own).group);
  if (take.name === homePreset.name) scene.add(buildNeedleView(own, homeGates).group);
  const exit = isHighwayTake(take.name) ? makeExit(own, takeRadius(take.name, BOUNDS)) : null;
  if (exit) scene.add(exit.group);
  const coast = take.frames[0]?.coast ? makeCoastRing(own) : null;
  if (coast) scene.add(coast.ring);
  const station = isOpenTake(take.name) && take.frames.length ? makeDiner(own) : null;
  if (station) {
    station.group.position.set(take.frames[0].x,0,take.frames[0].z);
    scene.add(station.group);
  }
  let disposed = false;
  const manager = new T.LoadingManager();
  const loaded = new Promise<void>(resolve => { manager.onLoad = resolve; });
  const load = new T.TextureLoader(manager);
  own(load.load(dust, t => { if (!disposed) { t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; scene.background = t; } }));
  const red = own(load.load(surface)); red.colorSpace = T.SRGBColorSpace;
  const maps: Record<string, T.Texture | null> = {
    giant: bandTexture(911, 0.42), arp: bandTexture(377, 0.22), chime: craterTexture(4241), bass: red,
  };
  for (const map of Object.values(maps)) if (map) own(map);
  scene.add(new T.HemisphereLight(0xe6edff, 0x7e6377, 1.65));
  const sun = new T.DirectionalLight(0xffebcc, 2.25); sun.position.copy(KEY_POS); scene.add(sun);
  const camera = new T.PerspectiveCamera(47, 1, 0.1, 1300);
  const ship = new T.Group(); const courier = buildRocketHull(ship, own); ship.scale.setScalar(1.28); scene.add(ship);
  const lightUp=lamps(scene,ship,own)
  const belt=take.frames.some(a=>a.beltTime!=null)?makeField(scene,own):null;
  const sphere = own(new T.SphereGeometry(1, 48, 32));
  const guide = own(new T.RingGeometry(0.937, 1.063, 128));
  const white = new T.Color(0xffffff);
  const bodies3d = take.types.map((type, i) => {
    const [color, rings] = bodies[type] || bodies.chime;
    const radius = take.radii[i] || 1;
    const group = new T.Group();
    const planet = new T.Mesh(sphere, own(new T.MeshStandardMaterial({
      color, map: maps[type], emissive: color, emissiveIntensity: 0.10, roughness: 0.62,
    })));
    planet.position.y = radius * 0.72;
    planet.scale.setScalar(radius);
    group.add(planet);

    const atmosphere = own(atmosphereMaterial());
    atmosphere.uniforms.uColor.value.set(color);
    atmosphere.uniforms.uBody.value = radius;
    atmosphere.uniforms.uFalloff.value = type === "bass" ? 2.6 : 4.2;
    const halo = new T.Mesh(sphere, atmosphere);
    halo.scale.setScalar(type === "bass" ? 1.62 : 1.4);
    planet.add(halo);

    if (type === "arp") {
      const material = own(arpRingMaterial());
      material.uniforms.uBody.value = radius;
      material.uniforms.uColor.value.set(color);
      const belt = new T.Mesh(own(new T.RingGeometry(1.34, 2.08, 160, 4)), material);
      belt.rotation.x = 0.62;
      planet.add(belt);
    }
    if (type === "chime") {
      const material = own(crystalMaterial());
      material.uniforms.uColor.value.set(color).lerp(white, 0.35);
      planet.add(new T.Mesh(own(crystalGeometry()), material));
    }
    for (const factor of rings) {
      const ring = new T.Mesh(guide, own(noteRingMaterial(color, false)));
      ring.scale.setScalar(radius * factor);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      ring.renderOrder = 1;
      group.add(ring);
    }
    scene.add(group);
    return { group, planet };
  });
  const frames = take.frames;
  // Unwrap headings before smoothing the camera. Recorded positions supply headings for older takes.
  const yaw: number[] = [], cameraYaw: number[] = [];
  for (let i=0;i<frames.length;i++) {
    const f=frames[i], a=frames[Math.max(0,i-1)], b=frames[Math.min(i+1,frames.length-1)];
    const angle = Number.isFinite(f.heading) ? f.heading! * Math.PI/180 :
      Math.hypot(b.x-a.x,b.z-a.z)>1e-5 ? Math.atan2(b.z-a.z,b.x-a.x) : (yaw[i-1] ?? 0);
    yaw[i] = i ? yaw[i-1]+shortest(angle-yaw[i-1]) : angle;
    cameraYaw[i] = i ? T.MathUtils.lerp(cameraYaw[i-1],yaw[i],1-Math.exp(-10*(f.time-a.time))) : angle;
  }
  const positions=new Float32Array(frames.length*6), colors=new Float32Array(positions.length);
  const indices:number[]=[];const tint=new T.Color();
  frames.forEach((f,i)=>{
    const dx=-Math.sin(yaw[i])*0.24,dz=Math.cos(yaw[i])*0.24;
    positions.set([f.x+dx,0.85,f.z+dz,f.x-dx,0.85,f.z-dz],i*6);
    tint.set(f.color);tint.toArray(colors,i*6);tint.toArray(colors,i*6+3);
    if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
  });
  const ribbon=own(new T.BufferGeometry());
  ribbon.setAttribute("position",new T.BufferAttribute(positions,3));
  ribbon.setAttribute("color",new T.BufferAttribute(colors,3));ribbon.setIndex(indices);
  scene.add(new T.Mesh(ribbon,own(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}))));
  let seed=32045;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stars=new Float32Array(3600);
  for(let i=0;i<stars.length;i+=3){const z=random()*2-1,a=random()*Math.PI*2,r=580*Math.sqrt(1-z*z);stars.set([r*Math.cos(a),580*z,r*Math.sin(a)],i);}
  const starGeo=own(new T.BufferGeometry());starGeo.setAttribute("position",new T.BufferAttribute(stars,3));scene.add(new T.Points(starGeo,own(new T.PointsMaterial({color:0xe4e9ff,size:1.25,transparent:true,opacity:0.85}))));
  let index=0, tail=0, width=0, height=0;
  return {
    async prepare() {
      await loaded;
      if (!disposed) {
        this.draw(0);
        await renderer.compileAsync(scene,camera);
        this.draw(0);
        renderer.getContext().finish();
      }
    },
    draw(time:number, view: "front" | "onboard" = "front") {
      if(!frames.length)return 0;
      exit?.update(time);
      station?.update(time, false);
      if(time<frames[index].time) index=tail=0;
      while(index+1<frames.length && frames[index+1].time<=time)index++;
      const j=Math.min(index+1,frames.length-1),a=frames[index],b=frames[j];
      if (coast && a.coast) coast.update(a.coast);
      const u=T.MathUtils.clamp((time-a.time)/(b.time-a.time||1),0,1),mix=(x:number,y:number)=>T.MathUtils.lerp(x,y,u);
      const x=mix(a.x,b.x),z=mix(a.z,b.z),angle=mix(yaw[index],yaw[j]);
      ship.position.set(x,1.15,z);ship.rotation.y=Math.PI/2-angle;
      ship.rotation.z=mix(a.bank??0,b.bank??0);
      courier.update(time,Math.hypot(a.x-b.x,a.z-b.z)>.001,!!a.burning,a.steer??0);
      bodies3d.forEach((body,i)=>{const p=a.planets[i],q=b.planets[i]||p;
        if(p)body.group.position.set(mix(p[0],q[0]),0,mix(p[1],q[1]));
        body.planet.rotation.y = time * (0.22 + i * 0.05);});
      while(tail<index && frames[tail].time<time-9)tail++;
      ribbon.setDrawRange(tail*6,(index-tail)*6);
      const w=size?.width ?? canvas.clientWidth,h=size?.height ?? canvas.clientHeight;
      if(w && h && (w!==width||h!==height)){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();width=w;height=h;}
      ship.visible = view !== "onboard";
      if (view === "onboard") {
        onboardCamera(camera,x,z,angle);
      } else {
        if (camera.fov !== 47) { camera.fov=47;camera.updateProjectionMatrix(); }
        const look=angle+T.MathUtils.clamp(shortest(mix(cameraYaw[index],cameraYaw[j])-angle),-0.45,0.45);
        const c=Math.cos(look),s=Math.sin(look);
        camera.position.set(x+11*c-5*s,7.0,z+11*s+5*c);
        // Lift the camera over intervening surfaces during close passes.
        bodies3d.forEach(({group:p},i)=>{
          const r=take.radii[i]||1;
          for(const f of [0.35,0.65,1]){
            const dx=T.MathUtils.lerp(x,camera.position.x,f)-p.position.x,dz=T.MathUtils.lerp(z,camera.position.z,f)-p.position.z;
            const h2=(r+0.4)**2-dx*dx-dz*dz;
            if(h2>0)camera.position.y=Math.max(camera.position.y,1.15+(r*0.72+Math.sqrt(h2)-1.15)/f);
          }
        });
        camera.lookAt(x,2.0,z);
      }
      belt?.(mix(a.beltTime??time,b.beltTime??time),x,z,a.beltTime!=null,camera,angle);
      lightUp(a.hail ? {...a.hail,age:a.hail.age+(time-a.time)}:undefined,camera.aspect);
      renderer.render(scene,camera);return a.notes;
    },
    dispose(){disposed=true;assets.forEach(item=>item.dispose());renderer.dispose();renderer.forceContextLoss();}
  };
}
