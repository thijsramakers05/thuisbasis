'use strict';
/* Eten: weekmenu met voorstellen, recepten, importeren en nieuwe ideeën. */

const kcal = r => [r.eiwit, r.kh, r.vet].every(x => x != null) && r.eiwit + r.kh + r.vet > 0 ? Math.round((4 * r.eiwit + 4 * r.kh + 9 * r.vet) / 10) * 10 : null;
const kostVoor = (r, p) => r.kosten ? r.kosten * (p || 2) / (r.personen || 2) : null;
const feiten = (r, p) => `<p class="feiten"><span><b>${r.min}</b> min</span>${r.eiwit ? `<span><b>${r.eiwit}</b> g eiwit</span>` : ''}${kcal(r) ? `<span><b>${kcal(r)}</b> kcal</span>` : ''}${r.kosten ? `<span><b>${euro(kostVoor(r, p))}</b></span>` : ''}</p>`;
/* Kruiden van een gerecht: het eigen lijstje, anders dat uit data.js. Kruiden die bij de ingrediënten staan horen er ook bij. */
const eigenKruiden = r => Array.isArray(r.kruiden) ? r.kruiden : KRUIDEN[r.id] || [];
function kruidenVan(r) {
  const uit = (r.ing || []).map(leesIng).filter(i => isKruid(i.naam)).map(i => ({ ...i, vanzelf: true })), er = new Set(uit.map(i => sleutel(i.naam)));
  for (const i of eigenKruiden(r).map(leesIng)) if (!er.has(sleutel(i.naam))) { er.add(sleutel(i.naam)); uit.push(i); }
  return uit;
}
const zoekTekst = r => (r.naam + ' ' + r.ing.join(' ') + ' ' + eigenKruiden(r).join(' ')).toLowerCase();
const bevat = (r, woorden) => woorden.filter(w => { const k = sleutel(w); return k && (eigenKruiden(r).some(i => leesIng(i).naam.toLowerCase().split(' ').includes(k)) || (r.ing || []).some(i => sleutel(leesIng(i).naam).includes(k)) || r.naam.toLowerCase().includes(k)); });
const verboden = r => bevat(Erbij.zonder(r), klusjes(inst().nooit)); // een groente die per dag wisselt telt niet mee
const apartRegel = r => { const a = bevat(r, klusjes(inst().apart)); return a.length ? `<p class="let">${ic('ik')}<span>${esc(hoofdletter(a.join(' en ')))} apart houden: ${apartMij() ? `jij niet, ${esc(anderNaam() || 'de ander')} wel` : `${esc(anderNaam() || 'de ander')} niet, jij wel`}.</span></p>` : ''; };
/* Wie lust de aparte ingrediënten niet? Zonder keuze is dat wie het dashboard begon. */
const apartMij = () => { const v = inst().apartVan; return Store.lid(v) ? v === Store.ik : !!Store.mij?.maker; };
const weekInst = ma => ({ dagen: 7, eiwit: false, snel: false, budget: false, nieuw: 1, max: 60, ...Store.haal('week', ma) });
const menuDagen = ma => weekDagen(ma).slice(0, weekInst(ma).dagen);
const PREF = { auto: 'Volgens de week', eiwit: 'Veel eiwit', snel: 'Snel klaar', budget: 'Goedkoop', licht: 'Licht' };

/* Vlees of vis dat nog in de vriezer ligt voor het avondeten van een dag */
function vriesVoor(d) {
  const m = Store.haal('menu', d), r = m?.recept && !m.uit && !m.gekookt && Store.haal('recept', m.recept); if (!r) return null;
  const v = Store.lijst('voorraad').filter(x => x.plek === 'Vriezer' && afdVan(x.naam) === AFDELINGEN[2] && r.ing.some(i => sleutel(leesIng(i).naam) === sleutel(x.naam)));
  return v.length ? { naam: v.map(x => x.naam).join(' en '), ids: v.map(x => x.id), recept: r.naam, vb: !!m.vb || v.every(x => x.vb) } : null;
}
const ontdooien = () => [[vandaag(), 'vanavond'], [plus(vandaag(), 1), 'morgen']].map(([d, wanneer]) => ({ ...vriesVoor(d), wanneer })).filter(o => o.ids);
ACT.ontdooid = el => doe('Verplaatst naar de koelkast', () => el.dataset.id.split(',').forEach(id => Store.wijzig('voorraad', id, { plek: 'Koelkast' })));

/* ---------- wie kookt er ---------- */
/* Per dag, los van het gerecht: iemand uit huis, samen, of nog niet gekozen. Alleen als jullie met meer zijn. */
const kokNaam = l => l.id === Store.ik ? 'Ik kook' : `${l.naam || 'De ander'} kookt`;
const kokTekst = m => Store.leden.length < 2 ? '' : m?.kok === 'samen' ? 'Samen koken' : Store.lid(m?.kok) ? (m.kok === Store.ik ? 'Jij kookt' : kokNaam(Store.lid(m.kok))) : '';
const kokKeus = (waar, d, m, leeg = 'Wie kookt?') => Store.leden.length < 2 ? '' : `<select class="kok ${kokTekst(m) ? 'gekozen' : ''}" id="${waar}-kok-${d}" data-wijzig="menuKok" data-id="${d}" aria-label="Wie kookt ${esc(dagNaam(d))}">${opties([['', leeg], ...[...Store.leden].sort((a, b) => (b.id === Store.ik) - (a.id === Store.ik)).map(l => [l.id, kokNaam(l)]), ['samen', 'Samen koken']], m?.kok || '')}</select>`;
WIJZIG.menuKok = el => { const d = el.dataset.id, kok = el.value || null; doe(`${hoofdletter(dagNaam(d))}: ${kok ? kokTekst({ kok }).replace(/^(Jij|Samen)/, x => x.toLowerCase()) : 'nog niet gekozen wie kookt'}`, () => Store.wijzig('menu', d, { kok })); };

