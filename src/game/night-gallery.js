import { installJukebox } from "./jukebox.js";
import * as T from "three";
import { OrbitWorld } from "./world";
import { makeDiner } from "./diner";
import { bandTexture } from "./bands";
import { buildRocketHull } from "./rocket-hull";
export function openGallery() {
  const mount = document.getElementById("root");
  const canvas = document.createElement("canvas");
  canvas.id = "ns-render";
  mount.append(canvas);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x07071b, 1);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 0.03, 870);
  const own = (o) => o,
    show = makeDiner(own),
    model = show.group;
  scene.add(model);
  // A studio cyclorama for the model views. The game uses its own sky.
  function makeSky() {
    const cn = document.createElement("canvas"),
      W = (cn.width = 2304),
      H = (cn.height = 1152),
      c = cn.getContext("2d");
    let key = 801245;
    function rnd() {
      key = (Math.imul(key, 1664525) + 1013904223) >>> 0;
      return key / 4294967296;
    }
    const noise = new Float32Array(256 * 256);
    for (let i = 0; i < noise.length; i++) noise[i] = rnd();
    const n = (x, y) => {
      const X = Math.floor(x),
        Y = Math.floor(y),
        t = (f) => f * f * (3 - 2 * f),
        l = t(x - X),
        b = t(y - Y);
      const j = (yy) =>
        (1 - l) * noise[(X & 255) + 256 * (yy & 255)] + l * noise[((X + 1) & 255) + 256 * (yy & 255)];
      return (1 - b) * j(Y) + b * j(Y + 1);
    };
    const wc = W / 3,
      coarseHeight = H / 3,
      lo = document.createElement("canvas");
    lo.width = Math.ceil(wc);
    lo.height = Math.ceil(coarseHeight);
    const con = lo.getContext("2d"),
      d = con.createImageData(lo.width, lo.height);
    for (let a = 0; a < lo.height; a++)
      for (let b = 0; b < lo.width; b++) {
        const x = b / wc,
          y = a / coarseHeight;
        let u = 62 * x,
          v = 31 * y,
          m = 0,
          k = 0.54;
        for (let j = 0; j < 6; j++) {
          m += k * n(u, v);
          k *= 0.51;
          u = u * 2.03 + 174;
          v = v * 2.05 + 3;
        }
        const band = Math.exp(
          -(((y - 0.501 - 0.07 * Math.sin(29 * x + 1.45) + 0.096 * (m - 0.5)) / 0.085) ** 2),
        );
        const wind = Math.cos(27 * x + 3) ** 2;
        const l = Math.pow(m, 3.21) * band * 1.98;
        let idx = (a * lo.width + b) * 4;
        d.data[idx] = 4 + 5 * m + l * (28 + wind * 27);
        d.data[idx + 1] = 6 + 5 * m + l * 34;
        d.data[idx + 2] = 18 + 14 * m + l * 79;
        d.data[idx + 3] = 255;
      }
    con.putImageData(d, 0, 0);
    c.drawImage(lo, 0, 0, W, H);
    for (let i = 0; i < 34200; i++) {
      const x = rnd() * W,
        y = rnd() * H,
        l = rnd() ** 5,
        r = l * 0.73 + 0.16;
      c.fillStyle = i % 5 ? "#d2e7ff" : i % 3 ? "#a9deff" : "#ffe6bc";
      c.globalAlpha = 0.21 + 0.53 * l;
      c.fillRect(x, y, r, r);
      if (i % 485 === 0) {
        c.globalAlpha = 0.65;
        c.fillRect(x + 0.4, y - 1.2, 0.41, 3.4);
        c.fillRect(x - 1.2, y, 3.2, 0.41);
        const g = c.createRadialGradient(x, y, 0, x, y, 9);
        g.addColorStop(0, "#caeaffbc");
        g.addColorStop(0.25, "#78dcff49");
        g.addColorStop(1, "#72b1ff00");
        c.fillStyle = g;
        c.fillRect(x - 9, y - 9, 18, 18);
      }
    }
    const tex = new T.CanvasTexture(cn);
    tex.colorSpace = T.SRGBColorSpace;
    const shell = new T.Mesh(
      new T.SphereGeometry(581, 72, 48),
      new T.MeshBasicMaterial({ map: tex, toneMapped: false, depthWrite: false, side: T.BackSide }),
    );
    shell.renderOrder = -20;
    scene.add(shell);
  }
  makeSky();

  const h = { scene, track: own };
  OrbitWorld.prototype.buildLights.call(h);
  OrbitWorld.prototype.buildStars.call(h);
  const planet = OrbitWorld.prototype.buildPlanet.call(h, 0);
  planet.haloMat.uniforms.uColor.value.set(0x64ffde);
  planet.ringMat.uniforms.uColor.value.set(0x38daca);
  planet.bodyMat.color.set(0x69ffdf);
  planet.bodyMat.emissive.set(0x38b59e);
  planet.bodyMat.emissiveIntensity = 0.148;
  planet.bodyMat.map = planet.bodyMat.emissiveMap = bandTexture(377, 0.22);
  planet.arp.visible = true;
  planet.crystal.visible = false;
  planet.light.intensity = 0;
  planet.scaled.scale.setScalar(12);
  planet.halo.scale.setScalar(1.52);
  planet.haloMat.uniforms.uBody.value = 12;
  planet.haloMat.uniforms.uIntensity.value = 0.96;
  planet.haloMat.uniforms.uFalloff.value = 4.2;
  planet.ringMat.uniforms.uBody.value = 12;
  planet.ringMat.uniforms.uGlow.value = 0.21;
  for (const o of [planet.ringAnchor, planet.shadow, planet.select, planet.path]) o.visible = false;
  planet.root.position.set(7.84, 6.33, -51);
  planet.arp.rotation.set(1.369, 0, 0.08);
  planet.spin.rotation.set(0.023, 0, 0.245);
  planet.scaled.scale.setScalar(6.6);
  planet.haloMat.uniforms.uBody.value = 6.6;
  planet.ringMat.uniforms.uBody.value = 6.6;
  planet.haloMat.uniforms.uIntensity.value = 0.392;
  planet.ringMat.uniforms.uGlow.value = 0.08;
  planet.ringMat.uniforms.uColor.value.set(0x29969c);
  planet.ringMat.fragmentShader = planet.ringMat.fragmentShader.replace("0.42 + 0.18", "0.085 + 0.051");
  planet.body.material = new T.ShaderMaterial({
    vertexShader:
      "varying vec3 norm,wp; varying vec2 tc; void main(){tc=uv;norm=normalize(mat3(modelMatrix)*normal);vec4 g=modelMatrix*vec4(position,1.); wp=g.xyz;gl_Position=projectionMatrix*viewMatrix*g;}",
    fragmentShader: `varying vec3 norm,wp; varying vec2 tc; uniform sampler2D bands;
 void main(){
  vec3 n=normalize(norm);vec3 eye=normalize(cameraPosition-wp);
  float k=dot(n,normalize(vec3(-1.,.42,-.26)));
  float rim=1.-max(0.,dot(eye,n));
  float g=texture2D(bands,tc).x;
  float sh=.72*g+.17+.061*cos(142.*tc.y+1.7*sin(3.*tc.x));
  vec3 dark=vec3(.038,.047,.118);
  vec3 col=mix(dark,vec3(.292,.982,.879)*sh,smoothstep(-.09,.89,k));
  col+=vec3(.4,.87,.83)*pow(rim,3.2)*(.17+.76*max(k,0.));
  gl_FragColor=vec4(col,1.);
 }`,
    uniforms: { bands: { value: bandTexture(477, 0.68) } },
  });

  const ship = new T.Group(),
    bank = new T.Group();
  scene.add(ship);
  ship.add(bank);
  ship.scale.setScalar(1.28);
  const courier = buildRocketHull(bank, own);
  ship.position.set(0, 1.15, 0);
  ship.rotation.y = -0.68;
  courier.update(1, false, false, 0);
  // Camera cards, all looking at the actual game meshes. No prerendered frames.
  const lens = [
    [-2.38, 4.386, 19.58, -5.292, 2.076, 0, 32],
    [-8.926, 1.737, 6.953, -8.976, 1.56, 1.059, 37.6],
    [-5.19, 1.582, 0.088, -9.18, 1.308, -0.176, 57],
    [-3.55, 1.784, 5.941, -4.493, 1.492, 1.967, 29.2],
    [-3.802, 3.603, 12.94, -7.8, 2.823, 0, 32.6],
    [-5.88, 1.908, 3.738, -6.419, 1.69, 1.354, 35],
  ];
  const names = ["Approach", "Booths", "Inside", "Clementine", "Last call", "Jukebox"];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = 2 * Math.PI,
    clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const ease = (a, b, t) => {
    const v = clamp((t - a) / (b - a), 0, 1);
    return (3 - 2 * v) * v * v;
  };
  let index = 0,
    time = calm ? 2 : 0,
    played = calm ? 2 : 0,
    stopped = calm,
    clean = false,
    frame = 0,
    age = 0,
    zoom = 1,
    yaw = 0,
    pitch = 0,
    moved = false;
  let orbitTime = 0,
    orbitAge = 0;
  function grabView() {
    if (moved) return;
    moved = true;
    orbitTime = time;
    orbitAge = played;
    note.classList.remove("lit");
  }
  const shift = [0, 0];
  const flavor = [0, 0, 0, 1, 2, 0];
  function resize() {
    const w = window.innerWidth,
      H = window.innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3150000 / (w * H))));
    renderer.setSize(w, H);
    camera.aspect = w / H;
    camera.updateProjectionMatrix();
    const tall = 1 - ease(0.49, 1.23, camera.aspect);
    planet.root.position.set(7.84 - 10.45 * tall, 6.33 + 7.9 * tall, -51);
  }
  resize();
  window.addEventListener("resize", () => {
    resize();
    redraw();
  });
  const jets = [];
  const plume = document.createElement("canvas");
  plume.width = 96;
  plume.height = 144;
  const pen = plume.getContext("2d"),
    falloff = pen.createRadialGradient(48, 10, 0, 48, 10, 46);
  falloff.addColorStop(0, "#fffbc3ea");
  falloff.addColorStop(0.18, "#ffcc64a1");
  falloff.addColorStop(0.45, "#ff674d54");
  falloff.addColorStop(1, "#ff406800");
  pen.scale(1, 2.87);
  pen.fillStyle = falloff;
  pen.fillRect(0, 0, 96, 51);
  const smoke = new T.CanvasTexture(plume);
  smoke.colorSpace = T.SRGBColorSpace;
  for (const s of [-1, 1]) {
    const plume = new T.Sprite(
      new T.SpriteMaterial({
        map: smoke,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: T.AdditiveBlending,
      }),
    );
    jets.push(plume);
    ship.add(plume);
    plume.position.set(s * 0.455, -0.719, -0.01);
  }
  function draw(t, pose, state = 0, hello = -20, age = 4) {
    camera.fov = pose[6];
    camera.position.set(...pose.slice(0, 3));
    camera.lookAt(...pose.slice(3, 6));
    camera.updateProjectionMatrix();
    let last = null;
    if (state === 2) {
      last = {
        hush: ease(0.6, 1.98, age),
        flip: ease(1.01, 1.56, age),
        bite: 0,
        curl: ease(0.18, 1.6, age),
        tuck: ease(0.53, 1.9, age),
      };
    }
    const hover = state === 0 ? 1 : 0;
    const fly = 0.8 + 0.06 * Math.sin(t * 1.83);
    ship.position.set(0.008, 1.15 + fly * hover, 0);
    ship.rotation.y = -0.986 + 0.041 * Math.sin(t * 0.55);
    for (const f of jets) {
      f.visible = hover > 0;
      f.scale.set(0.452, 0.714 + 0.07 * Math.sin(15 * t), 1);
      f.material.opacity = 0.67 + 0.14 * Math.sin(t * 13);
    }
    courier.update(t, false, false, 0);
    h.starMat.uniforms.uTime.value = t;
    show.update(t, true, state === 1, false, 0, null, state === 1, last, hello, state === 1 ? age : -20);
    booth.tick();
    renderer.render(scene, camera);
  }
  function lensFor(i, t, a = 4, anim = true) {
    const aspect = camera.aspect,
      p = [...lens[i]];
    const narrow = clamp((1.39 - aspect) / 0.77, 0, 1);
    const isInside = i === 2;
    if (i === 0) {
      p[0] += (anim ? 0.44 * Math.sin(0.317 * t - 0.376) : 0) + 1.03 * (1 - ease(0, 3, a));
      p[1] += anim ? 0.14 * Math.sin(0.35 * t) : 0;
      p[2] += 1.38 * (1 - ease(0, 3, a));
      p[3] -= narrow * 0.28;
    } else if (i === 1) {
      p[0] += (anim ? 0.55 * Math.sin(t * 0.316) : 0) + 1.189 * narrow;
      p[3] += narrow * 0.93;
    } else if (isInside) {
      p[0] -= anim ? 0.285 * Math.sin(0.297 * t) : 0;
      p[3] += 0.338 * narrow;
      p[5] -= 0.686 * narrow;
    } else if (i === 3) {
      p[0] -= anim ? 0.26 * Math.sin(0.423 * t) : 0;
      p[3] += narrow * 0.597;
      p[4] -= 0.014 * narrow;
    } else if (i === 5) {
      p[0] += anim ? .066 * Math.sin(t * .5) : 0;
      p[6] += narrow * 8;
    } else {
      const v = ease(0.05, 3.22, a);
      if (a < 3.22) {
        const nc = [-3.483, 1.963, 5.168, -4.072, 1.44, 2, 28.5];
        for (let j = 0; j < 7; j++) p[j] = nc[j] * (1 - v) + p[j] * v;
      }
      p[0] += anim ? 0.613 * Math.sin(0.2 * t) * v : 0;
    }
    if (!isInside) {
      let factor = Math.max(1, [1.639, 1.009, 1, 1.066, 1.51, .70][i] / aspect);
      if (i === 4) factor = 1 + (factor - 1) * (0.33 + 0.67 * ease(0.05, 3.22, a));
      if (i === 1) factor = Math.min(1.67, factor);
      if (i === 3) factor = Math.min(1.74, factor);
      for (let j = 0; j < 3; j++) p[j] = p[j + 3] + (p[j] - p[j + 3]) * factor;
    } else p[6] += narrow * 17;
    return p;
  }
  function withControl(p) {
    const eye = new T.Vector3(...p.slice(0, 3)),
      to = new T.Vector3(...p.slice(3, 6)),
      d = eye.clone().sub(to),
      r = d.length();
    const vert = clamp(Math.asin(d.y / r) + pitch, -0.44, 1.489),
      angle = Math.atan2(d.x, d.z) + yaw;
    const turns = new T.Vector3(
      Math.sin(angle) * Math.cos(vert),
      Math.sin(vert),
      Math.cos(angle) * Math.cos(vert),
    );
    const axis = new T.Vector3(Math.cos(angle), 0, -Math.sin(angle));
    const pan = axis
      .clone()
      .multiplyScalar(shift[0])
      .addScaledVector(turns.clone().cross(axis), shift[1]);
    if (index === 2) {
      eye.add(pan);
      eye.y = clamp(eye.y, 0.945, 2.191);
      eye.x = clamp(eye.x, -11.647, -3.71);
      eye.z = clamp(eye.z, -0.2, 0.296);
      to.copy(eye).addScaledVector(turns, -r);
      p[6] = clamp(p[6] * zoom, 25, 91);
    } else {
      to.add(pan);
      eye.copy(to).addScaledVector(turns, r * zoom);
    }
    return [...eye.toArray(), ...to.toArray(), p[6]];
  }
  function redraw() {
    frame = 0;
    const dt = Math.min(0.09, (performance.now() - age) / 1000);
    age = performance.now();
    if (!stopped && !document.hidden) {
      time += dt;
      played += dt;
    }
    const pose = withControl(lensFor(index, moved ? orbitTime : time, moved ? orbitAge : played, !calm));
    draw(time, pose, flavor[index], index === 0 ? played - 0.63 : -20, played);
  }
  let previous = performance.now();
  function renderLoop(stamp) {
    if (!stopped && !document.hidden && stamp - previous > 1000 / 61) {
      previous = stamp;
      redraw();
    }
    requestAnimationFrame(renderLoop);
  }

  const icons = {
    Jukebox: "M5 21V10a7 7 0 0 1 14 0v11z M5 14h14M9 18h6 M10 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    Approach:
      "M3.5 12c-1-5 3-9 8.5-9s9 4 8.5 9M5 17a9 9 0 0 0 14-1.8M3.7 9.5Q-3 16 4 16Q10 16 19 11Q27 6 19 6",
    Booths:
      "M4 9h13v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6ZM17 10h1a3 3 0 0 1-1.4 6M2 21h18M9 6c2-2-1-2 .7-4M13 6c2-2-1-2 .7-4",
    Inside: "M4 4v16M20 4v16M4 5h16M4 19h16M8 19V9h8v10M9 9V8h6v1M13.5 14.5h.1",
    Clementine: "M3 12 4 3l5 4h6l5-4 1 9c1.3 11-19.3 11-18 0ZM8 12v.7M16 12v.7M11 15l1 1 1-1",
    "Last call": "M19 16A9 9 0 0 1 9 3a9 9 0 1 0 10 13ZM17 3v6M14 6h6M21 10v2M20 11h2",
    pause: "M8 5V19M16 5V19",
    play: "M7 4L20 12 7 20Z",
    camera:
      "M3 7H7L9 4H15L17 7H21A1 1 0 0 1 22 8V19A1 1 0 0 1 21 20H3A1 1 0 0 1 2 19V8A1 1 0 0 1 3 7M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13",
    expand: "M8 3H3v5M16 3h5v5M3 16v5h5M16 21h5v-5",
    restore: "M3 8h5V3M21 8h-5V3M8 21v-5H3M16 21v-5h5",
    reset: "M3 10a9 9 0 1 1 1 7M3 4v6h6",
  };
  const svg = (k) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (k === "play" ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="' +
    (k === "pause" ? "3.3" : "1.77") +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[k] +
    '"/></svg>';
  const ui = document.createElement("div");
  ui.id = "night-view";
  mount.append(ui);
  function tool(name, key, title) {
    return (
      '<button class="ns-tool" id="ns-' +
      name +
      '" title="' +
      title +
      '" aria-label="' +
      title +
      '">' +
      svg(key) +
      "</button>"
    );
  }
  ui.innerHTML =
    '<header><div class="ns-title"><svg class="ns-spark" viewBox="0 0 52 54" fill="none"><circle cx="26" cy="27" r="15" stroke="#ff8f73" stroke-width="2"/><path d="M31 0 Q26 23 50 21 Q26 28 23 53 Q26 31 1 33 Q24 26 31 0" fill="#ffefbf"/><circle cx="26" cy="27" r="4" fill="#e05a55"/><path d="m7 11 3 5 5 1-5 2-1 5-2-5-6-1 5-2Z" fill="#74f2e1"/></svg><div><small>Meridian Voyager</small><b>Night Shift</b></div></div><div class="ns-actions">' +
    tool("still", "camera", "Save a postcard (P)") +
    '<button id="ns-start" title="Return to Meridian Voyager">' +
    svg("play") +
    "<span>Play Voyager</span></button></div></header>" +
    '<div class="ns-dock"><div class="ns-views" role="group" aria-label="Diner views">' +
    names
      .map(
        (n, i) =>
          '<button data-ns="' +
          i +
          '" title="' +
          n +
          " (" +
          (i + 1) +
          ')">' +
          svg(n) +
          "<span>" +
          n +
          "</span></button>",
      )
      .join("") +
    '</div><div class="ns-pair">' +
    tool("pause", "pause", "Pause motion (Space)") +
    tool("reset", "reset", "Reset view (R)") +
    "</div></div>" +
    '<div class="ns-note" aria-live="polite"></div>' +
    tool("hide", "expand", "Hide controls (H)");
  const el = (k) => document.getElementById("ns-" + k),
    note = ui.querySelector(".ns-note");
  let toast;
  function say(msg, ms = 2550) {
    clearTimeout(toast);
    note.textContent = msg;
    note.classList.add("lit");
    toast = setTimeout(() => note.classList.remove("lit"), ms);
  }
  const tabs = Array.from(ui.querySelectorAll("[data-ns]"));
  function home() {
    zoom = 1;
    yaw = 0;
    pitch = 0;
    shift[0] = shift[1] = 0;
    moved = false;
  }
  function switchTo(v, first = false) {
    index = (v + names.length) % names.length;
    home();
    played = stopped ? 4 : 0;
    note.classList.remove("lit");
    tabs.forEach((b, j) => b.setAttribute("aria-pressed", "" + (j === index)));
    age = performance.now();
    redraw();
    if (index === 5) say("Tap the jukebox or press J",3400);
  }
  function pause(v) {
    stopped = v;
    age = performance.now();
    const btn = el("pause");
    btn.innerHTML = svg(stopped ? "play" : "pause");
    btn.title = (stopped ? "Resume" : "Pause") + " motion (Space)";
    btn.setAttribute("aria-label", btn.title);
  }
  function hide(v) {
    clean = v;
    ui.classList.toggle("ns-clean", v);
    el("hide").innerHTML = svg(v ? "restore" : "expand");
    el("hide").title = (v ? "Show" : "Hide") + " controls (H)";
    el("hide").setAttribute("aria-label", el("hide").title);
  }
  function postcard() {
    redraw();
    const text = "Interstate-8-" + names[index].replace(" ", "-");
    canvas.toBlob((blob) => {
      if (!blob) {
        say("Could not save this view");
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = text + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      say("Postcard saved  ·  " + canvas.width + " × " + canvas.height);
    }, "image/png");
  }
  const reset = () => {
    home();
    redraw();
  };
  tabs.forEach((b, j) => b.addEventListener("click", () => switchTo(j)));
  el("pause").onclick = () => pause(!stopped);
  el("reset").onclick = reset;
  el("still").onclick = postcard;
  el("hide").onclick = () => hide(!clean);
  el("start").onclick = () => {
    stopped = true;
    location.hash = "play";
    renderer.dispose();
    renderer.forceContextLoss();
  };
  const pointers = new Map();
  const spacing = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  canvas.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (e) => {
    const a = pointers.get(e.pointerId);
    if (!a) return;
    const dx = e.clientX - a.clientX,
      dy = e.clientY - a.clientY,
      was = pointers.size === 2 ? spacing() : 0;
    pointers.set(e.pointerId, e);
    if (Math.abs(dx) + Math.abs(dy) < 0.4) return;
    if (was) {
      zoom = clamp((zoom * was) / Math.max(1, spacing()), 0.204, 2.83);
    } else if (e.shiftKey || e.buttons === 2) {
      const rate = 0.0012 * [14, 6, 3, 3.91, 11, 2.7][index] * zoom;
      shift[0] -= dx * rate;
      shift[1] += dy * rate;
    } else {
      const v = index === 2 ? -1 : 1,
        rate = 3.56 / Math.max(420, innerHeight);
      yaw -= dx * rate * v;
      pitch += dy * rate * v;
    }
    grabView();
    if (stopped) redraw();
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(ev, (e) => {
      pointers.delete(e.pointerId);
      canvas.style.cursor = "grab";
    });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      grabView();
      zoom = clamp(
        zoom * Math.exp(clamp(e.deltaY, -150, 150) * (e.ctrlKey ? 0.011 : 0.00145)),
        0.204,
        2.83,
      );
      if (stopped) redraw();
    },
    { passive: false },
  );
  canvas.ondblclick = reset;
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    let k = e.key.toLowerCase();
    if (/^[1-6]$/.test(k)) switchTo(+k - 1);
    if (k === "arrowright" || k === "arrowleft") switchTo(index + (k === "arrowright" ? 1 : -1));
    if (k === "h") hide(!clean);
    if (k === "escape") hide(false);
    if (k === "r") reset();
    if (k === "p") postcard();
    if (k === " " && e.target.tagName !== "BUTTON") {
      e.preventDefault();
      pause(!stopped);
    }
  });
  canvas.setAttribute(
    "aria-label",
    "Interstate 8 Diner in orbit. Drag to turn, scroll to zoom, or use number keys 1 to 6 for views.",
  );
  const booth = installJukebox({
    camera, model, scene, canvas, ui, draw:redraw, go:switchTo,
    index:()=>index, age:()=>played, paused:()=>stopped, tip:say, smoke
  });
  pause(calm);
  switchTo(location.hash === "#jukebox" ? 5 : 0, true);
  requestAnimationFrame(renderLoop);
  if(index !== 5) say(
    matchMedia("(pointer: coarse)").matches
      ? "Drag to orbit   ·   Pinch to zoom"
      : "Drag to orbit   ·   Scroll to zoom   ·   Shift + drag to pan",
    4800,
  );
}
