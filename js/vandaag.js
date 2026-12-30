'use strict';
/* Vandaag: dagplan, snel toevoegen, avondeten, training, taken, gewoontes, slaap en beweging. */

const cirkel = (pct, tekst, label) => `<div class="ring num" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 92 92"><circle class="spoor" cx="46" cy="46" r="41" fill="none" stroke-width="7"/><circle class="stand" cx="46" cy="46" r="41" fill="none" stroke-width="7" stroke-linecap="round" stroke-dasharray="257.6" stroke-dashoffset="${257.6 * (1 - Math.min(100, pct) / 100)}"${pct ? '' : ' opacity="0"'}/></svg><b>${tekst}</b></div>`;
const DAGDEEL = [['Ochtend', 0], ['Middag', 720], ['Avond', 1080]];

VIEWS.vandaag = {
  html: () => `
    <ul class="seintjes" id="v-sein"></ul>
    <div class="bento">
      <section class="held" id="v-held" style="grid-area:held" aria-label="Vandaag"></section>
      <section class="kaart snel" style="grid-area:snel" aria-labelledby="h-snel">
        <div class="kop"><h2 id="h-snel">${ic('ster')}Hoofd leegmaken</h2><span class="klein">alles door elkaar</span></div>
        <textarea id="snel" class="concept" aria-labelledby="h-snel" placeholder="tandarts di 16u, melk kopen, elke ma en wo 7u gym"></textarea>
        <div class="rij" id="v-snelknop"></div>
        <div class="kaartjes" id="v-herken"></div>
      </section>
      <section class="kaart g-plan" style="grid-area:plan"><div class="kop"><h2>${ic('klok')}Dagplan</h2><span class="klein" id="v-plann"></span><button class="ico" data-act="blokNieuw" aria-label="Iets inplannen">${ic('plus')}</button></div>
        <div id="v-plan"></div>
        <form class="toevoeg" data-form="plan"><input id="plannieuw" class="concept" aria-label="Toevoegen aan vandaag" placeholder="Vandaag erbij: lunch met Sam 13u" maxlength="140" autocomplete="off"></form></section>
      <section class="kaart" id="v-eten" style="grid-area:eten"></section>
      <section class="kaart" id="v-training" style="grid-area:tr"></section>
      <section class="kaart" id="v-gewoonte" style="grid-area:gew"></section>
      <section class="kaart" style="grid-area:taak"><div class="kop"><h2>${ic('lijst')}Taken</h2><span class="klein" id="v-taakn"></span></div>
        <form class="toevoeg" data-form="taak"><input id="taaknieuw" class="concept" aria-label="Nieuwe taak" placeholder="Taak zonder tijd" maxlength="140" autocomplete="off"><button class="knop" aria-label="Taak toevoegen">${ic('plus')}</button></form>
        <ul class="regels" id="v-taken"></ul></section>
      <section class="kaart" id="v-slaap" style="grid-area:slaap"></section>
      <section class="kaart" id="v-beweging" style="grid-area:bew"></section>
    </div>`,
  teken() {
    const v = vandaag(), items = dagItems(v), nu = nuMin(), i = inst(), ik = eigen(), naam = Store.mij?.naam;
    /* seintjes */
    const sein = [];
    if (i.seinVries) for (const o of ontdooien()) sein.push(`<li>${ic('vries')}<span>Haal ${esc(o.naam)} uit de vriezer voor ${o.wanneer}: ${esc(o.recept)}</span><button data-act="ontdooid" data-id="${esc(o.ids.join(','))}">Gedaan</button></li>`);
    const laat = Store.lijst('taak').filter(t => !t.gedaan && t.datum && t.datum < v);
    if (ik.seinTaak && laat.length) sein.push(`<li>${ic('lijst')}<span>${laat.length === 1 ? `Nog open van eerder: ${esc(laat[0].titel)}` : `${laat.length} taken van eerder staan nog open`}</span><button data-act="taakVandaag">Naar vandaag</button></li>`);
    const gew = Store.lijst('gewoonte').sort((a, b) => a.op - b.op), log = Store.haal('glog', v)?.klaar || [], open = gew.filter(g => !log.includes(g.id));
    if (ik.seinGewoonte && nu >= 20 * 60 && open.length) sein.push(`<li>${ic('herhaal')}<span>Vandaag nog open: ${esc(open.map(g => g.naam.toLowerCase()).join(', '))}</span></li>`);
    if (ik.seinSpul) sein.push(Spullen.sein());
    verf('v-sein', sein.join(''));

    /* kop met voortgang */
    const tv = Store.lijst('taak').filter(t => t.datum && (t.datum === v || (t.datum < v && !t.gedaan)));
    const af = items.filter(x => !vastItem(x)), totaal = af.length + tv.length + gew.length, klaar = af.filter(x => x.gedaan).length + tv.filter(t => t.gedaan).length + gew.length - open.length;
    const pct = totaal ? Math.round(klaar / totaal * 100) : 0, d = dat(v), uur = Math.floor(nu / 60), straks = items.find(x => x.tijd && naarMin(x.tijd) > nu && !x.gedaan);
    const lang = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), rest = lang - d.getDate(), mnd = MAANDEN[d.getMonth()];
    verf('v-held', `<div><p class="mono dagl">${DAGEN[d.getDay()]}</p><h1>${d.getDate()} <span>${MNDK[d.getMonth()]}</span></h1></div>
      ${cirkel(pct, `<span class="num" style="font-size:inherit;opacity:1">${pct}<span>%</span></span><small>vandaag</small>`, `${klaar} van ${totaal} gedaan vandaag`)}
      <p class="groet"><b>${uur < 6 ? 'Goedenacht' : uur < 12 ? 'Goedemorgen' : uur < 18 ? 'Goedemiddag' : 'Goedenavond'}${naam ? ', ' + esc(naam) : ''}.</b><span>${straks ? `Straks om ${straks.tijd}: ${esc(straks.titel)}` : 'Er staat verder niets met een tijd gepland.'}</span></p>
      <div class="maand"><div><span class="mono">${rest ? `Nog ${rest} ${rest === 1 ? 'dag' : 'dagen'} in ${mnd}` : `Laatste dag van ${mnd}`}</span><span class="mono">Week ${weekNr(v)}, ${d.getFullYear()}</span></div><div class="balk"><i style="width:${d.getDate() / lang * 100}%"></i></div></div>`);

    /* hoofd leegmaken */
    verf('v-snelknop', S.herkend ? '' : `<button class="vb" data-act="snelVb">bel mam za 10u</button><button class="vb" data-act="snelVb">elke dag 18u wandelen</button><span class="duw"></span><button class="knop vol" data-act="snelSorteer">Sorteren</button>`);
    verf('v-herken', S.herkend ? `<p class="klein">Zo heb ik het gelezen. Klopt een soort niet, pas hem dan aan.</p>${S.herkend.map((h, n) => `<div class="herken"><select aria-label="Soort" data-wijzig="herkenSoort" data-id="${n}" id="hs${n}">${opties(HSOORT.filter(x => x[0] !== 'samen' || Store.leden.length > 1), h.soort)}</select><div><b>${esc(h.titel)}</b><div class="klein">${esc(herkenTekst(h))}</div></div><button class="ico" data-act="herkenWeg" data-id="${n}" aria-label="Weglaten">${ic('kruis')}</button></div>`).join('')}<div class="rij"><button class="knop vol" data-act="herkenOk">${S.herkend.length === 1 ? 'Toevoegen' : `Alle ${S.herkend.length} toevoegen`}</button><button class="knop" data-act="herkenStop">Terug</button></div>` : '');

    /* dagplan, per dagdeel */
    const los = tv.filter(t => !t.gedaan), zonder = items.filter(x => !x.tijd && !x.kijk), heel = items.filter(x => x.soort === 'agenda' && !x.tijd), regel = x => {
      const b = x.tijd ? naarMin(x.tijd) : null, bezig = b !== null && b <= nu && nu < b + x.duur && !x.gedaan, voorbij = b !== null && b + x.duur <= nu && vastItem(x);
      return `<li class="${bezig ? 'nu' : ''} ${x.gedaan || voorbij ? 'klaar' : ''}"><span class="t">${x.tijd || 'kies'}</span><i class="stip"></i><div><button class="titel ${x.gedaan || voorbij ? 'af' : ''}" data-act="blokOpen" data-id="${x.id}" data-d="${v}" data-s="${x.soort}">${esc(x.titel)}</button><div class="meta">${x.duur ? `<span>${duurTekst(x.duur)}</span>` : ''}${bezig ? '<span>nu bezig</span>' : ''}${x.soort === 'training' ? `<span>${ic('halter')}Gymbie</span>` : ''}${x.bron === 'apple' ? `<span>${ic('slot')}Apple Agenda</span>` : ''}${x.bron === 'agenda' ? `<span>${ic('week')}${esc(x.agenda)}</span>` : ''}${x.herhaal?.length ? `<span>${ic('herhaal')}wekelijks</span>` : ''}${x.samen ? `<span>${ic('samen')}samen</span>` : ''}${x.tijd && !x.gedaan && !voorbij && Number.isFinite(Melding.keus(x)) ? `<span>${ic('bel')}${meldTekst(Melding.keus(x))}</span>` : ''}</div></div>${vastItem(x) ? '<span></span>' : vinkje('blokVink', x.gedaan, x.titel, `data-id="${x.id}" data-d="${v}" data-s="${x.soort}"`)}</li>`;
    };
    verf('v-plann', af.length ? `${af.filter(x => x.gedaan).length} van ${af.length}` : '');
    verf('v-plan', (heel.length ? `<h3>Hele dag</h3><ul class="regels">${heel.map(x => `<li><div><button class="titel" data-act="blokOpen" data-id="${x.id}" data-d="${v}" data-s="agenda">${esc(x.titel)}</button><div class="meta"><span>${ic('week')}${esc(x.agenda)}</span></div></div></li>`).join('')}</ul>` : '') + ((items.some(x => x.tijd) || zonder.length) ? DAGDEEL.map(([naam, van], n) => { const l = items.filter(x => x.tijd && naarMin(x.tijd) >= van && naarMin(x.tijd) < (DAGDEEL[n + 1]?.[1] ?? 1440)); return l.length ? `<h3>${naam}</h3><ul class="tijdlijn">${l.map(regel).join('')}</ul>` : ''; }).join('') + (zonder.length ? `<h3>Kies nog een tijd</h3><ul class="tijdlijn">${zonder.map(regel).join('')}</ul>` : '') : '<p class="leeg">Nog niets gepland. Typ hieronder wat je vandaag gaat doen.</p>')
      + (los.length ? `<h3>Ook vandaag</h3><ul class="regels">${los.map(taakRegel).join('')}</ul>` : ''));

    /* avondeten */
    const m = Store.haal('menu', v), r = gerecht(v);
    verf('v-eten', `<div class="kop"><h2>${ic('pan')}Avondeten</h2>${r && !m.uit ? `<span class="klein">${m.personen || 2} personen</span>` : ''}</div>` + (m?.uit ? `<p class="gerecht num">Niet thuis</p><p class="klein">${esc(m.uit === true ? 'Vandaag wordt er niet gekookt.' : m.uit)}</p><div class="rij" style="margin-top:auto"><button class="knop" data-act="menuKies" data-id="${v}">${ic('pen')}Aanpassen</button></div>` : r ? `
      <button class="gerecht num" data-act="recept" data-id="${r.id}" data-d="${v}" data-p="${m.personen || 2}">${esc(r.naam)}</button>${erbijRegel(v, r, m)}${feiten(r, m.personen)}${kokKeus('v', v, m)}${apartRegel(r)}${nogHalen(v)}
      <div class="rij" style="margin-top:auto"><button class="knop ${m.gekookt ? '' : 'vol'}" data-act="gekookt" data-id="${v}">${ic('vink')}${m.gekookt ? 'Gekookt' : 'Is gekookt'}</button>${m.gekookt ? '' : `<button class="knop" data-act="menuWissel" data-id="${v}">${ic('wissel')}Iets anders</button><button class="knop" data-act="menuKies" data-id="${v}">${ic('zoek')}Zelf kiezen</button><button class="knop" data-act="menuLeeg" data-id="${v}">${ic('weg')}Weghalen</button>`}</div>`
      : `<p class="leeg">Nog geen gerecht voor vandaag.</p>${kokKeus('v', v, m)}<div class="rij" style="margin-top:auto"><button class="knop vol" data-act="menuWissel" data-id="${v}">Stel iets voor</button><button class="knop" data-act="menuKies" data-id="${v}">Zelf kiezen</button></div>`));

    /* taken */
    const taken = Store.lijst('taak').filter(t => !(t.datum && t.datum <= v && !t.gedaan)).sort((a, b) => (a.gedaan - b.gedaan) || (a.datum || '9').localeCompare(b.datum || '9') || (a.op || 0) - (b.op || 0));
    verf('v-taakn', `${taken.filter(t => !t.gedaan).length} open${taken.some(t => t.gedaan) ? ` <button data-act="takenOpruim" style="text-decoration:underline;min-height:32px">gedane wissen</button>` : ''}`);
    verf('v-taken', taken.map(taakRegel).join('') || '<li class="leeg">Alles is gedaan.</li>');

    /* training */
    const tr = items.filter(x => x.soort === 'training'), mijn = Store.lijst('training'), volgende = mijn.filter(t => t.datum > v && !t.gedaan).sort((a, b) => a.datum.localeCompare(b.datum))[0];
    verf('v-training', `<div class="kop"><h2>${ic('halter')}Training</h2><span class="klein">Gymbie</span></div>` + (tr.length ? tr.map(t => `<div class="regel" style="border:0;padding:0"><button class="gerecht num" style="flex:1" data-act="blokOpen" data-id="${t.id}" data-d="${v}" data-s="training">${esc(t.naam)}</button>${vinkje('blokVink', t.gedaan, t.naam, `data-id="${t.id}" data-d="${v}" data-s="training"`)}</div><p class="feiten">${t.tijd ? `<span><b>${t.tijd}</b></span>` : ''}<span>${duurTekst(t.duur || 70)}</span></p><p class="klein">${esc((t.oefeningen || []).join(', '))}</p>`).join('') : mijn.length ? '<p class="gerecht num">Rustdag</p>' : `<p class="leeg">${!ik.gymbie ? 'Trainingen uit Gymbie staan uit. Zet ze aan bij Instellingen.' : Gymbie.stand === 'leeg' ? 'Nog geen weekschema in Gymbie. Maak daar een schema, dan staan je trainingen hier vanzelf.' : Gymbie.stand === 'fout' ? 'Gymbie lezen lukt nu niet. Het wordt vanzelf opnieuw geprobeerd.' : 'Je trainingen worden opgehaald.'}</p>`)
      + (volgende ? `<p class="klein" style="margin-top:auto">Daarna: ${esc(volgende.naam)}, ${dagNaam(volgende.datum)}</p>` : ''));

    /* gewoontes */
    const week = [6, 5, 4, 3, 2, 1, 0].map(n => plus(v, -n)), logs = week.map(x => Store.haal('glog', x)?.klaar || []);
    verf('v-gewoonte', `<div class="kop"><h2>${ic('herhaal')}Gewoontes</h2>${gew.length ? `<span class="klein">${gew.length - open.length}/${gew.length} vandaag</span>` : ''}<button class="ico" data-act="gewBeheer" aria-label="Gewoontes aanpassen">${ic('pen')}</button></div>
      ${gew.length ? `<ul class="regels">${gew.map(g => { const n = logs.filter(l => l.includes(g.id)).length; return `<li>${vinkje('gewVink', log.includes(g.id), g.naam, `data-id="${g.id}"`)}<div>${esc(g.naam)}</div><span class="bol" role="img" aria-label="${n} van de laatste 7 dagen">${logs.map(l => `<i class="${l.includes(g.id) ? 'v' : ''}"></i>`).join('')}</span><span class="mono" aria-hidden="true">${n}/7</span></li>`; }).join('')}</ul>` : '<p class="leeg">Nog geen gewoontes. Tik op het potlood om er een toe te voegen.</p>'}`);

    /* slaap en beweging */
    const dg = week.map(x => ({ d: x, ...(Store.haal('dag', x) || {}) })), staaf = (veldn, max, tip, doel) => `<div class="staven"><span class="doel" style="bottom:calc(23px + (100% - 23px) * ${doel / max})"></span>${dg.map(x => `<div tabindex="0" data-tip="${esc(x[veldn] != null ? tip(x[veldn]) : 'geen meting')}"><i style="height:calc((100% - 23px) * ${Math.min(1, (x[veldn] || 0) / max)})"></i>${DAGK[dow(x.d)]}</div>`).join('')}</div>`;
    const sl = dg.map(x => x.slaap).filter(x => x != null), bw = dg.map(x => x.stappen).filter(x => x != null), van = dg[6], stapdoel = van.doel || [...dg].reverse().find(x => x.doel)?.doel || 10000;
    verf('v-slaap', `<div class="kop"><h2>${ic('maan')}Slaap</h2><span class="klein">${sl.length ? `7 nachten gem. ${nl(sl.reduce((a, b) => a + b) / sl.length, 1)}` : 'Garmin'}</span></div>` + (sl.length ? `<div class="naast"><p class="groot num">${van.slaap != null ? nl(van.slaap, 1) : '–'}<small> uur</small></p><p class="klein">doel ${nl(ik.slaapdoel, 1)} uur</p></div>${staaf('slaap', 10, x => nl(x, 1) + ' uur', ik.slaapdoel)}` : '<p class="leeg">Koppel Garmin in Gymbie. Daarna komt je slaap hier vanzelf.</p>'));
    verf('v-beweging', `<div class="kop"><h2>${ic('stap')}Beweging</h2><span class="klein">${van.om ? `stand van ${van.om}` : bw.length ? '' : 'Garmin'}</span></div>` + (bw.length ? `<div class="naast">${cirkel((van.stappen || 0) / stapdoel * 100, `${nl(Math.min(999, (van.stappen || 0) / stapdoel * 100), 0)}<small>%</small>`, `${van.stappen ?? 0} van ${stapdoel} stappen`)}<p class="klein"><b class="num" style="display:block;font-size:30px;color:var(--ink)">${van.stappen != null ? nl(van.stappen, 0) : '–'}</b>van ${nl(stapdoel, 0)} stappen${van.minuten != null ? `<br>${van.minuten} actieve ${van.minuten === 1 ? 'minuut' : 'minuten'}` : ''}</p></div>${staaf('stappen', Math.max(stapdoel, ...bw), x => nl(x, 0) + ' stappen', stapdoel)}` : '<p class="leeg">Koppel Garmin in Gymbie. Daarna komen je stappen hier vanzelf.</p>'));
  },
};
ACT.snelVb = el => { const e = $('#snel'); e.value = (e.value.trim() ? e.value.trim() + '\n' : '') + el.textContent; e.focus(); };

