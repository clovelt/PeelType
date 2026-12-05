// The Spaghetti kitchen as a prefab document (docs/prefabs-schema.md, read by js/world-doc.js).
// Step 3 of docs/prefabs-proposal.md: the stage (layouts, fit, letter and line scaling), the stove (the
// knob) and the hob (the burner; the pot's resting place moves in with step 4), wired knob → burner by a
// connection, come from here; the rest of the kitchen is still built by pasta.js and moves over piece by piece.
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
          stove: { components: { instance: { scene: 'stove', at: { x: 0, y: 0 }, order: 2000 } } },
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
            text: { slots: { steps: cfg.knobTexts || [] } },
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
      hob: {
        name: { es: 'Placa', en: 'Hob' }, rev: 1,
        entities: {
          // the burner: heats whatever pot sits on it (zone in the hob's frame: x0, x1, y)
          burner: { components: {
            transform: { pos: { x: 0, y: 0 } },
            heater: { zone: [-282, 298, 0], heat: 0 }
          } }
        },
        connections: [],
        exposed: [
          { path: 'burner', component: 'heater', prop: 'heat',
            label: { es: 'Calor', en: 'Heat' },
            help: { es: 'Cuánto calienta el fuego lo que tiene encima.', en: 'How hard the burner heats what sits on it.' } }
        ]
      }
    },
    assets: { knob: { kind: 'material', name: { es: 'Mando', en: 'Knob' }, values: { grab: cfg.materials?.knob?.grab ?? 1.2 } } }
  };
}
