import{momentsHtml as S,bindMoments as T}from"./moment-actions.js";import{DEFAULT_TAPEWORM_CURVE as $}from"./tapeworm.js";const H=a=>a.type==="number"||a.dataset?.numberInput==="true",E=["none","revealBlock","hideBlock","skipBlock","setFlag","sound","particles","bgColor"],p=a=>String(a??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");export function defaultTapewormConfig(){return{text:"",fontSize:18,hairScale:.92,gravity:1,sound:!0,curve:$.map(a=>a.slice()),hairs:[{text:"ups",textEn:"oops",at:.12,side:"below"},{text:"lento",textEn:"slow",at:.3,side:"below"},{text:"chao",textEn:"bye",at:.7,side:"below"},{text:"olé",textEn:"yay",at:.88,side:"below"}]}}function L(a){const e=Array.isArray(a)?a[0]:a;if(!e)return{action:"none",target:""};const r=e.type||"none";return{action:E.includes(r)?r:"none",target:e.blockId||e.name||e.preset||e.color||""}}function C(a,e){if(!(!a||a==="none")){if(a==="revealBlock"||a==="hideBlock"||a==="skipBlock")return{type:a,blockId:e};if(a==="setFlag"||a==="sound")return{type:a,name:e};if(a==="particles")return{type:"particles",preset:e||"spark"};if(a==="bgColor")return{type:"bgColor",color:e}}}const i=(a,e,r,o="editor-row inline")=>`<div class="${o}"><label data-help="${p(e)}">${a}</label>${r}</div>`,d=(a,e,r,o,k,m="")=>`<input data-k="${a}" type="number" min="${r}" max="${o}" step="${k}" value="${p(e)}" placeholder="${p(m)}">`;export function renderTapewormEditor(a,e,r){if(!e){a.innerHTML='<div class="editor-actions"><button type="button" data-tw="enable" data-help="A line with a strand of text hidden inside it, the tapeworm. Each hair you pluck joins the tapeworm and lets it out further; pluck them all and the whole piece comes down.">Add tapeworm</button></div>',a.querySelector("[data-tw=enable]").addEventListener("click",()=>r.onEnable());return}const o=r.ui,k=r.lang==="en";e.hairs=Array.isArray(e.hairs)?e.hairs:[],e.then!==void 0&&!Array.isArray(e.then)&&delete e.then;const m=1+(e.then?.length||0);o.stage=Math.max(0,Math.min(m-1,o.stage||0));const w=o.stage===0?e:e.then[o.stage-1];e.curve=Array.isArray(e.curve)&&e.curve.length>=2?e.curve:$.map(t=>t.slice());const A=e.hairs.filter(t=>String(k&&t.textEn?t.textEn:t.text||"").trim()).length,b=L(e.onCollapse),x="tapewormBlockIds",y=(t,l,n)=>`<button type="button" data-tw-tool="${t}" class="${o.tool===t?"active":""}" aria-pressed="${o.tool===t}" data-help="${p(n)}">${l}</button>`;a.innerHTML=`
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Canvas tools">Canvas tool</label>
        <div class="lineart-draw-tools tw-tools">
          ${y("curve","Curve","Drag the line's points. Click the line to add a point; double-click a point to remove it.")}
          ${y("hairs","Hairs","Slide hairs along the line. Click one to select it here.")}
          ${y("anchor","Anchor","Click the line where the tapeworm should hang from.")}
          <button type="button" data-tw="restart" data-help="Put everything back as it was">Restart</button>
          <button type="button" data-tw="disable" class="danger-icon-button" data-help="Remove the tapeworm from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="One tapeworm after another, sharing the hairs: the plucks are split evenly between them; when one is all out it falls and the next starts inside. Pick whose text to edit (the page shows it).">Tapeworm</label>
        <div class="lineart-draw-tools tw-stages">
          ${Array.from({length:m},(t,l)=>`<button type="button" data-tw-stage="${l}" class="${l===o.stage?"active":""}" aria-pressed="${l===o.stage}" data-help="Edit this tapeworm's text (the page shows it)">${l+1}</button>`).join("")}
          <button type="button" data-tw="stageAdd" data-help="Add a tapeworm that starts once this last one has fallen">+ Next</button>
          ${o.stage>0?'<button type="button" data-tw="stageDel" class="danger-icon-button" data-help="Remove this tapeworm">×</button>':""}
        </div>
      </div>
      ${i("Text","This tapeworm's own text, hidden inside at first and let out a share per plucked hair. Can be empty: then the tapeworm is only what you pluck.",`<textarea data-k="text" rows="2">${p(w.text||"")}</textarea>`,"editor-row")}
      ${i("Text EN","English version (shown when the page is in English). Empty = the main text.",`<textarea data-k="textEn" rows="2" placeholder="(same as main)">${p(w.textEn||"")}</textarea>`,"editor-row")}
      <div class="editor-grid-2">
        ${i("Collapse after",`How many hairs must be plucked before everything comes down (with several tapeworms, the plucks are split evenly between them). Empty = all of them (${A} here).`,d("collapseAfter",e.collapseAfter??"",1,99,1,"all"))}
        ${i("All out with","How many hairs are still left when the tapeworm has slid all the way out (each pluck before that lets out an equal share).",d("outWithLeft",e.outWithLeft??2,0,50,1))}
        ${i("Font","Font of the tapeworm and its hairs: a family name, or a CSS stack like ui-monospace, Menlo, monospace. Empty = the page font.",`<input data-k="fontFamily" type="text" value="${p(e.fontFamily||"")}" placeholder="page font">`)}
        ${i("Font size","Size of the tapeworm's letters (px, adapts to the screen).",d("fontSize",e.fontSize??20,8,48,1))}
        ${i("Hair size","Hair letters relative to the tapeworm's (×).",d("hairScale",e.hairScale??.85,.4,1.5,.05))}
        ${i("Gravity","Gravity on the letters (× PeelType letters).",d("gravity",e.gravity??1,0,3,.1))}
        ${i("Area height","Height of the area in px. 0 = one screen.",d("height",e.height??0,0,6e3,10))}
        ${i("Hole","A hole in the floor under the crack: whatever falls over it drops in.",`<input data-k="hole" type="checkbox" ${e.hole?"checked":""}>`)}
        ${i("Hole width","Width of the hole (× the page width).",d("holeWidth",e.holeWidth??.34,.08,.9,.01))}
        ${i("Grow to fit","Make the area taller than the screen so the whole tapeworm hangs free (page scrolls). Off: one screen.",`<input data-k="fitHeight" type="checkbox" ${e.fitHeight!==!1?"checked":""}>`)}
        ${i("Bold","Bold letters for the tapeworm and the hairs.",`<input data-k="bold" type="checkbox" ${e.bold?"checked":""}>`)}
        ${i("Face left","Mirror the tapeworm: its letters face left and it reads from the bottom up, so its text comes out of the crack in reading order.",`<input data-k="faceLeft" type="checkbox" ${e.faceLeft?"checked":""}>`)}
        ${i("Tracking","Letter spacing of the tapeworm and the hairs (× normal; lower = tighter).",d("tracking",e.tracking??1,.6,1.4,.02))}
        ${i("Add plucked","Plucked words join the tapeworm at the crack (so it ends up a remix of everything you plucked). Off: plucking only lets more of its own text out.",`<input data-k="addPlucked" type="checkbox" ${e.addPlucked!==!1?"checked":""}>`)}
        ${i("Pointy crack","The line comes to a sharp point where the tapeworm comes out (the highest point in the middle, or the control point at the anchor).",`<input data-k="pointy" type="checkbox" ${e.pointy!==!1?"checked":""}>`)}
        ${i("Wave","A slight cartoon wave along the line, in px (0 = smooth).",d("wave",e.wave??3,0,14,.5))}
        ${i("Gape","How far the line parts (× the letter size), like the crack opening or lips swallowing. 0 = never.",d("gape",e.gape??.55,0,3,.05))}
        ${i("Gape width","How far along the line the crack opens (line samples).",d("gapeWidth",e.gapeWidth??9,1,200,1))}
        ${i("Tremble","How strongly it trembles when hit (0 = never).",d("tremble",e.tremble??1,0,6,.1))}
        ${i("Tremble speed","Shivers per second.",d("trembleSpeed",e.trembleSpeed??3,.2,20,.1))}
        ${i("Tremble time","Seconds until a tremble calms down.",d("trembleTime",e.trembleTime??1.9,.1,20,.1))}
        ${i("Line width","How thick the butt line is, in px.",d("lineWidth",e.lineWidth??1.8,.5,12,.1))}
        ${i("Sound","Plucks, knocks and the collapse.",`<input data-k="sound" type="checkbox" ${e.sound!==!1?"checked":""}>`)}
        ${i("Whip fail","Pull the tapeworm hard and let go: it whips the butt and a scream plays.",`<input data-k="whipFail" type="checkbox" ${e.whipFail?"checked":""}>`)}
        ${i("Static after whip","After the whip: a second of static snow, and the poem starts over.",`<input data-k="whipStatic" type="checkbox" ${e.whipStatic!==!1?"checked":""}>`)}
        ${i("Scream sound","The sound file played after the whip (path from the page, e.g. sounds/tapeworm-grunt.mp3).",`<input data-k="painSound" type="text" value="${p(e.painSound??"sounds/tapeworm-pain.mp3")}">`)}
        ${i("On collapse","What happens when everything comes down.",`<select data-k="collapseAction">${E.map(t=>`<option value="${t}" ${t===b.action?"selected":""}>${t}</option>`).join("")}</select>`)}
        <div class="editor-row inline" style="display:${b.action==="none"?"none":"grid"}"><label>Target</label><input data-k="collapseTarget" type="text" list="${x}" value="${p(b.target)}"></div>
      </div>
      <div class="tw-hairs tie-list">
        ${e.hairs.map((t,l)=>`<div class="tie-item tw-hair${l===o.hairIdx?" is-selected":""}" data-hi="${l}">
            <div class="tie-top">
              <input data-hk="text" type="text" value="${p(t.text||"")}" placeholder="words" data-help="A few words. Plucking the hair adds them to the tapeworm, at the crack, so they come out next.">
              <input data-hk="textEn" type="text" value="${p(t.textEn||"")}" placeholder="EN" data-help="The same in English. Empty = the main words.">
              <button type="button" class="tw-hair-del danger-icon-button" data-help="Remove this hair">×</button>
            </div>
            <div class="editor-grid-2">
              ${i("Along","Where on the line it grows (0 = left end, 1 = right end). Or drag it with the Hairs tool.",`<input data-hk="at" type="number" min="0" max="1" step="0.01" value="${t.at??.5}">`)}
              ${i("Side","Which side of the line it grows from.",`<select data-hk="side"><option value="below" ${t.side!=="above"?"selected":""}>below</option><option value="above" ${t.side==="above"?"selected":""}>above</option></select>`)}
              ${i("Lean","How far the hair leans away from standing straight out of the line, in degrees (−80…80). Empty = almost straight out.",`<input data-hk="lean" type="number" min="-80" max="80" step="5" value="${t.lean??""}" placeholder="auto">`)}
              ${i("Sink","Positive: how much of the hair starts past the line (0.5 = half), so its word crosses it. Negative: it sits that much away from the line, on the skin.",`<input data-hk="sink" type="number" min="-3" max="3" step="0.05" value="${t.sink??""}" placeholder="0">`)}
              ${i("Angle","A fixed direction on the page, in degrees (-90 = straight up, 0 = right, 90 = down), for hairs on the skin away from the line. Empty = straight out of the line (plus Lean).",`<input data-hk="angle" type="number" min="-360" max="360" step="5" value="${t.angle??""}" placeholder="auto">`)}
              ${i("Curl","How much the hair bends along its length, in degrees (negative = the other way, 0 = straight). Empty = a little curl of its own.",`<input data-hk="curl" type="number" min="-180" max="180" step="5" value="${t.curl??""}" placeholder="auto">`)}
            </div>
          </div>`).join("")}
      </div>
      <div class="editor-actions">
        <button type="button" data-tw="hairAdd" data-help="Add a hair">+ Hair</button>
        <button type="button" data-tw="curveReset" data-help="Put the line back to its default shape">Reset curve</button>
      </div>
      <datalist id="${x}">${(r.blockIds||[]).map(t=>`<option value="${p(t)}"></option>`).join("")}</datalist>
    </div>`,a.querySelector(".tw-editor")?.insertAdjacentHTML("beforeend",S(e,[{key:"pluck",label:"Hair plucked",help:"Each time a hair is plucked."},{key:"lastPluck",label:"Last hair",help:"When the last hair is plucked."},{key:"whip",label:"Whip",help:"When a hard pull makes the tapeworm whip the butt."},{key:"collapse",label:"Collapse",help:"When the butt comes down."}]));let g=0;const c=(t=!0,l=!1,n=0)=>{clearTimeout(g);const s=()=>{r.onChange(e,{remount:t}),l&&renderTapewormEditor(a,e,r)};n?g=setTimeout(s,n):s()};T(a,e,()=>c(!0));const f=t=>t.tagName==="SELECT"||t.type==="checkbox"?"change":"input";a.querySelectorAll("[data-k]").forEach(t=>t.addEventListener(f(t),l=>{const n=t.dataset.k,s=t.type==="checkbox"?t.checked:t.value;if(n==="collapseAction"||n==="collapseTarget"){const v=a.querySelector('[data-k="collapseAction"]').value,u=a.querySelector('[data-k="collapseTarget"]').value.trim(),h=C(v,u);h?e.onCollapse=h:delete e.onCollapse,c(!0,n==="collapseAction");return}n==="text"||n==="textEn"?n==="textEn"&&!String(s).trim()?delete w[n]:w[n]=s:H(t)?s===""?delete e[n]:e[n]=Number(s):e[n]=s,c(!0,n==="text"||n==="textEn",l.type==="input"?500:0)})),a.querySelectorAll(".tw-hair").forEach(t=>{const l=Number(t.dataset.hi),n=e.hairs[l];t.addEventListener("focusin",()=>{o.hairIdx!==l&&(o.hairIdx=l,a.querySelectorAll(".tw-hair").forEach(s=>s.classList.toggle("is-selected",s===t)))}),t.querySelectorAll("[data-hk]").forEach(s=>s.addEventListener(f(s),v=>{const u=s.dataset.hk,h=s.value;u==="at"?n.at=Math.max(0,Math.min(1,Number(h)||0)):u==="lean"?h===""?delete n.lean:n.lean=Math.max(-80,Math.min(80,Number(h)||0)):u==="angle"?h===""?delete n.angle:n.angle=Math.max(-360,Math.min(360,Number(h)||0)):u==="sink"?h===""?delete n.sink:n.sink=Math.max(-3,Math.min(3,Number(h)||0)):u==="curl"?h===""?delete n.curl:n.curl=Math.max(-180,Math.min(180,Number(h)||0)):u==="textEn"&&!h.trim()?delete n.textEn:n[u]=u==="side"?h:h.replace(/\s+/g," "),c(!0,!["at","lean","curl","sink","angle"].includes(u),v.type==="input"?500:0)})),t.querySelector(".tw-hair-del").addEventListener("click",()=>{e.hairs.splice(l,1),o.hairIdx=-1,c(!0,!0)})}),a.querySelectorAll("[data-tw-tool]").forEach(t=>t.addEventListener("click",()=>{o.tool=o.tool===t.dataset.twTool?"off":t.dataset.twTool,r.onTool?.(o.tool),renderTapewormEditor(a,e,r)})),a.querySelectorAll("[data-tw-stage]").forEach(t=>t.addEventListener("click",()=>{o.stage=Number(t.dataset.twStage),o.hairIdx=-1,r.onStage?.(o.stage),renderTapewormEditor(a,e,r)})),a.querySelectorAll("[data-tw]").forEach(t=>t.addEventListener("click",()=>{const l=t.dataset.tw;if(l==="restart"){r.onRestart?.();return}if(l==="disable"){r.onDisable?.();return}if(l==="curveReset"){e.curve=$.map(n=>n.slice()),delete e.anchor,c(!0,!0);return}if(l==="hairAdd"){e.hairs.push({text:"",at:.5,side:"below"}),o.hairIdx=e.hairs.length-1,c(!0,!0);return}if(l==="stageAdd"){e.then=[...e.then||[],{text:""}],o.stage=e.then.length,o.hairIdx=-1,r.onStage?.(o.stage),c(!0,!0);return}l==="stageDel"&&o.stage>0&&(e.then.splice(o.stage-1,1),e.then.length||delete e.then,o.stage-=1,o.hairIdx=-1,r.onStage?.(o.stage),c(!0,!0))}))}
