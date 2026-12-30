'use strict';
/* Wat eten we erbij? Bij een gerecht als "Steak met groente en aardappel" kiest de app per dag een groente en een bijgerecht.
   De keuze staat bij de dag: menu.erbij = { g: groente, b: bijgerecht }. Zelf getypt begint met '=' ("=400 g witte kool").
   Het recept verandert niet. Erbij.vul(recept, keuze) geeft het gerecht zoals het die dag op tafel komt, met de juiste
   ingrediënten, stappen, voedingswaarden en kosten. */

const Erbij = (() => {
  /* id: [naam, ingrediënten voor 2 personen, minuten, zo maak je het, past bij, goed samen met (bijgerechten), maanden (leeg = altijd)] */
  const GROENTE = {
    sperziebonen: ['sperziebonen', '300 g sperziebonen', 10, 'Kook de sperziebonen in 8 minuten beetgaar.', 'rund kip varken vis vega', 'puree krieltjes gebakken gratin', ''],
    broccoli: ['broccoli', '1 broccoli', 10, 'Kook de broccoliroosjes in 6 minuten.', 'rund kip varken vis vega', 'puree krieltjes zoet rijst pasta noedels', ''],
    bloemkool: ['bloemkool', '1 bloemkool', 12, 'Kook de bloemkoolroosjes in 8 minuten.', 'rund kip varken vega', 'gekookt puree krieltjes', ''],
    wortels: ['worteltjes', '4 wortels', 12, 'Kook de wortels in plakjes in 8 minuten.', 'rund kip varken vis vega', 'puree gekookt gebakken', ''],
    spinazie: ['spinazie', '400 g spinazie', 5, 'Laat de spinazie in een hete pan in 3 minuten slinken en giet het vocht af.', 'rund kip vis vega', 'puree gekookt gratin pasta', ''],
    courgette: ['gebakken courgette', '2 courgettes', 10, 'Bak de courgette in plakken in 8 minuten bruin in wat olie.', 'kip vis vega rund', 'krieltjes rijst pasta couscous', ''],
    paprika: ['gebakken paprika', "2 paprika's", 12, 'Bak de paprika in repen in 10 minuten zacht.', 'kip rund vega', 'partjes rijst couscous', ''],
    champignons: ['gebakken champignons', '250 g champignons', 10, 'Bak de champignons op hoog vuur in 8 minuten bruin.', 'rund kip varken vega', 'friet puree krieltjes gratin', ''],
    salade: ['frisse salade', '1 krop sla;2 tomaten;0,5 komkommer', 5, 'Meng de sla, tomaat en komkommer met wat olie en azijn.', 'rund kip varken vis vega', 'friet partjes zoet gratin pasta stokbrood', ''],
    doperwten: ['doperwten', '300 g doperwten', 5, 'Kook de doperwten in 4 minuten.', 'kip varken vis', 'puree krieltjes gekookt rijst', ''],
    paksoi: ['paksoi', '400 g paksoi', 6, 'Roerbak de paksoi 5 minuten.', 'kip vis', 'rijst noedels', ''],
    asperges: ['groene asperges', '400 g groene asperges', 10, 'Bak de asperges in 8 minuten in wat olie.', 'rund kip vis', 'krieltjes gekookt rosti pasta', '4 5 6'],
    sugarsnaps: ['sugarsnaps', '200 g sugarsnaps', 5, 'Roerbak de sugarsnaps 4 minuten.', 'kip vis rund', 'rijst noedels couscous krieltjes', '4 5 6 7 8 9'],
    snijbonen: ['snijbonen', '300 g snijbonen', 10, 'Kook de snijbonen in 7 minuten.', 'rund kip varken', 'gekookt puree krieltjes', '6 7 8 9'],
    pompoen: ['geroosterde pompoen', '500 g pompoen', 35, 'Rooster de pompoen in blokjes 30 minuten op 200 graden.', 'rund kip varken vega', 'krieltjes rijst couscous', '9 10 11 12'],
    spruitjes: ['spruitjes', '400 g spruitjes', 15, 'Kook de spruitjes in 8 minuten en bak ze daarna kort aan.', 'rund varken', 'puree gekookt gebakken', '10 11 12 1 2 3'],
    rodekool: ['rode kool', '400 g rode kool', 10, 'Verwarm de rode kool 8 minuten op laag vuur.', 'rund varken', 'puree gekookt', '9 10 11 12 1 2 3'],
    witlof: ['gebakken witlof', '500 g witlof', 15, 'Halveer de witlof en bak hem in 12 minuten zacht in een klontje boter.', 'rund varken vis', 'puree gekookt gratin', '10 11 12 1 2 3 4'],
    prei: ['gebakken prei', '2 prei', 12, 'Bak de prei in ringen in 10 minuten zacht.', 'kip varken vis', 'puree gekookt rijst', '9 10 11 12 1 2 3'],
    venkel: ['gebakken venkel', '2 venkel', 15, 'Bak de venkel in plakken in 12 minuten zacht.', 'vis kip', 'krieltjes gekookt pasta', '6 7 8 9 10 11'],
  };
  const BIJ = {
    puree: ['aardappelpuree', '600 g aardappelen;100 ml melk;20 g boter', 30, 'Kook de aardappelen in 20 minuten gaar en stamp ze met warme melk en de boter tot puree.', 'rund varken vis kip vega'],
    krieltjes: ['gebakken krieltjes', '500 g krieltjes', 20, 'Bak de krieltjes in 20 minuten goudbruin.', 'rund kip varken vis vega'],
    gekookt: ['gekookte aardappelen', '600 g aardappelen', 25, 'Kook de aardappelen in 20 minuten gaar.', 'rund varken vis'],
    gebakken: ['gebakken aardappels', '600 g aardappelen;1 el olijfolie', 30, 'Kook de aardappelen in plakken 5 minuten voor en bak ze in 15 minuten goudbruin.', 'rund varken kip'],
    partjes: ['aardappelpartjes uit de oven', '600 g aardappelen;1 el olijfolie', 40, 'Meng de aardappelen in parten met de olie en bak ze 35 minuten op 200 graden.', 'kip rund vis vega'],
    friet: ['friet uit de oven', '400 g ovenfriet', 25, 'Bak de friet in de oven, zoals op de verpakking staat.', 'rund kip vis'],
    rosti: ['rösti', '400 g rösti', 15, 'Bak de rösti in 12 minuten goudbruin.', 'rund varken vis'],
    zoet: ['zoete aardappel uit de oven', '500 g zoete aardappel;1 el olijfolie', 35, 'Rooster de zoete aardappel in blokjes 30 minuten op 200 graden.', 'kip rund vis vega'],
    gratin: ['aardappelgratin', '500 g aardappelen;125 ml kookroom;50 g geraspte kaas', 55, 'Leg de aardappelen in dunne plakjes in een ovenschaal, giet de room erover, strooi de kaas erop en bak 45 minuten op 180 graden.', 'rund varken kip'],
    rijst: ['rijst', '150 g rijst', 15, 'Kook de rijst, zoals op de verpakking staat.', 'kip vis vega rund'],
    pasta: ['pasta', '150 g penne', 12, 'Kook de pasta, zoals op de verpakking staat.', 'kip vis vega'],
    couscous: ['couscous', '150 g couscous', 10, 'Laat de couscous 5 minuten wellen in heet water.', 'kip vega'],
    noedels: ['noedels', '150 g noedels', 8, 'Kook de noedels, zoals op de verpakking staat.', 'kip vis'],
    stokbrood: ['stokbrood', '1 stokbrood', 5, 'Snijd het stokbrood in stukken.', 'vega kip'],
  };
  const POT = ['puree', 'krieltjes', 'gekookt', 'gebakken', 'partjes', 'friet', 'rosti', 'zoet', 'gratin'];
  const LIJST = Object.fromEntries([['g', GROENTE], ['b', BIJ]].map(([k, l]) => [k, new Map(Object.entries(l).map(([id, [naam, ing, min, stap, past, goed = '', maand = '']]) =>
    [id, { id, naam, ing: ing.split(';'), min, stap, past: past.split(' '), goed: goed.split(' '), maand: maand ? maand.split(' ').map(Number) : null }]))]));

  /* ---------- wat staat er open in een recept? ---------- */
  const kaal = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), naamVan = s => kaal(leesIng(s).naam);
  const VAAG = { g: /^((verse|gemengde|seizoens)[ -]?)?groentes?n?( naar (keuze|smaak))?$/, b: /^(aardappel(en|s)?,? (of )?(rijst|pasta).*|zetmeel(soort)?|bijgerecht|koolhydraten)$/ };
  const SOORT = {
    g: n => !isKruid(n) && !/puree|blokjes|saus|passata|soep/.test(n) && /groente|sperzie|snijbo|boontjes|haricot|bro[ck]+ol|bimi|bloemkool|spinazie|\bwortel|\bpeen|asperge|courgette|paprika|champignon|paddenst|spruit|kool\b|witlo|\bsla\b|rucola|salade|toma(at|ten)|komkommer|doperwt|\bpeul|sugar\s?snap|\bprei|pompoen|venkel|aubergine|pak\s?soi|andijvie|\bbiet/.test(n),
    b: n => !/(curry|kruiden|wok|tikka|tomaten|miso|chili)\s?pasta|zetmeel$|rijst(azijn|wijn|papier|vel)|salade/.test(n) && /aardappel|kriel|friet|frites|rosti|rijst$|spaghetti|penne|macaroni|tagliatelle|rigatoni|fusilli|pasta$|couscous|noedel|\bmie\b|gnocchi|bulgur|quinoa|stokbrood/.test(n) || VAAG.b.test(n),
  };
  const METGROENTE = /\bgroentes?n?\b|\bavg\b/, PIEPER = /\baardappel(s|en|tjes)?\b|\bavg\b/, EENPAN = /soep|curry|saus|pasta|nasi|bami|wok|roerbak|schotel|taart|quiche|stoof|lasagne|risotto|stamppot/;
  /* Vanzelf bij een algemene naam of een algemeen ingrediënt. In het recept kun je het zelf aan- of uitzetten (recept.wissel). */
  function vanzelf(r) {
    const naam = kaal(r.naam || ''), ing = (r.ing || []).map(naamVan), met = METGROENTE.test(naam) && !EENPAN.test(naam);
    return { g: met || ing.some(n => VAAG.g.test(n)), b: ing.some(n => VAAG.b.test(n)) || (met && PIEPER.test(naam) && !/(zoete|gepofte|gebakken|gevulde|geroosterde) aardappel/.test(naam)) };
  }
  const open = r => { const v = vanzelf(r); return { g: r.wissel?.g ?? v.g, b: r.wissel?.b ?? v.b }; };
  /* Welke regels van het recept worden vervangen? Staat er letterlijk "groente", dan alleen die regel. */
  function regels(r) {
    const op = open(r), namen = r.ing.map(naamVan), uit = {};
    for (const k of ['b', 'g']) { if (!op[k]) continue; const i = namen.map((n, i) => i).filter(i => VAAG[k].test(namen[i])); uit[k] = i.length ? i : namen.map((n, i) => i).filter(i => SOORT[k](namen[i]) && !uit.b?.includes(i)); }
    return uit;
  }
  /* Staat er in het recept zelf niets bruikbaars, dan moet er gekozen worden */
  const leeg = (r, k, i) => !i.length || i.some(n => VAAG[k].test(naamVan(r.ing[n])));
  const zonder = r => { const i = Object.values(regels(r)).flat(); return i.length ? { ...r, ing: r.ing.filter((_, n) => !i.includes(n)) } : r; };

  const optie = (k, v) => {
    if (typeof v !== 'string' || !v) return null; if (v[0] !== '=') return LIJST[k].get(v) || null; const i = leesIng(v.slice(1));
    return { id: v, naam: i.naam.toLowerCase(), ing: [i.n === null ? `400 g ${i.naam}` : v.slice(1)], min: 0, stap: `Maak de ${i.naam.toLowerCase()} klaar.`, zelf: true };
  };

  /* ---------- het gerecht zoals het op tafel komt ---------- */
  const regel = i => i.n === null ? i.naam : [String(Math.round(i.n * 100) / 100), i.u, i.naam].filter(Boolean).join(' ');
  /* "600 g aardappelen" -> woorden om de stap in de bereiding mee terug te vinden */
  const stam = s => { const w = sleutel(leesIng(s).naam).split(' ').at(-1); return w.length <= 3 ? `${w}(?![a-zà-ÿ])` : w.replace(/(en|s)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-zà-ÿ]*'; };
  const zoek = l => l.length ? new RegExp(`(^|[^a-zà-ÿ])(${l.join('|')})`, 'i') : null;
  function stappen(r, waar, kies) {
    const weg = Object.values(waar).flat(), vast = zoek([...r.ing.filter((_, n) => !weg.includes(n)).map(stam), '(kip|vlees|vis|steak|zalm|biefstuk|gehakt|burger|schnitzel|worst|jus|saus)']), gezet = new Set();
    const oud = Object.fromEntries(Object.keys(waar).map(k => [k, zoek([...waar[k].map(n => stam(r.ing[n])), ...(k === 'g' ? ['groentes?n?(?![a-zà-ÿ])'] : [])])]));
    /* Gaat een stap alleen over het oude bijgerecht, dan komt de nieuwe ervoor in de plaats. Staat er ook iets anders in, dan alleen de naam. */
    const l = (r.stappen || []).flatMap(s => {
      const raak = ['b', 'g'].filter(k => kies[k] && oud[k]?.test(s)); if (!raak.length) return [s];
      if (vast.test(s)) return [raak.reduce((t, k) => t.replace(new RegExp(oud[k].source, 'gi'), (_, a) => a + kies[k].naam), s)];
      return raak.filter(k => !gezet.has(k)).map(k => { gezet.add(k); return kies[k].stap; });
    });
    return [...['b', 'g'].filter(k => kies[k] && !gezet.has(k)).map(k => kies[k].stap), ...l];
  }
  function vul(r, keuze) {
    const waar = regels(r), soorten = Object.keys(waar); if (!soorten.length) return r;
    const kies = {}, naam = {}; for (const k of soorten) { const o = kies[k] = optie(k, keuze?.[k]); naam[k] = o ? o.naam : leeg(r, k, waar[k]) ? null : waar[k].map(n => leesIng(r.ing[n]).naam.toLowerCase()).join(' en '); }
    const met = ['g', 'b'].map(k => naam[k]).filter(Boolean).join(' en '), basis = { ...r, erbij: { met, soorten } }, nieuw = soorten.filter(k => kies[k]); if (!nieuw.length) return basis;
    const f = (r.personen || 2) / 2, weg = nieuw.flatMap(k => waar[k]), erin = Object.fromEntries(nieuw.map(k => [k, kies[k].ing.map(leesIng).map(i => regel({ ...i, n: i.n === null ? null : i.n * f }))]));
    const ing = [], bij = l => l.forEach(s => { const i = leesIng(s), n = i.n === null ? -1 : ing.findIndex(x => { const y = leesIng(x); return y.n !== null && y.u === i.u && sleutel(y.naam) === sleutel(i.naam); }); n < 0 ? ing.push(s) : ing[n] = regel({ ...leesIng(ing[n]), n: leesIng(ing[n]).n + i.n }); });
    r.ing.forEach((s, n) => { const k = nieuw.find(k => waar[k][0] === n); if (k) bij(erin[k]); if (!weg.includes(n)) bij([s]); }); nieuw.filter(k => !waar[k].length).forEach(k => bij(erin[k]));
    /* Alleen het verschil telt, zodat eigen getallen in het recept blijven kloppen */
    const oud = Voeding.reken(weg.map(n => r.ing[n]), r.personen), er = Voeding.reken(Object.values(erin).flat(), r.personen), getal = {};
    for (const k of Voeding.VELDEN) if (r[k] != null) { const x = Math.max(0, r[k] + (er[k] || 0) - (oud[k] || 0)); getal[k] = k === 'kosten' ? Math.round(x * 20) / 20 : Math.round(x); }
    return { ...basis, ing, ...getal, min: Math.max(r.min || 0, ...nieuw.map(k => kies[k].min)), stappen: stappen(r, Object.fromEntries(nieuw.map(k => [k, waar[k]])), kies) };
  }

  /* ---------- voorstellen ---------- */
  const hoofd = o => sleutel(leesIng(o.ing[0]).naam);
  function punten(d, r, kies = {}) {
    const w = dagWens(d), mnd = +d.slice(5, 7), pieper = PIEPER.test(kaal(r.naam)), waar = regels(r), keuken = Store.lijst('voorraad'), nee = [...klusjes(inst().nooit), ...klusjes(inst().apart)];
    const rond = []; for (let i = -7; i <= 7; i++) if (i) { const m = Store.haal('menu', plus(d, i)), g = m?.recept && !m.uit && gerecht(plus(d, i)); if (g) rond.push({ ver: Math.abs(i), b: m.erbij?.b, ing: new Set(g.ing.map(s => sleutel(leesIng(s).naam))) }); }
    const eigenIng = new Set(Store.lijst('recept').filter(x => x.eigen).flatMap(x => x.ing.map(s => sleutel(leesIng(s).naam)))); // wat jullie vaker eten
    const wijs = (o, k) => {
      const sl = hoofd(o), v = keuken.find(x => sleutel(x.naam) === sl), wk = Voeding.reken(o.ing, 2); let p = o.past.includes(r.soort) ? .8 : -.8;
      for (const x of rond) if (k === 'b' && POT.includes(o.id) ? x.b === o.id : x.ing.has(sl)) p -= x.ver <= 2 ? 2.2 : x.ver <= 4 ? 1.3 : .7;
      if (v) p += k === 'g' && v.plek === 'Koelkast' ? 2.2 : 1.2; const nu = o.maand?.includes(mnd); if (o.maand) p += nu ? .3 : -2.5; if (eigenIng.has(sl)) p += .8; if (o.min > 30) p -= .3;
      if (w.wilS) p += (k === 'b' ? 22 - o.min : 10 - o.min) / 12; if (w.wilB) p -= ((wk.kosten || 1) - 1.5) * .7; if (w.pref === 'licht') p -= ((kcal(wk) || 100) - (k === 'b' ? 230 : 70)) / 60;
      return { o, p, thuis: !!v, nu };
    };
    const mag = (k, o) => !bevat({ id: '', naam: o.naam, ing: o.ing, kruiden: [] }, nee).length && (k !== 'b' || !pieper || POT.includes(o.id));
    /* Bij welk bijgerecht moet de groente passen? De keuze van de dag, of wat er in het recept zelf staat. */
    const eigenB = () => { const n = r.ing.map(leesIng).filter(i => SOORT.b(kaal(i.naam))).map(i => sleutel(i.naam)); return [...LIJST.b.values()].find(o => n.includes(hoofd(o)))?.id; };
    return { alle: k => [...LIJST[k].values()].map(o => ({ ...wijs(o, k), mag: mag(k, o) })), samen: (o, b) => o.goed.includes(b || eigenB()) ? .9 : 0, waar };
  }
  /* Kiest een bijgerecht en daarna een groente die daarbij past. al = { g: [...], b: [...] }: niet nog eens voorstellen. */
  function stel(d, r, al = {}, vast = {}) {
    const op = open(r); if (!op.g && !op.b) return null; const p = punten(d, r), uit = {};
    for (const k of ['b', 'g']) {
      if (!op[k]) continue; if (vast[k]) { uit[k] = vast[k]; continue; } const l = p.alle(k).filter(x => x.mag); if (!l.length) continue; const over = l.filter(x => !al[k]?.includes(x.o.id));
      uit[k] = (over.length ? over : l).map(x => ({ id: x.o.id, p: x.p + (k === 'g' ? p.samen(x.o, uit.b) : 0) + Math.random() * 1.3 })).sort((a, b) => b.p - a.p)[0].id;
    }
    return Object.keys(uit).length ? uit : null;
  }
  /* Vult alleen aan wat nog ontbreekt: het recept zegt "groente" en er is voor die dag nog niets gekozen */
  function aanvullen(d, r, keuze) {
    const waar = regels(r), mist = Object.keys(waar).filter(k => !optie(k, keuze?.[k]) && leeg(r, k, waar[k])); if (!mist.length) return null;
    const n = stel(d, r, {}, keuze || {}); return n && { ...keuze, ...Object.fromEntries(mist.filter(k => n[k]).map(k => [k, n[k]])) };
  }
  /* Wat uit het recept zelf komt, als optie: dan stelt "iets anders" niet hetzelfde voor */
  const zelfde = (r, k) => { const waar = regels(r)[k] || [], n = waar.map(i => sleutel(leesIng(r.ing[i]).naam)); return [...LIJST[k].values()].filter(o => n.includes(hoofd(o))).slice(0, 1).map(o => o.id); };
  return { open, vanzelf, zonder, vul, stel, aanvullen, optie, punten, regels, leeg, zelfde, naamVan };
})();

