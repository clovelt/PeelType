# PeelType

PeelType is an editor and framework for experimental interactive typography.

It treats text like physical material: letters can be peeled, pulled, shaken, tethered, attracted by force fields, constrained into shapes and used as narrative triggers.

It began as the engine for **[Peel After Reading](https://clovelt.github.io/PeelType/tirita.html?tirita)**, a personal interactive story about meeting someone deeply.

Now it has 25+ scenes showcasing some of its potential - the editor is included, so you can remix or make your own scenes and ship them as your own interactive work.

<h1 align="center">
  <a href="https://clovelt.github.io/PeelType/tirita.html">▶️ PLAY HERE (PC/Mobile)</a> / <a href="https://youtu.be/m9ygPuZ19MY">Watch video showcase</a>
</h1>

<p align="center">
  <a href="https://clovelt.github.io/PeelType/tirita.html">
    <img src="docs/media/peel_after_reading_gameplay.gif" alt="PeelType gameplay preview" width="680">
  </a>
</p>

## What Is It For?

- Peel text letter by letter, by word structure, syllable, vowels/consonants, through narrative or triggers...
- Build your own scenes in the browser with a live editor.
- Write rich text with BBCode-style tags for color, size, gradients, shake, float, links, no-peel sections...
- Add force fields, particles, SFX, ambient changes, timed buttons, branching, reveal/hide events, physics objects...
- Import SVG line art and make its strokes peelable, or conjoined as compound objects.
- Constrain paragraphs to shapes or draw custom paths for text.
- Save scene JSON and publish it as a standalone interactive work.

## Visual Mechanics

PeelType has around 30 distinct mechanics built around interacting with text - like the [censor] tag, which lets you obscure text and makes you peel the overlay instead of the letters themselves.

<p align="center">
  <img src="docs/media/censor.gif" alt="Peeling censorship from text" width="560">
</p>

Force fields can pull, repel, orbit, or disturb letters while the player peel them.

<p align="center">
  <img src="docs/media/3_forces.gif" alt="Force fields affecting peelable letters" width="560">
</p>

Letters can move through custom paths, so paragraphs can behave like drawn objects instead of regular lines.

<p align="center">
  <img src="docs/media/3_loop.gif" alt="Looping drawn text path" width="520">
</p>

Motion systems let letters orbit or float, given by triggers or targetting specific blocks.

<p align="center">
  <img src="docs/media/orbit.gif" alt="Orbiting loose letters" width="560">
</p>

Constraints can tether letters and blocks together, making text behave like a connected physical structure.

<p align="center">
  <img src="docs/media/constraints.gif" alt="Constrained peelable text" width="560">
</p>

Selective peel modes can let you peel vowels, consonants, syllables (English & Spanish supported) and punctuation specifically.

<p align="center">
  <img src="docs/media/selective.gif" alt="Selective peel modes" width="560">
</p>

Fade letters ahead to build a specific narrative for your story, or add narrative branching to build your own choose-your-own-adventure games.

<p align="center">
  <img src="docs/media/fade.gif" alt="Meaning shift and fade reveal" width="520">
</p>

Ingrown lines bury text under the page itself — no frame, no interface, only its pores. Rub a line's dark tip to open its pore, pull slowly and go back and forth to reel the rest in; pull too fast and it snaps. Lines snag on word gaps, share a pore with a twin, or drag their neighbours out. Every letter that comes out is part of a strand with PeelType's own letter physics: it hangs from your hand and, when you let go, falls to the floor of the page, where it can be picked up again. Set it up in the editor's **Ingrown lines** section (scene *Ingrown lines*).

Chat bubbles are a block prefab: turn any paragraph into an incoming or outgoing message from the editor's **Chat bubble** section (or add one with **+ Incoming / + Outgoing**). The text stays peelable letters; the bubble, its tail, the time, the read ticks and the reactions are all peelable lines. In the *Chat* scene, peeling a message brings the conversation up.

In *Tapeworm*, a line rises to a sharp crack with a tapeworm of text hidden inside, and short hairs of words grow along the line. Each hair you pluck joins the tapeworm at the crack and lets it lurch further out (with a text of its own, a share of that comes out too), so what hangs in the end is your own remix, in the order you plucked; pluck every hair and it comes down. *Tapeworm* starts empty, so it ends up a little poem made only of what you plucked; *Slugging fibers* lets two phrases out, one tapeworm after the other, with one set of hairs split between them; there, plucking only lets the text out, and a hole in the floor swallows whatever falls in. *Slugging fibers (thick)* is the same with a thicker line, a narrower butt, black ink and twenty hairs; pull its tapeworm hard and let go and it whips the butt (a scream, a second of static snow, and the poem starts over). Set it up in the editor's **Tapeworm** section (tapeworms one after another, curve, hairs and anchor tools, pointy crack, wave, lean and curl per hair, collapse threshold).

In *Telephone mast*, a hill with a telephone mast on it, and silence. The telephone line runs from the mast's crossarm to the right edge of the page, on to the next (unseen) mast, and the line is the poem: it starts at the mast and ends at the edge, the mast (with its hill) standing wherever that makes it fit (js/mast.js). Pull the line hard enough and you rip it off the mast with a snap; it falls from the edge down onto the hill, and a moment later, somewhere, a phone rings. Set it up in the editor's **Telephone mast** section (Scene → Add to the scene), or in `pieceConfig.mast`: text, font size, line width, mast height, sag, how hard it takes to rip, how long before it rings and how many times.

In *Spaghetti*, a kitchen drawn in ink where everything you handle is text, and everything is physical (js/pasta.js, on two general modules: js/letter-world.js, a small-step physics world of letters and links with mass, friction, solid edges, links that tear under force, rigid and soft shape-matched bodies, area-keeping triangles and force-limited hands; and js/text-water.js, water as a shallow-water height field with bubbles). Turn the faucet's handle and the water comes out the way a tap does: barely open it drips one letter at a time, half open it falls in little clumps of letters (they wobble as they fall and split when they hit something hard), fully open it runs as one smooth column of text into the pot; it rises as a line of text that rolls gently, sloshes slowly, when the pot is full rises out at its edge, runs over the rim and along the lip and drops off its end, and the faucet lets go a few drips after you close it. Drag a finger through it and it shoves a bow wave ahead; flick up out of it and you throw some out. Turn the knob (its ring of words changes as it turns) and the water warms up until it boils: bubbles are rings of letters that slowly spread out of one point, spin as they rise and pop at once at the surface; the higher the heat, the more of them and the faster they rise, until at a full boil they fill the water, its surface churns and steam pours off it. A fuller pot takes longer to warm up, and cold water from the tap cools it: pour into a boiling pot and the boil dies down, then builds up again. The pot and the plate can be moved too (they are bodies of the body solver, js/scene-solids.js, as are all shapes placed from the library, jointed ones included): the pot is heavy (heavier still when full, and the water sloshes and spills if you shove it), and the burner only heats it while it sits on it; boiling water slowly steams away. The packet is a loose film you can pick up anywhere, shake or tip to pour out; its easy-rip strip is stitched to both halves, so pulling the tab unzips it row by row from the notch (a firmer pull tears faster) and the end comes off. The spaghetti (rows of text seen through the packet's window) are rigid rods of letters, pale and see-through while raw, the same object inside and out; knock one hard enough, several times, and it snaps in two. In boiling water they slowly turn opaque, go limp and their words change. Grab them by the handful: a touch takes every strand within reach. Then carry them to the plate. Any order works. Hands are only so strong: what you hold follows with a force limit (each material says how hard you can push it: the pot takes both hands), so heavy things lag behind, a swung packet only nudges the pot and nothing can be shoved through a wall. Each material (spaghetti, packet, rip strip, water, pot, plate, faucet, knob) has its own grab range, mass, weight, stiffness, friction and so on (the strip: how hard and how long a row holds before it tears; water: slosh, viscosity, drag, evaporation; spaghetti: how many knocks snap one). Set it up in the editor's **Spaghetti** section (Scene → Add to the scene), or in `pieceConfig.pasta`: in groups: every text (Spanish and English); water and heat (flow, how many letters fill the pot, drips, heat, boiling point and cook times, knob clicks); bubbles and steam (boil strength, how many bubbles and how fast, waves, steam); stream and spill speeds; the world (gravity, hand strength, letter size, line width, parallax, sound); and the materials. Its lettering (font, bold, ink) is the scene's text style. Letters are drawn from a cached sheet like the other canvas games. Portrait screens stack it: a narrower pot on top, the knob and the plate under it, the packet below; phones on their side get the sketch's row with a smaller plate, all on one screen.

