import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry,
} from 'three';

// The ring lies on the flight plane, the little foil packet always faces the pilot.
export function makeTreat(own:<T extends {dispose():void}>(item:T)=>T) {
  const group=new Group();
  const label=document.createElement('canvas'); label.width=label.height=256;
  const c=label.getContext('2d')!;
  c.translate(128,128);
  c.rotate(.42);
  const foil=c.createLinearGradient(-38,0,38,0);
  ['#a52159','#ff6383','#ffced5','#ff659d','#cb2553'].forEach((col,i)=>foil.addColorStop(i/4,col));
  c.fillStyle=foil;c.strokeStyle='#ffefbe';c.lineWidth=5;
  c.beginPath();c.roundRect(-38,-111,76,222,9);c.fill();c.stroke();
  c.fillStyle='#fff5d2';
  for(const y of [-98,-82,79,95])c.fillRect(-36,y,72,5);
  c.beginPath();c.arc(0,-5,31,0,Math.PI*2);c.fill();
  c.fillStyle='#b42b52';c.beginPath();c.ellipse(4,-5,16,11,0,0,Math.PI*2);
  c.moveTo(-9,-5);c.lineTo(-20,-15);c.lineTo(-20,5);c.fill();
  c.fillStyle='#fff';c.beginPath();c.arc(11,-8,3,0,Math.PI*2);c.fill();
  const texture=own(new CanvasTexture(label));texture.colorSpace=SRGBColorSpace;
  const stick=new Sprite(own(new SpriteMaterial({map:texture,depthWrite:false,toneMapped:false})));
  group.add(stick);
  for(const width of [.24,.66,1.26]) {
    const ring=new Mesh(own(new TorusGeometry(8.5,width,6,64)),own(new MeshBasicMaterial({
      color:width<.3 ? 0xffb3d8 : 0xff4b89,toneMapped:false,transparent:true,
      opacity:width<.3 ? .98 : .19,depthWrite:false,
    })));
    ring.rotation.x=Math.PI/2;
    group.add(ring);
  }
  return {group,update(packet:{x:number;z:number;r:number}|null,t:number) {
    group.visible=!!packet;
    if(!packet)return;
    group.position.set(packet.x,.15,packet.z);
    group.scale.setScalar(packet.r/8.5);
    stick.scale.setScalar(10.2);
    stick.position.y=2.1+.65*Math.sin(3*t);
    stick.material.rotation=.16*Math.sin(2*t);
  }};
}
