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
  const random = (a,b) => a+Math.random()*(b-a);
  const initial = 'Cliquez sur un élément pour le masquer.';
  const updateReset = () => { reset.disabled = !hidden.size && !effects.size; };
  function restoreElement(el) {
    el.classList.remove('is-hidden-demo','is-snapping','demo-hover');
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
  // A bounded, lightweight effect: only opacity/transform animations.
  // No DOM snapshots, canvas, image encoding or per-frame JS.
  function dissolve(el, auto=false) {
    if (hidden.has(el) || effects.has(el)) return Promise.resolve(false);
    // Finish any previous effect before measuring the next target. This keeps
    // particle positions aligned when the demo layout reflows.
    for (const effect of [...effects.values()]) effect.finish();
    const rect=el.getBoundingClientRect(), origin=overlay.getBoundingClientRect();
    if (!rect.width || !rect.height) return Promise.resolve(false);
    if (reduced.matches || typeof el.animate !== 'function') {
      finishHidden(el); return Promise.resolve(true);
    }
    const nodes=[], animations=[];
    let settled=false, timer, resolveEffect;
    const promise=new Promise(resolve=>{resolveEffect=resolve;});
    const finish=(commit)=>{
      if(settled)return;
      settled=true; clearTimeout(timer);
      if(commit)finishHidden(el);
      animations.forEach(a=>a.cancel());
      nodes.forEach(n=>n.remove());
      el.classList.remove('is-snapping');
      effects.delete(el); updateReset(); resolveEffect(commit);
    };
    effects.set(el,{auto,cancel:()=>finish(false),finish:()=>finish(true)});
    el.classList.remove('demo-hover'); el.classList.add('is-snapping');
    updateReset(); message(auto?'Masquage en cours…':'Masquage…');
    // Large cards use a short opacity-only fade and a bounded dust burst.
    const large=el.matches('.demo-content > .demo-selectable');
    const duration=large?180:280;
    const dustDuration=large?200:300;
    const count=large?8:Math.max(6,Math.min(14,Math.round(rect.width*rect.height/1600)));
    const dustDelay=large?0:30;
    const fragment=document.createDocumentFragment();
    const colors=['#d99cff','#a65be9','#eee1ff','#bb7bff'];
    for(let i=0;i<count;i++){
      const n=document.createElement('span'); n.className='demo-particle';
      const size=random(2,5), x=random(.08,.98), y=random(.06,.94);
      n.style.cssText=`left:${rect.left-origin.left+rect.width*x}px;top:${rect.top-origin.top+rect.height*y}px;width:${size}px;height:${size}px;background:${colors[i%colors.length]}`;
      fragment.append(n); nodes.push(n);
    }
    overlay.insertBefore(fragment,cursor);
    // The card fades gently as a small trail of dust drifts away.
    const fade=el.animate(large?[{opacity:1},{opacity:0}]:[
      {opacity:1,transform:'translate3d(0,0,0)'},
      {opacity:0,transform:'translate3d(6px,-2px,0)'}
    ],{duration,easing:'ease-out',fill:'both'});
    animations.push(fade);
    nodes.forEach((n,i)=>{
      const dx=random(14,48),dy=random(-22,8),delay=random(0,dustDelay);
      const a=n.animate([
        {opacity:0,transform:'translate3d(0,0,0) scale(.75)'},
        {opacity:.95,transform:'translate3d(4px,-2px,0) scale(1)',offset:.18},
        {opacity:0,transform:`translate3d(${dx}px,${dy}px,0) scale(.25)`}
      ],{duration:dustDuration,delay,easing:'ease-out',fill:'both'});
      animations.push(a);
    });
    // Keep layout stable until the short dust trail is finished.
    Promise.all(animations.map(a=>a.finished)).then(()=>finish(true),()=>{});
    timer=setTimeout(()=>finish(true),Math.max(duration,dustDuration+dustDelay)+50);
    return promise;
  }
  function finishHidden(el){
    const focused=document.activeElement===el;
    hidden.add(el); updateReset();
    if(focused)reset.focus({preventScroll:true});
    el.classList.add('is-hidden-demo');el.setAttribute('aria-hidden','true');el.tabIndex=-1;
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
  reduced.addEventListener('change',()=>{if(reduced.matches){if(manual){for(const e of [...effects.values()])e.finish();}else pauseGuide();}else if(inView&&!manual&&!document.hidden)guide();});
  window.addEventListener('resize',()=>{if(manual){for(const e of [...effects.values()])e.finish();}else if(inView&&!document.hidden&&!reduced.matches){pauseGuide();guide();}},{passive:true});
  updateReset();
})();
