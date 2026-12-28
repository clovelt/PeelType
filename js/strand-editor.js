import{momentsHtml as c,bindMoments as u}from"./moment-actions.js";const w=s=>s.type==="number"||s.dataset?.numberInput==="true",o=s=>String(s??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),t=(s,e,n,i="editor-row inline")=>`<div class="${i}"><label data-help="${o(e)}">${s}</label>${n}</div>`,a=(s,e,n,i,h)=>`<input data-k="${s}" type="number" min="${n}" max="${i}" step="${h}" value="${o(e)}">`;export function defaultStrandConfig(){return{text:"compartimos el mismo hilo hasta el final",textEn:"we shared the same thread until the end",cordText:"y luego lo oscuro",cordTextEn:"and then the dark",darkText:"las luces estaban apagadas, y aun así daría un bocado si pudiera",darkTextEn:"lights were off, yet i'd still grab a bite if i could"}}export function renderStrandEditor(s,e,n){if(!e){s.innerHTML='<div class="editor-actions"><button type="button" data-st="enable" data-help="Two faces sharing one strand of spaghetti that is a line of poetry. Pluck it like a guitar string to bring them closer; then a cord falls, and pulling it turns the lights out.">Add one strand</button></div>',s.querySelector("[data-st=enable]").addEventListener("click",()=>n.onEnable());return}s.innerHTML=`
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Back to the start: faces apart, no cord, lights on">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-st="restart" data-help="Back to the start: faces apart, no cord, lights on">Restart</button>
          <button type="button" data-st="disable" class="danger-icon-button" data-help="Remove One strand from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="Shape: drag the points of the faces, the mouths and the ears on the page to redraw them.">Drawing</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-st="shape" class="${n.ui?.tool==="shape"?"active":""}" aria-pressed="${n.ui?.tool==="shape"}" data-help="Drag the points of the faces, the mouths and the ears on the page. Moving a mouth starts the strand again.">Shape</button>
          <button type="button" data-st="resetShape" ${e.shape?"":"disabled"} data-help="Back to the faces of the original sketch">Reset shape</button>
        </div>
      </div>
      ${t("Strand","The strand between their mouths: a line of poetry. If it is shorter than the gap, the faces start closer.",`<textarea data-k="text" rows="2">${o(e.text)}</textarea>`,"editor-row")}
      ${t("Strand EN","The strand in English (empty: the same text).",`<textarea data-k="textEn" rows="2">${o(e.textEn)}</textarea>`,"editor-row")}
      ${t("Cord","The pull-cord that falls from the sky once the faces are close; its knob hangs at the end.",`<textarea data-k="cordText" rows="2">${o(e.cordText)}</textarea>`,"editor-row")}
      ${t("Cord EN","The cord in English (empty: the same text).",`<textarea data-k="cordTextEn" rows="2">${o(e.cordTextEn)}</textarea>`,"editor-row")}
      ${t("In the dark","A sentence in white, left on the black page when the lights go out. It peels off. Empty: just black.",`<textarea data-k="darkText" rows="2">${o(e.darkText)}</textarea>`,"editor-row")}
      ${t("In the dark EN","The sentence in the dark in English (empty: the same text).",`<textarea data-k="darkTextEn" rows="2">${o(e.darkTextEn)}</textarea>`,"editor-row")}
      ${t("Plucks","How many plucks bring the faces close.",a("plucks",e.plucks??6,1,40,1))}
      ${t("Pluck at","How far (letters) to pull the strand aside before letting go counts as a pluck.",a("pluckAt",e.pluckAt??1,.2,8,.1))}
      ${t("Close at","Mouth to mouth when they are close, px when the drawing is 900 px tall (96 ≈ an inch).",a("closeGap",e.closeGap??96,20,600,1))}
      ${t("Pull at","How hard (letters of stretch) to pull the cord to turn the lights out.",a("pullAt",e.pullAt??1.4,.3,10,.1))}
      ${t("Start sag","How low the middle of the strand hangs at the start, px when the drawing is 900 px tall. They eat the rest.",a("startSag",e.startSag??20,0,400,1))}
      ${t("End sag","How low the middle of the strand hangs when they are close, px when the drawing is 900 px tall (0 = straight).",a("endSag",e.endSag??2,0,400,1))}
      ${t("Gape","How far the line parts (× the letter size), like the crack opening or lips swallowing. 0 = never.",a("gape",e.gape??.9,0,3,.05))}
      ${t("Gape width","How far along the lips the opening reaches (px when the drawing is 900 px tall).",a("gapeWidth",e.gapeWidth??44,1,200,1))}
      ${t("Tremble","How strongly it trembles when hit (0 = never).",a("tremble",e.tremble??0,0,6,.1))}
      ${t("Tremble speed","Shivers per second.",a("trembleSpeed",e.trembleSpeed??3,.2,20,.1))}
      ${t("Tremble time","Seconds until a tremble calms down.",a("trembleTime",e.trembleTime??1.2,.1,20,.1))}
      ${t("Font size","Letter size, px when the drawing is 900 px tall.",a("fontSize",e.fontSize??13,8,48,1))}
      ${t("Line width","Thickness of the lines of the faces, px when the drawing is 900 px tall.",a("lineWidth",e.lineWidth??2.2,.5,12,.1))}
      ${t("Wave","How uneven the ink lines are (0 = smooth).",a("wave",e.wave??2.5,0,14,.5))}
      ${t("Parallax","The page sways a little against the cursor (px; 0 = still).",a("parallax",e.parallax??10,0,60,1))}
      ${t("Head tilt","How far each face tilts towards the cursor, or the finger (degrees; 0 = still).",a("tilt",e.tilt??6,0,20,.5))}
      ${t("Dance","The two faces drift against each other with the cursor's height: up, the left one sinks and the right one rises (px when the drawing is 900 px tall; 0 = still). Mouse only.",a("dance",e.dance??0,0,60,1))}
      ${t("Gravity","How heavy the letters are.",a("gravity",e.gravity??1,0,3,.05))}
      ${t("Bold","Bold letters.",`<input data-k="bold" type="checkbox" ${e.bold!==!1?"checked":""}>`)}
      ${t("Sound","The twang and the light switch.",`<input data-k="sound" type="checkbox" ${e.sound!==!1?"checked":""}>`)}
    </div>`,s.querySelector(".tw-editor")?.insertAdjacentHTML("beforeend",c(e,[{key:"pluck",label:"Strand plucked",help:"Each time the strand is plucked."},{key:"close",label:"They are close",help:"When the faces are close and the cord falls."},{key:"cordPull",label:"Cord pulled",help:"When the cord is pulled. With nothing set, the page goes black."}]));let i=0;const h=(r=0)=>{clearTimeout(i);const d=()=>n.onChange(e);r?i=setTimeout(d,r):d()};u(s,e,()=>h()),s.querySelectorAll("[data-k]").forEach(r=>r.addEventListener(r.type==="checkbox"?"change":"input",d=>{const l=r.dataset.k,p=r.type==="checkbox"?r.checked:r.value;(l==="textEn"||l==="cordTextEn"||l==="darkTextEn")&&!String(p).trim()?delete e[l]:w(r)?p===""?delete e[l]:e[l]=Number(p):e[l]=p,h(d.type==="input"?400:0)})),s.querySelectorAll("[data-st]").forEach(r=>r.addEventListener("click",()=>{r.dataset.st==="restart"&&n.onRestart?.(),r.dataset.st==="disable"&&n.onDisable?.(),r.dataset.st==="shape"&&n.onTool?.(n.ui?.tool==="shape"?"off":"shape"),r.dataset.st==="resetShape"&&n.onResetShape?.()}))}
