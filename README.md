# Portfolio: Vinay Kumar Pulipyata

An interactive portfolio that feels like walking into a room and using a laptop.
A visitor sees a boot sequence, then walks into a room toward a big window that shows the real sky, turns left to a wall-mounted desk and sits down. A closed laptop waits on the desk; click it and the camera leans in, a title screen appears on the laptop's screen, then a macOS-style desktop with the sections as apps. Move the mouse away from the screen and the camera sits back at the desk, the display still on.

The site lives in [`web/`](web/).

## Experience flow

1. **Boot.** The first thing on screen: terminal-style lines, each one a real step the page is doing (loading the 3D engine, building the studio lighting, textures, the laptop, its keyboard, the desk props, compiling shaders, loading icons). A line ticks only when its step has finished. Minimum 2 s, a 12 s time limit per run, Skip button. From the boot until the laptop opens, plain links at the top left offer the resume PDF and an email address, and during the walk a "Skip the walk" button puts the camera at the desk at once.
2. **The walk-in (about 5 s).** The camera starts at the room's entrance at eye level, looking toward the window (and part of the desk along the left wall), walks toward it, pauses, turns 90 degrees left and sits down in front of the desk.
3. **At the desk.** The laptop is closed ("Click the laptop to start"; hovering cracks the lid a little). The mouse moves the view a little, slowly (the view trails the mouse by about a second). Move it to the far right edge to turn in the chair and look at the whole window; take it back over to the left of the screen to turn back to the desk.
4. **The laptop opens.** Click it: the lid swings open, the screen wakes, and the camera leans in, stopping short so the laptop's frame stays in view.
5. **Title screen and desktop, on the laptop's screen.** "Name / Portfolio" for 2 seconds (nothing to press), then the desktop loads by itself: menu bar (VKP badge, wifi, battery, clock) and an always-visible dock. The **About** window opens by itself, slowly. The page is laid out at 1440 px wide and warped onto the 3D screen every frame, so it behaves exactly as before, just smaller (the screen fills 94% of the window's width, 3% of empty space either side, and at most 96% of its height). While you are sitting back at the desk, the page is drawn *behind* the 3D picture, which has a see-through window where the screen is, so anything you hold up in front of the laptop covers the display instead of letting it show through; when you lean in to use the page it goes back on top.
6. **Back to the desk.** Move the mouse about 8 cm outside the screen for a second and a quarter: the camera eases back to the chair and the display stays on. Click the laptop to lean in again (your open windows are kept, no title screen).

The desktop's wallpaper is a **holographic, JARVIS-inspired intelligence** floating in pure black (there is no gradient or image): real 3D geometry in its own Three.js scene, with concentric rings of arcs, fine tick scales, segmented and dashed rings, each turning on its own axis at its own speed, a wireframe and Fresnel-shell core with gyroscope rings and orbiting bodies, scanning highlights, data pulses and soft sweeping beams, and a restrained bloom. It is always behind the windows and the dock (it runs at about 30 frames a second while windows cover most of it, and at full rate when the desktop is empty). The view leans a very little toward the mouse, and clicking the core, where a click can reach it, energises it (click again to settle it). Its code loads when the desktop first appears and fades in over black; with reduced motion it shows one still frame. There is no text or other decoration on it.

Dock apps: About, Resume, Terminal, Contact. The **Resume** window shows your resume PDF in the window itself, with **Download** and **Open in new tab** buttons; the About page's "Looking for my resume? Click here to view it" opens it. (Projects live inside About.) A Settings icon at the end opens a menu with **Shut Down**: windows close, one small dialog thanks the visitor and counts down 5 seconds, the display goes dark, the camera eases back to the desk and the laptop's lid closes. The site is not reloaded: the laptop simply waits, closed, for a click, and opening it again starts at the title. (Without the 3D scene, it is a black screen for 2 seconds and then start-up replays.)

Windows narrower than 900 px (phones) skip the embedded display: the portfolio is full screen, as a plain overlay.

## The room

Everything is built in code (no downloaded models) and lit by the real time of day:

