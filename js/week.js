'use strict';
/* Week: zeven dagen naast elkaar. Slepen met de muis, of op je telefoon even ingedrukt houden. */

const UUR = 46, VAN = 6, TOT = 24;

VIEWS.week = {
  html: () => `<div class="weekkop" id="w-kop"></div><div class="cijfers" id="w-cijfers"></div>
    <div class="wk" id="w-scroll" tabindex="0" aria-label="Weekkalender"><div class="wkg" id="w-raster" style="--u:${UUR}px"></div></div>
    <p class="legenda" id="w-leg"></p><p class="legenda"><span>Tik op een leeg vak om iets te plannen. Sleep een blok om het te verplaatsen; op je telefoon houd je het eerst even vast.</span></p><div class="rij agendaknop"><button class="knop" data-act="agendaLijst">${ic('week')}Agenda's beheren</button></div>`,
  na() {
    const s = $('#w-scroll'); this.teken();
    s.scrollTop = Math.max(0, (Math.min(19, Math.max(7, Math.floor(nuMin() / 60) - 2)) - VAN) * UUR);
    const v = $('.dk.v', s); if (v) s.scrollLeft = v.offsetLeft - 60;
  },
  teken() {
    const dagen = weekDagen(S.week), v = vandaag(), a = dat(dagen[0]), z = dat(dagen[6]), delen = Store.leden.length > 1; if (!delen) S.weekDeel = 'alles';
    const samen = S.weekDeel === 'samen', op = d => dagItems(d).filter(x => !samen || x.samen), kleur = (k, t) => `<span><i style="background:${k}"></i>${t}</span>`;
    verf('w-kop', `<h1>Week ${weekNr(S.week)}</h1><span class="mono">${a.getDate()} ${a.getMonth() === z.getMonth() ? '' : MNDK[a.getMonth()] + ' '}t/m ${z.getDate()} ${MAANDEN[z.getMonth()]} ${z.getFullYear()}</span>
      ${delen ? `<div>${segment('weekDeel', [['alles', 'Alles'], ['samen', `Samen met ${esc(metAnder())}`]], S.weekDeel, 'Welke agenda')}</div>` : ''}<div class="rij duw"><button class="ico" data-act="weekStap" data-id="-1" aria-label="Vorige week">${ic('li')}</button>${S.week === maandagVan(v) ? '' : '<button class="knop" data-act="weekStap" data-id="0">Deze week</button>'}<button class="ico" data-act="weekStap" data-id="1" aria-label="Volgende week">${ic('re')}</button><button class="knop vol" data-act="blokNieuw" data-d="${dagen.includes(v) ? v : dagen[0]}">${ic('plus')}Inplannen</button></div>`);
    const tr = Store.lijst('training').filter(t => dagen.includes(t.datum)), dg = dagen.map(d => Store.haal('dag', d)).filter(Boolean), gw = Store.lijst('gewoonte').length, verstreken = dagen.filter(d => d <= v).length;
    const gk = dagen.reduce((n, d) => n + (Store.haal('glog', d)?.klaar.length || 0), 0), thuis = dagen.filter(d => { const m = Store.haal('menu', d); return m?.recept && !m.uit; }).length;
    const gem = dg.filter(x => x.slaap != null);
    $('#w-cijfers').hidden = samen;
    verf('w-leg', (samen ? '' : kleur('var(--blauw)', delen ? 'Alleen voor jou' : 'Zelf gepland')) + (delen ? kleur('var(--samen)', `Samen met ${esc(metAnder())}`) : '') + (samen ? '' : kleur('light-dark(#c4b13a, #f6eea6)', 'Training uit Gymbie')) + (!samen || Agenda.lijst().some(a => a.samen) ? kleur('var(--zacht)', 'Uit een andere agenda, alleen kijken') : ''));
    verf('w-cijfers', [[`${tr.filter(t => t.gedaan).length}<small> / ${tr.length}</small>`, 'Trainingen'], [gem.length ? nl(gem.reduce((n, x) => n + x.slaap, 0) / gem.length, 1) + '<small> uur</small>' : '–', 'slaap per nacht'], [gw && verstreken ? Math.round(gk / (gw * verstreken) * 100) + '<small>%</small>' : '–', 'Gewoontes'], [`${thuis}<small> ${thuis === 1 ? 'avond' : 'avonden'}</small>`, 'Eten gepland']].map(([b, t]) => `<div><span class="mono">${t}</span><b class="num">${b}</b></div>`).join(''));

    const koppen = dagen.map(d => {
      const m = Store.haal('menu', d), r = m?.recept && Store.haal('recept', m.recept), los = op(d).filter(x => !x.tijd), tk = samen ? [] : takenOp(d).filter(t => !t.gedaan);
      return `<div class="dk ${d === v ? 'v' : ''}"><span class="mono">${DAGK[dow(d)]}</span><b class="num">${dat(d).getDate()}</b>
        <button class="eten" data-act="menuKies" data-id="${d}"><span>${m?.uit ? 'Niet thuis' : r ? esc(r.naam) : 'Avondeten kiezen'}</span>${!m?.uit && kokTekst(m) ? `<small>${esc(kokTekst(m))}</small>` : ''}</button>
        ${los.map(x => `<button class="los" data-act="blokOpen" data-id="${x.id}" data-d="${d}" data-s="${x.soort}">${esc(x.titel)}${x.kijk ? '' : d < v ? ': niet gedaan' : ': kies een tijd'}</button>`).join('')}${tk.map(t => `<button class="los taak" data-act="taakOpen" data-id="${t.id}">${esc(t.titel)}</button>`).join('')}</div>`;
    }).join('');
    const kol = dagen.map(d => `<div class="dag ${d === v ? 'v' : ''}" data-dag="${d}" style="height:${(TOT - VAN) * UUR}px">${d === v && nuMin() >= VAN * 60 ? `<span class="nulijn" style="top:${(nuMin() / 60 - VAN) * UUR}px"></span>` : ''}${banen(op(d).filter(x => x.tijd)).map(blokHtml).join('')}</div>`).join('');
    verf('w-raster', `<div class="dk hoek"></div>${koppen}<div class="uren">${Array.from({ length: TOT - VAN - 1 }, (_, i) => `<span style="top:${(i + 1) * UUR}px">${VAN + i + 1}:00</span>`).join('')}</div>${kol}`);
  },
};
/* Overlappende blokken krijgen elk een eigen baan. */
function banen(items) {
  const uit = []; let groep = [], eind = -1;
  const sluitGroep = () => { const n = Math.max(0, ...groep.map(g => g.baan)) + 1; groep.forEach(g => { g.n = n; uit.push(g); }); groep = []; };
  for (const x of items) {
    const b = naarMin(x.tijd), e = b + Math.max(30, x.duur); if (b >= eind && groep.length) sluitGroep();
    const bezet = groep.filter(g => g.e > b).map(g => g.baan); let baan = 0; while (bezet.includes(baan)) baan++;
    groep.push({ ...x, b, e, baan }); eind = Math.max(groep.length > 1 ? eind : 0, e);
  }
  if (groep.length) sluitGroep(); return uit;
}
const blokHtml = x => {
  const top = Math.max(0, (x.b / 60 - VAN) * UUR), h = Math.max(26, Math.min((TOT - VAN) * UUR - top, x.duur / 60 * UUR) - 2);
  return `<button class="blok ${h > 40 ? '' : 'kort'} ${x.bron === 'apple' || x.bron === 'agenda' ? 'apple' : x.soort === 'training' ? 'training' : x.samen ? 'samen' : ''} ${x.kijk ? 'kijk' : ''} ${vastItem(x) || (x.van && x.gedaan) ? 'vast' : ''} ${x.gedaan ? 'klaar' : ''}" data-act="blokOpen" data-id="${x.id}" data-d="${x.datum}" data-s="${x.soort}" style="top:${top}px;height:${h}px;left:calc(${x.baan / x.n * 100}% + 2px);width:calc(${100 / x.n}% - 4px)"><span>${x.samen ? ic('samen') + ' ' : ''}${esc(x.titel)}</span>${h > 40 ? `<small>${x.tijd}</small>` : ''}</button>`;
};
ACT.weekDeel = el => { S.weekDeel = el.dataset.id; teken(); };
ACT.weekStap = el => { const n = +el.dataset.id; S.week = n ? plus(S.week, n * 7) : maandagVan(vandaag()); teken(); };

