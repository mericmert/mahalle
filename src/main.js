// Puts the game together and runs it. Start reading here; CLAUDE.md has the map of all files.
import * as THREE from 'three';
import { ROADS, BUILDINGS } from './data/brandium.js';
import { PLACES, CATS, DOGS } from './data/places.js';
import { NAME, tidyName } from './data/dialogue.js';
import { damp } from './core/mathx.js';
import { CollisionWorld } from './core/collision.js';
import { Audio } from './core/audio.js';
import { Voice } from './core/voice.js';
import { Radio } from './core/radio.js';
import { station } from './data/radio.js';
import { Store } from './core/store.js';
import { Rescue } from './core/rescue.js';
import { Post, patchSunShadows } from './core/post.js';
import { Actors, eye as lens, settle, warmUp } from './core/lod.js';
import { HANDHELD } from './core/device.js';
import { handOver, handOverPictures, measure } from './core/handOver.js';
import { Navi } from './core/navi.js';
import { RoadNet } from './world/roadNet.js';
import { loadPhotos } from './world/photos.js';
import { Signals } from './world/signals.js';
import { Sky } from './world/sky.js';
import { Mirrors } from './world/mirrors.js';
import { Takeover } from './world/takeover.js';
import { MallInside } from './world/mallInside.js';
import { ORIGIN as MALL, PRIZE, STOREY } from './world/mallPlan.js';
import { Revival } from './world/revival.js';
import { indoors, onTerrace } from './world/cafeMap.js';
import { below } from './world/garage.js';
import { Player } from './actors/player.js';
import { Car, TANK } from './actors/car.js';
import { Skid } from './actors/skid.js';
import { Traffic } from './actors/traffic.js';
import { Taxis } from './actors/taxis.js';
import { Crowd } from './actors/crowd.js';
import { Robots } from './actors/robots.js';
import { Cat } from './actors/cats.js';
import { Dog } from './actors/dogs.js';
import { dayKey } from './game/state.js';
import { runBoost } from './game/powers.js';
import { dailyRaid, zoneOf } from './game/hack.js';
import { Director } from './game/director.js';
import { UI } from './ui/ui.js';
import { CityMap } from './ui/map.js';
import { mallMini, mallFull, shopsOn } from './ui/mallMap.js';
import { FLOOR_NAME } from './game/mall.js';
import { Picture } from './app/picture.js';
import { Input } from './app/input.js';
import { Touch, fullScreen } from './app/touch.js';
import { Screens } from './app/screens.js';
import { FollowCamera } from './app/followCamera.js';
import { Markers } from './app/markers.js';
import { buildStage } from './app/stage.js';
import { Cast } from './app/cast.js';

// ---- Saved progress, menus, sound ----
const query = new URLSearchParams(location.search),
  debug = query.has('debug'), // /?debug plays in its own save, never in the real one
  SAVE = debug ? 'mahalle.debug' : 'mahalle.save';
if (debug && query.has('fresh')) Store.remove(SAVE); // /?debug&fresh starts from nothing
let menus = null; // while loading there is nothing to stop: begin() sees that the save is stale
const store = new Store(SAVE, () => {
  if (menus && menus.mode !== 'title')
    menus.halt(
      'Oyun başka bir sekmede açıldı',
      'İlerlemen karışmasın diye burada durdurdum. Burada oynamak istersen yeniden yükle; son kaydın açılır.',
    );
});
const state = store.load(),
  ui = new UI(),
  audio = new Audio(),
  voice = new Voice(audio),
  radio = new Radio(audio);
voice.load();
const spotOf = (c) => ({ x: c.pos.x, z: c.pos.z, yaw: c.yaw, y: c.floor }),
  save = () =>
    store.save({
      ...state,
      car: spotOf(polo),
      fuel: polo.fuel,
      merc: { won: state.merc.won, at: state.merc.won ? spotOf(merc) : null, fuel: merc.fuel },
    });

