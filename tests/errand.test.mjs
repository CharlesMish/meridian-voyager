import test from 'node:test';
import assert from 'node:assert/strict';
import { Errand, routes } from '../src/game/errand.js';
import { suppers } from '../src/game/interstate.js';

function runTo(e, phase, rate, steer=0, lift=false) {
  for(let j=0;j<30*rate && e.phase!==phase;j++) e.step(1/rate,steer,lift);
  assert.equal(e.phase,phase);
}

test('every night is deliverable by the same physics at different frame rates',()=>{
  assert.equal(routes.length,suppers.length);
  for (const rate of [20,30,60,120]) for (const i of routes.keys()) {
    const e=new Errand(i);
    e.auto=true;
    runTo(e,'shop',rate);
    assert(!e.loaded);
    runTo(e,'loaded',rate);
    assert(e.loaded);
    runTo(e,'inbound',rate);
    runTo(e,'parked',rate);
    assert(e.slow && e.centered && e.h===0);
    runTo(e,'done',rate);
  }
});

test('a flyby does not take the tin, and landing waits for the first input',()=>{
  const e=new Errand(0);
  runTo(e,'shop',60);
  for(let j=0;j<160;j++)e.step(1/60,-1);
  assert.equal(e.phase,'shop');
  assert.equal(e.lock,0);
  for(let j=0;j<100 && !e.beam;j++)e.step(1/60,1);
  for(let j=0;j<30;j++)e.step(1/60,0,true);
  assert(e.lock>0 && e.lock<1);
  const partial=e.lock;
  e.step(.1);
  assert(e.lock>0 && e.lock<partial);
  runTo(e,"loaded",60,0,true);
  runTo(e,'approach',60);
  assert(e.loaded);
  for(let j=0;j<300;j++)e.step(1/60);
  assert.equal(e.phase,'approach');
  assert.equal(e.h,6.8);
});

test('a missed approach keeps the cargo and can be retried by hand',()=>{
  for(const n of routes.keys()){
    const e=new Errand(n);
    e.auto=true;
    runTo(e,'inbound',60);
    e.auto=false;
    runTo(e,'approach',60);
    runTo(e,'miss',60,1);
    assert(e.reason.includes('Right'));
    e.retry();
    assert(e.loaded && e.retries===1 && !e.auto);
    // Hold left, coast and make one braking burn. No analogue input or assist.
    const [release,lift,duration]=[[66,155,62],[66,155,62],[80,159,50],[60,155,58],[58,155,58],[72,155,62],[54,163,42],[40,147,62]][n];
    for(let i=0;i<360 && e.phase!=='done';i++) e.step(1/60,i<release?-1:0,i>=lift&&i<lift+duration);
    assert.equal(e.phase,'done','night '+(n+1)+' '+e.reason+' '+e.x+' '+e.vy);
  }
});

test('both horizontal drift and descent speed matter at contact',()=>{
  const e=new Errand(0);
  for (const [vx,vy,reason] of [[0,-3,'fast'],[3,-.8,'drift'],[-3,-.8,'drift']]) {
    e.switchTo('landing');
    Object.assign(e,{x:0,h:.001,vx,vy});
    e.step(1/60);
    assert.equal(e.phase,'miss');
    assert(e.reason.includes(reason));
  }
});

test('on the last night a stationary ship can skid, matching the diner succeeds',()=>{
  for(const match of [false,true]){
    const e=new Errand(7);
    e.switchTo('landing');
    e.dockTime=(Math.PI-e.padPhase)/e.route.frequency;
    Object.assign(e,{x:e.pad,h:.001,vy:-.5,vx:match?e.padV:0});
    e.step(1/60);
    assert(e.centered);
    assert.equal(e.phase,match?'parked':'miss');
    if(!match) assert.match(e.reason,/drift/);
  }
});

test('a pilot can catch every tin by steering left, then hoisting when aligned',()=>{
  for (const night of routes.keys()){
    const e=new Errand(night);
    runTo(e,'shop',60);
    for(let i=0;i<120 && !e.beam;i++)e.step(1/60,-1);
    assert(e.beam);
    for(let i=0;i<120 && !e.loaded;i++)e.step(1/60,0,true);
    assert(e.loaded,'night '+(night+1));
  }
});

test('a slip freezes the winch and rejoining the beam resumes it',()=>{
  const e=new Errand(0);
  e.switchTo('shop');
  e.x=e.target;
  e.step(.1,0,true);
  const partial=e.lock;
  assert(partial>0);
  e.x=e.target+1.26;
  e.step(.1,0,true);
  assert.equal(e.lock,partial);
  e.x=e.target;
  e.step(.1,0,true);
  assert(e.lock>partial);
});

test('the market planet stays in the window until the return tunnel',()=>{
  const e=new Errand(7);
  e.auto=true;
  runTo(e,'loaded',60);
  assert(e.loaded);
  for(let i=0;i<60;i++){
    assert.equal(e.phase,'loaded');
    assert(!e.homeSky);
    e.step(1/60);
  }
  runTo(e,'inbound',60);
  assert(e.homeSky);
  runTo(e,'landing',60);
  assert(e.homeSky);
});
