import {
  AdditiveBlending, BufferGeometry, CircleGeometry, Color, DoubleSide, Float32BufferAttribute,
  Group, LatheGeometry, Mesh, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2,
} from "three";

type Own = <T extends {dispose(): void}>(asset: T) => T;
const tau = Math.PI * 2;
const enamel = 0, brightwork = 1, windscreen = 2, lamp = 3, motor = 4;

// A little lunch counter on wings. Nose points along local +Z. Bake the
// paint, metal and running lights into one draw call for the chase camera.
export function buildRocketHull(group: Group, own: Own) {
  const positions:number[] = [], normals:number[] = [], paints:number[] = [], surfaces:number[] = [], indices:number[] = [];
  const tomato=0xed3832, custard=0xffedc6, brass=0xffb84d, blue=0x153448;
  const glass=0x0c4059, teal=0x00a4ae, mint=0x73fff1, steel=0xd2e0df, black=0x142139;
  function add(g:BufferGeometry, c:number, x:number, y:number, z:number, kind=enamel) {
    const rgb=new Color(c), start=positions.length/3, p=g.getAttribute("position"), n=g.getAttribute("normal");
    for(let i=0;i<p.count;i++) {
      positions.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      paints.push(rgb.r,rgb.g,rgb.b);
      surfaces.push(kind);
    }
    for(let i=0;i<(g.index?.count??p.count);i++) indices.push(start+(g.index?.getX(i)??i));
    g.dispose();
  }
  function oval(x:number,y:number,z:number,w:number,h:number,d:number,c:number,kind=enamel,tip=0) {
    add(new SphereGeometry(1, w+h+d<.24?10:32,w+h+d<.24?7:18).scale(w,h,d).rotateX(tip),c,x,y,z,kind);
  }
  function shell(points:number[][], c:number, kind=enamel, x=0, y=0) {
    add(new LatheGeometry(points.map(([z,r])=>new Vector2(r,z)),48).rotateX(Math.PI/2),c,x,y,0,kind);
  }
  function trim(z:number,r:number,w:number,c:number,kind=brightwork) {
    add(new TorusGeometry(r,w,8,48),c,0,0,z,kind);
  }

  // Porcelain belly, lacquered bonnet and a pair of gold coach lines.
  shell([[-1.04,.34],[-.94,.42],[-.76,.495],[-.52,.54],[-.25,.565],[.16,.56],[.45,.53],[.79,.46],[.96,.405]],custard);
  shell([[.78,.464],[.94,.425],[1.12,.36],[1.28,.28],[1.40,.191],[1.47,.095],[1.49,.001]],tomato);
  trim(.79,.461,.022,brass); trim(.689,.483,.011,tomato,enamel);
  trim(-.67,.517,.019,brass);
  shell([[-1.13,.356],[-1.02,.403],[-.84,.48],[-.68,.521]],tomato);
  trim(-.83,.476,.018,custard,enamel);
  trim(-1.075,.39,.03,steel);
  // A brass lip and gasket follow the bubble canopy.
  oval(0,.418,.072,.46,.183,.648,blue,enamel,.056);
  oval(0,.445,.071,.446,.191,.641,brass,brightwork,.056);
  oval(0,.452,.07,.423,.354,.605,glass,windscreen,.056);
  for(const side of [-1,1]) {
    // Portholes and a line of three small vents on each side.
    const s=side;
    oval(.552*s,.052,.18,.042,.157,.158,brass,brightwork);
    oval(.575*s,.052,.18,.034,.123,.123,glass,windscreen);
    for(let i=0;i<3;i++) oval(.56*s,.068,-.095-i*.09,.016,.068,.022,blue,enamel,-.26);
    oval(.489*s,-.096,.486,.056,.05,.098,steel,brightwork);
    oval(.513*s,-.083,.527,.04,.037,.067,0xffdf9a,lamp);
  }

  // Curved swept foils, with raised outboard sections. One station is
  // [span, height, leading edge, trailing edge, half thickness].
  function foil(s:number, rows:number[][], c:number, vertical=false) {
    const verts:number[]=[], idx:number[]=[];
    const N=20;
    for(const [span,y,front,back,width] of rows) for(let i=0;i<N;i++) {
      const a=i*tau/N, f=(1+Math.cos(a))/2;
      const t=width*Math.sin(a)*(.66+.55*f);
      verts.push(s*(vertical ? span+t : span),y+(vertical?0:t),back+(front-back)*f);
    }
    for(let j=1;j<rows.length;j++) for(let i=0;i<N;i++) {
      const a=(j-1)*N+i,b=(j-1)*N+(i+1)%N;
      idx.push(a,b,b+N,a,b+N,a+N);
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
    add(g,c,0,0,0);
  }
  for(const s of [-1,1]){
    const a=[.39,-.16,.48,-.99,.128], b=[.93,-.14,-.08,-1.14,.087], d=[1.09,-.102,-.254,-1.195,.077];
    const e=[1.244,-.04,-.43,-1.242,.062];
    foil(s,[a,[.65,-.16,.21,-1.059,.104],b],tomato);
    foil(s,[b,d],custard);foil(s,[d,e],tomato);
    // Little tail lights are easy to follow through a bank.
    oval(1.236*s,-.04,-.864,.11,.108,.505,tomato);
    oval(1.236*s,-.04,-1.285,.085,.086,.124,brass,brightwork);
    oval(1.236*s,-.04,-1.371,.066,.063,.064,mint,lamp);
    oval(1.236*s,-.04,-.388,.064,.061,.086,0xffeaac,lamp);
    // Twin swept ears with cream tips.
    const edge=[.579,.637,-.854,-1.175,.055];
    foil(s,[[.34,.08,-.147,-.98,.109],[.438,.355,-.51,-1.085,.086],edge],tomato,true);
    foil(s,[edge,[.635,.722,-.975,-1.176,.048],[.671,.773,-1.088,-1.143,.022],[.675,.777,-1.119,-1.12,.001]],custard,true);
    // Side jet bezels in the wing roots.
    oval(.585*s,-.034,-.565,.118,.13,.389,custard);
    oval(.589*s,-.03,-.82,.10,.107,.19,blue);
    oval(.589*s,-.03,-.961,.08,.074,.067,0xffcd7c,motor);
  }
  // A little gold paw on the hood, in relief.
  const hood = (x:number,z:number,w:number,h:number) => {
    const y=.437-(z-.90)*.398-x*x*1.55;
    oval(x,y,z,w,.012,h,custard,enamel,.39);
  };
  hood(0,1.107,.104,.074);hood(-.064,1.14,.052,.05);hood(.064,1.14,.052,.05);
  for(const s of [-1,1]){hood(.051*s,.976,.035,.05);hood(.139*s,1.027,.032,.045);}
  // Recessed turbine with a striped cowl and a hot inner core.
  shell([[-1.356,.31],[-1.27,.326],[-1.18,.284],[-1.07,.313],[-1.05,.387]],blue);
  trim(-1.11,.321,.025,brass);
  trim(-1.223,.299,.018,teal);
  trim(-1.32,.32,.025,steel);
  trim(-1.357,.276,.031,mint,motor);
  add(new CircleGeometry(.309,40).rotateY(Math.PI),black,0,0,-1.352);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    oval(Math.sin(a)*.221,Math.cos(a)*.221,-1.356,.024,.024,.02,0xffb96b,motor);
  }
  trim(-1.364,.166,.025,brass);
  oval(0,0,-1.365,.155,.155,.038,0xffedb3,motor);
  const geo=own(new BufferGeometry());
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geo.setAttribute('color',new Float32BufferAttribute(paints,3));
  geo.setAttribute('kind',new Float32BufferAttribute(surfaces,1));geo.setIndex(indices);
  const power={value:0}, clock={value:0};
  // View-dependent lacquer and chrome. A warm strip from the counter and
  // a cool sky reflection keep the silhouette readable against the planets.
  const paint=own(new ShaderMaterial({
    vertexColors:true, side:DoubleSide, toneMapped:false, uniforms:{power},
    vertexShader:`
      attribute float kind;
      varying float finish;
      varying vec3 tint, norm, eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        norm=normalMatrix*normal; eye=-p.xyz;
        finish=kind; tint=color;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tint,norm,eye;
      varying float finish;
      uniform float power;
      void main() {
        vec3 V=normalize(eye), N=normalize(norm);
        if(dot(N,V)<0.) N=-N;
        vec3 R=reflect(-V,N);
        float rim=pow(1.-clamp(dot(V,N),0.,1.),3.);
        float sun=max(0.,dot(N,normalize(vec3(-.48,.85,.45))));
        float strip=exp(-abs(R.y+.075)*17.);
        float key=pow(max(0.,dot(R,normalize(vec3(-.45,.68,.51)))),32.);
        vec3 c=tint*(vec3(.24,.235,.31)+sun*vec3(.94,.93,.88));
        c+=.07*vec3(.28,.6,1.)*max(0.,N.x);
        c+=key*.65+strip*.075+rim*vec3(.24,.41,.49);
        if(finish>.5) {
          float horizon=smoothstep(-.08,.05,R.y);
          c=tint*(.27+horizon*.50+strip*.8+key*1.3+.25*sin(9.*R.y));
          c+=vec3(.56,.89,1.)*rim*.5;
        }
        if(finish>1.5) {
          float sky=smoothstep(.09,.89,R.y);
          c=mix(vec3(.007,.027,.061),vec3(.024,.46,.52),sky);
          c+=strip*vec3(.16,.43,.6)*.58+key*vec3(.83,1.,1.);
          c+=rim*vec3(.27,.83,.98);
          c+=vec3(1.,.46,.16)*.42*exp(-abs(R.y+.32)*45.)*smoothstep(.12,.93,R.x);
        }
        if(finish>2.5)c=tint*(finish>3.5 ? (.35+1.6*power) : 1.2);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  group.add(new Mesh(geo,paint));
  // One tapered, feathered plume instead of a stretching solid cone.
  const plume=own(new ShaderMaterial({
    side: DoubleSide, transparent:true, depthWrite:false, toneMapped:false, blending:AdditiveBlending,
    uniforms:{clock,power},
    vertexShader:`
      varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 v;
      uniform float clock,power;
      void main(){
        float u=(1.-v.z)*.5;
        float f=1.-smoothstep(.16,1.,u);
        float bands=.78+.22*cos(u*24.-clock*32.);
        vec3 c=mix(vec3(.14,.72,1.),vec3(1.,.37,.15),smoothstep(.25,.92,power));
        c=mix(vec3(1.,.99,.82),c,smoothstep(0.,.55,u));
        gl_FragColor=vec4(c,(.4+.5*power)*bands*f);
      }`
  }));
  const jet=new Mesh(own(new SphereGeometry(1,16,16)),plume);
  group.add(jet);
  const pods=[-1,1].map(s=>{
    const p=new Mesh(jet.geometry,plume);
    p.position.set(s*.59,-.03,-1.22);group.add(p);return p;
  });
  return {update(t:number, flying:boolean, burning:boolean, steer:number) {
    power.value=burning ? 1 : flying ? .36 : .035;
    clock.value=t;
    const length=(burning?1.25:.44)*(1+.059*Math.sin(39*t)+.043*Math.sin(27.7*t));
    jet.visible=flying;
    const radius=burning?.20:.116;
    jet.scale.set(radius,radius,length);jet.position.z=-1.36-length*.92;
    pods.forEach((p,i)=>{
      p.visible=flying && (burning || (i===0?steer<0:steer>0));
      const len=length*.52;
      p.scale.set(.072,.072,len);p.position.z=-1.-len*.85;
    });
  }};
}
