const v=a=>a.type==="number"||a.dataset?.numberInput==="true",d=a=>String(a??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),s=(a,e,n,r="editor-row inline")=>`<div class="${r}"><label data-help="${d(e)}">${a}</label>${n}</div>`,c=(a,e,n,r,i)=>`<input data-k="${a}" type="number" min="${n}" max="${r}" step="${i}" value="${d(e)}">`;export function defaultInkConfig(){return{lineWidth:2.2,wave:2.5,step:12,strokes:[]}}export function renderInkEditor(a,e,n){if(!e){a.innerHTML=`<div class="editor-actions"><button type="button" data-ik="enable" data-help="Draw lines on the page by hand, in the game scenes' ink style (black, uneven corners), in any scene.">Add ink drawing</button></div>`,a.querySelector("[data-ik=enable]").addEventListener("click",()=>n.onEnable());return}const r=n.ui||{},i=(e.strokes||[]).length,u=(t,o,l)=>`<button type="button" data-ik-tool="${t}" class="${r.tool===t?"active":""}" aria-pressed="${r.tool===t}" data-help="${d(l)}">${o}</button>`;a.innerHTML=`
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Draw: drag on the page to draw a line. Erase: click a line, or drag across lines, to remove them.">Canvas tool</label>
        <div class="lineart-draw-tools tw-tools">
          ${u("draw","Draw","Drag on the page to draw a line.")}
          ${u("erase","Erase","Click a line on the page, or drag across lines, to remove them.")}
          <button type="button" data-ik="undo" data-help="Remove the last line drawn" ${i?"":"disabled"}>Undo line</button>
          <button type="button" data-ik="disable" class="danger-icon-button" data-help="Remove the ink drawing from this scene">×</button>
        </div>
      </div>
      <div class="editor-row"><label data-help="How many lines are drawn">Lines</label><span>${i}</span></div>
      ${s("Line width","Thickness, px when the drawing is 900 px tall (2.2 = the game scenes).",c("lineWidth",e.lineWidth??2.2,.3,20,.1))}
      ${s("Wave","How uneven the lines are (0 = smooth curves).",c("wave",e.wave??2.5,0,14,.5))}
      ${s("Corner spacing","How far apart the corners are (px at a 900-px drawing): smaller = more corners.",c("step",e.step??12,3,80,1))}
      ${s("Colour","Ink colour. Empty = the text colour of the scene.",`<input data-k="color" type="text" value="${d(e.color||"")}" placeholder="scene colour">`)}
      ${s("Parallax","The drawing sways a little against the cursor (px; 0 = still).",c("parallax",e.parallax??0,0,60,1))}
    </div>`;let p=0;const h=(t=0,o=!1)=>{clearTimeout(p);const l=()=>n.onChange(e,{remount:o});t?p=setTimeout(l,t):l()};a.querySelectorAll("[data-k]").forEach(t=>t.addEventListener("input",()=>{const o=t.dataset.k,l=t.value;v(t)?l===""?delete e[o]:e[o]=Number(l):l.trim()?e[o]=l.trim():delete e[o],h(300)})),a.querySelectorAll("[data-ik-tool]").forEach(t=>t.addEventListener("click",()=>n.onTool(r.tool===t.dataset.ikTool?"off":t.dataset.ikTool))),a.querySelectorAll("[data-ik]").forEach(t=>t.addEventListener("click",()=>{t.dataset.ik==="disable"&&n.onDisable(),t.dataset.ik==="undo"&&e.strokes?.length&&(e.strokes.pop(),h(0),renderInkEditor(a,e,n))}))}
