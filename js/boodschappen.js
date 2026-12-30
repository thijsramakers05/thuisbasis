'use strict';
/* Boodschappen: lijst uit het weekmenu min de voorraad, plus vaste en losse boodschappen. */

const WINKELS = [['ah', 'Albert Heijn'], ['jumbo', 'Jumbo'], ['lidl', 'Lidl'], ['aldi', 'Aldi'], ['dirk', 'Dirk'], ['deka', 'Dekamarkt']];
const winkelVolgorde = () => { const v = Store.haal('winkel', inst().winkel)?.volgorde || []; return [...v.filter(a => AFDELINGEN.includes(a)), ...AFDELINGEN.filter(a => !v.includes(a))]; };
const bereikDagen = b => { const v = vandaag(), ma = maandagVan(v); return b === 'kort' ? [v, plus(v, 1)] : b === 'volgende' ? menuDagen(plus(ma, 7)) : weekDagen(ma).filter(d => d >= v); };

function boodschappen(bereik = S.bood.bereik) {
  const m = new Map(), huis = [], weg = new Map(), dagen = bereikDagen(bereik), week = maandagVan(dagen[0] || vandaag());
  /* Zelf van de lijst gehaald (soort koop, id weg.…). Dat geldt per dag en gerecht, bij een vaste boodschap per week: vraagt een ander gerecht erom, dan staat het er weer. */
  const eraf = (g, k, bron) => { const id = slug(k); if (!Store.haal('koop', 'weg.' + id)?.uit?.includes(bron)) return false; if (!weg.has(id)) weg.set(id, { id, naam: g.naam, voor: [], bron: [] }); weg.get(id).bron.push(bron); return true; };
  const bij = (g, voor, bron, extra) => { const k = sleutel(g.naam) + '|' + g.u; if (eraf(g, k, bron)) { weg.get(slug(k)).voor.push(voor); return; } let x = m.get(k); if (!x) m.set(k, x = { k, sl: sleutel(g.naam), naam: g.naam, u: g.u, n: 0, nMenu: 0, afd: g.afd || afdVan(g.naam), voor: [], vast: [], bron: [] }); x.bron.push(bron); x.n += g.n || 0; if (extra) x.vast.push(extra); else x.nMenu += g.n || 0; if (!x.voor.includes(voor)) x.voor.push(voor); };
  for (const d of dagen) {
    const mn = Store.haal('menu', d), r = mn?.recept && !mn.uit && !mn.gekookt && gerecht(d); if (!r) continue;
    const f = (mn.personen || 2) / (r.personen || 2); for (const i of r.ing.map(leesIng)) bij({ ...i, n: i.n ? i.n * f : 0 }, r.naam, `${d}~${mn.recept}`);
  }
  const vr = Store.lijst('voorraad'), uit = [];
  for (const x of m.values()) {
    const v = vr.filter(y => sleutel(y.naam) === x.sl); if (v.some(y => y.genoeg)) { huis.push(x.naam); continue; }
    /* Zit het in een andere maat in huis, dan omrekenen: 390 g telt als een blik. Een klein verschil is dan geen reden om te gaan kopen. */
    const gelijk = v.filter(y => y.u === x.u).reduce((n, y) => n + (y.n || 0), 0), anders = v.filter(y => y.u !== x.u).reduce((n, y) => { const per = Voeding.omreken(x.naam, x.u, y.u); return n + (per ? (y.n || 0) / per : 0); }, 0), heb = gelijk + anders;
    if (x.n ? heb >= x.n * (anders ? .85 : 1) : v.length) { huis.push(x.naam); continue; }
    if (heb) { x.n -= heb; x.nMenu = x.n; x.heb = heb; } if (!x.u || (anders && MEER[x.u] && !['teen', 'snuf', 'plak'].includes(x.u))) x.n = Math.ceil(x.n - .01); uit.push(x);
  }
  m.clear(); uit.forEach(x => m.set(x.k, x));
  for (const v of Store.lijst('vast')) if (v.aan && v.laatst !== week) bij(v, 'vast', `${week}~vast`, v.id);
  const pak = inst().pak || {}, lijst = [...m.values()].map(x => metKoop({ ...x, id: slug(x.k), klaar: !!Store.haal('vink', slug(x.k)) }, pak));
  for (const e of Store.lijst('extra')) lijst.push({ ...e, extra: true, nodig: 0, koop: e.n || 0, voor: [], afd: AFDELINGEN.includes(e.afd) ? e.afd : afdVan(e.naam) });
  return { lijst, huis: [...new Set(huis)], weg: [...weg.values()], week };
}
/* Hoeveel haal je? Dat is wat je zelf op de lijst koos (soort koop, van jullie samen), anders de verpakking van de vorige keer, anders
   precies wat nodig is. Komt er later een gerecht bij en is je keuze te klein, dan telt die als verpakking: 1 kg wordt 2 kg. */
