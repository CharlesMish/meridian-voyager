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
    const [release,lift,duration]=[[66,152,43],[66,152,43],[74,156,42],[66,156,42],[66,156,43]][n];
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
