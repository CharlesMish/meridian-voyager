import type { PerspectiveCamera } from "three";

// A level horizon at the rocket, pointed along its velocity in the flight plane.
export function onboardCamera(camera: PerspectiveCamera, x: number, z: number, heading: number) {
  camera.position.set(x, 1.9, z);
  camera.up.set(0, 1, 0);
  camera.lookAt(x + 24 * Math.cos(heading), 0.9, z + 24 * Math.sin(heading));
  const fov = camera.aspect < 0.9 ? 80 : 68;
  if (camera.fov !== fov || camera.view?.enabled) {
    camera.fov = fov;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
}