const taakRegel = t => `<li>${vinkje('taakVink', t.gedaan, t.titel, `data-id="${t.id}"`)}<div><button class="titel ${t.gedaan ? 'af' : ''}" data-act="taakOpen" data-id="${t.id}">${esc(t.titel)}</button>${t.datum && !t.gedaan ? `<div class="meta">${t.datum < vandaag() ? 'was voor ' : ''}${dagNaam(t.datum)}</div>` : ''}</div>${t.gedaan ? '' : `<button class="ico" data-act="taakPlan" data-id="${t.id}" aria-label="${esc(t.titel)} inplannen">${ic('klok')}</button>`}</li>`;
ACT.taakVink = el => { const t = Store.haal('taak', el.dataset.id); Store.wijzig('taak', t.id, { gedaan: !t.gedaan }); };
ACT.taakPlan = el => { const t = Store.haal('taak', el.dataset.id); blokDialoog({ titel: t.titel, datum: t.datum && t.datum >= vandaag() ? t.datum : vandaag(), tijd: naarTijd(Math.min(22 * 60, Math.ceil((nuMin() + 1) / 30) * 30)), duur: 30 }, t.id); };
ACT.takenOpruim = () => doe('Gedane taken gewist', () => Store.lijst('taak').filter(t => t.gedaan).forEach(t => Store.weg('taak', t.id)));
ACT.taakVandaag = () => doe('Verplaatst naar vandaag', () => Store.lijst('taak').filter(t => !t.gedaan && t.datum && t.datum < vandaag()).forEach(t => Store.wijzig('taak', t.id, { datum: vandaag() })));
ACT.taakOpen = el => {
  const t = Store.haal('taak', el.dataset.id);
  dialoog('Taak', `${veld('Wat', `<input name="titel" id="f-titel" value="${esc(t.titel)}" maxlength="140">`)}${veld('Op of voor (mag leeg blijven)', `<input type="date" name="datum" id="f-datum" value="${t.datum || ''}">`)}
    <div class="rij"><button type="button" class="knop gevaar" data-act="taakWeg" data-id="${t.id}">${ic('weg')}Verwijderen</button><button class="knop vol duw">Opslaan</button></div>`,
  fd => { const titel = fd.get('titel').trim(); if (!titel) return false; doe('Opgeslagen', () => Store.wijzig('taak', t.id, { titel, datum: fd.get('datum') || null, vb: false })); });
};
ACT.taakWeg = el => { const t = Store.haal('taak', el.dataset.id); sluit(); doe(`${t.titel} verwijderd`, () => Store.weg('taak', t.id)); };
const FORM = { taak(f) { const e = $('input', f), titel = e.value.trim(); if (!titel) return; Store.zet('taak', nieuwId(), { titel: hoofdletter(titel), datum: null, gedaan: false, op: Date.now() }); e.value = ''; } };

