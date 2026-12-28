import{INGROWN_LINE_TYPES as P,INGROWN_CAMERA_MODES as q,normalizeIngrownLine as C}from"./ingrown.js";const $=a=>a.type==="number"||a.dataset?.numberInput==="true",I=["none","revealBlock","hideBlock","skipBlock","setFlag","sound","particles","bgColor"],p=a=>String(a??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),L="arc: a gentle curve · wave: curly · hook: curls at the root · pin: doubles back on itself · loop: crosses itself once · knot: tangled · coil: a spiral · giant: a big deep spiral · spring: a run of curls, twisting on itself · eight: twisted into a figure eight · fold: zig-zags back and forth · bridge: a curve of text already out, going in through two pores close together — pull the curve and it comes out of both sides",N="Where the next set of lines is. right/left/down/up: the rounds lie side by side across a wider page, and when one is cleared the view pans to the next. none: the next round grows in where you are.";export function defaultIngrownConfig(){return{fontSize:20,camera:"right",panTime:1.8,resistance:1,snapTolerance:1,openEffort:1,painRate:1,gravity:1,pores:1,sound:!0,patches:[{fuzz:10,fuzzWords:"",lines:[{text:"una frase que creció hacia dentro",type:"arc"},{text:"otra que dio la vuelta antes de salir",type:"pin",snags:1}]}]}}function f(a){const e=Array.isArray(a)?a[0]:a;if(!e)return{action:"none",target:""};const d=e.type||e.action||"none";return{action:I.includes(d)?d:"none",target:e.blockId||e.target||e.name||e.preset||e.color||""}}function W(a,e){if(!(!a||a==="none")){if(a==="revealBlock"||a==="hideBlock"||a==="skipBlock")return{type:a,blockId:e};if(a==="setFlag"||a==="sound")return{type:a,name:e};if(a==="particles")return{type:"particles",preset:e||"spark"};if(a==="bgColor")return{type:"bgColor",color:e}}}function w(a,e,d,i){const s=W(d,i);s?a[e]=s:delete a[e]}const o=(a,e,d,i="editor-row inline")=>`<div class="${i}"><label data-help="${p(e)}">${a}</label>${d}</div>`,h=(a,e,d,i,s,m="")=>`<input data-k="${a}" type="number" min="${d}" max="${i}" step="${s}" value="${p(e)}" data-help="${p(m)}">`,E=(a,e,d)=>`<select ${a}="${e}">${I.map(i=>`<option value="${i}" ${i===d?"selected":""}>${i}</option>`).join("")}</select>`;export function renderIngrownEditor(a,e,d){if(!e){a.innerHTML=`<div class="editor-actions"><button type="button" data-ig="enable" data-help="Bury lines of text under this scene's page: rub a dark tip open, then pull the line out slowly.">Add ingrown lines</button></div>`,a.querySelector("[data-ig=enable]").addEventListener("click",()=>d.onEnable());return}const i=d.ui;e.patches=Array.isArray(e.patches)&&e.patches.length?e.patches:defaultIngrownConfig().patches,i.patchIdx=Math.max(0,Math.min(e.patches.length-1,i.patchIdx||0));const s=e.patches[i.patchIdx];s.lines=Array.isArray(s.lines)?s.lines:[];const m="ingrownBlockIds",b=f(e.onComplete),k=f(s.onClear),z=Array.isArray(e.textPool)?e.textPool.join(`
`):String(e.textPool||""),T=(t,l)=>{const n=C(t),r=f(t.onExtract);return`<div class="tie-item ig-line${l===i.lineIdx?" is-selected":""}" data-li="${l}">
      <div class="tie-top">
        <span class="ig-line-num" data-help="Line number (shown on the page while Move lines is on)">${l+1}</span>
        <input data-lk="text" type="text" value="${p(t.text)}" placeholder="buried text…" data-help="The buried text. Its first letters are the dark tip in the pore; the rest comes out in order.">
        <button type="button" class="ig-line-dup" data-help="Duplicate this line">⧉</button>
        <button type="button" class="ig-line-del danger-icon-button" data-help="Remove this line">×</button>
      </div>
      <div class="editor-grid-2">
        ${o("Shape",L,`<select data-lk="type">${P.map(y=>`<option value="${y}" ${y===n.type?"selected":""}>${y}</option>`).join("")}</select>`)}
        ${o("Depth","How deep it lies (0–1): deeper = more rubbing to open, slower and heavier to pull, fainter. Empty = random for its shape.",`<input data-lk="depth" type="number" min="0" max="1" step="0.05" value="${n.depth??""}" placeholder="auto">`)}
        ${o("Snags","Gaps between words where it catches; a firm tug gets it through.",`<input data-lk="snags" type="number" min="0" max="6" step="1" value="${n.snags}">`)}
        ${o("Hidden","Fraction of the text that runs deeper than you can see (0–0.9): longer than it looks.",`<input data-lk="hidden" type="number" min="0" max="0.9" step="0.05" value="${n.hidden}">`)}
        ${o("Pale","Pale ink, like a white hair.",`<input data-lk="white" type="checkbox" ${n.white?"checked":""}>`)}
        ${o("Chain","Pulling it out drags the tips of nearby buried lines out too.",`<input data-lk="chain" type="checkbox" ${n.chain?"checked":""}>`)}
      </div>
      ${o("Text EN","English version of the text (used when the page is in English). Empty = the main text.",`<input data-lk="textEn" type="text" value="${p(t.textEn||"")}" placeholder="(same as main)">`,"editor-row")}
      ${o("Twin","A second line joined to the root of this one: as you pull, it follows the first out.",`<input data-lk="twin" type="text" value="${p(n.twin)}" placeholder="(none)">`,"editor-row")}
      ${o("Twin EN","English version of the twin.",`<input data-lk="twinEn" type="text" value="${p(t.twinEn||"")}" placeholder="(same as main)">`,"editor-row")}
      <div class="editor-grid-2">
        ${o("X","Centre across the page (0–1). Empty = placed automatically. Drag it with Move lines.",`<input data-lk="x" type="number" min="0" max="1" step="0.01" value="${n.x??""}" placeholder="auto">`)}
        ${o("Y","Centre down the buried area (0–1). Empty = automatic.",`<input data-lk="y" type="number" min="0" max="1" step="0.01" value="${n.y??""}" placeholder="auto">`)}
        ${o("Angle","Direction it grows from the tip (degrees). Empty = random. With Move lines, drag the numbered tip to turn it.",`<input data-lk="angle" type="number" min="-360" max="720" step="1" value="${n.angle??""}" placeholder="auto">`)}
        ${o("On extract","What happens when this line comes out whole.",E("data-lk","lineAction",r.action))}
        <div class="editor-row inline ig-line-target" style="display:${r.action==="none"?"none":"grid"}"><label data-help="Block id, flag, sound, particle preset or colour">Target</label><input data-lk="lineTarget" type="text" list="${m}" value="${p(r.target)}"></div>
      </div>
    </div>`};a.innerHTML=`
    <div class="ig-editor">
      <div class="editor-row">
        <label data-help="Canvas tools">Canvas tool</label>
        <div class="lineart-draw-tools ig-tools">
          <button type="button" data-ig-tool="move" class="${i.tool==="move"?"active":""}" aria-pressed="${i.tool==="move"}" data-help="Drag lines on the page to move them; drag a line's numbered tip to turn it. Click a line to select it here.">Move lines</button>
          <button type="button" data-ig="restart" data-help="Bury everything again, from the first round">Restart</button>
          <button type="button" data-ig="auto" data-help="Forget set positions and angles in this round so its lines are placed automatically">Auto-place</button>
          <button type="button" data-ig="disable" class="danger-icon-button" data-help="Remove ingrown lines from this scene">×</button>
        </div>
      </div>
      <div class="editor-grid-2">
        ${o("Font size","Size of the letters (px, adapts to the screen).",h("fontSize",e.fontSize??20,8,48,1))}
        ${o("Area height","Height of the buried area in px. 0 = one screen.",h("height",e.height??0,0,6e3,10))}
        ${o("Resistance","How hard lines are to draw out (×). Higher = slower.",h("resistance",e.resistance??1,.2,5,.1))}
        ${o("Snap at","How much stretch a line takes before it snaps (×).",h("snapTolerance",e.snapTolerance??1,.3,4,.1))}
        ${o("Open effort","How much rubbing opens a pore (×).",h("openEffort",e.openEffort??1,.2,5,.1))}
        ${o("Pain","How fast rubbing bare page makes it flinch (×). 0 = never.",h("painRate",e.painRate??1,0,5,.1))}
        ${o("Gravity","Gravity on pulled text (× PeelType letters).",h("gravity",e.gravity??1,0,3,.1))}
        ${o("Pores","Density of the page’s pores. 0 = none.",h("pores",e.pores??1,0,3,.1))}
        ${o("Ink","Colour of the lines. Empty = the scene’s text colour.",`<input data-k="ink" type="text" value="${p(e.ink||"")}" placeholder="scene colour">`)}
        ${o("Pale ink","Colour of pale lines.",`<input data-k="paleInk" type="color" value="${p(e.paleInk||"#a39c93")}">`)}
        ${o("Font","Font family. Empty = the scene’s font.",`<input data-k="fontFamily" type="text" value="${p(e.fontFamily||"")}" placeholder="scene font">`)}
        ${o("Bold","Bold letters.",`<input data-k="bold" type="checkbox" ${e.bold?"checked":""}>`)}
        ${o("Black & white","Scratches and dust in ink instead of red.",`<input data-k="mono" type="checkbox" ${e.mono?"checked":""}>`)}
        ${o("Pore reach","How far from a pore you can rub it open or grab its line (×).",h("hitScale",e.hitScale??1,.5,4,.1))}
        ${o("Pore reach (touch)","Extra reach on touch screens, on top of Pore reach (×).",h("touchHitScale",e.touchHitScale??1,.5,4,.1))}
        ${o("Red scratches","Scratch lines keep their red, even in black & white.",`<input data-k="colorScratches" type="checkbox" ${e.colorScratches?"checked":""}>`)}
        ${o("Meaty pores","Pores keep their red (even in black & white) and are a little bigger and stronger, so they read better.",`<input data-k="meatyPores" type="checkbox" ${e.meatyPores?"checked":""}>`)}
        ${o("Parallax","The page sways a little against the cursor (px; 0 = still).",h("parallax",e.parallax??0,0,60,1))}
        ${o("Sound","Scraping, sliding, strain and pop sounds.",`<input data-k="sound" type="checkbox" ${e.sound!==!1?"checked":""}>`)}
        ${o("Camera",N,`<select data-k="camera">${q.map(t=>`<option value="${t}" ${t===(e.camera||"none")?"selected":""}>${t==="none"?"none (grow in place)":"pan "+t}</option>`).join("")}</select>`)}
        ${o("Pan time","Seconds the camera takes to glide to the next set.",h("panTime",e.panTime??1.8,.3,6,.1))}
        ${o("Endless","After the last round (or for rounds with no lines), keep growing random lines from the text pool.",`<input data-k="endless" type="checkbox" ${e.endless?"checked":""}>`)}
        ${o("On complete","What happens when the last round is cleared.",E("data-k","completeAction",b.action))}
        <div class="editor-row inline" style="display:${b.action==="none"?"none":"grid"}"><label>Target</label><input data-k="completeTarget" type="text" list="${m}" value="${p(b.target)}"></div>
      </div>
      ${o("Text pool","One line per row. Endless mode grows random lines from these.",`<textarea data-k="textPool" rows="3" placeholder="one line per row">${p(z)}</textarea>`,"editor-row")}
      ${o("Pool EN","English text pool, one line per row. Empty = the main pool.",`<textarea data-k="textPoolEn" rows="3" placeholder="one line per row">${p(Array.isArray(e.textPoolEn)?e.textPoolEn.join(`
`):e.textPoolEn||"")}</textarea>`,"editor-row")}
      <div class="editor-row inline">
        <label data-help="Each round is a set of buried lines. When all are out, the next round grows in.">Round</label>
        <div class="ig-round-row">
          <select data-k="patchSel">${e.patches.map((t,l)=>`<option value="${l}" ${l===i.patchIdx?"selected":""}>${l+1} (${(t.lines||[]).length} lines)</option>`).join("")}</select>
          <button type="button" data-ig="patchAdd" data-help="Add a round after this one">+</button>
          <button type="button" data-ig="patchUp" data-help="Move this round earlier">↑</button>
          <button type="button" data-ig="patchDel" class="danger-icon-button" data-help="Delete this round">×</button>
        </div>
      </div>
      <div class="editor-grid-2">
        ${o("Fuzz","Short words already standing out of pores (pinch and pluck).",`<input data-pk="fuzz" type="number" min="0" max="80" step="1" value="${s.fuzz??10}">`)}
        ${o("Fuzz words","Words for the fuzz, separated by spaces.",`<input data-pk="fuzzWords" type="text" value="${p(s.fuzzWords||"")}" placeholder="sí no ya…">`)}
        ${o("Fuzz EN","English fuzz words. Empty = the main ones.",`<input data-pk="fuzzWordsEn" type="text" value="${p(s.fuzzWordsEn||"")}" placeholder="yes no so…">`)}
        ${o("Offset X","Where this round lies, in screens across (camera mode only). Empty = next along the camera direction.",`<input data-pk="offsetX" type="number" step="0.1" value="${s.offset?.x??""}" placeholder="auto">`)}
        ${o("Offset Y","Where this round lies, in screens down (camera mode only). Empty = next along the camera direction.",`<input data-pk="offsetY" type="number" step="0.1" value="${s.offset?.y??""}" placeholder="auto">`)}
        ${o("On clear","What happens when this round’s lines are all out.",E("data-pk","clearAction",k.action))}
        <div class="editor-row inline" style="display:${k.action==="none"?"none":"grid"}"><label>Target</label><input data-pk="clearTarget" type="text" list="${m}" value="${p(k.target)}"></div>
      </div>
      <div class="ig-lines tie-list">${s.lines.map(T).join("")}</div>
      <div class="editor-actions"><button type="button" data-ig="lineAdd" data-help="Add a buried line to this round">+ Line</button></div>
      <datalist id="${m}">${(d.blockIds||[]).map(t=>`<option value="${p(t)}"></option>`).join("")}</datalist>
    </div>`;let S=0;const u=(t=!0,l=!1,n=0)=>{clearTimeout(S);const r=()=>{d.onChange(e,{remount:t}),l&&renderIngrownEditor(a,e,d)};n?S=setTimeout(r,n):r()};a.querySelector('[data-k="paleInk"]')?.addEventListener("input",t=>d.onPreview?.(t.target.value));const v=t=>t.type==="checkbox"?t.checked:t.value,x=t=>t.tagName==="SELECT"||t.type==="checkbox"||t.type==="color"?"change":"input";a.querySelectorAll("[data-k]").forEach(t=>t.addEventListener(x(t),l=>{const n=t.dataset.k,r=v(t);if(n==="patchSel"){i.patchIdx=Number(r),i.lineIdx=-1,d.onShowPatch?.(i.patchIdx),renderIngrownEditor(a,e,d);return}if(n==="completeAction"||n==="completeTarget"){w(e,"onComplete",a.querySelector('[data-k="completeAction"]').value,a.querySelector('[data-k="completeTarget"]').value.trim()),u(!0,n==="completeAction");return}if(n==="textPool"||n==="textPoolEn"){const y=String(r).split(`
`).map(c=>c.trim()).filter(Boolean);y.length||n==="textPool"?e[n]=y:delete e[n]}else $(t)?r===""?delete e[n]:e[n]=Number(r):t.type==="text"&&!String(r).trim()?delete e[n]:e[n]=r;u(!0,!1,l.type==="input"?450:0)})),a.querySelectorAll("[data-pk]").forEach(t=>t.addEventListener(x(t),l=>{const n=t.dataset.pk,r=v(t);if(n==="clearAction"||n==="clearTarget"){w(s,"onClear",a.querySelector('[data-pk="clearAction"]').value,a.querySelector('[data-pk="clearTarget"]').value.trim()),u(!0,n==="clearAction");return}if(n==="offsetX"||n==="offsetY"){const y=a.querySelector('[data-pk="offsetX"]').value,c=a.querySelector('[data-pk="offsetY"]').value;y===""&&c===""?delete s.offset:s.offset={x:Number(y)||0,y:Number(c)||0},u(!0,!1,l.type==="input"?450:0);return}s[n]=$(t)?Number(r)||0:r,u(!0,!1,l.type==="input"?450:0)})),a.querySelectorAll(".ig-line").forEach(t=>{const l=Number(t.dataset.li),n=s.lines[l];t.addEventListener("focusin",()=>{i.lineIdx!==l&&(i.lineIdx=l,a.querySelectorAll(".ig-line").forEach(r=>r.classList.toggle("is-selected",r===t)),d.onSelectLine?.(l))}),t.querySelectorAll("[data-lk]").forEach(r=>r.addEventListener(x(r),y=>{const c=r.dataset.lk,g=v(r);if(c==="lineAction"||c==="lineTarget"){const A=t.querySelector('[data-lk="lineAction"]').value;w(n,"onExtract",A,t.querySelector('[data-lk="lineTarget"]').value.trim()),t.querySelector(".ig-line-target").style.display=A==="none"?"none":"grid",u(!1);return}r.type==="checkbox"?g?n[c]=!0:delete n[c]:$(r)?g===""?delete n[c]:n[c]=Number(g):(c==="twin"||c==="textEn"||c==="twinEn")&&!String(g).trim()?delete n[c]:n[c]=g,u(!0,!1,y.type==="input"?500:0)})),t.querySelector(".ig-line-del").addEventListener("click",()=>{s.lines.splice(l,1),i.lineIdx=-1,u(!0,!0)}),t.querySelector(".ig-line-dup").addEventListener("click",()=>{const r=structuredClone(n);delete r.x,delete r.y,s.lines.splice(l+1,0,r),i.lineIdx=l+1,u(!0,!0)})}),a.querySelectorAll("[data-ig-tool]").forEach(t=>t.addEventListener("click",()=>{i.tool=i.tool===t.dataset.igTool?"off":t.dataset.igTool,d.onTool?.(i.tool),renderIngrownEditor(a,e,d)})),a.querySelectorAll("[data-ig]").forEach(t=>t.addEventListener("click",()=>{const l=t.dataset.ig;if(l==="restart"){d.onRestart?.();return}if(l==="disable"){d.onDisable?.();return}if(l==="auto"){s.lines.forEach(n=>{delete n.x,delete n.y,delete n.angle}),u(!0,!0);return}if(l==="lineAdd"){s.lines.push({text:"una línea nueva bajo la página",type:"arc"}),i.lineIdx=s.lines.length-1,u(!0,!0);return}if(l==="patchAdd"){e.patches.splice(i.patchIdx+1,0,{fuzz:s.fuzz??10,fuzzWords:s.fuzzWords||"",lines:[{text:"otra frase, más adentro",type:"arc"}]}),i.patchIdx+=1,i.lineIdx=-1,u(!0,!0),d.onShowPatch?.(i.patchIdx);return}if(l==="patchUp"&&i.patchIdx>0){const[n]=e.patches.splice(i.patchIdx,1);e.patches.splice(i.patchIdx-1,0,n),i.patchIdx-=1,u(!0,!0);return}l==="patchDel"&&e.patches.length>1&&(e.patches.splice(i.patchIdx,1),i.patchIdx=Math.max(0,i.patchIdx-1),i.lineIdx=-1,u(!0,!0))})),i.lineIdx>=0&&a.querySelector(`.ig-line[data-li="${i.lineIdx}"]`)?.scrollIntoView?.({block:"nearest"})}