- **Window:** a sky shader that follows the visitor's local time: sun position and colours from real astronomy, the real moon phase, stars, drifting clouds, hills. The sun or moon also lights the room through the window and casts shadows.
- **Desk:** a floating walnut desk fixed to the left wall, with a closed-then-opening laptop (full keyboard legends), a gaming chair (black leather, red accents), and what is on it.
- **Click things:** the laptop (opens the portfolio); the **clock** (a flap-board clock showing the real time; click to pick it up, it ticks); the **earbuds case** (opens, and music plays); the **coffee mug** (a sip); the **plant sprayer** on the wall (hangs high and left of the plants; flies off its hook, waters the snake plant twice and the succulent twice, aimed at where each plant is, then hangs back; the leaves glisten); the **Black Pearl** (a galleon on a swell of blue gel in a glass case, right of the laptop; click to bring it to the middle of the view with the sea sound); the **Dark Knight Tumbler** (a collectible Batmobile in front of the Black Pearl, twice its size; see below); the **phone** (click: it lifts off its stand and tries to scan a fingerprint); the **sticky notes** (ten notes in their grid that are a guide to everything here, in the order of the things on the desk, each saying what to click and what it does; peel them off with a sound, and a new set goes up when all are gone); the **curtains** (click, or press C; closed, the room goes dark and the outside sounds stop, unless the wall lamp is on); the **question-block wall light** (bumps, chimes, switches; comes on by itself at dusk, and lights the whole room when it is on).
- **Sounds, all made in code:** a light switch, a ticking clock, the earbuds' music, crickets and fireflies at night and sparrows in the morning (only when you have turned to the window with the curtains open; the sparrows stop at 11:00 and there is no ambience again until night), a sip, the sprayer, paper peeling, the earbuds case snap, the question block's bump and coin, the Black Pearl's sea, the Tumbler's engine, hiss and clunks, the phone's two refusal buzzes, and a mechanical mouse click (a sharp microswitch snap on press and a lighter one on release) for everything you click on the laptop's screen. Browsers only play sound after a first click.
- **One thing in your hands at a time:** the Black Pearl, the Tumbler and the phone are exclusive: picking one up puts another that is held back. The phone also steps aside for the clock. A click on empty space, or Esc, puts the held things back.
- **The start hint:** the "Click the laptop to start" pill is hidden while the Black Pearl, the Tumbler, the clock or the phone is in the middle of the view. When the phone refuses, the pill shows its answer instead (see below).

### The Dark Knight Tumbler

A collectible Tumbler (the Batmobile of the Dark Knight films), modelled after photos of a 1:24 die-cast toy (27.5 x 15.5 x 9.5 cm). It stands side-on on the desk in front of the Black Pearl, nose to the left, 2.0 units long (the Black Pearl display is 1.0 wide), about 1.13 wide and 0.69 tall, with a gap to the laptop and to the plants.

- **Click it** and it lifts to the middle of the view (about 2.75 units long, nose toward you at a three-quarter angle) and wakes up. **Drag** on it to turn it about its vertical axis and to tip it (up to about 50 degrees); there is no automatic turning. A click that barely moves, a click on empty space, or Esc puts it back and shuts it down.
- **The wake-up** takes 3.6 s (shutting down takes 1.6 s). In order: the headlights, tail lights, auxiliary lamps and dash come on (headlights have a soft glow and two spotlights); the roof lid lifts at the front, hinged at the rear, about 66 degrees (from 0.5 s to 2.1 s); the six rear fins tilt; the wheels roll slowly; the turbine spins up and lights blue, with a blue point light; then an exhaust plume of 420 soft particles streams out of the nozzle.
- **The model** (all built in code, nothing downloaded): a faceted hull lofted from seven cross-sections and open over the cockpit; raised armour plates in three finishes; six tyres (two wide front tyres with a moulded grid and three grooves; four rear tyres in dual pairs, each with 100 instanced tread blocks); gold hub nubs and A-frame struts; a turbine pod with a copper ring, ribbed titanium sleeve and a 12-vane rotor; springs; six ribbed fins; one faceted roof lid with an arrow-shaped crease; a central windshield (two panes either side of a raised spine) and side windows in clear, cool-tinted glass; a cockpit with a tall ribbed bucket seat, dash, console and pedals; and an underside with rails, cross-members and a pipe.
- **Sounds** (quiet, made in code): a switch click for the lights, a latch clunk and pneumatic hiss as the lid moves, a low engine idle that climbs with the turbine and a thin whine, and the rush of the exhaust.
- **Reference photos:** 14 photos of the toy are kept in `design references/` (not part of the repository or the build).

### The Seiko