/* Het gerecht van een dag, met wat jullie er die dag bij eten */
const gerecht = d => { const m = Store.haal('menu', d), r = m?.recept && Store.haal('recept', m.recept); return r ? Erbij.vul(r, m.erbij) : null; };
/* Eén keer bij het openen en na het wijzigen van een recept: dagen waar nog niets gekozen is */
function erbijAanvullen() {
  for (const m of Store.lijst('menu')) { if (m.id < vandaag() || !m.recept || m.uit || m.gekookt) continue; const r = Store.haal('recept', m.recept), e = r && Erbij.aanvullen(m.id, r, m.erbij); if (e) Store.wijzig('menu', m.id, { erbij: e }); }
}

/* ---------- scherm ---------- */
const erbijRegel = (d, r, m) => !r?.erbij ? '' : m.gekookt ? (r.erbij.met ? `<p class="klein">met ${esc(r.erbij.met)}</p>` : '')
  : `<div class="erbij"><button data-act="erbijKies" data-id="${d}">${r.erbij.met ? `met ${esc(r.erbij.met)}` : 'Kies wat je erbij eet'}</button><button class="ico" data-act="erbijWissel" data-id="${d}" aria-label="Stel iets anders voor om erbij te eten">${ic('wissel')}</button></div>`;
const erbijGezien = (d, r, nu) => { const g = S.erbij?.d === d && S.erbij.r === r.id ? S.erbij : S.erbij = { d, r: r.id, g: [], b: [] }; for (const k of ['g', 'b']) { const v = nu?.[k] ? [nu[k]] : Erbij.zelfde(r, k); g[k] = [...g[k].filter(x => !v.includes(x)), ...v].slice(-6); } return g; };
ACT.erbijWissel = el => {
  const d = el.dataset.id, m = Store.haal('menu', d), r = Store.haal('recept', m.recept), e = Erbij.stel(d, r, erbijGezien(d, r, m.erbij)); if (!e) return toast('Er blijft niets over om voor te stellen. Kijk bij Instellingen wat jullie nooit willen.');
  doe(`${hoofdletter(dagNaam(d))} met ${Erbij.vul(r, e).erbij.met}`, () => Store.wijzig('menu', d, { erbij: e, vb: false }));
  if (el.closest('#dlg')) ACT.recept({ dataset: { id: r.id, d, p: S.receptP } });
};
ACT.erbijKies = el => {
  const d = el.dataset.id, m = Store.haal('menu', d), r = Store.haal('recept', m.recept), waar = Erbij.regels(r), p = Erbij.punten(d, r), nu = m.erbij || {}, soorten = ['g', 'b'].filter(k => waar[k]);
  const LABEL = { g: 'Groente', b: 'Aardappel, rijst of pasta' }, TIP = { g: 'Bijvoorbeeld 400 g witte kool', b: 'Bijvoorbeeld 400 g aardappelkroketten' };
  const kies = k => {
    const l = p.alle(k).filter(x => x.mag || x.o.id === nu[k]).sort((a, b) => b.p - a.p), merk = x => hoofdletter(x.o.naam) + (x.thuis ? ' (in huis)' : x.nu ? ' (nu het seizoen)' : ''), groep = (t, l) => l.length ? `<optgroup label="${t}">${opties(l.map(x => [x.o.id, merk(x)]), nu[k] || '')}</optgroup>` : '', zelf = nu[k]?.[0] === '=';
    const zelfNaam = waar[k].map(n => leesIng(r.ing[n]).naam.toLowerCase()).join(' en ');
    return `${veld(LABEL[k], `<select id="e-${k}" name="${k}" data-wijzig="erbijZelf" data-id="${k}">${Erbij.leeg(r, k, waar[k]) ? '' : opties([['', `Zoals in het recept: ${zelfNaam}`]], nu[k] || '')}${groep('Past nu goed', l.slice(0, 6))}${groep('Kan ook', l.slice(6))}${opties([['=', 'Zelf typen…']], zelf ? '=' : '')}</select>`)}
      <label class="v" id="e-${k}-z"${zelf ? '' : ' hidden'}>Zelf typen, voor 2 personen<input id="e-${k}-t" name="${k}t" maxlength="60" value="${zelf ? esc(nu[k].slice(1)) : ''}" placeholder="${TIP[k]}"></label>`;
  };
  dialoog('Wat eten jullie erbij?', `<p class="klein">Bij ${esc(r.naam)}, ${esc(dagNaam(d))}. De boodschappenlijst, bereiding, voedingswaarden en kosten passen zich aan.</p>
    ${soorten.map(kies).join('')}<div class="rij"><button type="button" class="knop" data-act="erbijAnders" data-id="${d}">${ic('wissel')}Stel iets anders voor</button><button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const e = { ...nu }; for (const k of soorten) { let v = fd.get(k); if (v === '=') { const t = fd.get(k + 't').replace(/\s+/g, ' ').trim(); if (!t) { $(`#e-${k}-t`).focus(); return false; } v = '=' + t; } if (v) e[k] = v; else delete e[k]; }
    doe(`${hoofdletter(dagNaam(d))} met ${Erbij.vul(r, e).erbij.met}`, () => Store.wijzig('menu', d, { erbij: Object.keys(e).length ? e : null, vb: false }));
  });
};
WIJZIG.erbijZelf = el => { const z = $(`#e-${el.dataset.id}-z`); z.hidden = el.value !== '='; if (!z.hidden) $('input', z).focus(); };
ACT.erbijAnders = el => {
  const d = el.dataset.id, r = Store.haal('recept', Store.haal('menu', d).recept), nu = {}; for (const k of ['g', 'b']) { const s = $('#e-' + k); if (s?.value && s.value !== '=') nu[k] = s.value; }
  const e = Erbij.stel(d, r, erbijGezien(d, r, nu)); if (!e) return toast('Er blijft niets over om voor te stellen.'); for (const k of Object.keys(e)) { const s = $('#e-' + k); if (s) { s.value = e[k]; WIJZIG.erbijZelf(s); } }
};
/* In het recept: staat de groente of het bijgerecht open? Vanzelf, tot je het zelf aantikt. */
TYP.erbijRecept = el => { if (el.type === 'checkbox') S.wissel[el.name === 'wg' ? 'g' : 'b'] = el.checked; erbijVinkjes(); };
function erbijVinkjes() { const f = $('#dlg form')?.elements; if (!f?.wg) return; const v = Erbij.vanzelf({ naam: f.naam.value, ing: opRegels(f.ing.value) }); f.wg.checked = S.wissel.g ?? v.g; f.wb.checked = S.wissel.b ?? v.b; }