In *Staircase* (js/stairs.js, from a sketch), a staircase runs down the page, a handrail, four balusters and twelve steps in ink, and on its wall hang three pictures: each one a few lines of poetry hanging side by side under a nail. Grab a line anywhere and pull: it peels off the wall letter by letter and drops to the floor. Every time a whole line is off, something comes tumbling down the stairs: a suitcase, a box, a sack, a briefcase, a trunk, a hatbox, a backpack, a duffel, each a single ink line and a solid body that knocks on every step. Nothing is ever cleared away: the wall ends up bare, only the nails left, and the foot of the stairs full of baggage, which you can pick up, drag and throw (the heavy pieces only drag). The drawing is the sketch, measured, and scales as one picture; a resize keeps everything where it was (what no longer fits on the page comes down again from above). Set it up in the editor's **Staircase** section (Scene → Add to the scene), or in `pieceConfig.stairs`: the pictures (text, one line per row, ES and EN, and where the nail is), which baggage falls and in what order, its size, weight, grip and push, how far and how fast a line peels, the hand's strength, lettering, line width and sound, and what happens *when* a line is peeled, a piece falls or the wall is bare. The baggage is bodies of the body solver (js/scene-solids.js over js/letter-bodies.js), loaded when the scene mounts.

In *Zipper* (js/zipper.js, from a sketch), two lines of poetry of the same length are printed over each other down the page, so neither can be read, with a zip slider at the bottom. Pull the slider up and the lines part behind it, one to each side, and can be read (it has weight: throw it up or down and it runs on, buzzing over the teeth, and swings when it stops); the opening shows a second text underneath. With the zip fully open the two lines come loose and can be pulled off, letter by letter, until only the hidden text is left. Zip it closed again any time before that. Set it up in the Scene tab, **Zipper** (both lines, the text underneath, how wide it opens).

