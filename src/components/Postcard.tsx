import { useEffect, useRef, useState } from 'react';

// Print at twice the drawing resolution, independently of display density.
function printCard(special:boolean) {
  const canvas=document.createElement('canvas');
  canvas.width=2400;canvas.height=1560;
  const c=canvas.getContext('2d')!;
  c.scale(2,2);c.lineCap='round';c.lineJoin='round';c.textAlign='center';
  const paper='#ffefd0', gold='#ffce5a', teal='#67e3d6', ink='#28213a', red='#de4a48', pink='#ff91ae';
  function rect(x:number,y:number,w:number,h:number,color:string,r=0) {
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function oval(x:number,y:number,w:number,h:number,color:string,angle=0) {
    c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function line(d:string,color:string,width:number) {
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
  }
  function fill(d:string,color:string) {c.fillStyle=color;c.fill(new Path2D(d));}
  function title(txt:string,x:number,y:number,font:string,color:string,w:number) {
    c.font=font;c.fillStyle=color;c.fillText(txt,x,y,w);
  }
  function star(x:number,y:number,size:number,color:string) {
    c.save();c.translate(x,y);c.scale(size,size);
    fill('M0 -1 Q.06 -.09 .78 0 Q.06 .1 0 1 Q-.06 .1 -.78 0 Q-.06 -.09 0 -1',color);
    c.restore();
  }
  let seed=83078;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  rect(0,0,1200,780,paper);
  for(let i=0;i<38;i++){
    rect(30+i*30,14,19,5,i%2?red:'#117887');
    rect(30+i*30,761,19,5,i%2?red:'#117887');
  }
  c.save();c.beginPath();c.roundRect(30,30,1140,653,19);c.clip();
  const sky=c.createLinearGradient(0,40,0,670);
  sky.addColorStop(0,'#111d43');sky.addColorStop(.52,special?'#52335f':'#125172');
  sky.addColorStop(.85,special?'#f68a7a':'#43b8af');sky.addColorStop(1,gold);
  c.fillStyle=sky;c.fillRect(0,0,1200,700);
  for(let i=0;i<480;i++){
    const x=random()*1200,y=random()*630,r=.55+random()*1.3;
    oval(x,y,r,r,random()<.6?'#ffe4ae99':'#fffdd48a');
  }
  for (const [x,y,r] of [[94,202,15],[614,108,18],[508,356,14],[1089,124,12],[709,128,9],[82,432,8],[1121,283,16],[601,472,23],[458,491,8],[548,541,10]])star(x,y,r,gold);
  // A ringed planet beyond the diner.
  c.save();c.translate(389,459);c.rotate(-.34);
  oval(0,0,110,22,ink);oval(0,0,108,22,teal);oval(0,0,86,14,'#326485');
  oval(0,0,55,55,'#ff987c');oval(-6,-9,46,44,'#ffd076');
  line('M-100 7 Q-20 32 90 9',teal,10);line('M-100 8 Q-12 35 90 10',paper,2);
  c.restore();
  // A little streamliner at the edge of space.
  fill('M0 598 Q96 551 237 571 T525 592 L621 700 H0Z','#192947');
  for(let i=0;i<95;i++)oval(random()*533,603+random()*75,2+random()*7,3,'#283858');
  c.save();c.translate(78,469);
  rect(11,2,284,114,ink,7);rect(20,12,266,90,'#f67557');
  rect(21,20,264,56,gold);
  for(let i=0;i<7;i++){
    rect(28+i*37,54,29,20,red,6);rect(21+i*37,19,5,60,ink);
  }
  rect(17,77,270,8,teal);rect(22,91,257,4,paper);
  rect(207,20,43,96,'#146975');rect(213,26,30,59,paper);
  rect(-1,-12,306,24,ink,9);rect(1,-5,300,7,teal,3);
  rect(32,-76,207,64,ink,13);rect(38,-70,195,51,teal,9);rect(42,-66,187,43,ink,6);
  title('D I N E R',136,-32,'italic 900 35px sans-serif','#ff887d',167);
  rect(279,-88,6,82,ink);oval(282,-90,8,8,red);
  c.restore();
  // Hand-painted title with a stepped shadow.
  c.save();c.translate(331,222);c.rotate(-.082);
  for(const [dy,color] of [[12,ink],[6,red],[0,paper]] as const){
    title('Kitten',-19,dy,'italic 900 129px Georgia,serif',color,442);
    title('accomplished!',3,89+dy,'italic bold 89px Georgia,serif',color,536);
  }
  line('M-226 118 Q-81 99 127 114 Q208 120 249 105',gold,5);
  c.restore();
  title('G R E E T I N G S   F R O M   I N T E R S T A T E   8',323,94,'bold 18px sans-serif',teal,493);
  // Clementine's bib, collar and bell.
  const fur='#efb575',mar='#c47b48',white='#fff8e8';
  oval(860,623,210,217,'#d69259');
  oval(861,632,193,201,white);
  rect(705,469,308,78,'#046370',37);rect(711,477,296,55,teal,27);
  oval(854,551,32,32,ink);oval(854,549,29,29,gold);oval(846,538,8,6,paper);
  line('M828 554 H880',ink,5);oval(854,560,5,7,ink);
  // Ears, blaze and stripe pattern.
  c.save();c.translate(851,338);c.rotate(.075);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    fill('M65 -121 Q178 -254 202 -223 Q225 -192 206 -30Z',fur);
    fill('M103 -120 Q181 -204 186 -186 Q197 -168 189 -66Z','#f79887');
    c.restore();
  }
  oval(0,0,229,175,fur);
  c.save();c.clip();
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    fill('M7 -179 Q9 -116 25 -68 Q33 -94 25 -179Z M41 -178 Q47 -111 75 -89 Q69 -134 64 -178Z M232 -53 Q126 -20 236 -25Z M232 -6 Q141 6 232 19Z',mar);
    c.restore();
  }
  // The same narrow white blaze and broad cheeks as the diner model.
  fill('M-236 9 C-166 22 -107 60 -55 28 C-19 8 -25 -48 4 -112 C16 -63 14 4 54 25 C105 53 166 24 236 7 V185 H-236Z',white);
  c.restore();
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    if(special)line('M56 5 Q98 -46 136 3',ink,13);
    else {oval(95,-5,33,42,ink);oval(84,-21,10,12,paper);oval(106,10,4,5,gold);}
    oval(144,49,30,13,'#ffac97');
    line('M0 58 Q18 91 52 64',ink,8);
    for(let i=0;i<3;i++){
      oval(62+i*12,45+i%2*12,3,3,mar);
      const whisker='M98 '+(66+i*12)+' Q172 '+(59+i*24)+' 264 '+(26+i*42);
      line(whisker,'#bd835448',6);
      line(whisker,white,3);
    }
    c.restore();
  }
  fill('M-20 42 Q-24 26 0 30 Q24 26 20 42 Q0 75 -20 42',ink);
  oval(0,38,14,7,'#ed7266');
  if(special){
    c.rotate(-.16);fill('M-76 -179 L-97 -252 L-40 -219 L0 -280 L40 -219 L97 -252 L76 -179Z',gold);
    line('M-77 -174 L77 -174',paper,9);
    for(const x of [-97,0,97])oval(x,x?-252:-278,10,10,paper);
    star(0,-217,25,red);
  }
  c.restore();
  rect(30,602,1140,90,'#0e6676');rect(30,604,1140,9,teal);
  for(let i=0;i<24;i++)rect(30+i*48,631+(i%2)*26,48,26,'#0a4a5c');
  for(const x of [716,1003]){
    oval(x,609,85,24,'#18344a');oval(x,594,73,47,white);
    for(const a of [-23,23])line('M'+(x+a)+' 633 q-5 -12 1 -24','#e7ac7f',6);
  }
  // One saucer of the nightly special.
  fill('M403 571 H606 L576 645 H434Z',red);rect(397,565,215,20,paper,9);
  if(special){
    // Biscuit ears and a cherry, just like the sundae on the counter.
    fill('M435 522 L441 463 Q480 483 485 511 M527 511 Q532 483 571 463 L577 522',gold);
    oval(506,534,77,54,pink);
    for(const x of [480,532])oval(x,537,5,7,ink);
    for(const x of [459,553])oval(x,547,9,4,'#f86480');
    line('M492 548 Q498 557 506 546 Q514 557 520 548',ink,4);
    oval(506,545,5,3,ink);
    // Place each candy on the cream, away from the cherry and eyes.
    oval(506,494,43,21,white);oval(481,499,21,14,white);
    oval(531,500,21,14,white);oval(503,482,28,15,white);
    line('M476 497 l7 -4 M517 490 l6 4',red,5);
    line('M495 490 l4 6 M534 498 l5 -3','#149b97',5);
    line('M507 503 l7 -2 M486 481 l6 2','#f2ab30',5);
    oval(512,456,22,22,red);oval(504,448,6,6,paper);
    line('M516 439 Q525 400 556 412',ink,6);
  }else{
    for(let i=0;i<38;i++)oval(429+random()*141,563-random()*25,15,11,i%2?'#b7562f':gold,i);
  }
  title(special?'DESSERT':'SUPPER',506,623,'900 23px sans-serif',paper,138);
  c.restore();
  title('MERIDIAN  VOYAGER',203,731,'900 22px sans-serif','#116571',295);
  title(special?'Eight suppers, eight desserts.':'Eight suppers, eight happy nights.',600,732,'italic bold 27px Georgia,serif',ink,438);
  title('Love, Clementine',985,732,'italic bold 31px Georgia,serif',red,261);
  const pixels=c.getImageData(0,0,canvas.width,canvas.height);
  for(let i=0;i<pixels.data.length;i+=4) {
    const delta=(random()-.5)*12;
    for(let j=0;j<3;j++)pixels.data[i+j]+=delta;
  }
  c.putImageData(pixels,0,0);
  return canvas.toDataURL('image/png');
}

export function Postcard({special,close,watch}:{special:boolean;close:()=>void;watch:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [sweet,setSweet]=useState(special);
  const [picture,setPicture]=useState('');
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useEffect(()=>setPicture(printCard(sweet)),[sweet]);
  return <dialog ref={ref} className="postcard" aria-label="A souvenir from Clementine"
    onCancel={close} onKeyDown={e=>e.stopPropagation()}>
    <img alt={"Kitten accomplished! Clementine at the Interstate 8 diner with "+(sweet?"a crown and dessert":"her supper")} src={picture||undefined}/>
    <div>
      <button className="btn" onClick={watch}>Watch ending</button>
      {special && <button className="btn" onClick={()=>setSweet(v=>!v)}>{sweet?"Supper card":"Dessert card"}</button>}
      <a className="btn btn-primary" download={sweet?"Clementine-Dessert.png":"Clementine-Supper.png"} href={picture}>Save PNG</a>
      <button className="btn" onClick={close}>Close</button>
    </div>
  </dialog>;
}
