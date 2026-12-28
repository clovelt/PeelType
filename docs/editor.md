# The editor

Open the demo and use the editor panel to modify the active scene. The editor supports live changes to text, peel modes, colors, gradients, paths, force fields, events, particles, sounds, constraints, illustrations, and branching behavior.

The overview is the fastest way to see the editor's shape: choose a scene, change the paragraph, adjust behavior, then peel directly inside the authoring view.

<p align="center">
  <img src="media/2_editorOverview.gif" alt="Editor overview" width="560">
</p>

Useful authoring controls:

- **Scene selector**: load the included examples and experiments.
- **Examples grid (▦)**: the button left of the scene selector opens a grid of every example with a live preview; click a card to load it. On the local server, **Generate thumbnails** captures a real screenshot of each scene and saves it to `thumbs/` as a small JPEG so previews stay faithful (including SVG line art and generated shapes) on static hosting too.
- **Content**: edit text (BBCode tags shown in colour), the paragraph's peel (peel modes have pictures), language/localized strings, and raw JSON.
- **Design**: change typography, gradients, layout, paths, shapes, and illustration rendering.
- **Behavior**: dynamics, events, timed buttons and the paragraph's special features (**Add to this paragraph**).
- **Scene**: the page itself (page colour, paragraph gap, fade reveal, step paragraphs, camera) and scene-wide features: force fields, ties & knots, tangled lines, ingrown lines, tapeworm, telephone mast, spaghetti (**Add to the scene**).
- **Find a setting** (or press `/`): type a word (hole, orbit, gap…) and jump to the field. A dot on a section title means something in it is switched on for this paragraph.
- **On the page**: click a paragraph to select it, double-click it to type its text where it sits. Seams, peel-point starts, the orbit centre, the drain hole and magnet centres get small handles you can drag.
- **Restart**: replay the piece, replay forgetting your peeling, or go back to the original scene (your version goes to History first). Fields marked ↻ restart the piece when changed; the rest apply live. Number fields can be dragged sideways.
- **Changed fields**: a dot after a label means it differs from the original scene; right-click it to put the original value back.
- **Colours**: a click on a swatch opens the colour box, on the editor's own picker (a button in its top row changes to the other one); a drag on the closed swatch changes the colour right there. Its spaces are sRGB, Display P3 and Evenlab (L, C, H sliders; `evenlab()` and `evenlch()` can be typed or pasted, and are kept as `#rrggbb`). Pale ink and a drawing's face colours show on the scene while you choose; Escape puts the old one back.
- **Undo / Steps**: Ctrl+Z / Ctrl+Shift+Z, and Tools → **Steps** lists every change by name (“Peel mode: Spiral”); click one to go back to just before it.
- **Preview peeling** (Tools): drag to see the piece half-way or at the end without peeling by hand; **Peel next paragraph**, **Peel everything**, **Start over**.
- **New**: a blank page or a copy of any example as a template. If a bundled scene you edited gets a newer original, the editor says so and lets you keep yours or take the new one (yours is kept in History).
- **Freeze** (snowflake) and **Auto update** (circular arrows): icon toggles in the editor's top bar (Settings can show them as words instead).
- **Export** (was *JSON*): download the scene as a file, copy a **share link** that carries the whole scene (whoever opens it gets that exact scene in *My scene*), copy the JSON, edit the raw JSON, import a scene file, copy it as preset code, take a screenshot, record a playthrough (WebM), update the scene's gallery thumbnail, **back up everything** in this browser to one file (and restore it), and **recover deleted scenes** (scene copies that were reset, replaced or removed are kept for 30 days by default).
- **Settings** (gear, or `Ctrl/⌘ ,`): a window with sections on the left: editor themes (Paper, Night, Ink, Sepia, Fog), accent colour, interface font and size, density, top-bar button style, which helpers are on (click to pick, handles, snapping, dots, ↻ marks, problems badge…), tooltips (some show a tiny moving picture), editor language (English / Español), keyboard shortcuts, saving and backup reminders, phone preview and recording. All of it is kept in this browser.
- **Keyboard shortcuts**: about sixty (Settings → Shortcuts lists them all; click one and press new keys to change it). They never fire while you type in a field. `Ctrl/⌘ K` opens the **command palette**: every action, setting, scene, paragraph and field, by typing.
- **Several paragraphs at once**: Shift-click paragraphs on the page (or in the paragraph list); a change to the selected one is copied to the others (their text and position stay their own).
- **Section menu**: right-click a section title to copy its settings, paste them onto this paragraph (or all selected ones), *Surprise me*, or save / apply a **paragraph style**. The dice on a section title shuffles that section's values in one undoable step (Alt-click a label to lock that field).
- **Paragraph list** (≡ next to the paragraph picker, or `L`): drag to reorder, see what each paragraph has, duplicate or delete, and paragraph styles.
- **Moving a paragraph** snaps to the other paragraphs' edges and centres (hold Alt to move freely).
- **Peel order**: Settings can show the order the selected paragraph peels in, and hovering a peel mode draws its path over the paragraph.
- **Events** read as sentences (“When the word «cruel» is peeled → the page turns #c0392b”), and **Events timeline** (`T`) lists every event of the scene in the order the reader meets them.
- **Problems** (`X`): a check for events pointing at paragraphs or flags that don't exist, words that aren't in the text, BBCode left open, text the same colour as the page, peel parts that overlap…; the badge in the top bar shows how many.
- **Help mode** (the ? button, or `I`): click anything in the editor to see what it does.
- **Author notes**: a note per paragraph, saved with the scene but never shown to readers; a small mark on the page shows which paragraphs have one.
- **Phone preview** (`.`): the scene in a phone-sized frame next to the editor, reloaded as you edit.
- **Save (↓)**: when running the local Node server, write the active scene straight to its `js/*.json` file (and register it in `js/poems.json` if it is new). On static hosting this is unavailable — use the JSON export instead.

The panel view exposes the lower-level controls for scenes, text blocks, events, force fields, local assets, and exported JSON.

<p align="center">
  <img src="media/editorPanel.gif" alt="Editor panel" width="520">
</p>

You can scroll through your story and the editor will remember your viewport position so you can live edit or refresh the physics.

<p align="center">
  <img src="media/peel_after_reading_spoilerOverview.gif" alt="Peel After Reading technical spoiler overview" width="560">
</p>

The browser stores editor state in `localStorage`, so experiments can survive a refresh. Use the JSON export when you want a durable file you can commit.

## Ship your own scene

**Export** in the editor downloads the scene as a file, or copies a share link that carries the whole scene: whoever opens it gets that exact scene.

You can use PeelType to publish your own non-commercial interactive story, poem, essay, typographic toy, or visual-novel experiment. Please keep attribution to the original framework and link back to this repository.