/* ---------- voorstellen ---------- */
/* Wat vraagt deze dag: de voorkeur van de dag of week, een drukke avond, een training */
function dagWens(d) {
  const w = weekInst(maandagVan(d)), pref = Store.haal('menu', d)?.pref || 'auto', items = dagItems(d).filter(x => x.soort !== 'agenda' || x.eten);
  const druk = items.find(x => x.tijd && naarMin(x.tijd) + (x.soort === 'training' ? x.duur : 0) >= 17.5 * 60 && naarMin(x.tijd) < 21 * 60), training = items.some(x => x.soort === 'training');
  return { w, pref, druk, training, wilE: pref === 'eiwit' || (pref === 'auto' && (w.eiwit || training)), wilS: pref === 'snel' || (pref === 'auto' && !!(w.snel || druk)), wilB: pref === 'budget' || (pref === 'auto' && w.budget) };
}
function stelVoor(d, niet = []) {
  const ma = maandagVan(d), { w, pref, druk, wilE, wilS, wilB } = dagWens(d);
  const gebruikt = new Set(); for (let i = -7; i <= 7; i++) if (i) { const x = Store.haal('menu', plus(d, i)); if (x?.recept && !x.uit) gebruikt.add(x.recept); }
  const soortBij = n => { const x = Store.haal('menu', plus(d, n)); return x?.recept ? Store.haal('recept', x.recept)?.soort : null; }, buur = [soortBij(-1), soortBij(1)];
  const nieuwAl = weekDagen(ma).filter(x => x !== d).filter(x => { const y = Store.haal('menu', x); const r = y?.recept && Store.haal('recept', y.recept); return r && !r.eigen; }).length;

  const vr = Store.lijst('voorraad').filter(x => !x.genoeg && [AFDELINGEN[2]].includes(afdVan(x.naam)));
  let kan = Store.lijst('recept').filter(r => !niet.includes(r.id) && !verboden(r).length);
  const streng = kan.filter(r => !gebruikt.has(r.id) && (r.eigen || nieuwAl < w.nieuw)); if (streng.length) kan = streng;
  const lijst = kan.map(r => {
    const inHuis = vr.find(x => r.ing.some(i => sleutel(leesIng(i).naam) === sleutel(x.naam))); let p = Math.random() * 1.6;
    if (buur.includes(r.soort)) p -= 1.4; if (!r.eigen) p += .5; if (inHuis) p += .9;
    if (wilE) p += ((r.eiwit || 25) - 38) / 7; if (wilS) p += (28 - r.min) / 7; if (wilB) p += (8 - (r.kosten || 8)) / 1.4; if (pref === 'licht') p += (700 - (kcal(r) || 700)) / 90;
    return { r, p, inHuis };
  }).sort((a, b) => b.p - a.p);
  const k = lijst[0]; if (!k) return null; // de reden is voor iedereen in huis te lezen, dus daar komt niets uit je eigen planning in
  const reden = !k.r.eigen ? 'Nieuw om te proberen' : wilS && k.r.min <= 25 ? (druk && pref === 'auto' ? (druk.samen ? `Snel klaar, jullie hebben ${druk.titel} om ${druk.tijd}` : 'Snel klaar op een drukke avond') : 'Snel klaar') : k.inHuis ? `Je hebt nog ${k.inHuis.naam} ${k.inHuis.plek === 'Vriezer' ? 'in de vriezer' : 'in huis'}` : wilE && k.r.eiwit >= 40 ? 'Veel eiwit' : wilB && k.r.kosten <= 7 ? 'Goedkoop' : gebruikt.has(k.r.id) ? 'Weinig keus, dus al eens gegeten' : 'Al een week niet gegeten';
  return { recept: k.r.id, reden };
}
/* Was dit gerecht al gekookt? Dan gaat precies terug wat er toen uit de voorraad is gehaald. */
const kookTerug = d => { const m = Store.haal('menu', d); if (!m?.gekookt) return; (m.af || []).forEach(x => naarVoorraad(x.naam, x.n, x.u, x.plek)); Store.wijzig('menu', d, { gekookt: false, af: null }); };
const zetMenu = (d, x) => { kookTerug(d); const r = x.recept && Store.haal('recept', x.recept); Store.wijzig('menu', d, { personen: 2, uit: null, gekookt: false, erbij: r ? Erbij.stel(d, r) : null, ...x, vb: false }); };
ACT.menuWissel = el => {
  const d = el.dataset.id, m = Store.haal('menu', d), gezien = S.gezien?.d === d ? S.gezien.l : []; if (m?.recept) gezien.push(m.recept);
  let x = stelVoor(d, gezien); if (!x) { gezien.length = 0; if (m?.recept) gezien.push(m.recept); x = stelVoor(d, gezien); }
  S.gezien = { d, l: gezien }; if (!x) return toast('Er zijn nog geen andere recepten. Voeg er eerst een paar toe.');
  doe(`${hoofdletter(dagNaam(d))}: ${Store.haal('recept', x.recept).naam}`, () => zetMenu(d, x));
};
const vulWeek = alles => {
  const v = vandaag(), dagen = menuDagen(S.eten.week).filter(d => d >= v && !Store.haal('menu', d)?.uit && !Store.haal('menu', d)?.gekookt);
  const doel = alles ? dagen : dagen.filter(d => !Store.haal('menu', d)?.recept);
  if (!doel.length) return toast(dagen.length ? 'Alle dagen zijn al gevuld.' : 'Deze week heeft geen dagen meer om te vullen.');
  doe(`${doel.length} ${doel.length === 1 ? 'dag' : 'dagen'} gevuld`, () => { if (alles) doel.forEach(d => Store.wijzig('menu', d, { recept: null })); doel.forEach(d => { const x = stelVoor(d); if (x) zetMenu(d, x); }); });
};
ACT.menuVul = () => vulWeek(false); ACT.menuNieuw = () => vulWeek(true);
ACT.gekookt = el => {
  const d = el.dataset.id, m = Store.haal('menu', d), r = gerecht(d);
  if (m.gekookt) return doe('Toch niet gekookt. De voorraad is teruggezet.', () => kookTerug(d));
  doe('Gekookt. De gebruikte voorraad is bijgewerkt.', () => {
    const f = (m.personen || 2) / (r.personen || 2), af = [];
    for (const i of r.ing.map(leesIng)) {
      let nodig = (i.n || 0) * f; // eerst uit koelkast en kast, dan pas uit de vriezer; dezelfde maat gaat voor
      for (const x of Store.lijst('voorraad').filter(y => !y.genoeg && sleutel(y.naam) === sleutel(i.naam)).sort((a, b) => (a.plek === 'Vriezer') - (b.plek === 'Vriezer') || (b.u === i.u) - (a.u === i.u))) {
        const per = Voeding.omreken(i.naam, i.u, x.u); if (!per) continue; // zoveel van de maat in huis zit er in één maat uit het recept
        if (nodig < .05 && nodig * per < .5) break; let n = Math.max(0, rond1(x.n - nodig * per)); if (per !== 1 && n < nodig * per * .05) n = 0;
        af.push({ naam: x.naam, n: rond1(x.n - n), u: x.u, plek: x.plek }); nodig -= x.n / per;
        n > 0 ? Store.wijzig('voorraad', x.id, { n }) : Store.weg('voorraad', x.id);
      }
    }
    Store.wijzig('menu', d, { gekookt: true, af });
  });
};
ACT.nietGekookt = el => { sluit(); ACT.gekookt(el); };
ACT.menuKies = el => {
  const d = el.dataset.id, m = Store.haal('menu', d) || {}, r = m.recept && Store.haal('recept', m.recept); S.kies = d;
  dialoog(hoofdletter(dagNaam(d)), `${r && !m.uit ? `<p class="klein">Nu: <b>${esc(r.naam)}</b>. Kies hieronder een ander gerecht om het te vervangen.</p>` : ''}<div class="g2">${veld('Voorkeur voor deze dag', `<select id="k-pref" data-wijzig="menuPref" data-id="${d}">${opties(Object.entries(PREF), m.pref || 'auto')}</select>`)}<div class="v"><span style="font-weight:600;font-size:14px">Personen</span><span class="plus"><button class="ico" data-act="menuPers" data-id="${d}~-1" aria-label="Minder personen">${ic('min')}</button><b id="k-pers">${m.personen || 2}</b><button class="ico" data-act="menuPers" data-id="${d}~1" aria-label="Meer personen">${ic('plus')}</button></span></div></div>${Store.leden.length > 1 ? veld('Wie kookt?', kokKeus('k', d, m, 'Nog niet gekozen')) : ''}<div class="zoek">${ic('zoek')}<input id="k-zoek" type="search" data-typ="kiesZoek" aria-label="Zoek een recept" placeholder="Zoek een recept"></div><div class="rij"><button class="knop" data-act="menuWissel2" data-id="${d}">${ic('wissel')}Stel iets voor</button><button class="knop" data-act="menuUit" data-id="${d}">${m.uit ? 'Toch thuis' : 'Niet thuis'}</button>${r && !m.uit ? `<button class="knop" data-act="menuLeeg" data-id="${d}">${ic('weg')}Weghalen</button>` : ''}${m.gekookt ? `<button class="knop" data-act="nietGekookt" data-id="${d}">Toch niet gekookt</button>` : ''}</div><ul class="regels" id="k-lijst"></ul>`);
  kiesLijst('');
};
function kiesLijst(q) {
  q = q.toLowerCase(); const l = Store.lijst('recept').filter(r => !q || zoekTekst(r).includes(q)).sort((a, b) => (!!b.eigen - !!a.eigen) || a.naam.localeCompare(b.naam));
  verf('k-lijst', l.map(r => `<li><div><button class="titel" data-act="menuZet" data-id="${r.id}">${esc(r.naam)}</button><div class="meta">${r.min} min${r.eiwit ? `, ${r.eiwit} g eiwit` : ''}${r.kosten ? `, ${euro(r.kosten)}` : ''}${r.eigen ? '' : ', nieuw'}</div></div></li>`).join('') || '<li class="leeg">Geen recept gevonden.</li>');
}
TYP.kiesZoek = el => kiesLijst(el.value);
ACT.menuZet = el => { const d = S.kies; sluit(); doe(`${hoofdletter(dagNaam(d))}: ${Store.haal('recept', el.dataset.id).naam}`, () => zetMenu(d, { recept: el.dataset.id, reden: '' })); };
ACT.menuWissel2 = el => { sluit(); ACT.menuWissel(el); };
ACT.menuUit = el => { const d = el.dataset.id, m = Store.haal('menu', d) || {}; sluit(); doe(m.uit ? 'Jullie eten weer thuis' : 'Niet thuis: telt niet mee voor de boodschappen', () => { kookTerug(d); Store.wijzig('menu', d, { uit: m.uit ? null : true, vb: false }); }); };
ACT.menuLeeg = el => { sluit(); doe('Gerecht weggehaald', () => { kookTerug(el.dataset.id); Store.wijzig('menu', el.dataset.id, { recept: null, uit: null, gekookt: false, reden: '' }); }); };
WIJZIG.menuPref = el => Store.wijzig('menu', el.dataset.id, { pref: el.value });
ACT.menuPers = el => { const [d, n] = el.dataset.id.split('~'), m = Store.haal('menu', d) || {}; const p = Math.min(12, Math.max(1, (m.personen || 2) + +n)); Store.wijzig('menu', d, { personen: p }); if ($('#k-pers')) $('#k-pers').textContent = p; };
ACT.etenWeek = el => { const n = +el.dataset.id; S.eten.week = n ? plus(S.eten.week, n * 7) : maandagVan(vandaag()); teken(); };
ACT.weekKeus = el => { const w = weekInst(S.eten.week), k = el.dataset.id; Store.wijzig('week', S.eten.week, { ...w, [k]: !w[k] }); };
ACT.weekDagen = el => Store.wijzig('week', S.eten.week, { ...weekInst(S.eten.week), dagen: +el.dataset.id });
WIJZIG.weekMax = el => Store.wijzig('week', S.eten.week, { ...weekInst(S.eten.week), max: Math.max(0, +el.value || 0) });
WIJZIG.weekNieuw = el => Store.wijzig('week', S.eten.week, { ...weekInst(S.eten.week), nieuw: +el.value });

