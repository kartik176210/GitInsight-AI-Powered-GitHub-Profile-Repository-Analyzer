(() => {
  const root = document.documentElement, cinema = document.getElementById('cinema');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (key, value) => root.style.setProperty(key, value);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const range = (p, a, b) => clamp((p - a) / (b - a));
  const ease = v => v * v * (3 - 2 * v);
  const pow = (v, n) => Math.pow(clamp(v), n);

  function scrub() {
    const progress = clamp(-cinema.getBoundingClientRect().top / (cinema.offsetHeight - innerHeight));
    const px = progress * 3700;
    const intro = ease(range(px, 0, 650)), bridge = ease(range(px, 560, 1620));
    const bridgeExit = ease(range(px, 1380, 1620)), bazaar = ease(range(px, 1760, 2700));
    const sights = pow(range(px, 2760, 3560), 1.55), controls = ease(range(px, 3360, 3660));
    set('--hero-y', `${-210 * intro}px`); set('--hero-scale', 1 - .08 * intro); set('--hero-opacity', 1 - intro);
    set('--bridge-width', `${67.2 + 37.8 * bridge}vw`); set('--bridge-bottom', `${5 - 13 * bridge}vh`); set('--bridge-y', `${-760 * bridgeExit}px`); set('--bridge-scale', 1 + .46 * bridgeExit); set('--bridge-opacity', 1 - bridgeExit);
    set('--frame-left', `${-46 * pow(bridge, 1.5)}vw`); set('--frame-right', `${46 * pow(bridge, 1.5)}vw`); set('--frame-y', `${-180 * bridge}px`); set('--frame-scale', 1 + .74 * bridge); set('--frames-opacity', bridge);
    set('--scene-blur', `${14 * bridge}px`); set('--scene-brightness', 1 - .255 * bridge); set('--shade-top', .465 * bridge); set('--shade-mid', .42 * bridge); set('--shade-bottom', .51 * bridge); set('--back-scale', 1.05 + .16 * bridge);
    set('--bridge-story-opacity', range(px, 780, 1040) * (1 - range(px, 1450, 1620))); set('--bridge-story-y', `${58 - 144 * bridge}px`);
    set('--bazaar-story-opacity', bazaar * (1 - range(px, 2560, 2700))); set('--bazaar-story-y', `${58 - 144 * bazaar}px`);
    set('--sights-x', `${420 * (1 - sights)}vw`); set('--sights-opacity', sights); set('--sights-scale', 1 / (1.05 + .16 * bridge)); set('--sights-top', `${Math.max(112, Math.min(innerHeight * .19, 220)) - 50}px`);
    set('--sights-controls-opacity', controls); set('--sights-controls-events', controls > .98 ? 'auto' : 'none'); set('--sights-events', sights > .01 ? 'auto' : 'none');
  }
  let raf; addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(scrub); }, {passive:true}); addEventListener('resize', scrub); scrub();
  if (!reduced.matches) addEventListener('pointermove', e => { set('--mx', e.clientX / innerWidth - .5); set('--my', e.clientY / innerHeight - .5); }, {passive:true});
  else { set('--mx', 0); set('--my', 0); }

  const track = document.querySelector('.sights-track'); if (!track) return;
  const originals = [...track.children], count = originals.length; track.replaceChildren();
  for (let s=0;s<3;s++) originals.forEach((card,i) => { const clone=card.cloneNode(true); clone.dataset.sightIndex=s*count+i; track.append(clone); });
  const cards = [...track.children]; let activeSight = count;
  const update = () => { const gap = parseFloat(getComputedStyle(track).columnGap || '0'); const width = cards[0].offsetWidth; set('--sights-shift', `${-(width+gap)*activeSight}px`); cards.forEach(c=>c.classList.toggle('is-active', Number(c.dataset.sightIndex)===activeSight)); };
  const jump = i => { track.classList.add('is-jumping'); activeSight=i; update(); requestAnimationFrame(()=>requestAnimationFrame(()=>track.classList.remove('is-jumping'))); };
  const normalize = () => { if(activeSight>=count*2) jump(activeSight-count); else if(activeSight<count) jump(activeSight+count); };
  const select = card => { const i=Number(card.dataset.sightIndex); if(Number.isFinite(i)){ activeSight=i; update(); } };
  cards.forEach(card=>{card.addEventListener('click',()=>select(card));card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(card);}})});
  track.addEventListener('transitionend', normalize); document.getElementById('sightsPrev').addEventListener('click',()=>{activeSight--;update()}); document.getElementById('sightsNext').addEventListener('click',()=>{activeSight++;update()}); update();
})();