function metKoop(x, pak) {
  const nodig = rond1(x.n || 0), menu = x.voor.some(v => v !== 'vast'), p = menu && nodig ? pak[x.id] : 0, keer = v => rond1(Math.ceil(nodig / v - .001) * v), vanzelf = p ? keer(p) : nodig, z = Store.haal('koop', x.id);
  const koop = !z ? vanzelf : !nodig || z.n >= nodig || z.nodig === nodig ? z.n : z.n >= z.nodig ? keer(z.n) : vanzelf;
  return { ...x, nodig, menu, p, vanzelf, koop, u: z && !nodig ? z.u : x.u };
}
const nogHalen = d => {
  const m = Store.haal('menu', d), r = gerecht(d); if (!r || m.gekookt) return ''; const nodig = new Set(r.ing.map(i => sleutel(leesIng(i).naam))); // eten jullie dit twee dagen, dan alleen wat vandaag nodig is
  const b = boodschappen('kort'), mis = b.lijst.filter(x => !x.extra && !x.klaar && x.voor.includes(r.naam) && nodig.has(x.sl));
  return `<p class="klein">${mis.length ? `Nog te halen: ${esc(mis.map(x => toonNaam(x.naam, x.n, x.u)).join(', '))}` : b.weg.some(x => x.voor.includes(r.naam)) ? 'Niets meer te halen.' : 'Alles is in huis.'}</p>`;
};