/* ---------- scherm ---------- */
VIEWS.eten = {
  html: () => `<div class="weekkop"><h1>Eten</h1><div id="e-tab"></div></div><div id="e-in"></div>`,
  teken() {
    const e = S.eten; verf('e-tab', segment('etenTab', [['menu', 'Weekmenu'], ['recepten', 'Recepten'], ['idee', 'Nieuwe ideeën']], e.tab, 'Onderdeel van eten'));
    const doos = $('#e-in');
    if (doos.dataset.tab !== e.tab) { doos.dataset.tab = e.tab; doos.innerHTML = { menu: '<div class="instel" id="e-kop"></div><div class="instel" id="e-inst"></div><div class="cijfers" id="e-tot"></div><ul class="kaart menulijst" id="e-menu"></ul>', recepten: `<div class="instel"><div class="zoek">${ic('zoek')}<input id="r-zoek" type="search" data-typ="receptZoek" aria-label="Zoek in recepten" placeholder="Zoek op naam of ingrediënt" value="${esc(e.zoek)}"></div><button class="knop vol" data-act="importeer">${ic('plus')}Uit tekst of link</button><button class="knop" data-act="receptNieuw">Zelf invullen</button><button class="knop" data-act="ingLijst">Eigen ingrediënten</button></div><div class="instel" id="r-filter"></div><div class="recepten" id="r-lijst"></div>`, idee: '<div class="kaart"><p id="i-uitleg"></p><textarea id="i-wens" class="concept" rows="2" aria-label="Waar heb je zin in" placeholder="Waar heb je zin in? Bijvoorbeeld: iets Aziatisch, veel eiwit, binnen 25 minuten"></textarea><div class="rij" id="i-knop"></div></div><div class="menu" id="i-lijst" style="margin-top:14px"></div>' }[e.tab]; }
    this[e.tab]();
  },
  menu() {
    const ma = S.eten.week, w = weekInst(ma), dagen = menuDagen(ma), v = vandaag();
    verf('e-kop', `<button class="ico" data-act="etenWeek" data-id="-1" aria-label="Vorige week">${ic('li')}</button><h2>Week ${weekNr(ma)}</h2><button class="ico" data-act="etenWeek" data-id="1" aria-label="Volgende week">${ic('re')}</button>${ma === maandagVan(v) ? '' : '<button class="knop" data-act="etenWeek" data-id="0">Deze week</button>'}
      ${segment('weekDagen', [[4, 'Ma t/m do'], [7, 'Hele week']].map(([a, b]) => [a, b]), w.dagen, 'Welke dagen')}<button class="knop vol" data-act="menuVul">Vul lege dagen</button><button class="knop" data-act="menuNieuw">${ic('wissel')}Nieuw voorstel</button>`);
    verf('e-inst', `<span class="klein">Voorkeur deze week</span>${[['eiwit', 'Veel eiwit'], ['snel', 'Snel klaar'], ['budget', 'Goedkoop']].map(([k, t]) => `<button class="knop schakel" data-act="weekKeus" data-id="${k}" aria-pressed="${!!w[k]}">${t}</button>`).join('')}
      <label class="rij klein">Nieuwe gerechten <select id="e-nieuw" data-wijzig="weekNieuw" style="width:auto">${opties([[0, 'geen'], [1, 'hooguit 1'], [2, 'hooguit 2'], [7, 'maakt niet uit']], w.nieuw)}</select></label><label class="rij klein">Budget € <input type="number" id="e-max" min="0" step="5" value="${w.max}" data-wijzig="weekMax" style="width:84px"></label>`);
    const thuis = dagen.map(d => ({ m: Store.haal('menu', d) })).filter(x => x.m?.recept && !x.m.uit).map(x => ({ ...x, r: gerecht(x.m.id) })).filter(x => x.r);
    const kost = thuis.reduce((n, x) => n + (kostVoor(x.r, x.m.personen) || 0), 0), ei = thuis.map(x => x.r.eiwit).filter(Boolean);
    verf('e-tot', `<div><span class="mono">Thuis eten</span><b class="num">${thuis.length}<small> / ${dagen.length}</small></b></div><div><span class="mono">Eiwit per avond</span><b class="num">${ei.length ? Math.round(ei.reduce((a, b) => a + b) / ei.length) : '–'}<small> gram</small></b></div><div><span class="mono">Geschatte kosten</span><b class="num">${euro(kost)}</b></div><div><span class="mono">Budget</span>${w.max ? `<b class="num">${euro(w.max).replace(',00', '')} <small>${kost > w.max ? `${euro(kost - w.max)} erboven` : `nog ${euro(w.max - kost)}`}</small></b><div class="balk" role="img" aria-label="${euro(kost)} van ${euro(w.max)}"><i style="width:${Math.min(100, kost / w.max * 100)}%${kost > w.max ? ';background:var(--rood)' : ''}"></i></div>` : '<p class="klein">Vul hierboven een bedrag in.</p>'}</div>`);
    verf('e-menu', dagen.map(d => {
      const m = Store.haal('menu', d) || {}, r = gerecht(d), it = dagItems(d), tr = it.find(x => x.soort === 'training');
      const p = m.personen || 2;
      return `<li class="mrij ${d === v ? 'v' : ''} ${d < v ? 'over' : ''}"><div class="mdag"><span class="mono">${DAGK[dow(d)]}</span><b class="num">${dat(d).getDate()}</b></div>
        <div class="mwat">${m.uit ? '<p class="gerecht num">Niet thuis</p>' : r ? `<button class="gerecht num" data-act="recept" data-id="${r.id}" data-d="${d}" data-p="${p}">${esc(r.naam)}</button>${erbijRegel(d, r, m)}` : '<p class="leeg">Nog niets gekozen</p>'}
          <div class="rij">${m.uit || (d < v && !kokTekst(m)) ? '' : kokKeus('e', d, m)}${tr ? `<span class="chip geel">${ic('halter')}${esc(tr.titel)}</span>` : ''}${m.gekookt ? `<span class="chip">${ic('vink')}Gekookt</span>` : ''}${p !== 2 && !m.uit ? `<span class="chip">${p} pers.</span>` : ''}${m.pref && m.pref !== 'auto' ? `<span class="chip">${PREF[m.pref]}</span>` : ''}${m.reden && r && !m.uit ? `<span class="klein">${esc(m.reden)}</span>` : ''}</div>${r && !m.uit ? apartRegel(r) : ''}</div>
        ${r && !m.uit ? feiten(r, p) : '<span class="feiten"></span>'}
        <div class="mact">${r && !m.uit && !m.gekookt && d <= v ? `<button class="knop" data-act="gekookt" data-id="${d}">${ic('vink')}Gekookt</button>` : ''}${m.gekookt || m.uit ? '' : `<button class="knop" data-act="menuWissel" data-id="${d}">${ic('wissel')}${r ? 'Wissel' : 'Stel voor'}</button>`}<button class="knop" data-act="menuKies" data-id="${d}" aria-label="${hoofdletter(DAGEN[dow(d)])} aanpassen">${ic('pen')}Aanpassen</button></div></li>`;
    }).join(''));
  },
  recepten() {
    const e = S.eten, q = e.zoek.toLowerCase(), alle = Store.lijst('recept');
    const f = { '': () => true, eigen: r => r.eigen, nieuw: r => !r.eigen, snel: r => r.min <= 20, eiwit: r => r.eiwit >= 42, budget: r => r.kosten && r.kosten <= 7, vega: r => r.soort === 'vega' }[e.soort];
    verf('r-filter', [['', 'Alles'], ['eigen', 'Jullie lijst'], ['nieuw', 'Nog proberen'], ['snel', 'Binnen 20 min'], ['eiwit', 'Veel eiwit'], ['budget', 'Tot € 7'], ['vega', 'Vegetarisch']].map(([k, t]) => `<button class="knop schakel" data-act="receptFilter" data-id="${k}" aria-pressed="${e.soort === k}">${t}</button>`).join(''));
    const l = alle.filter(f).filter(r => !q || zoekTekst(r).includes(q)).sort((a, b) => (!!b.eigen - !!a.eigen) || a.naam.localeCompare(b.naam));
    verf('r-lijst', l.map(r => `<button data-act="recept" data-id="${r.id}"><b class="num">${esc(r.naam)}</b>${feiten(r)}<span class="rij"><span class="chip">${SOORTEN[r.soort] || 'Overig'}</span>${r.eigen ? '' : '<span class="chip geel">Nieuw</span>'}${verboden(r).length ? '<span class="chip">Niet in voorstellen</span>' : ''}</span></button>`).join('') || '<p class="leeg">Geen recept gevonden. Probeer een ander woord of voeg er een toe.</p>');
  },
  idee() {
    verf('i-uitleg', 'Schrijf waar je zin in hebt en kopieer de vraag. Stel hem in de Claude-app en plak het antwoord hier terug, dan verschijnen er drie gerechten die passen bij jullie smaak.');
    verf('i-knop', `<button class="knop vol" data-act="ideeKopie">Kopieer de vraag</button><button class="knop" data-act="ideePlak">Antwoord plakken</button>`);
    verf('i-lijst', (S.eten.idee || []).map((r, i) => `<section class="kaart"><h2>${esc(r.naam)}</h2>${feiten(r)}<p class="klein">${esc(r.ing.join(', '))}</p>${r.kruiden?.length ? `<p class="klein">Kruiden: ${esc(r.kruiden.join(', '))}</p>` : ''}${apartRegel(r)}<div class="rij"><button class="knop geel" data-act="ideeBewaar" data-id="${i}">${ic('plus')}Bewaar recept</button></div></section>`).join(''));
  },
};
ACT.etenTab = el => { S.eten.tab = el.dataset.id; teken(); };
ACT.receptFilter = el => { S.eten.soort = el.dataset.id; teken(); };
TYP.receptZoek = el => { S.eten.zoek = el.value; VIEWS.eten.recepten(); };

