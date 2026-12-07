import { onboardCamera } from "./onboard";
import * as T from "three";
import type { FlightTake } from "./flight-take";
import { buildRocketHull } from "./rocket-hull";
import { bandTexture } from "./bands";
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
  let disposed = false;
  const manager = new T.LoadingManager();
  const loaded = new Promise<void>(resolve => { manager.onLoad = resolve; });
  const load = new T.TextureLoader(manager);
  own(load.load(dust, t => { if (!disposed) { t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; scene.background = t; } }));
  const red = own(load.load(surface)); red.colorSpace = T.SRGBColorSpace;
  const stripes = bandTexture(31, 0.4); if (stripes) own(stripes);
  scene.add(new T.HemisphereLight(0xe6edff, 0x7e6377, 1.65));
  const sun = new T.DirectionalLight(0xffebcc, 2.25); sun.position.set(-25,45,32); scene.add(sun);
  const camera = new T.PerspectiveCamera(47, 1, 0.1, 1300);
  const ship = new T.Group(); buildRocketHull(ship, own); ship.scale.setScalar(1.28); scene.add(ship);
  const bodies3d = take.types.map((type, i) => {
    const [color,rings] = bodies[type] || bodies.chime, radius = take.radii[i] || 1;
    const group = new T.Group(), map = type === "bass" ? red : type === "giant" ? stripes : null;
    const planet = new T.Mesh(own(new T.SphereGeometry(radius,40,28)),
      own(new T.MeshStandardMaterial({color,map,emissive:color,emissiveIntensity:0.10,roughness:0.62})));
    planet.position.y = radius * 0.72; group.add(planet);
    if (type === "arp") {
      const belt = new T.Mesh(own(new T.RingGeometry(radius*1.32,radius*1.75,80)),
        own(new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:0.53})));
      belt.rotation.x = 1; planet.add(belt);
    }
    if (type === "chime") planet.add(new T.LineSegments(own(new T.EdgesGeometry(own(new T.IcosahedronGeometry(radius*1.08,1)))),
      own(new T.LineBasicMaterial({color:0xf0e4ff,transparent:true,opacity:0.52}))));
    for (const factor of rings) {
      const ring = new T.Mesh(own(new T.RingGeometry(radius*factor-0.09,radius*factor+0.09,128)),
        own(new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:0.52,depthWrite:false})));
      ring.rotation.x=-Math.PI/2;group.add(ring);
    }
    scene.add(group);return group;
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
      if(time<frames[index].time) index=tail=0;
      while(index+1<frames.length && frames[index+1].time<=time)index++;
      const j=Math.min(index+1,frames.length-1),a=frames[index],b=frames[j];
      const u=T.MathUtils.clamp((time-a.time)/(b.time-a.time||1),0,1),mix=(x:number,y:number)=>T.MathUtils.lerp(x,y,u);
      const x=mix(a.x,b.x),z=mix(a.z,b.z),angle=mix(yaw[index],yaw[j]);
      ship.position.set(x,1.15,z);ship.rotation.y=Math.PI/2-angle;
      bodies3d.forEach((body,i)=>{const p=a.planets[i],q=b.planets[i]||p;
        if(p)body.position.set(mix(p[0],q[0]),0,mix(p[1],q[1]));});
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
        bodies3d.forEach((p,i)=>{
          const r=take.radii[i]||1;
          for(const f of [0.35,0.65,1]){
            const dx=T.MathUtils.lerp(x,camera.position.x,f)-p.position.x,dz=T.MathUtils.lerp(z,camera.position.z,f)-p.position.z;
            const h2=(r+0.4)**2-dx*dx-dz*dz;
            if(h2>0)camera.position.y=Math.max(camera.position.y,1.15+(r*0.72+Math.sqrt(h2)-1.15)/f);
          }
        });
        camera.lookAt(x,2.0,z);
      }
      renderer.render(scene,camera);return a.notes;
    },
    dispose(){disposed=true;assets.forEach(item=>item.dispose());renderer.dispose();renderer.forceContextLoss();}
  };
}
