import test from 'node:test';
import assert from 'node:assert/strict';
import { OrbitSystem, PRESETS, BOUNDS } from '../src/vendor/meridian-orbit-kit.js';
import {
  InterstateRun, coastRadius, fastCues, openIds, supperRadius, supperName,
  isHighwayTake, isSupperTake, readRecords, saveEscape,
} from '../src/game/interstate.js';

function road(id, far) {
  const s = new OrbitSystem(PRESETS.find(p => p.id === id));
  s.setSupper(far);
  return s.launch();
}

test('Supper Run changes the boundary only for the selected Open Road launch', () => {
  const s = road(openIds[0], true);
  assert.equal(s.bounds, 185);
  assert.equal(road(openIds[0], false).bounds, 145);
  s.setSupper(false);
  assert.equal(s.flight.bounds, supperRadius);
  s.reset().launch();
  assert(s.interstate.supper);
  s.load(PRESETS.find(p => p.id === 'four-poles'));
  s.setSupper(true);
  assert.equal(s.bounds, BOUNDS);
  assert.equal(s.interstate, null);
});

test('the same shortcut escapes locally and falls back before the wormhole', () => {
  for (const id of openIds) {
    const near = road(id, false), far = road(id, true);
    let maxRadius = 0;
    for (let i=0; i<11*60; i++) {
      for (const s of [near, far]) {
        if (s.mode !== 'flight') continue;
        s.setThrust(i < 35 ? -1 : 0);
        if (i === 83 || i === 133) s.boost();
        s.step(1/60);
      }
      if (near.mode === 'flight') {
        assert.equal(near.flight.x, far.flight.x);
        assert.equal(near.flight.z, far.flight.z);
      }
      maxRadius = Math.max(maxRadius, Math.hypot(far.flight.x, far.flight.z));
    }
    assert.equal(near.mode, 'arrived');
    assert(near.t < 5);
    assert.equal(far.mode, 'flight');
    assert(maxRadius > BOUNDS && maxRadius < supperRadius);
    assert(Math.hypot(far.flight.x,far.flight.z) < BOUNDS);
  }
});

test('Fast exit and its forecast reach the far arc on both masses', () => {
  for (const id of openIds) {
    const s = road(id, true);
    const [first, right, last, release] = fastCues[s.extra].map(t => Math.round(t*60));
    let forecast;
    for (let i=0; i<16*60 && s.mode==='flight'; i++) {
      if ([first,right,last].includes(i)) assert(s.boost());
      s.setThrust(i>=right && i<release ? 1 : 0);
      if (i===release) forecast=s.predict();
      s.step(1/60);
    }
    assert.equal(forecast.end,'escaped');
    assert(forecast.cleanBreak && s.interstate.cleanBreak);
    assert.equal(s.mode,'arrived');
    assert.equal(s.interstate.exitSpeed,forecast.exitSpeed);
    assert(s.interstate.exitSpeed > 30 && s.interstate.mintSpeed > s.interstate.exitSpeed);
    const end = forecast.points.at(-1);
    assert(Math.hypot(end.x,end.z) >= supperRadius);
    assert(isHighwayTake(supperName(s.extra)) && isSupperTake(supperName(s.extra)));
    assert(!isSupperTake(s.name));
  }
});

test('mint speed follows the final outward pass, even with no center reading', () => {
  const r = new InterstateRun(true,32,15,true);
  const inside = {x:0,z:1-coastRadius,vx:0,vz:-40,planets:[],thrust:0};
  const outside = {...inside,z:-coastRadius-1};
  r.advance(0,inside.z+1,40,inside,supperRadius);
  r.advance(0,inside.z,42,outside,supperRadius);
  assert.equal(r.mintSpeed,41);
  assert.equal(r.crossing,null);
  r.advance(0,outside.z,40,{...outside,thrust:1},supperRadius);
  assert.equal(r.phase,'steered');
  assert.equal(r.mintSpeed,41);
  r.advance(0,outside.z,40,inside,supperRadius);
  assert.equal(r.mintSpeed,null);
  r.advance(0,inside.z,44,outside,supperRadius,true);
  assert.equal(r.phase,'boosted');
  assert.equal(r.mintSpeed,42);
});

test('local, far and legacy records stay separate', () => {
  const entries = new Map([['meridian.interstate.v1.open-15','{"exitSpeed":40.6}']]);
  const original = globalThis.localStorage;
  try {
    globalThis.localStorage = {getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v)};
    const far = road(openIds[1],true).interstate;
    Object.assign(far,{escaped:true,phase:'coast',exitSpeed:31,mintSpeed:58});
    saveEscape(far,12.6,readRecords(far.slot));
    assert.equal(readRecords(15).exitSpeed,40.6);
    assert.equal(readRecords(15).mintSpeed,null);
    assert.equal(readRecords(far.slot).cleanExit,31);
    assert.equal(readRecords(far.slot).mintSpeed,58);
    assert.equal(readRecords(road(openIds[0],true).interstate.slot).exitSpeed,null);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