/* ---------- recept bekijken en bewerken ---------- */
function macroRegel(r) {
  const l = [['eiwit', 'eiwit'], ['kh', 'koolhydraten'], ['vet', 'vet']].filter(([k]) => r[k] != null).map(([k, t]) => `${nl(r[k], 0)} g ${t}`); if (!l.length) return '';
  const b = r.vanzelf?.length ? Voeding.reken(r.ing, r.personen) : null, mist = b ? [...b.onbekend, ...b.hoeveelheid] : [];
  return `<p class="klein">Per persoon ${l.length > 1 ? l.slice(0, -1).join(', ') + ' en ' + l.at(-1) : l[0]}. Geschat, net als de kosten.${mist.length ? ` Niet meegeteld: ${esc(mist.join(', '))}.${b.onbekend.length ? ' Toevoegen kan via Bewerken.' : ''}` : ''}</p>`;
}
const veiligeLink = u => /^https:\/\/\S+$/.test(u || '') ? u : '';
ACT.recept = el => {
  const { id, d } = el.dataset, m = d && Store.haal('menu', d), dag = m?.recept === id, r = dag ? gerecht(d) : Store.haal('recept', id), p = +el.dataset.p || r.personen || 2, f = p / (r.personen || 2), op = Erbij.open(r); S.receptP = p;
  dialoog(r.naam, `${dag ? erbijRegel(d, r, m) : op.g || op.b ? `<p class="klein">Zet je dit in het weekmenu, dan stelt Thuisbasis elke keer ${op.g && op.b ? 'een groente en een bijgerecht' : op.g ? 'een groente' : 'een bijgerecht'} voor.</p>` : ''}${feiten(r, p)}${macroRegel(r)}${apartRegel(r)}
    <h3>Voor ${p} ${p === 1 ? 'persoon' : 'personen'}</h3><ul class="regels">${r.ing.map(leesIng).filter(i => !isKruid(i.naam)).map(i => { const n = i.n ? i.n * f : i.n; return `<li><div>${esc(toonNaam(i.naam, n, i.u))}</div><b>${hoeveel(n, i.u)}</b></li>`; }).join('')}</ul>
    <h3>Kruiden</h3><div id="r-kruid"></div>
    ${r.stappen?.length ? `<h3>Zo maak je het</h3><ol class="stappen">${r.stappen.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${veiligeLink(r.bron) ? `<p><a href="${esc(r.bron)}" target="_blank" rel="noopener">Bekijk de bron</a></p>` : ''}
    ${veld('Zet in het weekmenu', `<select id="f-dag" data-wijzig="receptDag" data-id="${r.id}"><option value="">Kies een dag</option>${Array.from({ length: 14 }, (_, i) => plus(vandaag(), i)).map(d => { const m = Store.haal('menu', d), nu = m?.uit ? 'niet thuis' : m?.recept ? Store.haal('recept', m.recept)?.naam : 'leeg'; return `<option value="${d}">${esc(hoofdletter(dagNaam(d)))} (${esc(nu || 'leeg')})</option>`; }).join('')}</select>`)}
    <div class="rij"><button class="knop gevaar" data-act="receptWeg" data-id="${r.id}">${ic('weg')}Verwijderen</button><button class="knop duw" data-act="receptEigen" data-id="${r.id}">${r.eigen ? 'Van jullie lijst halen' : 'Op jullie lijst zetten'}</button><button class="knop" data-act="receptWijzig" data-id="${r.id}">${ic('pen')}Bewerken</button></div>`);
  tekenKruiden(r, p);
};
/* Kruiden komen niet vanzelf op de boodschappenlijst, want meestal heb je ze in huis. Met het karretje zet je er een op. */
const kruidOpLijst = naam => Store.lijst('extra').find(e => !e.klaar && sleutel(e.naam) === sleutel(naam));
function tekenKruiden(r, p) {
  const l = kruidenVan(r), f = p / (r.personen || 2);
  verf('r-kruid', l.length ? `<ul class="regels kruid">${l.map(i => { const n = i.n ? i.n * f : i.n, op = !!kruidOpLijst(i.naam); return `<li><div>${esc(toonNaam(i.naam, n, i.u))}${i.vanzelf ? '<small>komt vanzelf op je boodschappenlijst</small>' : ''}</div><b>${hoeveel(n, i.u)}</b>${i.vanzelf ? '' : `<button class="ico" data-act="kruidLijst" data-id="${esc(i.naam.toLowerCase())}" data-r="${r.id}" data-p="${p}" aria-pressed="${op}" aria-label="${esc(i.naam)} op de boodschappenlijst">${ic(op ? 'vink' : 'kar')}</button>`}</li>`; }).join('')}</ul><p class="klein">Peper en zout naar smaak. Is er iets op? Tik op het karretje, dan staat het op je boodschappenlijst.</p>` : '<p class="klein">Nog geen kruiden ingevuld. Voeg ze toe met Bewerken.</p>');
}
ACT.kruidLijst = el => {
  const { id: naam, r, p } = el.dataset, er = kruidOpLijst(naam); er ? Store.weg('extra', er.id) : Store.zet('extra', nieuwId(), { naam, n: null, u: '', afd: afdVan(naam), klaar: false });
  tekenKruiden(Store.haal('recept', r), +p);
};
WIJZIG.receptDag = el => { if (!el.value) return; const d = el.value, id = el.dataset.id; sluit(); doe(`${hoofdletter(dagNaam(d))}: ${Store.haal('recept', id).naam}`, () => zetMenu(d, { recept: id, reden: '' })); };
ACT.receptWeg = el => { const r = Store.haal('recept', el.dataset.id); sluit(); doe(`${r.naam} verwijderd`, () => { Store.lijst('menu').filter(m => m.recept === r.id && m.id >= vandaag()).forEach(m => Store.wijzig('menu', m.id, { recept: null })); Store.weg('recept', r.id); }); };
ACT.receptEigen = el => { const r = Store.haal('recept', el.dataset.id); sluit(); doe(r.eigen ? 'Staat nu bij de nieuwe gerechten' : 'Staat nu op jullie lijst', () => Store.wijzig('recept', r.id, { eigen: !r.eigen })); };
ACT.receptNieuw = () => receptForm({ naam: '', min: 30, personen: 2, soort: 'kip', ing: [], stappen: [], eigen: true });
ACT.receptWijzig = el => receptForm(Store.haal('recept', el.dataset.id));
function receptForm(r, titel) {
  const g = (n, l, s = '1', extra = '') => veld(l, `<input type="number" min="0" step="${s}" inputmode="decimal" name="${n}" id="f-${n}" value="${n === 'kosten' ? bedrag(r[n]) : r[n] ?? ''}"${extra}>`), macro = ' data-typ="macroZelf" data-wijzig="macroKlaar"';
  S.wissel = { g: r.wissel?.g ?? null, b: r.wissel?.b ?? null };
  S.macro = new Set(Voeding.VELDEN.filter(k => r[k] != null && !(r.vanzelf || []).includes(k)));
  dialoog(titel || (r.id ? 'Recept bewerken' : 'Nieuw recept'), `${veld('Naam', `<input name="naam" id="f-naam" value="${esc(r.naam)}" maxlength="100" required data-typ="erbijRecept">`)}
    <div class="g3">${g('min', 'Minuten')}${g('personen', 'Personen', '1', ' data-typ="receptIng"')}${veld('Soort', `<select name="soort" id="f-soort">${opties(Object.entries(SOORTEN), r.soort || 'vega')}</select>`)}</div>
    ${veld('Ingrediënten, één per regel', `<textarea name="ing" id="f-ing" rows="7" data-typ="receptIng" placeholder="250 g kipfilet&#10;1 blik tomatenblokjes">${esc((r.ing || []).join('\n'))}</textarea>`)}
    ${veld('Kruiden, één per regel', `<textarea name="kruiden" id="f-kruiden" rows="4" placeholder="1 tl komijn&#10;1 tl paprikapoeder">${esc(eigenKruiden(r).join('\n'))}</textarea>`)}
    ${veld('Bereiding, één stap per regel', `<textarea name="stappen" id="f-stappen" rows="5">${esc((r.stappen || []).join('\n'))}</textarea>`)}
    <div class="macro"><p class="klein">Vanzelf uitgerekend uit de ingrediënten, je mag het aanpassen. Voedingswaarden zijn in gram per persoon.</p><div class="g3">${g('eiwit', 'Eiwit', '1', macro)}${g('kh', 'Koolhydraten', '1', macro)}${g('vet', 'Vet', '1', macro)}</div><div class="g2"><div class="uitk"><span>Kcal per persoon</span><b class="num" id="f-kcal"></b></div>${g('kosten', 'Kosten totaal (€)', '0.05', macro)}</div><div id="f-macro"></div><div id="ei-doos"></div></div>
    ${veld('Link naar de bron', `<input name="bron" id="f-bron" type="url" value="${esc(r.bron || '')}" placeholder="https://">`)}
    <div><p class="klein">Elke keer een voorstel doen voor</p><label class="ch"><input type="checkbox" name="wg" data-typ="erbijRecept">De groente</label><label class="ch"><input type="checkbox" name="wb" data-typ="erbijRecept">De aardappel, rijst of pasta</label></div>
    <label class="ch"><input type="checkbox" name="eigen"${r.eigen ? ' checked' : ''}>Op jullie lijst met lekkere gerechten</label>
    <div class="rij"><button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const t = k => (fd.get(k) || '').trim(), n = k => parseFloat(t(k).replace(',', '.')) || null, m = k => t(k) === '' ? null : Math.max(0, parseFloat(t(k).replace(',', '.')) || 0), regels = k => opRegels(t(k)); if (!t('naam')) { $('#f-naam').focus(); return false; }
    if ($$('#ei-doos input[type=number]').some(x => x.value) && !ACT.ingBinnenBewaar()) return false; for (const k of ['eiwit', 'kh', 'vet', 'kosten']) fd.set(k, $('#f-' + k).value);
    doe(`${t('naam')} opgeslagen`, () => { Store.zet('recept', r.id || nieuwId(), { ...r, naam: t('naam'), min: n('min') || 30, personen: n('personen') || 2, soort: t('soort'), ing: regels('ing'), kruiden: regels('kruiden'), stappen: regels('stappen'), eiwit: m('eiwit'), kh: m('kh'), vet: m('vet'), vanzelf: Voeding.VELDEN.filter(k => m(k) !== null && !S.macro.has(k)), kosten: n('kosten'), bron: veiligeLink(t('bron')), eigen: !!fd.get('eigen'), wissel: S.wissel.g === null && S.wissel.b === null ? null : { ...S.wissel } }); erbijAanvullen(); });
  });
  macroBij(); erbijVinkjes();
}
const opRegels = s => s.split('\n').map(x => x.trim()).filter(Boolean);
const bedrag = x => x == null ? '' : (+x).toFixed(2);
/* Eiwit, koolhydraten, vet en kosten bijwerken. S.macro bevat de velden die iemand zelf heeft ingevuld, die blijven staan. */
function macroBij(laat) {
  const f = $('#dlg form')?.elements; if (!f?.ing) return;
  const b = Voeding.reken(opRegels(f.ing.value), parseFloat(f.personen.value) || 2), V = Voeding.VELDEN;
  for (const k of V) if (!S.macro.has(k) && k !== laat) f[k].value = k === 'kosten' ? bedrag(b[k]) : b[k] ?? '';
  const nu = Object.fromEntries(V.map(k => [k, f[k].value === '' ? null : +f[k].value])), tot = kcal(nu), anders = b.eiwit != null && V.some(k => S.macro.has(k) && nu[k] !== b[k]);
  verf('f-kcal', tot ? String(tot) : '–');
  verf('f-macro', [b.onbekend.length ? `<div class="let onb"><span>Nog onbekend, dus niet meegeteld:</span>${b.onbekend.map(x => `<button type="button" class="knop" data-act="ingBinnen" data-id="${esc(x)}">${ic('plus')}${esc(x)} toevoegen</button>`).join('')}</div>` : '',
    b.hoeveelheid.length ? `<p class="let"><span>Niet meegeteld, want zonder duidelijke hoeveelheid: ${esc(b.hoeveelheid.join(', '))}. Schrijf bijvoorbeeld 1 el of 200 g ervoor.</span></p>` : '',
    b.zonderPrijs.length ? `<p class="klein">Zonder prijs, dus niet in de kosten: ${esc(b.zonderPrijs.join(', '))}.</p>` : '',
    anders ? `<div class="rij klein"><span>Uit de ingrediënten komt ${b.eiwit} g eiwit, ${b.kh} g koolhydraten, ${b.vet} g vet en ${euro(b.kosten)}.</span><button type="button" class="knop" data-act="macroNeem">Neem over</button></div>` : ''].join(''));
}
TYP.receptIng = () => { macroBij(); erbijVinkjes(); };
TYP.macroZelf = el => { el.value === '' ? S.macro.delete(el.name) : S.macro.add(el.name); macroBij(el.name); };
WIJZIG.macroKlaar = () => macroBij();
ACT.macroNeem = () => { S.macro.clear(); macroBij(); };
/* Eén keer per keer openen: recepten met lege of vanzelf ingevulde waarden opnieuw uitrekenen, want de lijst groeit mee met de app. */
let receptenBijgewerkt = false;
function receptenBij() {
  if (receptenBijgewerkt || !Store.klaar || !Store.laatst || Store.traag) return; receptenBijgewerkt = true; rekenRecepten(); erbijAanvullen();
}
function rekenRecepten() {
  for (const r of Store.lijst('recept')) { const v = Voeding.vul(r), deel = Object.fromEntries([...Voeding.VELDEN, 'vanzelf'].filter(k => JSON.stringify(v[k]) !== JSON.stringify(r[k])).map(k => [k, v[k]])); if (Object.keys(deel).length) Store.wijzig('recept', r.id, deel); }
}

