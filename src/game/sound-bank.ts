import clip_bell from "./audio/bell.wav";
import clip_body from "./audio/body.wav";
import clip_bowlSlide from "./audio/bowlSlide.wav";
import clip_button from "./audio/button.wav";
import clip_call from "./audio/call.wav";
import clip_catch from "./audio/catch.wav";
import clip_catchTin from "./audio/catchTin.wav";
import clip_chatter from "./audio/chatter.wav";
import clip_chips from "./audio/chips.wav";
import clip_cup from "./audio/cup.wav";
import clip_dust from "./audio/dust.wav";
import clip_gravity from "./audio/gravity.wav";
import clip_horn from "./audio/horn.wav";
import clip_hungry from "./audio/hungry.wav";
import clip_knock from "./audio/knock.wav";
import clip_lens from "./audio/lens.wav";
import clip_lidSettle from "./audio/lidSettle.wav";
import clip_lift from "./audio/lift.wav";
import clip_pearl from "./audio/pearl.wav";
import clip_pip from "./audio/pip.wav";
import clip_portal from "./audio/portal.wav";
import clip_press08 from "./audio/press08.wav";
import clip_push from "./audio/push.wav";
import clip_relay from "./audio/relay.wav";
import clip_release08 from "./audio/release08.wav";
import clip_ring from "./audio/ring.wav";
import clip_rivet from "./audio/rivet.wav";
import clip_rubber from "./audio/rubber.wav";
import clip_rumble from "./audio/rumble.wav";
import clip_shell from "./audio/shell.wav";
import clip_soft from "./audio/soft.wav";
import clip_spoon from "./audio/spoon.wav";
import clip_stardust from "./audio/stardust.wav";
import clip_switch from "./audio/switch.wav";
import clip_tail from "./audio/tail.wav";
import clip_tap from "./audio/tap.wav";
import clip_tuning from "./audio/tuning.wav";
import clip_vacuum from "./audio/vacuum.wav";
import clip_weight from "./audio/weight.wav";
import clip_wind from "./audio/wind.wav";
import clip_wire from "./audio/wire.wav";

const bank = {
  bell: clip_bell,
  body: clip_body,
  bowlSlide: clip_bowlSlide,
  button: clip_button,
  call: clip_call,
  catch: clip_catch,
  catchTin: clip_catchTin,
  chatter: clip_chatter,
  chips: clip_chips,
  cup: clip_cup,
  dust: clip_dust,
  gravity: clip_gravity,
  horn: clip_horn,
  hungry: clip_hungry,
  knock: clip_knock,
  lens: clip_lens,
  lidSettle: clip_lidSettle,
  lift: clip_lift,
  pearl: clip_pearl,
  pip: clip_pip,
  portal: clip_portal,
  press08: clip_press08,
  push: clip_push,
  relay: clip_relay,
  release08: clip_release08,
  ring: clip_ring,
  rivet: clip_rivet,
  rubber: clip_rubber,
  rumble: clip_rumble,
  shell: clip_shell,
  soft: clip_soft,
  spoon: clip_spoon,
  stardust: clip_stardust,
  switch: clip_switch,
  tail: clip_tail,
  tap: clip_tap,
  tuning: clip_tuning,
  vacuum: clip_vacuum,
  weight: clip_weight,
  wind: clip_wind,
  wire: clip_wire,
};
export type Clip = keyof typeof bank;
const buffers = new Map<Clip, AudioBuffer>();

// These short, bundled mono PCM WAVs have a canonical 44-byte header.
// Decode each cue only when needed, synchronously for the very first gesture.
export function sample(ctx: BaseAudioContext, key: Clip) {
  const cached = buffers.get(key);
  if (cached) return cached;
  const bytes = bank[key];
  const pcm = new DataView(bytes.buffer, bytes.byteOffset + 44, bytes.byteLength - 44);
  const buffer = ctx.createBuffer(1, pcm.byteLength / 2, 24000);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < channel.length; i++) channel[i] = pcm.getInt16(i * 2, true) / 32768;
  buffers.set(key, buffer);
  return buffer;
}

export function soundAt(out: AudioNode, key: Clip, volume: number, rate = 1, pan = 0, delay = 0, lp = 0) {
  const ac = out.context,
    src = ac.createBufferSource(),
    gain = ac.createGain(),
    stereo = ac.createStereoPanner();
  src.buffer = sample(ac, key);
  src.playbackRate.value = rate;
  gain.gain.value = volume;
  stereo.pan.value = Math.min(0.95, Math.max(-0.95, pan));
  src.connect(gain);
  if (lp) {
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = lp;
    f.Q.value = -1;
    gain.connect(f).connect(stereo);
  } else gain.connect(stereo);
  stereo.connect(out);
  src.start(ac.currentTime + 0.006 + delay);
  src.onended = () => {
    stereo.disconnect();
    src.disconnect();
  };
  return { gain, src, stereo };
}