FORM.plan = f => {
  const e = $('input', f); if (!e.value.trim()) return; const h = leesInvoer(e.value); if (h.soort === 'taak' && !h.datum) h.datum = vandaag();
  e.value = ''; doe(`${HSOORT.find(x => x[0] === h.soort)[1]}: ${h.titel}, ${herkenTekst(h)}`, () => voegToe(h));
};

/* ---------- gewoontes ---------- */
ACT.gewVink = el => { const v = vandaag(), k = Store.haal('glog', v)?.klaar || [], id = el.dataset.id; Store.zet('glog', v, { klaar: k.includes(id) ? k.filter(x => x !== id) : [...k, id] }); };
ACT.gewBeheer = () => {
  const g = Store.lijst('gewoonte').sort((a, b) => a.op - b.op);
  dialoog('Gewoontes', `<p class="klein">Eén gewoonte per regel. Hernoem je er een op dezelfde regel, dan blijft de geschiedenis staan.</p><textarea name="g" id="f-gew" rows="8" aria-label="Gewoontes">${esc(g.map(x => x.naam).join('\n'))}</textarea><div class="rij"><button class="knop vol duw">Opslaan</button></div>`,
    fd => {
      const nieuw = fd.get('g').split('\n').map(x => x.trim()).filter(Boolean), over = [...g];
      const plan = nieuw.map(n => { const i = over.findIndex(x => x.naam === n); return { naam: n, id: i >= 0 ? over.splice(i, 1)[0].id : null }; });
      plan.forEach((p, i) => { if (!p.id && g[i] && over.includes(g[i])) { p.id = g[i].id; over.splice(over.indexOf(g[i]), 1); } });
      doe('Gewoontes opgeslagen', () => { plan.forEach((p, i) => Store.zet('gewoonte', p.id || nieuwId(), { naam: p.naam, op: i })); over.forEach(x => Store.weg('gewoonte', x.id)); });
    });
};

