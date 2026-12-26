# Prefab document schema (v1)

The format agreed in `docs/prefabs-proposal.md`, step 2. Written for the sessions that build on it
(Spaghetti: the kitchen and the body/liquid components; Editor UX: the editor side). The shape is
the draw editor's scene document (read from its saved `scene.json` files and its engine bundle;
we have its author's permission to remix). Where a component means the same thing as his, it has his name and
his props. What his engine has no equivalent for (liquid, film, strands, tearing, text, heat) are our
own components.

**The reader is `js/world-doc.js`** (pure functions, no DOM). It covers:
- `pickLayout` and `stageFit`: the stage rules, matching `pasta.js resize()` on 3000 random screen sizes;
- `resolveWorld`: the flat entity list, with instances unfolded and overrides merged at any depth, materials and texts resolved, and connections checked against `exposed`;
- `runConnections` / `applyMap`;
- `validateWorld`: it catches numbers saved as strings, bad ids and unknown layouts.
- `mergeWorld(base, patch)`: the editor's edits stored as a partial document over a generated one. Objects merge deeply, arrays and values replace, and `null` deletes a key (right-click reset).
- `instanceBounds(doc, path, layout)`: the sketch-unit box of an entity or everything inside an instance, so the editor and the games measure objects the same way.

A game imports it and builds its bodies from `resolveWorld(...).entities`. When a module first imports it, add `'world-doc'` to the `shared` list in `tirita.html` and bump `PEELTYPE_MAIN`.

Nothing else here is built yet. Step 3 (knob + burner, pixel-identical in all three layouts) is the test
of this document: change the schema where the port shows it is wrong, and note the change in §10.

---

## 1. Conventions

