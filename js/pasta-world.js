// The Spaghetti kitchen as a prefab document (docs/prefabs-schema.md, read by js/world-doc.js).
// Steps 3 and 4 of docs/prefabs-proposal.md: the whole kitchen comes from here — the stage (layouts, fit,
// letter and line scaling), the counters, the stove (knob), the hob (pot, water, burner), the faucet, the
// plate and the packet (film, tear strip, spaghetti), wired knob → burner and lever → spout by connections.
// pasta.js builds the bodies from it and runs them.
//
//   pastaWorldDoc(cfg) → the document for a normalized pasta config (its knob texts fill the knob's slot)

export const PASTA_STAGE = {
  sketch: [2025, 1073],
  layouts: {
    wide: { span: [20, 125, 1790, 990] },
    // portrait: pot on top, the knob and the plate under it, the packet (centred) on a counter below
    tall: { span: [560, 125, 1330, 1380] },
    // phones on their side: the sketch with a smaller plate and room on the right for the packet
    low: { span: [170, 125, 2010, 990] }
  },
  pick: [
    { layout: 'tall', when: { maxAspect: 0.85 } },
    { layout: 'low', when: { maxHeight: 520, minAspect: 1.5 } },
    { layout: 'wide' }
  ],
  fit: { margin: [0.96, 0.94], alignY: 0.45 },
  text: { size: 13, mul: 1.15, min: 0.75 },
  line: { width: 1.2 }
};

const MATERIAL_NAMES = {
  spaghetti: { es: 'Espaguetis', en: 'Spaghetti' }, packet: { es: 'Paquete', en: 'Packet' }, strip: { es: 'Tira', en: 'Strip' },
  water: { es: 'Agua', en: 'Water' }, pot: { es: 'Olla', en: 'Pot' }, plate: { es: 'Plato', en: 'Plate' },
  faucet: { es: 'Grifo', en: 'Faucet' }, knob: { es: 'Mando', en: 'Knob' }
};

