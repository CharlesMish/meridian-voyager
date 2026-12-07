import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from "three";

export function buildRocketHull(group: Group, track: <T extends {dispose(): void}>(asset: T) => T) {
    const bodyMat = track(new MeshStandardMaterial({ color: 0xd7dde8, metalness: 0.7, roughness: 0.28 }));
    const noseMat = track(new MeshStandardMaterial({ color: 0xf6f1e8, metalness: 0.16, roughness: 0.4 }));
    const darkMat = track(new MeshStandardMaterial({ color: 0x232838, metalness: 0.5, roughness: 0.42 }));
    const copper = track(new MeshStandardMaterial({ color: 0xf2a65a, emissive: 0xf2a65a, emissiveIntensity: 0.18, metalness: 0.35, roughness: 0.34 }));
    const glass = track(new MeshStandardMaterial({ color: 0xb7e4ff, emissive: 0x9fd4ff, emissiveIntensity: 0.85, roughness: 0.16, metalness: 0.05 }));

    const body = new Mesh(track(new CylinderGeometry(0.36, 0.42, 1.7, 28)), bodyMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);

    const nose = new Mesh(track(new ConeGeometry(0.36, 0.84, 28)), noseMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 1.26;
    group.add(nose);

    const collar = new Mesh(track(new TorusGeometry(0.38, 0.042, 10, 28)), copper);
    collar.position.z = 0.82;
    group.add(collar);

    const window = new Mesh(track(new SphereGeometry(0.15, 16, 12)), glass);
    window.position.set(0, 0.26, 0.4);
    window.scale.set(1.05, 0.82, 1.2);
    group.add(window);

    const finGeo = track(new BoxGeometry(0.055, 0.5, 0.42));
    finGeo.translate(0, 0.4, 0);
    for (let i = 0; i < 3; i++) {
      const fin = new Mesh(finGeo, darkMat);
      fin.position.z = -0.5;
      fin.rotation.z = (i * Math.PI * 2) / 3;
      group.add(fin);
    }

    const nozzle = new Mesh(track(new CylinderGeometry(0.16, 0.24, 0.26, 16)), darkMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = -1.02;
    group.add(nozzle);
}
