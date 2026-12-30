'use strict';
/* Ik: levenswiel per maand en notities. */

const maandNaam = m => { const [j, n] = m.split('-').map(Number); return `${MAANDEN[n - 1]} ${j}`; };
const vorigeMaand = m => plus(m + '-01', -1).slice(0, 7);
let wielNu = null; // tijdens het schuiven

VIEWS.ik = {
  html: () => `<div class="weekkop"><h1>Ik</h1><div id="ik-tab"></div><span class="mono duw">Alleen voor jou</span></div><div id="ik-in"></div>`,
  teken() {
    verf('ik-tab', segment('ikTab', [['wiel', 'Levenswiel'], ['not', 'Notities']], S.ik.tab, 'Onderdeel'));
    const doos = $('#ik-in');
    if (doos.dataset.tab !== S.ik.tab) { doos.dataset.tab = S.ik.tab; wielNu = null; notNu = null; doos.innerHTML = S.ik.tab === 'wiel' ? `<div class="wielw"><section class="kaart"><div class="kop"><h2>${ic('wiel')}Levenswiel</h2><span class="klein" id="ik-leg"></span></div><div id="ik-radar" style="margin:auto 0"></div><p id="ik-tekst" class="klein"></p></section><section class="kaart"><div class="kop" id="ik-wkop"></div><div class="schuiven" id="ik-schuif"></div></section></div>` : `<div class="notities"><section class="kaart"><div class="kop"><h2>${ic('noot')}Notities</h2><button class="ico" data-act="notNieuw" aria-label="Nieuwe notitie">${ic('plus')}</button></div><input id="n-zoek" type="search" data-typ="notZoek" aria-label="Zoek in notities" placeholder="Zoek in notities"><div class="notlijst" id="ik-nl"></div></section><section class="kaart schrijf" id="ik-ns"></section></div>`; }
    this[S.ik.tab]();
  },
  wiel() {
    const mk = vandaag().slice(0, 7), nu = Store.haal('wiel', mk)?.scores, oud = Store.haal('wiel', vorigeMaand(mk))?.scores; if (!wielNu) wielNu = [...(nu || oud || WIEL.map(() => 5))];
    verf('ik-wkop', `<h2>${ic('stap')}${maandNaam(mk)}</h2><span class="klein">${nu ? 'sleep een balk' : 'nog niet ingevuld'}</span>`);
    verf('ik-schuif', WIEL.map((w, i) => `<div class="schuif"><label for="sch${i}">${w}</label><input type="range" min="1" max="10" id="sch${i}" value="${wielNu[i]}" style="--v:${wielNu[i]}" data-typ="wielSchuif" data-wijzig="wielZet" data-id="${i}"><b class="num" id="schn${i}">${wielNu[i]}</b></div>`).join(''));
    this.radar();
  },
  radar() {
    const oud = Store.haal('wiel', vorigeMaand(vandaag().slice(0, 7)))?.scores, n = WIEL.length, tel = matchMedia('(max-width: 760px)').matches, R = tel ? 11 : 13, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [240 + Math.cos(a) * v, 178 + Math.sin(a) * v].map(x => +x.toFixed(1)); }, poly = s => s.map((v, i) => pt(i, v * R).join(',')).join(' ');
    verf('ik-leg', oud ? `gestippeld: ${MNDK[+vorigeMaand(vandaag().slice(0, 7)).slice(5) - 1]}` : '');
    verf('ik-radar', `<svg class="radar" viewBox="0 0 480 356" role="img" aria-label="Levenswiel: ${WIEL.map((w, i) => `${w} ${wielNu[i]}`).join(', ')}">
      <defs><radialGradient id="wg" cx="240" cy="178" r="130" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5561cf" stop-opacity=".2"/><stop offset="1" stop-color="#8f9cff" stop-opacity=".62"/></radialGradient></defs>
      ${[2.5, 5, 7.5, 10].map(r => `<polygon points="${poly(WIEL.map(() => r))}" fill="none" stroke="var(--rand)"/>`).join('')}${WIEL.map((_, i) => { const [x, y] = pt(i, R * 10); return `<line x1="240" y1="178" x2="${x}" y2="${y}" stroke="var(--lijn)"/>`; }).join('')}
      ${oud ? `<polygon points="${poly(oud)}" fill="none" stroke="var(--zacht)" stroke-width="1.5" stroke-dasharray="4 4" stroke-linejoin="round"/>` : ''}
      <polygon points="${poly(wielNu)}" fill="url(#wg)" stroke="var(--blauw2)" stroke-width="2" stroke-linejoin="round"/>${wielNu.map((v, i) => { const [x, y] = pt(i, v * R); return `<circle cx="${x}" cy="${y}" r="4.500" fill="light-dark(#4a57c9, #fff)"/>`; }).join('')}
      ${WIEL.map((w, i) => { const [x, y] = pt(i, R * 10 + 19), l = tel || w.length > 12 ? w.toUpperCase().replace(' EN ', tel && w.length > 12 ? '|EN|' : '|EN ').split('|') : [w.toUpperCase()], rh = tel ? 22 : 16; return `<text x="${x}" y="${y + 5 - (l.length - 1) * rh / 2}" text-anchor="${Math.abs(x - 240) < 8 ? 'middle' : x > 240 ? 'start' : 'end'}">${l.map((t, j) => `<tspan x="${x}" dy="${j ? rh : 0}">${t}${j === l.length - 1 ? ` <tspan class="w">${wielNu[i]}</tspan>` : ''}</tspan>`).join('')}</text>`; }).join('')}</svg>`);
    const laag = wielNu.indexOf(Math.min(...wielNu)), beter = oud ? WIEL.filter((_, i) => wielNu[i] > oud[i]) : [];
    verf('ik-tekst', `Laagste nu: <b style="color:var(--ink)">${WIEL[laag]}</b> met een ${wielNu[laag]}.${beter.length ? ` Vooruit sinds vorige maand: ${beter.join(', ')}.` : ''}`);
  },
  not() {
    const q = ($('#n-zoek')?.value || '').toLowerCase(), l = Store.lijst('notitie').filter(n => !q || (n.titel + ' ' + n.tekst).toLowerCase().includes(q)).sort((a, b) => (!!b.vast - !!a.vast) || b.tijd - a.tijd);
    if (!S.ik.not || !Store.haal('notitie', S.ik.not)) S.ik.not = l[0]?.id || null;
    verf('ik-nl', l.map(n => `<button data-act="notOpen" data-id="${n.id}" aria-current="${n.id === S.ik.not}"><b>${n.vast ? ic('speld') + ' ' : ''}${esc(n.titel || 'Zonder titel')}</b><small>${esc((n.tekst || '').split('\n')[0] || 'Nog leeg')}</small></button>`).join('') || `<p class="leeg">${q ? 'Niets gevonden.' : 'Nog geen notities.'}</p>`);
    if (notNu !== S.ik.not) {
      notNu = S.ik.not; const n = notNu && Store.haal('notitie', notNu);
      $('#ik-ns').innerHTML = n ? `<input id="n-titel" data-typ="notTyp" value="${esc(n.titel)}" aria-label="Titel" placeholder="Titel" maxlength="100"><textarea id="n-tekst" data-typ="notTyp" aria-label="Tekst" placeholder="Schrijf hier">${esc(n.tekst)}</textarea><div class="rij"><button class="knop" data-act="notVast">${ic('speld')}Bovenaan vastzetten</button><button class="knop gevaar" data-act="notWeg">${ic('weg')}Verwijderen</button><span class="klein duw">Wordt vanzelf bewaard</span></div>` : '<p class="leeg">Kies links een notitie of maak een nieuwe.</p>';
    }
  },
};
ACT.ikTab = el => { notKlaar(); S.ik.tab = el.dataset.id; teken(); };
TYP.wielSchuif = el => { const i = +el.dataset.id; wielNu[i] = +el.value; el.style.setProperty('--v', el.value); $('#schn' + i).textContent = el.value; VIEWS.ik.radar(); };
WIJZIG.wielZet = () => Store.zet('wiel', vandaag().slice(0, 7), { scores: [...wielNu] });

