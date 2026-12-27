/* Interstate 8 • Night Shift
   Architectural insert for Meridian Voyager. Y up, in pad coordinates.
   No scene lights, textures on disk, global animation loop or physics required. */
import { Group, Mesh, MeshBasicMaterial, BufferGeometry, Float32BufferAttribute, Color,
  CanvasTexture, SRGBColorSpace, DoubleSide, AdditiveBlending, Sprite, SpriteMaterial } from 'three';

const PI=Math.PI, TAU=2*PI, {sin,cos,abs,max,min,exp,sqrt,pow}=Math;
const gauss = (x,m,s) => exp(-(((x-m)/s)**2));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const d=Math.hypot(...a)||1; return a.map(v=>v/d)};
const dif=(a,b)=>a.map((n,i)=>n-b[i]);
const tint=c=>new Color(c).toArray();

// Plan & palette. Coordinate register matches the game's dock and character rigs.
export const anchors = {
  sign:[-8.61,4.59,-.21], door:[-5.02,.11,1.67], center:[-7.9,0,-.53],
  seat:[-4.03,1,1.98], bowl:[-3.6,1.001,2.236], deck:[-3.48,.111,2.79]
};
export function buildNightShift(own = a=>a) {
 const root=new Group();root.name='I-8  •  Night Shift';
 const X=-7.9, Z=-.53, door=-5.02;
 const ink=0x14162d, aub=0x331c34, trim=0x21405a, well=0x132739, rubber=0x172034,
  lagoon=0x0a646f, petrol=0x124554, turquoise=0x25b3ac, cherry=0xca2339, lipstick=0xfd4950, wine=0x721432,
  ivory=0xffe1a1, milk=0xfff4ce, snow=0xfffbdf, honey=0xffbb56,
  mint=0x69fff5, ice=0xb7fff7, peach=0xff8863, amber=0xffcf75, fire=0xff5640,
  leather=0xba4535, maple=0xb85230, walnut=0x6d2d33, jade=0x68ccc0,
  nickel=-1, brass=-2;

 // Indexed colour batches keep the tiny hardware off the draw-call list.
 // Highlights on chrome & lacquer are painted in local space like the ship.
 const streams={}, mats={}, lightMaps=[], glows=[];
 let dst;
 function layer(name){dst=streams[name]??={pos:[],col:[],idx:[]};}
 const palette=new Map();
 function vert(pt,normal,c,v=1,lit=true){
   const id=dst.pos.length/3, [x,y,z]=pt;dst.pos.push(x,y,z);
   const [a,b,d]=normal;
   if(c===nickel||c===brass){
     const h=b*.89+.16*a+.035*d+.065*sin(x*1.47-z*.58);
     const land=gauss(h,-.56,.19), sky=gauss(h,.76,.36), shine=gauss(h,.18,.12);
     let f=.11+.63*shine+.38*sky+.35*land+.23*gauss(h,-.19,.043)
           +.20*gauss(a,.62,.11)+.31*gauss(a,-.47,.1)+.12*gauss(sin(x*2.9+z*1.2),.89,.075);
     const warm=land*.15+gauss(y,1,.25)*.075;
     if(c===brass) dst.col.push((f*1.2+.12)*v,(f*.65+.016)*v,(f*.19+shine*.18)*v);
     else dst.col.push((f*.79+warm)*v,(f+.018)*v,(f*1.07+.061-warm*.72)*v);
   }else{
     if(!palette.has(c))palette.set(c,tint(c));
     const col=palette.get(c);
     let l=1,sp=0;
     if(lit){
       l=.46+.54*max(0,a*.32+b*.76+d*.56)+.14*max(0,-a);
       sp=.33*pow(max(0,-a*.41+b*.57+d*.71),32)+.14*pow(max(0,a*.89+b*.4+d*.21),48);
     }
     dst.col.push((col[0]*l+sp)*v,(col[1]*l+sp*.88)*v,(col[2]*l+sp*.74)*v);
   }
   return id;
 }
 function quad(A,B,C,D,c,f=1,lit=true,values=null) {
    const n=norm(cross(dif(B,A),dif(C,A))), j=dst.pos.length/3;
    [A,B,C,D].forEach((p,i)=>vert(p,n,c,values?values[i]:f,lit));dst.idx.push(j,j+1,j+2,j,j+2,j+3)
 }
 // Lathed sweeps. A ring is [halfWidth, halfDepth, corner, y, brightness].
 // n points per quadrant, 0 for square edges. pitch rotates a section to face the viewer.
 function shell(x,y,z,rings,c,n=5,pitch=false,lit=true){
   const map=(a,b,d)=>pitch?[a,-d,b]:[a,b,d];
   const rows=[], count=n?4*n+4:4;
   for(let j=0;j<rings.length;j++){
     const [w,d,r,h,k=1]=rings[j];
     const p=rings[max(0,j-1)],q=rings[min(j+1,rings.length-1)],u=q[3]-p[3];
     const row=[];
     for(let f=0;f<4;f++)for(let i=0;i<=n;i++){
       const a=PI*.5*(f+(n?i/n:.5)),co=cos(a),si=sin(a);
       const dx=f===0||f===3?1:-1,dz=f<2?1:-1;
       const vv=map((w-r)*dx+r*co,h,(d-r)*dz+r*si);
       const nn=norm(map(co*u,-(abs(co)*(q[0]-p[0])+abs(si)*(q[1]-p[1])),si*u));
       row.push(vert([x+vv[0],y+vv[1],z+vv[2]],nn,c,k,lit));
     }
     if(j)for(let i=0;i<count;i++){const m=(i+1)%count,l=rows[j-1];
       dst.idx.push(l[i],row[i],l[m],l[m],row[i],row[m]);}
     rows.push(row);
   }
   for(let j of [0,rows.length-1]){
     const cap=rows[j],p=rings[j],pos=map(0,p[3],0),nn=map(0,j?1:-1,0);
     const o=vert([x+pos[0],y+pos[1],z+pos[2]],nn,c,p[4]??1,lit);
     for(let i=0;i<count;i++){
       const m=(i+1)%count;
       if(j)dst.idx.push(o,cap[m],cap[i]);else dst.idx.push(o,cap[i],cap[m]);
     }
   }
 }
 function block(x,y,z,w,h,d,c,r=0,b=0,lit=true,pitch=false,n=4){
   if(r>0){
     const a=w*.5,e=(pitch?h:d)*.5,u=(pitch?d:h)*.5;
     r=min(a,e,r);b=min(r*.9,u*.94,b);
     const ring=(i,j,k)=>[a-i,e-i,max(.0001,r-i),j,k];
     const rr=b>0?[ring(b,-u,.67),ring(b*.22,-u+b*.36,.88),ring(0,-u+b,1),ring(0,u-b,.98),ring(b*.22,u-b*.36,1.17),ring(b,u,1)]:[ring(0,-u,1),ring(0,u,1)];
     shell(x,y,z,rr,c,n,pitch,lit);
   }else{
     const a=x-w*.5,e=x+w*.5,t=y+h*.5,u=y-h*.5,p=z-d*.5,f=z+d*.5;
     const A=[a,u,f],B=[e,u,f],C=[e,t,f],D=[a,t,f],E=[a,u,p],F=[e,u,p],G=[e,t,p],H=[a,t,p];
     for(const vs of [[A,B,C,D],[F,E,H,G],[E,A,D,H],[B,F,G,C],[D,C,G,H],[E,F,B,A]])quad(...vs,c,1,lit);
   }
 }
 const face=(x,y,z,w,h,d,c,r=.025,b=.008,lit=true,n=4)=>block(x,y,z,w,h,d,c,r,b,lit,true,n);
 const line=(x,y,z,w,h,d,c,r=0,n=4)=>block(x,y,z,w,h,d,c,r,0,false,false,n);
 // Revolutions about any axis. Use proper cap normals even on shallow discs.
 function shaft(A,B,r,s,c,n=12,lit=true) {
   const dir=norm(dif(B,A)),u=norm(cross(dir,abs(dir[1])<.9?[0,1,0]:[0,0,1])),v=cross(dir,u);
   const len=Math.hypot(...dif(B,A))||1;
   const a=vert(A,dir.map(t=>-t),c,1,lit),b=vert(B,dir,c,1,lit);
   for(let i=0;i<n;i++){
     const t=TAU*i/n,nu=u.map((q,j)=>q*cos(t)+v[j]*sin(t));
     const no=norm(nu.map((q,j)=>q+dir[j]*(r-s)/len));
     const p=A.map((q,j)=>q+nu[j]*r),q=B.map((q,j)=>q+nu[j]*s);
     const j=vert(p,no,c,1,lit);vert(q,no,c,1,lit);
     const k=a+2+2*((i+1)%n);
     dst.idx.push(j,k,k+1,j,k+1,j+1,a,k,j,b,j+1,k+1);
   }
 }
 const rod=(x,y,z,a,b,d,r,c,n=8,lit=true)=>shaft([x,y,z],[a,b,d],r,r,c,n,lit);
 const disc=(x,y,z,r,h,c,n=16,lit=true,rt=r)=>shaft([x,y-h/2,z],[x,y+h/2,z],r,rt,c,n,lit);
 const dotFace=(x,y,z,r,h,c,n=20,lit=true)=>rod(x,y,z-h/2,x,y,z+h/2,r,c,n,lit);
 function oval(x,y,z,rx,ry,rz,c,lit=true,n=12,m=7){
   const j=dst.pos.length/3;
   for(let q=0;q<=m;q++){
     const b=PI*(q/m-.5);
     for(let i=0;i<n;i++){
       const t=TAU*i/n,a=cos(b)*cos(t),d=cos(b)*sin(t);
       const o=vert([x+rx*a,y+ry*sin(b),z+rz*d],norm([a/rx,sin(b)/ry,d/rz]),c,1,lit);
       if(q){
         const k=j+q*n+(i+1)%n;
         if(q>1)dst.idx.push(o-n,o,k-n);
         if(q<m)dst.idx.push(k-n,o,k);
       }
     }
   }
 }
 function pipe(points,r,c,lit=true,n=6){
   const j=dst.pos.length/3;let old;
   for(let q=0;q<points.length;q++){
     const a=points[q],d=norm(dif(points[min(q+1,points.length-1)],points[max(0,q-1)]));
     const u=old?norm(cross(old,d)):norm(cross(abs(d[2])<.98?[0,0,1]:[0,1,0],d)),v=cross(d,u);old=v;
     for(let i=0;i<n;i++){
       const t=TAU*i/n,nn=u.map((p,k)=>p*cos(t)+v[k]*sin(t));
       const o=vert(a.map((p,k)=>p+r*nn[k]),nn,c,1,lit);
       if(q){const k=j+q*n+(i+1)%n;dst.idx.push(o-n,k-n,k,k,o,o-n);}
     }
   }
 }
 const arc=(x,y,z,rx,ry,r,c,a=0,b=TAU,n=24,lit=true)=>pipe(Array.from({length:n+1},(_,i)=>[x+rx*cos(a+i*(b-a)/n),y+ry*sin(a+i*(b-a)/n),z]),r,c,lit);
 // Canvas art is embedded in GLB and generated once per session.
 function texture(w,h,paint) {
   const cn=document.createElement('canvas');cn.width=w;cn.height=h;paint(cn.getContext('2d'),w,h);
   const a=own(new CanvasTexture(cn));a.colorSpace=SRGBColorSpace;a.anisotropy=4;return a;
 }
 function addMesh(name,geo,opt){
   const mat=own(new MeshBasicMaterial({toneMapped:false,side:DoubleSide,...opt}));mat.name=name;
   const o=new Mesh(own(geo),mat);o.name=name;root.add(o);return o;
 }
 const glowMap=texture(96,96,p=>{
   const g=p.createRadialGradient(48,48,0,48,48,48);
   for(const [v,f]of [[0,1],[.1,.71],[.26,.34],[.54,.10],[.83,.016],[1,0]])g.addColorStop(v,'rgba(255,255,255,'+f+')');
   p.fillStyle=g;p.fillRect(0,0,96,96);
 });
 function glow(x,y,z,w,h,c,o=1){
   const s=(w>1.25&&x<-2.85||y===2.798)?addMesh('Light spill',geometry([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],[0,1,2,0,2,3],[0,0,1,0,1,1,0,1]),{map:glowMap,color:c,blending:AdditiveBlending,transparent:true,depthWrite:false,opacity:o}):new Sprite(own(new SpriteMaterial({map:glowMap,color:c,blending:AdditiveBlending,transparent:true,toneMapped:false,depthWrite:false,opacity:o})));
   s.name='Light spill';s.scale.set(w,h,1);s.position.set(x,y,z);root.add(s);return s;
 }
 function lamp(x,y,z,w,h,c,o){const s=glow(x,y,z,w,h,c,o);glows.push([s,o]);return s;}
 // Decals packed in one sheet. Corners go from bottom left counterclockwise.
 const atlas=document.createElement('canvas');atlas.width=2048;atlas.height=2048;
 const paint=atlas.getContext('2d'),sheets={};
 function tile(u,v,w,h,fn) {
   paint.save();paint.translate(u,v);paint.beginPath();paint.rect(0,0,w,h);paint.clip();
   fn(paint,w,h);paint.restore();return [u+1,v+1,w-2,h-2];
 }
 function decal(t,corners,name='Enamel & lettering'){
   const st=sheets[name]??={pos:[],uv:[],idx:[]},[u,v,w,h]=t;
   const j=st.pos.length/3;
   st.pos.push(...corners.flat());
   st.uv.push(u/2048,1-(v+h)/2048,(u+w)/2048,1-(v+h)/2048,(u+w)/2048,1-v/2048,u/2048,1-v/2048);
   st.idx.push(j,j+1,j+2,j,j+2,j+3);
 }
 const print=(t,x,y,z,w,h,name)=>decal(t,[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],name);
 function grad(p,w,h,stops,hor=false){
   const g=p.createLinearGradient(0,0,hor?w:0,hor?0:h);
   stops.forEach((x,i)=>g.addColorStop(i/(stops.length-1),x));p.fillStyle=g;p.fillRect(0,0,w,h);
 }
 function inkLine(p,path,col,width=3){
   p.lineCap='round';p.lineJoin='round';p.strokeStyle=col;p.lineWidth=width;p.stroke(typeof path==='string'?new Path2D(path):path);
 }
 function label(p,msg,x,y,sz,col,font='bold',family='sans-serif'){
   p.fillStyle=col;p.textAlign='center';p.textBaseline='middle';p.font=font+' '+sz+'px '+family;p.fillText(msg,x,y);
 }
 function spark(p,x,y,r,c){
   p.save();p.translate(x,y);p.scale(r,r);p.fillStyle=c;p.fill(new Path2D('M0 -1 Q.045 -.095 .67 0 Q.045 .08 0 1 Q-.045 .08 -.67 0 Q-.045 -.095 0 -1'));p.restore();
 }
 function spot(p,x,y,r,c){
   const g=p.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');p.fillStyle=g;p.fillRect(x-r,y-r,r*2,r*2);
 }


 // Roof blade. All lettering is bent linework, including the moon on the reverse cue.
 function signArt(closed){
   return texture(1792,480,(p,w,h)=>{
     grad(p,w,h,['#113244','#16243b','#1b1933','#13122c','#183044']);
     for(let i=0;i<h;i+=6){p.fillStyle='#02072a15';p.fillRect(0,i,w,2)}
     function neon(path,col,size,hot){
       const a=typeof path==='string'?new Path2D(path):path;
       p.save();
       for(const [dx,dy,line,color,blur,alpha]of [
         [2,7,size*1.4,'#090b20',0,.95],[0,0,size*2.6,col,49,.19],[0,0,size*1.6,col,38,.44],
         [0,0,size*1.03,col,22,.93],[0,0,size*.76,col,8,1],[0,0,size*.39,hot,4,1]]){
         p.save();p.translate(dx,dy);p.shadowColor=col;p.shadowBlur=blur;p.globalAlpha=alpha;
         inkLine(p,a,color,line);p.restore();
       }p.restore();
     }
     const rim=new Path2D();rim.roundRect(28,28,w-56,h-56,145);neon(rim,'#00e2dc',11,'#d1fff7');
     const yellow='#ffae35',light='#fffad3',red='#ff3051',hot='#ffe6bb',aqua='#23f7ed';
     p.save();p.translate(6,0);
     if(!closed){
       // A saucer with a satellite. Its orbit returns on the wall clock and the pie plates.
       neon('M144 201 L386 201 Q382 312 316 341 L211 341 Q160 314 144 201 M385 222 C471 201 453 287 365 286 M183 369 Q259 382 353 367',yellow,13,light);
       neon('M225 164 C260 139 200 126 239 96 M279 164 C314 139 254 126 293 96',red,12,hot);
       neon('M133 261 C-53 378 454 255 453 166 Q453 140 365 162',aqua,10,'#edffff');
       spark(p,131,133,43,'#fff4ab');spark(p,410,332,23,'#fff4ab');
       p.transform(1,0,-.114,1,44,0);
       neon('M544 343 L544 133 L611 133 C763 133 751 343 611 343 Z M821 133 L821 343 M932 343 L932 133 L1100 343 L1100 133 M1360 133 L1216 133 L1216 343 L1360 343 M1216 236 L1332 236 M1462 343 L1462 133 L1568 133 C1678 133 1670 244 1568 244 L1465 244 M1550 244 L1637 343',red,25,hot);
     }else{
       neon('M274 108 C134 104 100 305 240 351 C324 379 391 315 389 264 Q201 278 274 108 Z',yellow,14,light);
       for(const [x,y,r]of [[355,150,50],[405,203,22],[155,116,16]])spark(p,x,y,r,'#ffefac');
       neon('M623 166 C565 73 430 142 467 286 Q516 392 625 307 M710 135 V340 H839 M970 130 C861 130 855 346 970 346 S1080 130 970 130 M1230 156 C1160 76 1042 185 1184 229 C1324 272 1216 398 1106 313 M1447 132 H1321 V342 H1447 M1321 233 H1421 M1524 342 V132 H1575 C1708 132 1708 342 1575 342 Z','#eb688b',19,'#ffeee3');
     }
     p.restore();
     // Paint the outside of the face the same colour as its backing.
     const s=new Path2D();s.rect(0,0,w,h);s.roundRect(0,0,w,h,165);p.fillStyle='#111629';p.fill(s,'evenodd');
   });
 }
 const signTex=signArt(false);let moon;
 function geometry(p,i,uv,c){
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(i);
    if(uv)g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    if(c)g.setAttribute('color',new Float32BufferAttribute(c,3));
    g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
 function billboard(w,h,r){
   const pos=[0,0,0],uv=[.5,.5],id=[];
   const n=12;
   for(let j=0;j<4;j++)for(let q=0;q<=n;q++){
     const a=PI*.5*(j+q/n),x=(j===0||j===3?1:-1)*(w*.5-r)+cos(a)*r,y=(j<2?1:-1)*(h*.5-r)+sin(a)*r;
     pos.push(x,y,0);uv.push(.5+x/w,.5+y/h);const v=j*(n+1)+q+1;id.push(0,v,v%(4*(n+1))+1)
   }
   return geometry(pos,id,uv);
 }
 const sx=anchors.sign[0], sy=4.59, sz=-.21;
 layer('Marquee • rolled steel and copper');
 for(const x of [sx-2.1,sx+2.1]){
    for(const [r,y,h,c] of [[.225,3.328,.092,petrol],[.185,3.385,.059,nickel],[.11,3.57,.42,nickel],[.13,3.54,.055,brass]])disc(x,y,sz,r,h,c,18);
    rod(x,3.36,-1.02,x,3.92,sz,.049,trim);
    disc(x,3.335,-1.02,.102,.09,nickel);
 }
 face(sx,sy,sz,7.35,2.073,.46,petrol,.775,.101,true,12);
 for(const dir of [-1,1]){
   face(sx,sy,sz+dir*.196,7.304,2.024,.109,nickel,.744,.047,true,12);
   face(sx,sy,sz+dir*.247,7.18,1.933,.045,ink,.69,.018,true,12);
 }
 const sign=addMesh('Orbiting coffee • switchable neon',billboard(7.132,1.902,.65),{map:signTex,transparent:true});
 sign.position.set(sx,sy,sz+.274);
 const other=sign.clone();other.position.z=sz-.274;other.rotation.y=PI;other.name='Orbiting coffee • outward';root.add(other);
 const pink=glow(-7.82,4.59,.11,7.5,3.8,0xff3355,.31);
 const saucer=glow(-11.02,4.55,.13,2.55,2.79,0xff9f31,.26);

 // The signal mast is an eight-point star, built like a little desktop radio.
 const ax=-4.261,az=-.79,ay=4.91;
 disc(ax,3.422,az,.283,.13,petrol,24,true,.178);disc(ax,3.494,az,.187,.026,mint,24,false);
 disc(ax,4.171,az,.079,1.358,nickel,16,true,.041);
 for(const [y,r] of [[3.61,.097],[3.962,.082],[4.16,.072],[4.32,.063]])disc(ax,y,az,r,.053,brass);
 for(let q=0;q<8;q++){
    const a=q*PI/4+.18,l=q%2?.36:q%4?.76:.595;
    const point=k=>[ax+l*cos(a)*k,ay+l*sin(a)*k,az];
    shaft(point(.09),point(1),q%2?.037:.06,.008,brass,8);
    shaft([ax,ay,az+.035],[...point(.96).slice(0,2),az+.035],.025,.006,q%2?ice:ivory,6,false);
 }
 arc(ax,ay,az,.265,.265,.019,honey,0,TAU,40,false);
 oval(ax,ay,az,.172,.172,.142,lipstick,true,20,14);
 oval(ax,ay,az+.055,.137,.137,.135,honey,false);
 oval(ax,ay,az+.16,.079,.079,.06,snow,false);
 const beacon=glow(ax,ay,az+.23,1.5,1.5,0xff8656,.87);
 const flair=glow(ax,ay,az+.24,2.46,.126,0xffce87,.6);

 // A continuous rounded eave and a slightly cambered standing-seam roof.
 layer('Canopy • lacquer and stainless trim');
 const band=(y,w,h,d,r,c,b=0,lit=true)=>block(X,y,Z,w,h,d,c,r,b,lit,false,10);
 band(2.445,9.9,.144,4.87,.74,well,.048);
 band(2.502,10.06,.088,5.038,.80,nickel,.035);
 band(2.55,10.137,.058,5.113,.838,mint,0,false);
 band(2.632,10.20,.124,5.174,.858,petrol,.025);
 band(2.681,10.24,.047,5.22,.862,nickel,.018);
 band(2.82,10.32,.301,5.29,.90,wine,.074);
 band(2.872,10.355,.233,5.323,.91,cherry,.061);
 band(2.929,10.37,.048,5.34,.92,lipstick,0,false);
 band(2.98,10.25,.055,5.238,.874,brass,.02);
 band(3.038,10.04,.107,5.04,.793,nickel,.027);
 band(3.104,9.98,.078,4.98,.765,lagoon,.012);
 band(3.142,9.904,.023,4.913,.737,ice,0,false);
 band(3.215,9.837,.14,4.84,.697,turquoise,.054);
 band(3.28,9.58,.104,4.651,.621,petrol,.042);
 band(3.319,9.34,.046,4.443,.543,0x326077,.015);
 for(let i=-9;i<=9;i++){
   const x=X+i*.465,l=abs(i)===9?3.94:4.27;
   block(x,3.349,Z,.039,.025,l,0x618692,.017,0,true,false,2);
   for(const d of [-1,1])disc(x,3.361,Z+d*(l*.5-.068),.021,.013,nickel,6);
 }
 for(const x of [-11.62,-4.59]){
   block(x,3.39,-1.83,1.022,.095,.72,well,.12,.02);
   block(x,3.451,-1.83,.923,.09,.643,nickel,.068,.024);
   for(let j=0;j<8;j++)block(x,3.51,-2.069+j*.068,.754,.043,.04,trim);
 }
 // Warm pearl bulbs turn the corner with the fascia.
 const chase=[];
 function pearl(x,z,dx,dz,i){
   const y=2.798;
   rod(x-dx*.03,y,z-dz*.03,x+dx*.025,y,z+dz*.025,.064,brass,10);
   oval(x+dx*.035,y,z+dz*.035,.045,.045,.045,0xffecb5,false,8,5);
   if(i>=0&&i%3===0)chase.push(glow(x+dx*.109,y,z+dz*.109,1.28,.98,0xffb04f,0));
 }
 for(let j=0;j<=27;j++){
   const x=X-4.25+j*8.5/27;
   pearl(x,2.133,0,1,j);pearl(x,-3.193,0,-1,-1);
 }
 for(const s of [-1,1]){
   for(let j=1;j<11;j++)pearl(X+s*5.177,Z-1.749+3.498*j/11,s,0,-1);
   for(const e of [-1,1])for(let j=1;j<=5;j++){
     const t=j*PI/10;pearl(X+s*(4.26+.914*sin(t)),Z+e*(1.748+.914*cos(t)),s*sin(t),e*cos(t),-1)
   }
 }
 lamp(X,2.539,2.126,12.2,.527,0x35feff,.71);
 lamp(X,2.84,2.265,13,.74,0xff3148,.65);
 lamp(-2.65,2.57,-.49,2.8,.41,mint,.23);

 // Deck, foundation and a perimeter chrome rail. Entry remains flush with the catwalk.
 layer('Entry • floating stairs and footlights');
 block(X,-.197,-.30,10.186,.42,5.65,well,.74,.122,true,false,8);
 block(X,.008,-.30,10.137,.078,5.615,nickel,.72,.03,true,false,8);
 line(X,.052,-.30,10.085,.024,5.563,turquoise,.7);
 block(X,.079,-.30,10.024,.054,5.509,0x516379,.675,.017,true,false,8);
 for(let i=0;i<3;i++){
    const y=.027-i*.13,z=2.561+i*.345;
    block(door-.09,y,z,1.768,.136,.423,trim,.12,.024);
    block(door-.09,y+.05,z,1.788,.053,.415,nickel,.113,.015);
    line(door-.09,y-.006,z+.214,1.62,.018,.011,amber);
 }
 for(let i=0;i<=7;i++){
    const x=-12.21+i*.887;
    disc(x,.145,2.282,.074,.072,brass,12,true,.05);
    disc(x,.374,2.282,.023,.447,nickel,10);
    disc(x,.568,2.282,.039,.092,brass,10);
    oval(x,.639,2.282,.05,.055,.05,milk,false,8,6);
 }
 for(const y of [.579,.266])rod(-12.21,y,2.282,-6.001,y,2.282,y>.5?.028:.018,nickel);
 for(const x of [-12.21,-6.001])rod(x,.582,2.282,x,.582,1.63,.026,nickel);
 for(let j=0;j<12;j++)block(-12.07+j*.521,.1075,1.96,.013,.002,.641,trim);


 // Shell. The dining-room floor is below the sill, with a real gap for the door.
 layer('Body • curved coachwork');
 const low=.839, wd=9.36,dep=4.28;
 band(.149,9.43,.097,4.325,.514,well,.028);
 // Hollow out the main room volume by limiting the full-width pan to floor level.
 // The wall skirt and each of its beads follow the very same quarter-radius.
 function skirt(y,w,d,r,h,c,lit=true){
   function section(points){
     const j=dst.pos.length/3;
     for(const [x,z,a,b]of points){
       const f=vert([x,y-h/2,z],[a,-.24,b],c,lit?.77:1,lit);
       vert([x,y+h/2,z],[a,.24,b],c,1,lit);
       if(f>j)dst.idx.push(f-2,f,f+1,f-2,f+1,f-1);
     }
   }
   const p=[[door+.55,Z+d/2,0,1]];
   for(let i=0;i<4;i++){
     const x=X+(w/2-r)*(i<2?1:-1),z=Z+(d/2-r)*(i===0||i===3?1:-1);
     for(let j=0;j<=10;j++){const a=PI/2-(i*10+j)*PI/20;p.push([x+r*cos(a),z+r*sin(a),cos(a),sin(a)])}
   }
   p.push([door-.55,Z+d/2,0,1]);section(p);
 }
 for(const [y,r,h,c]of [[.49,0,.688,lagoon],[.49,-.095,.688,walnut],[.209,.024,.052,nickel],[.26,.023,.03,mint],[.316,.021,.035,nickel],[.645,.011,.051,petrol],[.704,.021,.048,brass],[.773,.025,.061,lipstick],[.824,.047,.051,nickel],[.87,.052,.03,ivory]])
   skirt(y,wd+2*r,dep+2*r,.49+r,h,c,c!==mint&&c!==ivory);
 for(let j=0;j<51;j++){
   const x=-12.019+j*.126;
   block(x,.485,1.626,.072,.246,.026,j%2?0x137482:0x176979);
   line(x-.035,.49,1.643,.012,.245,.006,0x64bcb6)
 }
 for(let j=0;j<3;j++){
   const x=-11.111+2.115*j;
   face(x,.495,1.662,1.136,.19,.039,petrol,.094,.013);
   for(const s of [-1,1]){
     rod(x+s*.127,.497,1.7,x+s*.609,.497,1.7,.012,brass,6);
     rod(x+s*.127,.536,1.7,x+s*.44,.536,1.7,.008,brass,6);
     rod(x+s*.127,.455,1.7,x+s*.44,.455,1.7,.008,brass,6);
   }
   dotFace(x,.495,1.689,.119,.051,brass);
   dotFace(x,.495,1.721,.095,.031,lagoon);
   for(let q=0;q<4;q++){
     const a=PI/2*q;shaft([x,.495,1.748],[x+.082*cos(a),.495+.096*sin(a),1.748],.027,.002,ivory,5,false)
   }
 }
 for(const s of [-1,1]){
   for(const y of [.397,.457,.517,.577])line(X+s*4.696,y,Z,.02,.024,3.28,0x49a5a6);
   for(const z of [-2.05,-.91,.37,1.04]){
     block(X+s*4.634,1.616,z,.094,1.596,.089,petrol);
     block(X+s*4.697,1.608,z,.028,1.552,.035,nickel);
   }
   const x=X+s*4.535;
   for(const k of [-1,1]){
     const z=Z+k*1.996;
     disc(x,1.605,z,.091,1.59,petrol);
     disc(x+s*.056,1.63,z+k*.054,.03,1.56,brass);
     for(const j of [.89,2.31])disc(x,j,z,.111,.086,nickel);
   }
 }
 for(const x of [-12.073,-10.05,-7.978,-5.716,-4.433,-3.699]){
   const w=x===-5.716?.156:.089;
   block(x,1.619,1.57,w,1.57,.124,petrol);
   block(x,1.55,1.64,.035,1.34,.029,nickel);
   for(const y of [.929,2.13])face(x,y,1.652,w+.025,.085,.034,brass);
 }
 const glint=tile(0,0,640,448,(p,w,h)=>{
   grad(p,w,h,['#15102c80','#d97a5710','#f976500e','#ffefb902','#ff956727']);
   for(const [x,a] of [[28,78],[119,15],[461,27],[503,104]]){
     p.fillStyle='#fff6dc14';p.beginPath();p.moveTo(x,0);p.lineTo(x+a,0);p.lineTo(x+a-227,h);p.lineTo(x-227,h);p.fill();
   }
   p.fillStyle='#ffcf691a';p.fillRect(0,0,9,h);
   p.fillStyle='#fff8e742';p.fillRect(0,h-14,w,4);
 });
 // Curved glass returns between the jambs and corner posts.
 for(const s of [-1,1]){
   const x=X+s*4.19;
   for(let i=0;i<8;i++){
     const t=i*PI/16,r=t+PI/16;
     const point=(q,h)=>[x+s*.462*sin(q),h,1.12+.462*cos(q)];
     decal([glint[0]+i*79,glint[1],79,glint[3]],[point(t,.88),point(r,.88),point(r,2.355),point(t,2.355)],'Glazing');
     quad(point(t,.889),point(r,.889),point(r,.845),point(t,.845),ivory);
     quad(point(t,2.361),point(r,2.361),point(r,2.261),point(t,2.261),petrol);
     rod(...point(t,2.256),...point(r,2.256),.017,brass,6);
   }
 }
 for(const [a,b] of [[-12.079,-10.05],[-10.05,-7.978],[-7.978,-5.716],[-4.433,-3.699]])
   print(glint,(a+b)/2,1.599,1.588,b-a,1.427,'Glazing');
 for(const s of [-1,1])for(const [a,b]of [[-2.06,-.91],[-.91,.37],[.37,1.11]]){
   const x=X+s*4.666;
   decal(glint,[[x,.88,a],[x,.88,b],[x,2.324,b],[x,2.324,a]],'Glazing')
 }
 // High glass transoms contain a row of gold lozenges. Warm light under steel.
 for(const [y,h,c]of [[2.25,.042,brass],[2.319,.095,petrol],[2.355,.034,nickel]]){
   for(const [a,b]of [[-12.1,-5.69],[-4.47,-3.72]])block((a+b)*.5,y,y>2.35?1.644:y>2.3?1.626:1.633,b-a,h,.099,c);
   for(const s of [-1,1])block(X+s*(y>2.35?4.672:y>2.3?4.653:4.659),y,Z,.082,h,3.326,c);
 }
 for(let i=0;i<9;i++) {
   const x=-11.752+i*.711;
   for(const s of [-1,1])for(const j of [-1,1])rod(x,2.19+s*.063,1.625,x+j*.183,2.19,1.625,.008,honey,6,false);
   dotFace(x,2.19,1.634,.025,.019,ivory,9,false);
 }
 // A deep reveal and glazed enamel door, complete with push-bars and toe plate.
 face(door,1.237,1.648,1.243,2.289,.188,well,.126,.031);
 face(door,1.212,1.739,1.103,2.183,.086,brass,.094,.017);
 face(door,1.207,1.789,1.033,2.124,.09,0x177979,.077,.024);
 face(door,1.47,1.836,.855,1.439,.05,nickel,.176,.014);
 face(door,1.47,1.861,.799,1.376,.041,petrol,.161,.012);
 face(door,1.469,1.888,.744,1.316,.023,0xffc477,.141,.008,false,9);
 const doorGlass=tile(650,0,240,424,(p,w,h)=>{
   grad(p,w,h,['#b04533','#f69440','#ffe598','#ffcf72','#ef8044']);
   spot(p,161,175,157,'#fffcc588');for(let i=0;i<10;i++){p.fillStyle='#fffcda44';p.fillRect(0,h-35-5*i,w,2)}
   p.fillStyle='#fff5bd28';p.fill(new Path2D('M144 0 H182 L0 420 V357 Z M196 0 H201 L20 420 H14 Z'));
   const r=new Path2D();r.rect(0,0,w,h);r.roundRect(0,0,w,h,45);p.globalCompositeOperation='destination-out';p.fillStyle='#000';p.fill(r,'evenodd');
 });
 print(doorGlass,door,1.469,1.903,.765,1.336,'Warm panels');
 const placard=tile(903,0,475,190,(p,w,h)=>{
   p.fillStyle='#102039';p.fillRect(0,0,w,h);
   const r=new Path2D();r.roundRect(10,10,w-20,h-20,32);
   p.shadowColor='#52fff7';p.shadowBlur=22;inkLine(p,r,'#5affec',9);
   p.shadowColor='#ff1b45';p.shadowBlur=17;label(p,'OPEN',w/2,102,125,'#fff7dc','bold');
 });
 for(const s of [-1,1]){
   rod(door+s*.24,1.82,1.932,door,2.044,1.928,.008,walnut,6);
   block(door+s*.585,1.23,1.751,.024,2.005,.014,nickel);
 }
 dotFace(door,2.044,1.932,.027,.032,brass);
 face(door,1.702,1.945,.604,.259,.047,ink,.036,.013);
 print(placard,door,1.702,1.971,.581,.227,'Open light');
 for(let i=-4;i<=4;i++)face(door+i*.092,.45,1.853,.049,.392,.041,petrol,.023,.009,true,2);
 for(const y of [.218,.686])face(door,y,1.858,.88,.036,.041,brass);
 for(const y of [.89,1.354])dotFace(door+.436,y,1.914,.037,.154,nickel);
 rod(door+.436,.89,1.99,door+.436,1.354,1.99,.023,brass,12);
 block(door,.119,2.057,1.206,.03,.569,walnut,.04);
 for(let s=0;s<9;s++)line(door,.135,1.876+s*.045,1.13,.003,.014,0xcd7b42);
 lamp(door,1.73,1.997,1.496,1.72,0xff9045,.205);

 // Clementine’s lunch window. Keep the upper surface precisely at Y=1.
 layer('Window seat • awning, sill and brackets');
 for(const x of [-4.378,-3.337]){
   rod(x,.93,2.377,x,.452,1.617,.041,nickel);
   block(x,.668,1.687,.122,.461,.12,brass,.025);
   for(const y of [.471,.828])dotFace(x,y,1.753,.032,.024,petrol,6);
 }
 block(-3.851,.891,1.996,1.766,.134,1.052,petrol,.145,.036);
 line(-3.851,.913,1.996,1.806,.028,1.086,mint,.149,8);
 block(-3.851,.96,1.996,1.841,.07,1.099,nickel,.164,.029,true,false,7);
 block(-3.851,.998,1.996,1.789,.004,1.029,0xffdab0,.127);
 // A little enamel fish on the brass face of the seat.
 face(-3.844,.852,2.525,.258,.088,.02,brass,.039,.008);
 oval(-3.827,.852,2.543,.062,.026,.009,petrol,true,10,5);
 shaft([-3.927,.852,2.545],[-3.862,.852,2.545],.023,.003,petrol,3);
 dotFace(-3.791,.854,2.553,.006,.01,milk,6);

 for(const x of [-4.416,-3.318]){
   rod(x,2.276,2.305,x,2.02,1.56,.016,brass);
   dotFace(x,2.05,1.622,.032,.03,brass);
 }
 // Folded fabric has a different slope from the main eave. Rounded scallops return over the rod.
 for(let i=0;i<9;i++){
   const w=.149,x=-4.542+(i+.5)*w,c=i%2?milk:lipstick;
   for(let j=0;j<7;j++){
     const pt=(i,s)=>[x+w*.5*s,2.262+.171*cos(i*PI/14),1.648+.754*sin(i*PI/14)];
     quad(pt(j,-1),pt(j,1),pt(j+1,1),pt(j+1,-1),c,1,false,[1.02,1.02,.88,.88]);
   }
   face(x,2.238,2.402,w,.193,.035,i%2?ivory:cherry,.073,.009,false);
 }
 rod(-4.55,2.274,2.363,-3.191,2.274,2.363,.025,brass);
 for(const x of [-4.558,-3.181])oval(x,2.269,2.364,.043,.043,.043,brass);
 lamp(-3.85,2.11,2.054,1.75,.564,0xffbf66,.39);


 // From here on, all surfaces are inside the glass. A wash on the little square
 // tiles places a pool of light over each work station, even on a phone GPU.
 layer('Interior • tile and Marmoleum');
 const wall=tile(8,460,2016,465,(p,w,h)=>{
    grad(p,w,h,['#733238','#e47043','#ffbd65','#f2924c','#bd5146','#6b2835']);
    for(let i=0;i<5;i++){
      const a=194+i*404;
      spot(p,a,186,236,'#fff29ac1');spot(p,a,161,141,'#ffe997ae');
    }
    for(let i=0;i<11;i++)for(let j=-1;j<=23;j++){
      const x=j*88-(i%2)*44, y=i*42;
      p.fillStyle='#87283645';p.fillRect(x,y,88,2);p.fillRect(x,y,2,42);
      p.fillStyle='#fff5c83b';p.fillRect(x+2,y+3,81,3);p.fillRect(x+3,y+8,2,32);
      p.fillStyle=['#e8914813','#b6514411','#ffd18a20'][(j*7+i*13+30)%3];p.fillRect(x+1,y+1,85,40);
    }
    for(let i=0;i<100;i++) {
      p.fillStyle=i%2?'#6b2934':'#f6c783';p.fillRect(i*21,249,21,21);
    }
 });
 const floor=tile(8,944,1408,644,(p,w,h)=>{
   for(let i=0;i<22;i++)for(let j=0;j<10;j++){
     p.fillStyle=(i+j)%2?'#2f3645':'#ffdbad';p.fillRect(i*64,j*64,64,64);
     p.fillStyle='#ffa65b29';p.fillRect(i*64+2,j*64+2,62,62)
   }
   grad(p,w,h,['#1f102cd0','#5b1f3466','#f08e5e10','#582b3650','#3f1a34ab']);
   for(let j=0;j<6;j++)spot(p,j*164+148,275,63,'#321731d5');
   for(let j=0;j<3;j++)spot(p,j*339+195,472,187,'#ff995347')
 });
 const ceiling=tile(5,1610,962,420,(p,w,h)=>{
   grad(p,w,h,['#773334','#8c3d37','#81303b','#ac543a','#642637']);
   for(let i=0;i<w;i+=24){p.fillStyle='#3818316a';p.fillRect(i,0,3,h)}
   for(let i=0;i<3;i++)spot(p,147+i*212,317,122,'#ffd58dc0');
 });
 decal(floor,[[-12.315,.203,1.5],[-3.5,.203,1.5],[-3.5,.203,-2.53],[-12.315,.203,-2.53]],'Pantry surfaces');
 decal(ceiling,[[-12.42,2.366,1.55],[-3.38,2.366,1.55],[-3.38,2.366,-2.59],[-12.42,2.366,-2.59]],'Pantry surfaces');
 block(X,1.275,-2.552,8.94,2.193,.131,petrol,.05,0);
 print(wall,X,1.298,-2.479,8.909,2.141,'Pantry surfaces');
 // Lacquer rear doors and two circular windows on the service side.
 for(const x of [-11.3,-4.5]){
    dotFace(x,1.592,-2.671,.493,.136,brass,32);
    dotFace(x,1.592,-2.748,.437,.06,ink,32);
    dotFace(x,1.592,-2.789,.372,.025,0xffbc63,32,false);
    for(let i=-2;i<=2;i++)line(x,1.592+i*.104,-2.816,sqrt(.387**2-(i*.104)**2)*2,.042,.031,lagoon);
 }
 face(X,1.38,-2.648,1.427,1.992,.069,lagoon,.08);
 for(let j=-2;j<=2;j++)block(X,1.622+j*.132,-2.721,1.16,.058,.088,nickel);
 for(const y of [.957,2.289])line(X,y,-2.659,8.94,.049,.058,mint);
 for(const s of [-1,1]){
   block(X+s*4.411,1.546,-2.483,.126,1.673,.17,lagoon);
   for(let i=0;i<7;i++){
     const a=PI*i/14,b=PI*(i+1)/14;
     const pt=(a,k)=>[X+s*(4.19+.464*sin(a)),k,Z-1.65-.464*cos(a)];
     quad(pt(a,.868),pt(b,.868),pt(b,2.36),pt(a,2.36),i%2?turquoise:lagoon);
   }
 }
 // Two shelves under the cove. Clock hands read eight minutes after eight.
 layer('Pantry • galley and service pass');
 const menu=tile(1408,8,624,411,(p,w,h)=>{
   grad(p,w,h,['#204252','#163643','#152638']);
   p.lineWidth=5;p.strokeStyle='#e4af56';p.strokeRect(14,14,w-28,h-28);
   for(const x of [102,522])spark(p,x,72,31,'#fcbf59');
   label(p,'NIGHT SHIFT',312,75,47,'#ffcf6d','bold');
   inkLine(p,'M41 120 H583','#bd9161',3);
   for(const [i,item]of ['Cherry pie','Orbit shake','Coffee','Cat supper'].entries()){
     const y=164+62*i;p.font='bold 39px serif';p.textAlign='left';p.fillStyle='#fff6c6';p.fillText(item,51,y);
     p.textAlign='right';p.fillStyle='#85e5cf';p.font='bold 33px sans-serif';p.fillText(['3.50','4.00','1.25','ON US'][i],565,y);
   }
 });
 const clock=tile(907,202,229,229,(p,w,h)=>{
    p.fillStyle='#ffe5ae';p.fillRect(0,0,w,h);p.translate(w/2,h/2);
    for(let i=0;i<12;i++){inkLine(p,'M0 -98 V-82','#25384a',i%3?5:10);p.rotate(PI/6)}
    inkLine(p,'M-50 21 L0 0 L57 -53','#21364a',11);inkLine(p,'M-12 -3 L83 24','#d24440',4);
    p.fillStyle='#b34835';p.beginPath();p.arc(0,0,9,0,TAU);p.fill();
    p.resetTransform();p.translate(907,202);label(p,'I – 8',116,161,19,'#835347');
    p.globalCompositeOperation='destination-out';let n=new Path2D();n.rect(0,0,w,h);n.arc(w/2,h/2,111,0,TAU);p.fill(n,'evenodd');
 });
 face(-8.9,1.808,-2.404,1.51,1.01,.138,walnut,.046);
 face(-8.9,1.808,-2.333,1.462,.99,.071,brass,.034);
 print(menu,-8.9,1.808,-2.295,1.396,.927);
 dotFace(-6.955,1.875,-2.415,.345,.134,cherry,32);
 dotFace(-6.955,1.875,-2.313,.305,.066,brass,32);
 print(clock,-6.955,1.875,-2.273,.601,.601);
 for(const [x,w]of [[-10.939,2.12],[-5.075,1.902]]){
   for(const yy of [1.393,1.877]){
     block(x,yy,-2.294,w,.071,.31,walnut,.027);
     line(x,yy+.024,-2.136,w,.018,.019,honey);
     for(let j=0;j<7;j++){
       const X0=x+(j-3)*.244;
       if(j===3&&yy<1.5)continue;
       const h=[.178,.272,.203,.148,.225][(j+(yy<1.5?0:3))%5];
       const c=[0x983340,0x30757b,ivory,lipstick,0xd06b32,0x803246,0x669e87][j];
       disc(X0,yy+.044+h/2,-2.282,.074,h,c,10);
       disc(X0,yy+.053+h,-2.282,.082,.032,brass,10);
       disc(X0,yy+h*.54,-2.282,.075,h*.4,ivory,10);
       dotFace(X0,yy+h*.54,-2.205,.021,.012,c,8);
     }
   }
 }
 block(-8.022,.678,-2.124,8.105,.955,.607,leather,.085);
 block(-8.022,1.15,-2.127,8.207,.077,.722,ivory,.08,.024);
 for(let i=0;i<11;i++){
   const x=-11.71+.738*i;block(x,.781,-1.805,.661,.565,.037,walnut);
   block(x,.924,-1.772,.213,.027,.047,brass);
 }
 // The slim counter and polished trumpet bases leave a walkway between booths and stools.
 layer('Counter • malt bar');
 block(-8.60,.658,-1.153,6.79,.912,.524,0x934035,.17,.04);
 for(let i=0;i<43;i++)block(-11.774+.151*i,.712,-.889,.078,.691,.043,0xa84531);
 rod(-11.86,.421,-.775,-5.377,.421,-.775,.029,brass);
 for(const y of [.32,.96])line(-8.6,y,-.851,6.496,.024,.026,honey);
 block(-8.6,1.121,-1.153,6.99,.122,.817,nickel,.257,.035);
 block(-8.6,1.199,-1.153,6.999,.058,.834,0xffdfa7,.26,.017);
 line(-8.6,1.123,-1.153,6.995,.022,.823,cherry,.257);
 for(let j=0;j<6;j++){
   const x=-11.536+1.077*j,z=-.535;
   disc(x,.231,z,.211,.055,well);
   disc(x,.273,z,.195,.071,nickel,20,true,.082);
   disc(x,.539,z,.042,.511,nickel,14);
   disc(x,.512,z,.071,.058,brass);
   disc(x,.767,z,.098,.087,nickel,20,true,.202);
   disc(x,.815,z,.214,.033,ivory);
   disc(x,.856,z,.221,.084,cherry,20,true,.219);
   oval(x,.898,z,.217,.041,.217,lipstick,true,18,6);
 }
 // Coffee urn, portafilter handles and stacks of cups.
 function cups(x,z,n,y=1.23){
   for(let j=0;j<n;j++){
     disc(x,y+.044+j*.061,z,.06,.078,milk,12,true,.079);
     arc(x+.071,y+.049+j*.061,z,.04,.026,.008,ivory,-PI/2,PI/2,6);
   }
 }
 for(const x of [-9.07,-8.859,-6.509,-6.321,-10.726])cups(x,-1.117,x<-8?3:4);
 const urn=-10.136;
 block(urn,1.284,-1.136,.557,.116,.404,nickel,.067,.028);
 disc(urn,1.691,-1.157,.191,.527,nickel,18);
 for(const y of [1.431,1.842,1.919])disc(urn,y,-1.157,.203,.042,brass,18);
 oval(urn,1.97,-1.157,.19,.047,.19,nickel);
 oval(urn,2.024,-1.157,.038,.037,.038,ink);
 for(const s of [-1,1]){
   disc(urn+s*.189,1.442,-1.157,.028,.209,ink);
   rod(urn+s*.1,1.513,-1.008,urn+s*.119,1.482,-.887,.019,nickel);
   rod(urn+s*.107,1.562,-.973,urn+s*.174,1.586,-.824,.022,ink)
 }


 // Stitched vinyl booths with contrasting welting. A pair of shakes in the
 // first, coffee with cherry pie in the other. Table edge clears the glass.
 layer('Booths • candy apple');
 function boothSeat(x,dir){
   const z=.954;
   block(x+dir*.134,.414,z,.453,.409,1.03,walnut,.062,.029);
   block(x+dir*.151,.572,z,.493,.041,1.056,nickel,.068,.012);
   block(x+dir*.146,.66,z,.52,.152,1.038,cherry,.082,.041);
   block(x,.906,z,.17,.958,1.081,wine,.072,.047);
   const bx=x+.058*dir;
   face(bx,.925,1.481,.217,.918,.136,cherry,.074,.042,true,5);
   for(let j=0;j<6;j++){
     const b=.533+j*.167;
     block(x+dir*.075,1.044,b,.149,.652,.181,j%2?cherry:0xdc2941,.07,.032,true,false,3)
   }
   for(const y of [1.315,1.362])block(x+dir*.043,y,z,.207,.027,1.077,ivory,.055,0,false,false,3);
   for(const z0 of [.422,1.505])for(let j=-1;j<=1;j++)
     block(bx+j*.052,.916,z0,.018,.571,.098,0xfa6a53);
   for(const z0 of [.431,1.502])dotFace(bx,1.18,z0,.031,.126,brass,8);
 }
 // A matching sill bridges the inside wall and outside line of trim.
 for(const [a,b]of [[-12.082,-5.583],[-4.469,-3.71]])block((a+b)*.5,.871,1.549,b-a,.044,.244,ivory,.01);
 for(const x of [-12.513,-3.287])block(x,.87,Z,.166,.044,3.377,ivory);
 // Reuse a soft contact footprint on the counter and tables.
 const contact=tile(1151,219,200,200,(p,w,h)=>spot(p,100,100,96,'#4e1026b5'));
 function pad(x,y,z,w,d){
   decal(contact,[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]],'Glazing')
 }
 for(const [i,x] of [-11.077,-9.005].entries()){
   for(const dir of [-1,1])boothSeat(x-dir*.841,dir);
   disc(x,.249,.938,.319,.092,nickel,24,true,.189);
   disc(x,.633,.938,.061,.779,nickel,14);
   disc(x,.951,.938,.068,.097,brass,12,true,.251);
   block(x,1.012,.933,.965,.084,1.043,nickel,.139,.023);
   line(x,1.018,.933,.967,.018,1.045,lipstick,.139);
   block(x,1.064,.933,.952,.034,1.032,0xffe3a0,.134,.015,true);
   pad(x,1.082,1.217,.664,.353);
   // Napkin caddy and condiment bottles.
   face(x-.105,1.175,1.215,.163,.187,.149,nickel,.029);
   face(x-.105,1.183,1.297,.112,.116,.016,well,.026);
   block(x-.105,1.212,1.314,.081,.08,.022,milk);
   for(let j=0;j<=1;j++){
     const col=j?0xffb526:cherry,xx=x+.068+j*.115;
     disc(xx,1.16,1.214,.046,.157,col);
     disc(xx,1.259,1.214,.046,.051,col,10,true,.022);
     disc(xx,1.308,1.214,.022,.054,milk,10,true,.009);
     disc(xx,1.163,1.214,.047,.046,ivory);
   }
 }
 layer('Dishes • diner service');
 const wisps=[];
 function coffee(x,y,z,s=1){
   pad(x,y+.003,z,.397,.371);
   disc(x,y+.011,z,.146,.018,ivory,22,false,.157);
   disc(x,y+.028,z,.152,.017,0xfff1c0,22,false,.161);
   disc(x,y+.111,z,.073,.157,milk,22,true,.104);
   disc(x,y+.145,z,.098,.012,turquoise,22,false);
   disc(x,y+.189,z,.104,.011,milk,22,false);
   disc(x,y+.196,z,.089,.005,0x57202b,22,false);
   arc(x+s*.094,y+.12,z,.056*s,.045,.014,ivory,-1.8,1.8,10);
   wisps.push([x,y+.191,z]);
 }
 function shake(x,y,z,c,dir){
   pad(x,y+.003,z,.34,.34);
   disc(x,y+.021,z,.082,.025,nickel,16,true,.049);disc(x,y+.058,z,.026,.067,brass,14);
   disc(x,y+.19,z,.048,.201,c,16,true,.092);
   for(const h of [.145,.256])disc(x,y+h,z,h<.2?.063:.087,.018,ivory,16,false);
   rod(x,y+.225,z,x+dir*.076,y+.471,z,.013,lipstick,8,false);
   for(let i=0;i<4;i++)oval(x,y+.291+.021*i,z,.091-i*.018,.03,.091-i*.018,milk,false,10,6);
   oval(x,y+.393,z,.034,.036,.034,cherry);
 }
 function pie(x,y,z,r){
   pad(x,y+.002,z,r*2.35,r*2.13);
   disc(x,y+.014,z,r*1.13,.026,milk,24,true,r*1.19);
   disc(x,y+.065,z,r*.87,.088,0xd16b2c,20,true,r);
   disc(x,y+.106,z,r,.018,0xb01835,20,false);
   for(let j=0;j<16;j++){
     const a=TAU*j/16;
     oval(x+r*.951*cos(a),y+.12,z+r*.951*sin(a),r*.212,.03,r*.203,0xf9aa44,true,7,4)
   }
   for(let i=-2;i<=2;i++){
     const t=i*.334,l=sqrt(1-t*t)*r*1.96;
     block(x+t*r,y+.124,z,r*.145,.022,l,0xffbc61);
     block(x,y+.138,z+t*r,l,.022,r*.145,0xffc664)
   }
   oval(x,y+.16,z,.042,.044,.042,cherry)
 }
 shake(-11.303,1.081,.865,0xe78461,-1);shake(-10.819,1.081,.741,0xf987ac,1);
 coffee(-9.177,1.081,.739,-1);pie(-8.776,1.081,.875,.145);
 coffee(-7.961,1.228,-1.063);coffee(-11.379,1.228,-1.028);
 for(const x of [-8.894,-10.15,-6.45])pad(x,1.229,-1.133,.644,.562);
 // A raised pie stand beside the record selector.
 block(-6.844,.655,1.111,1.952,.913,.706,walnut,.11,.035);
 block(-6.844,1.107,1.111,2.014,.1,.778,nickel,.125,.026);
 block(-6.844,1.167,1.111,2.014,.052,.776,0xffde98,.123,.019);
 for(let i=0;i<17;i++)block(-7.687+i*.106,.687,1.481,.053,.671,.027,0xbc5a32);
 disc(-7.354,1.219,1.104,.214,.052,milk,18,true,.096);
 disc(-7.354,1.29,1.104,.047,.123,turquoise,12,true,.074);
 disc(-7.354,1.367,1.104,.307,.041,ivory,26);
 pie(-7.354,1.389,1.104,.215);
 // Blown-glass cloche. A lathed rim meets the plate and the knob, even at a side view.
 {
   const rings=[[.28,1.394],[.282,1.408],[.272,1.417],[.268,1.555],[.261,1.627],[.237,1.687],[.206,1.73],[.161,1.763],[.101,1.79],[.048,1.806],[.01,1.806]];
   const nn=44,v=[],uv=[],idx=[];
   for(let j=0;j<rings.length;j++)for(let i=0;i<=nn;i++){
     const [r,y]=rings[j],a=i/nn*TAU-PI;
     v.push(-7.354+r*sin(a),y,1.104+r*cos(a));uv.push(i/nn,j/(rings.length-1));
     let k=j*(nn+1)+i;if(i&&j)idx.push(k-nn-2,k-nn-1,k,k-nn-2,k,k-1);
   }
   const cloche=texture(512,192,(p,w,h)=>{
     grad(p,w,h,['#fff7e657','#ffeeac18','#fff4c60a','#ffedb710','#fff8d490']);
     for(let x of [47,171,330,489]){spot(p,x,96,35,'#fff8b95e');inkLine(p,'M'+x+' 47 L'+(x-8)+' 87','#fffac3bd',7)}
     inkLine(p,'M202 45 L197 71','#fffbe9a8',4)
   });
   addMesh('Glass • pie keeper',geometry(v,idx,uv),{transparent:true,depthWrite:false,map:cloche});
   disc(-7.354,1.81,1.104,.032,.035,brass);
   oval(-7.354,1.853,1.104,.046,.038,.046,brass);
 }
 // A tabletop jukebox, with a convex arch, coin return and diamond grille.
 layer('Jukebox • selector 08');
 {
   const x=-6.419,y=1.194,z=1.13;
   face(x,y+.316,z,.709,.615,.419,walnut,.091,.054);
   dotFace(x,y+.599,z,.354,.392,walnut,28);
   face(x,y+.319,1.337,.672,.546,.07,petrol,.053,.022);
   dotFace(x,y+.594,1.341,.323,.063,well,32);
   for(const [r,c,t]of [[.331,brass,.021],[.295,honey,.028],[.259,ice,.015],[.233,cherry,.017],[.202,brass,.01]]){
     const pts=[[x+r,y+.128,1.385],[x+r,y+.592,1.385]];
     for(let i=1;i<=20;i++)pts.push([x+r*cos(i*PI/20),y+.592+r*sin(i*PI/20),1.385]);
     pts.push([x-r,y+.128,1.385]);pipe(pts,t,c,false,7);
   }
   dotFace(x,y+.594,1.383,.163,.02,0xffbe47,24,false);
   dotFace(x,y+.594,1.405,.128,.025,0x853832,22);
   dotFace(x,y+.594,1.424,.066,.017,ivory,20,false);
   face(x,y+.519,1.411,.42,.169,.061,nickel,.024);
   for(let j=0;j<3;j++)for(let i=0;i<4;i++)line(x-.147+i*.097,y+.479+j*.042,1.445,.084,.027,.014,(i+j)%3?honey:milk)
   for(let i=-4;i<=4;i++){
     const a=i*.05;
     const l=max(-.187,(-.133-a)/.69),r=min(.187,(.133-a)/.69);
     for(const s of [-1,1])rod(x+s*l,y+.28+a+.69*l,1.383,x+s*r,y+.28+a+.69*r,1.383,.006,brass,5)
   }
   for(const k of [-1,1]) rod(x+k*.19,y+.141,1.39,x+k*.19,y+.433,1.39,.009,brass);
   face(x,y+.084,1.406,.692,.101,.097,brass,.042);
   for(const s of [-1,1])dotFace(x+s*.253,y+.403,1.428,.038,.06,lipstick,12);
   // A small cast grille and an inset record on the reverse.
   face(x,y+.305,.908,.441,.463,.052,petrol,.057,.024);
   for(let i=0;i<6;i++)block(x,y+.188+i*.048,.866,.315,.017,.04,brass);
   dotFace(x,y+.657,.912,.152,.049,brass,24);
   dotFace(x,y+.657,.878,.125,.033,ink,24);dotFace(x,y+.657,.858,.052,.027,lipstick,16);
   pad(x,1.195,1.147,.884,.614);
   lamp(x,y+.54,1.504,1.463,1.35,0xff9131,.41);
 }
 // Small pendants and a row of individual lights along the pass.
 layer('Pendants • opal and ruby');
 for(const [x,z,q]of [[-11.077,.95,1],[-9.005,.95,1],[-7.367,.997,.78],[-10.92,-1.025,.67],[-8.142,-1.025,.67],[-5.678,-1.025,.67]]){
   const y=z>0?1.933+(1-q)*.5:2.006;
   disc(x,2.33,z,.067*q,.063,brass);
   rod(x,2.35,z,x,y+.12,z,.015*q,well);
   disc(x,y+.156*q,z,.066*q,.129*q,brass,12);
   disc(x,y+.068*q,z,.221*q,.132*q,cherry,22,true,.072*q);
   disc(x,y+.01,z,.226*q,.031,brass,22);
   disc(x,y-.008,z,.217*q,.023,milk,22,false);
   oval(x,y-.024*q,z,.159*q,.105*q,.159*q,0xfffbd5,false,15,8);
   lamp(x,y-.043,z+.158,1.77*q,1.63*q,0xffae3a,.87);
 }
 for(const x of [-11.08,-9.01,-6.852])lamp(x,1.376,1.69,3.24,1.556,0xff933e,.179);
 for(const x of [-10.563,-8.71,-6.87,-4.97]){
   block(x,2.312,-2.307,1.685,.099,.288,walnut,.027);
   line(x,2.251,-2.32,1.574,.035,.166,milk,.066);
   lamp(x,2.183,-2.082,2.841,1.632,0xffc350,.493)
 }
 const steam=texture(128,196,(p,w,h)=>{
   const g=p.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fff2ca00');g.addColorStop(.68,'#fff4cd99');g.addColorStop(1,'#fffcdf44');
   p.filter='blur(4px)';inkLine(p,'M47 191 C86 133 3 120 49 57 Q65 32 45 2 M87 182 C123 133 57 122 87 69 Q104 43 80 13',g,8)
 });
 const steamObj=wisps.map(([x,y,z])=>{
   const m=addMesh('Coffee steam',geometry([-.1,0,0,.1,0,0,.1,.35,0,-.1,.35,0],[0,1,2,0,2,3],[0,0,1,0,1,1,0,1]),{map:steam,transparent:true,depthWrite:false,blending:AdditiveBlending});
   m.position.set(x,y,z);return m;
 });
 // Finalize draws. Decal sheets have separate dimmers for the door and closing time.
 for(const [name,b]of Object.entries(streams)){
   if(!b.idx.length)continue;
   const m=addMesh(name,geometry(b.pos,b.idx,null,b.col),{vertexColors:true});
   mats[name]=m.material;
   if(/Pantry|Dishes|Pend[a-z]+|Interior|Diner|Booth|Jukebox|Counter|Supper/.test(name))lightMaps.push(m.material);
 }
 const map=own(new CanvasTexture(atlas));map.colorSpace=SRGBColorSpace;map.anisotropy=4;
 for(const [name,b]of Object.entries(sheets)){
    const blend=['Glazing','Open light','Steam'].includes(name);
    const m=addMesh(name,geometry(b.pos,b.idx,b.uv,null),{map,transparent:blend,depthWrite:!blend,alphaTest:blend?0:.25});
    mats[name]=m.material;
    if(name!=='Open light'&&name!=='Glazing') lightMaps.push(m.material);
 }
 function update(t,hush=0,flip=0,hello=-20) {
   const dim=.75*hush+.25*flip;
   const pulse=.982+.012*sin(3.1*t)+.006*sin(23*t);
   for(const mat of lightMaps)mat.color.setRGB(1-.958*dim,1-.934*dim,1-.736*dim);
   for(const [s,o]of glows)s.material.opacity=o*(1-.86*dim);
   if(flip>=.5&&!moon)moon=signArt(true);
   sign.material.map=flip<.5?signTex:moon;
   const amp=abs(1-2*flip);
   sign.material.opacity=pulse*amp;
   pink.material.opacity=.255*pulse*amp;
   saucer.material.opacity=.215*pulse*amp;
   beacon.material.opacity=.32+.72*max(0,cos(3.7*t))**12;
   flair.material.opacity=beacon.material.opacity*.57;
   mats['Open light'].opacity=1-max(flip,hush);
   chase.forEach((l,i)=>{const strength=gauss(hello,.06*i,.15);l.visible=strength>.009;l.material.opacity=strength*1.48;});
   steamObj.forEach((s,i)=>{const k=t*1.75+i*2.1;s.rotation.z=.137*sin(k);s.scale.y=1+.136*cos(k);s.material.opacity=(.689+.24*sin(k+.6))*(1-dim)});
 }
 update(0);return {group:root,update};
}
