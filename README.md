# Mahalle

A playable prototype of an open-world hacking game set around Brandium, Ataşehir.
An AI called ZİFİR (from *zifiri karanlık*, pitch dark) has taken over the area and its robots patrol the streets. You are Melih (or whoever you choose to be),
the hacker who lives there. ZİFİR can fake any data except something a person really did, so
your **real habits become sparks, and sparks power your hacks**. "Mahalle" (neighbourhood)
is a working title. The whole game is in Turkish. Ground, walls, roofs, leaves, grass and the daytime sky use free CC0 photos from
Poly Haven and ambientCG (`assets/SOURCES.md`). Turkish speech was made offline with
the VoxCPM2 voice model. Every model and the other sounds are made in code. Real shop names and signs are
redrawn for a personal project; they belong to their owners, who have nothing to do with this game.

## Play

Double-click `start.command`, or run `npm start` and open <http://localhost:5178>.
There is nothing to install. The server listens only on this Mac; Ctrl+C stops it.

**On another computer:** clone the repository, install [Node](https://nodejs.org) if it is missing, and start as above. Claude reads
[CLAUDE.md](CLAUDE.md) by itself and can carry on from there. Progress in the game stays in the browser it was played in, so it
does not come along. Recording new voices also needs the speech model: `tools/voices.ps1 -Setup` (Windows) or `tools/setup-voices.sh` (Mac) downloads it (about 10 GB).

**On a phone or tablet:** run `npm run phone` (or double-click `telefon.command`) on the Mac, join the same Wi-Fi with the
phone and open the address it prints. Until you stop it, anyone on that network can open the game; only the game's own files are
handed out. The first load is about 70 MB. The phone keeps its own save, separate from the Mac's.

These are enough to play everything:

| Key | Action |
| --- | --- |
| W A S D, mouse | Move or drive, look |
| **E, or a click** | Whatever the prompt says: talk, order, queue, get in or out, hack the robot you look at |
| X | Sip or bite what you hold; with both hands full it alternates |
| Shift / Space | Run / jump (handbrake in the car) |
| T / V / G | In the car: next radio station, next camera, next page on the CarPlay screen |
| O | Today's operation and the trials |
| J / M / Esc | Life log / map / menu with all keys |

Extras: C sneak, Q scan through walls, 1 / 2 / 3 lure, freeze, blackout (2 and 3 are upgrades), K deck, shop
and flower boxes, B where is my car, and direct keys for what E already does: R hack a robot or a passing car, F get in or out, V bite (on foot).
The stealth tools appear on screen only when a robot is near.

**From anywhere:** https://mericmert.github.io/mhl-oyun/ is that one file (see below), put online with GitHub Pages from the public
repository `mericmert/mhl-oyun`. Anyone who has the address can play. It does not follow changes made here until it is published again.

**One file, no server:** `node tools/make-single.mjs` packs the game into `../mahalle-tek-dosya.html` (about 16 MB), which runs
without a network (except for the car radio). Its pictures, skies and voices are more compressed than here, and it keeps a save of its own. It holds the real shop
signs and friends too, so the note above about sharing applies to it.

**Touch:** the left thumb walks or drives (a stick appears where you touch), the right one looks around, two fingers zoom. Tap the
prompt for what E does, the small map for the map, what you hold to sip or bite it. Buttons do the rest: run, jump or handbrake,
hack, horn, log, deck, operation, menu; while driving, radio, camera and (from the driver's seat) CarPlay take the place of log, deck and operation. Touch controls appear with the first touch and go away when you click a mouse.

**Driving:** the white Polo is parked on the service lane in front of Brandium, near Kaffee Schütz.
Walk up and press E. W and S accelerate and brake or reverse, A and D steer, Space is the
handbrake, Shift goes faster, H is the horn. V changes the camera: behind, further back, the driver's seat, the bonnet, road level.
In the last three the mouse turns your head, and after a moment without it you look ahead again.

**From the driver's seat:** the three mirrors show what is really behind you. The dials show speed, engine speed, gear and petrol;
the engine speed is made up from your speed. The screen in the middle runs CarPlay and opens on the map with the way to your goal
along real streets: it says where to turn and how far it is, and keeps to one-way streets wherever the map allows it. G turns the
page: map, home, now playing, apps (a picture only). It stays on the page you chose. The icons are drawn for this game, they are not Apple's.

**Radio:** T goes through five real stations, Metro FM, Kral FM, Power Türk, Süper FM and Best FM, and then off. You hear the
stations' own live streams, so it needs the internet, uses data while it plays and starts a few seconds late. It is off until you
choose a station, goes quiet while somebody talks, and stops when you get out. The five are popular in the charts of two listening
sites (canliradyo.live and canlitv.com, read 2 Jan 2027), which is not an official survey; Metro FM is there because you asked for it.

**The second car:** the raffle car on floor −1 of the mall is a Mercedes-Benz A 200. Hack its lock and it is yours: it waits at the
VALE booth on the service lane. It is a little faster than the Polo and has its own tank. B shows where the nearer car is, B again the other one.
E at the VALE booth brings a car you left somewhere: the Polo, or whichever you choose once the Mercedes is yours.

**Drifting:** above about 35 km/h, turn and tap Space for half a second. Keep W and the steering key
down to hold the slide; let go of the steering to grip again. A clean drift shows its length and angle
and lifts your mood a little.

**Car park:** the entrance is beside Kaffee Schütz. Drive or walk down the ramp; robots cannot see you
below.

E gets you out once it has stopped. The car is
free from the start, and the game remembers where you parked. Hitting a robot knocks it out
for a moment but raises your trace.

**Petrol:** the Polo starts with 14 of 40 litres and uses far more than a real one, so that the tank
matters. Stop beside a pump at Shell, press E and tell the attendant how much. An empty tank only
slows the car to about 15 km/h; it never leaves you stuck. Filling up is free in the story.

**Talking:** press E near the barista, the simitçi, Nermin Teyze, the Shell attendants, the security guards, guests at
Schütz or people in the street. Pick 1 to 6, or press Enter and type in Turkish, for example
"buzlu americano alabilir miyim" or "20 litre benzin". Answers are spoken in Turkish with
subtitles. There are 17 items to order, plus çay you pour yourself. People answer from a fixed set of
lines by matching keywords, and nothing you type leaves this Mac. For a coffee Melda asks for the code from the Schütz app: you take out
your phone, open the code and tell it, or say you have no app. Nine coffees fill the card and the tenth is on the house. There is no microphone input.

**The way into Schütz:** the street door opens onto the glazed terrace, the smoking area with ashtrays on its tables. Stay there for a moment: when the four heaters under the roof are off, guests complain about the cold, and Ebru tries the remote control, then a stick.
Walk straight on through the glass door marked ÇEKİNİZ (it opens by itself when someone comes near) to the till.

**Aleyna, Meriç, Mehmet and Koda:** Aleyna always sits with Koda at the round table between the inner door and the neon wall
in Schütz; the chair opposite her is kept free for you. Meriç and Mehmet sit opposite each other at the table beside it. Press E next to any of them to talk. Stand right
beside Koda, on Aleyna's lap, and E pets the dog; you can also ask Aleyna.

**Ceyda** runs Schütz and stands beside the pastry cabinet, at the right end of the counter. Ask about Schütz, the beans or how each
coffee is made: about 50 topics, most of them reached through her answers. Every now and then she
makes a round of the tables, terrace and work area included: she asks the guests how they are, hears their answer and says goodbye to
those who leave. If you sit or stand in Schütz for a while she comes to you as well; press E to answer, or carry on and she leaves you be.

**The staff:** Melda is at the till, Evrim at the coffee machine; stand at the counter left of the till, or in front of Evrim, for a chat without queueing. Ahmet, Ebru and Tuğba carry off empty cups, wipe tables and empty the ashtrays into the bin by the
inner door. Guests leave their cups behind when they go. If you sit in Schütz with an empty cup in front of you, or with your drink
nearly gone, one of them comes and asks whether they may take it. Press E to answer. If you say no, they do not ask again
for that cup. You can talk to them at other times too.

**Everyone else** has a name, a voice and their own answers: 19 passers-by, 12 mall visitors, 23 café guests, 7 dog owners, 4 guards and
2 petrol attendants. No two people share a line, except short facts such as the way to the petrol station. Ask the same
thing twice in one talk and most of them notice.

**Inside Brandium AVM:** the street door is at the right end of the black canopy on the blue glass corner, under the green
AVM GİRİŞİ sign; the lift in the car park leads there too. Four floors: −1 (anpa gross, home and toys), ground (clothes, shoes,
MediaMarkt), 1 (MAC|ONE, Koçtaş) and 2 (food). Ride the escalators by stepping on, or press E at the lift. Order at 28 counters and
pay nothing, sit on any free chair or bench, play the three arcade levels, open the life log at the gym and the bookshop, and hack
ZİFİR's four screens: 15 data each, 60 more for all four. M shows the numbered floor plans. No robots come in.

**Taxis:** every taxi has a driver. Now and then somebody at the kerb stops one, gets in, rides off and gets out further on.
You cannot ride in one yet.

**The queue at Schütz:** up to 22 guests come in, queue, order aloud, wait for their cup, then sit down
with it or take it away. If people are waiting, press E to join behind them. An orange ring shows your
place; move up as the queue moves and press E when it is your turn. Walk away and you lose your place.

**Eating and drinking:** what you order or buy ends up in your hand: drinks in the right, food in the
left, so çay and simit go together. Each press of X is one sip or bite. Energy and mood
arrive with every sip or bite instead of all at once. A fresh hot drink gets blown on first. It works
while standing, walking or sitting on a bench, but not in the car or on the scooter. What is left is
saved with the game. A new drink replaces a half-finished one.

**Sitting and working:** every free chair in Schütz can be sat on. Walk up to it and press E; W A S D gets you up
again. Seated, E takes the laptop out of your backpack and then opens the work menu:

- *Kod yaz*: five questions, fill the gap in a piece of code. Costs 6 energy and earns code points. After three rounds
  in a game day you are tired and earn a quarter.
- *Gerçekten çalış*: a real 10 or 25 minute timer. It earns a spark, XP and far more code points.

Code points raise your **code level** (0 to 10). Every level adds half a second to each hack. Chairs in WorkInn, the
work area at the back, give 25% more points.

**Hacking:** you take your phone out of your pocket, and it goes back when you are done. Lay your wave on the red one and hold it there. Move the mouse (left and right for pitch,
up and down for height) or use W A S D.
The street keeps moving while you do it.

Four screens, by target: the wave (wardens, relays, the core), a ring (data depots, cars, scooter dock: press Space when
the light is in the gap), arrows to repeat (cameras) and a small maze (watcher drones). In an operation they mix.

**Operation (O):** every real day ZİFİR has a new plan: one of six places and one of five rules (five minutes, faster
patrols, sharper eyes, two more robots, cubes missing from the map). Enter the red circle, take data from up to eight cubes
and walk out. Each cube is worth more than the last and wakes more robots. Caught means the bag is gone and nothing else.
Try as often as you like; only the best bag of the day is paid. Habits ticked today help: faster running, easier
cubes, slower alarm, full energy, or half the bag kept when caught.

**Trials:** drift points near the petrol station, a lap of about 1.4 km in the Polo, and a simit delivery on foot. Each medal pays data once;
after that only your record counts.

**Other targets:** four ZİFİR cameras and four data depots, a depot paying once per real day. Look at a passing car and press R to
stop it for 14 seconds; its alarm draws robots away from you.

**At home (R1, E at the door):** pour water, take a cold drink from the fridge, make tea or toast, shower, wash your face, watch
three TV channels, play a record, dim the lights, water the flowers, sleep, and sit on the sofa, at the table, on a
lounger or in the hot tub. Shower, flowers and the like help your mood or energy once per game day.

**Dogs:** seven people walk or sit with a dog around and inside Kaffee Schütz and in the residence garden. Stand next to the
dog and press E to pet it; stand closer to the owner to talk.

**What data buys (K, or the computer at home):** Polo colours and rim colours, and nine things for your flat on top of R1 (enter at
the R1 door). White stays yours. Sparks plant flowers in 24 boxes around the relays, and a freed zone gets its lamps and bunting.

**Traffic:** cars, and the police car, ambulance, fire engine and tow truck among them, stop at traffic lights. Vehicles with the siren on may
pass red. If you pass red, a camera adds 5 to your trace.

There are no streaks that reset, no random boxes, no waiting timers and no reminders, on purpose.

## The loop

1. **Do something real** and tick it in the life log, or finish a 10 or 25 minute focus
   timer on a bench. Either gives a spark. A ticked habit also gives a shield.
2. **Upgrade the deck** with sparks: freeze, longer range, quieter hacks, blackout, robot backup.
3. **Turn two robots** in a zone. They change sides and step in if others chase you nearby.
4. **Hack the zone's relay.** Its other robots change sides too, and more people come outside.
5. **Free all four zones**, then hack the core at the mall entrance.
6. **Come back.** Once you hold two or more zones, ZİFİR retakes one each new real day you play.

### Habit powers

Each habit has a kind, guessed from its name; you can change it in the life log (J). The level
is how many of the last 7 days you did something of that kind: 1, 3 or 5 days for level 1, 2 or 3.
Missing a day softens a power, it never resets it.

| Kind | Power | Per level |
| --- | --- | --- |
| Move (Hareket) | Hızlı ayaklar | Run 7% faster |
| Learn (Öğrenme) | Sakin eller | 2 more seconds for every hack |
| Rest (Dinlenme) | Sessiz adımlar | Robots notice you 12% more slowly |
| Care (Bakım) | Büyük pil | Lure, freeze and blackout cost 10% less energy |
| People (İnsanlar) | İyi komşular | Your robots help from 8 m further away |

A finished focus timer counts as Learn.

Robots notice you by distance, angle, light and speed, and walls block their view. They
ignore you while you sit, pet a cat or stand in the teal ring at Kaffee Schütz. If a warden catches
you, a shield stuns it; without one you wake inside Schütz with less energy. You never lose
sparks, habits or XP. Çay restores energy, breathing clears your trace, and each cat you
befriend adds a second to every hack.

Progress and habits are stored in the browser's local storage, with a backup from the start of each session that is used if the save is damaged. They are not sent anywhere,
and each browser keeps its own save. Saves from the first version carry over; the story
restarts at the first robot and a spark spent on the scooter is refunded.

## What is real and what is not

The in-game map (M) shows the same split.

| Status | What |
| --- | --- |
| **From OpenStreetMap** (read 1 Jan 2027, not checked on site) | Street lines, names and one-way directions; building outlines, including the mall; the hotel's 21 levels; bus stop, crossing and pool positions (shelters are shifted up to about 7 m so that none stands on a road); Ilgın Park's location |
| **From the mall's own site** ([brandiumavm.com.tr](https://brandiumavm.com.tr/markalarimiz/), read 1 Jan 2027) | Which shops and food counters there are and the floor each is on |
| **From the café chain's own site** ([kaffeeschutz.com](https://www.kaffeeschutz.com/en), read 2 Jan 2027) | What Ceyda says about the company: head office in Mödling, first Turkish branch in Koşuyolu on 14 February 2020, 19 branches in January 2026, Bio Fairtrade coffee, its own roasting. How coffees are made is general knowledge |
| **Modelled from photos** (Google Street View and visitor photos, mostly 2025 and 2026) | Kaffee Schütz outside and inside, with the smoking terrace you enter through (pergola roof and LED bars, slatted pillars, bench under the glass, inner door, chairs and tables, ashtrays, mural, signs) and the high counter along the glass inside; the mall's south-east front with its signs and bay order; the blue glass corner; the north-east terrace; the salmon podium. **Brandium Residence:** blocks R1 to R4 (which building is which, façade colours, bay order, end walls with slit windows, open garden floors), the R4 entrance and the A Kapısı arch with its booth (Google Maps visitor photos and Street View); the bus stop, taxi lane, striped pavement and planters. The car park entrance beside Schütz: open ramp, red banner, walls, railing, booth, barriers and brown sign (Street View, February 2026; placed about 2.5 m north-east of where it was measured, so that it clears the petrol station). Roof domes, lawns and tennis courts come from satellite images, and so does the residence garden's layout: pools, sun deck, paths, pool bar, sports hall and playground (traced by eye from Google Maps, with listing photos for their look). WorkInn, the work area behind the café, comes from visitor photos on Google Maps (July 2024 to March 2026): dark plaster, carpet tiles, blue swivel chairs, picture wall, magazine wall and neon. It is a drawn likeness, not a scan: heights are within about 1 m, widths and room depth are estimates. **Inside the mall** (visitor photos on Google Maps): the look of the hall, with its oval openings, gold edges, fluted columns, stone floor with dark strips, escalators and glass lift, anpa gross's square and the food floor |
| **Estimated** | Inside the mall: the size of the hall and its openings, the order, place and width of every shop, and where the street door leads in; The terrace's depth (6.4 m; the roof measures about 7 m in the satellite picture), its widths and the number and places of its tables; how much wider the pavement is there; The flagpole's exact spot, height and flag size between Schütz and the petrol station; where the traffic light poles stand and how long each colour lasts; the size of WorkInn and where exactly it joins the café; the exact position and angle of the two tennis courts; storeys of R1 to R4 (counted from photos, give or take two; R3's 30 comes from an estate agent's listing) and their sizes (about 1.5 m); the residence sides facing the courtyard; other building heights and floor counts; road widths; outlines of the park, courtyard and forecourt; exact table positions in Schütz; where the door sits in the glass corner; how R4's entrance meets the foot of its tower; the layout of the petrol station and coach park, including its pumps; the ramp's depth and slope, and the bays of the small car park above it |
| **Invented fiction** | ZİFİR, its eye, robots, relays, zones, patrols and the whole story. None of it describes the real Brandium or its operators |
| **Invented placeholder** | Inside the mall: shop interiors, goods, posters, menus, kiosks, the raffle and its car, shut units marked ÇOK YAKINDA, staff, visitors, ZİFİR's screens, and the lift from the car park. Shop names are lettered in plain type, not the real logos. Taxi drivers and passengers. The courts' fence, gates, benches, lamps and colours; the pictures on WorkInn's wall; the coding questions' link to hacking; the guards and where they stand, the R1 lobby and its sign, the café's guests, how busy it is and who smokes; the small pictures on the terrace's left pillar. Everything in the car park below ground. The mall's courtyard and Karaca Sokağı sides (no usable photos found), façades further out, Schütz menu items, everything people say, Shell's attendants and free petrol, staff and customers, trees, lamps, parked cars, footpaths, people, cats, your flat on the roof of R1 and everything in it, the dogs, their names and owners, the heights, furniture, plants, lamps and signs in the residence garden, the pool bar's inside, the operation's places, the trials' routes, cameras and depots, lamps, bunting and flower boxes, the liveries of the police car, ambulance, fire engine and tow truck (made up in the usual Turkish style), the example habits, and the skyline beyond the edge |

The Polo follows the facelifted 2021 model (on sale in Turkey from September 2021), built to its
published size: 4074 x 1751 x 1451 mm, 2552 mm wheelbase. Its shape was drawn by eye from
photos; petrol use and handling are approximations. The cabin follows Volkswagen's press photo of the facelift's dashboard by eye;
what that photo does not show (doors, seats, roof, pedals) is invented in the same style. The plate, 41 BM 789, is the one you gave.

The Mercedes follows the A 200 hatchback after its 2023 facelift, built to its published size: 4419 x 1796 x 1440 mm, 2729 mm
wheelbase. Its shape, grille and lamps were drawn by eye and not checked against photos. The cabin follows a press photo of the
2023 A-Class by eye: joined screens, round vents, steering wheel; its colours and what the photo does not show are invented. Colour, plate and handling are invented too.

Apart from the car park ramp the ground is flat; the real area is not. Map data © OpenStreetMap contributors,
[ODbL 1.0](https://www.openstreetmap.org/copyright). Keep that credit if you share the game.

On the title screen you choose a man or a woman, dark-haired or blond; the other three are invented, the dark-haired man is the original. The woman has a ponytail, a fringe and freckles. The original’s face, hair and black T-shirt are modelled by hand in code after a portrait
you chose. Aleyna, Koda, Meriç, Mehmet and Ceyda were modelled the same way from the pictures you gave; their shoes, Meriç's
trousers, the back of Mehmet's shirt and everything they say or do are invented. The café's app at the till is drawn after two of the owner's screenshots; its codes, numbers and card are made up, its pattern is not a readable QR code, and it is not connected to the real app. So is Ceyda owning the café, as is everything about its five workers except their names. The four heaters under the terrace roof are as the owner describes them; their look, exact places, the remote control and the stick are invented. The photos are not in the project; body, backpack and phone are invented.

## Known limitations

- The graphics aim for realism but are not photorealistic. Ground, walls and sky now use photos, but
  faces, clothes, tree shapes and distant buildings are still modelled in code and look like a game.
  Closing that gap needs scanned models, which would have to be downloaded.
- Voices are synthetic and invented: each of the 31 voices was designed from a description in words (`tools/voices.json`), none
  imitates a real person, also not where the character is one. Passers-by and guests share twelve of them. They were checked by length and pitch, not by ear. Speech goes through its own compressor and limiter, about 6 dB louder than
  before, and other sounds step back while someone talks.
- Apart from your invented flat in R1, the blocks cannot be entered. B Kapısı on Günışığı Sokağı is not built, because no photo of it was found.
- Explorable radius is 345 m from the centre of Brandium, not the full 1 km.
- The terrace roof does not open, as the real one does in good weather.
- Interiors: Kaffee Schütz, one floor of the car park, your flat and four floors of the mall. Floor −2 and the back of the larger shops are left out, and the hall is not joined to Schütz: you go in and out through the street door or the lift.
- A visitor's review from about December 2026 calls most floors nearly empty; the game follows the mall's own list, so it looks fuller than the real one may be.
- Shop signs and seasonal window art show the date of the photos, so they may be out of date.
- Cars obey traffic lights, pedestrians cross freely. Other cars do not make way for a siren.
- The Polo's rims change colour, not shape; the Mercedes cannot be repainted.
- The radio's addresses belong to the stations and may change; a station that cannot be reached says so and is tried again. iPhones do not let a page lower its volume, so there it falls silent while somebody talks.
- Sirens and the newest lines were not checked by ear.
- Taxi passengers usually ride out of the area; only some get out where you can see it.
- Robots patrol fixed loops and steer around obstacles simply, so a chase can end with one stuck on a corner.
- Three robot types, four hacking screens. Difficulty, medals and prices were tuned with scripted players, not people.
- Habits are self-reported. There is no Health, calendar or cloud sync.
- Touch controls were tested on emulated phone screens (390x844, 667x375, 844x390) and partly at tablet size (1180x820), not
  yet with success on a real one: an iPhone closed the first online version while loading, because it took over 4 GB of memory.
  The one after it peaks at about 1.5 GB in WebKit on a Mac (1.1 GB in play), untested on that iPhone. Speed there is unknown. Phones start at a lower picture quality with smaller textures to save memory.
  Of the four hacking screens only the ring was played to a win by touch; the others were checked to respond.
- Speed on an M1 Pro at about 2.1 million pixels, battery around 45% and charging: 114 fps in the street, 119 in Schütz,
  105 in the park, 114 at night, 100 while driving. Longest single pause 42 ms.
  These numbers are from before the operations, trials and flat. A later run with Chrome busy in the background gave 50 to 68;
  hiding the new models at that moment changed nothing measurable, but a run on an idle Mac is still to do.
  Latest, with the smoking terrace, at 49% battery and charging: 11 to 15 ms per frame, about 65 to 94 fps (77 in Schütz).
  With the new garden, flat and dogs, on battery (46%) and with Chrome open, a frame took 12 to 16 ms, about 62 to 85 fps; the dogs
  cost at most about 1 ms. There is no comparison on an idle Mac.
  With the mall added, charging at 95% and with Chrome using two cores: 10 to 14 ms per frame outside and in Schütz (about 70 to 100 fps),
  13 ms in the mall (about 76 fps).
  On a low battery it has been as low as 46. The game lowers edge smoothing first and then
  resolution when the rate falls below 52, and raises them again later. Menu (Esc) > Görüntü picks
  automatic, fast (draws in roughly half the time, slightly softer) or best.
- Only one tab can play at a time. Starting in a second tab stops the first, so that an old tab never overwrites newer progress.
- Tested in the Chromium-based Claude browser on an M1 Pro. WebKit only in a small test window on the Mac, posing as an iPhone.

## Project layout

`src/main.js` puts everything together. Its parts are in `src/app` (input, screens, camera, stage, cast), `src/core`
(light, sound, collision, saving), `src/world` (places), `src/actors` (people, cars, robots), `src/game` (rules, story),
`src/ui` and `src/data` (map, lines, numbers). [CLAUDE.md](CLAUDE.md) says which file to open for which change, how to run
the test bots and which traps to avoid.

**Why three.js:** it was already on this Mac, starts instantly, needs no engine download,
and reached 120 fps here. Map data and game rules are kept apart from rendering, so they
can move to Unity or Unreal if the game outgrows the browser.

**Voice model:** [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) (Apache 2.0 licence) sits in `../ses-modeli`, about
10 GB with its Python environment. It is not in the repository. Each voice is a description and one sentence in `tools/voices.json` and the
clip made from them in `tools/voices/`; delete a clip and that voice's recordings to design it anew. Recording uses the graphics card when 5.4 GB of
its memory are free (sixteen lines at once in `tools/choir.py`, about a second a line on an RTX 3070 Ti), otherwise the processor, which takes many times longer.

**Your own name:** every line that says the player's name is recorded with "Melih" and without a name. With another name people leave it
out, until the game has it recorded: `mahalle-sunucu.ps1`, the server for Windows that lies beside this folder, starts that by itself when you begin with a new
name (54 lines, a few minutes) and the game uses each line as soon as it is ready. By hand: `tools\voices.ps1 -Name Ece`. These recordings
stay on your computer in `assets/voice/names`; `server.mjs` and the public page do without them. The game only plays finished files, so
the folder can go; it is needed again only to record new lines, and `tools/voices.ps1 -Setup` or `tools/setup-voices.sh` (not tried on a Mac yet) brings it back.

To add a robot, add a line with its patrol loop to `ROBOTS` in `src/data/takeover.js`.
To test without touching your own save, open `/?debug`, which uses a separate one (`/?debug&fresh` starts it from nothing).

To add a story step, append to `STORY` in `src/game/story.js`. To add a place, add it to
`PLACES` and give it a spot in `src/game/spots.js`.

## Roadmap

1. **Make it yours.** Replace placeholders: the flat, real routes, habits.
2. **Play it for a week.** Tune operations, medals and prices by what gets boring. Then more rules, robot types and doors to hack.
3. **More from habits.** Weekly goals, and optional Apple Health import for steps and sleep.
4. **Full 1 km.** Import a larger OpenStreetMap extract, split it into 150 m tiles loaded
   around the player, add terrain height, and give each new area its own zone.
5. **More inside Brandium.** Robots and a mission in the mall, its floor −2, then a tower lobby.
6. **Look right.** Courtyard and Karaca Sokağı sides from your own photos, better character art, weather. Decide here
   whether to stay in the browser or move to an engine.