| | |
|---|---|
| **Ids** | Readable, `[a-z0-9_-]+` (`pot`, `water`, `knob`). Unique within their scene. Never UUIDs. |
| **Paths** | An entity inside an instance is named by the path from the outside: `stove/knob`, `kitchen/stove/knob`. The separator is `/`. |
| **Units** | **Sketch units.** The root scene's `stage.sketch` says how big its drawing is (Spaghetti: 2025 × 1073, today's `pasta.js` sketch pixels). Every position, length and radius in the document is in these units. The stage maps them to the screen (§3). Pixels are never stored. |
| **Axes** | x to the right, y **down**, the same as the canvas and PeelType's blocks. |
| **Angles** | **Degrees**, as in the draw engine's `pinJoint`/`bend` and PeelType's block `angle`. The engine converts. |
| **Points** | `[x, y]` pairs in arrays (compact, as in `pasta.js`). Single points in props may also be `{x, y}` (the draw engine's form); readers accept both. |
| **Texts** | Wherever the user sees text: `{ "es": …, "en": … }`, or a plain string used for both. A list is an array, or one string with a line per item. The game picks with today's `pick(raw, key, lang)` rule. |
| **Numbers** | Real JSON numbers, never strings. Every number has a default and a clamp range in the code that reads it (`normalize…`); a missing or invalid value falls back to the default. |
| **Geometry is local** | Every point, zone or radius inside a component (`heater.zone`, `source.at`, `control.r`, stroke points) is in its entity's own frame. The game maps it with the entity's resolved matrix: `matApply(e.m, x, y)`. So instance placement, rotation and per-layout scale reach it without numbers copied by hand. |
| **Order** | `order` (draw order, larger draws later) on `drawing` and `instance`, as in draw scene files. |

## 2. The document

```jsonc
{
  "format": 1,                  // this schema's version
  "id": "game-spaghetti",
  "name": { "es": "Espaguetis", "en": "Spaghetti" },
  "rev": 1,                     // bumped whenever the bundled copy changes (see §8)
  "root": "kitchen",            // the scene that is the page
  "scenes":  { "<id>": Scene },  // the page and every prefab it uses
  "assets":  { "<id>": Asset },  // drawings and materials (sounds later)
  "settings": {}                // reserved, as in the draw document
}
```

The draw document's top-level keys are `id, name, updatedAt, version, scenes, root, assets, sounds, audioEvents,
settings, scripts…`. We keep the same keys for the same things and add `format` and `rev`.

**Where it lives:** `pieceConfig.world`, scene-level like `pieceConfig.tapeworm`. A page's document
carries copies of the prefabs it uses (§8), so a scene is self-contained: the JSON button, History,
undo and shared links keep working unchanged.

## 3. Scenes

Every scene is a prefab. The root scene is also the page, and only the root scene has a `stage`.

```jsonc
"kitchen": {
  "name": { "es": "Cocina", "en": "Kitchen" },
  "rev": 1,
  "stage": Stage,                    // root only
  "entities": { "<id>": Entity },
  "connections": [ Connection ],     // §6
  "exposed": [ Exposed ]             // §7
}
```

### Stage (root scene only)

How sketch units reach the screen, and which layout a screen gets. These are today's numbers in
`pasta.js resize()`, written down instead of hard-coded:

```jsonc
"stage": {
  "sketch": [2025, 1073],
  "layouts": {                         // each layout frames part of the sketch (x0, y0, x1, y1)
    "wide": { "span": [20, 125, 1790, 990] },
    "tall": { "span": [560, 125, 1330, 1380] },
    "low":  { "span": [170, 125, 2010, 990] }
  },
  "pick": [                            // first rule that matches wins; the last one has no "when"
    { "layout": "tall", "when": { "maxAspect": 0.85 } },              // W < VH × 0.85
    { "layout": "low",  "when": { "maxHeight": 520, "minAspect": 1.5 } },
    { "layout": "wide" }
  ],
  "fit": { "margin": [0.96, 0.94], "alignY": 0.45 },  // k = min(W·0.96 / spanW, VH·0.94 / spanH)
  // fit.mode: "contain" (default, the whole span shows) | "cover" (fills the screen, crops) | "height" | "width"
  "text": { "size": 13, "mul": 1.15, "min": 0.75 },   // letter px = size × max(min, mul × k)
  "line": { "width": 1.2 }                             // ink line px = width × k
}
```

- `aspect` is W / VH, and `maxHeight` is VH in CSS px.
- `k` is sketch units → CSS px.
- The text and line rules are the house scaling rule (skill §4.3) with Spaghetti's constants. Another game writes its own.
- Font family, bold and ink are **not** in the stage. Under the accepted proposal they are the scene-wide text style in the Page section. The stage only scales.

## 4. Entities and components

```jsonc
"pot": {
  "name": { "es": "Olla", "en": "Pot" },   // optional; what the editor shows
  "components": { "<name>": { …props } }
}
```

An entity is whatever its components say. There is no `kind` field.

### 4.1 Components with the draw engine's names and meaning

| Component | Props | Notes |
|---|---|---|
| `transform` | `pos {x,y}`, `rotation` (deg), `scale` (number or `{x,y}`) | Local to the scene. `{x,y}` scale is ours: `pasta.js` narrows the pot to 0.82 in `tall`. |
| `drawing` | `asset`, `order` | The asset is a `drawing` (§5.1). |
| `instance` | `scene`, `at {x,y}`, `rotation`, `scale`, `order`, `overrides`, `layouts` | §4.3. `scale` and `layouts` are ours. |
| `pinJoint` | `parts: [{body, at, angle}, {body, at, angle}]`, `softness`, `damping`, `turnFriction`, `slideFriction` | Two bodies pinned at a point each. Reserved until a prefab needs one; no kitchen object does today. |
| `bend` | `joint`, `a`, `b`, `limit`, `min`, `max`, `offset`, `mode`, `softness`, `damping` | Angle limit and spring on a pinJoint. Reserved, as above. |
| `inputMapping` | `drives: [{component, prop, off, on, travel, speed}]` | Read only when importing draw scene files. Ours is `control` (§4.2). |
| `polygonCollider`, `physicsBody`, `collision`, `group`, `collisionGroup`, `boundary`, `viewport`, `collisionSound` | as in his files | Accepted on import only. The importer turns them into our bodies and material overrides (§9). |

### 4.2 Our components

Bodies are built by `js/letter-world.js`, water by `js/text-water.js`. A component names a shape
(a `drawing` asset, or one stroke of it) and a material; the numbers that make it feel like
something come from the material (§5.2). No setting lives in two places.

| Component | Props | Built as |
|---|---|---|
| `material` | `asset`, `overrides {field: value}` | Which material this entity is made of. Every body component reads its numbers from here. |
| `rigidShell` | `stroke` (index into its drawing) or `points` (its own closed outline, when the collider isn't the drawing: draw-scene bodies), `solid: "both" | "none"` (`none`: passes through other bodies, still rests on floors: draw-scene bodies without a collision), `fixed` (doesn't move), `lockRotation`, `layer` | A letter-world group with `k = 1` and `edge` links: pot and plate. Solid both ways, so contents push the container and the container pushes back. |
| `softFilm` | `length`, `height` (the smallest box, sketch units), `anchor: "left" \| "centre"` (where the entity's origin sits on its bottom edge), `solidEdges: ["top","bottom","ends"]` | A triangle mesh that keeps its area: the packet's film. It grows to fit its strands and the strip's letters, which is why it's a box, not a stroke. |
| `strand` | `text` (slot), `count`, `state: "raw"` | A rod of letters, one strand per text line: spaghetti. Stiffness, snap and cooking come from the material. |
| `tearSeam` | `between: [entityA, entityB]`, `along` (stroke index), `text` (slot) | A strip stitched to both sides; it tears with the material's `tear`/`toughness`: the packet's easy-rip strip. |
| `container` | `inside` (stroke index; the open polyline whose inside holds things), `rim` | What liquid and floating things are "in". Requires a `rigidShell` on the same entity. |
| `liquid` | `container` (entity), `text`, `surfaceText`, `bubbleText` (slots), `fillLetters`, `fullAt`, `cols`, `spread`, `heatTime`, `boilAt`; boil and surface: `boilOver`, `bubbleGrow`, `bubblePop`, `bubbleRise`, `bubbleRate`, `bubbleRoom`, `steam`, `steamLife`, `waves`, `waveSpeed`, `spillSpeed` | The text-water height field inside the container's shape, in the container's frame. Output props: `level`, `temp`, `boiling`. Flow, slosh and viscosity come from its material. |
| `heater` | `zone: [x0, x1, y]` (local), `heat` (0–1, input) | Heats whatever `container` sits in its zone (an overlap test each tick). Proximity, not a connection. The burner shares a frame with the pot's resting place (§10, the hob), so a layout that narrows the pot narrows the zone too. |
| `source` | `at {x,y}` (the spout), `emits: "liquid" \| "letters"`, `text` (slot), `rate` (input, 0–1), `flow`, `streamSpeed` (how fast a full-open stream falls, × flow), `drips` | The faucet's stream. Drips, clumps or a stream already follow `rate`. |
| `control` | `kind: "dial" \| "lever" \| "slider" \| "press"` (press: 1 while held, eased at `speed`; `range` is what it drives from 0 to 1, from the draw engine's input mappings), `r` (dial), `steps` (number, or derived from `texts`), `texts` (slot: one text per step), `clicks` (detents over the full turn, the sound; default = `steps`. The knob has 3 texts and 12 clicks), lever: `hub {x,y}`, `w`, `h` (the box around the hub the hand grabs), `squeeze: { stroke, points: [i…], by }` (those points of that stroke move toward the hub by `by × value`); `value` (output, 0–1) | Turned or dragged by the hand; its value goes out through connections. The knob is a `dial` whose ring is its step texts. |
| `cookable` | `time` (s at full boil), `from: "raw"`, `to: "cooked"` | Swaps the strand's text list and material state when cooked. Output prop: `done` (0–1). |
| `floor` | (none) | A one-way floor across the whole screen at the entity's height, not drawn: a counter. |
| `text` | `slots: { "<name>": Text \| [Text] }` | The entity's texts. Other components refer to them by slot name (`"text": "raw"`). Letters made from them are real letters in the world. |

**Output and input props** are what connections read and write: `control.value`, `liquid.level`,
`liquid.temp`, `liquid.boiling`, `cookable.done` are outputs; `heater.heat` and `source.rate` are
inputs. A new component lists its own in its row above.

**Hand strength** is not on any entity. It is the scene's (`HAND` today; the proposal puts it in
the scene panel). Materials keep `hand`, the multiplier for how many hands an object takes.

### 4.3 Instances

```jsonc
"stove": {
  "components": {
    "instance": {
      "scene": "stove",                     // a scene in this document
      "at": { "x": 767, "y": 930 },         // wide (the default)
      "rotation": 0,
      "scale": 1,
      "order": 2000,
      "layouts": {                          // only what differs; missing fields fall back to the default
        "low":  { "scale": { "x": 0.74, "y": 0.9 } },
        "tall": { "at": { "x": 1115, "y": 964 }, "hidden": false }
      },
      "overrides": {                        // the draw engine's form: path → component → props (merged per component)
        "knob": { "control": { "r": 38 } }
      }
    }
  }
}
```

- **Layouts:** `layouts.<name>` takes `at`, `rotation`, `scale`, `order` and `hidden`, and may also take `overrides`, merged over the instance's own. Layout names are the stage's (`wide`, `tall`, `low`). There is no per-layout copy of a scene.
- **Hidden:** `instance.hidden` is the default for every layout, and `layouts.<name>.hidden` overrides it. A counter that only exists on upright phones is `hidden: true` with `layouts.tall.hidden: false`.
- **Overrides:** keyed by path inside the instance, any depth (`"stove/knob"` from two levels up). Any prop of any inner component can be overridden. Only exposed props appear in the instance's panel (§7).
- **Merge order** for an inner entity's component: prefab value → overrides of the instance nearest the entity → overrides further out → the current layout's overrides at each level. The draw engine merges the same way (`Object.assign` per component, outer last).

## 5. Assets

### 5.1 `drawing`: ink strokes, never fills

```jsonc
"pot-shape": {
  "kind": "drawing",
  "content": {
    "strokes": [
      { "points": [[592,462],[640,458],[660,830],[1240,840],[1247,460],[1292,460]], "closed": false }
    ]
  }
}
```

- A stroke is either `{ "points": [[x,y]…], "closed"? }` or `{ "ellipse": [cx, cy, rx, ry] }` (the plate). `strokePoints(stroke, n)` in the reader samples either as points.
- Each stroke is one single ink line, drawn with the stage's line width in the scene's ink. There are no colours, no fills and no widths per stroke. That's the house style; another weight would need a request from the user first.
- Points are in the prefab's local sketch units.
- Components refer to strokes by index (`"stroke": 0`).
- Draw-scene drawings are `content.layers[].faces[]`: filled RGBA polygons. The importer turns each face's outline into a closed stroke and drops the colour.

### 5.2 `material`

```jsonc
"steel": {
  "kind": "material",
  "name": { "es": "Olla", "en": "Pot" },
  "values": { "grab": 1.2, "hand": 1.8, "mass": 200, "friction": 0.3 }
}
```

- The fields, their ranges and their one-sentence help are today's `PASTA_MATERIALS` / `PASTA_MATERIAL_FIELDS`. They move to a shared `js/materials.js` and keep the same names and meanings.
- A material lists only the fields that apply to it. The material editor shows exactly those.
- An entity's `material.overrides` changes fields for that entity only.
- The built-in materials are spaghetti, packet, strip, water, pot, plate, faucet and knob, as today.

## 6. Connections

The draw engine's form, unchanged, plus an optional `map`:

```jsonc
"connections": [
  {
    "from": { "entity": "knob",   "component": "control", "prop": "value" },
    "to":   { "entity": "burner", "component": "heater",  "prop": "heat" },
    "map":  { "in": [0, 1], "out": [0, 1], "curve": "linear" }   // optional
  }
]
```

- `entity` is a path, so a connection can reach into an instance. It may only reach props that the instance's prefab lists in `exposed`.
- `map`: clamp to `in`, rescale to `out`. `curve` is `linear` (the default), `ease`, or `steps` (with `n`).
- Connections run once per tick, after controls read the hand and before bodies step. A prop driven by a connection is not also set from the panel.
- Proximity (a burner heats what sits on it, water holds up what floats) is the component's own behaviour, never a connection.

## 7. Exposed

What an instance shows outward: its panel, and what outer connections may reach.

```jsonc
"exposed": [
  { "path": "knob", "component": "control", "prop": "value",
    "label": { "es": "Fuego", "en": "Heat" }, "help": { "es": "…", "en": "…" } },
  { "path": "packet", "component": "text", "prop": "slots.stripText", "label": { "es": "Tira", "en": "Strip" } }
]
```

- The draw engine's `exposed` lists entities (bodies, links, angles). Ours lists props, because what the user sets is a value or a text, not a body.
- Every entry needs a `label` and a one-sentence `help`, the same as every editor field (`data-help`).
- Right-click on an exposed field removes the override, so it shows the prefab's value again.

## 8. Library, copies and revisions

- **Built-in prefabs** ship as a library document (`js/prefabs.js`, like `scenes.js`). The user's own prefabs go in localStorage (`tirita.prefabs`).
- **Placing a prefab copies its scene into the page's document**, with `"from": { "library": "builtin", "scene": "pot", "rev": 3 }`. So a scene never breaks when a library changes, and an exported JSON works anywhere.
- **Updates:** when a library prefab's `rev` is newer than a copy's `from.rev`, the editor offers the update, the same as the "newer original" banner. Updating replaces the copied scene and keeps every instance's overrides and layouts. Nothing updates silently.
- **Bundled scenes** (Spaghetti) bump the document `rev` when their preset changes. `loadPieceConfig` and `loadScene` replace a stored copy whose `world.rev` differs, and back it up to History first: the same rule as today's `rev` / `presetRev` checks.
- **"Save as prefab"** copies an instance's scene, with its overrides baked in, into the user's library at `rev: 1`.

## 8b. Runtime rules (from the step 3 port)

- **Build starts every clock and counter at zero:** tick count, wave clock, drop numbers. Otherwise the same seed gives different pictures, depending on how long the scene ran before the restart.
- **Every ported game keeps the test hooks on its `debug` object:**
  - `pause()` stops the loop;
  - `step(n)` runs exactly n fixed ticks, then draws once;
  - `set({...})` sets control values (`open`, `heat`…);
  - `resume()` restarts the loop.

  Pixel tests use these instead of real time. The loop's time accumulator otherwise decides how many ticks a frame gets.
- **Seeding is done by the test, not the site.** It injects a seeded `Math.random` with `Page.addScriptToEvaluateOnNewDocument` before load.
- **Particles are reached through the world's handles** (indices from `world.add`, links and groups by index). Never through particle objects or arrays that alias storage. That keeps a later switch to typed-array particles invisible to components.

## 9. Scenes from the draw editor: kept as they are (`scene.draw`)

A scene file from his editor isn't converted. It's brought to his newest layout (version 46) and kept whole inside one of our scenes as a **draw scene**. Ports of his engine read it there, so it behaves as it does on his own page.

**A draw scene** is a scene with `draw`:

```
draw: {
  version, root, scenes, settings,     his document: entities and components in his layout, metres, y up, degrees
  box: [x0, y0, x1, y1],               the part of his world the scene shows (his viewport), in metres
  unit,                                sketch units per metre
  view: { mode, background }           how his frame meets the screen, and what it is painted on
}
```

- `drawFrame(draw)` maps his metres to the scene's sketch units: x → (x − x0)·unit, y → (y1 − y)·unit.
- `resolveWorld` gives one entry per draw scene: `{ path: '…/@draw', draw, m }`.
- **Light form.** A file is hundreds of KB, and the settings are copied on every undo step. So a scene opened from a file names it instead: `draw: { src: { store } | { url }, box, unit, view, outline, bodies }`. The content is read when the page builds (`js/draw-store.js`: IndexedDB in this browser, or a file beside the page). `outline` is a thin picture of it for the editor's handles. A file the store does not hold (the settings opened in another browser) leaves the page empty and the edits untouched in the settings; the Object scene panel says so, and opening the same file again (same content, same key) keeps `world`, so the edits are back on it. Another file starts clean.
- **Edits** are a patch beside the file, never a changed file: `draw.patch = { entities: { id: { id, components } }, removed: [id, …], settings: { … }, assets: { id: asset }, removedAssets: [id, …] }` (`js/draw-edits.js`). An entity in `entities` replaces the file's whole entity of that id, or is a new one. `removed` lists the file's entities that were deleted. `settings` holds the scene settings that changed (gravity). When the page builds, the patch is laid over the file and the result is tidied as his loader does: defaults filled in, references to parts that are gone cleared, a link that lost an end removed.

- **Assets in the patch.** `draw.patch.assets = { id: asset }` holds the assets added or changed, whole; `draw.patch.removedAssets = [id, …]` lists the file's own that were deleted. `applyDrawPatch(entities, settings, patch, assets)` gives the merged `assets` back (`applyAssets` for them alone), and that is what `host.load` gets. They are changed with `patchSetAsset`, `patchRemoveAsset`, `patchRestoreAsset`; `patchAssetState` says `'new' | 'edited' | 'removed' | ''`. A scene kept inline (a prefab) has the document's assets as its own.
- **No bytes in the patch.** The settings are kept in localStorage and copied on every undo step. A sound added in the editor is `{ kind: 'sound', content: { name, type, store } }`: `store` is the key (`s` + 18 hex digits of the SHA-256 of the bytes) of a row `{ key, name, type, saved, bytes }` in the same IndexedDB store (`saveSound`, `loadSound`, `soundBytes`). His own sounds keep `content.data` (base64), and the player takes either, so an exporter inlines a sound by putting `data` in the place of `store`. Bytes that are not in this browser play nothing; the editor says so beside the sound, and adding the same file again brings it back (same content, same key).
- **Sounds in the editor** (Objects tab, under Scene): the scene's audio events (`{ kind: 'audioEvent', content: { name, clips, volume, volumeRange, rate, rateRange } }`), each with play, rename, volume (dB), pitch (rate) and their ranges (of the 0–1 loudness slider; octaves), and remove. "Add sound…" makes a sound per file and one event holding them. A component property marked `asset: 'audioEvent'` in `js/draw-components.js` (`soundPlayer.asset`, `collisionSound.asset`) is chosen from that list by name.

**Drawing by hand** (Add → Drawing; `js/draw-pen.js`): a stroke that ends within 18 px (or two brush widths) of its start, or runs a little past it, is a closed shape and is its own outline; any other is the outline of a brush line, with round ends and joins (further contours are holes). It becomes a part like his: `transform` at the middle, `drawing` with a new asset in the patch (one layer, one face), `graphic` above what is there, `polygon` (the face's outer ring in at most about 32 points, or its hull where that would cross itself), `dynamicBody`, `collision`. **Draw on it** appends a face, and a contour to `polygon.starts`; **Erase** by a click, or by a drag with *whole shapes* on, removes whole faces, and a collider contour only when it is exactly the one worked out from that face, so a hand-made collider stays. A plain drag of the eraser rubs out what it passes over (`js/draw-cut.js`: the eraser's path, as wide as it is, is cut out of each face it reaches): the face is replaced by its pieces, which keep its colour; a brush line's `spine` is kept only for a piece that is still the line at its full width; a face's own collider contour is made again from the pieces' outer rings, and a contour made by hand is cut the same way. So a notch or a cut through is solid as it looks, and a hole in the middle of a face is hollow for the physics too (see **Paint**: the solid is cut round it). When nothing is left the part goes. **Fill a shape** gives the face under the click the brush colour, or, in an empty space closed in by one part's faces, adds a face of that colour under them, reaching a pixel under its walls, and one more collider contour when the part collides as a polygon; **Pick a colour** reads the colour of the topmost face or filled shape at the click from the scene. **Merge shapes** makes the chosen drawn parts one part: their faces and contours are moved into the frame of the one that stays (the one with components of its own, otherwise the topmost), faces of one colour that overlap become one face where the lowest of them was, and joints (by their ends), pushes and a camera's follow that pointed at a part that went point at the one that stays, at the same places; it refuses, with the reason, when something would be lost (a sensor, rope or line among them, components of their own on more than one, bodies not set up alike, a joint between two of them, a wire or a copy's change aimed at one). A file's asset is changed in the patch, and a drawing two parts show is copied before one of them changes. A drawing made in the editor that no part shows any more leaves the patch. A brush line's face also keeps `spine`, the line the hand drew (points in the part's frame): it is ours, not in his layout, and his editor leaves it alone; with the look `ink` the page draws the spine, one stroke, where it would draw the outline of the line, two.

**Paint** (the Brush tool; `js/draw-pen.js`): a stroke of the brush is the outline the freehand library gives for the pointer's path (a curve through the middles of its edges, kept within 0.45 px at zoom 1), joined into plain rings. It is a face like any other, with `paint: true` (ours; his editor leaves it alone) and no `spine`. It goes onto the first drawn part it touched (same colour: touching is enough, and the faces of that colour it overlaps become one with it, unless another colour lies over them; another colour: it must overlap, and goes on top), else it makes a part. A locked or hidden part is not painted on. `paint: true` marks **mass** (a hole rubbed, or drawn as a ring, sets it too): the part's `polygon` is kept as the union of what was solid and what was added or left, its contours are cut through every hole into outlines without holes (`massSolids`; the engine's contours have none), each of at most 128 points (past that it is coarser, never a hull), a hole under about 8 px across is filled in, and such a part shows no corner handles. Settings are kept for the tab (`sessionStorage` `tirita.drawPaint`).

**Wiring** (Select; `js/draw-wire.js`, `js/draw-edit.js`): a wire is a part’s id in a field of the part it works. A button (`onPress`) or a `sensor` gives one out; `restart.source` and `instantiator.source` take its event (on press, on enter), `forceOnPress.source` and `inputMapping.drives[].source` its state (is pressed, is inside). A part with both gives what its first such component says. The selected source has an open dot under it: drag it onto a part. With several fields the menu asks which; with none it lists the values of the part that a drive can change (the engine's table, `PROPS` in `js/body-systems.js`, as far as the catalogue names them), by component, and the components that can be added, already wired. Choosing a value makes the drive aimed at it, resting at what the value is now. Input mapping chosen on its own leaves the value to the panel (a new drive on a part with `bend` then drives `bend.offset`). A wire’s menu aims its drive at another value. A wire shows while either end is selected, with a dot at the working end: drag it to move the wire, or onto the empty page to take it away. **Show every wire** (toolbar, the empty page’s menu, Shift+W; kept for the tab) shows them all.

**Into a copy**: a wire dropped on a part inside a copy is written in that copy’s `instance.overrides[member]` (only what differs from the scene; a drive list is written whole). The loader reads a name in an override as a part of the member’s own scene when that scene has it, and as it stands otherwise. So an override can name only a part of the page’s own scene (there is no wiring into a copy while a scene is being edited), and a button or sensor whose name the member’s scene also uses is renamed, everywhere it is named, when it is wired in. Deleting, duplicating, grouping and taking apart keep these names true; a wired copy cannot be grouped. Each is one undo step. The panel lists only buttons and sensors (or none) for these fields.

**Scenes inside a scene** (Select; `js/draw-scenes.js`). A document's other scenes are shown by `instance` parts (`{ scene, at, rotation, overrides }`, metres and degrees) and put into the world by `instantiator`. As the page runs, each copy's parts are entities `instance/member`; the editor folds them back into their instance part, which is picked, moved, turned, copied and deleted whole. **Edit its scene** (panel, menu, double click) edits that scene's own parts on that copy, and every copy shows the change; the panel says where you are, and Back out or Escape with nothing chosen leaves. **Group parts** (**Make a scene of these** with one part chosen) moves the chosen parts, with the joints among them, into a new scene and puts one instance in their place; a joint, wire or group that runs to a part that stays stops it. **Ungroup** puts plain copies of the scene's parts where the copy stood. The scene fields of `instance` and `instantiator` are lists of the scenes by name, and the name is edited under them. In the patch, `scenes: { sceneId: { new, name, entities, removed, exposed } }` holds what changed in the other scenes and whole new ones (same meaning as the root's `entities` and `removed`), and `unfold: true` says the copies are made again from the scenes as edited, by the loader's own code (`applyDrawPatch(..., { scenes, root, scripts })` returns every scene as it runs). A patch without them is laid over the file's copies as before; parts of a copy that such a patch changed one by one (`instance/member` in `entities` or `removed`) are still applied, and travel with their copy. In his files `scene.exposed` is a list of entity ids (parts his editor lets you pick from outside a copy, and named ones the game can reach), not values; a copy's own values are `instance.overrides = { member: { component: { prop: value } } }`, which are kept and played. They are written here by a wire into a copy, and by the panel: with a copy chosen, **Parts of this copy** (or **Pick on the page**) shows one of its parts, and what is changed there is written in that copy's `overrides` (only what differs from the scene; a component the scene's part does not have is written whole). **Changes in this copy** lists each such value with the scene's beside it; **Reset** takes it out of the copy, **Apply to the scene** makes it the scene's own (not a value that names a part outside the scene), **Reset all** empties `overrides`. A copy cannot take away a component or a part its scene gives, and what a copy says about a part goes when that part is deleted inside the scene. **Scenes** (panel) lists the file's other scenes with where each is used; one that nothing reached from the page names is **unused** and can be deleted, alone or all at once: its parts go, with the copies of it that other unused scenes hold and the drawings and sounds nothing else names, and the patch lists it in `removedScenes: [sceneId, …]` when it is one of the file's own (`sceneUse`, `deleteScenes`, `copyChanges`, `editMember`, `resetMember`, `applyToScene`, `dropLeftovers`).

**Locked and hidden parts** (the lock and the eye of the parts list; `js/draw-marks.js`). A matter of editing only: play and a reader's page show and work every part. They are part of the scene: `<config>.objects.marks = { sceneId: { locked: [id, …], hidden: [id, …] } }`, `sceneId` being the draw scene, beside `source`, `look` and `world`. Not in the patch, because the patch builds the scene again and these change nothing that runs; in the settings, so each change is one undo step, a reload keeps it, and the scene's JSON and links carry it. No `marks` there means what the opened file says (below). A new or deleted part has none; a part grouped into a scene or ungrouped keeps its own, and what held a whole copy holds each part it becomes. Another file opened as the page drops them. Before this they were kept by the browser alone (`tirita.partsMarks`): the editor moves those into the settings the first time it opens their scene.

**Saving a copy** (Object scene → Scene file → Save a copy; `js/draw-export.js`): the page's own scene as a file of his again, a `scene.json` or a PNG of the page as drawn with the same JSON in a `vmDc` chunk (raw deflate). It is his layout at version 46 with the patch already applied: entities, settings and assets as they run, the file's `name`, `id`, scripts and sound lists kept, sounds added in the editor inlined as `content.data` (a missing one stops the save), and one thing of ours, only when a part is locked or hidden: a top-level `tirita: { marks }` (as above), which the original player passes over and which opening the copy here reads back. Scenes placed on the page as prefab copies are not in it. The members of his own `instance` entities are left out (his loader makes them again), unless one was edited or deleted: then they are all written as plain entities, `instance.member`, so the file plays what the page shows. Saving changes nothing.

**The modules** (each checked against his engine, see below):

| file | what |
|---|---|
| `js/draw-upgrade.js` | his file upgrades (versions 25–46), defaults, instances unfolded |
| `js/draw-import.js` | `importDrawDoc(json, { height })` → a prefab document whose root is a draw scene; `drawStub` → its light form |
| `js/body-shapes.js` | collider shapes: convex pieces, centre of mass, inertia |
| `js/body-physics.js` | his scene → the solver's bodies and joints each tick, and the result written back |
| `js/letter-bodies.js` | his solver: rigid bodies, joints, contacts |
| `js/body-systems.js` | his other 17 systems: controls, dragging, forces, sensors, sound, camera |
| `js/body-host.js` | the glue: one body world per page, his camera, drawing, his sound player |
| `js/objects.js` | the Object scene: a page that is a draw scene |

**One engine.** The bodies are stepped inside the letter world's substeps (`world.bodyTick` in `js/letter-world.js`). They push, and are pushed by, letters, solid links and the scenery. All of a page's draw scenes share one body world: the page's own scene keeps its frame (camera, walls at the screen's edges); a scene placed on a page is an object there and loses them.

**Editing** (editor → Objects tab, Select tool; the scene is frozen at its start while it is edited):
- `js/draw-components.js` is the catalogue of his 45 components: label, group, each property's kind, range and unit (made from his engine's own registry).
- `js/draw-inspector.js` draws the list of parts and, for the chosen part, every component with a field for each property; components are added and removed there.
- `js/draw-edit.js` is the page's own tools: pick, move, turn, resize, drag corners, Add (circle, box, capsule, polygon, line, point, pin, link, rope), Delete, Ctrl+D, arrow keys. A pin dropped on two bodies joins them; on one, pins it to the world; deleting a pinned body leaves the pin where it was. The ends of a link, an angle or a point-on-line are dots: dragged onto another part they join that one instead; a link's end let go on its own body is anchored at that spot, and a link held at its placed length takes the new length. With a finger or a pen, the nearest dot within 18 px of the touch is the one taken (tested with emulated touch at 1024×768).
- The game gives the editor `editScenes()` (each draw scene's entities at their start, the file's own, the patch, and the matrix from his metres to the page) and takes a changed world with `setWorld(world)`, which rebuilds the bodies without remounting the page.
- A scene placed more than once is one scene: a change to a part shows on every copy. Its handles are drawn on one copy, the one clicked last (`setScope(sceneId, path)`; each entry of `editScenes()` carries `scenePath`, the object it was placed as).
- While a part is chosen its keys are the tools' own: the editor's shortcuts ask `state.uxPageKeys(e)` first.

**Speed** (ms of the page's main thread per tick, Chrome, 1200×900, his own pages beside ours): Bird 2.2 (his page 5.6, an older build), Apple 0.3 (0.37), Football 0.37 (0.72), Bounce 0.44 (0.48). All of these give his numbers exactly; none changes what is computed, only what is skipped:
- each hull's world points are kept while its body hasn't moved;
- a pair found apart remembers the edge that separated it, and is first tried on that edge alone (pairs that don't touch are 88–97 % of all pair tests in his scenes);
- a pair found apart with room to spare isn't looked at again until its two bodies have moved or turned enough to use that room up (their path and turn are counted as they go; 79–89 % of the pair visits in his scenes). In a tight pile, where nearly everything touches, this doesn't pay, so it is tried one tick in 16 and kept on only while at least half the visits are skipped;
- the pair search drops two hulls that never move before measuring anything, and measures a swept path only when the two are near enough for it to matter (in the Bird scene the grid's cells are sized by its biggest hull, so all 29,646 pairs of its 244 hulls are looked at each tick).

Letters among bodies (a pile of 40 bodies with 400 letters and a rope of letters, node): 3.5 ms a tick before, 2.2 after, the same numbers for every body and letter. A letter further from a hull's circle than the two can reach is dropped before the hull's points are worked out, and the tests no longer make new arrays.

Putting resting bodies to sleep was measured and left out: his scenes never come to an exact rest, so it would change how they move.

**Checked:**
- In Chrome, the Object scene gives his newest engine's numbers exactly, on his four published scenes, at ticks 1 to 360 (difference 0).
- File upgrades: the same output as his parser on the four files. Shapes: 624,893 numbers the same. The per-tick systems: every one against his engine, with scripted pointer input.
- Node and Chrome compute `Math.pow` one bit apart on some inputs. The node tests start from his Chrome-parsed files for that reason.

**Known differences:**
- His published Bird page runs an older build of his engine. There, a two-piece lid on the trunk stays in place; in his newest build, and so in ours, it slides off after about two seconds.
- His scripts are not run. `deformable` drawings are drawn unbent.
- Scenes at ≤ version 27 that need same-colour faces merged aren't merged.

**Opening a file:** drop it anywhere on the page (his `scene.json`, or one of his PNGs: the `vmDc` chunk is the JSON, deflated), or Scene → Object scene → Open a file, or a link: `?scene=objects&draw=folder/scene.json`. In the editor's library, "Import a draw scene…" makes it a prefab to place in an Object scene.

**Bending drawings** (`deformable`, js/body-deform.js). `anchors` is a list of `{ id, rest, target, pointId?, end? }`: `rest` is the spot on the picture and `target` where it goes when nothing holds it (both in the part's own frame); `pointId` names the holder (a part's own position, a pin joint, or a link with its `end`, `a` or `b`). If one move, turn and size change satisfies every anchor (always with one or two) the picture moves as a whole; otherwise it bends, so bending needs three. How is `settings.anchorWeights`: `diffusion` (the default, and the only one his player uses), `distance` or `arap`. His editor keeps that choice for itself, not in the scene file. Presses and picks test the picture as drawn.

**Scene scripts** (`js/body-scripts.js`). A file may carry `scripts` (by name: `manifest.props`, the fields of the component, and its source) and `scriptBundle`, one built JavaScript module whose default export is the list of components; only the bundle runs, as in his engine. The page's own file only (not copies placed on a page). There is no sandbox, so it never runs unasked: the person says yes in the project's dialog, or with *Run scripts* in the panel, and the yes is kept in this browser under a hash of the code (`localStorage` `tirita.allowedScripts`), never in the scene's settings. Without it the scene plays without scripts. The bundle is imported again at every restart, and the run waits for it. *Save a copy* writes the scene's scripts back (the file's own, unless they were changed in the editor). A start is marked (`localStorage` `tirita.scriptsStarting`, the hash) until the scene is through its first 120 ticks or the page is left while it still answers; a mark found at the next load means the last start never completed (an endless loop froze the page): the yes is forgotten and the question is asked again, saying so.

### Scripts written in the editor

A scene file carries its scripts twice: `scripts` (`{ name: { name, manifest: { props }, source } }`, the order of the keys is the order they run in) and `scriptBundle`, one ES module whose default export is the list of components, the only thing that runs (`js/body-scripts.js`). The editor (`js/script-editor.js`) keeps each `source` as typed and builds both from it. An entry it wrote is marked `editor: 'js-1'`; entries built elsewhere keep their built code, carried inside the new bundle between `//@@carried` and `//@@carried-end`. The patch holds `scripts` and `scriptBundle` whole. The consent rule for files from elsewhere is unchanged.

## 10. Worked example: knob + burner (step 3)

```jsonc
{
  "format": 1, "id": "game-spaghetti", "rev": 1, "root": "kitchen",
  "scenes": {
    "kitchen": {
      "stage": { /* §3 */ },
      "entities": {
        "stove": { "components": { "instance": { "scene": "stove", "at": { "x": 0, "y": 0 }, "order": 2000 } } }
      },
      "connections": [], "exposed": []
    },
    "stove": {
      "name": { "es": "Fuego", "en": "Stove" }, "rev": 1,
      "entities": {
        "knob": { "components": {
          "transform": { "pos": { "x": 767, "y": 930 } },
          "control": { "kind": "dial", "r": 38, "texts": "steps" },
          "text": { "slots": { "steps": {
            "es": ["apagado · ", "fuego lento · ", "fuego medio · ", "fuego vivo · "],
            "en": ["off · ", "simmer · ", "medium · ", "full boil · "] } } },
          "material": { "asset": "knob" }
        } },
        "burner": { "components": {
          "transform": { "pos": { "x": 0, "y": 0 } },
          "heater": { "zone": [660, 1240, 840], "heat": 0 }   // today: the pot's bottom edge
        } }
      },
      "connections": [
        { "from": { "entity": "knob", "component": "control", "prop": "value" },
          "to":   { "entity": "burner", "component": "heater", "prop": "heat" } }
      ],
      "exposed": [
        { "path": "knob", "component": "text", "prop": "slots.steps",
          "label": { "es": "Textos del mando", "en": "Knob texts" },
          "help": { "es": "Un texto por posición del mando, repetido alrededor.", "en": "One text per knob position, repeated around it." } }
      ]
    }
  },
  "assets": { "knob": { "kind": "material", "values": { "grab": 1.2 } } }
}
```

**The test for step 3:**
- Build the knob and burner from this document instead of from `LAYOUTS` / `build()`.
- Everything else stays as it is.
- Take screenshots at 1548×1341@1 (wide), 816×757@2 (wide), 390×844@3 (tall) and 844×390@3 (low), turning the knob through every step.
- They must match today's code pixel for pixel. Anything this schema couldn't express goes in the list below.

### Changes found while porting

Step 3 is done (js/pasta-world.js; pasta.js reads the stage, the knob and the burner from it). 40 seeded screenshots (4 screens × 10 moments, knob through every step) are identical before and after.

1. **`control.clicks`** (new): how many clicks the dial makes over its full turn (the sound). It is not `steps`: the knob has 3 step texts and 12 clicks. Proposal: keep `steps` for the texts and add `clicks` (number, default = steps).
2. **`heater.zone` follows the pot, not the stove.** On the phone the pot is 0.82 as wide (about x 942), so the burner needed a `layouts.tall` override with hand-computed numbers (710.76, 1186.36). Once the pot is a prefab, the zone should come from where the pot stands at build (or the pot instance's own scale), not from numbers copied by hand.
3. **A restart resets the tick clocks** (the wave clock and the drop numbering). Without that, the same seed gave different pictures depending on how many frames ran before the test paused it. Rule for every runtime component: clocks and counters start from zero at build.
4. Test hooks every ported scene should keep: `pause()`, `step(n)` (n fixed ticks, then one draw), `set({...})` for control values, `resume()`.
5. Until the rest of the kitchen moves, `LAYOUTS` in pasta.js still holds the counters, plate, packet and the pot's phone scale; only the layout spans moved to `stage.layouts`.

**How the schema takes these (after step 3):**

1. `control.clicks` is in the `control` row (§4.2).
2. **The hob:** the pot's resting place and the burner share one frame. In the kitchen it's an instance `hob` at the pot's middle and the burner's height (`at: {x: 942, y: 840}`), with `layouts.tall.scale: {x: 0.82, y: 1}`. The burner is inside it with `zone: [-282, 298, 0]`, and the pot moves in with step 4. The reader then gives `[660, 1240, 840]` on wide and low and `[710.76, 1186.36, 840]` on tall: today's numbers, with no override copied by hand (checked against `pastaWorldDoc`).
   - The knob stays in `stove`. The connection `stove/knob.control.value → hob/burner.heater.heat` sits in the kitchen. Both ends are exposed by their prefabs.
   - Map the zone with `matApply(e.m, …)` (the "Geometry is local" rule in §1).
3. and 4. are in §8b, "Runtime rules".
5. No change needed. `LAYOUTS` shrinks as step 4 moves each piece.

**Found in step 4 (Spaghetti):** the whole kitchen now comes from `js/pasta-world.js`, and `LAYOUTS` is gone. Each piece was committed on its own (d0cfe03 pot + water, d8a22a0 faucet, 829cce8 plate, c7a2a3f packet, ddb8b2f counters). After each one, the 40 seeded shots were identical to the references taken before the port.

6. **Ellipse strokes.** The plate is drawn as one ellipse, so its drawing has `{ "ellipse": [cx, cy, rx, ry] }` as a stroke. `validateWorld` rejects it ("needs 2+ points"). Proposal: a stroke is either `points` or `ellipse`.
7. **`floor {}`** (new component): a counter is a floor across the whole screen at the entity's height. It isn't drawn. The counters are instances of a `counter` scene. Two of them exist only on the upright phone, written as `layouts.wide.hidden` + `layouts.low.hidden`. An instance-level `hidden: true` with `layouts.tall.hidden: false` would read better.
8. **The lever's props.** The faucet's `control` is `{ kind: "lever", hub, w, h, squeeze: { stroke, points: [4, 5, 6, 7], by: 0.8 } }`: the hand grabs a box of w × h around the hub, and the handle's arm points move toward the hub by `by × value` as it opens. The control row should list these for `lever`.
9. **`source.streamSpeed`** (new): how fast a full-open stream falls (× flow). It's the proposal's "speed of the stream at full" setting.
10. **`softFilm` is a minimum box, not a stroke:** `{ length, height, anchor: "left" | "centre", solidEdges }`. Its bottom edge sits at the entity's origin, at its left end or its centre. It grows to fit its strands and the strip's letters, so an outline stroke couldn't describe it. The upright phone centres it with a layout override.
11. **The pot and the water are two entities in the hob:** `pot` (drawing, rigidShell, container, material pot) and `water` (liquid with `container: "pot"`, its text slots, material water). That way each has its own material, as the liquid row asks.
12. **Bubbles, steam, waves and the spill are still panel fields** (cfg), read by pasta.js directly: `boilOver`, `bubbleGrow`, `bubblePop`, `bubbleRise`, `bubbleRate`, `bubbleRoom`, `steam`, `steamLife`, `waves`, `waveSpeed`, `spillSpeed`. The proposal puts them in the pot + water prefab. Proposal: add them to the `liquid` row, and I'll move them in the next pass.
13. **Materials:** the document's material assets are built from `cfg.materials`. Each piece's build reads `e.material`, but the per-tick code still reads `MAT.<name>`. The values are the same, so this waits for the shared `js/materials.js`.
14. **Scale isn't always exact in floats:** 292 × (215/292) = 214.99999999999997, and no double gives exactly 215. The plate on the phone held sideways is still pixel-identical, but where a size must come out exact, an override of the size is safer than a scale.
15. **Test noise:** at 390×844@3, two shots (knob at 9, boil) sometimes come out with 1–4 pixels differing by 1 brightness level. It's the browser's raster, not the simulation (the later shots match again). The shot script retries a size once before counting it as a difference.

**How the schema takes 6–15 (after step 4):**

- 6. Ellipse strokes are in §5.1. The reader validates them and samples them with `strokePoints`. Your real document now validates clean.
- 7. `floor` is in the components table. Instance-level `hidden` with layout exceptions is in the reader and in §4.3: write the extra counters as `hidden: true` plus `layouts.tall.hidden: false`.
- 8, 9, 10. The lever props, `source.streamSpeed` and the `softFilm` box are in their rows.
- 11. Agreed: two entities, each with its own material.
- 12. The boil and surface fields are in the `liquid` row. Move them in.
- 13. The shared table move (`PASTA_MATERIALS` / `PASTA_MATERIAL_FIELDS` → `js/materials.js` as `MATERIALS` / `MATERIAL_FIELDS`) is Spaghetti's, because every file that uses them is. Per-tick code should read the material captured at build (`pot.mat = e.material`), not `MAT.<name>`, so instance overrides reach the tick.
- 14. Agreed. Where a size must be exact, override the size rather than the scale.
- 15. Fine as long as the retry is logged: a difference that survives the retry still fails the test.
