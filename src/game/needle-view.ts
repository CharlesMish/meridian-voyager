import { Group, BufferGeometry, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, TubeGeometry, CurvePath, LineCurve3, Vector3 } from 'three';
import { gates } from './needle.js';

export function buildNeedleView(track: <T extends {dispose():void}>(x:T)=>T) {
  const group = new Group();
  const frames = gates.map((gate,i) => {
    const frame = new Group();
    group.add(frame);
    frame.position.set(gate.x, 0, gate.z);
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
    return material;
  });
  const ghostGeo = track(new BufferGeometry());
  const ghost = new Line(ghostGeo,track(new LineBasicMaterial({color:0xabc1ff,transparent:true,opacity:0.48,depthWrite:false})));
  ghost.visible = false;
  group.add(ghost);
  return {group, setProgress(next:number) {
    frames.forEach((m,i)=>m.color.set(i<next?'#849fb0':gates[i].color));
  }, setGhost(path:number[][]) {
    ghost.visible = path.length > 1;
    ghostGeo.dispose();
    ghostGeo.deleteAttribute("position");
    ghostGeo.setFromPoints(path.map(([x,z])=>new Vector3(x,0.86,z)));
    ghostGeo.computeBoundingSphere();
  }};
}
