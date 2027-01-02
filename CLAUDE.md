# Mahalle: guide for agents

Browser game in plain ES modules with three.js r180 (in `vendor/`). No build step, no packages to install.
Players read `README.md`; it also lists which places are real, estimated or invented. Keep that table true.

## Rules
- Everything the player sees or hears is Turkish. Code, comments and docs are English.
- Ask before downloading or installing anything. If the voice model is in `../ses-modeli`, leave it there; on a new computer
  `tools/voices.ps1 -Setup` (Windows) or `tools/setup-voices.sh` (Mac) downloads it, about 10 GB.
- The real save is `mahalle.save` in localStorage. Never touch it: test on `/?debug`, which uses `mahalle.debug`.
- Real places come from photos or OpenStreetMap. Say in a comment and in the README when something is estimated or invented.
- Names in the story: the player is Melih unless they typed another name, the hostile AI is ZİFİR.

## Working with the owner
- They write in Turkish: answer in Turkish, in plain words. They play the game and do not read the code.
- This repository (`mericmert/mahalle`) is public: commit no secrets, home folder paths, e-mail addresses or private facts about people. The public page <https://mericmert.github.io/mhl-oyun/> comes from the public repository `mericmert/mhl-oyun`,
  whose only content is the build as `index.html` with its voices in `sesler-1.txt` and `sesler-2.txt`, and its version in `surum.txt` (`make-single.mjs --parts`). Upload all four in one commit: open pages compare `surum.txt` with their own version and load themselves again, so the owner can keep using the same link. Real people appear in the game by name and likeness, so update
  that page only when the owner asks for it: run `make-single.mjs`, open the file at a phone's and a computer's size,
  search it for home folder paths and e-mail addresses, then commit it there.
- Photos of real people are only looked at, never put into the project.
- The first version online crashed on the owner's iPhone. Memory use has been cut since; nobody has confirmed it on a real iPhone.
- They work on more than one computer: pull before you start, and offer to commit and push when a piece of work is done.

## Run and test
```bash
npm start                # http://localhost:5178, add /?debug for tests
npm run phone            # http://<this Mac's Wi-Fi address>:5179 for phones on the same network, game files only
node tools/make-single.mjs   # one HTML file without a server, next to this folder; needs a Mac, or Windows with the voice model (run it through a short path, `subst S:`), and esbuild ($ESBUILD, on Windows ../ses-modeli/esbuild/package/esbuild.exe, or a copy in npm's cache: ask, then `npx esbuild --version`)
npm test                 # game rules, saves, links between files; under 2 seconds
```
Bots run in the browser on `/?debug`, for example `(await import('/tests/people.js')).people()`:

| File | Checks |
| --- | --- |
| `fuzz.js` | careless player: random keys, menus, places. Run after any change to input, panels or movement |
| `playthrough.js` | the story from start to end, on `/?debug&fresh` |
| `people.js`, `drive.js`, `desk.js` | talks, queue, whole menu, `dogs()`, `friends()`; car, petrol, car park, drift; every chair, laptop, coding |
| `car.js` | `cars()`: every camera in both cars, feet, hands on the wheel at speed, mirrors, pages of the screen; `valet()`: calling either car at the booth; `radio()`: each station's live stream, needs the internet |
| `garage.js` | `garage(runs, seed)`: reckless driving and walking in the car park; every number but `runs` must be 0 |
| `crew.js` | `ceyda()`: every topic; `host(minutes)`: her rounds, and that she comes to you; `staff()`: a talk with all five, cups on desks; `warm()`: the heaters on the terrace, twice; `crew(minutes)`: cups, ashtrays, the question at your table, nobody in the furniture |
| `phone.js` | `phone()`: out while hacking, back in the pocket, and both hands as they were |
| `operation.js` | `operation()`, `sites()`, `devices()`, `simit()`, `lap()`, `drift()`, `flat()`, `indoorsFuzz()` (random keys at home); `solve.js` plays any hacking screen |
| `traffic.js` | `lights()`: who crosses on which colour; `taxis()`: people get in and out; `park()` lines up the service vehicles |
| `mallBot.js` | `mall()` tries every counter, seat, screen, escalator and the lift; `mallFuzz(seconds, seed)` random keys on all floors. `mallView.js`: `enter()`, `look(from, to, fov)` in the mall's own metres for pictures |
| `bench.js`, `smooth.js`, `split.js` | time per frame, stutter, what the time goes on |
| `glare.js` | no pixel brighter than it should be, at several hours |
| `gait.js` | `strip(speed, side)`: one step cycle as eight pictures |
| `boot.js` | `ready()`, `look(from, to, fov)` in café metres, `catchWorker(test)` stops the clock at a moment in the café |
| `view.js`, `taste.js`, `loudness.js`, `shader.js` | pictures of a place, held items, speech level, shader cost |