In *Objects* (js/objects.js), the page is for solid objects: bodies with joints, motors, ropes and controls, falling and leaning on a floor and two walls at the screen's edges. It opens with a playground of them, built with the editor so every part can be picked, changed and deleted: boxes, a ball, a capsule, a pentagon and a star drawn by hand, a pendulum, a plank bridge, a seesaw, a wheel on a motor, a part that slides between two stops, weights on a rope, a link and a spring, and a button that kicks the ball; a page you have changed is never replaced by a newer playground, **Select all** and Delete leave it empty, and **Restart → Back to the original** brings the playground back. A scene made in the draw editor opens in it as it is, with its colours and sounds: drop its `scene.json` (or one of its pictures, a PNG with the scene inside) anywhere on the page, or use **Scene → Object scene → Open a file**. The physics is that editor's engine, ported with its author's permission into ours (js/letter-bodies.js and the js/body-*.js files) and checked against the original build number for number, so its scenes behave here as they do in their own player; and because the bodies are stepped inside the same letter world, they can share a page with letters. A drawing with the *Deformable* part bends with whatever holds its anchors, as in the original: an arm bends at the elbow (js/body-deform.js). A file's scripts run as they do in the original engine, but only after you say yes in a dialog: code that comes inside a file never runs unasked, and a script that hangs the page is turned off again at the next load (js/body-scripts.js). In the editor, **Place → Import a draw scene…** turns a file into a prefab you can put on an Object scene as many times as you like; they all live in one world. The file stays in your browser; the scene only names it. So a scene's JSON opened in another browser shows an empty page and the editor says the file is missing: open the same file there and the scene is back, with every change made to it. *Look* switches between the file's own colours and the page's ink. The scene can be built and changed in the editor's **Objects** tab with the Select tool: **Add → Drawing** draws by hand, and what is drawn is the body: a stroke that ends where it began is a filled shape, any other a brush line; a chosen drawing takes more strokes (**Draw on it**), is rubbed out (**Erase**) and changes its colours. The toolbar's pencil and eraser do the same on this page (D and Shift+E): a stroke on the empty page is a new part, and a drag of the eraser rubs out only what it passes over, the solid outline following what is left (a click takes a whole shape, and so does a drag with *Erase whole shapes* on; the eraser has its own width). A hole rubbed in the middle of a shape shows, but the part is still solid there. **Fill a shape** (B) gives a drawn shape the brush colour, or makes a new shape in an empty space closed in by one part's shapes; **Pick a colour** (C, or Alt-click while drawing or filling) takes the colour of a drawn shape or a filled part; **Merge shapes** (Shift+M) makes the chosen drawn parts one part, and its overlapping shapes of one colour one shape, and says why when it cannot. A right-click, or a finger held down, on the empty page, a part, a corner or a wire opens a menu of what can be done there: add, paste, duplicate, delete, wire, pin, order, colour. A chosen part also shows on the page what its panel holds: a joint's bending range is an arc with dots to drag (smallest, largest, and the whole range), with a ray for each side's angle and a dot to drag onto the part that side should hold; a body has marks for *held in place* and *cannot turn* and for its collision set; the camera frame has dots for its size, its edges switch the walls on and off, and two crosses set what it follows and where in the frame. The same goes for the rest that has a place or a size: a link's shortest and longest length are marks along it, an angle's range is an arc with two arms, a point on a line has its two stops, a motor's speed and direction are an arc arrow at the pin, a force is an arrow with a dot at each end, and a shape inside its part has a dot for its place and an arm to turn it. A part with a button or a sensor shows a dot when it is chosen: drag from it onto the part it should work (start the scene over, put a copy of a scene in the world, push, or change a value while it is held), and drag the wire's end to another part to move it or onto the empty page to take it away. Dropped on a part that has nothing for it yet, the wire's menu lists the values of that part a wire can change, and the one chosen is the one the wire changes while it is on; a wire's own menu aims it at another value. A wire can go to a part inside a copy of a scene. **Show every wire** (toolbar, the empty page's menu, Shift+W) shows all the wires of the page at once. A file's scene can hold copies of another of its scenes: a copy is one part on the page; **Edit its scene** goes inside it and every copy changes with it, **Group parts** (Ctrl/Cmd+G) turns the chosen parts into a scene with one copy in their place, which moves, lines up and snaps as one, and **Ungroup** (Shift+Ctrl/Cmd+G) turns a copy back into plain parts. **Add** also puts a circle, box, capsule, polygon, line, point, pin, link or rope on the page; a part is picked on the page or in the list, then moved, turned, resized or reshaped by its handles, and the panel shows everything it is made of (45 components: bodies, joints, motors, springs, ropes, controls, sensors, sounds, camera), each one editable. Delete, Ctrl+D and the arrow keys work on the chosen part, and every change is one undo step. A dragged part snaps to the edges and middles of other parts, to pins and to the middle of the page, with a guide line (the magnet on the toolbar, Shift+S; Ctrl/Cmd held does the opposite). With several parts chosen, a row of icons (or **Align** in the right-click menu) lines them up or spaces them evenly. Each part can be locked (not picked or dragged on the page) or hidden (not drawn while editing) from its row in the list or the right-click menu; this is remembered in this browser only and changes neither play nor a saved copy. Ctrl/Cmd with the wheel or a pinch zooms the page at the pointer, Space-drag or two fingers move it, and **Fit the page** (Shift+1) puts it back. Changes to an opened file are kept as a small list of differences; the file itself isn't touched. **Save a copy** (beside Open a file) downloads the page's own scene, changes included, as a `scene.json` of the draw editor or as a PNG picture with the scene inside; scenes placed on the page as copies are not included. An empty Object scene is drawn in the page's ink.

**The game.** Some scenes are becoming one game. They sit in their own group (**Game**) at the top of the scene menu and the gallery, all in one look: white page, black ink, bold monospace, thicker lines and a slight sway with the cursor. So far: *Chat* and *Ingrown lines* (copies of the examples in that look) *Slugging fibers (thick)*, whose hard pull now just whips the butt with a grunt, and *Spaghetti*. The half-filled circle in the top bar goes through two-colour schemes (blue, red, yellow, terminal…) for all of them; the first is each scene's own colours (js/game-schemes.js). *One strand* (js/strand.js): two faces in profile share one strand of spaghetti that is a line of poetry; pluck it like a guitar string and they come closer, then a pull-cord with a knob falls from the sky, and pulling it turns the lights out. On the black page a sentence in white is left where the strand hung, and it peels off. *Unknown script* (js/glyph-script.js): sentences in invented alphabets nobody can read, each word one continuous line you can peel off the page. Twelve families of signs (scrawl, loops, runes, hanging, meander, tremor, coils, beads, flags, arches, shards, knots), and a variation number that deals each one a new alphabet; within an alphabet a letter is always the same sign, so it can be learnt. Any paragraph can use it: editor → Text → Modifiers → **Unknown script** (alphabet or random, variation, size, line, wobble, align, New sentence, New alphabet), while the Text field holds what it says; or `block.script`. *Staircase* (js/stairs.js): pictures made of lines of poetry on a staircase wall; every line you peel off sends a piece of baggage tumbling down the stairs, and it all stays at the bottom. Every saved version of a game scene, with a note of what changed, can be played again from [versions.html](https://clovelt.github.io/PeelType/versions.html) (also linked from the gallery).

**todo tipo** (in progress, `todotipo.html`). A second page on the same engine, for small games where everything is text: a game is a few pages, every part on a page is a text, and what happens is said with blocks ("when this text is held, every 0.1 s: say the next word…"). The letters are drawn from the same glyph sheet as the paragraph scenes, set the way a web page sets its own text. Seven games made with it so far, all remakes of pages by the author: `todotipo.html?juego=000000`, `todotipo.html?juego=todo-lo-que-paso`, `todotipo.html?juego=while-inseguirdad` (a page longer than the screen that scrolls and keeps growing, whose lines are plucked like petals: they stretch, come off and fly; type `inseguridad = false` in the browser's console), `todotipo.html?juego=cambiaremos-el-mundo` (a text that hangs like a curtain in front of four windows of text: the pointer going by stirs it, a press takes a letter and carries it, and the cloth follows), `todotipo.html?juego=cuantos-anos` (a story set inside the outline of a house, with things among its words: a thing is taken out with the hand, and goes back if let go inside the house or fades away for good outside it), `todotipo.html?juego=la-vuelta` (a tree drawn with letters, four lines taller every year, and a gum at its foot: a press sends the gum once round the trunk and a little higher, its trail left behind; the page climbs after it, and after the last turn the whole tree is let loose to scroll; the wind, the leaves, a bird and the gum's stretch are made on the spot, with no sound files), `todotipo.html?juego=hay-mucha-distancia` (a sentence the player writes in: at every space, between each two words the page writes how many words of a Spanish word list lie between them; with the caret in one of those numbers, Enter changes the word after it for the one that far down the list) and `todotipo.html?juego=yo` (a name in the middle of a sheet much bigger than the screen, with thirty-six people's names in rings around it, each in a lettering of its own: the keys walk it, a press sends it there, the space bar takes it home, and the window follows; near someone, the name turns, through a jumble of letters, into what that person calls it, in that person's lettering). A page can be longer than the screen, or a sheet bigger than it with a camera the blocks move; its texts can stand one under another like a page's paragraphs, and a text can have a mechanic besides its blocks (`js/tt/mechanics.js`: the plucking, on a small solver for boxes in `js/tt/boxes.js`, the curtain, on a sheet of points in `js/tt/cloth.js`, words taken out with the hand, a trail wound round a picture, a value that follows a sum as a web page's transition does, and a word that turns into another through a jumble of letters). A game can bring families of letters from the web by their stylesheets; a word in a face that joins its letters is set and drawn as one piece, and a bold or a slant the browser makes up for a face that has none is drawn at its own size, as a page draws it. A text can also be set in cells, every letter and space in a cell of its own, in lines made as wide as each other with whole spaces, and its letters can each be put and turned on their own; or set inside an outline, its words filling the shape line by line, measured and drawn as a browser shows a drawing at the size it is seen; or be a picture made of letters, its lines painted by brushes from a list (`js/tt/char-art.js`), each letter in a tone of the picture's palette, set as a browser sets preformatted text. A text can be pressed as a button is (by the keyboard too), or be written in by the player as a page's own editable text is (the blocks read what it says and where the caret is, and may rewrite it); keys can be heard going down and coming up, and asked whether they are down; sums can look words up in a long list kept in a file of its own (`js/tt/word-list.js`, `js/tt/lists/`); and besides tones there is shaped noise: a hiss, or a breath that is held (`js/tt/sound.js`). A finger takes the word it comes nearest, chosen as a browser chooses what a finger presses (`js/tt/finger.js`). Its editor is not there yet. Code in `js/tt/`.