VIEWS.boodschappen = {
  html: () => `<div class="weekkop"><h1 id="b-h">Boodschappen</h1><div id="b-tab"></div></div><div id="b-in"></div>`,
  teken() {
    const b = S.bood; verf('b-h', b.tab === 'spullen' ? 'Spullen' : 'Boodschappen'); verf('b-tab', segment('boodTab', [['lijst', 'Lijst'], ['voorraad', 'Voorraad'], ['vast', 'Vaste boodschappen'], ['spullen', 'Spullen']], b.tab, 'Onderdeel van boodschappen'));
    const doos = $('#b-in');
    if (doos.dataset.tab !== b.tab) {
      doos.dataset.tab = b.tab; const t = (f, ph, label, extra = '') => `<form class="toevoeg" data-form="${f}" style="margin-bottom:14px"><input id="b-nieuw" class="concept" aria-label="${label}" placeholder="${ph}" maxlength="100" autocomplete="off"><button class="knop vol">${ic('plus')}Toevoegen</button>${extra}</form>`;
      doos.innerHTML = { lijst: `<div class="instel" id="b-kop"></div>${t('extra', 'Bijvoorbeeld 2 pakken melk of wc-papier', 'Los product toevoegen')}<div class="lijst2"><section class="kaart" id="b-lijst"></section><section class="kaart" id="b-zij"></section></div>`, voorraad: `${t('voorraad', 'Bijvoorbeeld 500 g kipfilet vriezer', 'Voorraad toevoegen', `<button type="button" class="knop" data-act="vrScan">${ic('scan')}Scannen</button>`)}<div class="menu" id="b-vr"></div>`, vast: `<p class="klein" style="margin-bottom:12px">Deze producten komen elke week vanzelf op je lijst. Handig voor ontbijt, lunch en drinken.</p>${t('vast', 'Bijvoorbeeld 2 l halfvolle melk', 'Vaste boodschap toevoegen')}<section class="kaart" id="b-vast"></section>`, spullen: Spullen.vorm() }[b.tab];
    }
    this[b.tab]();
  },
  lijst() {
    const { lijst, huis, weg } = boodschappen(), klaar = lijst.filter(x => x.klaar), open = lijst.filter(x => !x.klaar), w = inst().winkel;
    verf('b-kop', `${segment('boodBereik', [['kort', 'Vandaag en morgen'], ['week', 'Deze week'], ['volgende', 'Volgende week']], S.bood.bereik, 'Voor welke dagen')}<label class="rij klein">Winkel <select id="b-winkel" data-wijzig="winkel" style="width:auto">${opties(WINKELS, w)}</select></label><button class="knop" data-act="winkelVolgorde">Looproute</button>`);
    const regel = x => { const n = hoeveel(x.koop || null, x.u), nodig = x.nodig ? hoeveel(x.nodig, x.u) : ''; return `<li class="bregel"><button class="item" role="checkbox" aria-checked="${!!x.klaar}" data-act="${x.extra ? 'extraVink' : 'vink'}" data-id="${x.id}"><span class="vinkje" aria-checked="${!!x.klaar}"><i>${ic('vink')}</i></span><span class="n ${x.klaar ? 'af' : ''}">${esc(hoofdletter(toonNaam(x.naam, x.koop, x.u)))}${x.voor.length ? `<small>${nodig && nodig !== n ? `<b>nodig ${nodig}</b>, ` : ''}${esc(x.voor.map(v => v === 'vast' ? 'vaste boodschap' : v).join(', '))}${x.heb ? `, al ${hoeveel(x.heb, x.u)} in huis` : ''}</small>` : ''}</span></button><button class="hvl" data-act="koopOpen" data-id="${x.id}" aria-label="${esc(x.naam)}: ${n || 'geen hoeveelheid'}, aanpassen of weghalen">${n}${ic('pen')}</button></li>`; };
    verf('b-lijst', `<div class="kop"><h2>${ic('kar')}Nog te halen</h2><span class="klein">${open.length} ${open.length === 1 ? 'product' : 'producten'}</span></div>${lijst.length ? `<div class="balk" role="img" aria-label="${klaar.length} van ${lijst.length} in de kar"><i style="width:${klaar.length / lijst.length * 100}%"></i></div>` : ''}
      ${open.length ? `<div class="afd">${winkelVolgorde().map(a => [a, open.filter(x => x.afd === a)]).filter(([, l]) => l.length).map(([a, l]) => `<section><h3>${a}</h3><ul>${l.sort((p, q) => p.naam.localeCompare(q.naam)).map(regel).join('')}</ul></section>`).join('')}</div>` : `<p class="leeg">${lijst.length ? 'Alles zit in de kar.' : 'Niets nodig. Kies gerechten bij Eten of voeg iets toe.'}</p>`}`);
    verf('b-zij', `<div class="kop"><h2>${ic('vink')}In de kar</h2><span class="klein">${klaar.length}</span></div>${klaar.length ? `<button class="knop geel" data-act="boodKlaar">Klaar, zet in de voorraad</button><ul>${klaar.map(regel).join('')}</ul>` : '<p class="leeg">Tik een product aan als je het hebt.</p>'}
      ${huis.length ? `<h3>Al in huis</h3><p class="klein">${esc(hoofdletter(huis.join(', ')))}</p>` : ''}${weg.length ? `<h3>Van de lijst gehaald</h3><div class="rij">${weg.map(x => `<button class="knop" data-act="koopTerug" data-id="${x.id}" aria-label="${esc(x.naam)} terugzetten op de lijst">${ic('plus')}${esc(hoofdletter(x.naam))}</button>`).join('')}</div><p class="klein">Tik iets aan om het terug te zetten.</p>` : ''}<button class="knop" data-act="lijstKopie">Lijst kopiëren</button>`);
  },
  voorraad() {
    const l = Store.lijst('voorraad');
    verf('b-vr', ['Koelkast', 'Vriezer', 'Kast'].map(p => { const x = l.filter(y => y.plek === p).sort((a, b) => a.naam.localeCompare(b.naam)); return `<section class="kaart"><div class="kop"><h2>${ic({ Koelkast: 'thuis', Vriezer: 'vries', Kast: 'lijst' }[p])}${p}</h2><span class="klein">${x.length}</span></div><ul class="regels">${x.map(y => `<li><div><button class="titel" data-act="vrOpen" data-id="${y.id}">${esc(hoofdletter(toonNaam(y.naam, y.n, y.u)))}</button></div>${y.genoeg ? '<span class="klein">altijd in huis</span>' : `<span class="plus"><button class="ico" data-act="vrStap" data-id="${y.id}~-1" aria-label="Minder ${esc(y.naam)}">${ic('min')}</button><b>${hoeveel(y.n, y.u)}</b><button class="ico" data-act="vrStap" data-id="${y.id}~1" aria-label="Meer ${esc(y.naam)}">${ic('plus')}</button></span>`}</li>`).join('') || '<li class="leeg">Nog leeg.</li>'}</ul></section>`; }).join(''));
  },
  vast() {
    const l = Store.lijst('vast').sort((a, b) => a.naam.localeCompare(b.naam)), wk = maandagVan(vandaag());
    verf('b-vast', l.length ? `<ul class="regels">${l.map(v => `<li>${vinkje('vastAan', v.aan, v.naam + ' elke week', `data-id="${v.id}"`)}<div><b>${esc(hoofdletter(toonNaam(v.naam, v.n, v.u)))}</b><div class="meta">${hoeveel(v.n, v.u)}${v.aan ? (v.laatst === wk ? ', deze week al gehaald' : '') : ', staat uit'}</div></div><button class="ico" data-act="vastWeg" data-id="${v.id}" aria-label="${esc(v.naam)} verwijderen">${ic('weg')}</button></li>`).join('')}</ul>` : '<p class="leeg">Nog geen vaste boodschappen.</p>');
  },
};
ACT.boodTab = el => { S.bood.tab = el.dataset.id; teken(); };
ACT.boodBereik = el => { S.bood.bereik = el.dataset.id; teken(); };
WIJZIG.winkel = el => Store.wijzig('inst', 'algemeen', { winkel: el.value });
ACT.vink = el => { const id = el.dataset.id; Store.haal('vink', id) ? Store.weg('vink', id) : Store.zet('vink', id, { op: Date.now() }); };
ACT.extraVink = el => { const e = Store.haal('extra', el.dataset.id); Store.wijzig('extra', e.id, { klaar: !e.klaar }); };
/* Klaar in de winkel: wat is er echt gekocht? Producten uit het weekmenu gaan altijd naar de voorraad, vaste en losse alleen als je ze aanvinkt. */
const rond1 = n => Math.round(n * 10) / 10;
function naarVoorraad(naam, n, u, waar) {
  const sl = sleutel(naam), l = Store.lijst('voorraad').filter(y => sleutel(y.naam) === sl), plek = waar || plekVan(sl); if (!(n > 0) || l.some(y => y.genoeg)) return;
  const zelfde = l.filter(y => y.u === u), b = zelfde.find(y => y.plek === plek) || (waar || plek === 'Vriezer' ? null : zelfde.find(y => y.plek !== 'Vriezer'));
  b ? Store.wijzig('voorraad', b.id, { n: rond1(b.n + n), vb: false }) : Store.zet('voorraad', nieuwId(), { naam: sl, n: rond1(n), u, plek, genoeg: false });
}
ACT.boodKlaar = () => {
  const { lijst, week } = boodschappen(), pak = inst().pak || {};
  const k = lijst.filter(x => x.klaar).map(x => ({ ...x, n: x.koop || 1, aan: x.extra ? false : x.vast.some(id => Store.haal('vast', id)?.vrd) }));
  const aantal = (x, i) => `<span class="aantal"><input type="number" name="n${i}" id="bk${i}" min="0" step="any" inputmode="decimal" value="${x.n}" aria-label="${esc(x.naam)}: hoeveel gekocht"><span class="mono">${MEER[x.u] || x.u || 'stuks'}</span></span>`;
  const naam = x => esc(hoofdletter(toonNaam(x.naam, x.n, x.u))), rijen = k.map((x, i) => [x, i]), menu = rijen.filter(([x]) => x.menu), rest = rijen.filter(([x]) => !x.menu);
  dialoog('Wat heb je gekocht?', `<p class="klein">Klopt dit met wat je echt hebt gekocht? Zet iets op 0 als het er niet was, dan blijft het op je lijst.</p>
    ${menu.length ? `<div><h3>Voor je weekmenu</h3><ul class="regels gekocht">${menu.map(([x, i]) => `<li><div><label for="bk${i}">${naam(x)}</label><small>${x.nodig ? `nodig: ${hoeveel(x.nodig, x.u)}${x.p ? `, vorige keer ${hoeveel(x.p, x.u)}` : ''}` : esc(x.voor.filter(v => v !== 'vast').join(', '))}</small></div>${aantal(x, i)}</li>`).join('')}</ul></div>` : ''}
    ${rest.length ? `<div><h3>Vaste en losse boodschappen</h3><p class="klein">Vink aan wat je in de voorraad wilt bijhouden.</p><ul class="regels gekocht">${rest.map(([x, i]) => `<li><label class="ch"><input type="checkbox" name="v${i}"${x.aan ? ' checked' : ''}><span>${naam(x)}<small>${x.extra ? 'los product' : 'vaste boodschap'}</small></span></label>${aantal(x, i)}</li>`).join('')}</ul></div>` : ''}
    <div class="rij voet"><button class="knop vol duw">Klaar, bijwerken</button></div>`,
  fd => {
    const over = k.map((x, i) => ({ ...x, koop: Math.max(0, parseFloat(String(fd.get('n' + i) || '0').replace(',', '.')) || 0), vrd: x.menu || !!fd.get('v' + i) })).filter(x => Store.haal(x.extra ? 'extra' : 'vink', x.id));
    const niet = over.filter(x => x.vrd && !x.koop), wel = over.filter(x => !niet.includes(x)), n = wel.length;
    doe(n ? `${n} ${n === 1 ? 'product' : 'producten'} verwerkt${niet.length ? `, ${niet.length} terug op de lijst` : ''}` : 'Alles staat weer op de lijst', () => {
      const nieuw = { ...pak };
      niet.forEach(x => x.extra ? Store.wijzig('extra', x.id, { klaar: false }) : Store.weg('vink', x.id));
      wel.forEach(x => {
        if (x.vrd) naarVoorraad(x.naam, x.koop, x.u);
        if (x.extra) return Store.weg('extra', x.id);
        x.vast.forEach(id => Store.wijzig('vast', id, x.menu ? { laatst: week } : { laatst: week, vrd: x.vrd })); Store.weg('vink', x.id); Store.weg('koop', x.id);
        if (x.menu && x.nodig && x.koop !== x.vanzelf) { if (x.koop > x.nodig) nieuw[x.id] = x.koop; else delete nieuw[x.id]; }
      });
      if (JSON.stringify(nieuw) !== JSON.stringify(pak)) Store.wijzig('inst', 'algemeen', { pak: nieuw });
      Store.lijst('koop').filter(z => z.op < Date.now() - 30 * 864e5).forEach(z => Store.weg('koop', z.id)); // nooit gehaald
    });
  });
};
ACT.lijstKopie = async () => { const o = boodschappen().lijst.filter(x => !x.klaar), t = winkelVolgorde().map(a => [a, o.filter(x => x.afd === a)]).filter(([, l]) => l.length).map(([a, l]) => a + '\n' + l.map(x => `- ${[hoeveel(x.koop || null, x.u), toonNaam(x.naam, x.koop, x.u)].filter(Boolean).join(' ')}`).join('\n')).join('\n\n'); if (!await kopieer(t, 'Lijst gekopieerd')) toast('Kopiëren lukt hier niet.'); };

