import * as T from "three";
type Track = <A extends { dispose(): void }>(value: A) => A;
export type Hail = { age: number; wait: number; dir: number; home: boolean; wild?: boolean };
export function lamps(scene: T.Scene, mount: T.Group, track: Track) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const paint = document.createElement("canvas");
  paint.width = paint.height = 128;
  const p = paint.getContext("2d")!;
  const grad = p.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [i, a] of [
    [0, 1],
    [0.075, 1],
    [0.134, 0.64],
    [0.31, 0.21],
    [0.68, 0.055],
    [1, 0],
  ])
    grad.addColorStop(i, "rgba(255,255,255," + a + ")");
  p.fillStyle = grad;
  p.fillRect(0, 0, 128, 128);
  const tex = track(new T.CanvasTexture(paint));
  const rays = new T.Group();
  mount.add(rays);
  for (const side of [-1, 1])
    for (const z of [-1.42, -0.33]) {
      const bulb = new T.Sprite(
        track(
          new T.SpriteMaterial({
            map: tex,
            blending: T.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
            color: z > -1 ? 0xffcb6b : 0x93ffec,
          }),
        ),
      );
      bulb.position.set(side * 1.238, -0.04, z);
      bulb.scale.setScalar(1.75);
      rays.add(bulb);
      const flare = bulb.clone();
      flare.scale.set(2.8, 0.16, 1);
      rays.add(flare);
    }
  const mat = track(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      blending: T.AdditiveBlending,
      uniforms: {
        phase: { value: 0 },
        aspect: { value: 1 },
        side: { value: 1 },
        still: { value: still ? 1 : 0 },
      },
      vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform float phase,aspect,side,still;
 varying vec2 uv0;
 float hash(float n){return fract(sin(n*987.23)*45753.23);}
 float gleam(vec2 p,float sz){
   vec2 z=abs(p)/sz;
   return exp(-dot(z,z)*2.)*2.+.66*exp(-length(z)*.35)+
     .94*exp(-z.x*4.-z.y*.24)+.75*exp(-z.y*5.-z.x*.17);
 }
 void main(){
   float t=phase;
   vec2 q=vec2((uv0.x-.5)*aspect*side,uv0.y-.5);
   float w=min(aspect*0.29,.585);
   float u=clamp(t*.81,0.,1.);
   float room=smoothstep(.58,1.19,aspect);
   float top=mix(.171,.328,room);
   float drop=mix(.069,.145,room);
   float arc=mix(.013,.029,room);
   float h=top-drop*u+arc*sin(3.14*u);
   vec2 head=mix(vec2(w*(u*2.-1.),h),vec2(w*.45,top-drop*.46),still);
   float fade=smoothstep(0.,.15,t)*(1.-smoothstep(.91,1.38,t));
   vec2 v=q-head;
   float glow=gleam(v,.008+.004*sin(u*3.14));
   vec3 cold=vec3(.30,.82,.91),hot=vec3(1.,.76,.40);
   vec3 col=glow*vec3(1.,.94,.69)*fade;
   if(still<.5){
     float l=clamp((q.x/w+1.)*.5,0.,1.);
     float a=t-l/.81;
     float y=q.y-(top-drop*l+arc*sin(3.14*l));
     if(a>0.&&a<.68&&abs(q.x)<w){
       float tail=pow(1.-a/.68,2.)*smoothstep(0.,.05,l)*(1.-smoothstep(.86,1.,l));
       col+=mix(hot,cold,smoothstep(.01,.31,a))*tail*(exp(-abs(y)*710.)*2.0+.35*exp(-abs(y)*120.));
       col+=cold*tail*exp(-abs(y+a*.018)*1600.)*.48;
     }
     for(int i=0;i<29;i++){
       float k=float(i)+.5;
       float r=hash(k),s=hash(k+4.77),x=(k+.4*s)/29.;
       float age=t-x/.81;
       if(age<0.||age>.95)continue;
       vec2 pt=vec2(w*(x*2.-1.)+age*(s-.47)*.072,top-drop*x+arc*sin(3.14*x)+age*(r-.58)*.153);
       float e=sin(3.14159*age/.95);
       col+=gleam(q-pt,.0011+.0022*s)*mix(cold,hot,r)*e*e*(.23+.55*pow(abs(cos(age*8.+s*15.)),4.));
     }
   }
   gl_FragColor=vec4(col,1.);
 }`,
    }),
  );
  const sky = new T.Mesh(track(new T.PlaneGeometry(2, 2)), mat);
  sky.frustumCulled = false;
  sky.renderOrder = 900;
  scene.add(sky);
  return (s: Hail | undefined, aspect: number) => {
    rays.visible = !!s && !s.wild && s.age < 0.52;
    if (rays.visible)
      for (const lamp of rays.children as T.Sprite[])
        lamp.material.opacity = 1.6 * Math.min(1, s!.age / 0.036) * Math.exp(-Math.max(0, s!.age - 0.15) * 8);
    sky.visible = !!s && !s.home && s.age >= s.wait && s.age < s.wait + 2.25;
    if (sky.visible) {
      mat.uniforms.phase.value = s!.age - s!.wait;
      mat.uniforms.aspect.value = aspect;
      mat.uniforms.side.value = s!.dir;
    }
  };
}
