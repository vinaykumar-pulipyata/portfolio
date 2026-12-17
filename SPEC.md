# Portfolio: Spec (living document)

Status: IN PROGRESS. Open items are marked **[TBD]**. For how to run and edit the site, see [README.md](README.md).

## 1. Concept
An interactive portfolio that feels like walking into a room and using a laptop.
Sequence: boot (real preparation steps) -> the camera walks in at eye level toward a big window, pauses, turns 90 degrees left to the wall-mounted desk and sits down -> closed laptop, click to start -> the laptop opens and the camera leans in (the laptop's frame stays in view) -> title screen and macOS-style desktop on the laptop's screen -> About opens automatically. Moving the mouse away from the screen goes back to the desk with the display left on.

## 2. Experience flow (as built)

1. **Boot (first).** Terminal-style lines, each a real preparation step reported by the code that does it: 3D engine chunk, studio lighting (reflection environment), textures, laptop model, keyboard, desk props, shader compilation (done ahead so the first visible frame never stutters), icons. A line ticks only when its step is done; the bar is the share of steps finished; minimum 2 s; a step that never reports in is shown as failed after 12 s and the boot carries on; Skip link. The 3D scene mounts hidden under the boot screen and prepares itself. If the scene cannot start (no WebGL), the page skips the room and goes to the title screen, full screen.
2. **Walk-in (about 5 s).** Eye height (1.6 m). Walk toward the window (2.5 s), pause (0.4 s), turn 90 degrees left (1.5 s), settle (0.6 s) in the chair, looking down at the desk. The start frame shows the whole window and most of the desk. Sine easing; reduced-motion makes it ~4x faster and removes the footstep bob.
3. **At the desk.** The closed laptop waits for a click (hover cracks the lid; Enter or Space also starts it). The mouse turns the view a little (slowly: the pointer is smoothed at about 1.2 per second, so the view trails it by roughly a second, and its strength was cut by about 40%). At the far right edge of the screen (using a faster pointer smoothing of 3 per second, with thresholds at +0.75 to turn and -0.15 to return) the view leans back and swivels to the window (lens widens to 64 degrees so the whole window fits); it stays there until the mouse goes to the left of the screen, then turns back slowly. The turn only starts once the camera is at the desk and has rested there for 0.6 s, so leaving the laptop screen by the right edge first eases back to the desk, and only then (if the mouse is still out at the right) swivels to the window. It also never starts while the Black Pearl, the Tumbler, the clock or the phone is held in the middle of the view; the view then stays where it is. Things on the desk and wall are clickable (section 2.1).
4. **Laptop opens.** The lid opens on a damped spring (~1.3 s), the screen wakes, the camera leans in (~2.3 s) and stops with the screen at 94% of the window width (3% empty on each side; `SCREEN_FILL_W` in `scene/screenFit.ts`), but never more than 96% of the window height (`SCREEN_FILL_H_MAX`), so a window wider than the screen's 1.6:1 shape keeps the margins at the sides larger and the top and bottom at 2%. Aspect 1.6 (for example 1440 x 900) gives 3% at the sides; 16:9 gives about 7%.
5. **Title screen.** "{Name} / Portfolio" on the laptop's screen for 2 seconds (`SHOW_MS` in `title/TitleScreen.tsx`); there is nothing to press. It then fades out (0.6 s) and the desktop loads. The 2 seconds start when the title appears on the screen: after the camera has leaned in on the first visit, and at the open laptop after a restart.
6. **Desktop.** On the laptop's screen: menu bar, always-visible dock, About opens slowly on its own. The page is laid out at 1440 x 902 and warped onto the 3D screen by a per-frame CSS `matrix3d` from the projected screen corners, so it follows the camera exactly. While the camera is at the desk (display on, not in use) the page is layered *behind* the canvas (page z-index 4, canvas 5, vignette 6): the 3D screen material is switched to a see-through blend (all blend factors zero, depth still written) so the page shows through exactly where nothing is in front of it, and the glass cover over the display is hidden (its studio reflections would show as static streaks over a live page). When the page is in use (title or desktop) it goes back on top (z-index 10) and the screen is drawn normally. `vw` and `vh` in the page CSS are redefined (`--vw`, `--vh`) to the design size; drag deltas are divided by the on-screen scale.
7. **Back to the desk.** The pointer outside the screen (28 px margin) for 450 ms, after having been on it once, sends the camera back to the chair (1.5 s). Going out through the right edge does not skip the desk: the window turn waits for the camera to arrive (see step 3). The display stays on, non-interactive; the desktop stays mounted so windows are kept. Clicking the laptop leans in again, straight to the desktop.
8. **Shut Down.** Dock Settings -> Shut Down (windows close, thank-you dialog, 5 s countdown) -> the display goes dark within 0.5 s, the camera eases back to the desk (1.5 s), and after 1.0 s the lid swings shut (0.9 s, eased); at 2.7 s the app resets the desktop (windows closed, the title will play again) and the closed laptop waits for a click, as at the start of step 3. The page is not reloaded, the boot screen does not replay and the walk-in does not repeat; the next click opens the laptop and shows the title, then the desktop. Without the 3D scene there is no laptop to close, so it is 2 s of black and then boot, as before. Timings: `OFF_MS` in `App.tsx`; `CLOSE_DELAY` and `CLOSE_DUR` in `scene/Scene.tsx`.

Windows under 900 px wide (phones) use the portfolio full screen, not embedded.

### 2.1 The room and its objects
Built in code, lit by the visitor's real local time. Left to right, roughly:

| Object | What it does |
|--------|--------------|
| Window (far wall) | Sky shader: real sun position, moon phase and orientation, stars, clouds, hills; sun/moon light enters through it and casts shadows |
| Curtains | Click the curtains or the window (or press C) to close/open; closed cuts the sunlight to 4% and darkens the room: the sky-fill, key and fill lights drop to 10% and the exposure to 40% (`scene/lighting/Lights.tsx`), all easing with the curtains; it also cuts the outside sounds. The wall lamp counts as light: with it on, the room is lit as if the curtains were open. The laptop's glow and the toys' own lights are not dimmed |
| Outside sounds | Crickets and fireflies at night, sparrows in the morning (about 6-11), only when turned to the window with the curtains open; fade with the turn and the curtains |
| Wall-mounted desk, chair | Floating walnut desk fixed to the left wall; black-leather gaming chair with red accents |
| Laptop | Opens to the portfolio; full keyboard legends |
| Flap clock | Real time; click to pick it up (floats to you, ticks once a second with the flaps) |
| Phone on a stand | Wallpaper photo, no clock, a fingerprint sensor near the bottom of the screen. Click: lifts off its stand to the middle of the view and scans, then refuses (section 2.3) |
| Earbuds case | Click: lid opens (snap) and a lo-fi loop plays; click again closes and stops |
| Coffee mug on a coaster | Click: lifts to you, a sip (sound, the level drops), returns; steam rises |
| Snake plant, succulent | Glisten when sprayed |
| Plant sprayer (wall hook) | Hangs on the back wall at (3.65, 4.6), above and left of the plants. Click: flies off the hook, waters the snake plant twice, then the succulent twice (hiss each time), flies back. The mist is aimed at the plants' shared positions (`desk/layout.ts`) and its speed scales with the distance, so it stops at the leaves |
| Pirate-ship wave toy "Black Pearl" (right of the laptop) | A galleon rides a swell of blue gel in a glass case on a walnut base with a brass plaque; bubbles, condensation, caustics; the ship's pitch/roll/heave follow the waves; click: it floats to the middle of the view (swell surges, water rush); click again, Esc or click empty space puts it back |
| Dark Knight Tumbler (in front of the Black Pearl, desk position x 2.0, z -1.0) | Collectible Batmobile, 2.0 units long (twice the Black Pearl's width); click: lifts to the middle of the view and wakes up; drag turns and tips it; click again, Esc or click empty space puts it back (section 2.2) |
| Sticky notes (grid of ten) | A guide to the room, in the original grid of two rows of five: the words are always the same and run left to right in the order of the things on the desk (each column is an upper note and the one under it): phone and clock; Seiko and earbuds case; laptop and curtains with the lamp; Black Pearl and Batmobile; sprayer and mug (each new set shifts the colours). Click one to peel it off; when all are gone, after 1.2 s a new set goes up one after another, in exactly the same ten places, straight and flat on the wall (each round builds fresh note objects, and a stuck note is put back at its exact place every frame) |
| Question-block light (wall) | Pixel-art block; comes on by itself at dusk; click: bump, chime, switch. When on it lights the whole room (its own glow, plus one broad warm light high in the middle of the room, 380 candela) and lifts the dimming of closed curtains, so a shut room goes dark only while the lamp is off |

Every mouse press on the laptop's screen (the desktop, its dock, menu bar and windows) makes a mechanical, microswitch "click" when the button goes down (a sharp snap, a short metallic ring and a small plastic knock, with a faint second snap) and a lighter, higher snap when it comes up (`playMouseClick`; peak gain about 0.04, so it stays very quiet). Sounds are all synthesised (`scene/shared/sound.ts`, and `scene/desk/batmobile/sound.ts` for the Tumbler); browsers allow them only after a first click. The Black Pearl's ship also cannot be drowned: the hull may never ride lower than the highest crest under it less 0.02 (in the display's units), so the gel never washes over the main deck, even in the surge after a click.

### 2.1a Held objects and the start hint
- **Held means brought to the middle of the view.** The Black Pearl, the Tumbler, the phone and the clock can be. They are put back by a click on the object, a click on empty space, or Esc, and all are put back when the laptop is opened.
- **Exclusive:** picking up the Black Pearl puts a held Tumbler or phone back; picking up the Tumbler puts back a held Black Pearl or phone; picking up the phone puts back a held Black Pearl, Tumbler or clock; picking up the clock puts back a held phone. (The clock and the Black Pearl or Tumbler are not exclusive of each other.)
- **The start hint** ("Click the laptop to start", or "... to go back" when away) is shown only in the closed and away stages, and only when none of the four is held. If the phone has refused, the pill shows the phone's answer in its place (a shared store, `scene/phoneSays.ts`, that the scene writes and `ui/StartHint.tsx` reads).

### 2.2 The Dark Knight Tumbler (`web/src/scene/desk/batmobile/`)
- **Reference:** 14 photos of a 1:24 die-cast toy, 27.5 x 15.5 x 9.5 cm (kept locally in `design references/`). Prioritised over the written brief where they differ: the lights glow blue-white at the turbine (as in the lit-toy photo), one centred seat, a one-piece roof lid.
- **Units and axes:** the model is built in centimetres (X width, Y up, Z length; nose to -Z, turbine to +Z, origin on the ground at the centre line) and shown at `SCALE = 2 / 27.5` world units per cm: 2.0 long, about 1.13 wide, 0.69 tall. All dimensions are in `config.ts`. At rest it is parked side-on at (2.0, 0, -1.0), yaw 90 degrees, nose to the left of the view.
- **Built from:** a hull lofted from 7 cross-sections (flat-shaded triangles, planar UVs, open over the cockpit between z -5.5 and 3.0); raised plates placed on hull faces by parameter; 2 front tyres (lathe profile with three grooves and a canvas grid bump map); 4 rear tyres (lathe carcass plus 100 instanced rounded tread blocks each, in dual pairs); wheel discs with instanced bolts; swing arms with gold nubs; a turbine pod (lathe), copper ring, 16-rib titanium sleeve, 12-vane rotor and a lit core; two springs; six fins with 7 ribs each on gold struts; a single roof lid (extruded faceted shell with a raised arrow crease, ribs and hinge barrels); a central windshield (two panes either side of a raised spine); side windows; a cockpit (floor, walls, bucket seat with ribbed back, headrest, bulkhead, console, dash, steering yoke, pedals, wire); an underside (rails, cross-members, pipe, instanced fasteners).
- **Materials:** matte primary armour, satin secondary plates, gunmetal, steel, gold, titanium, copper, rubber (with a plain and a grid variant), clear cool-tinted glass at 30% opacity, and emissive materials for the headlights, auxiliary lamps, tail lights, dash and turbine. Procedural grain and scratch canvases supply roughness and bump.
- **Lights:** 2 spotlights (headlights), 1 turbine point light, 1 dash point light, plus emissive materials and a glow sprite at each headlight. They are always in the scene at zero intensity (no shader recompiles).
- **Interaction:** click to lift (to 4.0 units from the camera at 0.1 scale); drag to turn (0.011 rad per pixel) and tip (0.008 rad per pixel, clamped to +/-0.9 rad); a press that moves more than 5 px is a drag, not a click.
- **Wake-up sequence** (progress `p` runs 0 to 1 in 3.6 s when held, back in 1.6 s when put down): lights `p` 0-0.12; lid `p` 0.14-0.58 (eased; lifts at the front by 1.15 rad, hinged at the rear); fins 0.3-0.62 (extra 0.22 rad tilt); turbine 0.5-0.8; exhaust 0.72-0.96. The wheels roll at up to 1.6 rad/s once it wakes.
- **Exhaust:** 420 GPU-animated points (no CPU update), blue-white at the nozzle fading to grey, spreading and rising as they age. Largest puffs are limited by the graphics card's maximum point size.
- **Sound** (`batmobile/sound.ts`, master level 0.04): switch click for the lights; latch clunk and a 1.5 s pneumatic hiss with a faint servo as the lid starts, a clunk at its end; reverse on closing; engine idle (three low voices through a low-pass with a slow lope), a turbine whine and the rush of air, all following the turbine speed and exhaust amount; faded out and stopped when the car is back and fully shut down.
- **Not built (from the original brief):** a separate configurator UI (camera presets, per-system buttons, studio and cinematic modes), component-selection panel, heat distortion, bloom, normal and metalness maps. It is a desk prop inside the existing scene.

### 2.2a The Seiko (`web/src/watch/`)
- **Reference:** 11 product photos of the Seiko 5 Sports SRPJ45K1 (exterior only, none of the inside; kept locally in `design references/`). The watch is built from primitives, not from a downloaded model. The printing on the dial and bezel is painted from the photos and is approximate.
- **The watch stand** (`WatchStand.tsx`, `deskPlacement.ts`): a walnut plinth (0.95 x 0.14 x 0.64 units; wood grain painted on a canvas) with a brass edge, and two brushed-steel cheeks, one each side of the bracelet (1.75 mm clear of it), that hold a cream cushion in the bracelet's loop (an ellipse 24 x 19 mm in radius, 26 mm wide). It is behind the earbuds case (which is at z = -0.15; the watch is at (-3.2, -1.75), a unit further back than the stand's first place) and left of the laptop, square to the desk's edge (yaw 0), with a contact shadow. The watch is **leaned back 20 degrees** on it (0 is the dial facing straight out): the dial looks up a little, and the cushion leans with it. The lean is about the cushion's axis, so the bracelet stays round the cushion; the axis is 0.314 above the desk (the plinth's top plus 30.6 mm, how far below the axis the loop reaches once leaned; it is 32.3 mm when upright, measured on the model by the self-test), and the dial's centre sits 8.7 mm higher than the axis. The cushion and the stand stay when the watch is lifted.
- **Desk watch** (`DeskWatch.tsx`, `deskCarry.ts`): built in millimetres and scaled 0.01 (one scene unit is 100 mm); the loop's lowest point rests on the plinth, the watch is square to the desk (not turned) and leaned back 20 degrees. The hands are set to the real time every frame (seconds in six beats a second) and the day and date discs and the window follow the date.
- **Click to bring it to you:** a click brings the watch to 4.0 units in front of the camera, whole, at 0.032 scale (it is about 65 mm tall, so 2.1 units), with the same 20-degree lean as on the stand (the dial looks up) and square to you, shifted 20 mm so the middle of the watch is the middle of the view. Two buttons appear top right (`WatchViewOptions.tsx`, state in `watchUi.ts`): **3D view** (the default; the watch stays whole and you drag to turn it) and **Exploded view**, which comes apart as described below and scales the watch down to 0.02 (it is then about 107 mm tall and 130 mm deep, 2.1 by 2.6 units) while turning it (yaw -0.85) as it comes apart, keeping the 20-degree lean, so the stack opens to the side and can be seen; face-on, an explosion along the line of sight would hide itself. It uses the same easing as the other things you can pick up (about 4.5 per second). In the exploded view, once it has mostly arrived (the blend passes 0.55) the explosion runs over 2.4 s with the exploded view's own cubic ease, and closing (choosing 3D view, or putting it back) runs over 1.2 s. Drag turns it (0.011 rad per pixel, tipping at 0.008, up to about 50 degrees; a press that moves more than 5 px is a drag, not a click). A second click, Esc, a click on empty space, or picking up another object puts it back; opening the laptop does too. While it is held the "Click the laptop to start" hint is hidden and the view does not turn to the window.
- **Coordinates:** millimetres, Y up out of the dial, 12 o'clock toward -Z, crown at 4 o'clock. The desk watch is stood up (rotated 90 degrees about X) so the dial faces you.
- **Component registry** (`registry.ts`, built by `build.ts`): every part is a direct child of one root, with an id, a name, a group (bracelet, case, dial, movement), its assembled and exploded transforms and a `driven` flag (parts that the clock turns, whose rotation the exploded view never touches). 86 parts: bracelet 36, case 8, dial 10, movement 32.
- **Exploded transforms** (`exploded.ts`, layout in `spec.ts` `LAYERS`): the parts that sit on the watch's axis (bezel insert, bezel, crystal, hands, indices, dial, discs, the movement's layers, rotor, caseback) move straight up or down to fixed heights, 2.5 to 4 mm further apart than their thickness; the bracelet opens out about its centre (1.7 times as wide a loop); the crown and stem slide out along the crown's axis; the case stays. `applyExploded(progress)` sets every part from its two stored transforms each time (never adding to what it has), so parts return exactly: the self-test measures a drift of 4e-8 mm after 25 explode and collapse cycles. The self-test also checks the stack: parts in different layers that share a footprint never overlap in height when fully exploded (0 violations), and neighbouring bracelet rows are about 10.5 mm apart (a row is about 6 mm long).
- **Sound** (`watchSound.ts`; all made in code and quiet, at 0.3 of full scale overall; browsers allow it only after a first click). It is kept in step with what you see: **the sliding sound is mechanical** and follows the parts' own progress (the value `deskCarry` moves, 2.4 s apart, 1.2 s together), so it starts when the parts start to move, lasts as long as the move does (including a reversal part-way): one metallic-separation sound and nothing layered on it: a shimmer of five bell-like inharmonic partials that glides up as the parts separate and down as they gather, and swells and fades with their speed. There is no ticking, clicking or clunk. A soft rustle and two small clinks as it lifts off the stand; a soft thump with a clink when it is back on it. Nothing sounds while it sits on the stand.
- **Honesty:** the model is not Seiko's. The movement is an illustrative automatic day-date layout, not the 4R36's actual one; sizes are approximate; the only manufacturer-published facts it follows are the calibre's (4R36: 24 jewels, 21,600 vibrations per hour, about 41 hours of power reserve), noted in the header of `spec.ts`. No part of this is a repair procedure.
- **Not verified here:** it was type-checked, linted, built and tested headlessly in Node, but not looked at on a GPU: expect to tune proportions, materials, the lighting, and the stand.

### 2.3 The phone's fingerprint scan (`web/src/scene/desk/phoneScan.ts`, `Phone.tsx`)
- **Sensor:** drawn on the phone's screen canvas at (132, 456) of 264 x 568 px, radius 30, above the gesture bar, over the wallpaper.
- **Click** lifts the phone body off its stand (the stand stays) to 3.0 units in front of the camera at 1.7 scale, screen toward the camera, top up, held straight on (no tilt or turn). **Timeline:** 0 to 0.8 s it arrives; 0.8 to 2.6 s it scans (silent: cyan print and glow, three sweeps of a beam, a ring filling clockwise); at 2.6 s it refuses: two square-wave buzzes (165 to 120 Hz), the print and ring turn red, a short head-shake in the screen's plane, and the answer appears in the start-hint pill: "Nice try, buddy! But this phone is loyal to me. 😎". The answer is not drawn on the phone's screen and is not spoken.
- **Put back** (click it, click empty space, Esc, or pick up another object, see 2.1a): the phone returns to its stand, the answer is cleared, and the screen goes back to the wallpaper and idle sensor.
- The screen texture is repainted only when what it shows changes.

## 3. Desktop

### 3.1 Menu bar
- Left: "VKP" badge only.
- Right: wifi icon (online/offline; tooltip shows connection type/speed where the browser reports it), battery % (Chromium only, hidden elsewhere), clock with AM/PM.
- Limits: browsers cannot expose the wifi network name (SSID).

### 3.2 Dock
Always visible along the bottom of the screen (it slides up once when the desktop first appears).

| App      | Section            | Notes |
|----------|--------------------|-------|
| About    | About              | Opens at the full width of the screen and 90% of its height (above the dock), slow auto-open on load |
| Resume   | Resume (PDF)       | Shows `web/public/Vinay_Kumar_Pulipyata.pdf` (104 kB, one page) in the window, with a bar above it: the file name, **Open in new tab** and **Download** (the file's own name). Opens like About: the full width of the screen and 90% of its height, above the dock |
| Terminal | Profile (CLI)      | Prompt only, input not built yet |
| Contact  | Contact            | Mail-style icon |
| Settings | System menu        | Not a window. Clicking it shows **Shut Down**: closes windows, one dialog with the thank-you message and a 5 s countdown, then the display goes dark and the laptop closes (no reload; see section 2, step 8) |

Icons: images from `web/public/icons/{id}.png|svg`, with emoji-tile fallback. Hover: the icon scales to 1.35 and lifts 4 px in 0.11 s (transform only, on its own layer), only the icon under the pointer moves (its neighbours stay still), and the name tooltip fades in over 0.1 s. The dock and the menu bar are translucent dark glass without a live blur (`backdrop-filter`), because the page sits over an animated 3D scene and a blur would be recomputed every frame; the page's warp onto the laptop's screen is only rewritten when the screen has actually moved.

### 3.3 Windows
Draggable by title bar (kept reachable), traffic-light buttons (close / minimize / zoom), double-click title bar to zoom, click to raise, multiple windows. Phones (<=700 px): windows are full-screen, no dragging.

### 3.4 About
Sidebar (profile photo, name, role, section links (Welcome, Experience, Skills, Projects; there is no Resume link), "Get in touch") + content: Welcome, a one-paragraph intro, then the **resume call-out** ("Looking for my resume? Click here to view it", between two rules; it opens the Resume window), then an **"About me"** heading and below it a **"Where it all started"** section (the heading and three paragraphs on the left, the picture on the right, in two columns that stack on a phone; text in `config/about.ts` under `origin`), then the rest of the story, all from `config/about.ts` (`chapters`, `beyond`, `next`): *Turning curiosity into a career*, *The journey so far*, *Beyond the world of code* (a one-line introduction, then **Travelling**, one photo on the left and three short paragraphs on the right (what travelling means to you, a favourite trip on foot, Kedarkantha, and stepping outside your comfort zone), and **Photography**, its text as a normal paragraph with two photos below it), and *What's next?* with a closing line; all the text is short, a paragraph or two each; then a thanks line followed by a **Contact** button (opens the Contact window; the email address is not shown on this page, only in the Contact window),  Experience is a timeline that ends with the education entry. As you scroll it, the line fills from blue to orange; the part you have read is rolled away from the top, leaving a short coloured trail behind the reading point, and unrolls again when you scroll back up. Optional About me / What I do / Skills (hidden until filled in `about.ts`). Layout follows a reference image kept locally (not in git).

The "Where it all started" picture is `web/public/childhood.jpg` (1376 x 768, made from `design references/childhood.png`; the path and its description for screen readers are `origin.image` and `origin.imageAlt` in `config/about.ts`). It fills the right column (46% of the section) in a rounded frame, centred beside the text, and loads lazily; replace the file to change it. The About content column is up to 1100 px wide (text lines up to 900 px), so it fills the pane inside the laptop's screen.

The life photos are in `web/public/life/` (three JPEGs, about 0.7 MB in all, loaded lazily as you scroll): `travel-1.jpg` for Travelling, and `photo-sunset.jpg` and `photo-beach.jpg` for Photography. They were made from the originals in `design references/` (up to 19 MB each) by resizing to 1100 px on the long side, and `travel-1` was also cropped to remove its white frame and shadow. A topic is two equal columns with the photos on the left or right (`side` in the config), or, for `below`, a normal paragraph with the photos under it (up to 760 px wide); the photos in a topic sit side by side, cropped to 4:5 (and no taller than 66% of the screen's height) around their subject (`pos`, a CSS `object-position`); on a phone each topic stacks, the words first. Each image has a description for screen readers in the config.

The Resume window (`web/src/desktop/ResumeApp.tsx`) shows the PDF named by `resumeUrl` in `config/about.ts` in an embedded viewer (the viewer's own toolbar and side panel hidden, the page fitted to the window's width), under a bar with the file name and the two buttons. It relies on the browser's built-in PDF viewer: Chrome, Edge and Firefox show it in the window; Safari on a phone may show only the first page, which is the whole of a one-page resume, and **Open in new tab** and **Download** work everywhere. If `resumeUrl` is empty the window says the resume is not available.

### 3.5 The desktop wallpaper: the holographic assistant (`web/src/desktop/JarvisBackground.tsx`, `web/src/desktop/jarvis/`)
- **When:** it is the desktop's wallpaper, always: behind the menu bar, the windows and the dock, from the moment the desktop first appears (a black base shows for the instant its code loads, then it fades in over 1.2 s). It replaces the earlier CSS gradient wallpaper. Its code (about 45 kB, 12 kB gzipped) is loaded, and its WebGL scene built, when the desktop mounts. It draws at the display's frame rate while no window is showing, and at about 30 frames a second while any window is showing (every open one minimised counts as none), measuring time since its last draw so it moves at the same speed either way. It is disposed with the desktop (for example after Shut Down).
- **What the viewer sees:** pure black (`#000`, no gradient, stars, panels, text or borders) with one object centred in it, about 57% of the height (never more than 75% of the width): concentric, independently turning ring systems around a spherical core, in cyan and ice blue (`#00D9FF`, `#00AFFF`, `#8AEFFF`, `#075C80`, `#003C56`, `#D8FAFF`).
- **Scene** (own `WebGLRenderer`, perspective camera at 32 degrees looking almost straight on, `EffectComposer` with `RenderPass`, `UnrealBloomPass` (strength 1.0 to 1.7 with energy and click pulse, radius 0.35, threshold 0.12) and `OutputPass`). Everything is additive, writes no depth, and uses custom GLSL.
- **Structure** (radii in scene units as designed; the ring systems, grid and pulses are drawn at 0.9 of these, the orbits at 0.95, and the core at full size; each system is its own module and group at its own depth):
  - `OuterRingSystem`: arcs at 5.5 (seven, some drawn as three parallel lines, with end nodes and radial connectors, a bright scan head running round them), a dashed ring at 5.38 with a block every 30 degrees, a 540-tick scale at 5.1, and four angular indicators at 5.66.
  - `RadialTickSystem`: the tick scales: minor 0.035, medium 0.09 (every 5th), major 0.16 (every 10th), emphasised 0.24 (every 50th).
  - `InnerRingSystem`: secondary ring 4.5 (five long arcs, blocks in the gaps), technical ring 3.9 (an inward-facing scale, calibration blocks, a strong scan), segmented ring 3.3 (24 alternately thick and thin segments, parallel outlines, connector nodes and blocks; its speed eases between faster and slower), inner ring 2.7 (three arcs, a dashed track, radial blocks, a fine scale).
  - `CentralCore`: a white-blue heart, two Fresnel shells with fine lines drifting over them, a wire icosphere with bands of energy climbing it, two latitude/longitude shells turning against each other, a node lattice, three tilted, spinning, precessing gyroscope rings (radii 1.8, 1.5, 1.25) with ticks and nodes, and 110 motes of energy computed on the GPU.
  - `OrbitalSystem`: five elliptical orbits in tilted planes (precessing slowly), each with a bright body and a fading trail, so some pass in front of the core and some behind.
  - `HolographicGrid`: a very faint polar grid well behind the rings. `DataPulseSystem`: 36 pulses running out and in along its 12 spokes, two soft sweeping beams (a 2.6 s sweep every 11 s, and another every 14 s), and the shock ring.
  - `BloomController`, `AnimationController` (time and smoothed state), `JarvisScene` (renderer, camera, pointer, resize, disposal), `geometry.ts` (polar line, arc, tick, block, bracket and sphere-grid builders), `shaders.ts` (line, core-line, Fresnel, node, mote, pulse, beam and shock materials), `palette.ts`.
- **Motion:** every angle is integrated from its speed over time (so a change of speed never makes anything jump) and every other motion is a function of the clock: deterministic, frame-rate independent, no per-frame randomness. The rings turn at 0.008 to 0.16 radians a second, alternately clockwise and counter-clockwise; nothing spins as one object.
- **Interaction:** the camera and the whole object lean up to about 0.35 units (the camera) and 3 degrees (the object) toward the mouse (smoothed). A click on the core (within about 1.7 units of it, where the click is not on a window, the menu bar or the dock) energises the hologram: a shock ring expands, the bloom flashes, and everything runs about 60 to 80% faster and brighter; another click settles it back. The default state is fully animated without any interaction.
- **Responsive and cost:** the canvas takes the desktop's own size (it is laid out at 1440 x 902 on the laptop's screen, or the window's size full screen), at up to 1.5x pixel density and at most about 2.6 million pixels; the camera stands back as far as the width needs. On narrow screens the finest marks (ticks, dashes, motes, pulses) are halved. Lines are drawn as `LineSegments` with a per-vertex alpha, repeated marks are single draw calls, and nothing is allocated per frame (the orbit bodies' points are rewritten in place). With reduced motion it runs for 4.5 simulated seconds and holds one still frame.
- **Not verified here:** this was written and type-checked without a GPU or a screenshot, so the bloom strength, line brightness and the proportions between the systems are untuned; they are the numbers at the top of `BloomController.ts`, the opacities in each system and the radii listed above.

### 3.6 Contact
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
- Three.js via React Three Fiber (lazy-loaded, prefetched during page load); the sky, steam/mist, the sprayer's mist and the Tumbler's exhaust are small shaders
- Web Audio for the sounds (no audio files; the voice and speech synthesis are not used)
- One page: the portfolio (`index.html`)
- Static hosting (Vercel / Netlify / GitHub Pages)
- Not used (from the original plan): Tailwind, Framer Motion, drei

## 8. Constraints and risks
- **Branding:** no Apple logo, wallpapers, or exact system icons/fonts; icons are original lookalikes or the user's own images. Don't imply Apple endorsement.
- **Confidentiality:** public-safe content only; no internal employer project names or details.
- **Accessibility:** keyboard-operable start (Enter or Space on the laptop hint) and dock, reduced-motion support.
- **SEO / fallback:** canvas and boot text are not indexable; a plain HTML "simple version" is still needed **[TBD]**.
- **Performance:** whole build (`web/dist`) ~3.1 MB; the 3D scene chunk 356 kB (116 kB gzipped), shared Three.js chunks 385 kB (102 kB gzipped) and 365 kB (89 kB gzipped), main bundle 327 kB (113 kB gzipped), the hologram chunk 45 kB (12 kB gzipped, loaded on first use); profile.gif is ~0.9 MB (loads only with About); favicon.gif ~387 kB; phone wallpaper 88 kB. A soft dark gradient on the wall just above the desk (`room/WallAO.tsx`, one plane and a small texture) stands in for the occlusion where the wall meets the desk, and the desk-light's shadow edge is softened (radius 3). A light finishing pass (`scene/post/PostFx.tsx`, three's own composer, no extra dependency): a bloom that only catches what is brighter than white, the tone mapping, and fine film grain; it takes over the one render loop, switches itself off for good if the frame rate stays under about 30 fps, and `?post=off` skips it. Soft shadows from two shadow-casting lights; the scene redraws every frame. The Tumbler adds four always-present lights and about 1,300 lines of code; it is built when the scene mounts.
- **Mobile:** the 3D room is untested on phones; below 900 px the portfolio is full screen (not on the laptop's screen); windows go full-screen below 700 px.
- **No GPU in the build environment:** the scene was verified by type-check, build and calculation, not by looking at it on a GPU; lighting and proportions may need tuning. This applies in particular to the Tumbler (proportions, light levels, lid and seat clearances, glass), the phone scan, and the see-through display (its layering and the canvas's alpha); the Black Pearl's deck clearance was checked with a numeric float simulation.
- **Clipboard / battery APIs:** need HTTPS; battery is Chromium-only.

## 9. Milestones

| # | Milestone | Status |
|---|-----------|--------|
| 1 | Scaffold + boot screen with real asset loader | Done |
| 2 | Title screen | Done |
| 3 | 3D laptop (procedural 14-inch notebook, studio lighting, spring-damped lid) + lid-open animation | Done |
| 3b | The room: walk-in, window with a real-sky shader, desk, chair, interactive objects, sounds | Done |
| 3c | The portfolio on the laptop's screen, and back to the desk | Done |
| 3d | Desk toys: the Black Pearl wave toy, the Dark Knight Tumbler, the phone's fingerprint scan | Done (Tumbler and scan not yet looked at on a GPU) |
| 4 | Desktop shell: wallpaper (the holographic assistant), menu bar, dock, windows | Done |
| 5 | About + Contact apps | Done (About text partly TBD) |
| 6 | Spotlight | Not started |
| 7 | Resume content, terminal game + remaining easter eggs | In progress (resume PDF and viewer done; terminal commands done) |
| 8 | Real MacBook model + real boot assets | Not started |
| 9 | Sound | Done for the room (synthesised, including the Tumbler and the phone's refusal); none in the desktop apps |
| 10 | Mobile + simple-version fallback, performance, a11y pass | Not started |
| 11 | Deploy + custom domain | Not started |

## 10. Open questions
- Remaining About content: focus bullets, skills, facts.
- Which projects and notes are public.
- 3D model source (Blender vs free asset; check license).
- Dock icon images (the wallpaper is now the holographic background).
- Domain name and hosting.
- Returning-visitor behaviour; Spotlight vs About auto-open.
- Whether to add an "Experience" dock item.