// ---- Picture ----
patchSunShadows(); // changes three's shader text, so it must run before the first material is compiled
const canvas = document.querySelector('#view'),
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setOpaqueSort(
  // near things first: what they cover is skipped
  (a, b) =>
    a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.material.id - b.material.id || a.id - b.id,
);
const post = new Post(renderer),
  scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(58, 1, 0.25, 2200),
  picture = new Picture({ renderer, camera, post });

// ---- World ----
await loadPhotos();
const net = new RoadNet(ROADS),
  world = new CollisionWorld(),
  sky = new Sky(scene, renderer),
  stage = await buildStage(scene, world, net, renderer),
  { garage, homes } = stage,
  markers = new Markers(scene),
  map = new CityMap(net, BUILDINGS);

// ---- Who lives in it ----
// On phones each group of people goes to the graphics chip before the next is made; of the rest, first only the pictures
const made = (...roots) => handOverPictures(renderer, ...roots),
  actors = new Actors(), // what is not in the picture is not drawn; what is far away is drawn simpler
  ready = async (...roots) => {
    for (const r of roots) measure(r);
    await actors.prepare((some) => handOver(renderer, ...some));
  };
const signals = new Signals(net, world),
  traffic = new Traffic(net, stage.parked, signals);
await made(traffic.root);
const crowd = new Crowd(net, world);
for (const p of crowd.people) actors.add(p.h.root);
if (HANDHELD) await ready(crowd.root);
const taxis = new Taxis(crowd, traffic, audio),
  cats = CATS.map((d) => new Cat(d)),
  player = new Player(world, state.hero);
await made(player.root, player.scooter);
actors.add(player.root, { always: true });
const polo = new Car(world, stage.mall.polo),
  skid = new Skid();
await made(polo.root);
const merc = new Car(world, stage.mall.valet, 'merc'), // on show in the mall until the player wins it
  fleet = [polo, merc];
await made(merc.root);
let car = polo; // the one the player drives, or the nearer one
/** Everything that deals with "the car" now means this one. It also wears the headlights. */
function useCar(c) {
  const [lamp] = car.m.beams;
  car.m.beams = [];
  c.m.beams = [lamp];
  c.m.body.add(lamp, lamp.target);
  car = director.car = c;
}
function pickCar() {
  if (player.driving || !state.merc.won) return;
  const [d, q] = [car, fleet.find((c) => c !== car)].map((c) => c.dist(player.pos.x, player.pos.z));
  if (q + 0.5 < d) useCar(fleet.find((c) => c !== car));
}
const mallInside = new MallInside(scene, actors, (root, people) => {
  if (!HANDHELD) return;
  ready(...people);
  handOver(renderer, root);
});
player.teleport(PLACES.spawn.x, PLACES.spawn.z, PLACES.spawn.yaw);
player.parkScooter(PLACES.dock.x, PLACES.dock.z, PLACES.dock.yaw);
player.cars = fleet;
player.floor = (x, z) => net.surface(x, z);
if (state.car) polo.put(state.car);
polo.fuel = Math.min(TANK, state.fuel);
merc.fuel = Math.min(TANK, state.merc.fuel);
if (state.merc.won) merc.put(state.merc.at ?? merc.home);
else merc.show({ x: MALL.x + PRIZE.x, y: MALL.y + PRIZE.f * STOREY + 0.14, z: MALL.z + PRIZE.z, yaw: PRIZE.yaw });
scene.add(signals.root, traffic.root, crowd.root, player.root, player.scooter, polo.root, merc.root, skid.root, ...cats.map((c) => c.root));
const robots = new Robots(world, state, scene, audio),
  takeover = new Takeover(state, world, scene),
  revival = new Revival(world, net, scene),
  raided = dailyRaid(state, dayKey()); // the zone ZİFİR took back overnight, if any
await made(scene);
if (raided) robots.sync();
const cast = new Cast({ scene, world, city: stage.city, homes, voice, ui }),
  { cafe } = cast;