/* ---------- hoeveel je haalt, op de lijst zelf ---------- */
const INHOUD = [50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000], weegt = u => u === 'g' || u === 'ml';
function koopMaten(x) {
  const van = x.nodig || x.koop || 0, l = weegt(x.u) ? INHOUD.filter(n => n > van * 1.02).slice(0, 5) : [1, 2, 3, 4, 5].map(i => Math.floor(van) + i);
  return [...new Set([van, x.koop, x.p, ...l].filter(n => n > 0))].sort((a, b) => a - b);
}
/* "1 kg", "2 x 400 g" of "3" omzetten naar de maat van de lijst: {n, u} of {fout} */
function leesKoop(x, tekst) {
  const t = tekst.trim().toLowerCase().replace(/^(\d+)\s*(?:[a-z]+\s+)?(?:van|à|keer|maal)\s+(?=\d)/, '$1 x '), los = /^[\d.,\s\/½¼¾]+$/.test(t), g = leesIng(t + ' x'), maat = x.u === 'ml' ? 'ml of l' : 'g of kg', vb = x.u === 'ml' ? '1 l of 2 x 500 ml' : '1 kg of 2 x 500 g';
  if (!(g.n > 0) || g.n > 1e5) return { fout: `Vul een hoeveelheid in, bijvoorbeeld ${weegt(x.u) ? vb : '3'}.` };
  if (los) return weegt(x.u) && g.n < 10 ? { fout: `Zet er ${maat} achter, bijvoorbeeld ${vb}.` } : { n: rond1(g.n), u: x.u };
  if (g.u === x.u || !x.nodig) return { n: rond1(g.n), u: g.u };
  if (weegt(x.u)) return weegt(g.u) ? { n: rond1(g.n), u: x.u } : { fout: `Vul in hoeveel erin zit, bijvoorbeeld ${vb}. Dat staat op de verpakking.` };
  const per = weegt(g.u) && Voeding.omreken(x.naam, x.u, g.u); if (!per) return { fout: `Op je lijst staat dit in ${MEER[x.u] || x.u || 'stuks'}. Vul het aantal in, of hoeveel gram of ml het is.` };
  return { n: ['el', 'tl'].includes(x.u) ? Math.max(.1, rond1(g.n / per)) : Math.max(1, Math.round(g.n / per)), u: x.u };
}
const opLijst = id => boodschappen().lijst.find(x => x.id === id);
function zetKoop(x, n, u) {
  sluit(); doe(`${hoofdletter(toonNaam(x.naam, n, u))}: ${hoeveel(n, u) || n}`, () => x.extra ? Store.wijzig('extra', x.id, { n, u }) : x.nodig && n === x.vanzelf ? Store.weg('koop', x.id) : Store.zet('koop', x.id, { n, u, nodig: x.nodig, op: Date.now() }));
}
ACT.koopKies = el => { const [id, n] = el.dataset.id.split('~'), x = opLijst(id); x ? zetKoop(x, +n, x.u) : sluit(); };
ACT.koopOpen = el => {
  const x = opLijst(el.dataset.id); if (!x) return; const maten = koopMaten(x), voor = x.voor.filter(v => v !== 'vast').join(', ');
  dialoog(hoofdletter(toonNaam(x.naam, x.koop, x.u)), `${x.nodig ? `<p>${x.menu ? 'Nodig' : 'Normaal'}: <b>${hoeveel(x.nodig, x.u)}</b>${voor ? ` voor ${esc(voor)}` : ''}${x.heb ? `. Je hebt al ${hoeveel(x.heb, x.u)} in huis` : ''}.</p>` : ''}
    <div><h3>Hoeveel haal je?</h3><div class="rij maten">${maten.map(n => `<button type="button" class="knop schakel" data-act="koopKies" data-id="${x.id}~${n}" aria-pressed="${n === x.koop}">${hoeveel(n, x.u)}</button>`).join('')}</div></div>
    ${veld('Iets anders', `<input name="h" id="f-h" placeholder="${weegt(x.u) ? 'Bijvoorbeeld 1,2 kg of 2 x 400 g' : 'Bijvoorbeeld 10'}" maxlength="30" autocomplete="off">`)}
    <p class="klein">${x.extra ? '' : x.menu ? 'Wat je haalt komt straks in je voorraad. De volgende keer staat deze verpakking er meteen.' : 'Dit geldt alleen voor deze keer.'}</p>
    <div class="rij"><button type="button" class="knop gevaar" data-act="koopWeg" data-id="${x.id}">${ic('weg')}Van de lijst halen</button><button class="knop vol duw">Opslaan</button></div>`,
  fd => { if (!fd.get('h').trim()) return; const g = leesKoop(x, fd.get('h')); if (g.fout) { toast(g.fout); $('#f-h').focus(); return false; } zetKoop(opLijst(x.id) || x, g.n, g.u); });
};
/* Van de lijst halen, en weer terugzetten */
ACT.koopWeg = el => {
  const x = opLijst(el.dataset.id); sluit(); if (!x) return;
  doe(`${hoofdletter(toonNaam(x.naam, x.koop, x.u))} van de lijst gehaald${!x.extra && !x.menu ? ', volgende week staat het er weer' : ''}`, () => {
    if (x.extra) return Store.weg('extra', x.id);
    const nu = maandagVan(vandaag()), oud = (Store.haal('koop', 'weg.' + x.id)?.uit || []).filter(b => b.slice(0, 10) >= nu);
    Store.zet('koop', 'weg.' + x.id, { uit: [...new Set([...oud, ...x.bron])], op: Date.now() }); for (const s of ['vink', 'koop']) if (Store.haal(s, x.id)) Store.weg(s, x.id);
  });
};
ACT.koopTerug = el => {
  const x = boodschappen().weg.find(y => y.id === el.dataset.id); if (!x) return; const id = 'weg.' + x.id, rest = Store.haal('koop', id).uit.filter(b => !x.bron.includes(b));
  doe(`${hoofdletter(x.naam)} staat weer op de lijst`, () => rest.length ? Store.wijzig('koop', id, { uit: rest }) : Store.weg('koop', id));
};