export function pastaWorldDoc(cfg = {}) {
  return {
    format: 1, id: 'game-spaghetti', rev: 1, root: 'kitchen',
    name: { es: 'Espaguetis', en: 'Spaghetti' },
    scenes: {
      kitchen: {
        name: { es: 'Cocina', en: 'Kitchen' }, rev: 1,
        // the scene's own letter size and line width (panel: World) scale with the stage
        stage: { ...PASTA_STAGE, text: { ...PASTA_STAGE.text, size: cfg.fontSize ?? 13 }, line: { width: cfg.lineWidth ?? 1.2 } },
        entities: {
          // the counters (what things rest on): one on wide screens; the upright phone stacks the kitchen on three
          counter: { components: { instance: { scene: 'counter', at: { x: 0, y: 848 } } } },
          counter2: { components: { instance: { scene: 'counter', at: { x: 0, y: 1000 }, hidden: true, layouts: { tall: { hidden: false } } } } },
          counter3: { components: { instance: { scene: 'counter', at: { x: 0, y: 1335 }, hidden: true, layouts: { tall: { hidden: false } } } } },
          stove: { components: { instance: { scene: 'stove', at: { x: 0, y: 0 }, order: 2000 } } },
          // the packet: its film's bottom-left corner (centre on the upright phone, on the bottom counter)
          packet: { components: { instance: {
            scene: 'packet', at: { x: 1345, y: 848 }, order: 3000,
            layouts: { tall: { at: { x: 945, y: 1335 }, overrides: { film: { softFilm: { anchor: 'centre' } } } } }
          } } },
          // the plate: smaller on phones (on its side: room for the packet; upright: on its own counter right of the knob)
          plate: { components: { instance: {
            scene: 'plate', at: { x: 325, y: 795 }, order: 500,
            layouts: { low: { at: { x: 400, y: 800 }, scale: { x: 215 / 292, y: 47 / 52 } }, tall: { at: { x: 1115, y: 964 }, scale: { x: 180 / 292, y: 36 / 52 } } }
          } } },
          // the faucet, its handle's hub at the sketch's (979, 153)
          faucet: { components: { instance: { scene: 'faucet', at: { x: 979, y: 153 }, order: 1500 } } },
          // the pot's middle at the burner's height; the phone's pot (and so its burner) is narrower
          hob: { components: { instance: {
            scene: 'hob', at: { x: 942, y: 840 }, order: 1000,
            layouts: { tall: { scale: { x: 0.82, y: 1 } } }
          } } }
        },
        connections: [
          { from: { entity: 'stove/knob', component: 'control', prop: 'value' }, to: { entity: 'hob/burner', component: 'heater', prop: 'heat' } }
        ],
        exposed: []
      },
      stove: {
        name: { es: 'Fuego', en: 'Stove' }, rev: 1,
        entities: {
          knob: { components: {
            transform: { pos: { x: 767, y: 930 } },
            control: { kind: 'dial', r: 38, texts: 'steps', clicks: cfg.knobClicks ?? 12 },
            text: { slots: { steps: cfg.texts?.knobTexts ?? cfg.knobTexts ?? [] } },
            material: { asset: 'knob' }
          } }
        },
        connections: [],
        exposed: [
          { path: 'knob', component: 'control', prop: 'value',
            label: { es: 'Fuego', en: 'Heat' },
            help: { es: 'Cuánto está girado el mando, de apagado a fuego máximo.', en: 'How far the knob is turned, from off to full heat.' } },
          { path: 'knob', component: 'text', prop: 'slots.steps',
            label: { es: 'Textos del mando', en: 'Knob texts' },
            help: { es: 'Un texto por posición del mando, repetido alrededor.', en: 'One text per knob position, repeated around it.' } }
        ]
      },
      counter: {
        name: { es: 'Encimera', en: 'Counter' }, rev: 1,
        // a floor across the whole screen at its own height (not drawn: things just rest on it)
        entities: { top: { components: { transform: { pos: { x: 0, y: 0 } }, floor: {} } } },
        connections: [], exposed: []
      },
      packet: {
        name: { es: 'Paquete de espaguetis', en: 'Spaghetti packet' }, rev: 1,
        entities: {
          // a plastic film (a triangle mesh), solid along its top, bottom and ends; at least this big
          // (it grows to fit its strands and the strip's letters)
          film: { components: { transform: { pos: { x: 0, y: 0 } }, softFilm: { length: 430, height: 98, anchor: 'left', solidEdges: ['top', 'bottom', 'ends'] }, material: { asset: 'packet' } } },
          // the easy-rip strip across it, stitched to both halves; it tears row by row from the tab
          strip: { components: { tearSeam: { between: ['film', 'film'], text: 'strip' }, text: { slots: { strip: cfg.texts?.stripText ?? cfg.stripText ?? '' } }, material: { asset: 'strip' } } },
          // one rigid rod of letters per line; boiling cooks them into the cooked lines
          spaghetti: { components: {
            strand: { text: 'raw', state: 'raw' },
            cookable: { time: cfg.cookTime ?? 12, from: 'raw', to: 'cooked' },
            text: { slots: { raw: cfg.texts?.raw ?? cfg.raw ?? [], cooked: cfg.texts?.cooked ?? cfg.cooked ?? [] } },
            material: { asset: 'spaghetti' }
          } }
        },
        connections: [],
        exposed: [
          { path: 'strip', component: 'text', prop: 'slots.strip', label: { es: 'Tira', en: 'Strip' }, help: { es: 'El texto de la tira que se rasga para abrir el paquete.', en: 'The text on the strip you tear to open the packet.' } },
          { path: 'spaghetti', component: 'text', prop: 'slots.raw', label: { es: 'Espaguetis crudos', en: 'Raw spaghetti' }, help: { es: 'Un espagueti por línea, tal como sale del paquete.', en: 'One strand per line, as it comes out of the packet.' } },
          { path: 'spaghetti', component: 'text', prop: 'slots.cooked', label: { es: 'Espaguetis cocidos', en: 'Cooked spaghetti' }, help: { es: 'Lo que dice cada espagueti cuando se cuece, en el mismo orden.', en: 'What each strand says once cooked, in the same order.' } }
        ]
      },
      plate: {
        name: { es: 'Plato', en: 'Plate' }, rev: 1,
        entities: {
          // a light rigid dish: things rest on its flat top
          dish: { components: { transform: { pos: { x: 0, y: 0 } }, drawing: { asset: 'plate-shape' }, rigidShell: { stroke: 0, solid: 'both' }, material: { asset: 'plate' } } }
        },
        connections: [], exposed: []
      },
      faucet: {
        name: { es: 'Grifo', en: 'Faucet' }, rev: 1,
        entities: {
          tap: { components: {
            transform: { pos: { x: 0, y: 0 } },
            // one stroke: pipe top, stem, the handle (a T), stem, spout, pipe bottom
            drawing: { asset: 'faucet-shape' },
            // drag the handle sideways to open; its arms (points 4–7) squeeze toward the hub as it opens
            control: { kind: 'lever', hub: { x: 0, y: 0 }, w: 40, h: 10, squeeze: { stroke: 0, points: [4, 5, 6, 7], by: 0.8 } },
            // drips, clumps or a stream follow the rate; flow = how fast, drips = after it closes
            source: { at: { x: -60, y: 135 }, emits: 'liquid', rate: 0, flow: cfg.flow ?? 1, drips: cfg.drips ?? 4, streamSpeed: cfg.streamSpeed ?? 2 },
            material: { asset: 'faucet' }
          } }
        },
        connections: [
          { from: { entity: 'tap', component: 'control', prop: 'value' }, to: { entity: 'tap', component: 'source', prop: 'rate' } }
        ],
        exposed: [
          { path: 'tap', component: 'control', prop: 'value',
            label: { es: 'Grifo', en: 'Tap' }, help: { es: 'Cuánto está abierto el grifo: gotas, grumos o chorro.', en: 'How far the tap is open: drips, clumps or a stream.' } }
        ]
      },
      hob: {
        name: { es: 'Placa', en: 'Hob' }, rev: 1,
        entities: {
          // the pot: a heavy rigid shell, open at the top, resting on the hob (its middle at the burner)
          pot: { name: { es: 'Olla', en: 'Pot' }, components: {
            transform: { pos: { x: 0, y: 0 } },
            drawing: { asset: 'pot-shape' },
            rigidShell: { stroke: 0, solid: 'both' },
            container: { inside: 0 },
            material: { asset: 'pot' }
          } },
          // the water in it: a height field of letters in the pot's frame
          water: { name: { es: 'Agua', en: 'Water' }, components: {
            liquid: { container: 'pot', text: 'water', surfaceText: 'surface', bubbleText: 'bubbles',
              fillLetters: cfg.fillLetters ?? 360, fullAt: cfg.fullAt ?? 0.74, cols: 40, spread: 5, heatTime: cfg.heatTime ?? 11, boilAt: cfg.boilAt ?? 0.5,
              // how it boils: how much harder full heat boils, the bubbles, the steam, the surface and the spill over the rim
              boilOver: cfg.boilOver ?? 0.5, bubbleGrow: cfg.bubbleGrow ?? 1.4, bubblePop: cfg.bubblePop ?? 0.07, bubbleRise: cfg.bubbleRise ?? 1,
              bubbleRate: cfg.bubbleRate ?? 72, bubbleRoom: cfg.bubbleRoom ?? 2.4, steam: cfg.steam ?? 30, steamLife: cfg.steamLife ?? 3,
              waves: cfg.waves ?? 1, waveSpeed: cfg.waveSpeed ?? 1, spillSpeed: cfg.spillSpeed ?? 1 },
            text: { slots: { water: cfg.texts?.waterText ?? cfg.waterText ?? '', surface: cfg.texts?.surfaceText ?? cfg.surfaceText ?? '', bubbles: cfg.texts?.bubbleText ?? cfg.bubbleText ?? '' } },
            material: { asset: 'water' }
          } },
          // the burner: heats whatever pot sits on it (zone in the hob's frame: x0, x1, y)
          burner: { components: {
            transform: { pos: { x: 0, y: 0 } },
            heater: { zone: [-282, 298, 0], heat: 0 }
          } }
        },
        connections: [],
        exposed: [
          { path: 'water', component: 'text', prop: 'slots.water', label: { es: 'Agua del grifo', en: 'Tap water' }, help: { es: 'Las letras que caen del grifo y llenan la olla.', en: 'The letters that fall from the tap and fill the pot.' } },
          { path: 'water', component: 'text', prop: 'slots.surface', label: { es: 'Superficie', en: 'Surface' }, help: { es: 'La línea de texto que flota sobre el agua.', en: 'The line of text floating on the water.' } },
          { path: 'water', component: 'text', prop: 'slots.bubbles', label: { es: 'Burbujas', en: 'Bubbles' }, help: { es: 'Las palabras de las burbujas cuando hierve, separadas por espacios.', en: 'The words the bubbles say when it boils, separated by spaces.' } },
          { path: 'burner', component: 'heater', prop: 'heat',
            label: { es: 'Calor', en: 'Heat' },
            help: { es: 'Cuánto calienta el fuego lo que tiene encima.', en: 'How hard the burner heats what sits on it.' } }
        ]
      }
    },
    assets: {
      // the pot's outline in the hob's frame (the sketch's pot, its middle at x 942, the burner at y 840)
      'plate-shape': { kind: 'drawing', content: { strokes: [{ ellipse: [0, 0, 292, 52] }] } },
      'faucet-shape': { kind: 'drawing', content: { strokes: [{ points: [[91, 30], [14, 30], [14, 10], [14, 10], [41, 10], [41, -10], [-39, -10], [-39, 10], [-14, 10], [-14, 10], [-14, 32], [-84, 32], [-91, 79], [-86, 132], [-34, 132], [-34, 62], [91, 62]], closed: false }] } },
      'pot-shape': { kind: 'drawing', content: { strokes: [{ points: [[-350, -378], [-302, -382], [-282, -10], [298, 0], [305, -380], [350, -380]], closed: false }] } },
      ...Object.fromEntries(Object.entries(cfg.materials || {}).map(([id, values]) => [id, { kind: 'material', name: MATERIAL_NAMES[id] || { es: id, en: id }, values: { ...values } }]))
    }
  };
}
