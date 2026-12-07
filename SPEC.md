# Portfolio: Spec (living document)

Status: IN PROGRESS. Open items are marked **[TBD]**. For how to run and edit the site, see [README.md](README.md).

## 1. Concept
An interactive portfolio that feels like walking into a room and using a laptop.
Sequence: boot (real preparation steps) -> the camera walks in at eye level toward a big window, pauses, turns 90 degrees left to the wall-mounted desk and sits down -> closed laptop, click to start -> the laptop opens and the camera leans in (the laptop's frame stays in view) -> title screen and macOS-style desktop on the laptop's screen -> About opens automatically. Moving the mouse away from the screen goes back to the desk with the display left on.

## 2. Experience flow (as built)

1. **Boot (first).** Terminal-style lines, each a real preparation step reported by the code that does it: 3D engine chunk, studio lighting (reflection environment), textures, laptop model, keyboard, desk props, shader compilation (done ahead so the first visible frame never stutters), icons. A line ticks only when its step is done; the bar is the share of steps finished; minimum 2 s; a step that never reports in is shown as failed after 12 s and the boot carries on; Skip link. The 3D scene mounts hidden under the boot screen and prepares itself. If the scene cannot start (no WebGL), the page skips the room and goes to the title screen, full screen.
2. **Walk-in (about 5 s).** Eye height (1.6 m). Walk toward the window (2.5 s), pause (0.4 s), turn 90 degrees left (1.5 s), settle (0.6 s) in the chair, looking down at the desk. The start frame shows the whole window and most of the desk. Sine easing; reduced-motion makes it ~4x faster and removes the footstep bob.
3. **At the desk.** The closed laptop waits for a click (hover cracks the lid; Enter or Space also starts it). The mouse turns the view a little. At the far right edge of the screen the view leans back and swivels to the window (lens widens to 64 degrees so the whole window fits); it stays there until the mouse goes to the left of the screen, then turns back slowly. Things on the desk and wall are clickable (section 2.1).
4. **Laptop opens.** The lid opens on a damped spring (~1.3 s), the screen wakes, the camera leans in (~2.3 s) and stops with the screen at 78% of the window height, the laptop's frame around it.
5. **Title screen.** "{Name} / Portfolio" and `Press Enter to begin` (`Tap to begin` on touch), on the laptop's screen.
6. **Desktop.** On the laptop's screen: menu bar, always-visible dock, About opens slowly on its own. The page is laid out at 1440 x 902 and warped onto the 3D screen by a per-frame CSS `matrix3d` from the projected screen corners, so it follows the camera exactly. `vw` and `vh` in the page CSS are redefined (`--vw`, `--vh`) to the design size; drag deltas are divided by the on-screen scale.
7. **Back to the desk.** The pointer outside the screen (28 px margin) for 450 ms, after having been on it once, sends the camera back to the chair (1.5 s). The display stays on, non-interactive; the desktop stays mounted so windows are kept. Clicking the laptop leans in again, straight to the desktop.
8. **Shut Down.** Dock Settings -> Shut Down (windows close, thank-you dialog, 5 s countdown) -> 2 s black -> boot -> title at the open laptop (no walk-in).

Windows under 900 px wide (phones) use the portfolio full screen, not embedded.

### 2.1 The room and its objects
Built in code, lit by the visitor's real local time. Left to right, roughly:

| Object | What it does |
|--------|--------------|
| Window (far wall) | Sky shader: real sun position, moon phase and orientation, stars, clouds, hills; sun/moon light enters through it and casts shadows |
| Curtains | Click the curtains or the window (or press C) to close/open; closed cuts the sunlight and the outside sounds |
| Outside sounds | Crickets and fireflies at night, sparrows in the morning (about 6-11), only when turned to the window with the curtains open; fade with the turn and the curtains |
| Wall-mounted desk, chair | Floating walnut desk fixed to the left wall; black-leather gaming chair with red accents |
| Laptop | Opens to the portfolio; full keyboard legends |
| Flap clock | Real time; click to pick it up (floats to you, ticks once a second with the flaps) |
| Phone on a stand | Wallpaper photo, no clock |
| Earbuds case | Click: lid opens (snap) and a lo-fi loop plays; click again closes and stops |
| Coffee mug on a coaster | Click: lifts to you, a sip (sound, the level drops), returns; steam rises |
| Snake plant, succulent | Glisten when sprayed |
| Plant sprayer (wall hook) | Click: flies off the hook, waters the snake plant twice, then the succulent twice (hiss each time), flies back |
| Pirate-ship wave toy "Black Pearl" (right of the laptop) | A galleon rides a swell of blue gel in a glass case on a walnut base with a brass plaque; bubbles, condensation, caustics; the ship's pitch/roll/heave follow the waves; click: it floats to the middle of the view (swell surges, water rush); click again, Esc or click empty space puts it back |
| Sticky notes (grid of ten) | Click one to peel it off; when all are gone a new set goes up |
| Question-block light (wall) | Pixel-art block; comes on by itself at dusk; click: bump, chime, switch |

Sounds are all synthesised (`scene/shared/sound.ts`); browsers allow them only after a first click.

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
Sidebar (profile photo, name, role, section links, "Get in touch") + content: Welcome, intro, thanks/contact paragraph, resume block, optional About me / What I do / Skills (hidden until filled in `about.ts`). Layout follows a reference image kept locally (not in git).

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
- Three.js via React Three Fiber (lazy-loaded, prefetched during page load); sky and steam/mist are small shaders
- Web Audio for the sounds (no audio files)
- Two pages: the portfolio (`index.html`) and `question-block.html` (the standalone block)
- Static hosting (Vercel / Netlify / GitHub Pages)
- Not used (from the original plan): Tailwind, Framer Motion, drei

## 8. Constraints and risks
- **Branding:** no Apple logo, wallpapers, or exact system icons/fonts; icons are original lookalikes or the user's own images. Don't imply Apple endorsement.
- **Confidentiality:** public-safe content only; no internal employer project names or details.
- **Accessibility:** keyboard-operable Enter prompt and dock, reduced-motion support.
- **SEO / fallback:** canvas and boot text are not indexable; a plain HTML "simple version" is still needed **[TBD]**.
- **Performance:** whole build ~2.9 MB; the 3D scene chunk ~274 kB (~88 kB gzipped) plus Three.js (~750 kB shared chunks); profile.gif is ~0.9 MB (loads only with About); favicon.gif ~387 kB; phone wallpaper 88 kB. Soft shadows from two shadow-casting lights; the scene redraws every frame.
- **Mobile:** the 3D room is untested on phones; below 900 px the portfolio is full screen (not on the laptop's screen); windows go full-screen below 700 px.
- **No GPU in the build environment:** the scene was verified by type-check, build and calculation, not by looking at it on a GPU; lighting and proportions may need tuning.
- **Clipboard / battery APIs:** need HTTPS; battery is Chromium-only.

## 9. Milestones

| # | Milestone | Status |
|---|-----------|--------|
| 1 | Scaffold + boot screen with real asset loader | Done |
| 2 | Title screen | Done |
| 3 | 3D laptop (procedural 14-inch notebook, studio lighting, spring-damped lid) + lid-open animation | Done |
| 3b | The room: walk-in, window with a real-sky shader, desk, chair, interactive objects, sounds | Done |
| 3c | The portfolio on the laptop's screen, and back to the desk | Done |
| 4 | Desktop shell: wallpaper, menu bar, dock, windows | Done |
| 5 | About + Contact apps | Done (About text partly TBD) |
| 6 | Spotlight | Not started |
| 7 | Resume content, terminal game + remaining easter eggs | In progress (terminal commands done) |
| 8 | Real MacBook model + real boot assets | Not started |
| 9 | Sound | Done for the room (synthesised); none in the desktop apps |
| 10 | Mobile + simple-version fallback, performance, a11y pass | Not started |
| 11 | Deploy + custom domain | Not started |

## 10. Open questions
- Remaining About content: story, focus bullets, skills, facts, resume PDF.
- Which projects and notes are public.
- 3D model source (Blender vs free asset; check license).
- Wallpaper (currently a CSS gradient) and dock icon images.
- Domain name and hosting.
- Returning-visitor behaviour; Spotlight vs About auto-open.
- Whether to add an "Experience" dock item.