/* ---------- snel toevoegen ---------- */
const HSOORT = [['blok', 'Afspraak'], ['samen', 'Afspraak samen'], ['taak', 'Taak'], ['boodschap', 'Boodschap'], ['gewoonte', 'Gewoonte'], ['notitie', 'Notitie']];
const herkenTekst = h => ['blok', 'samen'].includes(h.soort) ? (h.herhaal?.length ? `elke ${h.herhaal.length === 7 ? 'dag' : h.herhaal.map(i => DAGK[i]).join(', ')}` : dagNaam(h.datum || vandaag())) + ` om ${h.tijd || '09:00'}, ${duurTekst(h.duur || 60)}` : h.soort === 'taak' ? (h.datum ? dagNaam(h.datum) : 'zonder datum') : { boodschap: 'op de boodschappenlijst', gewoonte: 'elke dag af te vinken', notitie: 'bij je notities' }[h.soort];
function voegToe(h) {
  if (h.soort === 'blok' || h.soort === 'samen') Store.zet('blok', nieuwId(), { samen: h.soort === 'samen', titel: h.titel, datum: h.datum || vandaag(), tijd: h.tijd || '09:00', duur: h.duur || 60, herhaal: h.herhaal || [], door: Store.ik });
  if (h.soort === 'taak') Store.zet('taak', nieuwId(), { titel: h.titel, datum: h.datum || null, gedaan: false, op: Date.now() });
  if (h.soort === 'boodschap') { const g = leesIng(h.titel); Store.zet('extra', nieuwId(), { ...g, naam: g.naam.toLowerCase(), afd: afdVan(g.naam), klaar: false }); }
  if (h.soort === 'gewoonte') Store.zet('gewoonte', nieuwId(), { naam: h.titel, op: 99 });
  if (h.soort === 'notitie') Store.zet('notitie', nieuwId(), { titel: h.titel.slice(0, 60), tekst: h.titel.length > 60 ? h.titel : '', tijd: Date.now() });
}
ACT.snelSorteer = () => {
  const e = $('#snel'), regels = splitsInvoer(e.value); if (!regels.length) return e.focus();
  const items = regels.map(r => leesInvoer(r));
  if (items.length > 1) { S.herkend = items; return teken(); }
  e.value = ''; const h = items[0]; doe(`${HSOORT.find(x => x[0] === h.soort)[1]}: ${h.titel}, ${herkenTekst(h)}`, () => voegToe(h));
};
WIJZIG.herkenSoort = el => { S.herkend[+el.dataset.id].soort = el.value; teken(); };
ACT.herkenWeg = el => { S.herkend.splice(+el.dataset.id, 1); if (!S.herkend.length) S.herkend = null; teken(); };
ACT.herkenStop = () => { S.herkend = null; teken(); $('#snel').focus(); };
ACT.herkenOk = () => { const l = S.herkend; S.herkend = null; $('#snel').value = ''; doe(`${l.length} ${l.length === 1 ? 'item' : 'items'} toegevoegd`, () => l.forEach(voegToe)); teken(); };
