import{momentsHtml as p,bindMoments as u}from"./moment-actions.js";const c=e=>e.type==="number"||e.dataset?.numberInput==="true",m=e=>String(e??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),i=(e,t,n,s="editor-row inline")=>`<div class="${s}"><label data-help="${m(t)}">${e}</label>${n}</div>`,l=(e,t,n,s,o)=>`<input data-k="${e}" type="number" min="${n}" max="${s}" step="${o}" value="${m(t)}">`;export function defaultMastConfig(){return{text:"ya nadie llama a esta colina",textEn:"nobody calls this hill anymore",fontSize:18}}export function renderMastEditor(e,t,n){if(!t){e.innerHTML='<div class="editor-actions"><button type="button" data-mt="enable" data-help="A hill with a telephone mast; its line is the poem. Rip it off the mast and a phone rings.">Add telephone mast</button></div>',e.querySelector("[data-mt=enable]").addEventListener("click",()=>n.onEnable());return}e.innerHTML=`
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Put the line back on the mast">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-mt="restart" data-help="Put the line back on the mast">Restart</button>
          <button type="button" data-mt="disable" class="danger-icon-button" data-help="Remove the telephone mast from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="Hill: drag the points of the hill on the page to redraw it. The mast stands on it again when you let go.">Drawing</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-mt="hill" class="${n.ui?.tool==="hill"?"active":""}" aria-pressed="${n.ui?.tool==="hill"}" data-help="Drag the points of the hill on the page.">Hill</button>
          <button type="button" data-mt="resetHill" ${t.hill?"":"disabled"} data-help="Back to the original hill">Reset hill</button>
        </div>
      </div>
      ${i("Text","The poem: the telephone line, from the mast to the right edge of the page. The mast moves so the poem ends at the edge.",`<textarea data-k="text" rows="2">${m(t.text)}</textarea>`,"editor-row")}
      ${i("Text EN","The poem in English (empty: the same text).",`<textarea data-k="textEn" rows="2">${m(t.textEn)}</textarea>`,"editor-row")}
      ${i("Font size","Letter size, px when the drawing is 900px tall (it scales with the screen).",l("fontSize",t.fontSize??20,8,48,1))}
      ${i("Line width","Thickness of the hill and the mast, px when the drawing is 900px tall.",l("lineWidth",t.lineWidth??1.8,.5,12,.1))}
      ${i("Mast height","How tall the mast is (× the drawing's height).",l("mastHeight",t.mastHeight??.32,.05,.8,.01))}
      ${i("Mast at least at","The mast never stands further left than this (× the page width); a poem too long to fit runs off the edge.",l("minMastX",t.minMastX??.06,0,.9,.01))}
      ${i("Sag","How much longer the line is than straight (0 = taut).",l("sag",t.sag??.004,0,.5,.001))}
      ${i("Rip at","How hard you have to pull to rip it off the mast (letters of stretch).",l("rip",t.rip??3.5,.5,20,.1))}
      ${i("Ring after","Seconds of silence between the rip and the first ring.",l("ringAfter",t.ringAfter??1.2,0,10,.1))}
      ${i("Rings","How many times the phone rings (0 = it never rings).",l("rings",t.rings??6,0,40,1))}
      ${i("Gravity","How heavy the letters are.",l("gravity",t.gravity??1,0,3,.05))}
      ${i("Sound","The snap and the ring.",`<input data-k="sound" type="checkbox" ${t.sound!==!1?"checked":""}>`)}
    </div>`,e.querySelector(".tw-editor")?.insertAdjacentHTML("beforeend",p(t,[{key:"rip",label:"Line ripped",help:"When the line is ripped off the mast."},{key:"ring",label:"Phone rings",help:"When the phone starts ringing."}]));let s=0;const o=(a=0)=>{clearTimeout(s);const r=()=>n.onChange(t);a?s=setTimeout(r,a):r()};u(e,t,()=>o()),e.querySelectorAll("[data-k]").forEach(a=>a.addEventListener(a.type==="checkbox"?"change":"input",r=>{const h=a.dataset.k,d=a.type==="checkbox"?a.checked:a.value;h==="textEn"&&!String(d).trim()?delete t.textEn:c(a)?d===""?delete t[h]:t[h]=Number(d):t[h]=d,o(r.type==="input"?400:0)})),e.querySelectorAll("[data-mt]").forEach(a=>a.addEventListener("click",()=>{a.dataset.mt==="restart"&&n.onRestart?.(),a.dataset.mt==="disable"&&n.onDisable?.(),a.dataset.mt==="hill"&&n.onTool?.(n.ui?.tool==="hill"?"off":"hill"),a.dataset.mt==="resetHill"&&n.onResetHill?.()}))}
