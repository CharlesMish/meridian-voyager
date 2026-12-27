import * as T from "three";
type Own = <K extends { dispose(): void }>(o: K) => K;
// Ship centre is 1.15. Both belts stay 8.8 units away in height.
const upper = 1.15 + 8.8,
  lower = 1.15 - 8.8;
// [east, south, height, audible radius, rattling radius, note, stone radius]
export const field = [
  [-89, 14, upper, 17, 7, 74, 1.21],
  [-82, 42, lower, 22, 10, 78, 1.54],
  [-64, 35, upper, 16, 8.5, 83, 0.96],
  [99, -27, upper, 22, 8, 74, 1.61],
  [120, -20, lower, 19, 7, 78, 1.27],
  [112, -3, upper, 19, 7, 83, 1.13],
  [128, 10, lower, 18, 8.2, 78, 1.6],
  [98, 28, upper, 15, 6.5, 74, 1.04],
  [117, 37, lower, 14, 6, 83, 0.88],
] as const;
export function makeField(scene: T.Scene, own: Own) {
  const fieldGroup = new T.Group();
  scene.add(fieldGroup);
  const stone = own(new T.IcosahedronGeometry(1, 0));
  const geos = own(new T.IcosahedronGeometry(1, 1));
  const bead = own(new T.OctahedronGeometry(0.142, 0));
  const rim = own(new T.TorusGeometry(1.08, 0.025, 5, 44));
  const dark = own(
    new T.MeshStandardMaterial({ color: 0x625174, flatShading: true, emissive: 0x1e1630, roughness: 0.81 }),
  );
  const copper = own(new T.MeshBasicMaterial({ color: 0xdf9570, toneMapped: false }));
  const clusters = field.map(([x, z, y, r, k, n, size], i) => {
    const root = new T.Group();
    root.position.set(x, y, z);
    root.scale.setScalar(size);
    fieldGroup.add(root);
    const color = new T.Color(n === 83 ? 0xffae88 : n === 78 ? 0x81eef9 : 0xffe8b3);
    const china = own(
      new T.MeshStandardMaterial({
        color: color.clone().multiplyScalar(0.75),
        flatShading: true,
        emissive: color.clone().multiplyScalar(0.055),
        roughness: 0.47,
        metalness: 0.27,
      }),
    );
    const glaze = own(new T.MeshBasicMaterial({ color, toneMapped: false }));
    const main = new T.Mesh(geos, dark);
    main.scale.set(0.96, 0.78, 0.82);
    root.add(main);
    const band = new T.Mesh(rim, copper);
    band.rotation.x = 1.3;
    root.add(band);
    for (let j = 0; j < 10; j++) {
      let a = (j * 2 * Math.PI) / 10;
      const m = new T.Mesh(bead, glaze);
      m.position.set(1.08 * Math.cos(a), 0.29 * Math.sin(a), 1.04 * Math.sin(a));
      m.scale.set(0.6, j % 2 ? 0.7 : 1.45, 0.62);
      root.add(m);
    }
    for (let j = 0; j < 7; j++) {
      const m = new T.Mesh(stone, j % 3 === 0 ? dark : china),
        a = j * 2.399 + i;
      m.position.set(
        Math.cos(a) * (j < 4 ? 0.74 : 1.7),
        Math.sin(a * 0.68) * (j < 4 ? 0.4 : 1.1),
        Math.sin(a) * (j < 4 ? 0.66 : 1.52),
      );
      m.rotation.set(a, a * 3, a * 0.72);
      m.scale.setScalar(j < 4 ? 0.383 : 0.114 + (0.5 + 0.5 * Math.cos(a)) * 0.16);
      root.add(m);
    }
    return { root, color, china, glaze, band };
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const eye = new T.Vector3(),
    forward = new T.Vector3(),
    rock = new T.Vector3(),
    aim = new T.Vector3();
  return (time: number, x: number, z: number, on: boolean, cam: T.PerspectiveCamera, heading: number) => {
    if (on) {
      eye.copy(cam.position);
      forward.set(x, 1.15, z).sub(eye).normalize();
      aim
        .set(x + 13 * Math.cos(heading), 1.15, z + 13 * Math.sin(heading))
        .sub(eye)
        .normalize();
    }
    fieldGroup.visible = on;
    if (!on) return;
    clusters.forEach(({ root, color, china, glaze, band }, i) => {
      const [u, v, y, r, k] = field[i];
      const d = Math.hypot(x - u, z - v),
        light = Math.max(0, 1 - d / r),
        near = Math.min(1, Math.max(0, (k - d) / 3)),
        t = reduced ? 0 : time;
      // Fade by scale at the edge of the forward sightline, including in the
      // replay and chase cameras. Audio always uses the unchanged plan distance.
      const factor = field[i][6] * 0.81;
      rock.copy(root.position).sub(eye);
      const range = rock.length();
      rock.normalize();
      const side = Math.max(0, Math.min(1, Math.max(rock.dot(forward), rock.dot(aim))));
      const gap = Math.sqrt(1 - side * side) * range - factor * 2.3;
      const clear =
        T.MathUtils.smoothstep(gap, 1.15, 4.0) *
        T.MathUtils.smoothstep(range, 5, 12) *
        (1 - T.MathUtils.smoothstep(d, 86, 106));
      root.visible = clear > 0.01;
      root.scale.setScalar(factor * clear);

      root.rotation.set(0.33 * Math.sin(i * 8), i * 4 + t * 0.17, 0.43 * Math.cos(i * 2) + t * 0.11);
      band.scale.setScalar(1 + near * 0.25);
      china.emissive.copy(color).multiplyScalar(0.065 + light * 0.46 + near * 0.55);
      glaze.color.copy(color).multiplyScalar(0.62 + light * 0.84 + near * 0.35);
    });
  };
}
