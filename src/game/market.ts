import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry,
  type WebGLRenderer, type BufferGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildRocketHull } from "./rocket-hull";
import { suppers } from "./interstate";
import { tunnelSeconds, type Errand } from "./errand";

type Own = <T extends {dispose(): void}>(item:T)=>T;
const pi=Math.PI, tau=2*pi;
const cream=0xffedbf, red=0xf8514b, gold=0xffbc62, navy=0x14233c, green=0x096467, mint=0x77ffeb;

// The wormhole's far side has a different sky. A tilted, translucent
// annulus passes behind the night side of a banded planet.
function sky(own:Own) {
  const uniforms={clock:{value:0},aspect:{value:1},hop:{value:0},home:{value:0},night:{value:0}};
  const mat=own(new ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 v;
      void main(){v=position.xy; gl_Position=vec4(v,0.,1.);}`,
    fragmentShader:`
    varying vec2 v;
    uniform float clock,aspect,hop,home,night;
    float hash(vec2 a){vec3 b=fract(a.xyx*vec3(.1031,.11369,.13787));b+=dot(b,b.yzx+19.19);return fract((b.x+b.y)*b.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float mist(vec2 q){return .53*noise(q)+.28*noise(q*2.6)+.13*noise(q*5.8)+.06*noise(q*15.4);}
    mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main() {
      vec2 q=v*vec2(aspect,1.);
      vec3 c=vec3(.019,.027,.084);
      if(hop<.999){
        vec2 n=turn(.36)*q;
        float gas=mist(2.4*n+.015*clock+night);
        float vein=exp(-abs(n.y+.27+gas*.54)*2.6);
        vec3 dusk=mix(vec3(.55,.13,.25),vec3(.17,.27,.52),home);
        c+=dusk*vein*(.25+gas)*mist(vec2(n.x,n.y*2.4+gas)*3.)+vec3(.051,.052,.153)*gas;
        for(int i=1;i<=3;i++){
          vec2 st=q*float(i)*39.+float(i)*14.;
          float k=hash(floor(st)),r=length(fract(st)-.5);
          float intensity=exp(-r*(k>.996?11.:34.))*(.8+.2*sin(k*830.+clock*1.2));
          c+=mix(vec3(.54,.87,1.),vec3(1.,.7,.48),fract(k*413.))*intensity*step(.924,k)*1.4;
        }
        vec2 p=turn(-.23)*(q-vec2((home-.44)*aspect*1.56,.41+.045*night));
        float r=.44+.1*home, d=length(p)/r;
        float ring=length(p*vec2(1,4.6))/r;
        vec3 rim=mix(vec3(1.,.58,.41),vec3(.34,.97,.98),home);
        c+=rim*exp(-abs(d-1.)*7.)*.21;
        if(d<1.) {
          vec3 N=vec3(p/r,sqrt(1.-d*d));
          float shade=dot(N,normalize(vec3(.87-home*1.6,.55,-.41)));
          float bands=mist(vec2(N.x*1.6+clock*.018, N.y*23.+noise(N.xy*5.)));
          c=mix(vec3(.055,.052,.138),rim*(.40+.54*bands),smoothstep(-.25,.7,shade));
          c+=pow(1.-N.z,3.)*rim*(.2+.67*max(0.,shade));
        }
        if((d>1. || p.y<0.) && ring>1.26 && ring<1.92) {
          float stripes=.41+.08*sin(73.*ring)+.21*sin(28.*ring);
          c=mix(c,rim*vec3(.89,.88,1.),stripes*(.1+.9*smoothstep(.012,.034,abs(ring-1.62)))*.62);
        }
        c*=1.-.65*smoothstep(.45,1.,abs(v.y));
      }
      if(hop>0.){
        float r=length(q),a=atan(q.y,q.x)+2.*log(r+.03)+clock*.95;
        float cells=fract(a/6.283185)*142.;
        float seed=hash(vec2(floor(cells),3.2));
        float stars=exp(-abs(fract(cells)-.5)*21.)*exp(-abs(fract(log(.04+r)*1.35-clock*(1.2+seed)+seed)-.5)*9.);
        float pulse=pow(.5+.5*cos(32.*log(r+.07)-clock*19.+sin(5.*a)),8.);
        vec3 light=mix(vec3(.15,.69,1.),vec3(1.,.41,.29),.5+.5*cos(3.*a+clock));
        c=mix(c,vec3(.024,.048,.13)+smoothstep(.03,.65,r)*(light*(pulse*.38+.3*mist(vec2(cos(a)*3.,sin(a)*4.+clock)))+stars*1.55),hop);
      }
      gl_FragColor=vec4(c,1.);
    }`}));
  const plane=new Mesh(own(new PlaneGeometry(2,2)),mat);
  plane.frustumCulled=false; plane.renderOrder=-100;
  return {plane,uniforms};
}

export function makeMarket(own:Own, diner:Group) {
  const scene=new Scene(), cam=new OrthographicCamera(-12,12,9,-9,.1,140);
  const bg=sky(own);
  const shop=new Group(), home=diner.clone(), ship=new Group(), tin=new Group();
  const engine=buildRocketHull(ship,own);
  scene.add(bg.plane,shop,home,ship,tin);
  // Reuse the diner meshes and textures. The original group stays in orbit.
  home.position.set(2.4,0,0);
  home.scale.setScalar(.88);
  const materials=new Map<number,MeshBasicMaterial>();
  function pigment(c:number){
    if(!materials.has(c)) materials.set(c,own(new MeshBasicMaterial({color:c,toneMapped:false})));
    return materials.get(c)!;
  }
  function put(g:Group|Scene, geometry:BufferGeometry, c:number|MeshBasicMaterial, x:number,y:number,z:number){
    const mesh=new Mesh(own(geometry),typeof c==='number'?pigment(c):c);
    g.add(mesh);mesh.position.set(x,y,z);return mesh;
  }
  function block(g:Group|Scene,x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=0){
    return put(g,r?new RoundedBoxGeometry(w,h,d,2,r):new BoxGeometry(w,h,d),c,x,y,z);
  }
  function art(w:number,h:number,draw:(p:CanvasRenderingContext2D)=>void){
    const a=document.createElement('canvas');a.width=w;a.height=h;
    draw(a.getContext('2d')!);
    const tex=own(new CanvasTexture(a));tex.colorSpace=SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  const halo=art(128,128,p=>{
    const grd=p.createRadialGradient(64,64,0,64,64,64);
    [1,.47,.13,.037,0].forEach((n,i)=>grd.addColorStop(i/4,'rgba(255,255,255,'+n+')'));
    p.fillStyle=grd;p.fillRect(0,0,128,128);
  });
  function glow(g:Group|Scene,x:number,y:number,z:number,w:number,h:number,color:number,opacity:number){
    const bulb=new Sprite(own(new SpriteMaterial({map:halo,blending:AdditiveBlending,color,opacity,transparent:true,depthWrite:false})));
    g.add(bulb);bulb.position.set(x,y,z);bulb.scale.set(w,h,1);return bulb;
  }
  const window=art(1024,384,p=>{
    const g=p.createLinearGradient(0,0,0,384);g.addColorStop(0,'#ffb653');g.addColorStop(.31,'#fff3b9');g.addColorStop(1,'#f67461');
    p.fillStyle=g;p.fillRect(0,0,1024,384);
    for(let row=0;row<3;row++) {
      for(let i=0;i<16;i++){
        const x=19+i*63,y=83+row*121;
        p.fillStyle=['#df5944','#ef9846','#206466','#14505a'][Math.floor(i/3+row*1.5)%4];
        p.fillRect(x,y-47,43,53);
        p.fillStyle='#ffe5a0';p.fillRect(x,y-46,43,6);p.fillRect(x,y,43,4);
        p.beginPath();p.ellipse(x+21,y-21,11,7,0,0,tau);p.fill();
      }
      p.fillStyle='#602946';p.fillRect(0,89+row*121,1024,15);
    }
    for(let i=0;i<5;i++){p.fillStyle='#0d4654';p.fillRect(i*251,0,16,384);}
  });
  function sign(g:Group,tex:CanvasTexture,x:number,y:number,z:number,w:number,h:number){
    return put(g,new PlaneGeometry(w,h),own(new MeshBasicMaterial({map:tex,transparent:true,toneMapped:false})),x,y,z);
  }
  // A miniature enamel, neon and glass fishmonger at the end of the line.
  const base=new Group();shop.add(base);base.position.set(-6.7,.15,.2);
  for(let i=0;i<18;i++){
    const a=i*2.4;
    const rock=put(base,new IcosahedronGeometry(1,0),[0x263153,0x41365a,0x524368,0x26223e][i%4],
      3.37*Math.cos(a),-.96-.36*Math.sin(i*4),1.43*Math.sin(a));
    rock.scale.set(1.24,1.17+.59*Math.sin(i),1.18);rock.rotation.z=a;
  }
  block(base,0,-.26,0,9,.57,4.83,navy,.22);
  block(base,0,-.07,0,8.95,.084,4.82,mint);
  block(base,0,1.33,0,7.5,2.64,3.5,green,.18);
  sign(base,window,0,1.43,1.76,7.22,1.97);
  block(base,0,.45,1.79,7.82,.23,.34,red,.09);
  block(base,0,2.85,0,8.52,.6,4.45,red,.2);
  block(base,0,2.96,0,8.62,.077,4.5,cream);
  for(let i=0;i<19;i++){
    const x=(i-9)*.436;
    block(base,x,2.46,2.21,.438,.53,.44,i%2 ? red : cream,.083);
    if(i%2)glow(base,x,2.18,2.22,.85,.5,gold,.41);
  }
  for(const x of [-3.7,3.7])block(base,x,1.32,2.1,.1,2.6,.11,cream);
  const neon=art(1024,328,p=>{
    p.lineCap='round';p.lineJoin='round';p.fillStyle='#0b2a3b';p.strokeStyle='#60ffe1';p.lineWidth=10;
    p.shadowBlur=22;p.shadowColor='#30fee9';p.beginPath();p.roundRect(34,39,956,250,95);p.fill();p.stroke();
    p.strokeStyle='#ffb381';p.shadowColor='#ff675b';p.lineWidth=13;
    p.beginPath();p.moveTo(77,104);p.lineTo(135,153);p.bezierCurveTo(188,86,249,101,297,162);
    p.bezierCurveTo(241,224,180,228,135,170);p.lineTo(77,218);p.closePath();p.stroke();
    p.beginPath();p.arc(244,151,4,0,tau);p.stroke();
    p.fillStyle='#ffe7ad';p.font='bold 145px sans-serif';p.fillText('FISH',338,215);
    p.font='bold 78px sans-serif';p.fillStyle='#a3ffef';p.shadowColor='#1cefe8';
    p.fillText('24 H',730,192);
  });
  sign(base,neon,0,4.12,.36,7.4,2.37);
  for(const s of [-1,1])block(base,s*2.75,3.64,0,.11,1,.1,navy);
  glow(base,0,4.1,.25,11,4,mint,.13);
  glow(base,0,1,2.35,8,3,gold,.18);
  // The takeaway window dispatches the order along a lit brass rail.
  block(shop,2.15,-.36,0,14.25,.54,1.38,navy,.18);
  block(shop,2.15,-.22,.72,14,.055,.05,gold);
  for(let i=-4;i<=9;i++)block(shop,i,-.45,.72,.18,.05,.05,cream);
  const dolly=new Group();shop.add(dolly);
  block(dolly,0,.044,0,2.52,.2,1.5,green,.1);
  block(dolly,0,.15,.71,2.42,.05,.09,mint);
  const label=own(new MeshBasicMaterial({color:red}));
  put(tin,new CylinderGeometry(.72,.72,1.08,40),label,0,0,0);
  for (const y of [-.53,.53]) {
    put(tin,new CylinderGeometry(.75,.75,.078,40),cream,0,y,0);
    put(tin,new CylinderGeometry(.63,.63,.09,40),0xc7894a,0,y,0);
  }
  put(tin,new TorusGeometry(.154,.038,8,24),cream,0,.59,0).rotation.x=pi/2;
  const fish=art(256,192,p=>{
    p.fillStyle='#fff3cc';p.beginPath();p.ellipse(148,96,82,50,0,0,tau);p.fill();
    p.beginPath();p.moveTo(3,34);p.lineTo(85,96);p.lineTo(3,158);p.fill();
    p.fillStyle='#162942';p.beginPath();p.arc(187,84,10,0,tau);p.fill();
  });
  sign(tin,fish,0,0,.74,1.12,.85);
  const foodLight=glow(dolly,0,1.04,-.5,5,5,gold,.47);
  const beam=put(shop,new CylinderGeometry(.12,1.23,1,32,1,true),
    own(new MeshBasicMaterial({color:mint,transparent:true,opacity:.23,depthWrite:false,side:DoubleSide,blending:AdditiveBlending})),0,0,0);
  // The can clicks into a cradle below the cockpit for the return.
  const cargo=tin.clone();
  ship.add(cargo);cargo.scale.setScalar(.415);cargo.position.set(.48,-.197,.05);cargo.rotation.y=.88;
  const cradle=new Group();ship.add(cradle)
  block(cradle,0,-.314,0,.689,.056,.58,navy,.02)
  block(cradle,0,-.321,.286,.646,.018,.018,gold)
  for(const side of [-1,1])block(cradle,side*.323,-.202,0,.045,.211,.46,0xe79358,.015)
  const latchGlow=glow(cradle,.284,-.177,.241,.44,.44,mint,.66)
  const shock=[-1,1].map(side=>glow(scene,0,0,0,2.4,.42,0xffb15e,.72))

  // A bracket for the moving pad and a second set of approach lamps on the ship.
  const approachLights=[-1,1].map(s=>glow(scene,0,0,0,.68,.68,mint,.85));
  const guide=new Group();scene.add(guide);
  const bar=block(guide,0,0,0,2,.04,.085,cream);
  const posts=[-1,1].map(s=>block(guide,s,.13,0,.046,.32,.06,cream));
  const dash=Array.from({length:27},()=>block(guide,0,0,0,.044,.106,.05,cream));
  const exhaust=[-1,1].map(s=>glow(ship,s*.5,-.71,0,.45,1.09,mint,.82));
  const lamp=glow(scene,0,.38,0,5,1.4,mint,.5);
  const shadow=put(scene,new SphereGeometry(1,20,8),navy,0,.35,0);
  shadow.scale.set(1.37,.03,.62);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function render(renderer:WebGLRenderer,e:Errand,foley:import("./home-sound").HomeSound,showcase=false) {
    const phase=e.phase, t=e.time;
    const hop=phase==='outbound'||phase==='inbound', pickup=phase==='shop'||phase==='loaded';
    const ratio=renderer.domElement.clientWidth/Math.max(1,renderer.domElement.clientHeight);
    const H=Math.max(17.4,24.6/ratio,renderer.domElement.clientHeight<490?20:0), W=H*ratio;
    cam.left=-W/2;cam.right=W/2;cam.top=H/2;cam.bottom=-H/2;
    cam.position.set(0,12,48);cam.lookAt(0,3.35,0);cam.updateProjectionMatrix();
    const u=bg.uniforms;
    u.clock.value=reduced?0:t;u.aspect.value=ratio;u.night.value=e.night*.71;u.home.value=e.homeSky?1:0;
    u.hop.value=hop?1:0;
    shop.visible=pickup;home.visible=!hop&&!pickup;
    home.position.x=2.4+e.pad;
    guide.visible=!hop&&phase!=='loaded'&&phase!=='parked';
    tin.visible=phase==='shop';
    cargo.visible=e.loaded;
    cradle.visible=cargo.visible;
    lamp.visible=home.visible;
    shadow.visible=home.visible && Math.abs(e.dx)<1.9;
    const x=2.4+e.x, y=1.04+e.h, at=2.4+e.target;
    const active=pickup ? e.beam : e.centered;
    const color=pigment(active?mint:gold);
    const safeFall=e.vy>=-e.route.safe;
    const lamps=pigment(!safeFall ? 0xff765c : Math.abs(e.slip)>e.route.drift ? gold : mint);
    const edge=pickup?1.25:e.route.width;
    const gx=pickup?at:2.4+e.pad,gy=pickup?.31:.54;
    guide.position.set(gx,gy,.85);
    bar.material=pickup || !active ? color : lamps;bar.scale.x=edge;
    approachLights.forEach((light,i)=>{
      light.visible=home.visible;
      light.position.set(gx+edge*(i?1:-1),gy+.28,.92);
      light.material.color.copy(active ? lamps.color : color.color);
      light.material.opacity=.72+.26*Math.sin(5*t);
    });
    posts.forEach((p,i)=>{p.material=color;p.position.x=i?edge:-edge;});
    dash.forEach((m,i)=>{
      m.material=pickup ? color : lamps;m.position.set(x-gx,.15+.31*i,0);
      m.visible=m.position.y<y-gy-.42;
    });
    lamp.position.x=gx;lamp.material.color.copy(bar.material.color);
    shadow.position.x=x;
    const loaded=phase==='loaded', k=e.lock*e.lock*(3-2*e.lock);
    dolly.position.x=at;
    tin.position.set(at*(1-k)+x*k,1.15+.085*Math.sin(t*3)*(1-k)+k*(y-1.91),.13+k*.32);
    tin.scale.setScalar(1-.585*k);tin.rotation.z=.07*Math.sin(t*2)*(1-k)+.066*e.vx*k*(1-k);
    label.color.set(suppers[e.night].color);
    foodLight.material.opacity=.41+.1*Math.sin(3*t);
    const beamBase=.3+(y-1.5)*k;
    beam.visible=pickup;beam.position.set(x,(y+beamBase-.36)*.5,0);beam.scale.y=y-beamBase-.36;
    beam.material.color.set(e.beam?mint:gold);
    beam.material.opacity=loaded?0:e.beam?(e.lift?.42:.2):.067;
    ship.position.set(x,y,0);ship.scale.setScalar(1);
    ship.rotation.set(-.02,-.89,.051*e.vx,'ZXY');
    if(hop) {
      const f=e.t/tunnelSeconds;
      const bank=reduced ? 0 : Math.sin(2.0*pi*f)*(phase==='outbound'?1:-1);
      ship.position.set(1.34*bank,3.35+(reduced?0:.64*Math.cos(f*tau)),0);
      ship.rotation.set(.23,pi+.24-.31*bank,.32*bank);
      ship.scale.setScalar(reduced?1:1.52-1.14*f*f);
    }
    exhaust.forEach(s=>{s.visible=!hop && phase!=='parked';s.material.opacity=e.lift?1:.44;s.scale.y=e.lift?2.1:1.1;s.material.color.copy(pickup ? color.color : lamps.color);});
    const parked=phase==="parked",fall=e.phase==="landing";
    const j=reduced?0:foley.kick*Math.exp(-foley.age*6.7);
    const rattle=j*Math.sin(foley.age*42);
    cradle.position.set(.443,-.432,.282);cradle.rotation.y=.88;
    cargo.position.copy(cradle.position);cargo.position.y-=rattle*.058;
    cargo.position.x+=rattle*.046*foley.tilt;
    cargo.rotation.z=rattle*.27;cargo.rotation.x=.12*rattle;
    latchGlow.material.opacity=.39+Math.min(1,j*1.8);
    if(parked){
      const u=e.t;
      const squat=reduced?0:(.10+foley.touchSpeed*.12)*Math.sin(21*u)*Math.exp(-8.8*u);
      ship.position.y-=squat;
      ship.rotation.z=squat*.29;
    }
    shock.forEach((m,i)=>{m.visible=parked&&e.t<.56;m.position.set(x+(i?.57:-.57),.47,1);
      m.material.opacity=.77*Math.exp(-6*e.t);m.scale.x=1.16+e.t*4.3})
    engine.update(t,hop,hop,0);
    // Only the listening preview follows the cargo. Give the pilot the whole pad.
    if(showcase&&e.auto&&!reduced){
      const ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
      const mix=(a:number,b:number,k:number)=>a+(b-a)*k;
      let height=H,cx=0,cy=3.35;
      if(pickup){
        const u=ease((e.lock-.03)/.97);
        const v=ease(e.time/1.96);
        height=mix(Math.max(16,23/ratio),Math.max(12,12/ratio),v);
        height=mix(height,Math.max(6.75,6/ratio),u);
        cx=mix(0,x-.33,v);
        cy=mix(3.55,5.84,u);
      }else if(hop){
        height=Math.max(11.8+ease(e.t/3)*3.5,6/ratio);
      }else if(fall||parked){
        const k=parked?1:ease((e.t-.32)/3.15);
        height=mix(Math.max(16,22/ratio),Math.max(6.65,7.75/ratio),k);
        cx=mix(0,x-Math.min(.63,ratio*.66),k);
        cy=mix(3.86,1.05+e.h*.81,k);
      }
      cam.right=height*ratio*.5;cam.left=-cam.right;cam.top=height*.5;cam.bottom=-cam.top;
      cam.position.set(cx,cy+8.65,48);cam.lookAt(cx,cy,0);cam.updateProjectionMatrix()
    }
    renderer.render(scene,cam);
  }
  return render;
}