for (const r of [...cast.bodies.map((h) => h.root), ...cafe.actors]) actors.add(r);
if (HANDHELD) await ready(scene);
player.staff = cast.solid;
const dogs = [
  ...DOGS.map(
    (q) =>
      new Dog(q, q.guest === undefined ? crowd.people[q.loop * 3 + q.n] : cafe.list[q.guest], {
        world,
        trail: q.guest !== undefined,
      }),
  ),
  cast.friends.koda,
];
scene.add(...dogs.flatMap((q) => [q.root, q.lead]));
await made(scene);

// ---- Control ----
const cam = { yaw: PLACES.spawn.yaw, pitch: -0.08, idle: 9, zoom: 1 },
  input = new Input(canvas, cam),
  screens = (menus = new Screens({ ui, input, save, busy: () => !!director.activity })),
  follow = new FollowCamera({ camera, cam, player, state, ui }),
  rescue = new Rescue({
    player,
    cars: fleet,
    world,
    home: () => director.indoors,
    out: () => {
      director.home.leave();
      director.mall.leave();
    },
    tell: (t) => ui.toast(t),
  });
const director = new Director({
  scene,
  state,
  player,
  car,
  polo,
  merc,
  booth: stage.mall.booth,
  claim: () => {
    state.merc.won = true;
    merc.put(merc.home);
    director.chat.sought = merc; // its beam shows the way for a while
    director.chat.finding = 90;
  },
  cats,
  dogs,
  robots,
  takeover,
  revival,
  world,
  net,
  traffic,
  cam,
  ui,
  audio,
  voice,
  crowd,
  staff: cast.staff,
  guards: cast.guards,
  cafe,
  station: stage.city.station.at,
  people: { barista: cast.barista, simitci: cast.simitci, teyze: cast.teyze },
  regulars: cast.regulars,
  friends: cast.friends,
  ceyda: cast.ceyda,
  crew: cast.crew,
  service: cast.service,
  mallInside,
  save,
  openPanel: screens.open,
  closePanel: screens.close,
});
const pause = () =>
  screens.pause({
    muted: audio.muted,
    mute: () => {
      audio.mute(!audio.muted);
      return audio.muted;
    },
    picture: picture.choice,
    cyclePicture: () => picture.cycle(),
    reset: () => {
      store.erase();
      location.reload();
    },
    free: () => {
      director.desk.clear();
      director.trials.stop();
      screens.close();
      rescue.good = { ...PLACES.spawn };
      rescue.back();
    },
    findCar: () => {
      screens.close();
      director.key('KeyB');
    },
    full: fullScreen(),
  });
const planOfMall = () =>
  ui.mallMap(
    (c, f) => mallFull(c, player, state.mall.screens, f),
    [2, 1, 0, -1].map((f) => [f, FLOOR_NAME[f]]),
    (f) => shopsOn(f).map((u) => u.name),
    director.mall.floor,
    screens.close,
  );
const mine = () => (state.merc.won ? fleet : [polo]),
  carsOnMap = () => mine().map((c) => ({ ...spotOf(c), name: c.name, plate: c.plate }));
input.listen({
  screens,
  director,
  ui,
  pause,
  save,
  open: {
    KeyJ: () => screens.open(() => ui.log(state, director.logApi())),
    KeyK: () => director.openDeck(),
    KeyO: () => director.openOps(),
    KeyM: () =>
      screens.open(() =>
        director.mall.in
          ? planOfMall()
          : ui.map((c) => map.full(c, player, PLACES, director.target, state.freed, director.blips(), carsOnMap()), screens.close),
      ),
  },
});
const touch = new Touch({ input, screens, director, ui, audio, player, pause });
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  save();
  screens.halt('Görüntü kesildi', 'Ekran kartı oyunu bıraktı. İlerlemen kayıtlı.');
});

// ---- One step of the game ----
let time = 0,
  hudT = 0,
  saveT = 0;