On `/?debug`, `window.__game` has every part of the running game. `__game.step(seconds)` runs it without waiting,
`window.VIEW = [[x,y,z], [x,y,z], fov]` holds the camera for a screenshot.

## Where things are
| To change | Go to |
| --- | --- |
| How it all fits together, the order of one frame | `src/main.js` |
| Keys and mouse / menus opening and closing | `src/app/input.js` / `src/app/screens.js` |
| Touch: stick, looking, buttons / texts that name a key / layout | `src/app/touch.js` / `src/ui/touchWords.js` / `touch.css` |
| What phones get less of (texture size, start quality) | `src/core/device.js` (`HANDHELD`, `fit`), `photos.js`, `picture.js` |
| Memory on phones: dropping our copies of shapes and pictures | `src/core/handOver.js`, `once` in `device.js`, `packShape` in `mallPack.js`; the order is in `stage.js` and `main.js` |
| Camera, picture quality, goal markers | `src/app/followCamera.js`, `picture.js`, `markers.js` |
| Which buildings are built, lamps day and night | `src/app/stage.js` |
| People with a fixed place | `src/app/cast.js` |
| What E does somewhere | `src/game/spots.js` (one entry per place) |
| Hacking and tools / tea, bench, focus timer | `src/game/hacking.js` / `activities.js`; rules and numbers in `hack.js`, `minigames.js` |
| Daily operation / trials / cameras, depots, car hack | `src/game/ops.js` / `trials.js` / `devices.js`; rules in `operation.js`, numbers, texts and prices in `src/data/operations.js` |
| Ring, arrows, maze | `src/game/breakers.js` (rules), `src/ui/drawBreakers.js` (pictures); which target uses which: `WAYS` in `hacking.js` |
| Shop, panels O and K | `src/game/market.js`, `src/ui/menus.js` |
| Your flat (on R1) | `src/world/flat.js` (place, spots, seats, shop items), `flatRooms.js` (rooms, furniture, TV), `src/game/home.js` (what E does; once a day via `s.care`) |
| Residence garden | `src/data/grounds.js` (layout), `src/world/grounds.js` (models), `src/core/outline.js` (outlines), `flatShapes.js` (ground shapes) |
| The player's four looks | `src/actors/heroLook.js` (state `hero`: `woman`, `blonde`), `become()` in `player.js`, buttons in `title()` in `menus.js`, `showPlayer()` in `followCamera.js`. Leave the dark-haired man as he is. The woman must not look like Ceyda (the owner asked): her ponytail is `tiedHair` in `hair.js`, switched on by `tied` in `heroHead.js`. Always ask `player.h`: it changes |
| How people walk and run | `src/actors/gait.js` (legs and arms, pure maths), `animate()` in `src/actors/humanoid.js` (torso, other poses) |
| Dogs | `DOGS` in `src/data/places.js` (who, where), `src/actors/dogs.js` (model, walking, lead), `petDog` in `director.js` |
| Lamps, bunting, flower boxes | `src/world/revival.js` |
| Traffic lights / service vehicles | `src/world/signals.js`, `src/core/signalPhase.js` / `src/world/serviceCars.js`, `src/actors/traffic.js` |
| Chairs, laptop, coding | `src/game/desk.js`, `code.js`, `src/data/codeQuestions.js` |
| Talks: lines / matching / flow | `src/data/dialogue.js` / `src/game/talk.js` / `chat.js` |
| Who the passers-by, guests, dog owners, guards and attendants are, and their own answers | `src/data/people.js`; a test fails if two people share a line |
| Food and drink: portions / act / models | `src/game/treats.js` / `hands.js` / `src/actors/treats.js` |
| The player's phone | `src/actors/phone.js` (model), `call()` in `hands.js` (out of the pocket while `director.onPhone` runs, a glance for the quick tools), `dial()` in `humanoid.js` (arms), `showPhone()` in `followCamera.js` (side view). The owner wants nothing strapped to the arm |
| Story steps | `src/game/story.js` |
| Saved fields | `freshState()` in `src/game/state.js`; loading, backup, tabs in `src/core/store.js` |
| Places, zones, robots, costs | `src/data/places.js`, `src/data/takeover.js` |
| Café layout: walls, floors, seats, doors | `src/world/cafeMap.js`; models in `schutz.js` (shopfront, counter room), `terrace.js` (smoking terrace, inner door), `workinn.js`; pictures in `cafeSigns.js` |
| Aleyna, Meriç, Mehmet and Koda | `src/actors/friends.js` (looks, tables, gestures; face options in `heroHead.js`, polo shirt in `body.js`), `hair.js` (long and swept hair), `poodle.js` (curly coat); seats `FRIENDS` in `cafeMap.js`; lines in `dialogue.js`. Real people: keep their lines friendly and inside the game's story, state nothing about their lives |
| Ceyda, who runs the café | `src/actors/ceydaLook.js` (looks; cheekbones, jaw and make-up are `glam` in `heroHead.js`, her slim body is `fitted` and the zip-up top `zip` in `body.js`, used by nobody else; `fitted` and part of `glam` also by the female player), `ceyda.js` (rounds of the tables, goodbyes, coming to you), place `HOST` in `cafeMap.js`; lines `PEOPLE.ceyda`, `PEOPLE.visit`, `ROUNDS`, `VISITS` in `dialogue.js`, each guest's answer `well` in `people.js`; `idle()` and `talkToCeyda()` in `director.js`. A real person too: same rule |
| Melda and Evrim behind the counter | orders: `PEOPLE.barista`, `QUIPS`, `YES`, `ENJOY` in `dialogue.js`; chats: `PEOPLE.bar` with `MELDA` and `EVRIM` in `people.js`. The owner wants variety and jokes: `fresh()` in `talk.js` never repeats a line before all were heard |
| The code from the café's app, asked for coffee only | `CARD`, `CODES`, `GUEST_CODES` and `coffee` on the menu in `dialogue.js`; `order()` and `withCode()` in `talk.js`, `app()` and `stamp()` in `chat.js`, `words()` in `guests.js`. The app itself: `src/ui/cafeApp.js`, `.cafeapp` in `style.css`, the small picture on the phone in `phone.js`. After the owner's screenshots, whose name, balance and code must never get into the project |
| Workers who clear tables | `src/actors/crew.js` (each job is a generator), `CREW` in `people.js`, their question to you: `finished()` and `answer()` in `director.js` |
| Heaters over the terrace | `src/world/heaters.js` (models, glow, stick), places `HEATERS` in `cafeMap.js`; the scene with cold guests, the remote that never works and Ebru's stick: `src/actors/warmth.js`, lines `HEATING` in `dialogue.js`. They switch themselves off after ten minutes |
| Empty cups and ashtrays | `src/world/service.js`; a chair's empty cup is `chair.cup` |
| Café guests: queue, seats, smoking | `src/actors/guests.js`, `src/actors/smoke.js` (puffs); the cigarette is a held item in `src/actors/treats.js`, for guests only |
| Mall, blocks, car park, courts | `src/world/mall.js`, `residence.js`, `garage.js`, `tennis.js`; shop signs in `signs.js` |
| Inside the mall: floors, shops, places | `src/data/mallShops.js` (names, floors, menus), `src/world/mallPlan.js` (all positions, no three.js) |
| Inside the mall: models | `mallInside.js` (puts it together in steps), `mallHall.js`, `mallFit.js` (one shop), `mallSigns.js` (one picture sheet), `mallLight.js`, `mallPack.js` |
| Inside the mall: play, people, floor plan | `src/game/mall.js`, `src/actors/shoppers.js`, `src/ui/mallMap.js` and `mallMap()` in `menus.js` |
| Taxis and their passengers | `src/actors/taxis.js`; driver, passenger and roof sign in `cars.js` |
| The waving Turkish flag | `src/world/flag.js`, placed in `mall.js`; same wind as the trees |
| Trees / grass / ground | `src/world/plants.js` / `grass.js` / `ground.js` |
| Cars: shape / paint / parts / driving | `src/world/carSpecs.js` / `carPaint.js` / `cars.js` / `src/actors/car.js`, `src/core/tyres.js` |
| The player's two cars | `MY_CARS` and `VIEWS` in `src/data/places.js`, `buildCar(type)` and `FIT` in `cars.js`, the Mercedes' picture in `mercPaint.js`. `director.car` is the one in use, `useCar()` in `main.js` switches it and hands over the headlights. Won in `win()` in `src/game/mall.js`; called at the VALE booth by `valet()` in `activities.js`, nowhere else (the owner asked) |
| Inside the two cars | `src/world/cabin.js` (colours in `TRIM`, one list of parts per material), after press photos. `hold()` in `humanoid.js` closes the hands round a rim of R 0.18 at `BAR`; `player.js` places the car first, or the hands trail behind at speed |
| Screens in the car | `src/world/dials.js` (dials, when to redraw), `src/ui/carplay.js` (pages, icons of our own), `PAGES` in `places.js` (the owner wants the map first, and to stay on), `car()` in `map.js`, `src/core/navi.js` (the way along the streets) |
| Mirrors | `src/world/mirrors.js`: one picture from the tail for all three, only in the driver's seat, every second or third frame. `eye.look` counts it as seen, or cars behind you would be missing |
| Cameras while driving | `MOUNTS` and `mounted()` in `src/app/followCamera.js` |
| Car radio | `src/data/radio.js` (real stations and their streams: ask the owner before changing the list), `src/core/radio.js` (its own audio element, off by default) |
| Light, shadows, bloom | `src/core/post.js`, `src/world/sky.js` |
| HUD / menus / panels during play | `src/ui/ui.js` / `menus.js` / `playPanels.js` |

