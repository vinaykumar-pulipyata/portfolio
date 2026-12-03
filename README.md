# Portfolio: Vinay Kumar Pulipyata

An interactive portfolio that feels like switching on and using a laptop.
A visitor sees a laptop open, a boot sequence, a title screen, then a macOS-style desktop with the sections as apps.

The site lives in [`web/`](web/). Source images and design references are in [`design-references/`](design-references/).

## Experience flow

1. **Laptop opens.** A 3D scene: closed laptop on a desk, lid opens, camera pushes in until the screen fills the page.
2. **Boot screen.** Terminal-style lines, each tied to a real asset load, with a progress bar (minimum 2 s, Skip button).
3. **Title screen.** "Name / Portfolio" and "Press Enter to begin" ("Tap to begin" on touch).
4. **Desktop.** Menu bar (VKP badge, wifi, battery, clock) and an **auto-hiding dock** (move the pointer to the bottom edge). The **About** window opens by itself, slowly.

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
| Boot-screen asset list | `web/src/config/assets.ts` |
| Dock icon images | `web/public/icons/` (see `README.txt` there) |
| Profile picture / favicon | `web/public/profile.gif`, `web/public/favicon.gif` / `.png` |
| Browser tab title | `web/index.html` |
| 3D laptop | `web/src/scene/` (`Laptop.tsx` is the part to swap for a real model) |

### Contact form

With no `formEndpoint` set, **Send Message** opens the visitor's mail app (`mailto:`).
To send without a mail app, create a form-service endpoint (e.g. Formspree) and put its URL in `formEndpoint`.

## Project structure

```
web/src/
  boot/       boot screen + real asset loader
  title/      title screen
  scene/      Three.js scene (laptop, lid-open + camera animation)
  desktop/    menu bar, dock, windows, apps (About, Contact, ...)
  config/     profile, about content, boot asset list
```

## Status

Done: boot, title, laptop-open scene (placeholder box laptop), desktop shell, dock, windows, About, Contact.

Not done yet:
- Real 3D MacBook model (currently a procedural placeholder)
- Spotlight search (name + role card, app search)
- Resume content (placeholder)
- Terminal commands and easter eggs (e.g. `sudo hire vinay`)
- Sound
- Plain, fast "simple version" fallback for crawlers and slow devices
- Real boot assets (the files in `web/public/assets/` are random placeholder bytes)
- Deployment and domain

See [`SPEC.md`](SPEC.md) for the full plan.

## Notes

- **Browser support:** the battery indicator only appears in Chromium browsers. Browsers never expose the wifi network name, so the wifi icon shows online/offline only.
- **Branding:** icons are original or emoji stand-ins. No Apple logos, wallpapers or system icons are used.
- **Confidentiality:** keep content public-safe. No internal employer project details.
- `design-references/` holds source images (`About.png` layout reference, original `favicon.gif`), not site code.