A **Seiko 5 Sports SRPJ45K1** stands on a **watch stand** (a walnut plinth with two steel cheeks holding a cushion in the bracelet's loop), behind the earbuds case and left of the laptop. Its hands show your real time, and the seconds hand beats six times a second as the movement does. It stands square to the desk and is leaned back 20 degrees, so the dial looks up a little (and it keeps that lean when it is brought to you).

**Click it** and the watch is carried to the middle of the view, whole. Two buttons appear in the top right corner: **3D view** (the watch as it is: drag to turn it and look at it from any side) and **Exploded view** (it comes apart along its axis: the crystal, bezel, hands, dial, calendar discs, movement layers, rotor and caseback each slide out to their own height, the bracelet opens out and the crown slides away, all on one smooth curve of about 2.4 seconds; switch back and it closes up). **Click the watch again, press Esc, or click empty space** and it goes back to its stand. Picking up anything else (the ship, the Tumbler, the clock, the phone) puts it back first.

The watch is built in code from the product photos: 86 independently moving parts (the case, bezel, insert, crystal, crown and stem, caseback and seal; the dial, hour markers, minute track, day-date window, two calendar discs, three hands and the central pinion; 14 bracelet rows with end links, 16 pins and a folding clasp; and an illustrative movement with main plate, barrel, gear train, escapement, balance, bridges, automatic winding gears and rotor, jewels and screws). The geometry is approximate, and the movement's layout is illustrative, not Seiko's: the only published facts used are the calibre's (4R36: 24 jewels, 21,600 vibrations per hour, about 41 hours of power reserve). It has its own quiet sounds, all made in code: a soft lift off the stand, a mechanical sound as the parts slide apart and together (a single metallic-separation shimmer as the parts slide apart and together (it swells and fades with the parts' speed, gliding up as they separate and down as they gather), and a settle when it is back. It does not tick. `npm run selftest:watch` (in `web/`) checks the model headlessly: parts return to their exact assembled place after exploding, and nothing in the exploded stack passes through anything else.


### The phone's fingerprint sensor

The phone on its stand has a fingerprint sensor drawn near the bottom of its screen. **Click the phone** and it lifts off its stand to the middle of the view, facing you. Then it scans (about 1.8 s, silent): the print glows cyan, a beam sweeps up and down over it and a ring fills. Then it refuses: two low buzzes, the print and ring turn red, the phone shakes its head, and the start-hint pill at the bottom of the page reads **"Nice try, buddy! But this phone is loyal to me. 😎"** (it is only visible while the laptop is closed or you are sitting back at the desk). Click the phone again, click empty space, press Esc, or pick up another object to put it back; the pill returns to its usual text.

## Run it