/** dt: seconds, at most 0.05. */
function simulate(dt) {
  time += dt;
  const { mode } = screens;
  if (mode === 'play') input.lookWithKeys(dt);
  radio.update(dt, player.driving && mode !== 'title' ? state.radio : 0, mode === 'pause');
  if (mode === 'play' || mode === 'panel') live(dt);
  if (mode !== 'pause') surroundings(dt);
  if (screens.mode === 'title') follow.showTitle(time);
  else follow.update(dt, time);
  const titled = screens.mode === 'title';
  markers.update(time, player.pos, {
    goal: !titled && !director.mall.in && director.target,
    car: director.chat.finding > 0 && director.chat.sought?.pos,
    queue: !cafe.served && cafe.slot,
  });
  const { mall } = director;
  sky.under = damp(sky.under, (mall.in || below(player.pos)) && !titled ? 1 : 0, 4, dt);
  sky.base = mall.in ? MALL.y : 0;
  sky.update(state.hour, player.pos, time);
  const { home } = director;
  stage.light(sky.night, home.in && (home.dark ? 0.15 : 1));
  homes.shell.visible = !home.in; // the closed roof storey of R1 makes room for the flat
  revival.light(sky.night);
  traffic.night = sky.night;
  if (mall.in) {
    mallInside.light(sky.night);
    mallInside.update(dt, time);
  } else if (titled && !HANDHELD) mallInside.prepare(7); // phones build it at its door, to save memory
  if (titled) return;
  if ((saveT += dt) > 5) {
    saveT = 0;
    save();
  }
  if ((hudT -= dt) <= 0) {
    hudT = 0.05;
    hud(hudT);
  }
  tactics();
}

/** The player, the clock, whatever the player is doing, and the robots that look for them. */
function live(dt) {
  const play = screens.mode === 'play',
    hacking = ui.kind === 'game',
    { x, z } = play ? input.move(player.aboard) : { x: 0, z: 0 },
    run = play && !!(input.sprint || input.down('ShiftLeft') || input.down('ShiftRight')),
    jump = play && !!input.down('Space');
  pickCar();
  player.boost = runBoost(state) * (director.ops.inside && director.ops.run.has('move') ? 1.1 : 1);
  const canRun = state.energy > 5 && !director.hands.busy,
    { foot } = player.update(
      dt,
      { x, z, run, jump },
      cam.yaw,
      canRun,
      director.mall.in ? null : traffic,
      director.mall.in ? mallInside.people : crowd,
      robots,
    );
  if (player.driving) carEvents();
  for (const c of fleet) if (c !== player.driving) c.idle(dt);

  if (foot && player.grounded) audio.step(player.v > 4);
  if (player.bump) {
    audio.thud();
    player.bump = 0;
  }
  audio.ride(player.riding ? player.v : 0);
  audio.engine(!!player.driving, car.v, car.throttle);
  audio.siren(traffic.siren(player.pos));
  audio.skid(player.driving ? car.skid : 0, Math.abs(car.v));
  skid.update(dt, car, sky.night, innerHeight * picture.dpr);

  const running = !player.aboard && player.v > 4;
  state.steps += player.steps;
  player.steps = 0;
  state.energy = running ? Math.max(0, state.energy - 0.45 * dt) : Math.min(100, state.energy + 0.25 * dt);
  state.mood = Math.max(0, state.mood - 0.012 * dt);
  state.hour += dt / 60; // one game hour per real minute
  if (state.hour >= 24) {
    state.hour -= 24;
    state.day++;
  }

  const held = hacking && (input.pressing() || !!input.down('KeyE') || !!input.down('Space'));
  director.update(dt, held, {
    x: input.down('KeyD') + input.down('ArrowRight') - input.down('KeyA') - input.down('ArrowLeft'),
    y: input.down('KeyW') + input.down('ArrowUp') - input.down('KeyS') - input.down('ArrowDown'),
    to: input.aimTo,
    walk: !!(x || z || jump),
  });
  // Robots hold still while you read a menu, but not while you are hacking.
  if (screens.mode !== 'play' && ui.kind !== 'game') return;
  robots.viewRange =
    15 * (player.sneak ? 0.6 : 1) * (running ? 1.2 : 1) * (1 - 0.22 * sky.night) * (1 + (0.4 * state.trace) / 100);
  const { pos } = player,
    by = robots.update(dt, {
      x: pos.x,
      z: pos.z,
      y: pos.y,
      hidden: director.hidden,
      sneak: player.sneak,
      run: running,
      night: sky.night,
    });
  if (by) director.caught(by);
}

