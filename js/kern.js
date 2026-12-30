'use strict';
/* Gedeelde bouwstenen: iconen, tekenen, dialogen, meldingen en items per dag. */

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const IC = {
  zon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  week: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 10v11M15 10v11"/>',
  pan: '<path d="M4 10h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 12h5M8 3c-1 1.5 1 2.500 0 4M12 3c-1 1.500 1 2.500 0 4"/>',
  kar: '<path d="M3 4h2.500l2.200 11h10L20 7H6.300"/><circle cx="9" cy="19.500" r="1.400"/><circle cx="16.500" cy="19.500" r="1.400"/>',
  ik: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.500 4-6.500 8-6.500s7 2 8 6.500"/>',
  tand: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.300"/><circle cx="8" cy="17" r="2.300"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', min: '<path d="M5 12h14"/>', vink: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', kruis: '<path d="M6 6l12 12M18 6L6 18"/>',
  li: '<path d="M15 5l-7 7 7 7"/>', re: '<path d="M9 5l7 7-7 7"/>', op: '<path d="M6 15l6-6 6 6"/>', neer: '<path d="M6 9l6 6 6-6"/>',
  wissel: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', vries: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>',
  halter: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', maan: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>', stap: '<path d="M3 17l5-6 4 4 8-9M15 6h5v5"/>',
  samen: '<circle cx="8.500" cy="9" r="3.200"/><circle cx="16.500" cy="10" r="2.600"/><path d="M2.500 19c.6-3.500 3-5 6-5s5.400 1.500 6 5M16 15c2.800 0 4.800 1.200 5.400 4"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M13.500 9v6M16 9v6"/>', camera: '<path d="M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>',
  link: '<path d="M13 5h6v6M19 5l-9 9M17 14v5H5V7h5"/>', weg: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', zoek: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  lijst: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', herhaal: '<path d="M4 12a7 7 0 0 1 12-5l3 3M20 12a7 7 0 0 1-12 5l-3-3M19 5v5h-5M5 19v-5h5"/>',
  ster: '<path d="M12 3.500l2.200 6.300 6.300 2.200-6.300 2.200L12 20.500l-2.200-6.300L3.500 12l6.300-2.200z"/>', slot: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  wiel: '<path d="M12 3l8 5.500-3 9.500H7L4 8.500z"/><path d="M12 8l3.500 2.500-1.300 4.500H9.800l-1.300-4.500z"/>', noot: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h5"/>', speld: '<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7"/>', klok: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', bel: '<path d="M6.500 17v-6a5.500 5.500 0 0 1 11 0v6l1.500 1.500H5zM10.500 21.500h3"/>', thuis: '<path d="M4 11l8-7 8 7v9H4z"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

const ACT = {}, WIJZIG = {}, TYP = {}, VIEWS = {};
const S = {
  view: 'vandaag', week: maandagVan(vandaag()), weekDeel: 'alles', herkend: null,
  eten: { tab: 'menu', week: maandagVan(vandaag()), zoek: '', soort: '', idee: null, wens: '' },
  bood: { tab: 'lijst', bereik: 'week' }, ik: { tab: 'wiel', not: null },
};
const NAV = [['vandaag', 'Vandaag', 'zon'], ['week', 'Week', 'week'], ['eten', 'Eten', 'pan'], ['boodschappen', 'Lijst', 'kar'], ['ik', 'Ik', 'ik']];
const inst = () => ({ naam: 'Thuisbasis', nooit: 'garnalen, kabeljauw, mosselen, inktvis, haring, makreel', apart: 'champignons', seinVries: true, winkel: 'ah', ...Store.haal('inst', 'algemeen') });
/* Instellingen van één persoon. Slaapdoel en dergelijke stonden vroeger bij de gedeelde instellingen. */
const eigen = () => { const i = Store.haal('inst', 'algemeen') || {}; return { slaapdoel: i.slaapdoel || 8, beweegdoel: i.beweegdoel || 30, seinGewoonte: i.seinGewoonte ?? true, seinTaak: i.seinTaak ?? true, seinSpul: true, gymbie: true, ...Store.haal('eigen', 'algemeen') }; };
const anderNaam = () => Store.leden.find(l => l.id !== Store.ik)?.naam || '';
const metAnder = () => Store.leden.length > 2 ? 'iedereen in huis' : anderNaam() || 'de ander';

/* ---------- tekenen: alleen vervangen wat echt veranderd is, met behoud van focus ---------- */
function verf(id, html) {
  const el = document.getElementById(id); if (!el || el._h === html) return;
  const a = document.activeElement, binnen = a && a !== el && el.contains(a);
  const terug = binnen ? (a.id ? '#' + CSS.escape(a.id) : a.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : ''}` : null) : null;
  el.innerHTML = html; el._h = html;
  if (terug) $(terug, el)?.focus({ preventScroll: true });
}
let getekend = null;
const heeftVb = () => inst().voorbeeld || Store.PRIVE.some(k => Store.lijst(k).some(x => x.vb));
function teken() {
  const m = $('#main'), stand = deurStand(), i = inst(); document.body.dataset.stand = stand || 'app';
  if ($('#merk').textContent !== i.naam) { $('#merk').textContent = i.naam; }
  { const n = new Date(); verf('klok', `<b>${naarTijd(nuMin())}</b>${DAGK[n.getDay()]} ${n.getDate()} ${MNDK[n.getMonth()]}`); }
  if (stand) { if (getekend !== 'deur ' + stand) { m.innerHTML = DEUR[stand](); getekend = 'deur ' + stand; if (stand === 'uit') sluit(); } return; }
  verf('nav', NAV.map(([id, t, icoon]) => `<a href="#${id}"${S.view === id ? ' aria-current="page"' : ''}>${ic(icoon)}${t}</a>`).join(''));
  if (getekend !== S.view) { m.innerHTML = `<div id="vb-balk"></div>` + VIEWS[S.view].html(); getekend = S.view; VIEWS[S.view].na?.(); }
  const vb = heeftVb(); verf('vb-balk', (vb ? `<p class="voorbeeld">Afspraken, slaap en voorraad zijn voorbeelden. <button data-act="voorbeeldenWeg">Voorbeelden wissen</button></p>` : '')
    + (Store.traag ? '<p class="voorbeeld">Geen verbinding. Wijzigingen worden bewaard en later verstuurd.</p>' : '') + Installeer.balk(vb));
  VIEWS[S.view].teken();
}

/* ---------- dialoog en melding ---------- */
let opslaan = null;
function dialoog(titel, inhoud, bijOpslaan) {
  const d = $('#dlg'); opslaan = bijOpslaan || null; const tag = bijOpslaan ? 'form' : 'div';
  d.innerHTML = `<${tag} class="dl" novalidate><div class="dkop"><h2 id="dlg-t" tabindex="-1" autofocus>${esc(titel)}</h2><button type="button" class="ico" data-act="sluit" aria-label="Sluiten">${ic('kruis')}</button></div>${inhoud}</${tag}>`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
const sluit = () => { const d = $('#dlg'); if (d.open) d.close(); d.innerHTML = ''; opslaan = null; };
ACT.sluit = sluit;
let toastTimer = null, toastFn = null;
function toast(tekst, terug, knop = 'Ongedaan maken') {
  const t = $('#toast'); clearTimeout(toastTimer); toastFn = terug || null;
  t.textContent = tekst; if (terug) { const b = document.createElement('button'); b.textContent = knop; b.dataset.act = 'toastKnop'; t.append(b); }
  /* Staat er een venster open, dan ligt dat boven de melding: laat hem daar ook zien. */
  const d = $('#dlg'); let k = $('#dlg-toast'); if (d.open) { if (!k) { k = document.createElement('p'); k.id = 'dlg-toast'; k.setAttribute('role', 'status'); d.append(k); } k.textContent = tekst; }
  toastTimer = setTimeout(() => { t.textContent = ''; $('#dlg-toast')?.remove(); }, terug ? 7000 : 3500);
}
ACT.toastKnop = () => { const f = toastFn; $('#toast').textContent = ''; toastFn = null; f?.(); };
const doe = (tekst, f) => { const terug = Store.actie(f); if (tekst) toast(tekst, terug); return terug; };

const vinkje = (act, aan, label, extra = '') => `<button class="vinkje" role="checkbox" aria-checked="${!!aan}" aria-label="${esc(label)}" data-act="${act}" ${extra}><i>${ic('vink')}</i></button>`;
const veld = (label, html) => `<label class="v">${label}${html}</label>`;
const opties = (lijst, nu) => lijst.map(([w, t]) => `<option value="${esc(w)}"${String(w) === String(nu) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const segment = (act, lijst, nu, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${lijst.map(([w, t]) => `<button data-act="${act}" data-id="${w}" aria-pressed="${w === nu}">${t}</button>`).join('')}</div>`;

/* ---------- items op een dag ---------- */
function dagItems(d) {
  const uit = [], w = dow(d);
  for (const b of Store.lijst('blok')) {
    if (b.herhaal?.length) { if (d >= b.datum && b.herhaal.includes(w) && !(b.uitz || []).includes(d)) uit.push({ ...b, soort: 'blok', datum: d, basis: b.datum, gedaan: (b.klaar || []).includes(d) }); }
    else if (b.datum === d) uit.push({ ...b, soort: 'blok' });
  }
  for (const t of Store.lijst('training')) if (t.datum === d) uit.push(trainingItem(t));
  uit.push(...Agenda.op(d));
  return uit.sort((a, b) => (a.tijd || '99').localeCompare(b.tijd || '99'));
}
/* Een training uit Gymbie. Is hij gedaan, dan tellen de echte begintijd en duur. */
const trainingItem = t => { const echt = t.gedaan && t.echt; return { ...t, soort: 'training', titel: t.naam, tijd: echt ? t.echt : t.tijd, duur: (echt && t.echtDuur) || t.duur || 70 }; };
const vastItem = i => i.bron === 'apple' || !!i.kijk;
const takenOp = d => Store.lijst('taak').filter(t => t.datum === d);
const klusjes = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

ACT.blokVink = el => {
  const { id, d, s } = el.dataset;
  if (s === 'training') { const t = Store.haal('training', id); return t.van ? toast('Dit vinkt vanzelf af zodra je de training in Gymbie hebt gedaan.') : Store.wijzig('training', id, { gedaan: !t.gedaan }); }
  const b = Store.haal('blok', id);
  if (b.herhaal?.length) { const k = b.klaar || []; Store.wijzig('blok', id, { klaar: k.includes(d) ? k.filter(x => x !== d) : [...k, d].slice(-60) }); }
  else Store.wijzig('blok', id, { gedaan: !b.gedaan });
};

/* ---------- blok maken en wijzigen ---------- */
const DUREN = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
function blokDialoog(b, taakId) {
  const nieuw = !b.id, her = b.herhaal || [], mijn = !b.samen || !b.door || b.door === Store.ik, duren = DUREN.includes(b.duur || 60) ? DUREN : [...DUREN, b.duur].sort((x, y) => x - y);
  if (vastItem(b)) return dialoog(b.titel, `<p>${esc(hoofdletter(kort(b.datum)))}, ${b.tijd} tot ${naarTijd(Math.min(1439, naarMin(b.tijd) + b.duur))}</p><p class="let">${ic('slot')}Deze afspraak komt straks uit Apple Agenda. Wijzigen doe je daar.</p>`);
  dialoog(nieuw ? 'Inplannen' : 'Blok wijzigen', `
    ${veld('Wat', `<input name="titel" id="f-titel" value="${esc(b.titel || '')}" required maxlength="120" data-typ="meldBlok">`)}
    ${!mijn ? `<input type="hidden" name="samen" value="1"><p class="let">${ic('samen')}<span>${esc(Store.lid(b.door)?.naam || 'Een huisgenoot')} heeft dit in jullie gezamenlijke agenda gezet.</span></p>` : Store.leden.length > 1 || b.samen ? veld('Wie ziet dit?', `<select name="samen" id="f-samen">${opties([['', 'Alleen ik'], ['1', `Samen met ${metAnder()}`]], b.samen ? '1' : '')}</select>`) : ''}
    <div class="g3">${veld('Dag', `<input type="date" name="datum" id="f-datum" value="${b.datum}" required>`)}${veld('Begint om', `<input type="time" name="tijd" id="f-tijd" value="${b.tijd || '09:00'}" required>`)}${veld('Duurt', `<select name="duur" id="f-duur">${opties(duren.map(x => [x, duurTekst(x)]), b.duur || 60)}</select>`)}</div>
    <div><p class="klein" id="f-her">Elke week herhalen op</p><div class="dagkies" role="group" aria-labelledby="f-her">${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" name="her" value="${i}"${her.includes(i) ? ' checked' : ''} data-typ="meldBlok"><span>${DAGK[i]}</span></label>`).join('')}</div></div>
    ${her.length && !nieuw ? veld('Wijziging geldt voor', `<select name="geldt" id="f-geldt">${opties([['een', 'Alleen ' + dagNaam(b.datum)], ['alle', 'Elke keer']], 'een')}</select>`) : ''}
    ${meldVeld({ ...b, soort: 'blok' })}
    ${veld('Notitie', `<textarea name="tekst" id="f-tekst" rows="2">${esc(b.tekst || '')}</textarea>`)}
    <div class="rij">${nieuw ? '' : `<button type="button" class="knop gevaar" data-act="blokWeg" data-id="${b.id}" data-d="${b.datum}">${ic('weg')}Verwijderen</button>`}<button class="knop vol duw">Opslaan</button></div>`,
  (fd) => {
    const titel = fd.get('titel').trim(); if (!titel) { $('#f-titel').focus(); return false; }
    const v = { titel, datum: fd.get('datum') || b.datum, tijd: fd.get('tijd') || '09:00', duur: +fd.get('duur'), herhaal: fd.getAll('her').map(Number), samen: !!fd.get('samen'), tekst: fd.get('tekst').trim(), meld: meldBij(b, meldLees(fd)) };
    const ookBij = v.samen && Store.leden.length > 1 ? `, ook bij ${metAnder()}` : '';
    doe(nieuw ? `${titel} staat op ${dagNaam(v.datum)}${ookBij}` : `Opgeslagen${v.samen !== !!b.samen ? ookBij || '. Alleen jij ziet dit nu.' : ''}`, () => {
      if (taakId) Store.weg('taak', taakId);
      if (nieuw) return Store.zet('blok', nieuwId(), { ...v, door: Store.ik });
      const oud = Store.haal('blok', b.id);
      if (oud.herhaal?.length && fd.get('geldt') === 'een') { Store.wijzig('blok', b.id, { uitz: [...(oud.uitz || []), b.datum] }); Store.zet('blok', nieuwId(), { ...v, herhaal: [], door: oud.door }); }
      else Store.zet('blok', b.id, { ...oud, ...v, datum: oud.herhaal?.length && v.herhaal.length ? (v.datum !== b.datum ? v.datum : oud.datum) : v.datum, vb: false });
    });
  });
}
ACT.blokWeg = el => {
  const { id, d } = el.dataset, b = Store.haal('blok', id), een = b.herhaal?.length && $('#f-geldt')?.value !== 'alle'; sluit();
  doe(een ? `${b.titel} vervalt ${dagNaam(d)}` : `${b.titel} verwijderd`, () => een ? Store.wijzig('blok', id, { uitz: [...(b.uitz || []), d] }) : Store.weg('blok', id));
};
ACT.blokOpen = el => { const { id, d, s } = el.dataset; if (s === 'training') return trainingDialoog(id); const b = dagItems(d).find(x => x.id === id && x.soort === s); if (b) s === 'agenda' ? agendaDialoog(b) : blokDialoog(b); };
ACT.blokNieuw = el => blokDialoog({ samen: S.view === 'week' && S.weekDeel === 'samen', datum: el.dataset.d || vandaag(), tijd: el.dataset.t || naarTijd(Math.min(22 * 60, Math.ceil((nuMin() + 1) / 30) * 30)), duur: 60 });
function trainingDialoog(id) {
  const t = Store.haal('training', id), x = trainingItem(t), oef = (t.oefeningen || []).length ? `<ul class="regels">${t.oefeningen.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : '', dag = esc(hoofdletter(dagNaam(t.datum)));
  const naarGymbie = `<a class="knop" href="${GYMBIE}" target="_blank" rel="noopener">${ic('halter')}Open Gymbie</a>`;
  if (t.van && t.gedaan) return dialoog(x.titel, `<p>${dag}${x.tijd ? ' om ' + x.tijd : ''}, ${duurTekst(x.duur)}.${t.gedaan ? ' Gedaan.' : ''}</p>${oef}<div class="rij">${naarGymbie}</div>`);
  dialoog(t.naam, `<p>${dag}. De dag komt uit je weekschema in Gymbie, de tijd kies je hier. Volgende weken nemen die tijd en melding over.</p>${oef}
    <div class="g2">${veld('Begint om', `<input type="time" name="tijd" id="f-tijd" value="${t.tijd || ''}">`)}${veld('Duurt', `<select name="duur" id="f-duur">${opties(DUREN.concat(t.duur || 70).filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a - b).map(x => [x, duurTekst(x)]), t.duur || 70)}</select>`)}</div>
    ${meldVeld(x)}
    <p class="klein">Is de training gedaan in Gymbie, dan vinkt hij hier vanzelf af.</p>
    <div class="rij">${naarGymbie}<button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const duur = +fd.get('duur'), tijd = fd.get('tijd') || null, meld = meldBij(t, meldLees(fd)), was = [t.tijd || null, JSON.stringify(t.meld || null)];
    doe('Opgeslagen', () => {
      Store.wijzig('training', id, { tijd, meld, ...(duur !== (t.duur || 70) ? { duur, zelf: true } : { duur }) });
      /* Dezelfde training op dezelfde dag in de weken erna gaat mee, behalve als die al een eigen tijd of melding heeft */
      for (const y of Store.lijst('training')) if (y.van === t.van && y.k && y.k === t.k && !y.gedaan && y.datum > t.datum && dow(y.datum) === dow(t.datum)) {
        const deel = { ...((y.tijd || null) === was[0] && tijd !== was[0] ? { tijd } : {}), ...(JSON.stringify(y.meld || null) === was[1] && JSON.stringify(meld) !== was[1] ? { meld } : {}) }; if (Object.keys(deel).length) Store.wijzig('training', y.id, deel);
      }
    });
  });
}
async function kopieer(tekst, melding) { try { await navigator.clipboard.writeText(tekst); toast(melding); return true; } catch { return false; } }
