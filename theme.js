(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'hideaway-site-theme';
  const media = matchMedia('(prefers-color-scheme: dark)');
  const normalize = value => ['light', 'dark', 'system'].includes(value) ? value : 'system';
  let choice = normalize(root.dataset.themeChoice);
  const controls = [...document.querySelectorAll('[data-theme-choice]')].filter(el => el.tagName === 'BUTTON');
  function render() {
    const resolved = choice === 'system' ? (media.matches ? 'dark' : 'light') : choice;
    root.dataset.theme = resolved;
    root.dataset.themeChoice = choice;
    const icon = document.getElementById('site-icon');
    if (icon) icon.setAttribute('href', resolved === 'dark' ? 'icon-light.png' : 'icon-dark.png');
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === choice)));
  }
  controls.forEach(button => button.addEventListener('click', () => {
    choice = normalize(button.dataset.themeChoice);
    try { localStorage.setItem(key, choice); } catch {}
    render();
  }));
  if (media.addEventListener) media.addEventListener('change', render);
  else media.addListener(render);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) { choice = normalize(event.newValue); render(); }
  });
  render();
})();
(() => {
  'use strict';
  const area = document.getElementById('demo');
  if (!area) return;
  const page = area.querySelector('.demo-page');
  const status = document.getElementById('demo-status');
  const reset = document.getElementById('demo-reset');
  const target = document.getElementById('demo-target');
  const elements = [...page.querySelectorAll('.demo-selectable')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const overlay = document.createElement('div');
  overlay.className = 'demo-fx'; overlay.setAttribute('aria-hidden','true');
  const cursor = document.createElement('div');
  cursor.className = 'demo-cursor';
  cursor.innerHTML = '<svg viewBox="0 0 29 34" aria-hidden="true"><circle class="click-ring" cx="5" cy="5" r="10"/><path class="pointer-shape" d="M4 3L4 25L10 19L16 30L21 27L15 17L24 16Z" fill="#fff" stroke="#21132e" stroke-width="2" stroke-linejoin="round"/></svg>';
  overlay.append(cursor); page.append(overlay);
  const hidden = new Set(), effects = new Map();
  let manual = false, autoID = 0, cursorAnim = null, inView = false;
  const message = s => { status.textContent = s; };
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a,x));
  const random = (a,b) => a+Math.random()*(b-a);
  const initial = 'Cliquez sur un élément pour le masquer.';
  const updateReset = () => { reset.disabled = !hidden.size && !effects.size; };
  function restoreElement(el) {
    el.classList.remove('is-hidden-demo','is-snapping','demo-hover');
    el.style.removeProperty('mask-image'); el.style.removeProperty('mask-size'); el.style.removeProperty('mask-repeat');
    el.removeAttribute('aria-hidden'); el.tabIndex = 0;
    hidden.delete(el);
  }
  function clearEffects(onlyAuto=false) {
    for (const [el, effect] of [...effects]) {
      if (onlyAuto && !effect.auto) continue;
      effect.cancel(); restoreElement(el);
    }
    updateReset();
  }
  function stopAuto({restore=false}={}) {
    manual = true; autoID++;
    if (cursorAnim) cursorAnim.cancel();
    cursorAnim=null; cursor.style.opacity='0'; cursor.classList.remove('clicking');
    elements.forEach(el=>el.classList.remove('demo-hover'));
    clearEffects(true);
    if (restore) for (const el of [...hidden]) restoreElement(el);
    status.setAttribute('aria-live','polite');
    message(initial); updateReset();
  }
  function resetAll() {
    clearEffects(); for (const el of elements) restoreElement(el);
    message(initial); updateReset();
  }
  // Recreate the DOM's visual appearance as an SVG image, using only local CSS.
  // No screenshot service, external images, or libraries are involved.
  function snapshot(el, w, h) {
    const clone = el.cloneNode(true);
    const originals=[el,...el.querySelectorAll('*')];
    const copies=[clone,...clone.querySelectorAll('*')];
    originals.forEach((node,i)=>{
      const cs=getComputedStyle(node), copy=copies[i];
      copy.removeAttribute('id'); copy.removeAttribute('class'); copy.removeAttribute('tabindex'); copy.removeAttribute('role');
      for(const prop of cs) {
        if (/^(animation|transition|mask|outline|cursor|pointer-events|content-visibility)/.test(prop)) continue;
        copy.style.setProperty(prop,cs.getPropertyValue(prop));
      }
    });
    Object.assign(clone.style,{position:'relative',left:'0',top:'0',margin:'0',width:w+'px',height:h+'px',minWidth:'0',maxWidth:'none',minHeight:'0',maxHeight:'none',transform:'none',boxShadow:'none',outline:'none',opacity:'1'});
    const ns='http://www.w3.org/1999/xhtml';
    const wrap=document.createElementNS(ns,'div'); wrap.style.cssText=`width:${w}px;height:${h}px;overflow:hidden;`; wrap.append(clone);
    const xml=new XMLSerializer().serializeToString(wrap);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
    return new Promise(resolve=>{ const img=new Image(); let settled=false; const finish=v=>{if(!settled){settled=true;resolve(v)}}; img.onload=()=>finish(img); img.onerror=()=>finish(null); img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg); setTimeout(()=>finish(null),250); });
  }
  function dissolve(el, auto=false) {
    if (hidden.has(el)||effects.has(el)) return Promise.resolve(false);
    const rect=el.getBoundingClientRect(), w=Math.round(rect.width), h=Math.round(rect.height);
    const origin=page.getBoundingClientRect();
    if (!w||!h) return Promise.resolve(false);
    if (reduced.matches) { finishHidden(el); return Promise.resolve(true); }
    let raf=0, cancelled=false, canvas, resolveEffect;
    const promise=new Promise(resolve=>resolveEffect=resolve);
    const cleanup=()=>{ cancelAnimationFrame(raf); canvas?.remove(); el.classList.remove('is-snapping'); el.style.removeProperty('mask-image'); el.style.removeProperty('mask-size'); el.style.removeProperty('mask-repeat'); effects.delete(el); updateReset(); };
    const effect={auto,cancel(){cancelled=true;cleanup();resolveEffect(false);}};
    effects.set(el,effect); updateReset();
    el.classList.remove('demo-hover'); el.classList.add('is-snapping');
    const fx=document.createElement('canvas'); canvas=fx; overlay.prepend(fx);
    const dpr=Math.min(devicePixelRatio||1,2), pw=page.clientWidth, ph=page.clientHeight;
    fx.width=Math.ceil(pw*dpr); fx.height=Math.ceil(ph*dpr);
    const ctx=fx.getContext('2d'); if(!ctx){cleanup();finishHidden(el);resolveEffect(true);return promise;}
    ctx.scale(dpr,dpr);
    const ox=rect.left-origin.left, oy=rect.top-origin.top;
    const cell=4, cols=Math.ceil(w/cell), rows=Math.ceil(h/cell);
    const mask=document.createElement('canvas'); mask.width=cols; mask.height=rows;
    const mc=mask.getContext('2d');
    const pieces=[];
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const px=x*cell,py=y*cell;
      const start=.07+(1-x/Math.max(1,cols-1))*.65+random(-.09,.09);
      pieces.push({x,y,px,py,sw:Math.min(cell,w-px),sh:Math.min(cell,h-py),start:clamp(start,0,.8),dx:random(22,112),dy:random(-55,18),size:random(.6,1.3),angle:random(-2,2),spark:Math.random()<.25});
    }
    const dust=pieces.filter(()=>Math.random()<.48);
    const fallback=getComputedStyle(el).color;
    el.style.maskSize='100% 100%'; el.style.maskRepeat='no-repeat';
    mc.fillStyle='#fff';mc.fillRect(0,0,cols,rows);el.style.maskImage=`url(${mask.toDataURL()})`;
    message(auto?'Masquage en cours…':'Désintégration…');
    snapshot(el,w,h).then(img=>{
      if(cancelled)return;
      const begin=performance.now(); let lastMask=-100;
      function frame(now){
        if(cancelled)return;
        const t=clamp((now-begin)/1350);
        if(now-lastMask>25||t===1){
          mc.clearRect(0,0,cols,rows);mc.fillStyle='#fff';
          for(const q of pieces)if(t<q.start)mc.fillRect(q.x,q.y,1,1);
          el.style.maskImage=`url(${mask.toDataURL()})`; lastMask=now;
        }
        ctx.clearRect(0,0,pw,ph);
        for(const q of dust){
          const a=(t-q.start)/.32;if(a<=0||a>=1)continue;
          const move=Math.pow(a,.8),x=ox+q.px+q.dx*move,y=oy+q.py+q.dy*move+8*a*a;
          const size=q.size*(1-.65*a); ctx.globalAlpha=Math.pow(1-a,.8);
          if(img){try{ctx.drawImage(img,q.px,q.py,q.sw,q.sh,x,y,q.sw*size,q.sh*size);}catch{img=null;}}
          if(!img){ctx.fillStyle=fallback;ctx.fillRect(x,y,Math.max(1,q.sw*size),Math.max(1,q.sh*size));}
          if(q.spark){ctx.fillStyle='#ce83ff';ctx.globalAlpha=(1-a)*.85;ctx.fillRect(x+4,y-2,1.5,1.5);}
        }
        ctx.globalAlpha=1;
        if(t<1)raf=requestAnimationFrame(frame);
        else{cleanup();finishHidden(el);resolveEffect(true);}
      }
      raf=requestAnimationFrame(frame);
    });
    return promise;
  }
  function finishHidden(el){
    if(document.activeElement===el)reset.focus({preventScroll:true});
    el.classList.add('is-hidden-demo');el.setAttribute('aria-hidden','true');el.tabIndex=-1;hidden.add(el);
    message(`${el.dataset.demoLabel} : élément masqué.`); updateReset();
    if(hidden.size===elements.length)message('Tous les éléments sont masqués. Restaurez-les pour recommencer.');
  }
  function point(el){const a=el.getBoundingClientRect(),b=page.getBoundingClientRect();return [a.left-b.left+a.width*.55,a.top-b.top+a.height*.46];}
  const transform=([x,y])=>`translate3d(${x}px,${y}px,0)`;
  function active(id){return !manual&&!reduced.matches&&id===autoID&&!document.hidden&&inView;}
  async function guide(){
    const id=++autoID; if(!active(id))return;
    while(active(id)){
      resetAll(); message('Démo automatique · cliquez pour prendre la main.');
      await delay(550); if(!active(id))break;
      const start=[Math.max(10,page.clientWidth*.17),Math.max(10,page.clientHeight*.83)], end=point(target);
      cursor.style.opacity='1'; cursor.style.transform=transform(start);
      cursorAnim=cursor.animate([{transform:transform(start)},{transform:transform([end[0]-25,end[1]+24]),offset:.72},{transform:transform(end)}],{duration:930,easing:'cubic-bezier(.36,.1,.2,1)',fill:'forwards'});
      try{await cursorAnim.finished;}catch{break;}
      if(!active(id))break;
      cursor.style.transform=transform(end);cursorAnim.cancel();cursorAnim=null;
      target.classList.add('demo-hover');message('Sélection de la newsletter…');
      await delay(300);if(!active(id))break;
      cursor.classList.add('clicking');
      await delay(100);if(!active(id))break;
      await dissolve(target,true); if(!active(id))break;
      cursor.classList.remove('clicking');cursor.style.opacity='0';
      await delay(1250);if(!active(id))break;
    }
    if(id===autoID){cursor.style.opacity='0';target.classList.remove('demo-hover');}
  }
  function pauseGuide(){if(manual)return;autoID++;if(cursorAnim)cursorAnim.cancel();cursorAnim=null;cursor.style.opacity='0';cursor.classList.remove('clicking');clearEffects(true);resetAll();}
  elements.forEach(el=>{
    if(!el.matches('button'))el.setAttribute('role','button');
    el.tabIndex=0;el.setAttribute('aria-label',`Masquer : ${el.dataset.demoLabel}`);
    el.addEventListener('click',()=>{if(!manual)stopAuto();dissolve(el);});
    if(!el.matches('button'))el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!manual)stopAuto();dissolve(el);}});
  });
  area.addEventListener('pointerdown',()=>{if(!manual)stopAuto();},{capture:true});
  area.addEventListener('focusin',()=>{if(!manual)stopAuto();});
  reset.addEventListener('click',()=>{if(!manual)stopAuto();resetAll();});
  document.getElementById('demo-start')?.addEventListener('click',()=>{stopAuto({restore:true});resetAll();});
  const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(manual)return;if(inView&&!document.hidden&&!reduced.matches)guide();else pauseGuide();},{threshold:.35});observer.observe(area);
  document.addEventListener('visibilitychange',()=>{if(manual)return;if(document.hidden)pauseGuide();else if(inView&&!reduced.matches)guide();});
  reduced.addEventListener('change',()=>{if(reduced.matches)pauseGuide();else if(inView&&!manual&&!document.hidden)guide();});
  updateReset();
})();