function carEvents() {
  if (signals.ran(car)) {
    director.trace(5);
    ui.toast('Kırmızıda geçtin. ZİFİR kamerası gördü.');
    director.trials.ranRed();
  }
  if (car.struck) {
    audio.zap();
    director.trace(8);
    ui.toast(`${car.struck.id} kısa süre devre dışı`);
  }
  if (car.drifted) {
    const { m, deg } = car.drifted;
    car.drifted = null;
    state.mood = Math.min(100, state.mood + Math.min(6, m / 10));
    if (!director.trials.drifted(m, deg)) ui.toast(`Drift: ${m} m, ${deg}°`);
  }
}

/** Everything that also moves behind menus and the title. */
function surroundings(dt) {
  const { mode } = screens,
    { pos } = player;
  signals.update(dt);
  traffic.update(dt, pos, player.radius, fleet.filter((c) => c !== player.driving).map((c) => c.pos));
  for (const c of fleet) {
    c.night = Math.max(sky.night, c.floor < -1 ? 0.5 : 0);
    c.place();
  }
  garage.update(dt, pos, car.pos);
  homes.update(dt, pos, car.pos);
  stage.grounds.update(time);
  stage.schutz.update(dt, [pos, ...cafe.list.filter((g) => g.state !== 'away' && g.state !== 'sit'), ...cast.crew.list, cast.ceyda]);
  crowd.update(dt, pos, state.coreDown ? 1 : 0.15 + state.freed.length * 0.18);
  taxis.update(dt, pos);
  cast.update(dt, player, car);
  cafe.update(dt, pos, {
    hour: state.hour,
    busy: !!director.activity || mode === 'title',
    night: sky.night,
    pixels: innerHeight * picture.dpr,
  });
  if (mode === 'play' && !player.aboard && player.mode === 'walk' && !director.home.in && indoors(pos.x, pos.z)) {
    cafe.push(pos, 0.3);
    world.resolve(pos, 0.34, pos.y);
  }
  takeover.update(dt, mode === 'title' ? camera.position : pos);
  for (const c of cats) c.update(dt, pos);
  for (const q of dogs) q.update(dt, pos);
  if (mode === 'title') robots.update(dt, { x: 9999, z: 9999, hidden: true, night: 0 });
}

function streetName() {
  const { pos } = player;
  if (director.home.in) return 'Evin, R1';
  if (director.mall.in) return `Brandium AVM, ${FLOOR_NAME[director.mall.floor]}`;
  if (player.edge) return 'Haritanın sınırı';
  if (pos.y < -0.5) return 'Brandium Otoparkı';
  if (onTerrace(pos.x, pos.z)) return 'Kaffee Schütz, sigara alanı';
  if (indoors(pos.x, pos.z)) return 'Kaffee Schütz';
  const near = net.nearest(pos.x, pos.z, (r) => r.name);
  if (near && near.d < near.road.w / 2 + 6) return near.road.name;
  return Math.hypot(pos.x - 20, pos.z) < 135 ? 'Brandium' : 'Küçükbakkalköy';
}

