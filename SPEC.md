# Portfolio: Spec (living document)

Status: IN PROGRESS. Open items are marked **[TBD]**. For how to run and edit the site, see [README.md](README.md).

## 1. Concept
An interactive portfolio that feels like turning on and using a laptop.
Sequence: boot (real preparation steps) -> camera walks in at eye level toward the big window (a gaming chair in front of it), pauses, turns 90 degrees left to the wall-mounted desk, and settles -> closed laptop, click to start -> laptop opens and the camera leans in (the laptop's frame stays in view) -> title screen and macOS-style desktop on the laptop's screen; moving the mouse away from the screen goes back to the desk -> About opens automatically.

## 2. Experience flow (as built)

1. **Boot (first).** Terminal-style lines, each a real preparation step reported by the code that does it: 3D engine chunk, studio lighting (reflection environment), textures, laptop model, keyboard, desk props, shader compilation (done ahead so the first visible frame never stutters), icons. A line ticks only when its step is done; the bar is the share of steps finished; minimum 2 s; a step that never reports in is shown as failed after 12 s and the boot carries on; Skip link. The 3D scene mounts hidden under the boot screen and prepares itself. If the scene cannot start (no WebGL), the page skips the laptop and goes to the title screen.
2. **Closed laptop (3D).** Waits for a click (hover cracks the lid; Enter or Space also starts it).
3. **Laptop opens.** The lid opens on a damped spring (settled in ~1.3 s), the screen wakes, camera pushes in (~2.3 s) until the screen fills the viewport. Reduced-motion: ~4x faster, no idle sway.
4. **Title screen.** "{Name} / Portfolio" and `Press Enter to begin` (`Tap to begin` on touch). Enter or click proceeds.
5. **Desktop.** Fades in over the scene (scene is then unmounted). Menu bar, always-visible dock, About window opens slowly on its own (~0.9 s after the desktop appears, ~1.6 s animation).

Returning-visitor behaviour (skip steps 1-4) **[TBD]**.

## 3. Desktop

### 3.1 Menu bar
- Left: "VKP" badge only.
- Right: wifi icon (online/offline; tooltip shows connection type/speed where the browser reports it), battery % (Chromium only, hidden elsewhere), clock with AM/PM.
- Limits: browsers cannot expose the wifi network name (SSID).

### 3.2 Dock
Always visible along the bottom of the screen (it slides up once when the desktop first appears).

| App      | Section            | Notes |
|----------|--------------------|-------|
| About    | About              | Opens at 90% of screen, slow auto-open on load |
| Resume   | Resume (PDF)       | Placeholder; About links here until a PDF exists |
| Terminal | Profile (CLI)      | Prompt only, input not built yet |
| Contact  | Contact            | Mail-style icon |
| Settings | System menu        | Not a window. Clicking it shows **Shut Down**: closes windows, one dialog with the thank-you message and a 5 s countdown, 2 s black screen, then replays boot, title and desktop (not the laptop opening) |

Icons: images from `web/public/icons/{id}.png|svg`, with emoji-tile fallback.

### 3.3 Windows
Draggable by title bar (kept reachable), traffic-light buttons (close / minimize / zoom), double-click title bar to zoom, click to raise, multiple windows. Phones (<=700 px): windows are full-screen, no dragging.

### 3.4 About
Sidebar (profile photo, name, role, section links, "Get in touch") + content: Welcome, intro, thanks/contact paragraph, resume block, optional About me / What I do / Skills (hidden until filled in `about.ts`). Layout follows the reference in `design-references/About.png`.

### 3.5 Contact
Header with GitHub/LinkedIn icon buttons; email with copy icon; form (name*, email*, company, message* with counter); honeypot spam trap; sends via `formEndpoint` if set, else `mailto:`.

## 4. Spotlight (not built)
- Auto-opens after the desktop appears; typewriter types the name; Top Hit card: avatar, name, role.
- Results: apps (About, Resume, Terminal, Contact); keyboard nav; Esc closes; Cmd+Space or menu-bar icon reopens.
- Fuzzy search over a content config.
- Note: currently About also auto-opens; decide how the two interact **[TBD]**.

## 5. Easter eggs (not built)
- Terminal: `sudo hire {name}` -> playful "permission granted" sequence + contact CTA.
- More ideas **[TBD]**: `neofetch`, `ls projects/`, `cat about.txt`, `help`, `matrix`, Konami code.

## 6. Content model
- `web/src/config/profile.ts`: name, role (Senior Backend Engineer), email, links, formEndpoint.
- `web/src/config/about.ts`: photo, intro, resumeUrl, story, focus, skills, facts.
- Sections with empty data are hidden automatically.

## 7. Tech stack
- Vite + React + TypeScript, plain CSS
- Three.js via React Three Fiber (lazy-loaded, prefetched during page load)
- Static hosting (Vercel / Netlify / GitHub Pages)
- Not used (from the original plan): Tailwind, Framer Motion, drei

## 8. Constraints and risks
- **Branding:** no Apple logo, wallpapers, or exact system icons/fonts; icons are original lookalikes or the user's own images. Don't imply Apple endorsement.
- **Confidentiality:** public-safe content only; no internal employer project names or details.
- **Accessibility:** keyboard-operable Enter prompt and dock, reduced-motion support.
- **SEO / fallback:** canvas and boot text are not indexable; a plain HTML "simple version" is still needed **[TBD]**.
- **Performance:** Three.js chunk ~920 kB (~243 kB gzipped); profile.gif is ~0.9 MB (loads only with About); favicon.gif ~387 kB.
- **Mobile:** 3D opening untested on phones; windows go full-screen.
- **Clipboard / battery APIs:** need HTTPS; battery is Chromium-only.

## 9. Milestones

| # | Milestone | Status |
|---|-----------|--------|
| 1 | Scaffold + boot screen with real asset loader | Done |
| 2 | Title screen | Done |
| 3 | 3D laptop (procedural 14-inch notebook, studio lighting, spring-damped lid) + lid-open animation | Done |
| 4 | Desktop shell: wallpaper, menu bar, dock, windows | Done |
| 5 | About + Contact apps | Done (About text partly TBD) |
| 6 | Spotlight | Not started |
| 7 | Resume content, terminal game + remaining easter eggs | In progress (terminal commands done) |
| 8 | Real MacBook model + real boot assets | Not started |
| 9 | Sound | Not started |
| 10 | Mobile + simple-version fallback, performance, a11y pass | Not started |
| 11 | Deploy + custom domain | Not started |

## 10. Open questions
- Remaining About content: story, focus bullets, skills, facts, resume PDF.
- Which projects and notes are public.
- 3D model source (Blender vs free asset; check license).
- Sound: yes/no, which sounds.
- Wallpaper (currently a CSS gradient) and dock icon images.
- Domain name and hosting.
- Returning-visitor behaviour; Spotlight vs About auto-open.
- Whether to add an "Experience" dock item.
