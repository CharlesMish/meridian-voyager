import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closingDuration, closingFrame, stampOrder } from '../src/game/closing.js';
import { fullCard, suppers } from '../src/game/interstate.js';
import { goodnight } from '../src/game/diner-radio.js';

test('each night can finish the card, including the same delivery as the final treat', () => {
  for (const night of suppers.keys()) {
    const bit = 1 << night;
    const almost = fullCard ^ bit;
    assert.equal(stampOrder(0, 0, night, true).ending, false);
    assert.deepEqual(stampOrder(almost, almost, night, true),
      { stamps: fullCard, desserts: fullCard, ending: true });
    assert.deepEqual(stampOrder(almost, almost, night, false),
      { stamps: fullCard, desserts: almost, ending: true });
    assert.equal(stampOrder(fullCard, almost, night, false).ending, false);
    assert.equal(stampOrder(fullCard, almost, night, true).ending, true);
    assert.equal(stampOrder(fullCard, fullCard, night, true).ending, false);
    assert.equal(stampOrder(fullCard, fullCard, night, false).desserts, fullCard);
  }
});

test('Clementine settles before the camera pulls back and the sign changes', () => {
  const asleep = closingFrame(4);
  assert.equal(asleep.bite, 0);
  assert.equal(asleep.curl, 1);
  assert.equal(asleep.pull, 0);
  const closed = closingFrame(8.25);
  assert.equal(closed.pull, 1);
  assert.equal(closed.flip, 1);
  assert.equal(closed.caption, false);
  assert.equal(closingFrame(10).caption, true);
  assert.equal(closingFrame(10).card, false);
  assert.equal(closingFrame(closingDuration).card, true);
  assert.equal(closingFrame(closingDuration + 1).card, true);
});

test('reduced motion starts on the final pose and still waits before showing the card', () => {
  const pose = closingFrame(0, true);
  assert.deepEqual(pose, { ...closingFrame(closingDuration), card:false });
  assert.deepEqual(closingFrame(3, true), pose);
  assert.equal(closingFrame(4, true).card, true);
});

test('the reprise uses the master output and skip fades even the scheduled dessert notes', () => {
  function play(sweet, still = false) {
    const notes = [];
    let fade;
    const bus = {
      connect(dest) { assert.equal(dest, audio.out); },
      gain: { setTargetAtTime(...args) { fade = args; } },
    };
    const audio = {
      ctx: { createGain: () => bus }, out: {}, now: () => 8,
      _fm(t, pitch, opts) {
        assert.equal(opts.dest, bus);
        notes.push([t - 8, pitch]);
      },
    };
    const stop = goodnight(audio, sweet, still);
    assert.ok(notes.every(([t]) => t >= 0 && t < (still ? 4 : closingDuration)));
    stop();
    assert.deepEqual(fade, [0, 8, .018]);
    return notes;
  }
  for (const still of [false, true]) {
    const plain = play(false, still), sweet = play(true, still);
    assert.deepEqual(sweet.slice(0,-2), plain);
    assert.deepEqual(sweet.slice(-2).map(n => n[1]), [71,74]);
  }
});