`Director` and `UI` are each one class whose methods sit in several files; the last line of `director.js` and `ui.js` joins them.

## Conventions
- Metres, +x east, +z south, y up. Yaw 0 faces +z; forward is `(sin yaw, cos yaw)`.
- `update(dt)` takes seconds, at most 0.05. No `Date.now()` in rules; real days come from `dayKey()`.
- Files in `src/game` named in `tests/modules.test.mjs` must not import three.js.
- Open and close panels only with `openPanel` / `closePanel` (`screens.open` / `close`): they let go of held keys.
- Format: `.prettierrc.json` (Prettier, 130 columns, single quotes).

## Traps
- `material.envMapIntensity` does nothing while `scene.environment` is set. Use the `sheen` option of `groundMat`.
- `post.js` caps light at 14 and widens tiny highlights. Without it, sun on glass turns into white flashes through bloom.
- It edits three's shader text, and throws if a three.js update changed that text.
- Ground layers lie millimetres apart and are kept in order with `polygonOffset`. Anything thin on top needs a stronger one.
- `settle()` cuts large still models into tiles so that unseen parts are skipped. Add new large models to `still` in `stage.js`.
- Colliders on a roof need `from` (the height of their underside) in `addPolygon`, or they push people out of the rooms below.
- Without `from` a collider reaches all the way down, as walls in the car park (y -3.25) need. With a default of 0 every wall down there was switched off, and cars that hit the lift came out at street level.
- `Rescue` moves a stuck player back. The fuzz bot counts each rescue as a bug: fix the collider, not the rescue.
- From the street to the till there are two doors. The bots' 1 m grid cannot see the inner one: `path()` in `playthrough.js` crosses it in a straight line.
- `schutz.root` is cut up by `settle()`, so nothing in it can move. Cups and ashtrays that come and go are instances in `service.js`.
- Ceyda needs her collider before `new Cafe`: the guests' walking grid is made once, in its constructor. The workers use the same grid. `join()` takes the collider away afterwards, because she walks.
- Bench seats have a `step`, the gap between tables through which guests and the player get in and out.
- `robots.list` holds the robots that are out, `robots.all` also the six reserves that only operations wake.
- The flat is at y 99.5 above R1 (its outer shell, `homes.shell`, hides while you are in): checks on height or on `indoors()` must ask `director.home.in` first.
- The mall is a place of its own at z 3000, y 20, with its own collision world: `player.world` is swapped while `director.mall.in`. Ask `player.world`, never the city's, and use the `indoors` getter of `director` for anything that must not happen inside.
- The mall is built a few milliseconds at a time behind the title; `mallInside.prepare(60000)` finishes it at once. Its shop meshes are packed and their CPU copies dropped after upload, so they cannot be read or merged later. Phones build it only when you first go in.
- On phones every shape and most pictures lose their CPU copy while loading, so later code cannot read, merge, clone or re-upload them. A shape that changes in play needs `setUsage(THREE.DynamicDrawUsage)`, a picture that changes must not go through `once`, and new people need `measure()` before they are drawn. Computers keep the copies, so test such changes with a phone's screen too.
- Write texts for the keyboard. On touch they pass through `touchWords()`; `tests/touch.test.mjs` fails if a new text names a key it misses.
- The one-file build answers `fetch` itself: load assets with `new URL('../../assets/…', import.meta.url)` from a file two folders deep, as `photos.js` does.
- `npm run phone` hands out only what `GAME` in `server.mjs` lists: add a new top-level game file there, or phones get a 404.
- Adding or removing a light, or `light.visible`, recompiles every shader. The flat borrows the entrance lamp (`stage.light`).
- Left out on purpose: streaks that reset, random boxes, waiting timers, reminders.
- Lines pass through `named(line, handle, woman)`, which puts in the player's name and turns abi into abla; `Voice.file()` finds the recording with the name, or the one without. Write the name as `{ad}` so that the line still works when it is left out.
- New or changed spoken lines are silent until `node tools/make-voices.mjs` has recorded them (on Windows `tools\voices.ps1`, which also shortens the path). A new character needs a voice in `tools/voices.json`: an invented one, never a copy of a real person's.
- Bots need a fresh debug save: open `/?debug&fresh`.
- `playthrough()` keeps the page busy for half a minute or more (longer while the Mac is loaded), so calls into the page time out meanwhile. It is not stuck: read `window.BOT_LOG`, or its console lines.
- Measure speed on mains power: below about 20% battery the same scene takes twice as long.