Check out the rest of the examples for much, much more ways you can use interactive text and apply it to your own stories.

## Install

PeelType has no npm dependencies.

```bash
git clone https://github.com/clovelt/PeelType.git
cd PeelType
npm start
```

Open:

```text
http://localhost:4242/
```

To use another port:

```bash
PORT=8080 npm start
```

You can also serve it with any static server:

```bash
python3 -m http.server 8080
```

then open:

```text
http://localhost:8080/tirita.html
```

Opening `tirita.html` directly through `file://` is not recommended because browsers may block ES module imports.

## Local Preview

The included Node server is dependency-free and serves the static app from this folder.

```bash
npm start
```

It also enables a few editor authoring endpoints:

- `GET /api/illustrations` lists local illustration assets for the editor picker.
- `POST /api/illustrations` saves dropped image/SVG assets into `illustrations/`.
- `POST /api/save-poem` saves the active scene's JSON while editing locally, and auto-registers brand-new scenes in `js/poems.json`.
- `POST /api/save-locale` saves locale files while editing locally.
- `POST /api/thumb-save` saves the editor's *Update thumbnail* picture to `thumbs/<scene>.jpg`.

Static hosting works for playback and for editing in browser storage, but saving files back into the project requires the local Node server.

## Using The Editor

Open the demo and use the editor panel to modify the active scene. The editor supports live changes to text, peel modes, colors, gradients, paths, force fields, events, particles, sounds, constraints, illustrations, and branching behavior.

