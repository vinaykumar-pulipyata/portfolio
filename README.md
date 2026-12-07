# Portfolio: Vinay Kumar Pulipyata

An interactive portfolio that feels like walking into a room and using a laptop.
A visitor sees a boot sequence, then walks into a room toward a big window that shows the real sky, turns left to a wall-mounted desk and sits down. A closed laptop waits on the desk; click it and the camera leans in, a title screen appears on the laptop's screen, then a macOS-style desktop with the sections as apps. Move the mouse away from the screen and the camera sits back at the desk, the display still on.

The site lives in [`web/`](web/).

## Experience flow

1. **Boot.** The first thing on screen: terminal-style lines, each one a real step the page is doing (loading the 3D engine, building the studio lighting, textures, the laptop, its keyboard, the desk props, compiling shaders, loading icons). A line ticks only when its step has finished. Minimum 2 s, a 12 s time limit per run, Skip button.
2. **The walk-in (about 5 s).** The camera starts at the room's entrance at eye level, looking toward the window (and part of the desk along the left wall), walks toward it, pauses, turns 90 degrees left and sits down in front of the desk.
3. **At the desk.** The laptop is closed ("Click the laptop to start"; hovering cracks the lid a little). The mouse moves the view a little. Move it to the far right edge to turn in the chair and look at the whole window; take it back over to the left of the screen to turn back to the desk.
4. **The laptop opens.** Click it: the lid swings open, the screen wakes, and the camera leans in, stopping short so the laptop's frame stays in view.
5. **Title screen and desktop, on the laptop's screen.** "Name / Portfolio" and "Press Enter to begin", then the desktop: menu bar (VKP badge, wifi, battery, clock) and an always-visible dock. The **About** window opens by itself, slowly. The page is laid out at 1440 px wide and warped onto the 3D screen every frame, so it behaves exactly as before, just smaller (about 78% of the window height).
6. **Back to the desk.** Move the mouse about 3 cm outside the screen for half a second: the camera eases back to the chair and the display stays on. Click the laptop to lean in again (your open windows are kept, no title screen).

Dock apps: About, Resume, Terminal, Contact. (Projects live inside About.) A Settings icon at the end opens a menu with **Shut Down**: windows close, one small dialog thanks the visitor and counts down 5 seconds, the screen goes black for 2 seconds, then start-up replays from the loading screen and returns straight to the title at the open laptop.

Windows narrower than 900 px (phones) skip the embedded display: the portfolio is full screen, as a plain overlay.

## The room

Everything is built in code (no downloaded models) and lit by the real time of day:

- **Window:** a sky shader that follows the visitor's local time: sun position and colours from real astronomy, the real moon phase, stars, drifting clouds, hills. The sun or moon also lights the room through the window and casts shadows.
- **Desk:** a floating walnut desk fixed to the left wall, with a closed-then-opening laptop (full keyboard legends), a gaming chair (black leather, red accents), and what is on it.
- **Click things:** the laptop (opens the portfolio); the **clock** (a flap-board clock showing the real time; click to pick it up, it ticks); the **earbuds case** (opens, and music plays); the **coffee mug** (a sip); the **plant sprayer** on the wall (flies off its hook, waters the snake plant twice and the succulent twice, then hangs back; the leaves glisten); the **sticky notes** (peel off with a sound; a new set goes up when all are gone); the **curtains** (click, or press C); the **question-block wall light** (bumps, chimes, switches; comes on by itself at dusk).
- **Sounds, all made in code:** a light switch, a ticking clock, the earbuds' music, crickets and fireflies at night and sparrows in the morning (only when you have turned to the window with the curtains open), a sip, the sprayer, paper peeling, the earbuds case snap, the question block's bump and coin. Browsers only play sound after a first click.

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

The question block also has a page of its own: `http://localhost:5173/question-block.html` (a spinning block with OrbitControls; built into `dist/question-block.html`).

## Where to change things

| What | File |
|------|------|
| Name, role, email, GitHub/LinkedIn, form endpoint | `web/src/config/profile.ts` |
| About page text, resume link, skills, story | `web/src/config/about.ts` |
| Dock apps (names, order, window sizes, icons) | `web/src/desktop/apps.ts` |
| Boot-screen steps | `web/src/boot/loading.ts` (the list); the scene and the app report each step when it is really done |
| Dock icon images | `web/public/icons/` (see `README.txt` there) |
| Profile picture / favicon / phone wallpaper | `web/public/profile.gif`, `web/public/favicon.gif` / `.png`, `web/public/phone-wallpaper.jpg` |
| Browser tab title | `web/index.html` |
| Camera journey timing (walk, pause, turn) | `web/src/scene/motion.ts`; the poses in `web/src/scene/Scene.tsx` |
| Room size, wall and window positions | `web/src/scene/room/wallConst.ts` |
| How big the laptop's screen is in the window | `SCREEN_FILL` in `web/src/scene/screenFit.ts` |
| Sounds | `web/src/scene/shared/sound.ts` |

### Contact form

With no `formEndpoint` set, **Send Message** opens the visitor's mail app (`mailto:`).
To send without a mail app, create a form-service endpoint (e.g. Formspree) and put its URL in `formEndpoint`.

## Project structure

```
web/
  index.html            the portfolio
  question-block.html   the question block on its own
  src/
    boot/       boot screen, the list of real boot steps (loading.ts) and the icon preloader
    title/      title screen
    LaptopFrame.tsx, useScreen.ts   puts the title and desktop on the laptop's screen
    questionBlock/   the classic pixel-art question block (functions + the standalone page)
    scene/      the 3D room
      Scene.tsx     canvas, the camera journey, mouse look
      motion.ts     timings and easing
      screenFit.ts, screenQuad.ts   where the laptop's screen is in the window
      laptop/     the product: Laptop, dims (spec in mm), keyboard layout and legends
      desk/       the desk and what is on it: Desk, GamingChair, Phone, EarbudsCase, CoffeeCup,
                  SprayBottle, Plant, SnakePlant, clock/ (the flap clock)
      room/       walls, floor, window and sky shader (astro.ts, sky.ts, skyShader.ts), curtains,
                  sticky notes, the question-block light
      lighting/   the sun and moon, fills, and the reflection environment
      ui/         the click-to-start hint (HTML over the canvas)
      shared/     small helpers (units, slab, lathe, canvas, sounds)
    desktop/    menu bar, dock, windows, apps (About, Contact, Terminal, ...)
    config/     profile, about content
```

## Status

Done: boot, the walk-in, the room and desk, title, laptop-open scene, the desktop on the laptop's screen, dock, windows, About, Contact, Terminal, the interactive desk objects and their sounds.

Not done yet:
- Spotlight search (name + role card, app search)
- Resume content (placeholder)
- Plain, fast "simple version" fallback for crawlers and slow devices
- Deployment and domain
- The 3D scene has not been checked on phones or on real graphics hardware beyond the author's machine; it was built and tested without a GPU in the environment, so expect to tweak lighting and sizes

See [`SPEC.md`](SPEC.md) for the full plan.

## Notes

- **Browser support:** the battery indicator only appears in Chromium browsers. Browsers never expose the wifi network name, so the wifi icon shows online/offline only.
- **Place for the sky:** the sun and moon use the visitor's time zone to guess a longitude and a rough latitude; no location is requested.
- **Branding:** icons are original or emoji stand-ins. No Apple logos, wallpapers or system icons are used.
- **Confidentiality:** keep content public-safe. No internal employer project details.
- Reference images used while designing (the About layout, the chair, the earbuds, the question block) are kept locally in `design-references/` and are not part of the repository or the build.
