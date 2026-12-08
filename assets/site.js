// STANDS — shared behaviour: mobile menu, project filters, draft contact form.
(function(){
  const menu=document.getElementById('mobile-nav'), open=document.getElementById('menu-open'), close=document.getElementById('menu-close');
  if(menu&&open&&close){
    open.addEventListener('click',()=>{ menu.hidden=false; document.body.style.overflow='hidden'; close.focus(); });
    close.addEventListener('click',()=>{ menu.hidden=true; document.body.style.overflow=''; open.focus(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!menu.hidden) close.click(); });
  }

  // home statement photo: the reveal follows the scroll position (it rises as you scroll down and
  // lowers again as you scroll back), and the image drifts a little slower than the page
  // (also used for the About photo and the case studies on Projects)
  const revs=[...document.querySelectorAll('.statement-img,.about-img,.case-hero .ph')];
  if(revs.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    document.documentElement.classList.add('js');
    let raf=0;
    const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
    const update=()=>{ raf=0; const vh=innerHeight;
      revs.forEach(el=>{ const r=el.getBoundingClientRect(), im=el.querySelector('img');
        // 0 when the top of the photo reaches the bottom of the screen, 1 when 60% of the screen further.
        const p=clamp((vh-r.top)/(vh*.6),0,1), e=1-Math.pow(1-p,2);
        el.style.setProperty('--reveal',((1-e)*100).toFixed(2)+'%');
        const k=clamp(((r.top+r.height/2)-vh/2)/(vh/2+r.height/2),-1,1);
        im.style.setProperty('--drift',(k*r.height*.025).toFixed(1)+'px'); }); };
    addEventListener('scroll',()=>{ if(!raf) raf=requestAnimationFrame(update); },{passive:true});
    addEventListener('resize',update); update();
  }

  // header logo: the third line keeps changing. STANDS, then places from the hero and now and then a verb,
  // each wiped out right to left and revealed left to right like the hero underbar; the bar follows the word.
  const lw=document.querySelector('.brand svg');
  if(lw&&lw.querySelector('.lw-line')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const clip=lw.querySelector('.lw-clip'), base=lw.querySelector('.lw-base'), word=lw.querySelector('.lw-word'), bar=lw.querySelector('.lw-bar');
    const X0=30, FULL=340, BAR0=+bar.getAttribute('width'), MAXW=322;
    const SEQ=['STANDS','GALLERY','PLAZA','BELONGS','STANDS','GARDEN','COAST','BREATHES','STANDS','MUSEUM','FOREST','REMAINS',
               'STANDS','ATRIUM','PARK','LIVES','STANDS','LOFT','TERRACE','MEETS'];
    const HOLD_STANDS=2600, HOLD=1300, OUT=300, IN=420, GAP=80;
    const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
    let i=0, timer=0, raf=0, barW=BAR0;
    const tween=(ms,fn)=>new Promise(res=>{const t0=performance.now();const step=now=>{const k=Math.min(1,(now-t0)/ms);fn(ease(k));if(k<1) raf=requestAnimationFrame(step); else res();};raf=requestAnimationFrame(step);});
    const setWord=w=>{ if(w==='STANDS'){ base.style.display=''; word.style.display='none'; return BAR0; }
      base.style.display='none'; word.style.display=''; word.textContent=w; word.removeAttribute('textLength'); word.removeAttribute('lengthAdjust');
      let wd=word.getComputedTextLength(); if(wd>MAXW){ word.setAttribute('textLength',MAXW); word.setAttribute('lengthAdjust','spacingAndGlyphs'); wd=MAXW; }
      return Math.max(60,wd-4); };
    const next=async()=>{ if(document.hidden){ timer=setTimeout(next,600); return; }
      // wipe out, right to left
      await tween(OUT,k=>{ clip.setAttribute('x',X0); clip.setAttribute('width',FULL*(1-k)); });
      await new Promise(r=>setTimeout(r,GAP));
      i=(i+1)%SEQ.length; const w=SEQ[i], from=barW, to=setWord(w);
      // reveal, left to right; the bar grows or shrinks to the new word
      await tween(IN,k=>{ clip.setAttribute('x',X0); clip.setAttribute('width',FULL*k); bar.setAttribute('width',(from+(to-from)*k).toFixed(2)); });
      barW=to; timer=setTimeout(next,w==='STANDS'?HOLD_STANDS:HOLD); };
    (document.fonts?document.fonts.ready:Promise.resolve()).then(()=>{ timer=setTimeout(next,HOLD_STANDS); });
  }

  // project detail photos: prev / next buttons appear only when the strip runs past the screen
  document.querySelectorAll('.gallery-strip').forEach(st=>{
    const nav=document.createElement('div'); nav.className='strip-nav'; nav.hidden=true;
    const en=document.documentElement.lang==='en';
    nav.innerHTML=`<button type="button" data-d="-1" aria-label="${en?'Previous photos':'이전 사진'}">←</button><button type="button" data-d="1" aria-label="${en?'Next photos':'다음 사진'}">→</button>`;
    st.parentNode.insertBefore(nav,st);
    const sync=()=>{ const over=st.scrollWidth>st.clientWidth+2; nav.hidden=!over; if(!over) return;
      nav.children[0].disabled=st.scrollLeft<=2; nav.children[1].disabled=st.scrollLeft+st.clientWidth>=st.scrollWidth-2; };
    nav.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
      const step=(st.firstElementChild?st.firstElementChild.getBoundingClientRect().width:st.clientWidth)+parseFloat(getComputedStyle(st).columnGap||0);
      st.scrollBy({left:+b.dataset.d*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); });
    st.addEventListener('scroll',()=>requestAnimationFrame(sync),{passive:true}); addEventListener('resize',sync); sync();
  });

  // case-study results: one card per artist; the arrows and the swipe move between its photos, the caption follows
  document.querySelectorAll('.rcard').forEach(card=>{
    const sl=card.querySelector('.rslides'), imgs=[...sl.children], cap=card.querySelector('figcaption');
    const nav=card.querySelector('.rnav'), count=card.querySelector('.rcount');
    imgs.forEach(im=>{ const t=()=>{ if(im.naturalHeight>im.naturalWidth) im.classList.add('tall'); };
      if(im.complete) t(); else im.addEventListener('load',t,{once:true}); });
    if(!nav) return;
    const idx=()=>Math.max(0,Math.min(imgs.length-1,Math.round(sl.scrollLeft/sl.clientWidth)));
    const sync=()=>{ const i=idx(); count.textContent=(i+1)+' / '+imgs.length; cap.textContent=imgs[i].dataset.cap||'';
      nav.children[0].disabled=i===0; nav.children[2].disabled=i===imgs.length-1; };
    nav.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
      sl.scrollTo({left:(idx()+ +b.dataset.d)*sl.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); });
    sl.addEventListener('scroll',()=>requestAnimationFrame(sync),{passive:true}); addEventListener('resize',sync); sync();
  });

  // project filters
  const chips=document.querySelectorAll('[data-filter]');
  chips.forEach(ch=>ch.addEventListener('click',()=>{
    const f=ch.dataset.filter;
    chips.forEach(c=>c.setAttribute('aria-pressed',String(c===ch)));
    document.querySelectorAll('[data-type]').forEach(card=>{ card.hidden = !(f==='all' || card.dataset.type===f); });
  }));

  // contact form (draft: nothing is sent)
  const form=document.getElementById('contact-form');
  if(form){
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const n=document.getElementById('form-note');
      n.hidden=false;
      n.textContent=document.documentElement.lang==='en'?'This is a draft site, so inquiries are not sent yet. Email delivery will be connected before launch.':'초안 사이트라 문의가 전송되지 않습니다. 오픈 전에 메일 연동을 연결할 예정입니다.';
    });
  }
})();

