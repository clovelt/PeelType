// GPU drawers for the moving letters' canvas (js/letter-canvas.js): WebGPU first, WebGL2 second, Canvas2D last.
// All three draw the same thing: letters copied from the glyph sheets (js/glyph-atlas.js) under the same 2D
// transform a Canvas2D setTransform + drawImage would use, so a letter looks the same whichever draws it.
//
// A drawer: { kind, cv, begin(w, h), add(cell, a, b, c, d, e, f, alpha = 1) → false if it cannot draw that cell,
// end(), lost }. begin sizes and clears the canvas (device px); add takes the sheet cell and the transform
// (device px, like setTransform) and how see-through the letter is (1: as it is in the sheet); end draws what
// was added. `lost` turns true when the GPU context is gone: whoever draws then moves to the next kind
// (createDrawerPicker below: the one place that chooses a kind, for every page that draws letters).
//
// One instance per letter, 16 floats: the transform a b c d e f, the cell's quad (offset x y, size w h) in the
// letter's own units, the cell in its sheet (x y w h, sheet px), its alpha. Letters are grouped by sheet (one draw each).
const FLOATS = 16;

// the rows of sheet s drawn since version `from` (top, bottom), or null
function newRows(s, from) {
  let y0 = Infinity, y1 = -Infinity;
  for (let k = from; k < s.ver; k++) { y0 = Math.min(y0, s.rows[k * 2]); y1 = Math.max(y1, s.rows[k * 2 + 1]); }
  return y1 > y0 ? [y0, Math.min(y1, s.cv.height)] : null;
}

const GLSL_VS = `#version 300 es
layout(location=0) in vec4 m0; layout(location=1) in vec4 m1; layout(location=2) in vec4 m2; layout(location=3) in vec4 m3;
uniform vec2 view; uniform vec2 sheet; out vec2 vuv; out float va;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 local = m1.zw + corner * m2.xy;
  vec2 p = vec2(m0.x * local.x + m0.z * local.y + m1.x, m0.y * local.x + m0.w * local.y + m1.y);
  gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 0.0, 1.0);
  vuv = (m2.zw + corner * m3.xy) / sheet;
  va = m3.z;
}`;
const GLSL_FS = `#version 300 es
precision highp float; in vec2 vuv; in float va; uniform sampler2D tex; out vec4 o;
void main() { o = texture(tex, vuv) * va; }`;

const WGSL = `struct View { view: vec2f, sheet: vec2f };
@group(0) @binding(0) var<uniform> u: View;
@group(1) @binding(0) var tx: texture_2d<f32>;
@group(1) @binding(1) var sm: sampler;
struct O { @builtin(position) p: vec4f, @location(0) uv: vec2f, @location(1) a: f32 };
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) m0: vec4f, @location(1) m1: vec4f, @location(2) m2: vec4f, @location(3) m3: vec4f) -> O {
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u));
  let local = m1.zw + corner * m2.xy;
  let p = vec2f(m0.x * local.x + m0.z * local.y + m1.x, m0.y * local.x + m0.w * local.y + m1.y);
  var o: O;
  o.p = vec4f(p.x / u.view.x * 2.0 - 1.0, 1.0 - p.y / u.view.y * 2.0, 0.0, 1.0);
  o.uv = (m2.zw + corner * m3.xy) / u.sheet;
  o.a = m3.z;
  return o;
}
@fragment fn fs(i: O) -> @location(0) vec4f { return textureSample(tx, sm, i.uv) * i.a; }`;

// the letters added this frame, grouped by sheet
function batches() {
  const groups = new Map(); // sheet → { s, n, data }
  let total = 0;
  return {
    add(cell, a, b, c, d, e, f, alpha = 1) {
      let gr = groups.get(cell.s);
      if (!gr) { gr = { s: cell.s, n: 0, data: new Float32Array(FLOATS * 64) }; groups.set(cell.s, gr); }
      if ((gr.n + 1) * FLOATS > gr.data.length) { const nd = new Float32Array(gr.data.length * 2); nd.set(gr.data); gr.data = nd; }
      const o = gr.n * FLOATS, k = cell.k, D = gr.data;
      D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = d;
      D[o + 4] = e; D[o + 5] = f; D[o + 6] = -cell.ox * k; D[o + 7] = -cell.oy * k;
      D[o + 8] = cell.sw * k; D[o + 9] = cell.sh * k; D[o + 10] = cell.sx; D[o + 11] = cell.sy;
      D[o + 12] = cell.sw; D[o + 13] = cell.sh; D[o + 14] = alpha; D[o + 15] = 0;
      gr.n++; total++;
    },
    reset() { for (const gr of groups.values()) gr.n = 0; total = 0; },
    get total() { return total; },
    groups,
  };
}