ACT.winkelVolgorde = () => { dialoog('Looproute', '<p class="klein" id="lr-uit"></p><ul class="regels" id="lr"></ul>'); looproute(); };
function looproute() {
  verf('lr-uit', `Zet de afdelingen in de volgorde waarin je ze bij ${esc(WINKELS.find(w => w[0] === inst().winkel)[1])} tegenkomt.`); const l = winkelVolgorde();
  verf('lr', l.map((a, i) => `<li><div>${a}</div><button class="ico" data-act="lrStap" data-id="${i}~-1" aria-label="${a} omhoog"${i ? '' : ' disabled'}>${ic('op')}</button><button class="ico" data-act="lrStap" data-id="${i}~1" aria-label="${a} omlaag"${i < l.length - 1 ? '' : ' disabled'}>${ic('neer')}</button></li>`).join(''));
}
ACT.lrStap = el => { const [i, n] = el.dataset.id.split('~').map(Number), l = winkelVolgorde(); [l[i], l[i + n]] = [l[i + n], l[i]]; Store.zet('winkel', inst().winkel, { volgorde: l }); looproute(); };

/* ---------- toevoegen ---------- */
const leesVeld = f => { const e = $('input', f), t = e.value.trim(); if (!t) { e.focus(); return null; } e.value = ''; e.focus(); return t; };
Object.assign(FORM, {
  extra(f) { const t = leesVeld(f); if (!t) return; const g = leesIng(t); Store.zet('extra', nieuwId(), { ...g, naam: g.naam.toLowerCase(), afd: afdVan(g.naam), klaar: false }); },
  vast(f) { const t = leesVeld(f); if (!t) return; const g = leesIng(t); Store.zet('vast', nieuwId(), { ...g, n: g.n ?? 1, naam: g.naam.toLowerCase(), afd: afdVan(g.naam), aan: true }); },
  voorraad(f) {
    let t = leesVeld(f); if (!t) return; let plek = null; t = t.replace(/\s*\(?(?:in de\s+)?(koelkast|vriezer|kast)\)?\s*$/i, (_, p) => { plek = hoofdletter(p.toLowerCase()); return ''; });
    const g = leesIng(t), naam = sleutel(g.naam), n = g.n ?? 1; plek ||= plekVan(naam); const b = Store.lijst('voorraad').find(x => sleutel(x.naam) === naam && x.u === g.u && x.plek === plek && !x.genoeg);
    b ? Store.wijzig('voorraad', b.id, { n: b.n + n }) : Store.zet('voorraad', nieuwId(), { naam, n, u: g.u, plek, genoeg: false });
  },
});
ACT.vastAan = el => { const v = Store.haal('vast', el.dataset.id); Store.wijzig('vast', v.id, { aan: !v.aan }); };
ACT.vastWeg = el => { const v = Store.haal('vast', el.dataset.id); doe(`${hoofdletter(v.naam)} verwijderd`, () => Store.weg('vast', v.id)); };
ACT.vrStap = el => { const [id, s] = el.dataset.id.split('~'), v = Store.haal('voorraad', id), st = v.u === 'g' ? (v.n < 300 ? 50 : 100) : v.u === 'ml' ? 100 : 1, n = v.n + st * +s; if (n > 0) return Store.wijzig('voorraad', id, { n }); doe(`${hoofdletter(v.naam)} is op en staat op de lijst`, () => opNaarLijst(v)); };
const opNaarLijst = v => { Store.weg('voorraad', v.id); Store.zet('extra', nieuwId(), { naam: v.naam, n: v.genoeg ? null : (v.n || 1), u: v.genoeg ? '' : v.u, afd: afdVan(v.naam), klaar: false }); };
ACT.vrOp = el => { const v = Store.haal('voorraad', el.dataset.id); sluit(); doe(`${hoofdletter(v.naam)} staat op de lijst`, () => opNaarLijst(v)); };
ACT.vrWeg = el => { const v = Store.haal('voorraad', el.dataset.id); sluit(); doe(`${hoofdletter(v.naam)} verwijderd`, () => Store.weg('voorraad', v.id)); };
ACT.vrOpen = el => {
  const v = Store.haal('voorraad', el.dataset.id);
  dialoog(hoofdletter(v.naam), `<div class="g2">${veld('Hoeveel', `<input name="h" id="f-h" value="${esc(hoeveel(v.n, v.u))}" placeholder="Bijvoorbeeld 500 g">`)}${veld('Waar', `<select name="plek" id="f-plek">${opties(['Koelkast', 'Vriezer', 'Kast'].map(x => [x, x]), v.plek)}</select>`)}</div><label class="ch"><input type="checkbox" name="genoeg"${v.genoeg ? ' checked' : ''}>Altijd genoeg in huis, zoals olie of zout</label>
    <div class="rij"><button type="button" class="knop gevaar" data-act="vrWeg" data-id="${v.id}">${ic('weg')}Verwijderen</button><button type="button" class="knop" data-act="vrOp" data-id="${v.id}">Is op, zet op lijst</button><button class="knop vol duw">Opslaan</button></div>`,
  fd => { const g = leesIng((fd.get('h') || '1') + ' x'), genoeg = !!fd.get('genoeg'); doe('Opgeslagen', () => Store.wijzig('voorraad', v.id, { n: genoeg ? null : g.n ?? 1, u: genoeg ? '' : g.u, plek: fd.get('plek'), genoeg, vb: false })); });
};
