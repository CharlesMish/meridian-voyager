// One real line per night, in 60 Hz frames. Each tuple is:
// first boost, hold right + boost, third boost, release right,
// start and stop of an earlier steering adjustment and its direction.
export const lines = [
  [
    [141,517,557,610,327,350,1],
    [109,498,556,558,356,373,1],
    [109,510,567,598,173,196,0],
    [140,525,581,585,159,183,0],
    [90,512,556,573,269,290,-1],
    [144,558,609,644,159,203,1],
    [144,558,609,644,159,203,1],
    [110,593,657,630,99,123,-1]
  ],
  [
    [140,524,577,599,404,414,-1],
    [106,485,543,545,356,373,1],
    [106,497,554,585,173,196,0],
    [143,512,562,589,238,270,0],
    [92,493,533,566,198,217,-1],
    [107,544,582,616,135,168,1],
    [112,510,563,596,230,263,1],
    [114,590,658,630,99,122,-1]
  ]
];
export function trace(s,night,rate=60) {
  const [a,b,c,d,u,v,dir]=lines[s.extra===10?0:1][night];
  const points=[];
  s.reset().launch();
  for(let i=0;i<24*rate && s.mode==='flight';i++){
    const frame=Math.floor(i*60/rate);
    s.setThrust(frame>=b&&frame<d ? 1 : frame>=u&&frame<v ? dir : 0);
    if((frame===a||frame===b||frame===c) && frame!==Math.floor((i-1)*60/rate))s.boost();
    s.step(1/rate);
    points.push([s.rocket.x,s.rocket.z]);
  }
  return points;
}
