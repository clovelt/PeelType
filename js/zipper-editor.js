import{momentsHtml as c,bindMoments as w}from"./moment-actions.js";const b=n=>n.type==="number"||n.dataset?.numberInput==="true",p=n=>String(n??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),a=(n,e,l,i="editor-row inline")=>`<div class="${i}"><label data-help="${p(e)}">${n}</label>${l}</div>`,o=(n,e,l,i,d)=>`<input data-k="${n}" type="number" min="${l}" max="${i}" step="${d}" value="${p(e)}">`;export function defaultZipperConfig(){return{left:"nada nunca os podrá separar, aunque lo intentéis",leftEn:"nothing will ever be able to tear you apart even if you try",right:"poca gente entenderá la explicación de lo ocurrido",rightEn:"few people will understand what happened, no matter how hard",under:"acurrucados sentados sobre algo flotante, dormidos a la luz de la luna. os decís que fue increíble, que nunca habíais conectado así con alguien y que necesitaríais un tiempo para procesar todo",underEn:"snuggled up, sitting on something floating, asleep in the moonlight. you tell each other it was incredible, that you've never connected with someone like that before, and that you'll need some time to process it all"}}export function renderZipperEditor(n,e,l){if(!e){n.innerHTML='<div class="editor-actions"><button type="button" data-zp="enable" data-help="Two lines of poetry zipped together so neither can be read. Pull the slider up and they part, showing a text underneath; then pull the lines off.">Add zipper</button></div>',n.querySelector("[data-zp=enable]").addEventListener("click",()=>l.onEnable());return}const i=(t,r)=>`<textarea data-k="${t}" rows="${r}">${p(e[t])}</textarea>`;n.innerHTML=`
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Zip it closed again, with both lines back in place">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-zp="restart" data-help="Zip it closed again, with both lines back in place">Restart</button>
          <button type="button" data-zp="disable" class="danger-icon-button" data-help="Remove the zipper from this scene">×</button>
        </div>
      </div>
      ${a("Left line","The line that opens to the left. It works best about as long as the right one: the shorter one is spaced out to match.",i("left",2),"editor-row")}
      ${a("Left line EN","The left line in English (empty: the same text).",i("leftEn",2),"editor-row")}
      ${a("Right line","The line that opens to the right.",i("right",2),"editor-row")}
      ${a("Right line EN","The right line in English (empty: the same text).",i("rightEn",2),"editor-row")}
      ${a("Underneath","The text hidden behind the zip, seen only through the opening. Its letters get smaller if it is long. Empty: nothing.",i("under",4),"editor-row")}
      ${a("Underneath EN","The hidden text in English (empty: the same text).",i("underEn",4),"editor-row")}
      ${a("Opening","How far each line opens to its side (degrees).",o("angle",e.angle??32,5,70,1))}
      ${a("Slider speed","How closely the slider follows the hand (1 = at once; lower is stiffer).",o("stiff",e.stiff??.3,.02,1,.01))}
      ${a("Glide","How far the slider runs on when you throw it up or down (0 = it stops at once, 1 = it hardly slows).",o("glide",e.glide??.9,0,1,.05))}
      ${a("Swing","How far the slider can tilt when you pull it sideways or it knocks against an end (degrees; 0 = never).",o("swing",e.swing??22,0,60,1))}
      ${a("Peel at","How far (letters) you pull before the next letter comes off.",o("peelAt",e.peelAt??.5,.05,8,.05))}
      ${a("Font size","Letter size, px when the drawing is 900 px tall.",o("fontSize",e.fontSize??15,6,48,1))}
      ${a("Line width","Thickness of the slider, px when the drawing is 900 px tall.",o("lineWidth",e.lineWidth??2.2,.5,12,.1))}
      ${a("Parallax","The page sways a little against the cursor (px; 0 = still).",o("parallax",e.parallax??10,0,60,1))}
      ${a("Gravity","How heavy the letters are.",o("gravity",e.gravity??1,0,3,.05))}
      ${a("Sound","The teeth of the zip and the ticks of the letters.",`<input data-k="sound" type="checkbox" ${e.sound!==!1?"checked":""}>`)}
    </div>`,n.querySelector(".tw-editor")?.insertAdjacentHTML("beforeend",c(e,[{key:"open",label:"Zip open",help:"When the slider reaches the top."},{key:"peel",label:"Line off",help:"Each time a whole line comes off."},{key:"bare",label:"Both lines off",help:"When both lines are off and only the hidden text is left."}]));let d=0;const u=(t=0)=>{clearTimeout(d);const r=()=>l.onChange(e);t?d=setTimeout(r,t):r()};w(n,e,()=>u()),n.querySelectorAll("[data-k]").forEach(t=>t.addEventListener(t.type==="checkbox"?"change":"input",r=>{const s=t.dataset.k,h=t.type==="checkbox"?t.checked:t.value;/En$/.test(s)&&!String(h).trim()?delete e[s]:b(t)?h===""?delete e[s]:e[s]=Number(h):e[s]=h,u(r.type==="input"?400:0)})),n.querySelectorAll("[data-zp]").forEach(t=>t.addEventListener("click",()=>{t.dataset.zp==="restart"&&l.onRestart?.(),t.dataset.zp==="disable"&&l.onDisable?.()}))}