/* ---------- eigen ingrediënten ---------- */
function ingVelden(v = {}) {
  const g = (n, l) => veld(l, `<input type="number" min="0" step="any" inputmode="decimal" id="ei-${n}" value="${v[n] ?? ''}">`);
  return `<div class="rij"><button type="button" class="knop" data-act="ingScan">${ic('scan')}Scan de verpakking</button></div><p class="klein" id="ei-scan" role="status"></p>${veld('Naam', `<input id="ei-naam" maxlength="60" value="${esc(v.naam || '')}">`)}
    <p class="klein">Per 100 gram of 100 ml, dit staat op de verpakking.</p><div class="g3">${g('eiwit', 'Eiwit')}${g('kh', 'Koolhydraten')}${g('vet', 'Vet')}</div>
    <p class="klein">Prijs en inhoud van één verpakking. Het gewicht van 1 stuk hoeft alleen als je het per stuk telt.</p><div class="g3">${g('prijs', 'Prijs (€)')}${g('inhoud', 'Inhoud (g)')}${g('stuk', '1 stuk (g)')}</div>
    <p class="let" id="ei-fout" role="alert" hidden></p>`;
}
/* Leest en controleert de velden hierboven. Geeft null en een uitleg in beeld als er iets niet klopt. */
function ingLees() {
  const w = k => { const x = parseFloat($('#ei-' + k).value.replace(',', '.')); return x >= 0 ? Math.round(x * 100) / 100 : null; }, naam = $('#ei-naam').value.replace(/\s+/g, ' ').trim();
  const v = { naam, eiwit: w('eiwit'), kh: w('kh'), vet: w('vet'), prijs: w('prijs') || null, inhoud: w('inhoud') || null, stuk: w('stuk') || null }, som = (v.eiwit || 0) + (v.kh || 0) + (v.vet || 0);
  const fout = !Voeding.woord(naam) ? ['naam', 'Vul een naam in.'] : [v.eiwit, v.kh, v.vet].every(x => x === null) ? ['eiwit', 'Vul eiwit, koolhydraten of vet in. Een 0 mag ook.']
    : som > 101 ? ['eiwit', `Samen is dit ${nl(som, 0)} gram, en dat past niet in 100 gram. Controleer de getallen.`] : v.prijs && !v.inhoud && !v.stuk ? ['inhoud', 'Vul ook de inhoud van de verpakking in, dan kan ik de prijs verdelen.'] : null;
  const p = $('#ei-fout'); p.hidden = !fout; p.textContent = fout ? fout[1] : ''; if (fout) $('#ei-' + fout[0]).focus();
  return fout ? null : v;
}
function ingBewaar(v, id) {
  const zelfde = Voeding.eigen().filter(x => x.id !== id && Voeding.woord(x.naam) === Voeding.woord(v.naam)); id = id || zelfde.shift()?.id || 'ing.' + nieuwId();
  doe(`${hoofdletter(v.naam)} opgeslagen`, () => { zelfde.forEach(x => Store.weg('inst', x.id)); Store.zet('inst', id, v); rekenRecepten(); });
}
/* In het receptformulier, zodat je recept open blijft staan */
ACT.ingBinnen = el => {
  $('#ei-doos').innerHTML = `<div class="eigening"><h3>Ingrediënt toevoegen</h3>${ingVelden({ naam: el.dataset.id })}<div class="rij"><button type="button" class="knop" data-act="ingBinnenDicht">Niet nu</button><button type="button" class="knop vol duw" data-act="ingBinnenBewaar">Bewaar ingrediënt</button></div></div>`;
  $('#ei-eiwit').focus({ preventScroll: true }); $('.eigening').scrollIntoView({ block: 'nearest' });
};
ACT.ingBinnenDicht = () => { $('#ei-doos').innerHTML = ''; };
ACT.ingBinnenBewaar = () => { const v = ingLees(); if (!v) return false; ingBewaar(v); ACT.ingBinnenDicht(); macroBij(); return true; };
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('#ei-doos input')) { e.preventDefault(); ACT.ingBinnenBewaar(); } });
/* Het hele lijstje, om iets aan te passen of weg te halen */
ACT.ingLijst = () => {
  const l = Voeding.eigen().sort((a, b) => a.naam.localeCompare(b.naam));
  dialoog('Eigen ingrediënten', `<p class="klein">Deze gaan voor op de ingebouwde lijst. Zo kun je ook een product toevoegen dat hij al kent, met jouw eigen waarden en prijs.</p>
    <ul class="regels">${l.map(x => `<li><div><button class="titel" data-act="ingOpen" data-id="${x.id}">${esc(x.naam)}</button><div class="meta">${nl(x.eiwit || 0)} g eiwit, ${nl(x.kh || 0)} g koolhydraten, ${nl(x.vet || 0)} g vet${x.prijs ? `, ${euro(x.prijs)} per ${nl(x.inhoud || x.stuk, 0)} g` : ''}</div></div><button class="ico" data-act="ingWeg" data-id="${x.id}" aria-label="${esc(x.naam)} verwijderen">${ic('weg')}</button></li>`).join('') || '<li class="leeg">Nog niets toegevoegd.</li>'}</ul>
    <div class="rij"><button class="knop vol duw" data-act="ingOpen">${ic('plus')}Nieuw ingrediënt</button></div>`);
};
ACT.ingOpen = el => { const id = el.dataset.id, v = id ? Store.haal('inst', id) : {}; dialoog(id ? 'Ingrediënt aanpassen' : 'Nieuw ingrediënt', `${ingVelden(v)}<div class="rij"><button type="button" class="knop" data-act="ingLijst">Terug</button><button class="knop vol duw">Opslaan</button></div>`, () => { const n = ingLees(); if (!n) return false; ingBewaar(n, id); ACT.ingLijst(); }); };
ACT.ingWeg = el => { const x = Store.haal('inst', el.dataset.id); if (!x) return; doe(`${hoofdletter(x.naam)} verwijderd`, () => { Store.weg('inst', x.id); rekenRecepten(); }); ACT.ingLijst(); };