/* ---------- slepen ---------- */
{
  let sl = null, nietKlik = false;
  const start = () => { sl.aan = true; sl.el.classList.add('sleep'); nietKlik = true; try { navigator.vibrate?.(12); } catch { /* niet ondersteund */ } };
  const stop = () => { if (!sl) return; clearTimeout(sl.timer); if (sl.aan) setTimeout(() => { nietKlik = false; teken(); }, 50); sl.el.classList.remove('sleep'); sl.el.style.transform = ''; $$('.dag.doelwit').forEach(e => e.classList.remove('doelwit')); sl = null; };
  document.addEventListener('pointerdown', e => {
    nietKlik = false; const el = e.target.closest?.('.wkg .blok:not(.vast)'); if (!el || e.button) return;
    sl = { el, x: e.clientX, y: e.clientY, aan: false, raak: e.pointerType !== 'mouse', id: e.pointerId, doel: null };
    if (sl.raak) sl.timer = setTimeout(() => sl && start(), 320);
  });
  document.addEventListener('pointermove', e => {
    if (!sl || e.pointerId !== sl.id) return; const dx = e.clientX - sl.x, dy = e.clientY - sl.y;
    if (!sl.aan) { if (Math.hypot(dx, dy) < 6) return; if (sl.raak) return stop(); start(); }
    const training = sl.el.dataset.s === 'training', kol = training ? sl.el.parentElement : document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList?.contains('dag')) || sl.doel || sl.el.parentElement;
    if (sl.doel !== kol) { sl.doel?.classList.remove('doelwit'); kol.classList.add('doelwit'); sl.doel = kol; }
    const stapY = Math.round(dy / (UUR / 4)) * (UUR / 4);
    sl.el.style.transform = `translate(${kol.getBoundingClientRect().left - sl.el.parentElement.getBoundingClientRect().left}px, ${stapY}px)`; sl.min = Math.round(stapY / UUR * 60);
  });
  document.addEventListener('touchmove', e => { if (sl?.aan) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (sl) e.preventDefault(); });
  document.addEventListener('pointercancel', stop);
  document.addEventListener('pointerup', () => {
    if (!sl) return; if (!sl.aan || !sl.doel) return stop();
    const { id, d, s } = sl.el.dataset, naar = sl.doel.dataset.dag, item = dagItems(d).find(x => x.id === id && x.soort === s), t = Math.min(TOT * 60 - 15, Math.max(VAN * 60, naarMin(item.tijd) + (sl.min || 0))); stop();
    if (naar === d && naarTijd(t) === item.tijd) return;
    doe(`${item.titel}: ${dagNaam(naar)} om ${naarTijd(t)}`, () => {
      if (s === 'training') Store.wijzig('training', id, { tijd: naarTijd(t) });
      else if (item.herhaal?.length) { const o = Store.haal('blok', id); Store.wijzig('blok', id, { uitz: [...(o.uitz || []), d] }); const { klaar, uitz, basis, soort, gedaan, id: _, ...rest } = item; Store.zet('blok', nieuwId(), { ...rest, herhaal: [], datum: naar, tijd: naarTijd(t) }); }
      else Store.wijzig('blok', id, { datum: naar, tijd: naarTijd(t) });
    });
  });
  document.addEventListener('click', e => {
    if (nietKlik) { nietKlik = false; e.stopPropagation(); e.preventDefault(); return; }
    const dag = e.target.classList?.contains('dag') ? e.target : null;
    if (dag) { const m = VAN * 60 + Math.floor((e.clientY - dag.getBoundingClientRect().top) / UUR * 2) * 30; blokDialoog({ samen: S.weekDeel === 'samen', datum: dag.dataset.dag, tijd: naarTijd(Math.min(TOT * 60 - 30, m)), duur: 60 }); }
  }, true);
}