Requires Node 20+ (developed on Node 24).

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into web/dist
npm run lint
npm run preview    # serve the production build
```

## Where to change things

| What | File |
|------|------|
| Name, role, email, GitHub/LinkedIn, form endpoint | `web/src/config/profile.ts` |
| About page text, skills, story, and which PDF is the resume (`resumeUrl`) | `web/src/config/about.ts` |
| The resume PDF itself (replace the file, keep the name or change `resumeUrl`) | `web/public/Vinay_Kumar_Pulipyata.pdf` |
| Dock apps (names, order, window sizes, icons) | `web/src/desktop/apps.ts` |
| Boot-screen steps | `web/src/boot/loading.ts` (the list); the scene and the app report each step when it is really done |
| Dock icon images | `web/public/icons/` (see `README.txt` there) |
| Profile picture / favicon / phone wallpaper | `web/public/profile.gif`, `web/public/favicon.gif` / `.png`, `web/public/phone-wallpaper.jpg` |
| Browser tab title | `web/index.html` |
| Camera journey timing (walk, pause, turn) | `web/src/scene/motion.ts`; the poses in `web/src/scene/Scene.tsx` |
| Room size, wall and window positions | `web/src/scene/room/wallConst.ts` |
| How big the laptop's screen is in the window | `SCREEN_FILL` in `web/src/scene/screenFit.ts` |
| Sounds | `web/src/scene/shared/sound.ts` (the desk and the phone); `web/src/scene/desk/batmobile/sound.ts` (the Tumbler) |
| Tumbler size, position, colours, hull sections, lid angle | `web/src/scene/desk/batmobile/config.ts` |
| Tumbler wake-up timing and what moves when | `web/src/scene/desk/batmobile/animate.ts` |
| Tumbler exhaust (particle count, spread) | `web/src/scene/desk/batmobile/mist.ts` |
| Where the plants stand (the sprayer aims at these) | `web/src/scene/desk/layout.ts` |
| The sprayer's hook and where it hovers | top of `web/src/scene/desk/SprayBottle.tsx` |
| Phone scan timing, sensor position, the phone's answer | `web/src/scene/desk/phoneScan.ts` (`ANSWER`, `ARRIVE`, `SCAN`, `SENSOR`) |
| Mouse look strength and smoothing | the pointer lines in `web/src/scene/Scene.tsx` (`sway`, `edge`) |

### Contact form

With no `formEndpoint` set, **Send Message** opens the visitor's mail app (`mailto:`).
To send without a mail app, create a form-service endpoint (e.g. Formspree) and put its URL in `formEndpoint`.

## Project structure

```
web/
  index.html            the portfolio
  src/
    boot/       boot screen, the list of real boot steps (loading.ts) and the icon preloader
    title/      title screen
    LaptopFrame.tsx, useScreen.ts   puts the title and desktop on the laptop's screen
    questionBlock/   the classic pixel-art question block (plain functions; used by the wall light)
    scene/      the 3D room
      Scene.tsx     canvas, the camera journey, mouse look
      motion.ts     timings and easing
      screenFit.ts, screenQuad.ts   where the laptop's screen is in the window
      laptop/     the product: Laptop, dims (spec in mm), keyboard layout and legends
      watch/      the Seiko: build.ts (the parts), registry.ts, exploded.ts, clock.ts, spec.ts (the part kinds and the exploded order),
                  DeskWatch.tsx (on the desk), the stand, the view buttons, the sounds
      desk/       the desk and what is on it: Desk, GamingChair, Phone (+ phoneScan.ts, the fingerprint
                  scan), EarbudsCase, CoffeeCup, SprayBottle, Plant, SnakePlant, layout.ts (where the
                  plants stand), clock/ (the flap clock), pirate/ (the Black Pearl wave toy),
                  batmobile/ (the Tumbler: config, build, loft, materials, animate, mist, sound)
      phoneSays.ts   what the start hint shows beyond its usual text (the phone's answer, and whether
                  something is held in the middle of the view)
      room/       walls, floor, window and sky shader (astro.ts, sky.ts, skyShader.ts), curtains,
                  sticky notes, the question-block light
      lighting/   the sun and moon, fills, and the reflection environment
      ui/         the click-to-start hint (HTML over the canvas; steps aside while something is held)
      shared/     small helpers (units, slab, lathe, canvas, sounds)
    desktop/    menu bar, dock, windows, apps (About, Contact, Terminal, ...), JarvisBackground and jarvis/ (the
                holographic hologram on the empty desktop: one module per ring system, core, shaders)
    config/     profile, about content
```

## Status

Done: boot, the walk-in, the room and desk, title, laptop-open scene, the desktop on the laptop's screen, dock, windows, About, Contact, Terminal, the interactive desk objects and their sounds, the Black Pearl wave toy, the Dark Knight Tumbler, and the phone's fingerprint scan.

Not done yet:
- Spotlight search (name + role card, app search)
- Plain, fast "simple version" fallback for crawlers and slow devices
- Deployment and domain
- The 3D scene has been run in headless Chromium (software rendering) and in headless WebKit on one Apple-silicon Mac's GPU, where it reaches 33 to 45 frames a second at 1440 x 900 on a Retina screen (and 46 to 62 on a plain one). It has not been checked on phones, on Firefox, or on Windows or Android graphics hardware, so expect to tweak lighting and sizes. The Tumbler in particular (proportions, light levels, the lid and seat fit), the phone scan and the see-through display were written and type-checked but not looked at in this environment

See [`SPEC.md`](SPEC.md) for the full plan.

## Notes

- **Browser support:** the battery indicator only appears in Chromium browsers. Browsers never expose the wifi network name, so the wifi icon shows online/offline only.
- **Place for the sky:** the sun and moon use the visitor's time zone to guess a longitude and a rough latitude; no location is requested.
- **Branding:** icons are original or emoji stand-ins. No Apple logos, wallpapers or system icons are used.
- **Confidentiality:** keep content public-safe. No internal employer project details.
- Reference images used while designing (the About layout, the chair, the earbuds, the question block, and the 14 Tumbler photos in `design references/` at the repository root) are kept locally and are not part of the repository or the build.
