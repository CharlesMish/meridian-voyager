import {
  Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry,
  TorusGeometry, Vector3, type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Own = <T extends { dispose():void }>(item:T)=>T;
export type Visit = {time:number; rub:number; boarding:number|null};
export const boardDuration = 2.85;
const pi=Math.PI;
const ease=(x:number)=>{
  const v=Math.max(0,Math.min(1,x));
  return v*v*(3-2*v);
};

// The courier and the counter share the same local coordinates. The moving
// glove has an explicit contact point between Clementine's ears.
export function makeCourier(own:Own) {
  const root=new Group(), body=new Group(), helmet=new Group(), eyes=new Group();
  root.add(body); body.add(helmet); helmet.add(eyes);
  root.visible=false;
  const paint=own(new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const custard=0xffedcb, red=0xf05039, blue=0x19273e, brass=0xffb649, teal=0x119291;
  const key=new Vector3(.32,.74,.59).normalize(), normal=new Vector3();
  function part(parent:Group,geo:BufferGeometry,color:number,x:number,y:number,z:number,kind='suit'){
    const colors:number[]=[], base=new Color(color);
    for(let i=0;i<geo.attributes.position.count;i++){
      normal.fromBufferAttribute(geo.attributes.normal,i);
      const c=base.clone();
      if(kind==='suit'){
        c.multiplyScalar(.4+.67*Math.max(0,normal.dot(key)));
        c.b+=.047*Math.max(0,-normal.x);
      } else if(kind==='glass'){
        const f=Math.max(0,normal.y);
        c.lerp(new Color(0x0b808e),f*f);
        c.lerp(new Color(0x498dab),.24*Math.max(0,-normal.y)**3);
      }
      colors.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    const m=new Mesh(own(geo),paint);m.position.set(x,y,z);parent.add(m);return m;
  }
  const oval=(g:Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number,k='suit')=>
    part(g,new SphereGeometry(1,30,19).scale(w,h,d),c,x,y,z,k);
  const box=(g:Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number,r:number)=>
    part(g,new RoundedBoxGeometry(w,h,d,3,r),c,x,y,z);
  // Life-support pack, quilted suit, radio and neckerchief.
  box(body,teal,0,.79,-.224,.47,.59,.31,.095);
  box(body,brass,0,.82,-.33,.49,.12,.14,.03);
  oval(body,custard,0,.74,0,.316,.393,.27);
  oval(body,blue,0,.57,0,.326,.088,.273);
  box(body,brass,0,.579,.265,.139,.093,.036,.018);
  box(body,teal,0,.805,.261,.30,.19,.039,.025);
  for(let i=0;i<3;i++)oval(body,[red,brass,0x96fff1][i],-.075+.075*i,.816,.285,.023,.022,.012,'light');
  oval(body,red,0,1.03,0,.356,.113,.309);
  oval(body,red,-.279,.966,.042,.112,.102,.11);
  const scarf=box(body,red,-.367,.86,-.075,.122,.334,.112,.047);
  // Enamel helmet, smoked visor and two little reflected strip lights.
  helmet.position.y=1.444;
  oval(helmet,custard,0,0,0,.483,.463,.46);
  // Rolled seals give the faceplate a smooth silhouette in profile.
  oval(helmet,blue,0,-.017,.237,.467,.392,.241);
  part(helmet,new TorusGeometry(1,.096,16,72).scale(.441,.372,.66),blue,0,-.017,.3);
  part(helmet,new TorusGeometry(1,.058,16,72).scale(.435,.361,.57),brass,0,-.017,.353);
  part(helmet,new SphereGeometry(1,64,40).scale(.433,.356,.226),0x102033,0,-.017,.338,'glass');
  oval(helmet,0xbdf8f5,-.226,.17,.497,.085,.023,.012,'light').rotation.z=.43;
  oval(helmet,0xbdf8f5,-.323,.108,.468,.019,.016,.013,'light');
  for(const side of [-1,1]){
    oval(eyes,0xffdc88,side*.154,-.015,.55,.035,.072,.024,'light');
    for(const [xx,r,c] of [[.435,.194,blue],[.467,.17,teal],[.49,.116,custard],[.514,.074,red]]){
      oval(helmet,c,side*xx,-.008,.028,.056,r,r);
    }
  }
  part(helmet,new TorusGeometry(.057,.009,7,22,pi).rotateZ(pi),0xffc268,0,-.086,.56,'light');
  box(helmet,blue,-.369,.38,-.07,.028,.389,.028,.008);
  oval(helmet,brass,-.369,.584,-.07,.059,.059,.059);
  oval(helmet,0xfff1ba,-.355,.602,-.029,.02,.02,.016,'light');
  const feet=[-1,1].map(s=>{
    const leg=new Group();leg.position.set(s*.152,.493,0);body.add(leg);
    oval(leg,custard,0,-.19,0,.134,.227,.13);
    box(leg,teal,0,-.347,.046,.263,.193,.344,.077);
    box(leg,blue,0,-.435,.046,.272,.095,.358,.034);
    return leg;
  });
  const arms=[-1,1].map(()=>{
    const upper=oval(root,custard,0,0,0,.117,.5,.115);
    const elbow=oval(root,custard,0,0,0,.114,.112,.114);
    const fore=oval(root,custard,0,0,0,.109,.5,.11);
    const cuff=oval(root,red,0,0,0,.115,.063,.115);
    const glove=oval(root,teal,0,0,0,.134,.101,.122);
    const thumb=oval(root,teal,0,0,0,.06,.063,.062);
    return {upper,elbow,fore,cuff,glove,thumb};
  });
  const vertical=new Vector3(0,1,0), delta=new Vector3();
  function limb(mesh:Mesh,a:Vector3,b:Vector3){
    delta.subVectors(b,a);mesh.scale.y=delta.length()+.1;
    mesh.quaternion.setFromUnitVectors(vertical,delta.normalize());
    mesh.position.lerpVectors(a,b,.5);
  }
  const turn=new Quaternion();
  function pose(t:number,v:Visit|null){
    root.visible=!!v;
    if(!v)return 0;
    const b=v.boarding??-1, walking=ease(v.time/1.06);
    const board=ease(b/1.94), hop=ease((b-1.78)/.99), enter=ease((hop-.51)/.49);
    const reach=(1-ease(b/.29))*ease((v.rub-.64)/.52)*(1-ease((v.rub-2.89)/.51));
    const stroke=Math.sin((v.rub-1.15)*pi*2.44);
    const pace=b>=0 ? b*13.1 : v.time*11.7;
    const step=b>=0 ? Math.sin(board*pi)**.5 : Math.sin(walking*pi)**.5;
    const stride=Math.sin(pace)*step;
    root.position.set(-5.78+.57*walking+4.24*board+.97*hop,
      .104+.16*ease((board-.65)/.35)+1.92*Math.sin(hop*pi)+1.25*hop+.052*Math.abs(stride),
      2.35+.29*walking+.47*Math.sin(board*pi)-.65*board-1.90*hop);
    root.scale.setScalar(1-enter*.97);
    root.visible=enter<.995;
    const yaw=.52+.52*(1-walking)+1.09*board+.87*hop;
    body.rotation.y=yaw;
    body.position.y=.016*Math.sin(3.35*t);
    scarf.rotation.z=-.41-.22*step-.07*Math.cos(t*3.2);
    helmet.rotation.set(.08+.11*reach+.049*Math.sin(3*t),.12+.08*reach,-.09+.037*stroke*reach);
    eyes.scale.y=1-.91*Math.max(0,Math.cos(1.97*t))**46;
    feet.forEach((leg,i)=>leg.rotation.x=(i?1:-1)*stride*.57+.41*Math.sin(pi*hop));
    turn.setFromAxisAngle(vertical,yaw);
    arms.forEach(({upper,elbow,fore,cuff,glove,thumb},i)=>{
      const s=i?1:-1, contact=i?reach:0;
      const a=new Vector3(s*.257,.916,0).applyQuaternion(turn);
      const end=new Vector3(s*.35,.511,.12+s*stride*.233).applyQuaternion(turn);
      const mid=new Vector3(s*.38,.691,-.012+s*stride*.11).applyQuaternion(turn);
      end.lerp(new Vector3(-4.11+.061*stroke,1.958+.016*stroke,1.99).sub(root.position),contact);
      mid.lerp(new Vector3(.605,1.4,-.53),contact);
      limb(upper,a,mid);limb(fore,mid,end);elbow.position.copy(mid);
      cuff.position.lerpVectors(mid,end,.78);cuff.quaternion.copy(fore.quaternion);
      glove.position.copy(end); thumb.position.copy(end).add(new Vector3(-.062*s,.02,.092));
    });
    return reach;
  }
  return {root,pose};
}
