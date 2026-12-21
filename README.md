# Portfolio: Vinay Kumar Pulipyata

An interactive portfolio that feels like sitting at a desk in a room and using a laptop.
There is no loading screen: the page opens at once on a pale blue sky with drifting clouds, and the screen says hello (nothing of the 3D room is touched until the cover has settled: then, in a quiet moment, it is downloaded and built behind the page, with the laptop opening where nobody sees it), the view zooms into the name, which carries on by itself (there is no Enter button), then the portfolio, a page that scrolls, fills the window. **Desk mode** (top left) sends the camera back to the desk, the display still on.

The site lives in [`web/`](web/).

## Experience flow

1. **Loading.** The desk as the camera first sees it, made of small dots on a black screen: the outlines of the question block, the ten sticky notes, the sprayer, the clock, the phone, the Seiko, the closed laptop, the ship, the Tumbler, the plants and the mug (the dots are brighter along the outlines, and a little where the picture is bright). The dots come from `web/public/desk-still.jpg`, a still taken of the real scene (see "The loading picture" below), scaled to the window's height like the camera's own view. They gather while the page prepares the 3D room underneath (loading the 3D engine, building the studio lighting, textures, the laptop, its keyboard, the desk props, compiling shaders, loading icons; each is a real step, with a 12 s limit per run). The room is not built until the dots have gathered, because building it stops the page for a while: the picture sits still then, with a slow breathing that is a CSS animation (so it keeps going), and has no percentage. When everything is ready the dots blow apart, left to right, onto the room.
2. **At the desk.** There is no walk-in: the camera is already at the desk, looking down at it, with the window to the right. The mouse moves the view a little, slowly (the view trails the mouse by about a second); move it to the far right edge to turn toward the window and look at all of it, and back to the left to turn back to the desk.
3. **The laptop opens by itself.** As the particles go, the lid swings open, the screen wakes, and the camera leans in until the laptop's screen fills the view.
4. **Hello.** The laptop's screen goes white and "hello" is written on it in near-black ink (one weight, round ends, no corners), as two pen strokes with the paths and shape of the "Apple Hello effect" component by ncdai on 21st.dev (the saved copy was checked, and its paths are in `web/src/title/helloShape.ts`), a little quicker than that component runs (speed 0.8 instead of 1.1: the first stroke 0.64 s, the second 2.24 s, starting 0.56 s in; about 2.8 s in all). After a moment the view zooms into the o: its ring grows until the whole screen is inside it, white like the name screen that is waiting beneath, and the hello gives way (about 1.3 s). Enter, a click or a tap skips ahead. With reduced motion the word shows for a moment and fades.
5. **Title screen, on the laptop's screen.** The same white as the hello: "Vinay Kumar Pulipyata" in ink across the screen, "Portfolio" under it, and nothing to press: after the hello's zoom it holds for about 2.6 s (1.5 s when reached another way; 0.8 s with reduced motion) and carries on by itself. The letters are magnetic (`web/src/title/magnet.ts`): each is its own object, and the pointer, or a finger, pushes the ones near it straight away, the closer the harder, while a soft shadow grows under them; when the pointer moves on each springs back to its exact place with a small overshoot. Only the position changes, and the loop stops when every letter is home. With reduced motion they stay still. Then "Pulipyata" slides off to the right and is gone while, in the same 0.9 s, the portrait slides in from the right edge (the title's white backdrop lets go at once, the cover beneath being the same white, and the cover's own words and bar wait until the title fades), "Vinay" and "Kumar" fly to the cover's own places (one over the other: "I'm Vinay Kumar"), the rest fades, and then the title fades onto a cover that has the same words in the same places (2.1 s).
6. **The website, full screen** (`web/src/site/`). **For now it is only its cover**: an enormous "I'm Vinay Kumar" (the name is 34% of the screen's height) at the left, and the standing portrait at the right, from the head to the waist (the white outfit in the white theme, the black in the black theme), with the bar on top: Résumé, Desk mode and the theme toggle. Everything else is still in the code, written and working, and `HERO_ONLY = true` at the top of `web/src/site/Site.tsx` is all that keeps it out: set it to `false` and the page grows back into its full length (about, my world, the portraits, in motion, the journey, what I do, selected work, a statement and contact, with the section links in the bar). What the full page holds is below.

   The full page is one long page that scrolls, built around the ten portraits in `design references/` (web versions in `web/public/portraits/`; see `site/portraits.ts` for the inventory and captions).
   - **Sections (all written from `config/about.ts` and `profile.ts`):** the cover; **About** (one sentence of mine, large, the white or black standing portrait, the childhood photograph); **My world** (a dark section: computers, Road Rash, mountains, cameras; travelling and photography with the photographs; a strip of single poses); **The portraits** (three figures at different heights, then an uneven grid, each opening in a lightbox with arrows and Escape); **In motion** (a tall section whose stage sticks to the screen while you scroll: the figure walks in from the left, stops, and sits down in the chair as it comes up; scroll back and he gets up and walks out); **The journey** (every job as a row, the years large); **What I do** (the skills as large type beside a pointing pose); **Selected work** (the Financial Dashboard as a case study); a **statement** over a portrait; and **Contact** (the address large, the form, GitHub and LinkedIn, back to top).
   - **In motion:** in the white theme the walk is a real eight-frame stride in profile (`web/public/portraits/walk-white-strip.webp`, cut from `design references/1797695833200.png`, each frame lined up on the head), the frame following the ground covered so the feet do not slide, slowing to a stop with the feet together. In the black theme there is no such cycle yet, so it swaps two frames of a stride with a little bounce (`web/src/site/sections/Motion.tsx`; `kit.motion` in `portraits.ts`). With reduced motion he is simply seated.
   - **The symbiote takeover:** switching white to black plays a Venom-style takeover of the standing portrait instead of a fade (`web/src/site/venom/`). The canvas fades in over the real image once it is drawing the very same first frame, and only then is the image hidden; at the end the real image (by then the black one) is put back under it and the canvas fades off, so the portrait is never missing or jumping. What it does: `sim.ts` grows it on a small grid: branching, curling, pulsing tendrils that swell after they are laid, shed droplets and reach for each other, then a creeping front with an uneven "appetite" floods the rest, so some parts go first. `venomGL.ts` is a small WebGL shader (no new dependency): it warps and lights that field as a wet, rounded surface (specular, rim, environment reflection, contact shadow, a bruise ahead of the front), and where the black has settled it shows the real `black-standing.webp`. It starts at the outer borders of the body (the shoulders first, then down the arms) and works in toward the middle, never at the neck, and the whole thing takes about 5 seconds (`TIME_SCALE` in `sim.ts`). The page theme flips partway; at the end the real image is put under the canvas and the canvas melts off it, so the final state is the supplied file untouched. The head (hair and face) is found from the silhouette and left out of it entirely; only the body is consumed. The symbiote's colour is chosen from the original's dominant colour (a light figure is taken by black, a dark one by white), so black to white plays the same takeover with a white, pearl-and-silver symbiote. Many fine capillary strands branch off the main ones and pulse along their length, translucent membranes stretch between nearby strands, and the solid skin has veins and a fine pitting. Anything without WebGL, or with reduced motion, gets the plain switch. The toggle is ignored while it plays.
   - **Two themes:** a toggle in the top right corner of the bar: a plain disc that does not move, full black while the page is white and full white while it is black (it shows the theme it switches to). The white theme (the default, so the cover meets the white title) shows only the portraits in the white outfit, the black theme only the ones in black, and the colours go with them. Which pictures belong to which theme is `kits` in `site/portraits.ts`; single poses are cut from the sheets (`web/public/portraits/crop-*.webp`, `walk-*.webp`).
   - **Motion and type:** plain CSS, an IntersectionObserver and one frame callback (no new dependencies): blocks rise as they arrive, pictures open out of a clip, a few drift gently; with reduced motion everything is simply shown. The type is the system font (San Francisco on Apple devices) with an italic serif for details; the colours are white, warm paper, ink, the concrete grey of the portraits' wall and one bronze. A thin bar follows you with the section in view and a progress line; on a phone the section links become a Menu button.
7. **Desk mode.** The first item after the badge in the menu bar. The camera eases back to the desk and the display stays on, so the room can be explored (see "At the desk" above). Click the laptop (or the pill at the bottom) to lean in again; your open windows are kept, no title screen. Shutting down closes the lid; the closed laptop waits for a click.

The earlier macOS-style desktop (menu bar, dock, windows, Resume, Terminal, Contact and the holographic wallpaper) is still in `web/src/desktop/`, but nothing opens it any more: the title now goes to the scrolling portfolio above by itself.

Windows narrower than 900 px (phones) skip the embedded display (and so there is no Desk mode): the portfolio is full screen, as a plain overlay.

## The room

Everything is built in code (no downloaded models) and lit by the real time of day:

- **Window:** a sky shader that follows the visitor's local time: sun position and colours from real astronomy, the real moon phase, stars, drifting clouds, hills. The sun or moon also lights the room through the window and casts shadows.
- **Desk:** a floating walnut desk fixed to the left wall, with a closed-then-opening laptop (full keyboard legends), and what is on it.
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

### The loading picture

`web/public/desk-still.jpg` (1760 x 800, grey) is a still of the scene at the camera's first view, so the loading dots match the room. If you move things on the desk or change the camera's first view, retake it: render `Scene` with `opening={false}` in a 1760 x 800 window (`?post=off` skips the post-processing), screenshot it, and save it as a grey JPEG at quality 70. It is read once, as a source for the dots; if it fails to load, the loading screen is simply black.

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
| The portfolio page (sections, look) | `web/src/portfolio/Portfolio.tsx`, `portfolio.css` |
| Loading steps | `web/src/boot/loading.ts` (the list); the scene and the app report each step when it is really done |
| Dock icon images | `web/public/icons/` (see `README.txt` there) |
| Profile picture / favicon / phone wallpaper | `web/public/profile.gif`, `web/public/favicon.gif` / `.png`, `web/public/phone-wallpaper.jpg` |
| Browser tab title | `web/index.html` |
| Laptop-opening timing (lid, lean-in) | `web/src/scene/motion.ts`; the poses in `web/src/scene/Scene.tsx` |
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
    boot/       loading screen (the dots), the list of real loading steps (loading.ts) and the icon preloader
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
      desk/       the desk and what is on it: Desk, Phone (+ phoneScan.ts, the fingerprint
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

Done: loading, the room and desk, title, laptop-open scene, the desktop on the laptop's screen, dock, windows, About, Contact, Terminal, the interactive desk objects and their sounds, the Black Pearl wave toy, the Dark Knight Tumbler, and the phone's fingerprint scan.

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
- Reference images used while designing (the About layout, the earbuds, the question block, and the 14 Tumbler photos in `design references/` at the repository root) are kept locally and are not part of the repository or the build.
