import test from 'node:test';
import assert from 'node:assert/strict';
import { OrbitSystem, PRESETS, BOUNDS } from '../src/vendor/meridian-orbit-kit.js';
import {
  exitHalfAngle, exitLimit, throughExit, wingtip, missLabel, openIds, fastCues,
  suppers, nextSupperNight, supperName, takeRadius, isHighwayTake, readRecords, saveEscape,
} from '../src/game/interstate.js';

test('the diner suggests the next unserved night, wraps around and stops when full', () => {
  assert.equal(nextSupperNight(0), 0);
  assert.equal(nextSupperNight(3), 2);
  assert.equal(nextSupperNight(0b01110, 1), 4);
  assert.equal(nextSupperNight(0b11111011, 3), 2);
  assert.equal(nextSupperNight(0b11111, 4), 5);
  assert.equal(nextSupperNight(0b11111111, 7), -1);
});

function setup(night, id=openIds[0]) {
  const s = new OrbitSystem(PRESETS.find(p=>p.id===id));
  s.setSupper(true,night);
  return s;
}

test('the eight evenings are selectable only at the pad, with separate records and old replay names intact', () => {
  assert.deepEqual(suppers.map(d=>d.radius),[185,190,195,200,205,210,215,220]);
  assert.equal(takeRadius('Supper Run · +15%',BOUNDS),185);
  assert.equal(takeRadius('The Open Road · +10%',BOUNDS),145);
  assert.equal(takeRadius('Custom',BOUNDS),145);
  const slots = new Set(), db = new Map();
  const saved = globalThis.localStorage;
  try {
    globalThis.localStorage = {getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
    for (const id of openIds) for (const [n,{radius}] of suppers.entries()) {
      const s=setup(n,id);
      const name=supperName(s.extra,n);
      assert(isHighwayTake(name));
      assert.equal(takeRadius(name,BOUNDS),radius);
      s.setSupper(true,8);
      s.launch();
      s.setSupper(false,0);
      assert.equal(s.bounds,radius);
      assert.equal(s.flight.clone().bounds,radius);
      assert.equal(s.reset().launch().interstate.night,n);
      const run=s.interstate;
      assert.equal(readRecords(run.slot).time,null);
      slots.add(run.slot);
      Object.assign(run,{escaped:true,exitSpeed:25});
      saveEscape(run,10+n,readRecords(run.slot));
      assert.equal(readRecords(run.slot).time,10+n);
    }
    assert.equal(slots.size,16);
    assert.equal(db.size,16);
  } finally {
    if (saved===undefined) delete globalThis.localStorage;
    else globalThis.localStorage=saved;
  }
});

test('Fast exit reaches every shop on both masses at 30, 60 and 120 Hz', () => {
  for (const rate of [30,60,120]) for (const id of openIds) {
    let previous=Infinity;
    for (const [n,{radius}] of suppers.entries()) {
      const s=setup(n,id).launch();
      const [first,on,third,off]=fastCues[s.extra].map(t=>Math.round(rate*t));
      let prediction;
      for (let i=0; i<16*rate && s.mode==='flight'; i++) {
        if ([first,on,third].includes(i)) assert(s.boost());
        s.setThrust(i>=on && i<off ? 1:0);
        if (i===off) prediction=s.predict();
        s.step(1/rate);
      }
      assert(s.interstate.cleanBreak && prediction.cleanBreak);
      assert.equal(s.mode,'arrived');
      assert.equal(s.interstate.exitSpeed,prediction.exitSpeed);
      assert.equal(s.interstate.angle,prediction.exitAngle);
      assert(Math.abs(Math.hypot(s.rocket.x,s.rocket.z)-radius)<1e-9);
      assert(s.interstate.exitSpeed<previous);
      previous=s.interstate.exitSpeed;
    }
  }
});

test('wingtip allowance is physical, inclusive and specific to Supper Run',()=>{
  assert(!throughExit(exitHalfAngle+1e-5,BOUNDS));
  for (const {radius:r} of suppers) for(const side of [-1,1]) {
    assert(throughExit(side*(exitHalfAngle+.1/r), r));
    assert(throughExit(side*(exitHalfAngle+wingtip/r),r));
    assert(!throughExit(side*(exitHalfAngle+(wingtip+.0001)/r),r));
    assert.equal(missLabel(side*(exitLimit(r)+.00001),r),'<0.1° '+(side<0?'left':'right'));
    assert.equal(missLabel(side*(exitLimit(r)+.006),r),'0.3° '+(side<0?'left':'right'));
  }
});

test('both posts agree with prediction including high-speed glancing crossings',()=>{
  for (const [n,{radius:r}] of suppers.entries()) for(const side of [-1,1]) {
    for(const offset of [-1.35,-.005,.005,1.35]) for(const slant of [-58,0,58]) {
      const s=setup(n);
      // Start very close to the field edge on a line through the chosen point.
      const angle=side*(exitLimit(r)+offset/r);
      const dir=angle+slant*Math.PI/180;
      const speed=135, step=1/240;
      Object.assign(s.pad,{
        x:r*Math.sin(angle)-Math.sin(dir)*speed*step*.5,
        z:-r*Math.cos(angle)+Math.cos(dir)*speed*step*.5,
        angle:dir*180/Math.PI-90, speed,
      });
      s.launch();
      const forecast=s.predict(step,1);
      const last=forecast.points.at(-1);
      const [event]=s.step(step);
      assert.equal(s.mode,offset<0?'arrived':'lost');
      assert.equal(forecast.end,offset<0?'escaped':'lost');
      assert.equal(forecast.end,event.type);
      assert.equal(last.x,s.rocket.x);
      assert.equal(last.z,s.rocket.z);
      assert.equal(last.x,event.x);
      assert.equal(last.z,event.z);
    }
  }
});

test('3D aperture, arc endpoints, post centers and chart ticks share the scoring limit', async () => {
  // Load the real Three.js meshes without starting a renderer.
  const { build } = await import('esbuild');
  const { outputFiles } = await build({
    entryPoints: ['src/game/interstate-view.ts'], bundle: true, format: 'esm', write: false,
  });
  const { makeExit, drawExit } = await import('data:text/javascript;base64,' +
    Buffer.from(outputFiles[0].contents).toString('base64'));
  for (const r of [BOUNDS, ...suppers.map(s=>s.radius)]) {
    const limit = exitLimit(r);
    const { group } = makeExit(item=>item, r);
    const [arc, left, right] = group.children.slice(-3);
    const veil = group.children.length===4 ? group.children[0].geometry.attributes.position : null;
    const curtain = arc.geometry.attributes.position;
    const ticks = [];
    let ends;
    drawExit({
      save(){}, restore(){}, translate(){}, moveTo(){}, lineTo(){}, stroke(){}, beginPath(){},
      rotate(angle){ ticks.push(angle); },
      arc(x,y,radius,a,b){ ends = [radius, a, b]; },
    }, 50, 60, r, .35, 3);
    assert.deepEqual(ends, [r*.35, -Math.PI/2-limit, -Math.PI/2+limit]);
    assert.deepEqual(ticks, [-limit,limit]);
    for (const side of [-1,1]) {
      const {position:p} = side===-1 ? left : right;
      assert(Math.abs(Math.atan2(p.x, -p.z)-side*limit) < 1e-10);
      const j = side===-1 ? 0 : curtain.count-1;
      assert(Math.hypot(curtain.getX(j)-p.x,curtain.getZ(j)-p.z)<1e-4);
      if (r===BOUNDS) continue;
      assert(veil);
      let distance = Infinity;
      for (let i=0; i<veil.count; i++) {
        distance=Math.min(distance, Math.hypot(veil.getX(i)-p.x,veil.getY(i)-p.y,veil.getZ(i)-p.z));
      }
      assert(distance < 1e-4);
    }
  }
});

test('each optional dessert can be collected in a successful escape at either mass',()=>{
  for(const id of openIds) for(const n of suppers.keys()) {
    const s=setup(n,id).launch();
    assert(!s.interstate.treat);
    const [first,on,third,off]=fastCues[s.extra].map(t=>Math.round(60*t));
    // Move two burns and the release five frames earlier. The first
    // burn and turn depend on which side of the exit has the treat.
    const turn=on-(n%2 ? 0 : 5);
    const burns=[first-(n===0 || n%2 ? 5 : 0),on-5,third-5];
    for(let i=0;i<18*60 && s.mode==='flight';i++){
      s.setThrust(i>=turn && i<off-5 ? 1:0);
      if(burns.includes(i)) assert(s.boost());
      s.step(1/60);
    }
    assert.equal(s.mode,'arrived');
    assert(s.interstate.treat);
    assert(!s.reset().interstate.treat);
  }
});
