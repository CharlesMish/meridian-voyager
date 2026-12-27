import * as T from "three";
import { MeridianOrbit, shaperCurve } from "../vendor/meridian-orbit-kit.js";
import { DinerRadio } from "./diner-radio.js";
import { rows } from "./cabin";
import { bus, click } from "./side-b";
import { RADIO, loadSounds, saveSounds, setRadio } from "./sound-settings.js";
const minmax = (v, a, b) => Math.max(a, Math.min(b, v));

function createPlayer(ctx, output) {
  const engine = new MeridianOrbit({ bpm: 116, meter: 4, scale: "highway", sound: "voyage-reed" });
  engine.ctx = ctx;
  engine.curve = shaperCurve();
  engine.bus = output;
  return new DinerRadio(engine);
}
function texture(card) {
  const t = new T.CanvasTexture(card);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function makeLamp(scene, smoke) {
  const mat = new T.SpriteMaterial({
    map: smoke,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
  });
  const glow = new T.Sprite(mat);
  glow.scale.set(0.5, 0.56, 1);
  glow.position.set(-6.419, 1.978, 1.442);
  scene.add(glow);
  return (on, flash, age) => {
    mat.opacity = (on ? 0.61 + 0.12 * Math.cos(age * 12.15) : 0.04) + flash * 0.33;
  };
}

// Tiny enamel keys and the half-exposed 45. Both live on the model so
// they stay in perspective when the camera is moved or a still is saved.
function decorate(model) {
  const x = -6.419,
    pi = Math.PI;
  function artwork(w, h, paint) {
    const card = document.createElement("canvas");
    card.width = w;
    card.height = h;
    paint(card.getContext("2d"));
    return texture(card);
  }
  function plate(title, w, h, y, z, map) {
    const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.name = title;
    mesh.renderOrder = 4;
    model.add(mesh);
    return mesh;
  }
  const vinyl = artwork(512, 512, (c) => {
    c.translate(256, 256);
    function disk(r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, r, 0, 2 * pi);
      c.fill();
    }
    disk(255, "#ffedb2");
    disk(246, "#182133");
    for (let l = 0; l < 12; l++) {
      c.beginPath();
      c.arc(0, 0, 117 + l * 10, 0.1, 2 * pi + 0.1);
      c.lineWidth = 3;
      c.strokeStyle = l % 3 ? "#28374b" : "#445060";
      c.stroke();
    }
    for (const a of [0, pi]) {
      c.beginPath();
      c.arc(0, 0, 240, a - 0.39, a + 0.15);
      c.arc(0, 0, 103, a + 0.15, a - 0.39, true);
      c.fillStyle = "#82c8d54a";
      c.fill();
    }
    disk(104, "#ffa754");
    disk(96, "#ed543d");
    disk(39, "#ffd488");
    disk(13, "#242431");
    c.lineWidth = 9;
    c.beginPath();
    c.arc(0, 0, 73, 3.83, 5.61);
    c.strokeStyle = "#fff2ae";
    c.stroke();
  });
  const disc = plate("Side B • 45", 0.303, 0.303, 1.791, 1.435, vinyl);
  function keys(on) {
    return artwork(768, 252, (c) => {
      for (let n = 0; n < 12; n++) {
        const left = (n % 4) * 192,
          row = Math.floor(n / 4) * 84;
        const active = n === 7 && on;
        c.beginPath();
        c.roundRect(left + 7, row + 8, 178, 68, 11);
        c.fillStyle = active ? "#ac3427" : "#a46f45";
        c.fill();
        c.beginPath();
        c.roundRect(left + 7, row + (active ? 13 : 3), 178, 61, 11);
        c.fillStyle = active ? "#ed5442" : n === 7 ? "#9cebd7" : "#fff1bf";
        c.fill();
        c.fillStyle = active ? "#fff9d1" : "#352330";
        c.textAlign = "center";
        c.font = "bold 58px sans-serif";
        c.fillText(String(n + 1).padStart(2, "0"), left + 96, row + (active ? 64 : 54));
      }
    });
  }
  const resting = keys(false),
    lit = keys(true);
  const switches = plate("Selector keys", 0.39, 0.13, 1.713, 1.457, resting);
  switches.renderOrder = 5;
  let last = 0;
  return (on, age) => {
    const dt = minmax(age - last, 0, 0.12);
    last = age;
    if (on) disc.rotation.z -= dt * 1.5 * pi;
    switches.material.map = on ? lit : resting;
  };
}
export function installJukebox({ camera, scene, model, canvas, ui, draw, go, index, age, paused, tip, smoke }) {
  const state = loadSounds(rows);
  let requested = state[RADIO] === 0,
    audio = null,
    timer,
    playing = false,
    blocked = false,
    requestedView = -1,
    closing = false;
  let until = 0,
    instrument,
    radio,
    stereo,
    filter,
    room,
    output,
    level,
    source;
  const lamp = makeLamp(scene, smoke),
    keys = decorate(model);
  const anchor = new T.Vector3(-6.419, 1.742, 1.415),
    v = anchor.clone();
  const box = model.getObjectByName("Jukebox • selector 08");
  const btn = document.createElement("button");
  btn.id = "switch08";
  btn.type = "button";
  btn.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="12" r="4" fill="#e2905a"/><circle cx="12" cy="12" r="1.3" fill="#112b37"/><path d="M4.8 12a7.2 7.2 0 0 1 6-7.1M19.2 12a7.2 7.2 0 0 1-6 7.1" fill="none" stroke="#fff6c8" opacity=".75"/></svg><span>Jukebox</span><b></b>';
  btn.title = "Switch the jukebox on or off (J)";
  ui.querySelector(".ns-actions").prepend(btn);
  function label() {
    const text = blocked ? "Listen" : playing ? "On" : "Off";
    btn.querySelector("b").textContent = text;
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", "Jukebox · " + text + " · press J to switch");
  }
  function remember(on) {
    setRadio(state, on);
    saveSounds(state);
  }
  const geo = {};
  function angle() {
    camera.updateMatrixWorld();
    const local = v.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
    const dist = local.length();
    geo.pan = minmax((local.x / Math.max(1.3, dist)) * 1.29, -0.84, 0.84);
    geo.d = dist;
    geo.front = local.z < -0.1 && camera.position.z > 1.25;
    const p = v.copy(anchor).project(camera);
    const r = canvas.getBoundingClientRect();
    geo.x = r.left + (0.5 + p.x / 2) * r.width;
    geo.y = r.top + (0.5 - p.y / 2) * r.height;
    geo.rad = (r.height * 0.213) / (Math.max(1, dist) * Math.tan((camera.fov * Math.PI) / 360));
  }
  function distanceMix() {
    if (!audio) return;
    const i = index(),
      t = audio.currentTime;
    const damp = [850, 2750, 7300, 1610, 800, 11400][i];
    const gain = [0.37, 0.73, 0.85, 0.55, 0.29, 0.96][i];
    const distance = minmax(Math.sqrt([20, 6, 4, 4.7, 15, 2.15][i] / Math.max(0.45, geo.d)), 0.4, 1.12);
    const behind = camera.position.z < 1.25 && i !== 2;
    filter.frequency.setTargetAtTime(damp * distance * (behind ? 0.56 : 1), t, 0.115);
    stereo.pan.setTargetAtTime(geo.pan, t, 0.098);
    level.gain.setTargetAtTime(gain * distance, t, 0.098);
    room.gain.setTargetAtTime([0.025, 0.09, 0.185, 0.09, 0.022, 0.1][i], t, 0.17);
  }
  function pump() {
    if (!playing || audio?.state !== "running") return;
    radio.update(source, audio.currentTime);
  }
  function init() {
    if (audio) return;
    audio = new (window.AudioContext || window.webkitAudioContext)();
    output = bus(audio.destination, 1.25);
    instrument = bus(output, 0);
    level = bus(instrument, 1);
    stereo = audio.createStereoPanner();
    filter = audio.createBiquadFilter();
    filter.Q.value = -1;
    filter.connect(stereo).connect(level);
    room = bus(level, 0.09);
    const delay = audio.createDelay(0.2);
    delay.delayTime.value = 0.041;
    filter.connect(delay).connect(room);
    radio = createPlayer(audio, filter);
    source = {
      atCounter: false,
      interstate: { extra: 1, supper: true },
      radio: true,
      mode: "edit",
      rocket: { x: 0, z: 0, heading: 0 },
      pad: { x: 0, z: 0 },
    };
    audio.onstatechange = () => {
      if (playing && audio.state === "suspended" && !document.hidden) {
        playing = false;
        blocked = true;
        label();
      }
    };
    timer = setInterval(pump, 30);
  }
  function off(mechanical = true) {
    playing = false;
    blocked = false;
    if (audio) {
      const t = audio.currentTime;
      instrument.gain.cancelScheduledValues(t);
      instrument.gain.setTargetAtTime(0, t, 0.036);
      if (mechanical) click(output, false);
    }
    label();
  }
  let token = 0;
  async function on(manual) {
    const rev = ++token;
    try {
      init();
      if (audio.state !== "running") {
        if (!manual) {
          blocked = true;
          label();
          return;
        }
        await audio.resume();
      }
      if (rev !== token || !requested || closing) return;
      playing = true;
      blocked = false;
      label();
      distanceMix();
      const t = audio.currentTime;
      if (manual) click(output, true);
      instrument.gain.cancelScheduledValues(t);
      instrument.gain.setValueAtTime(0, t);
      instrument.gain.setTargetAtTime(1, t + (manual ? 0.25 : 0.035), 0.06);
      radio.next = t + (manual ? 0.28 : 0.06);
      radio.index = radio.bar = 0;
      pump();
    } catch {
      blocked = true;
      label();
      tip("Tap the jukebox again to enable sound");
    }
  }
  function change() {
    if (index() === 4 && closing) {
      go(5);
      if (playing) return;
    }
    requested = !playing;
    remember(requested);
    until = performance.now() + 280;
    if (requested) on(true);
    else {
      token++;
      off();
    }
    if (paused()) {
      draw();
      setTimeout(draw, 300);
    }
  }
  function tick() {
    angle();
    const i = index();
    if (i !== requestedView) {
      requestedView = i;
      if (i !== 4 && closing) {
        closing = false;
        if (requested) on(false);
      }
    }
    if (i === 4 && age() > 1.48 && !closing) {
      closing = true;
      if (playing) {
        token++;
        off(true);
      }
    }
    const live = playing && !closing;
    const flash = paused() ? 0 : Math.max(0, (until - performance.now()) / 280);
    lamp(live, flash, age());
    keys(live, age());
    if (box?.material?.color) {
      const lum = live ? 1.2 + 0.065 * Math.sin((2 * Math.PI * age() * 116) / 60) : 0.79;
      box.material.color.setRGB(lum, lum, lum);
    }
    if (playing) distanceMix();
  }
  function hit(x, y) {
    return (
      geo.front &&
      geo.rad > 11 &&
      !document.hidden &&
      [0, 1, 3, 5].includes(index()) &&
      Math.hypot(x - geo.x, (y - geo.y) * 0.77) < Math.max(18, geo.rad)
    );
  }
  let down = null;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      down = e.isPrimary && e.button === 0 && hit(e.clientX, e.clientY) ? [e.clientX, e.clientY] : null;
    },
    true,
  );
  canvas.addEventListener("pointermove", (e) => {
    if (down && Math.hypot(down[0] - e.clientX, down[1] - e.clientY) > 7) down = null;
    if (!e.buttons) canvas.style.cursor = hit(e.clientX, e.clientY) ? "pointer" : "grab";
  });
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (down && hit(e.clientX, e.clientY)) change();
      down = null;
    },
    true,
  );
  canvas.addEventListener("pointercancel", () => (down = null));
  canvas.addEventListener(
    "dblclick",
    (e) => {
      if (hit(e.clientX, e.clientY)) e.stopImmediatePropagation();
    },
    true,
  );
  btn.onclick = change;
  window.addEventListener("keydown", (e) => {
    if (!e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey && e.code === "KeyJ") {
      e.preventDefault();
      change();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (audio && playing) {
      if (document.hidden) audio.suspend().catch(() => {});
      else
        audio.resume().catch(() => {
          playing = false;
          blocked = true;
          label();
        });
    }
  });
  window.addEventListener("pagehide", (e) => {
    if (!e.persisted) {
      clearInterval(timer);
      audio?.close?.().catch(() => {});
    }
  });
  label();
  if (requested) on(false);
  return { tick };
}