let notNu = null, notTimer = null;
const notKlaar = () => { if (!notTimer) return; clearTimeout(notTimer); notTimer = null; const id = notNu, t = $('#n-titel'), x = $('#n-tekst'); if (id && t && Store.haal('notitie', id)) Store.wijzig('notitie', id, { titel: t.value.trim(), tekst: x.value, tijd: Date.now(), vb: false }); };
TYP.notTyp = () => { clearTimeout(notTimer); notTimer = setTimeout(notKlaar, 700); };
TYP.notZoek = () => VIEWS.ik.not();
ACT.notOpen = el => { notKlaar(); S.ik.not = el.dataset.id; teken(); };
ACT.notNieuw = () => { notKlaar(); S.ik.not = Store.zet('notitie', nieuwId(), { titel: '', tekst: '', tijd: Date.now() }); teken(); $('#n-titel')?.focus(); };
ACT.notVast = () => { notKlaar(); const n = Store.haal('notitie', notNu); Store.wijzig('notitie', n.id, { vast: !n.vast }); toast(n.vast ? 'Losgemaakt' : 'Staat nu bovenaan'); };
ACT.notWeg = () => { clearTimeout(notTimer); notTimer = null; const n = Store.haal('notitie', notNu); doe('Notitie verwijderd', () => Store.weg('notitie', n.id)); };
