import { AdditiveBlending, BufferAttribute, Color, DoubleSide, FrontSide, IcosahedronGeometry, ShaderMaterial, Vector3 } from "three";

/** Direction towards the key light (see buildLights): atmospheres, the ring and the crystal are lit from it. */
export const KEY_POS = new Vector3(-48, 92, 36);
const KEY_DIR = KEY_POS.clone().normalize();

// The continuous note ring and the broken collision rim share the same antialiased profile. Widths are in
// world units, so every ring has the same line weight whatever its radius; pixel derivatives keep a distant
// core at least about two pixels wide without a bloom pass, and a ring passing right under the camera softens.
const guideVert = /* glsl */ `
  varying vec2 vP;
  varying float vScale;
  varying float vDist;
  void main() {
    vP = position.xy;
    vScale = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDist = distance(cameraPosition, world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const guideFrag = /* glsl */ `
  varying vec2 vP;
  varying float vScale;
  varying float vDist;
  uniform vec3 uColor;
  uniform float uStrength;
  uniform float uGlow;
  uniform float uDashed;
  void main() {
    float r = length(vP);
    float d = abs(r - 1.0) * vScale;
    float px = max(1e-4, fwidth(r) * vScale);
    float half_ = max(0.075, px * 0.9);
    float core = 1.0 - smoothstep(half_, half_ + px * 1.3, d);
    float halo = exp(-d / 0.5) * (1.0 - smoothstep(1.2, 1.9, d));
    float arc = atan(vP.y, vP.x) * (16.0 / 6.2831853);
    float gap = smoothstep(-0.30, 0.15, cos(arc * 6.2831853));
    float near = mix(0.4, 1.0, smoothstep(5.0, 18.0, vDist));
    float alpha = (core * uStrength + halo * uGlow) * mix(1.0, gap, uDashed) * near;
    vec3 col = mix(uColor, vec3(1.0), core * 0.22 * uStrength);
    gl_FragColor = vec4(col, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// Atmospheres. For each pixel of the shell, find how close the view ray passes to the planet's centre.
// Outside the limb the glow is brightest just above the surface and falls smoothly to nothing at the shell,
// so there is no visible bubble edge; over the disc it only tints the limb. Front faces only, so it never
// tints the screen from inside.
const haloVert = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vCenter;
  varying float vShell;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vShell = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const haloFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uBody;
  uniform float uFalloff;
  uniform vec3 uLight;
  varying vec3 vWorld;
  varying vec3 vCenter;
  varying float vShell;
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    vec3 oc = vCenter - cameraPosition;
    vec3 closest = cameraPosition + dir * dot(oc, dir);
    float b = length(closest - vCenter);
    float glow;
    if (b > uBody) {
      float h = clamp((b - uBody) / max(1e-3, vShell - uBody), 0.0, 1.0);
      glow = exp(-h * uFalloff) * (1.0 - smoothstep(0.55, 1.0, h));
    } else {
      float x = b / uBody;
      glow = 0.6 * pow(x, 8.0);
    }
    // a little brighter on the sunlit side of the limb
    vec3 side = normalize(closest - vCenter + 1e-4);
    float lit = 0.72 + 0.28 * dot(side, uLight);
    vec3 col = mix(uColor, vec3(1.0), 0.18 * glow);
    gl_FragColor = vec4(col, glow * lit * uIntensity);
  }
`;

// The Ringed Arp World's ring: fine radial bands with a dark gap, soft inner and outer edges,
// lit from the key light and crossed by the planet's shadow. Bands finer than a pixel fade out.
const ringVert = /* glsl */ `
  varying vec2 vP;
  varying vec3 vWorld;
  varying vec3 vCenter;
  varying vec3 vNormal;
  void main() {
    vP = position.xy;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vNormal = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const ringFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLight;
  uniform float uBody;
  uniform float uInner;
  uniform float uOuter;
  uniform float uGlow;
  varying vec2 vP;
  varying vec3 vWorld;
  varying vec3 vCenter;
  varying vec3 vNormal;
  float band(float u, float f, float ph, float fw) {
    float fade = 1.0 - smoothstep(0.15, 0.5, fw * f);
    return sin(u * f + ph) * fade;
  }
  void main() {
    float u = (length(vP) - uInner) / (uOuter - uInner);
    float fw = fwidth(u);
    float d = 0.74 + 0.15 * band(u, 23.0, 0.4, fw) + 0.11 * band(u, 61.0, 1.7, fw) + 0.07 * band(u, 147.0, 2.9, fw);
    d *= mix(0.32, 1.0, smoothstep(0.0, 0.34, u));                        // faint inner ring
    d *= 1.0 - 0.88 * exp(-pow(abs(u - 0.66) / 0.028, 2.0));                 // the gap
    d *= 1.0 - 0.35 * exp(-pow(abs(u - 0.86) / 0.012, 2.0));                 // a thin outer gap
    d *= smoothstep(0.0, 0.05 + fw, u) * (1.0 - smoothstep(0.94 - fw, 1.0, u));
    // the planet's shadow: does the ray towards the light pass through the body?
    vec3 oc = vCenter - vWorld;
    float t = dot(oc, uLight);
    float miss = length(oc - uLight * t);
    float shadow = t > 0.0 ? smoothstep(uBody * 0.94, uBody * 1.04, miss) : 1.0;
    float facing = abs(dot(vNormal, uLight));
    vec3 viewDir = normalize(cameraPosition - vWorld);
    // a sunlit face reads brighter; seen from the unlit side the ring glows faintly through
    float sameSide = step(0.0, dot(vNormal, uLight) * dot(vNormal, viewDir));
    float light = mix(0.45, 0.72 + 0.7 * facing, sameSide) * mix(0.2, 1.0, shadow);
    vec3 tint = mix(uColor, vec3(0.98, 0.9, 0.78), 0.42 + 0.18 * band(u, 9.0, 0.0, fw));
    gl_FragColor = vec4(tint * light * (1.0 + uGlow * 0.5), min(1.0, d * (0.95 + uGlow * 0.1)));
    #include <colorspace_fragment>
  }
`;

// The Chime Moon's crystal: antialiased lattice edges of steady width (from barycentric coordinates)
// over faintly tinted facets that catch the key light as the lattice turns.
const crystalVert = /* glsl */ `
  attribute vec3 aBary;
  varying vec3 vBary;
  varying vec3 vWorld;
  void main() {
    vBary = aBary;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const crystalFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLight;
  uniform float uGlow;
  varying vec3 vBary;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 v = normalize(cameraPosition - vWorld);
    if (dot(n, v) < 0.0) n = -n;
    float e = min(min(vBary.x, vBary.y), vBary.z);
    float w = fwidth(e);
    float edge = 1.0 - smoothstep(0.011, 0.011 + w * 1.5, e);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 2.0);
    float glint = pow(max(dot(reflect(-uLight, n), v), 0.0), 24.0);
    float back = gl_FrontFacing ? 1.0 : 0.35;
    vec3 col = mix(uColor, vec3(1.0), 0.3 * edge + 0.7 * glint);
    float a = (edge * (0.62 + uGlow * 0.3) + fres * 0.16 + glint * 0.55 + 0.035) * back;
    gl_FragColor = vec4(col, min(1.0, a));
    #include <colorspace_fragment>
  }
`;

export function arpRingMaterial() {
  return new ShaderMaterial({
    vertexShader: ringVert,
    fragmentShader: ringFrag,
    uniforms: {
      uColor: { value: new Color(0xffffff) }, uLight: { value: KEY_DIR }, uBody: { value: 1 },
      uInner: { value: 1.34 }, uOuter: { value: 2.08 }, uGlow: { value: 0 },
    },
    transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false,
  });
}

export function crystalMaterial() {
  return new ShaderMaterial({
    vertexShader: crystalVert,
    fragmentShader: crystalFrag,
    uniforms: { uColor: { value: new Color(0xffffff) }, uLight: { value: KEY_DIR }, uGlow: { value: 0 } },
    transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false,
  });
}

export function atmosphereMaterial() {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(0xffffff) }, uIntensity: { value: 0.8 }, uBody: { value: 1 },
      uFalloff: { value: 4 }, uLight: { value: KEY_DIR },
    },
    vertexShader: haloVert,
    fragmentShader: haloFrag,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    blending: AdditiveBlending,
    toneMapped: false,
  });
}

export function noteRingMaterial(color: number, dashed: boolean) {
  return new ShaderMaterial({
    vertexShader: guideVert,
    fragmentShader: guideFrag,
    uniforms: {
      uColor: { value: new Color(color) }, uStrength: { value: 0.4 },
      uGlow: { value: 0.15 }, uDashed: { value: Number(dashed) },
    },
    transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false,
  });
}

export function crystalGeometry() {
  const crystalGeo = new IcosahedronGeometry(1.2, 1);
  const bary = new Float32Array(crystalGeo.getAttribute("position").count * 3);
  for (let v = 0; v < bary.length / 3; v++) bary[v * 3 + (v % 3)] = 1;
  crystalGeo.setAttribute("aBary", new BufferAttribute(bary, 3));
  return crystalGeo;
}