// ---------- analytics events (GA4) ----------
// Every link/button click is sent as `ui_click` with its label, destination and page section, so reports can show
// what people click and where. Key actions also get their own event names for quick counting.
(function(){
  const send=(name,params)=>{ if(typeof window.gtag==='function') window.gtag('event',name,params); };
  const sectionOf=el=>{
    const s=el.closest('section,header,footer,nav,.mobile-nav');
    if(!s) return 'page';
    return s.getAttribute('aria-label')||s.id||s.className.split(' ')[0]||s.tagName.toLowerCase();
  };
  document.addEventListener('click',e=>{
    const el=e.target.closest('a,button,[data-filter]');
    if(!el) return;
    const label=(el.getAttribute('aria-label')||el.textContent||'').replace(/\s+/g,' ').trim().slice(0,80);
    const href=el.getAttribute('href')||'';
    const params={link_text:label, link_url:href, section:sectionOf(el), page_path:location.pathname};
    send('ui_click',params);
    if(href.includes('contact.html')) send('cta_contact_click',params);
    if(el.dataset.lang) send('language_switch',{language:el.dataset.lang, page_path:location.pathname});
    else if(el.closest('.nav,.mobile-nav')) send('nav_click',params);
    if(el.classList.contains('card')) send('project_click',params);
    if(el.classList.contains('artist')) send('artist_click',params);
    if(el.classList.contains('ed-feature')||el.closest('.list')) send('editorial_click',params);
    if(el.dataset.filter) send('project_filter',{filter:el.dataset.filter});
  },{capture:true});

  // scroll depth: 25 / 50 / 75 / 100 %
  const marks=[25,50,75,100], hit=new Set();
  const onScroll=()=>{
    const h=document.documentElement, max=h.scrollHeight-h.clientHeight;
    const pct=max>0?Math.round((h.scrollTop||document.body.scrollTop)/max*100):100;
    marks.forEach(m=>{ if(pct>=m&&!hit.has(m)){ hit.add(m); send('scroll_depth',{percent:m, page_path:location.pathname}); } });
  };
  window.addEventListener('scroll',onScroll,{passive:true});

  // contact form submit attempt
  const form=document.getElementById('contact-form');
  if(form) form.addEventListener('submit',()=>send('contact_form_submit',{page_path:location.pathname}));
  window.__standsSend=send;
})();