The overview is the fastest way to see the editor's shape: choose a scene, change the paragraph, adjust behavior, then peel directly inside the authoring view.

<p align="center">
  <img src="docs/media/2_editorOverview.gif" alt="Editor overview" width="560">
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
  <img src="docs/media/editorPanel.gif" alt="Editor panel" width="520">
</p>

You can scroll through your story and the editor will remember your viewport position so you can live edit or refresh the physics.

<p align="center">
  <img src="docs/media/peel_after_reading_spoilerOverview.gif" alt="Peel After Reading technical spoiler overview" width="560">
</p>

The browser stores editor state in `localStorage`, so experiments can survive a refresh. Use the JSON export when you want a durable file you can commit.

## Ship Your Own Scene

When you run the local Node server (`npm start`), saving is automatic:

1. Start the local server with `npm start`.
2. Open `http://localhost:4242/tirita.html`.
3. Create or modify a scene in the editor.
4. Press the **Save (↓)** button next to the language selector.
5. The active scene is written to its own file in `js/` (named after the scene id, e.g. `js/my-story.json`). The first time you save a new scene it asks for the scene-selector label (prefilled with the poem's first line) and registers it in `js/poems.json` automatically — the toast confirms the filename and marks it `(new)`. Later saves overwrite the file and leave the label untouched.
6. Add any SVG, PNG, JPG, or GIF assets under `illustrations/`.
7. Test locally, then deploy the folder.

Without the local server (e.g. static hosting or `file://`), the save button is unavailable. Use the manual fallback instead:

1. Export the scene JSON from the editor.
2. Save it as a new file in `js/`, for example `js/my-story.json`.
3. Register it in `js/poems.json` so the app can load it.

You can use PeelType to publish your own non-commercial interactive story, poem, essay, typographic toy, or visual-novel experiment. Please keep attribution to the original framework and link back to this repository.

## Potential

PeelType is especially good for narrative mechanics where the interaction is part of the sentence:

- Peel censorship away instead of peeling the text itself.
- Reveal intrusive thoughts one loose letter at a time.
- Change a sentence's meaning by removing selected words.
- Pull syllables, punctuation, first letters, or vowels.
- Use force fields as metaphors for attraction, repulsion, wind, pressure, or orbit.
- Attach illustrations to words and release them as physics objects.
- Create conditional paths with flags and timed choices.

<p align="center">
  <img src="docs/media/peel_after_reading_gameplay_pt2.gif" alt="Peel After Reading gameplay excerpt" width="560">
</p>

## Hosting

PeelType is a static web app. For GitHub Pages, Netlify, Vercel, Cloudflare Pages, itch.io HTML uploads, or a normal FTP/SFTP host, publish these files and folders:

```text
tirita.html
favicon.svg
css/
docs/media/
fonts/
illustrations/
thumbs/
js/
```

The host must serve JavaScript modules with a JavaScript MIME type, usually `text/javascript` or `application/javascript`.

For GitHub Pages, the demo URL for this repository is:

```text
https://clovelt.github.io/PeelType/tirita.html
```

If a static host caches aggressively, bump the version near the top of `tirita.html`:

```html
var PEELTYPE_MAIN = './js/main.js?v=45';
```

That one number versions every module: `main.js` passes it on to its imports, and an import map
sends the modules' own imports (`./audio.js`, `./layout.js`, …) to the same `?v=` URLs, so each
module is downloaded once. A new module that other modules import should be added to the
`shared` list there; one left out still works, it just downloads twice.

## Project Structure

```text
tirita.html              Main app entry point
server.js                Dependency-free local authoring server
css/style.css            Runtime and editor styles
fonts/                   Bundled local EB Garamond files
illustrations/           SVG and image assets used by scenes
thumbs/                  Pre-rendered scene preview thumbnails (generated)
js/main.js               App bootstrap and orchestration
js/editor.js             Runtime editor UI
js/editor-ux.js          Editor helpers: peel-mode pictures, search, on-page picking and handles, undo steps, templates, peel preview
js/editor-settings.js    Editor settings window, themes, icons, custom dropdowns, keyboard shortcuts, command palette
js/editor-tools.js       Editor tools: several paragraphs at once, section copy/paste, styles, paragraph list, snapping, peel order, events as sentences and timeline, problems, help mode, dice, notes, phone preview, Export (share link, backup, recover, record, thumbnail)
js/editor-i18n.js        The editor in Spanish
js/peel-after-reading.json
js/poems.json            Story manifest
js/scenes.js             Example scenes and experiments
js/locales/              Localized story text
js/vendor/geometry.js    Local SVG geometry helpers
js/vendor/vue.js, tweeq*.js  Bundled libraries of the editor's colour picker (credits below)
docs/media/              README GIFs
```

## License

This project is released under the **Creative Commons Attribution-NonCommercial 4.0 International License**.

You may share and adapt the work for non-commercial purposes as long as you give appropriate credit. Commercial use is not allowed without explicit permission.

See [LICENSE](LICENSE) for the full license text.

## Credits

Created by **[Gustavo Chico](https://gustavochico.com/)**.

The censorship-peeling and meaning-shift interaction ideas came from [StuffedWombat](stuffedwomb.at).

Bundled libraries of the editor's colour picker, both MIT licensed (the notice is at the top of each file):

- [Vue](https://vuejs.org/) 3.5.48, © Yuxi (Evan) You and Vue contributors.
- [Tweeq](https://github.com/baku89/tweeq) 0.2.1, © Baku Hashimoto, changed only so that it asks no outside server.

Please credit the framework if you fork it, remix it, or publish a piece made with it, and [send it to me](https://gustavochico.com/) if you'd like. I would love to see what you make.