// ── Canvas2D (the last resort, and what draws while a GPU is starting) ──
export function make2d(cv, atlasDraw) {
  const g = cv.getContext('2d');
  return {
    kind: '2d', cv, lost: false,
    begin(w, h) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); }
      g.globalAlpha = 1;
    },
    add(cell, a, b, c, d, e, f, alpha = 1) {
      g.setTransform(a, b, c, d, e, f);
      if (g.globalAlpha !== alpha) g.globalAlpha = alpha;
      const k = cell.k;
      g.drawImage(cell.cv, cell.sx, cell.sy, cell.sw, cell.sh, -cell.ox * k, -cell.oy * k, cell.sw * k, cell.sh * k);
      return true;
    },
    // a letter not in a sheet (font still loading, too big): fillText through the atlas
    addText(args, a, b, c, d, e, f, alpha = 1) { g.setTransform(a, b, c, d, e, f); if (g.globalAlpha !== alpha) g.globalAlpha = alpha; atlasDraw(g, ...args); return true; },
    end() {},
  };
}

// ── WebGL2 ──
export function makeGl(cv, atlas) {
  const gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, GLSL_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, GLSL_FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const uView = gl.getUniformLocation(pr, 'view'), uSheet = gl.getUniformLocation(pr, 'sheet');
  gl.uniform1i(gl.getUniformLocation(pr, 'tex'), 0);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  let cap = 0;
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const tex = new Map(); // sheet → { t, ver }
  let epoch = atlas.epoch;
  // one empty draw now: drivers finish compiling the program on its first draw (~2-4 ms with the CPU 4x slower),
  // which would otherwise land on the first frame a letter moves
  cap = 64 * FLOATS * 4; gl.bufferData(gl.ARRAY_BUFFER, cap, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
  gl.uniform2f(uView, 1, 1); gl.uniform2f(uSheet, 1, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
  const B = batches();
  const r = {
    kind: 'gl', cv, lost: false,
    begin(w, h) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(uView, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      B.reset();
    },
    add(cell, a, b, c, d, e, f, alpha = 1) { B.add(cell, a, b, c, d, e, f, alpha); return true; },
    end() {
      if (atlas.epoch !== epoch) { for (const t of tex.values()) gl.deleteTexture(t.t); tex.clear(); epoch = atlas.epoch; }
      if (!B.total) return;
      const need = B.total * FLOATS * 4;
      if (need > cap) { cap = Math.max(need, cap * 2, 64 * FLOATS * 4); gl.bufferData(gl.ARRAY_BUFFER, cap, gl.DYNAMIC_DRAW); }
      let first = 0;
      for (const gr of B.groups.values()) {
        if (!gr.n) continue;
        let t = tex.get(gr.s);
        if (!t) { t = { t: gl.createTexture(), ver: -1 }; tex.set(gr.s, t); gl.bindTexture(gl.TEXTURE_2D, t.t);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
        else gl.bindTexture(gl.TEXTURE_2D, t.t);
        if (t.ver < 0) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gr.s.cv.width, gr.s.cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); t.ver = 0; } // empty, then its rows in use
        if (t.ver !== gr.s.ver) { // only the rows drawn since the last upload
          const rows = newRows(gr.s, t.ver);
          if (rows) { gl.pixelStorei(gl.UNPACK_SKIP_ROWS, rows[0]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, rows[0], gr.s.cv.width, rows[1] - rows[0], gl.RGBA, gl.UNSIGNED_BYTE, gr.s.cv); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); }
          t.ver = gr.s.ver;
        }
        gl.uniform2f(uSheet, gr.s.cv.width, gr.s.cv.height);
        gl.bufferSubData(gl.ARRAY_BUFFER, first * FLOATS * 4, gr.data, 0, gr.n * FLOATS);
        for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, first * FLOATS * 4 + i * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, gr.n);
        first += gr.n;
      }
    },
  };
  cv.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); r.lost = true; });
  return r;
}

// ── WebGPU ── one device for every layer; textures shared by the layers
export async function initGpu() {
  if (!navigator.gpu) return null;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const format = navigator.gpu.getPreferredCanvasFormat();
  const module = device.createShaderModule({ code: WGSL });
  const attrs = [0, 1, 2, 3].map(i => ({ shaderLocation: i, offset: i * 16, format: 'float32x4' }));
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
  const pipeline = device.createRenderPipeline({ layout: 'auto',
    vertex: { module, entryPoint: 'vs', buffers: [{ arrayStride: FLOATS * 4, stepMode: 'instance', attributes: attrs }] },
    fragment: { module, entryPoint: 'fs', targets: [{ format, blend: { color: blend, alpha: blend } }] },
    primitive: { topology: 'triangle-strip' } });
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  const G = { device, format, pipeline, sampler, tex: new Map(), epoch: -1, lost: false };
  device.lost.then(() => { G.lost = true; });
  return G;
}