const miniCanvas = document.querySelector('#mini canvas');
const navi = new Navi(net);
function hud(dt) {
  const { pos, scooter, driving } = player,
    goal = director.mall.in ? null : director.target,
    blips = director.blips();
  ui.speed(driving ? car.v : null, car.fuel, TANK);
  const on = station(state.radio)?.name,
    sound = !on ? 'kapalı' : radio.state === 'wait' ? `${on}, bağlanıyor` : radio.state === 'down' ? `${on}, yayına ulaşılamadı` : on;
  ui.radio(driving ? `Radyo: ${sound}` : null, follow.seated);
  if (driving) {
    const to = goal && Math.hypot(goal.x - pos.x, goal.z - pos.z) > 12 ? goal : null,
      night = sky.night > 0.5;
    navi.update(dt, pos, to);
    car.m.dials.show(
      {
        kmh: Math.round(Math.abs(car.v) * 3.6),
        back: car.v < -0.3,
        fuel: car.fuel / TANK,
        clock: `${String(Math.floor(state.hour)).padStart(2, '0')}:${String(Math.floor((state.hour % 1) * 6) * 10).padStart(2, '0')}`,
        radio: on,
        radioState: radio.state,
        page: state.carplay,
        night: sky.night,
        street: streetName(),
        beat: time,
        day: new Date().getDate(),
        goal: to && { title: director.step.title, metres: Math.hypot(to.x - pos.x, to.z - pos.z) },
        route: navi.route,
        map: (g, box, o) => map.car(g, box, o, { pos, yaw: car.yaw, goal: to, route: navi.route, night }),
      },
      state.view === 2,
    );
  }
  ui.run(director.ops.hud, director.trials.hud);
  if (director.mall.in) mallMini(miniCanvas, player, cam.yaw, state.mall.screens);
  ui.hud(state, director.step, goal ? Math.hypot(goal.x - pos.x, goal.z - pos.z) : null, streetName());
  if (director.mall.in) return;
  for (const c of mine()) if (c !== driving) blips.push({ x: c.pos.x, z: c.pos.z, color: '#3d9be0', big: true });
  if (driving && car.fuel < 6) blips.push({ x: PLACES.fuel.x, z: PLACES.fuel.z, color: '#f6c400', big: true });
  if (state.scooter && !player.riding) blips.push({ x: scooter.position.x, z: scooter.position.z, color: '#f8f1e1' });
  map.mini(miniCanvas, player, cam.yaw, goal, blips);
}

const spot = new THREE.Vector3(),
  KIND = { warden: 'Bekçi', watcher: 'Gözcü', courier: 'Kurye' };
/** The label on the robot you look at, and the line with your tools. */
function tactics() {
  const r = screens.mode === 'play' ? director.target_ : null;
  let label = null;
  if (r) {
    spot.set(r.x, r.type === 'watcher' ? r.root.position.y : r.cfg.h * 0.62, r.z).project(camera);
    const more = r.stun > 0 ? '   (donmuş)' : state.upgrades.includes('freeze') && r.type !== 'courier' ? '   2  Dondur' : '';
    if (spot.z < 1)
      label = {
        x: ((spot.x + 1) / 2) * innerWidth,
        y: ((1 - spot.y) / 2) * innerHeight,
        name: `${KIND[r.type]} ${r.id}`,
        text: `${director.hackKey}  Hackle${more}`,
      };
  }
  const w = screens.mode === 'play' && !r ? director.wheels : null;
  if (w) {
    spot.set(w.x, 1.1, w.z).project(camera);
    if (spot.z < 1)
      label = {
        x: ((spot.x + 1) / 2) * innerWidth,
        y: ((1 - spot.y) / 2) * innerHeight,
        name: 'Araç',
        text: 'R  Durdur, alarmını çaldır',
      };
  }
  ui.tactics(state, director, label);
  ui.hands(state.hands, player.aboard);
  touch.update();
}

// ---- The rest of what moves ----
settle(...stage.still);
for (const r of robots.all) actors.add(r.root, { r: 2, y: 1.2, at: [16, 45], cells: [0.02, 0.05] });
for (const c of cats) actors.add(c.root, { r: 0.6, y: 0.2, at: [7, 20], cells: [0.012, 0.025] });
for (const q of dogs) actors.add(q.root, { r: 0.8, y: 0.4, at: [9, 26], cells: [0.014, 0.03] });
for (const c of traffic.cars) if (c.m) actors.add(c.m.root, { r: 5, at: [20, 55], cells: [0.045, 0.1] });
for (const c of fleet) actors.add(c.root, { r: 3, at: [16, 45], cells: [0.035, 0.08] });

