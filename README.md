# Portfolio: Vinay Kumar Pulipyata

An interactive portfolio that feels like switching on and using a laptop.
A visitor sees a boot sequence, a first-person walk through a room toward a window, then a turn left to a wall-mounted desk, a closed laptop on it, the laptop opening, a title screen, then a macOS-style desktop with the sections as apps.

The site lives in [`web/`](web/). Source images and design references are in [`design-references/`](design-references/).

## Experience flow

1. **Boot.** The first thing on screen: terminal-style lines, each one a real step the page is doing (loading the 3D engine, building the studio lighting, textures, the laptop, its keyboard, the desk props, compiling shaders, loading icons). A line ticks only when its step has finished. Minimum 2 s, a 12 s time limit per run, Skip button.
2. **The closed laptop.** The 3D scene, already prepared, appears: a laptop on a decorated desk waits for a click ("Click the laptop to start"; hovering it cracks the lid open a little). On the desk: a mug of coffee, a succulent, a notebook and pen, a stack of books, and a digital clock that shows the real time with seconds, AM/PM and the date. Click the clock to pick it up and look at it; click it again to put it back.
3. **The laptop opens.** The lid swings open, the screen wakes, and the camera pushes in until the screen fills the page.
4. **Title screen.** "Name / Portfolio" and "Press Enter to begin" ("Tap to begin" on touch).
5. **Desktop.** Menu bar (VKP badge, wifi, battery, clock) and an always-visible dock. The **About** window opens by itself, slowly.

Dock apps: About, Resume, Terminal, Contact. (Projects live inside About.) A Settings icon at the end opens a menu with **Shut Down** when clicked: windows close, one small dialog thanks the visitor and counts down 5 seconds, the screen goes black for 2 seconds, then start-up replays from the loading screen (the laptop does not reopen).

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
| About page text, resume link, skills, story | `web/src/config/about.ts` |
| Dock apps (names, order, window sizes, icons) | `web/src/desktop/apps.ts` |
| Boot-screen steps | `web/src/boot/loading.ts` (the list); the scene and the app report each step when it is really done |
| Dock icon images | `web/public/icons/` (see `README.txt` there) |
| Profile picture / favicon | `web/public/profile.gif`, `web/public/favicon.gif` / `.png` |
| Browser tab title | `web/index.html` |
| 3D laptop and desk | `web/src/scene/` (layout below): the laptop's spec in `laptop/dims.ts`, its parts in `laptop/Laptop.tsx`, the desk props in `desk/`, the clock in `desk/clock/`, the lid and camera timing in `motion.ts` |

### Contact form

With no `formEndpoint` set, **Send Message** opens the visitor's mail app (`mailto:`).
To send without a mail app, create a form-service endpoint (e.g. Formspree) and put its URL in `formEndpoint`.

## Project structure

```
web/src/
  boot/       boot screen, the list of real boot steps (loading.ts) and the icon preloader
  title/      title screen
  scene/      the opening 3D scene
    Scene.tsx   entry point: canvas, camera, the opening sequence
    motion.ts   timings, the lid spring, easing
    laptop/     the product: Laptop, dims (spec in mm), keyboard layout, materials
    desk/       the desk and what is on it: Desk, DeskProps, Mug, Plant, Book, Notebook
      clock/    the digital clock and the code that draws its face
    lighting/   studio lights and the reflection environment
    ui/         the click-to-start hint (HTML over the canvas)
    shared/     small helpers used by more than one folder (units, slab, lathe, canvas)
  desktop/    menu bar, dock, windows, apps (About, Contact, ...)
  config/     profile, about content
```

## Status

Done: boot, title, laptop-open scene (a procedural 14-inch notebook with studio lighting), desktop shell, dock, windows, About, Contact.

Not done yet:
- A scanned or sculpted laptop model, if you want one (the current laptop is built in code)
- Spotlight search (name + role card, app search)
- Resume content (placeholder)
- Terminal commands and easter eggs (e.g. `sudo hire vinay`)
- Sound
- Plain, fast "simple version" fallback for crawlers and slow devices
- Deployment and domain

See [`SPEC.md`](SPEC.md) for the full plan.

## Notes

- **Browser support:** the battery indicator only appears in Chromium browsers. Browsers never expose the wifi network name, so the wifi icon shows online/offline only.
- **Branding:** icons are original or emoji stand-ins. No Apple logos, wallpapers or system icons are used.
- **Confidentiality:** keep content public-safe. No internal employer project details.
- `design-references/` holds source images (`About.png` layout reference, original `favicon.gif`), not site code.