export function makeGpu(cv, G, atlas) {
  const ctx = cv.getContext('webgpu');
  if (!ctx) return null;
  const { device, pipeline } = G;
  ctx.configure({ device, format: G.format, alphaMode: 'premultiplied' });
  const ub = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const viewBind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
  const uni = new Float32Array(4);
  let ib = null, cap = 0;
  const B = batches();
  const r = {
    kind: 'gpu', cv, get lost() { return G.lost; },
    begin(w, h) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      B.reset();
    },
    add(cell, a, b, c, d, e, f, alpha = 1) { B.add(cell, a, b, c, d, e, f, alpha); return true; },
    end() {
      if (G.lost) return;
      if (atlas.epoch !== G.epoch) { for (const t of G.tex.values()) t.t.destroy(); G.tex.clear(); G.epoch = atlas.epoch; }
      const need = Math.max(1, B.total) * FLOATS * 4;
      if (need > cap) { ib?.destroy(); cap = Math.max(need, cap * 2, 64 * FLOATS * 4); ib = device.createBuffer({ size: cap, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); }
      const enc = device.createCommandEncoder();
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
      let first = 0;
      if (B.total) {
        pass.setPipeline(pipeline); pass.setVertexBuffer(0, ib); pass.setBindGroup(0, viewBind);
        for (const gr of B.groups.values()) {
          if (!gr.n) continue;
          let t = G.tex.get(gr.s);
          if (!t) {
            const tx = device.createTexture({ size: [gr.s.cv.width, gr.s.cv.height], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
            t = { t: tx, ver: -1, bind: device.createBindGroup({ layout: pipeline.getBindGroupLayout(1), entries: [{ binding: 0, resource: tx.createView() }, { binding: 1, resource: G.sampler }] }) };
            G.tex.set(gr.s, t);
          }
          if (t.ver !== gr.s.ver) { // only the rows drawn since the last upload (a new texture starts empty)
            const rows = newRows(gr.s, Math.max(0, t.ver));
            if (rows) device.queue.copyExternalImageToTexture({ source: gr.s.cv, origin: [0, rows[0]] }, { texture: t.t, origin: [0, rows[0]], premultipliedAlpha: true }, [gr.s.cv.width, rows[1] - rows[0]]);
            t.ver = gr.s.ver;
          }
          device.queue.writeBuffer(ib, first * FLOATS * 4, gr.data, 0, gr.n * FLOATS);
          pass.setBindGroup(1, t.bind);
          pass.draw(4, gr.n, 0, first);
          first += gr.n;
        }
      }
      pass.end();
      // every sheet has the same size (glyph-atlas SHEET); queue writes land before the submitted draws
      const sheet = atlas.sheets[0]?.cv;
      uni[0] = cv.width; uni[1] = cv.height; uni[2] = sheet ? sheet.width : 1024; uni[3] = sheet ? sheet.height : 1024;
      device.queue.writeBuffer(ub, 0, uni);
      device.queue.submit([enc.finish()]);
    },
  };
  return r;
}

// ── which kind draws ── the first of `order` that works: WebGPU, else WebGL2, else Canvas2D by default.
// WebGPU starts in the background the first time it is asked for; Canvas2D draws until it is ready (when WebGPU
// comes first). A kind that cannot start, or whose context was lost, is skipped from then on (fail).
//   const drawers = createDrawerPicker(atlas, ['gpu', 'gl', '2d'], () => { …a kind became ready or failed: draw again… });
//   drawers.pick() → 'gpu' | 'gl' | '2d' (the kind to draw with now)
//   drawers.make(cv => { …class, style… }) → a drawer of that kind on a new canvas
//   drawers.fail(kind)
export function createDrawerPicker(atlas, order = ['gpu', 'gl', '2d'], onChange = null) {
  const failed = new Set();
  let gpu = null, gpuState = 'idle';
  function startGpu() {
    if (gpuState !== 'idle') return;
    gpuState = 'pending';
    initGpu().then(G => { gpuState = G ? 'ready' : 'failed'; gpu = G; if (!G) failed.add('gpu'); onChange?.(); })
      .catch(() => { gpuState = 'failed'; failed.add('gpu'); onChange?.(); });
  }
  function pick() {
    for (const k of order) {
      if (failed.has(k)) continue;
      if (k === 'gpu') {
        if (gpuState === 'ready' && !gpu.lost) return 'gpu';
        if (gpuState === 'ready' && gpu.lost) { failed.add('gpu'); continue; }
        startGpu();
        if (gpuState === 'pending' && k === order[0]) return '2d';
        continue;
      }
      return k;
    }
    return '2d';
  }
  // a canvas and its drawer of the current kind (a kind that cannot start is skipped from then on)
  function make(setup = null) {
    for (;;) {
      const kind = pick();
      const cv = document.createElement('canvas');
      setup?.(cv);
      let r = null;
      try { r = kind === 'gpu' ? makeGpu(cv, gpu, atlas) : kind === 'gl' ? makeGl(cv, atlas) : make2d(cv, atlas.draw); } catch { r = null; }
      if (r) return r;
      failed.add(kind);
      if (kind === '2d') return make2d(document.createElement('canvas'), atlas.draw);
    }
  }
  return { pick, make, fail: kind => { failed.add(kind); } };
}
