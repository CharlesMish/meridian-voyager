import { Group, BufferGeometry, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, TubeGeometry, CylinderGeometry, CurvePath, LineCurve3, Vector3 } from 'three';
import { gates as needleGates } from './needle.js';

type Gate = { x:number; z:number; width:number; color:string; nx?:number; nz?:number };

export function buildNeedleView(track: <T extends {dispose():void}>(x:T)=>T, gates: Gate[] = needleGates) {
  const group = new Group();
  const frames = gates.map((gate,i) => {
    const frame = new Group();
    group.add(frame);
    frame.position.set(gate.x, 0, gate.z);
    frame.rotation.y = -Math.atan2(gate.nz ?? 0, gate.nx ?? 1);
    const w = gate.width;
    // Upright pylons keep the playable aperture full width at ship height.
    const points = [[-w,0],[-w,5],[-w+2,7.5],[w-2,7.5],[w,5],[w,0]]
      .map(([z,y])=>new Vector3(0,y,z));
    const path = new CurvePath<Vector3>();
    points.slice(1).forEach((v,j)=>path.add(new LineCurve3(points[j],v)));
    const material = track(new MeshBasicMaterial({color:gate.color,toneMapped:false}));
    frame.add(new Mesh(track(new TubeGeometry(path,80,0.22,8,false)),material));
    const mark = track(new LineBasicMaterial({color:gate.color,transparent:true,opacity:0.7}));
    frame.add(new Line(track(new BufferGeometry().setFromPoints([points[0],points.at(-1)!])),mark));
    for(let j=0;j<=i;j++){
      const z=(j-i/2)*1.1;
      frame.add(new Line(track(new BufferGeometry().setFromPoints([new Vector3(0,7.5,z),new Vector3(0,8.8,z)])),mark));
    }
    const posts: Mesh[] = [];
    if (gate.nx !== undefined) {
      const flash = track(new MeshBasicMaterial({color: 0xffead2, toneMapped:false}));
      const cylinder = track(new CylinderGeometry(0.52,0.52,5.0,8));
      for (const side of [-1, 1]) {
        const post = new Mesh(cylinder, flash);
        post.position.set(0,2.5,side * w);
        post.visible = false;
        frame.add(post);
        posts.push(post);
      }
      const chevron = [new Vector3(-1.1,0.16,-1.4), new Vector3(1.3,0.16,0), new Vector3(-1.1,0.16,1.4)];
      frame.add(new Line(track(new BufferGeometry().setFromPoints(chevron)),mark));
    }
    return {frame, material, mark, posts};
  });
  const ghostGeo = track(new BufferGeometry());
  const ghost = new Line(ghostGeo,track(new LineBasicMaterial({color:0xabc1ff,transparent:true,opacity:0.48,depthWrite:false})));
  ghost.visible = false;
  group.add(ghost);
  return {group, setProgress(next:number, missSide = 0) {
    frames.forEach(({frame, material, mark, posts}, i) => {
      material.color.set(i < next ? '#849fb0' : gates[i].color);
      if (!posts.length) return;
      frame.visible = i <= next + 1;
      material.color.multiplyScalar(i === next ? 1 : i > next ? 0.55 : 0.22);
      mark.opacity = i === next ? 0.9 : 0.4;
      posts[0].visible = i === next && missSide === -1;
      posts[1].visible = i === next && missSide === 1;
    });
  }, setGhost(path:number[][]) {
    ghost.visible = path.length > 1;
    ghostGeo.dispose();
    ghostGeo.deleteAttribute("position");
    ghostGeo.setFromPoints(path.map(([x,z])=>new Vector3(x,0.86,z)));
    ghostGeo.computeBoundingSphere();
  }};
}
