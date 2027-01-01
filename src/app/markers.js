import * as THREE from 'three';

const flat = (color, opacity, more = {}) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, ...more });
const ring = (r0, r1, n, mat) => new THREE.Mesh(new THREE.RingGeometry(r0, r1, n).rotateX(-Math.PI / 2), mat);
const beam = (r, h, mat) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16, 1, true).translate(0, h / 2, 0), mat);
const SEE_THROUGH = { side: THREE.DoubleSide, fog: false };

/** Lights and rings that guide the player: the next goal, the parked car, the place in the café queue. */
export class Markers {
  constructor(scene) {
    this.goal = new THREE.Group();
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: 0xffb03a, fog: false }));
    this.gem.position.y = 3;
    const circle = ring(1.15, 1.35, 40, flat(0xffb03a, 0.85));
    circle.position.y = 0.16;
    circle.renderOrder = 21;
    this.goalBeam = beam(0.5, 60, flat(0xffc061, 0.16, SEE_THROUGH));
    this.goal.add(this.gem, circle, this.goalBeam);

    this.car = beam(0.35, 70, flat(0x59b8ff, 0.4, SEE_THROUGH));
    this.car.visible = false;

    this.queue = ring(0.34, 0.42, 36, flat(0xffb03a, 0.9));
    this.queue.position.y = 0.1;
    scene.add(this.goal, this.car, this.queue);
  }
  /** goal, car, queue: places { x, z }, or nothing to hide that marker. */
  update(time, from, { goal, car, queue }) {
    this.goal.visible = !!goal;
    if (goal) {
      this.goal.position.set(goal.x, 0, goal.z);
      this.gem.position.y = 3 + Math.sin(time * 2) * 0.15;
      this.gem.rotation.y = time * 1.4;
      this.goalBeam.visible = Math.hypot(goal.x - from.x, goal.z - from.z) > 12;
    }
    this.car.visible = !!car;
    if (car) {
      this.car.position.set(car.x, 0, car.z);
      this.car.material.opacity = 0.3 + Math.sin(time * 5) * 0.12;
    }
    this.queue.visible = !!queue;
    if (queue) {
      this.queue.position.x = queue.x;
      this.queue.position.z = queue.z;
    }
  }
}