/* images: block the right-click menu and dragging on images only (text, links and the rest of the page keep theirs) */
(function(){
  function onImg(e){ var t = e.target; return t && t.tagName === 'IMG'; }
  document.addEventListener('contextmenu', function(e){ if (onImg(e)) e.preventDefault(); });
  document.addEventListener('dragstart', function(e){ if (onImg(e)) e.preventDefault(); });
})();

/* case studies accordion: hovering or focusing a case opens it; the last one opened stays open */
(function(){
  var row=document.querySelector('.case-heroes');
  if(!row) return;
  var items=[].slice.call(row.querySelectorAll('.case-hero'));
  function open(el){ items.forEach(function(x){ x.classList.toggle('on', x===el); }); }
  items.forEach(function(el){
    el.addEventListener('mouseenter', function(){ open(el); });
    el.addEventListener('focus', function(){ open(el); });
  });
})();

/* home: the four artist slots roll over one at a time, the card in a slot moves up and the next artist comes in from below */
(function () {
  var grid = document.querySelector('.artist-grid[data-rotate]');
  if (!grid || !grid.animate) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cards = [].slice.call(grid.children), SLOTS = 4;
  if (cards.length <= SLOTS) return;
  var every = parseInt(grid.getAttribute('data-rotate'), 10) || 5000;
  var pool = document.createElement('div'); pool.className = 'artist-pool'; pool.hidden = true;
  var slots = cards.slice(0, SLOTS).map(function (c) {
    var s = document.createElement('div'); s.className = 'aslot'; grid.insertBefore(s, c); s.appendChild(c); return s;
  });
  cards.slice(SLOTS).forEach(function (c) { pool.appendChild(c); });
  grid.appendChild(pool); grid.classList.add('rolling');
  var k = 0, paused = false, busy = false, visible = true, timer = null;  // slot 1 (the new artist) is the last to roll over
  function step() {
    if (paused || busy || !visible || document.hidden) return;
    var slot = slots[k = (k + 1) % SLOTS], old = slot.firstElementChild, next = pool.firstElementChild;
    if (!next) return;
    busy = true;
    var h = slot.offsetHeight;
    slot.style.height = h + 'px'; slot.classList.add('moving');
    next.style.cssText = 'position:absolute;left:0;right:0;top:0';
    slot.appendChild(next); next.removeAttribute('hidden');
    var opt = { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' };
    old.style.position = 'absolute'; old.style.left = old.style.right = old.style.top = '0';
    old.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-' + h + 'px)' }], opt);
    var a = next.animate([{ transform: 'translateY(' + h + 'px)' }, { transform: 'translateY(0)' }], opt);
    a.onfinish = function () {
      old.getAnimations().forEach(function (x) { x.cancel(); });
      a.cancel(); old.removeAttribute('style'); next.removeAttribute('style');
      pool.appendChild(old); slot.classList.remove('moving'); slot.style.height = ''; busy = false;
    };
  }
  grid.addEventListener('mouseenter', function () { paused = true; });
  grid.addEventListener('mouseleave', function () { paused = false; });
  grid.addEventListener('focusin', function () { paused = true; });
  grid.addEventListener('focusout', function () { paused = false; });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(grid);
  timer = setInterval(step, every);
})();