const mirrors = new Mirrors();
function draw() {
  if (window.VIEW) {
    // tests only: [[x, y, z] of the camera, [x, y, z] it looks at, field of view]
    const [from, to, fov = 50] = window.VIEW;
    camera.position.set(...from);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...to);
  }
  lens.look(camera, mirrors.aim(follow.seated && !window.VIEW ? player.driving : null));
  actors.update();
  stage.forest.update(player.pos, time);
  stage.ground.userData.blades.userData.follow(camera.position.x, camera.position.z);
  post.time = time;
  post.night = sky.night;
  mirrors.render(renderer, scene, HANDHELD || picture.level > 1 ? 3 : 2);
  post.render(scene, camera);
}

// ---- Loop ----
const step = (dt) => {
  simulate(dt);
  if (screens.mode === 'play') rescue.update(dt);
};
let last = performance.now(),
  frames = 0,
  fpsT = 0,
  fps = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, now - last) / 1000; // the first frame can carry a time from before loading ended
  last = now;
  fpsT += real;
  frames++;
  if (fpsT > 1) {
    fps = frames / fpsT;
    frames = fpsT = 0;
    if (time > 6) picture.tune(fps);
  }
  const broken = rescue.run(() => step(Math.min(real, 0.05))),
    dark = rescue.run(draw);
  if ((broken || dark) && ui.kind !== 'notice') {
    save();
    screens.halt('Bir şeyler ters gitti', 'Oyun aynı hatayı tekrar tekrar verdi. İlerlemen kayıtlı.');
  }
}

function begin(handle) {
  if (store.stale) return location.reload(); // played in another tab since this one was loaded
  store.claim();
  if (store.restored) ui.toast('Kayıt bozulmuştu, yedekten açıldı');
  state.handle = tidyName(handle) || NAME;
  voice.learn(state.handle);
  audio.start();
  document.querySelector('#hud').hidden = false;
  cam.yaw = player.yaw;
  screens.close();
  if (raided) {
    director.chat.line('raid');
    ui.toast(`ZİFİR gece geri aldı: ${zoneOf(raided).name}`, true);
  } else if (state.story === 0) director.chat.line('intro');
}

// Draw everything once behind the title, so nothing has to be prepared while you play.
await ready(scene);
await handOver(renderer, scene);
simulate(0);
lens.off = true;
draw();
warmUp(scene, () => post.render(scene, camera));
director.hands.warm(() => {
  player.h.root.traverse((o) => {
    o.frustumCulled = false;
  });
  post.render(scene, camera);
});
lens.off = false;
document.querySelector('#loading')?.remove();
/** A character chosen on the title screen. */
function choose(hero) {
  Object.assign(state.hero, hero);
  const h = player.become(state.hero);
  h.animate(0.05, 0);
  player.root.position.copy(player.pos);
  player.root.rotation.y = player.yaw;
  measure(h.root);
  h.root.traverse((o) => {
    o.frustumCulled = false;
  });
  follow.portrait = true;
}
ui.title(begin, state.xp > 0 || state.story > 0, state.handle, state.hero, choose);
requestAnimationFrame(frame);

if (debug)
  window.__game = {
    ...{ state, store, rescue, screens, input, picture, cast, stage, lens, robots, takeover, player, polo, merc, radio, follow, director, cam, mirrors, navi },
    ...{
      keys: input.keys,
      world,
      net,
      traffic,
      signals,
      crowd,
      taxis,
      dogs,
      mallInside,
      renderer,
      scene,
      camera,
      ui,
      begin,
      sky,
      cafe,
      voice,
      post,
    },
    ...{ staff: cast.staff, guards: cast.guards, revival, map, touch },
    hold: (scale) => picture.hold(scale),
    /** Run the game without waiting for real time, then draw once (unless told not to: that is twice as fast). */
    step(seconds, dt = 1 / 60, show = true) {
      for (let i = 0; i < seconds / dt; i++) step(dt);
      if (show) draw();
    },
    get fps() {
      return fps;
    },
    get dpr() {
      return picture.dpr;
    },
    get level() {
      return picture.level;
    },
    get mode() {
      return screens.mode;
    },
  };
