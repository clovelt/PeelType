import{momentsHtml as x,bindMoments as k}from"./moment-actions.js";import{DEFAULT_STAIRS_PAINTINGS as w,STAIRS_THINGS as b}from"./stairs.js";const v=i=>i.type==="number"||i.dataset?.numberInput==="true",r=i=>String(i??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),n=(i,e,l,h="editor-row inline")=>`<div class="${h}"><label data-help="${r(e)}">${i}</label>${l}</div>`,s=(i,e,l,h,p)=>`<input data-k="${i}" type="number" min="${l}" max="${h}" step="${p}" value="${r(e)}">`;export function defaultStairsConfig(){return{paintings:structuredClone(w)}}export function renderStairsEditor(i,e,l){if(!e){i.innerHTML='<div class="editor-actions"><button type="button" data-sc="enable" data-help="A staircase with pictures on its wall, each made of lines of poetry. Peel a line off and something comes tumbling down the stairs.">Add staircase</button></div>',i.querySelector("[data-sc=enable]").addEventListener("click",()=>l.onEnable());return}const h=Array.isArray(e.paintings)?e.paintings:w,p=Array.isArray(e.things)?e.things.join(", "):String(e.things??b.join(", ")),$=h.map((t,a)=>`
      <div class="editor-row">
        <label data-help="A picture on the wall: each row of its text hangs as one line under the nail.">Picture ${a+1}</label>
        <div class="lineart-draw-tools tw-tools"><button type="button" data-sc="removePic" data-p="${a}" class="danger-icon-button" data-help="Take this picture (and its nail) off the wall">×</button></div>
      </div>
      ${n("Text","The lines of this picture, one per row: each row hangs side by side under the nail and peels off on its own.",`<textarea data-p="${a}" data-pk="text" rows="${Math.max(2,String(t.text??"").split(`
`).length)}">${r(t.text)}</textarea>`,"editor-row")}
      ${n("Text EN","The lines of this picture in English, one per row (empty: the same text).",`<textarea data-p="${a}" data-pk="textEn" rows="${Math.max(2,String(t.textEn??"").split(`
`).length)}">${r(t.textEn)}</textarea>`,"editor-row")}
      ${n("Nail at","Where its nail is on the wall: across and down, in the sketch's own px (the drawing is 1150 wide, 1147 tall). The lines hang under it.",`<input data-p="${a}" data-pk="x" type="number" min="-200" max="1350" step="1" value="${r(t.x??575)}"><input data-p="${a}" data-pk="y" type="number" min="-200" max="1350" step="1" value="${r(t.y??570)}">`)}`).join("");i.innerHTML=`
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Hang the pictures back on the wall and clear the baggage away">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-sc="restart" data-help="Hang the pictures back on the wall and clear the baggage away">Restart</button>
          <button type="button" data-sc="disable" class="danger-icon-button" data-help="Remove the staircase from this scene">×</button>
        </div>
      </div>
      ${$}
      <div class="editor-actions"><button type="button" data-sc="addPic" data-help="Hang one more picture on the wall, with its own nail">Add picture</button></div>
      ${n("Baggage",`What comes down the stairs, in this order, round and round: ${b.join(", ")}.`,`<input data-k="things" type="text" value="${r(p)}">`,"editor-row")}
      ${n("Baggage size","How big the baggage is (1 = as it fits the sketch's steps).",s("thingSize",e.thingSize??1,.3,3,.05))}
      ${n("Baggage weight","How heavy the baggage is (1 = a suitcase weighs 30 and the trunk 55; a letter 0.25).",s("thingWeight",e.thingWeight??1,.1,10,.1))}
      ${n("Grip","How much the baggage grips the steps, the floor and each other (0 = ice; more and it gets stuck on the stairs).",s("friction",e.friction??.3,0,1.5,.05))}
      ${n("Air","How much of its speed the baggage keeps each tick (1 = nothing slows it; lower and it floats down and stops on the steps).",s("thingDrag",e.thingDrag??.998,.9,1,.001))}
      ${n("Push","How fast the baggage comes in sideways (px a tick when the drawing is 900 px tall).",s("push",e.push??1.6,0,8,.1))}
      ${n("Falls after","Seconds between a line coming off the wall and the baggage coming in.",s("dropDelay",e.dropDelay??.35,0,10,.05))}
      ${n("Peel at","How far (letters) past the loose part you pull before the next letter comes off the wall.",s("peelAt",e.peelAt??.5,.05,8,.05))}
      ${n("Peel speed","The most letters that come off the wall in a second, however hard you pull.",s("peelSpeed",e.peelSpeed??30,1,120,1))}
      ${n("Hand","How much the hand can lift (a suitcase weighs 30, the trunk 55): heavier than this it only drags.",s("hand",e.hand??90,5,1e3,5))}
      ${n("Font size","Letter size, px when the drawing is 900 px tall.",s("fontSize",e.fontSize??12,6,48,1))}
      ${n("Line width","Thickness of the staircase and the baggage, px when the drawing is 900 px tall.",s("lineWidth",e.lineWidth??2.2,.5,12,.1))}
      ${n("Wave","How uneven the ink lines are (0 = smooth).",s("wave",e.wave??2.5,0,14,.5))}
      ${n("Nail size","How wide the nails are (× the line width; 0 = no nails).",s("nailSize",e.nailSize??2.6,0,12,.1))}
      ${n("Parallax","The page sways a little against the cursor (px; 0 = still).",s("parallax",e.parallax??10,0,60,1))}
      ${n("Gravity","How heavy everything is.",s("gravity",e.gravity??1,0,3,.05))}
      ${n("Sound","The ticks of a line peeling and the knocks of the baggage on the steps.",`<input data-k="sound" type="checkbox" ${e.sound!==!1?"checked":""}>`)}
    </div>`,i.querySelector(".tw-editor")?.insertAdjacentHTML("beforeend",x(e,[{key:"peel",label:"Line peeled",help:"Each time a whole line comes off the wall."},{key:"thing",label:"Baggage falls",help:"Each time a piece of baggage comes in at the top of the stairs."},{key:"bare",label:"Wall bare",help:"When the last line comes off the wall."}]));let m=0;const u=(t=0)=>{clearTimeout(m);const a=()=>l.onChange(e);t?m=setTimeout(a,t):a()},c=()=>(Array.isArray(e.paintings)||(e.paintings=structuredClone(w)),e.paintings);k(i,e,()=>u()),i.querySelectorAll("[data-k]").forEach(t=>t.addEventListener(t.type==="checkbox"?"change":"input",a=>{const o=t.dataset.k,d=t.type==="checkbox"?t.checked:t.value;if(o==="things"){const y=String(d).split(/[\s,]+/).map(g=>g.trim().toLowerCase()).filter(g=>b.includes(g));y.length?e.things=y:delete e.things}else v(t)?d===""?delete e[o]:e[o]=Number(d):e[o]=d;u(a.type==="input"?400:0)})),i.querySelectorAll("[data-pk]").forEach(t=>t.addEventListener("input",()=>{const a=c()[Number(t.dataset.p)],o=t.dataset.pk;a&&(o==="textEn"&&!String(t.value).trim()?delete a.textEn:v(t)?t.value!==""&&Number.isFinite(Number(t.value))&&(a[o]=Number(t.value)):a[o]=t.value,u(400))})),i.querySelectorAll("[data-sc]").forEach(t=>t.addEventListener("click",()=>{const a=t.dataset.sc;a==="restart"&&l.onRestart?.(),a==="disable"&&l.onDisable?.(),a==="addPic"&&(c().push({x:760,y:800,text:`línea uno
línea dos`,textEn:`line one
line two`}),l.onChange(e),renderStairsEditor(i,e,l)),a==="removePic"&&(c().splice(Number(t.dataset.p),1),l.onChange(e),renderStairsEditor(i,e,l))}))}
