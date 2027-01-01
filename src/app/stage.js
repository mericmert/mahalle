import * as THREE from 'three';
import { BUILDINGS } from '../data/brandium.js';
import { PLACES } from '../data/places.js';
import { buildGround } from '../world/ground.js';
import { buildBuildings } from '../world/buildings.js';
import { buildMall } from '../world/mall.js';
import { buildSchutz } from '../world/schutz.js';
import { buildGarage } from '../world/garage.js';
import { buildResidence } from '../world/residence.js';
import { buildProps } from '../world/props.js';
import { buildGrounds } from '../world/grounds.js';
import { Forest } from '../world/plants.js';
import { weather } from '../world/surfaces.js';
import { FLAT, flatAt } from '../world/flat.js';
import { CARS } from '../world/mallPlan.js';
import { handOver } from '../core/handOver.js';

/**
 * Everything that stands still: ground, buildings, trees, street furniture and their lamps.
 * Colliders go into `world`. Call after loadPhotos(). On phones every part is handed over before the next is built.
 */
export async function buildStage(scene, world, net, renderer) {
  const ready = (...roots) => {
    for (const r of roots) weather(r);
    return handOver(renderer, ...roots);
  };
  const city = buildBuildings(BUILDINGS, net, world);
  await ready(city.root);
  const mall = buildMall(BUILDINGS, net, world);
  await ready(mall.root);
  const schutz = buildSchutz(world);
  await ready(schutz.root);
  const garage = buildGarage(world);
  await ready(garage.root, garage.signs);
  const homes = buildResidence(world, net);
  await ready(homes.root);
  const grounds = buildGrounds(world);
  await ready(grounds.root);
  const noPlant = [schutz.noPlant, ...mall.noPlant, ...garage.noPlant, ...homes.noPlant, ...grounds.noPlant],
    props = buildProps(net, world, noPlant);
  await ready(props.root);
  props.trees[0].list.push({ ...garage.tree, s: 0.5, yaw: 1, color: 0xd8dccf });
  const ground = buildGround(net, BUILDINGS);
  await ready(ground);
  const forest = new Forest([...props.trees, { kind: 'fir', list: mall.firs }]);
  await handOver(renderer, forest.root);
  scene.add(city.root, mall.root, schutz.root, props.root, garage.root, garage.signs, homes.root, grounds.root, ground);
  scene.add(schutz.door, forest.root);

  // Warm light: inside the café all day, at the mall entrance after dark.
  const lamp = (x, z, y, day, night, reach) => {
    const light = new THREE.PointLight(0xffdcb2, day, reach, 1.8);
    light.position.set(x, y, z);
    scene.add(light);
    return { light, day, night };
  };
  const lamps = [
    ...schutz.warm.map(([x, z, y, night, day]) => lamp(x, z, y, day, night, 11)),
    lamp(PLACES.entrance.x, PLACES.entrance.z, 3, 0, 90, 24),
  ];
  const glows = [...mall.glows, ...schutz.lit, ...garage.glows, ...homes.glows, ...grounds.glows]; // [material, by day, by night]

  return {
    city,
    mall,
    schutz,
    garage,
    homes,
    grounds,
    ground,
    forest,
    parked: [...props.parked, ...mall.parked, ...garage.parked, ...CARS],
    /** Large pieces that are cut up so that only what is in the picture is drawn. */
    still: [city.root, mall.root, props.root, schutz.root, garage.signs, grounds.root, ground],
    /** n: 0 by day to 1 by night. home: 0 outside; in the flat its brightness, and the lamp of the entrance hangs there. */
    light(n, home = 0) {
      for (const m of city.lit) m.emissiveIntensity = n * 0.95;
      for (const [m, day, night] of glows) m.emissiveIntensity = day + (night - day) * n;
      for (const l of lamps) l.light.intensity = l.day + (l.night - l.day) * n;
      const door = lamps.at(-1).light,
        q = home ? flatAt(0.4, 1) : PLACES.entrance;
      door.position.set(q.x, home ? FLAT.y + 2.4 : 3, q.z);
      if (home) door.intensity = (26 + n * 20) * home;
      props.bulb.emissiveIntensity = n * 5;
      props.poolMat.color.setScalar(n * 7);
    },
  };
}
