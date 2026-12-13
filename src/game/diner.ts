import type { closingFrame } from "./closing";
import {makeCourier,type Visit} from "./courier";
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CatmullRomCurve3, CanvasTexture, Color, ConeGeometry,
  CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry,
  Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SphereGeometry, Sprite, SpriteMaterial,
  SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { suppers } from './interstate';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Own = <T extends {dispose(): void}>(resource: T) => T;
const tau = Math.PI * 2;

// The station lives entirely in the renderer. The mass, rings, audio and
// predictions in the flight kit still belong to the same four bodies.
export function makeDiner(own: Own) {
  const group = new Group();
  let seed = 807;
  function rand() { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed / 4294967296; }

  // Bake the tiny architectural parts and the rock into one coloured mesh.
  // Lighting is local to the station and doesn't change any planet materials.
  const xyz: number[] = [], rgb: number[] = [];
  const light = new Vector3(.42,.82,.39).normalize();
  const vertex = new Vector3(), normal = new Vector3();
  function add(g: BufferGeometry, color: number, x: number,y: number,z: number, lit = true) {
    const c = new Color(color), pos = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let k = 0; k < (g.index?.count ?? pos.count); k++) {
      const j = g.index ? g.index.getX(k) : k;
      vertex.fromBufferAttribute(pos,j);
      const l = lit ? .35 + .8 * Math.max(0,normal.fromBufferAttribute(n,j).dot(light)) : 1;
      xyz.push(x+vertex.x,y+vertex.y,z+vertex.z);
      rgb.push(c.r*l,c.g*l,c.b*l);
    }
    g.dispose();
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=0,lit=true) {
    add(r ? new RoundedBoxGeometry(w,h,d,2,r) : new BoxGeometry(w,h,d),c,x,y,z,lit);
  }
  function bulb(x:number,y:number,z:number,w:number,h:number,d:number,c:number,lit=false) {
    add(new SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z,lit);
  }
  function disc(x:number,y:number,z:number,r:number,h:number,c:number) {
    add(new CylinderGeometry(r,r,h,40),c,x,y,z);
  }
  function tube(x:number,y:number,z:number,r:number,s:number,c:number,a=tau,start=0) {
    add(new TorusGeometry(r,s,6,Math.max(6,Math.ceil(a*10)),a).rotateZ(start).rotateX(-Math.PI/2),c,x,y,z,false);
  }
  function rod(x:number,y:number,z:number,X:number,Y:number,Z:number,r:number,c:number) {
    const v = new Vector3(X-x,Y-y,Z-z);
    const g = new CylinderGeometry(r,r,v.length(),8);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),v.normalize()));
    add(g,c,(x+X)/2,(y+Y)/2,(z+Z)/2);
  }
  function canvas(w:number,h:number,paint:(p:CanvasRenderingContext2D)=>void) {
    const el = document.createElement('canvas'); el.width=w; el.height=h;
    paint(el.getContext('2d')!);
    const tex = own(new CanvasTexture(el)); tex.colorSpace=SRGBColorSpace; tex.anisotropy=4;
    return tex;
  }
  const bloom = canvas(128,128,p=>{
    const g=p.createRadialGradient(64,64,0,64,64,64);
    for (const [n,a] of [[0,1],[.15,.55],[.4,.16],[.75,.025],[1,0]]) g.addColorStop(n,'rgba(255,255,255,'+a+')');
    p.fillStyle=g; p.fillRect(0,0,128,128);
  });
  function glow(x:number,y:number,z:number,w:number,h:number,color:number,opacity:number) {
    const light = new Sprite(own(new SpriteMaterial({map:bloom,transparent:true,blending:AdditiveBlending,
      depthWrite:false,color,opacity,toneMapped:false})));
    light.scale.set(w,h,1); light.position.set(x,y,z); group.add(light);
    return light;
  }
  const dark=0x22243c, chrome=0xadb0c2, red=0xfe4d54, mint=0x70fff1, cream=0xffe5b3;
  // Fractured basalt. The sunward and neon-lit faces have different palettes.
  const cx=-5, cz=-.2, count=26;
  const section = [[0,-.37],[.77,-.37],[.98,-.60],[1,-1.54],[.85,-2.39],[.68,-3.74],[.44,-4.6],[.22,-5.54],[0,-6]];
  const hull = section.map(([r,y],j) => Array.from({length:count},(_,i)=>{
    const a=(i+rand()*.42+j*.32)*tau/count, d=r*(.91+rand()*.18);
    return new Vector3(cx+Math.cos(a)*d*10.25+(j>4?(j-4)*.36:0), y-(j>1?rand()*.88:0), cz+Math.sin(a)*d*5.25);
  }));
  function face(a:Vector3,b:Vector3,c:Vector3,j:number) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const shade = .07 + rand()*.28 + Math.max(0,n.dot(light))*.75;
    const base=new Color(j<2?0x787087:0x524d73).multiplyScalar(shade);
    if (j<=3) base.lerp(new Color(a.x<-3?0xbf5851:0x34777a),rand()*.42/(j+.5));
    for(const p of [a,b,c]) {xyz.push(p.x,p.y,p.z);rgb.push(base.r,base.g,base.b);}
  }
  for(let j=0;j<hull.length-1;j++) for(let i=0;i<count;i++){
    const k=(i+1)%count;
    face(hull[j][i],hull[j][k],hull[j+1][i],j);
    face(hull[j+1][i],hull[j][k],hull[j+1][k],j);
  }
  for(let i=0;i<210;i++){
    const a=rand()*tau, s=.08+rand()**3*.77, r=.8+rand()*.19;
    const x=cx+10*r*Math.cos(a), z=cz+5.1*r*Math.sin(a);
    if(Math.abs(x)<2.8 && z>0) continue;
    add(new IcosahedronGeometry(s,0).scale(1.1,.46+rand()*.62,.82).rotateY(a),[0x6a607b,0x413959,0x645773,0x827083][i%4],x,-.53-rand()*.35,z);
  }
  // Rounded chrome shell, pink racing stripes and glowing shoebox windows.
  const X=-7.9;
  box(X,-.20,-.3,10.15,.43,5.65,dark,.20);
  box(X,.055,-.3,9.96,.10,5.55,0x8c8594,.04);
  box(X,.52,-.54,9.34,.85,4.24,0x547581,.26);
  for (const y of [.25,.4,.55,.7,.85]) box(X,y,-.54,9.38,.055,4.29,y===.7?mint:chrome,.02,false);
  box(X,.95,-.54,9.56,.14,4.46,0xff8164,.055,false);
  const windowStart=rgb.length;
  box(X,1.77,-.72,9.1,1.55,3.85,0xf0814b,.13,false);
  box(X,1.63,-.6,8.96,1.20,3.81,0xffbb68,0,false);
  const windowEnd=rgb.length;
  box(X,1.16,-.38,8.92,.35,3.51,0x93434d);
  for (let i=0;i<=8;i++) {
    const x=-12.48+1.144*i;
    box(x,1.76,1.54,.09,1.57,.12,dark);
    box(x+.016,1.76,1.615,.037,1.57,.035,cream);
    if (i%2===0 || i===7) continue;
    rod(x,2.44,1.36,x,2.1,1.36,.017,dark);
    bulb(x,2.09,1.38,.18,.097,.18,0xfffaab);
    glow(x,2.09,1.75,1.27,.93,0xffb036,.6);
  }
  for(let i=0;i<3;i++) {
    const x=-11.38+i*2.285;
    for(const dx of [-.78,.78]) box(x+dx,1.21,1.42,.33,.52,.22,0xa63144,.1);
    box(x,1.16,1.44,.98,.061,.2,cream);
    box(x,1.08,1.44,.075,.18,.1,dark);
    box(x-.11,1.28,1.45,.085,.185,.085,0x9f3536);
    box(x+.04,1.26,1.45,.086,.14,.085,0xf9ecd6);
  }
  for(let i=0;i<4;i++) box(-3.33,1.75,1.54-i*1.34,.10,1.63,.095,dark);
  box(X,2.26,1.55,9.3,.065,.095,0x704152);
  const door=-5.02;
  box(door,1.27,1.7,1.2,2.4,.18,0x28344c);
  box(door,1.27,1.82,1,2.26,.08,0x56a8a9);
  box(door,1.59,1.88,.77,1.38,.04,0xffdf8c,.018,false);
  box(door+.37,1,1.96,.045,.42,.08,dark);
  for(let i=0;i<3;i++) box(door,-.12*i,2.57+.32*i,2.15,.15,.37,chrome);
  box(X,2.57,-.53,10.1,.35,5.04,0x36324c,.16);
  box(X,2.58,-.53,10.14,.08,5.08,mint,.036,false);
  box(X,2.86,-.53,10.33,.29,5.28,0xc43847,.14);
  box(X,2.91,-.53,10.36,.083,5.32,0xff836b,.04,false);
  box(X,3.13,-.53,9.90,.35,4.99,0x6596a0,.17);
  box(X,3.30,-.53,9.83,.11,4.93,0xfee3aa,.05);
  for(let i=0;i<=28;i++) bulb(-12.72+.345*i,2.78,2.112,.044,.043,.046,cream);
  glow(X,2.55,2.15,12,.58,0x38ffef,.65);
  glow(X,1.33,2.17,12,3.8,0xff7733,.36);
  glow(X,2.88,2.24,13,.86,0xff403b,.65);
  // Roof pylon with a hand-lettered two-colour neon fascia.
  for(const x of [-10.7,-6.7]) rod(x,3.25,0,x,5.35,0,.067,dark);
  box(-8.7,4.62,0,7.37,2.03,.38,0x481f38,.18);
  function fascia(closed:boolean) { return canvas(1536,448,p=>{
    p.lineCap='round';p.lineJoin='round';
    function tube(path:Path2D,c:string,w:number) {
      for(const [blur,width,color] of [[49,w*2,c],[21,w,c],[5,w*.53,'#fffbdb']] as const){
        p.shadowColor=c;p.shadowBlur=blur;p.lineWidth=width;p.strokeStyle=color;p.stroke(path);
      }
      p.shadowBlur=0;
    }
    const back=new Path2D(); back.roundRect(9,21,1518,406,79);
    p.fillStyle='#1d2034';p.fill(back);
    const rim=new Path2D();rim.roundRect(34,40,1468,366,57);tube(rim,'#00d8cd',10);
    if (closed) {
      // Crescent and hand-bent neon tubes on the same pylon as DINER.
      tube(new Path2D('M193 112 C90 113 76 286 196 321 Q285 339 321 236 C238 282 142 204 193 112Z M289 111 V179 M255 145 H323'),'#ffe093',11);
      tube(new Path2D('M491 157 C467 104 368 122 368 222 S463 343 491 289 M558 133 V316 H659 M778 128 C691 128 691 319 778 319 C864 319 864 128 778 128 M1027 151 C974 101 892 141 916 192 C930 220 1038 218 1034 270 C1031 324 953 334 913 296 M1219 133 H1105 V316 H1219 M1110 219 H1204 M1294 316 V133 H1336 C1448 133 1448 316 1336 316Z'),'#ff5570',14);
      return;
    }
    const letters=new Path2D('M429 316 V133 H468 C578 133 578 316 468 316 Z M636 133 V316 M743 316 V133 L865 316 V133 M1084 133 H975 V316 H1084 M979 221 H1069 M1190 316 V133 H1261 C1349 133 1349 229 1261 229 H1190 M1251 229 L1329 316');
    tube(letters,'#ff344b',17);
    tube(new Path2D('M113 215 H283 Q273 302 231 302 H164 Q119 302 113 215 M280 230 C348 205 345 279 272 277 M99 325 H300 M170 177 C205 155 141 134 176 103 M226 177 C261 155 197 134 232 103'),'#ff9c32',10);
  }); }
  const neon=fascia(false);
  let closedNeon:CanvasTexture|undefined;
  const signMat=own(new MeshBasicMaterial({map:neon,transparent:true,toneMapped:false}));
  const sign=new Mesh(own(new PlaneGeometry(7.44,2.18)),signMat);
  sign.position.set(-8.7,4.62,.202); group.add(sign);
  const pink=glow(-8.25,4.52,.42,10,3.9,0xff274f,.32);
  // A radio mast and a highway shield beside the landing apron.
  rod(-4.32,3,-1,-4.32,5.67,-1,.036,chrome);
  for(let i=0;i<3;i++) rod(-4.9+i*.11,4.2+i*.4,-1,-3.74-i*.11,4.2+i*.4,-1,.026,chrome);
  bulb(-4.32,5.69,-1,.065,.065,.065,red);
  const beacon=glow(-4.32,5.69,-.95,.83,.83,red,.75);
  const shield=canvas(384,432,p=>{
    const badge=new Path2D('M24 45 Q105 74 192 27 Q276 74 360 45 Q406 320 192 410 Q-22 320 24 45');
    p.save();p.clip(badge);p.fillStyle='#193256';p.fillRect(0,0,384,432);
    p.fillStyle='#f14248';p.fillRect(0,0,384,142);p.restore();
    p.strokeStyle='#fff3cf';p.lineWidth=13;p.stroke(badge);
    p.textAlign='center';p.fillStyle='#fff4d3';p.font='bold 40px sans-serif';p.fillText('INTERSTATE',192,119);
    p.font='bold 242px sans-serif';p.fillText('8',192,340);
  });
  rod(-1.1,-.45,-3.27,-1.1,3.38,-3.27,.069,chrome);
  rod(-1.13,.52,-3.27,-2.26,-.44,-3.27,.04,chrome);
  const badge=new Mesh(own(new PlaneGeometry(1.7,1.91)),own(new MeshBasicMaterial({map:shield,alphaTest:.4,toneMapped:false,side:DoubleSide})));
  badge.position.set(-1.1,3.4,-3.17);badge.rotation.y=.18;group.add(badge);
  // A small lit OPEN placard behind the door glass. It goes dark at last call.
  const placard=new Mesh(own(new PlaneGeometry(.57,.214)),own(new MeshBasicMaterial({
    map:canvas(320,120,p=>{
      p.fillStyle='#1c2036';p.beginPath();p.roundRect(1,1,318,118,25);p.fill();
      p.strokeStyle='#a2fff1';p.lineWidth=5;p.beginPath();p.roundRect(8,8,304,104,21);p.stroke();
      p.textAlign='center';p.font='bold 78px sans-serif';p.fillStyle='#fffad5';p.shadowColor='#ff3467';p.shadowBlur=12;
      p.fillText('OPEN',160,88);
    }),toneMapped:false,transparent:true,
  })));
  placard.position.set(door,1.86,1.906);
  group.add(placard);
  // Clementine, watching the launch from the end of the counter.
  // Separate the pieces that move, keeping one draw call per moving part.
  const cat = new Group(), meal = new Group(), head = new Group(), eyes = new Group();
  group.add(cat,meal);cat.add(head);head.add(eyes);
  cat.position.set(-4.03,1.0,1.98);
  head.position.set(0,.6,0);
  eyes.position.set(0,.025,0);
  function part(parent: Group, start:number) {
    const g=own(new BufferGeometry());
    g.setAttribute('position',new Float32BufferAttribute(xyz.splice(start),3));
    g.setAttribute('color',new Float32BufferAttribute(rgb.splice(start),3));
    parent.add(new Mesh(g,own(new MeshBasicMaterial({vertexColors:true,toneMapped:false,side:DoubleSide}))));
  }
  const ginger=0xebb37f, marmalade=0xb97647, white=0xfffaf0, pinkEar=0xf9b1a4, chocolate=0x382036;
  const offset=xyz.length;
  function soft(x:number,y:number,z:number,w:number,h:number,d:number,c:number,lit=true,tilt=0) {
    add(new SphereGeometry(1,24,16).scale(w,h,d).rotateZ(tilt),c,x,y,z,lit);
  }
  function stroke(points:number[][],width:number,col:number) {
    const path=new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(x,y,z)));
    add(new TubeGeometry(path,14,width,6),col,0,0,0,false);
  }
  const jacket=new Group(), haunch=new Group();
  group.add(jacket);cat.add(haunch);
  jacket.position.set(-4.17,1.003,2.037);
  // Folded flight jacket with a ribbed cuff and a line of gold topstitching.
  box(0,.035,0,1.026,.086,.747,0x432e5b,.041);
  box(-.012,.078,0,1.02,.065,.728,0x694771,.032);
  box(-.19,.047,.361,.411,.073,.069,0x373555,.031);
  for(let i=0;i<10;i++)box(-.358+i*.037,.048,.395,.01,.053,.007,0x685879);
  for(let i=0;i<13;i++)box(.046+i*.034,.08,.365,.018,.006,.005,0xffc986,0,false);
  part(jacket,offset);
  soft(0,.239,-.03,.247,.298,.21,ginger);
  part(haunch,offset);
  // Her white bib wraps around both shoulders, leaving a buff saddle behind.
  soft(0,.243,.084,.223,.236,.137,white);
  for(const s of [-1,1]) {
    soft(s*.169,.183,.106,.069,.15,.081,white,true,s*.062);
    soft(s*.167,.083,.157,.065,.08,.067,white);
    for(const i of [-1,0,1]) soft(s*.167+i*.049,.044,.193,.044,.049,.069-i*i*.014,white);
    for(const i of [-1,1])soft(s*.167+i*.024,.032,.249,.003,.016,.005,0xd79d68);
  }
  add(new CylinderGeometry(.219,.217,.053,44),0x078886,0,.376,0);
  for (const y of [.349,.401]) tube(0,y,0,.217,.006,0x4fe0c8);
  add(new TorusGeometry(.021,.005,8,24),0xad612a,0,.346,.222);
  soft(0,.307,.224,.047,.047,.036,0xffb430);
  soft(0,.302,.224,.05,.005,.039,0xf49721);
  soft(-.012,.324,.257,.012,.007,.005,0xfff6bb,false);
  soft(0,.291,.258,.007,.007,.003,0x6d372e,false);
  part(cat,offset);
  // Move the tail from its base, leaving its mittens on the counter.
  const swish=new Group();
  swish.position.set(-.192,.092,.005);cat.add(swish);
  const tail = new CatmullRomCurve3([[0,0,0],[-.19,.012,.06],[-.321,.103,.085],[-.337,.257,.052],[-.305,.364,.046],[-.327,.435,.04]].map(([x,y,z])=>new Vector3(x,y,z)));
  const fur = new TubeGeometry(tail,48,.073,16);
  for (let i=0; i<48; i++) {
    const segment = new BufferGeometry();
    const start = i*16*6;
    segment.setAttribute('position', fur.getAttribute('position'));
    segment.setAttribute('normal', fur.getAttribute('normal'));
    segment.setIndex(Array.from(fur.index!.array.slice(start,start+16*6)));
    add(segment, i>=38 ? white : (i+3)%13>=9 ? marmalade : ginger,0,0,0);
  }
  fur.dispose();
  const tip=tail.getPoint(1);
  soft(tip.x,tip.y,tip.z,.073,.073,.073,white);
  part(swish,offset);
  // Rounded shells with inset pink velvet and little cream tufts.
  const ears=[-1,1].map(s=>{
    const ear=new Group();ear.position.set(.191*s,.143,-.04);head.add(ear);
    function shell(r:number,h:number,z:number,c:number) {
      const g=new SphereGeometry(1,28,20), p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=(p.getY(i)+1)*.5, taper=1.49-1.28*u;
        p.setXYZ(i,p.getX(i)*r*taper+s*.076*u, u*h-.052,z+p.getZ(i)*r*.65*taper);
      }
      g.computeVertexNormals();add(g,c,0,0,0,c!==pinkEar);
    }
    shell(.133,.295,0,ginger);shell(.091,.252,.046,pinkEar);
    for(let i=0;i<3;i++)soft(.076*s,.048+i*.014,.077,.009,.042,.008,white,true,s*(.47+i*.28));
    part(ear,offset);return ear;
  });
  // Paint the blaze and tabby stripes directly on the curved face so the
  // markings follow her cheeks when she tips her head or leans into the bowl.
  const faceGeo=new SphereGeometry(1,112,76), fp=faceGeo.attributes.position;
  const faceColors:number[]=[];
  const rim=new Color(0xffdfac), orange=new Color(ginger), stripe=new Color(marmalade), bib=new Color(white), blush=new Color(0xffac98);
  for(let i=0;i<fp.count;i++){
    const x=fp.getX(i),y=fp.getY(i),z=fp.getZ(i),a=Math.abs(x);
    const cheek=1+.087*Math.exp(-((y+.29)**2)/.085);
    fp.setXYZ(i,.317*x*cheek,.257*y,.254*z);
    const c=orange.clone();
    const blend=(v:number)=>Math.max(0,Math.min(1,v));
    // Two fine, tapered stripes on either side of a slightly crooked blaze.
    const brow=Math.abs(x-.021*Math.sin(6*y));
    const m=Math.min(...[0,1].map(j=>{
      const t=blend((y-.37-.13*j)/(.63-.13*j));
      const center=.12+.205*j-(.052+.064*j)*t;
      return (Math.abs(brow-center)-(.039+.012*j)*Math.sin(t*2.55))*22+Math.max(0,.37+.13*j-y)*10;
    }));
    const tabby=Math.min(...[0,1].map(j=>
      (Math.abs(y-.14+j*.16-(a-.61)*(.42-j*.2))-.075*(a-.53)*2.9)*24+Math.max(0,.61-a)*9));
    c.lerp(stripe,.78*blend(.5-Math.min(m,tabby)));
    // The white on the sides of her face starts just under her eyes.
    const jaw=-.15+.14*a-.23*Math.max(0,-z);
    c.lerp(bib,blend((jaw-y)*10+.5));
    if(z>0){
      const b=.045+.12*blend((.6-y)*1.8)+.11*Math.max(0,.2-y);
      c.lerp(bib,blend((b-brow)*21+.5)*blend((.7-y)*6));
      c.lerp(blush,.53*Math.exp(-((a-.644)**2*61+(y+.195)**2*95)));
    }
    const key=.53+.55*Math.max(0,.12*x+.77*y+.58*z);
    c.multiplyScalar(key);
    c.lerp(rim,.36*Math.max(0,y-x*.3)**6);
    faceColors.push(c.r,c.g,c.b);
  }
  faceGeo.setAttribute('color',new Float32BufferAttribute(faceColors,3));
  head.add(new Mesh(own(faceGeo),own(new MeshBasicMaterial({vertexColors:true,toneMapped:false}))));
  for(const s of [-1,1]){
    soft(.057*s,-.076,.221,.105,.077,.061,white);
    for(let j=0;j<3;j++){
      const y=-.069-j*.019;
      stroke([[.133*s,y,.258],[.235*s,y+.006-j*.012,.28],[s*(.376-j*.016),y+.04-j*.035,.265]],.00245,white);
      soft((.087+(j%2)*.018)*s,-.062-j*.014,.281-j*.001,.004,.004,.002,0xc78361,false);
    }
    stroke([[0,-.071,.286],[.014*s,-.088,.286],[.037*s,-.093,.284],[.062*s,-.081,.282]],.0044,chocolate);
  }
  soft(0,-.043,.281,.031,.018,.018,0xd57778);
  soft(-.008,-.037,.297,.009,.004,.003,0xffb897,false);
  stroke([[0,-.052,.285],[0,-.062,.285],[0,-.075,.286]],.004,chocolate);
  part(head,offset);
  // A pair of reflected diner lights in each eye and warm amber irises.
  for(const s of [-1,1]){
    const x=s*.134;
    soft(x,0,.224,.059,.068,.03,chocolate,false);
    soft(x,-.006,.231,.054,.057,.029,0xb26836,false);
    soft(x,-.013,.234,.048,.047,.029,0xe49741,false);
    soft(x,-.004,.241,.043,.052,.028,0x281c2c,false);
    soft(x-.016,.021,.267,.014,.015,.004,0xfff9e9,false);
    soft(x+.018,-.017,.267,.006,.006,.003,0xffcc87,false);
  }
  part(eyes,offset);
  const closed=new Group();
  head.add(closed);
  for(const s of [-1,1]){
    const x=.134*s;
    stroke([[x-.049,.016,.249+s*.022],[x,.038,.264],[x+.049,.016,.249-s*.022]],.009,chocolate);
  }
  part(closed,offset);
  closed.visible=false;
  const shadow=(x:number,z:number,w:number,d:number)=>{
    const m=new Mesh(own(new PlaneGeometry(w,d)),own(new MeshBasicMaterial({
      color:0x3c1623,map:bloom,transparent:true,opacity:.5,depthWrite:false,toneMapped:false})));
    m.rotation.x=-Math.PI/2;m.position.set(x,1.003,z);group.add(m);return m;
  };
  shadow(-4.05,2.055,1.13,.75);
  const bowlShadow=shadow(-3.6,2.23,.94,.83);
  // Glazed saucer, stamped tin and a serving of stars for the return.
  const dish = new Group();
  group.add(dish);
  dish.position.set(-3.6,1.001,2.236);
  meal.position.copy(dish.position);
  add(new CylinderGeometry(.259,.22,.144,36),0x108893,0,.081,0);
  tube(0,.151,0,.253,.016,cream);
  tube(0,.023,0,.221,.019,0x0d465b);
  disc(0,.15,0,.239,.009,0x21747e);
  disc(0,.155,0,.203,.008,0x12475c);
  for(let i=0;i<3;i++) bulb((i-1)*.114,.096, .24-(i===1?0:.024),.018,.018,.018,white);
  part(dish,offset);
  const supper=new Group();
  meal.add(supper);
  for(let j=0;j<23;j++){
    const a=j*2.4,r=.185*Math.sqrt(j/23);
    bulb(Math.cos(a)*r,.20-.20*r,Math.sin(a)*r,.053,.034,.046,[0xb95323,0xec9140,0xfec278][j%3],true);
  }
  part(supper,offset);
  const tinPaint = own(new MeshBasicMaterial({toneMapped:false}));
  const tin = new Mesh(own(new CylinderGeometry(.145,.145,.25,40)),tinPaint);
  tin.position.set(.292,.127,-.268);
  meal.add(tin);
  for(const h of [.018,.25])tube(.292,h,-.268,.144,.014,chrome);
  disc(.292,.245,-.268,.136,.016,dark);
  bulb(.305,.134,-.127,.059,.039,.009,cream);
  add(new ConeGeometry(.036,.049,3).rotateZ(-Math.PI/2),cream,.246,.134,-.133,false);
  bulb(.335,.138,-.117,.009,.009,.006,dark);
  part(meal,offset);
  const dessertDish=new Group();
  group.add(dessertDish);
  dessertDish.position.set(-3.12,1.002,2.26);
  add(new CylinderGeometry(.167,.121,.087,30),0xd53f63,0,.052,0);
  tube(0,.097,0,.165,.012,cream);
  // A rosy scoop with biscuit ears and a tiny face.
  soft(0,.16,0,.148,.143,.143,0xffabb6);
  for(const side of [-1,1]){
    add(new ConeGeometry(.059,.132,5).rotateZ(-side*.32),0xffc46b,side*.093,.272,0);
    soft(side*.05,.185,.135,.012,.018,.006,chocolate,false);
    soft(side*.087,.163,.115,.021,.01,.006,0xff708e,false);
    stroke([[0,.167,.145],[side*.019,.15,.146],[side*.032,.158,.143]],.004,chocolate);
  }
  soft(0,.172,.146,.013,.009,.005,0xb44b64,false);
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    bulb(.042*Math.cos(a),.30,.04*Math.sin(a),.034,.033,.033,white);
  }
  bulb(.006,.347,-.009,.042,.04,.042,0xee3650,true);
  bulb(.019,.368,.021,.01,.009,.005,cream);
  part(dessertDish,offset);
  // A little painted thought bubble. Its tail points at the real cat on the counter.
  const wish = new Sprite(own(new SpriteMaterial({transparent:true, depthWrite:false, toneMapped:false,
    map:canvas(256,256,p=>{
      const circle=(x:number,y:number,r:number,fill:string)=>{
        p.fillStyle=fill;p.beginPath();p.arc(x,y,r,0,tau);p.fill();
      };
      const porcelain='#fff8df', ink='#392138';
      circle(42,220,10,porcelain);circle(72,189,16,porcelain);
      p.fillStyle=porcelain; p.beginPath();p.ellipse(135,100,109,78,-.12,0,tau);p.fill();
      p.translate(136,102);p.rotate(-.15);
      p.fillStyle='#e35339';
      p.fill(new Path2D("M-43 -4 Q8 -66 71 0 Q8 66 -43 4 L-74 29 Q-63 0 -74 -29 Z"));
      circle(40,-4,5,ink);
      p.strokeStyle=porcelain;p.lineWidth=5;p.lineCap='round';
      p.beginPath();p.moveTo(19,-19);p.quadraticCurveTo(7,0,19,19);p.stroke();
    }),
  })));
  group.add(wish);
  const heart=new Group();group.add(heart);
  const mark=canvas(128,128,p=>{
    const path=new Path2D("M64 112 C33 89 8 69 8 41 C8 10 47 3 64 30 C82 3 120 10 120 41 C120 69 95 89 64 112Z");
    p.fillStyle="#ff4164";p.fill(path);p.lineWidth=6;p.strokeStyle="#fff2d1";p.stroke(path);
    p.beginPath();p.arc(33,36,7,0,tau);p.fillStyle="#ffe9cb";p.fill();
  });
  const love=new Sprite(own(new SpriteMaterial({map:mark,transparent:true,toneMapped:false,depthWrite:false})));
  heart.add(love);
  box(-3.85,.948,1.99,1.77,.1,1.053,chrome,.04);
  box(-3.85,.941,2.52,1.71,.055,.031,mint,.013,false);
  for(const x of [-4.32,-3.34]) rod(x,.93,2.34,x,.53,1.6,.035,chrome);
  // The launch surface sits on a steel deck above the rock.
  disc(0,-.13,0,3.02,.56,dark); disc(0,.17,0,2.94,.072,0x50617c);
  disc(0,.217,0,2.58,.042,0x252744); disc(0,.25,0,1.46,.04,0x131a32);
  tube(0,.22,0,2.72,.036,mint);tube(0,.25,0,2.38,.012,chrome);
  for(let j=0;j<12;j++) {
    tube(0,.272,0,1.91,.043,cream,.30,j*tau/12);
    const x=2.9*Math.cos(j*tau/12),z=2.9*Math.sin(j*tau/12);
    bulb(x,.27,z,.075,.055,.075,mint);
    glow(x,.29,z,.81,.72,mint,.6);
  }
  const shade = new Mesh(own(new PlaneGeometry(4.8,4.5)),own(new MeshBasicMaterial({
    map:bloom,transparent:true,color:0x020412,opacity:.97,depthWrite:false, toneMapped:false})));
  shade.rotation.x=-Math.PI/2;shade.position.y=.29;group.add(shade);
  box(0,.12,3.39,2.37,.16,1.58,0x3c415b);
  for(const x of [-.9,.9]) for(let i=0;i<3;i++) box(x,.22,2.96+i*.48,.11,.053,.28,0xffb44b,0,false);
  for(const s of [-1,1]) {
    box(.44*s,.41,0,.154,.38,1.18,0x585e75,.04);
    for(const z of [-.45,.45]) {
      box(.44*s,.393,z,.18,.226,.124,chrome,.027);
      bulb(.44*s,.414,z+.064,.028,.028,.016,0xffbb64);
    }
    box(.44*s,.306,0,.29,.086,1.35,0x38465a,.032);
    box(.44*s,.57,0,.23,.11,1.31,0xd36248,.043);
  }
  for(let i=0;i<8;i++) {
    const x=-12.32+.9*i;
    rod(x,.1,2.3,x,.62,2.3,.023,chrome);
    bulb(x,.64,2.3,.056,.05,.056,cream);
  }
  rod(-12.32,.58,2.3,-6.02,.58,2.3,.03,chrome);
  // A scatter of smaller chips near the outer lip catches the window light.
  for(let i=0;i<205;i++) {
    const a = rand()*tau, r = .64+rand()*.27;
    const x=cx+9.9*r*Math.cos(a), z=cz+5.2*r*Math.sin(a);
    if(Math.abs(x)<2.65 || (Math.abs(x-door)<1.15 && z<3.64)) continue;
    add(new IcosahedronGeometry(.03+rand()**2*.19,0).scale(1.15,.64,1).rotateY(a),[0x856577,0x514761,0x9e7783][i%3],x,-.375,z);
  }
  // A little lighted catwalk from the door to the pad.
  box(-3.48,.032,2.79,4.8,.13,.95,0x384459,.04);
  for(let i=0;i<15;i++){
    box(-5.73+i*.32,.1,2.79,.302,.021,.89,0x566079,.009);
    if(!(i%2))box(-5.73+i*.32,.114,3.19,.16,.013,.049,cream,.005);
  }
  const geo=own(new BufferGeometry());
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  const windows=geo.getAttribute('color');
  const litWindows=rgb.slice(windowStart,windowEnd);
  const nightTint=[.15,.12,.34];
  let lastDim=0;
  function dimWindows(dim:number) {
    if (lastDim===dim) return;
    for(let i=0;i<litWindows.length;i++)
      windows.array[windowStart+i]=litWindows[i]*(1-dim*(1-nightTint[i%3]));
    windows.addUpdateRange(windowStart,litWindows.length);
    windows.needsUpdate=true;
    lastDim=dim;
  }
  group.add(new Mesh(geo,own(new MeshBasicMaterial({vertexColors:true,toneMapped:false,side:DoubleSide}))));
  const debris=new Group(); group.add(debris);
  const pebble=own(new IcosahedronGeometry(1,0)),pebbleMat=own(new MeshBasicMaterial({color:0x595377}));
  for(let i=0;i<24;i++){
    const m=new Mesh(pebble,pebbleMat),a=i*2.4,s=.035+.22*rand()**2;
    m.scale.set(s,s*1.24,s*.83);m.rotation.set(rand(),rand(),rand());
    m.position.set(cx+Math.cos(a)*(11+rand()*3),-2.5-rand()*4,Math.sin(a)*6);
    debris.add(m);
  }
  const boots=shadow(0,0,1.48,1.02);
  boots.visible=false;
  boots.material.opacity=.87;
  const pilot=makeCourier(own);
  group.add(pilot.root);
  pilot.root.visible=false;
  function update(t:number, docked:boolean, delivered=false, ordering=false, night=0, visit:Visit|null=null, dessert=false, end:ReturnType<typeof closingFrame>|null=null) {
    const pet=pilot.pose(t,visit);
    boots.visible=pilot.root.visible && pilot.root.position.y<.42;
    if (boots.visible) {
      const {x,z}=pilot.root.position;
      boots.position.set(x,x< -2.38 ? .119 : .284,z);
    }
    const curl=end?.curl??0, tuck=end?.tuck??0, hush=end?.hush??0;
    const breath=.006*Math.sin(t*2.42)*curl;
    jacket.visible=!!end;
    cat.position.set(-4.03-.1*curl,1+(end ? .107 : 0),1.98+.054*curl);
    cat.scale.set(1,1-.235*curl+breath,1);
    haunch.position.set(-.17*curl,.02*curl,-.016*curl);
    haunch.scale.set(1+.28*curl,1+breath,1+.08*curl);
    const bite = end ? end.bite : delivered && !visit ? Math.pow(.5+.5*Math.cos(t*3.2),2) : 0;
    const glance = ordering ? Math.pow(.5-.5*Math.cos(t*1.67),4) : 0;
    cat.rotation.y = visit ? -.31 : (delivered || ordering ? .32 : .54) + .09*Math.sin(t*.71);
    // Lean out over the saucer. A simple pivot would bury her muzzle in the bell.
    head.position.set(.124*bite-.04*pet,.59+.038*pet+.011*Math.sin(t*3.8)-.16*bite,.176*bite);
    head.rotation.y=.48*bite+.34*glance;
    head.rotation.x=.04+.062*Math.sin(t*1.6)+.62*bite+.29*glance-(ordering ? .125 : 0);
    head.rotation.z=(.15+.09*Math.sin((visit?.rub??0)*7.7))*pet+.07*Math.sin(t*1.2)+(ordering ? .15*(1-glance) : 0);
    // Nose down to the white paws, with the chin resting just behind the tail.
    head.position.x-=.07*curl;
    head.position.y-=.26*tuck-breath;
    head.position.z+=.115*curl;
    head.rotation.z-=.29*curl;
    head.rotation.y+=.21*curl;
    head.rotation.x+=.158*tuck;
    head.scale.y=1+.26*curl;
    eyes.scale.y=1-.94*Math.max(pet, Math.pow(Math.max(0,Math.cos(t*1.53+1.1)),128));
    eyes.scale.y*=1-.94*tuck;
    closed.visible=pet>.73 || tuck>.64;
    eyes.visible=!closed.visible;
    swish.rotation.z=.28*pet*Math.sin(t*5)+.14*Math.sin(t*1.86)+.065*bite;
    swish.rotation.z*=1-curl;
    swish.rotation.order="YXZ";
    swish.rotation.x=1.39*curl;
    swish.rotation.y=.18*Math.sin(t*2.1)*(1-curl)+1.23*curl;
    swish.position.y=.092+.02*curl;
    ears.forEach((ear,i)=>ear.rotation.z=(i?1:-1)*(.05+.13*bite+.28*Math.pow(Math.max(0,Math.cos(t*1.62+i*3.4)),32)));
    bowlShadow.visible=delivered||ordering;
    wish.visible = ordering;
    if (ordering) {
      wish.position.set(-3.43,1.945+.025*Math.sin(t*2),2.12);
      wish.scale.setScalar(.49+.012*Math.sin(t*3));
    }
    dish.visible=delivered || ordering;
    meal.visible=delivered;
    dessertDish.visible=delivered && dessert;
    supper.position.y=-.14*tuck;
    dessertDish.scale.y=1-.84*curl;
    heart.visible=visit ? pet>.01 : delivered && hush<1;
    tinPaint.color.set(suppers[night].color);
    if (visit) {
      heart.position.set(-3.59,2.11+.069*Math.sin(4*t),2.25);
      love.scale.setScalar((.339+.023*Math.sin(7*t))*pet);
    } else if(delivered) {
      heart.position.set(-3.49,2.042+.065*Math.sin(3*t),2.06);
      heart.position.y+=hush*.14;
      love.scale.setScalar((.269+.021*Math.sin(6*t))*(1-hush));
    }
    const flutter = Math.sin(3.4*t) + .4*Math.sin(13*t);
    const flip=end?.flip??0;
    placard.material.opacity=1-hush;
    dimWindows(.44*hush+.56*flip);
    if (end) closedNeon??=fascia(true);
    signMat.map=flip<.5 ? neon : closedNeon!;
    pink.material.opacity=(.29+.035*flutter)*Math.abs(1-2*flip);
    signMat.opacity = (.976+.018*flutter)*Math.abs(1-2*flip);
    beacon.material.opacity = .11+.88*Math.max(0,Math.cos(t*3.7))**12;
    debris.position.y=.17*Math.sin(t*.78);
    // The pilot climbs above the sign on departure. No scenery obscures
    // returning pilots, even in the low, forward-facing camera.
    group.position.y = docked ? 0 : -6.2*Math.min(1,t*1.25);
  }
  return {group,update};
}