/* ---------- importeren: tekst, link of het antwoord van Claude ---------- */
const RECEPTVORM = '{"naam":string,"soort":"kip"|"rund"|"varken"|"vis"|"vega","min":minuten,"personen":getal,"ing":["500 g kipfilet","1 ui"],"kruiden":["1 tl komijn"],"stappen":[string],"eiwit":gram per persoon,"kh":gram per persoon,"vet":gram per persoon,"kosten":geschatte euro totaal}. Zet kruiden en specerijen alleen in "kruiden", met hoeveelheid';
/* Losse kruiden tussen de ingrediënten naar het eigen kopje. Een zakje kruiden blijft staan, dat moet je kopen. */
const splitsKruiden = r => { const los = s => { const i = leesIng(s); return ['tl', 'el', 'snuf', ''].includes(i.u) && isKruid(i.naam); }; return { ...r, ing: r.ing.filter(s => !los(s)), kruiden: [...(r.kruiden || []), ...r.ing.filter(los)] }; };
const schoonRecept = (x, bron) => {
  if (!x || typeof x.naam !== 'string' || !Array.isArray(x.ing)) return null; const n = (v, max) => +v > 0 ? Math.min(max, Math.round(+v * 100) / 100) : null, m = (v, max) => v === 0 ? 0 : n(v, max), l = (a, m) => (Array.isArray(a) ? a : []).filter(s => typeof s === 'string' && s.trim()).map(s => s.trim().slice(0, m)).slice(0, 40);
  return splitsKruiden({ naam: x.naam.slice(0, 100), soort: SOORTEN[x.soort] ? x.soort : 'vega', min: n(x.min, 600) || 30, personen: n(x.personen, 20) || 2, ing: l(x.ing, 120), kruiden: l(x.kruiden, 120), stappen: l(x.stappen, 600), eiwit: m(x.eiwit, 300), kh: m(x.kh, 500), vet: m(x.vet, 300), kosten: n(x.kosten, 500), bron: veiligeLink(bron), eigen: false });
};
const receptVraag = tekst => `Maak van het onderstaande één recept in het Nederlands, met metrische maten. Vertaal en reken om waar nodig. Ontbreken hoeveelheden, schat ze dan redelijk voor 2 personen. Antwoord met alleen een JSON-object in deze vorm: ${RECEPTVORM}\n\n${tekst}`;
/* Antwoord van Claude: één recept (object) of een paar (lijst). Geeft null als het gewone tekst is. */
function leesAntwoord(tekst, link) {
  const i = tekst.search(/[[{]/); if (i < 0) return null; const e = tekst.lastIndexOf(tekst[i] === '[' ? ']' : '}');
  try { const j = JSON.parse(tekst.slice(i, e + 1)), l = (Array.isArray(j) ? j : [j]).map(x => schoonRecept(x, link)).filter(Boolean); return l.length ? l : null; } catch { return null; }
}
const verwerkAntwoord = l => {
  if (l.length === 1) return receptForm(l[0], 'Klopt dit recept?');
  const goed = l.filter(r => !verboden(r).length).map(Voeding.vul); sluit(); S.eten.idee = goed; S.eten.tab = 'idee'; teken(); toast(goed.length ? `${goed.length} gerechten om uit te kiezen` : 'Er zat niets bij wat jullie lusten.');
};
ACT.importeer = () => {
  dialoog('Recept toevoegen', `${veld('Tekst van het recept', '<textarea id="f-tekst" name="tekst" rows="7" placeholder="Plak hier de beschrijving onder de video, het hele recept of het antwoord van Claude"></textarea>')}
    ${veld('Link, bijvoorbeeld van TikTok (mag leeg)', '<input id="f-link" name="link" type="url" placeholder="https://">')}
    <p class="klein">Alleen een link is niet genoeg: kopieer ook de tekst onder de video. Is die rommelig, kopieer hem dan als vraag, stel die aan Claude en plak het antwoord hier. Je controleert het recept voordat het wordt opgeslagen.</p>
    <div class="rij"><button type="button" class="knop" data-act="importKopie">Kopieer als vraag voor Claude</button><button class="knop vol duw">Zet om</button></div>`,
  fd => {
    const link = (fd.get('link') || '').trim(), tekst = (fd.get('tekst') || '').trim(); if (!tekst) { toast('Plak de tekst van het recept erbij.'); $('#f-tekst').focus(); return false; }
    const l = leesAntwoord(tekst, link); if (l) verwerkAntwoord(l);
    else receptForm({ soort: soortVan(tekst), eiwit: null, kh: null, vet: null, kosten: null, ...splitsKruiden(leesRecept(tekst)), bron: link, eigen: false }, 'Klopt dit recept?');
    return false;
  });
};
ACT.ideePlak = () => dialoog('Antwoord plakken', `<textarea id="f-tekst" name="tekst" rows="8" aria-label="Antwoord van Claude" placeholder="Plak hier het hele antwoord van Claude"></textarea><div class="rij"><button class="knop vol duw">Bekijk gerechten</button></div>`,
  fd => { const l = leesAntwoord((fd.get('tekst') || '').trim(), ''); if (l) verwerkAntwoord(l); else toast('Hier staan geen recepten in. Plak het hele antwoord van Claude.'); return false; });
const soortVan = t => /kip|kalkoen/i.test(t) ? 'kip' : /gehakt|rund|biefstuk/i.test(t) ? 'rund' : /spek|ham\b|varken|worst/i.test(t) ? 'varken' : /zalm|tonijn|\bvis|garnal|kabeljauw/i.test(t) ? 'vis' : 'vega';
ACT.importKopie = async () => { const t = [$('#f-link').value, $('#f-tekst').value].filter(Boolean).join('\n'); if (!await kopieer(receptVraag(t || '(plak hier het recept)'), 'Gekopieerd. Plak het antwoord van Claude straks hier terug.')) toast('Kopiëren lukt hier niet.'); };
const ideePrompt = () => `Bedenk drie gerechten voor het avondeten van twee personen in Nederland. ${$('#i-wens')?.value.trim() ? 'Wens: ' + $('#i-wens').value.trim() + '. ' : ''}Dit vinden ze lekker: ${Store.lijst('recept').filter(r => r.eigen).map(r => r.naam).join(', ')}. Gebruik dit nooit: ${inst().nooit || 'geen beperking'}. ${inst().apart ? `Liever zonder: ${inst().apart}. ` : ''}Geen gerechten die al op deze lijst staan: ${Store.lijst('recept').map(r => r.naam).join(', ')}. Alleen ingrediënten uit een gewone supermarkt. Antwoord met alleen een JSON-array van drie objecten in deze vorm: ${RECEPTVORM}`;
ACT.ideeKopie = async () => { if (!await kopieer(ideePrompt(), 'Vraag gekopieerd. Plak hem in Claude.')) toast('Kopiëren lukt hier niet.'); };
ACT.ideeBewaar = el => { const r = S.eten.idee.splice(+el.dataset.id, 1)[0]; doe(`${r.naam} staat bij je recepten`, () => Store.zet('recept', nieuwId(), r)); teken(); };
