'use strict';
/* Spullen: wat je nodig hebt, wat je wilt hebben en hoe snel. Tabblad bij Boodschappen.
   Een item is van jou alleen (soort 'eigen', id 'spul.…') of samen (soort 'spul'). Zo is er in Supabase niets extra's nodig.
   Hoe snel: nu = zo snel mogelijk, voor = uiterlijk op die datum, geen van beide = geen haast. */

const Spullen = (() => {
  const SNEL = [['', 'Geen haast'], ['nu', 'Zo snel mogelijk'], ['7', 'Binnen een week'], ['30', 'Binnen een maand'], ['91', 'Binnen 3 maanden'], ['datum', 'Op een datum']];
  const SOORT = [['1', 'Heb ik nodig'], ['', 'Wil ik hebben']];
  const plek = x => x.samen ? ['spul', x.id] : ['eigen', 'spul.' + x.id];
  const lijst = () => [...Store.lijst('eigen').filter(x => x.id.startsWith('spul.')).map(x => ({ ...x, id: x.id.slice(5), samen: false })), ...Store.lijst('spul').map(x => ({ ...x, samen: true }))];
  const haal = id => lijst().find(x => x.id === id) || null;
  const weg = x => Store.weg(...plek(x));
  function bewaar(x, was) { if (was && was.samen !== x.samen) weg(was); const { samen: _, ...rest } = x; Store.zet(...plek(x), rest); }

  const volgorde = (a, b) => { const k = x => x.nu ? '0' : x.voor || '9'; return k(a).localeCompare(k(b)) || (a.op || 0) - (b.op || 0); };
  const open = () => lijst().filter(x => !x.klaar).sort(volgorde);
  const klaar = () => lijst().filter(x => x.klaar).sort((a, b) => b.klaar.localeCompare(a.klaar) || (b.op || 0) - (a.op || 0));
  const dagen = d => Math.round((dat(d) - dat(vandaag())) / 864e5);
  const dag = d => dagNaam(d) + (dagen(d) > 60 && d.slice(0, 4) !== vandaag().slice(0, 4) ? ' ' + d.slice(0, 4) : '');
  const haast = x => !!x.nu || (!!x.voor && dagen(x.voor) <= 3);
  const wanneer = x => x.nu ? 'Zo snel mogelijk' : !x.voor ? 'Geen haast' : dagen(x.voor) < 0 ? `Te laat, was voor ${dag(x.voor)}` : `Uiterlijk ${dag(x.voor)}${dagen(x.voor) > 3 ? `, nog ${dagen(x.voor)} dagen` : ''}`;
  /* Keuze uit de lijst omzetten; null als er nog een datum gekozen moet worden */
  const snel = (k, datum) => k === 'nu' ? { nu: true, voor: null } : k === 'datum' ? (datum ? { nu: false, voor: datum } : null) : { nu: false, voor: k ? plus(vandaag(), +k) : null };

  const bedrag = n => n % 1 ? euro(n) : '€ ' + nl(n, 0);
  /* "1.299,95", "€ 80" of "80,-"; leeg is null, onleesbaar is undefined */
  function prijs(t) {
    let s = String(t || '').replace(/€|euro|\s/gi, '').replace(/,?-+$/, ''); if (!s) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, ''); s = s.replace(',', '.');
    return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? +s : undefined;
  }
  /* "winterjas € 80 voor vrijdag": prijs en haast eruit, de rest is de naam */
  function lees(tekst) {
    let s = ` ${tekst.trim()} `, m, uit = { prijs: null, snel: null }; const eruit = x => { s = s.replace(x, ' '); };
    if ((m = s.match(/\s(?:€\s*(\d[\d.]*(?:,\d{1,2})?)(?:,?-)?|(\d[\d.]*(?:,\d{1,2})?)\s*euro)(?=\s)/i))) { const p = prijs(m[1] || m[2]); if (p != null) { uit.prijs = p; eruit(m[0]); } }
    if ((m = s.match(/\s(?:zo snel mogelijk|met spoed|dringend)(?=\s)/i))) { uit.snel = { nu: true, voor: null }; eruit(m[0]); }
    else if ((m = s.match(/\s(deze|volgende) (week|maand)(?=\s)/i))) {
      const v = vandaag(), later = m[1].toLowerCase() === 'volgende', d = dat(v);
      uit.snel = { nu: false, voor: m[2].toLowerCase() === 'week' ? plus(maandagVan(v), later ? 13 : 6) : iso(new Date(d.getFullYear(), d.getMonth() + (later ? 2 : 1), 0, 12)) }; eruit(m[0]);
    } else if ((m = s.match(new RegExp(`\\s(?:voor|vóór|uiterlijk)\\s+(?:aanstaande\\s+)?(vandaag|morgen|overmorgen|${DAGEN.join('|')}|\\d{1,2}\\s+(?:${MNDK.join('|')}|maa)[a-z]*|\\d{1,2}\\/\\d{1,2})(?=\\s*$)`, 'i')))) {
      const d = leesInvoer(m[1]).datum; if (d && iso(dat(d)) === d) { uit.snel = { nu: false, voor: d }; eruit(m[0]); }
    }
    const naam = s.replace(/\s+/g, ' ').trim(); return { ...uit, naam: /^[a-z][A-Z]/.test(naam) ? naam : hoofdletter(naam || tekst.trim()) };
  }

  /* ---------- scherm ---------- */
  const vorm = () => `<form class="toevoeg spulvorm" data-form="spul"><input name="t" id="b-nieuw" class="concept" aria-label="Iets op je lijst zetten" placeholder="Bijvoorbeeld winterjas of oortjes € 80" maxlength="120" autocomplete="off">
    <select name="nodig" id="s-nodig" aria-label="Nodig of graag hebben">${opties(SOORT, '1')}</select><select name="snel" id="s-snel" data-wijzig="spulSnel" aria-label="Hoe snel">${opties(SNEL, '')}</select><input type="date" name="voor" id="s-snel-d" aria-label="Uiterlijk op" hidden><button class="knop vol">${ic('plus')}Toevoegen</button></form>
    <p class="klein spuluitleg" id="s-uitleg"></p><div class="spullen"><section class="kaart" id="s-nodigl"></section><section class="kaart" id="s-wil"></section><section class="kaart" id="s-klaar" hidden></section></div>`;
  const regel = x => {
    const link = veiligeLink(x.link), van = x.samen && x.door !== Store.ik ? Store.lid(x.door)?.naam : '';
    return `<li>${vinkje('spulVink', x.klaar, `${x.naam} gekocht`, `data-id="${esc(x.id)}"`)}<div><button class="titel ${x.klaar ? 'af' : ''}" data-act="spulOpen" data-id="${esc(x.id)}">${esc(x.naam)}</button><div class="meta">${x.klaar ? `<span>gekocht ${esc(dag(x.klaar))}</span>` : haast(x) ? `<span class="chip geel">${ic('klok')}${esc(wanneer(x))}</span>` : `<span>${esc(wanneer(x))}</span>`}${x.prijs != null ? `<span>${bedrag(x.prijs)}</span>` : ''}${x.samen ? `<span>${ic('samen')}${van ? 'van ' + esc(van) : 'samen'}</span>` : ''}</div>${x.tekst && !x.klaar ? `<p class="klein">${esc(x.tekst)}</p>` : ''}</div>${link ? `<a class="ico" href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(x.naam)} bekijken op de website">${ic('link')}</a>` : ''}</li>`;
  };
  function kaart(id, titel, icoon, l, leeg) {
    const met = l.filter(x => x.prijs != null), som = met.reduce((n, x) => n + x.prijs, 0);
    verf(id, `<div class="kop"><h2>${ic(icoon)}${titel}</h2><span class="klein">${l.length}${met.length ? `, ${met.length < l.length ? 'vanaf' : 'totaal'} ${bedrag(Math.round(som * 100) / 100)}` : ''}</span></div>${l.length ? `<ul class="regels">${l.map(regel).join('')}</ul>` : `<p class="leeg">${leeg}</p>`}`);
  }
  function teken() {
    const o = open(), k = klaar(), ander = anderNaam();
    verf('s-uitleg', `Alleen jij ziet wat je hier toevoegt.${ander ? ` Mag ${esc(ander)} iets ook zien? Tik het aan en zet <b>Samen</b> aan.` : ''}`);
    kaart('s-nodigl', 'Heb ik nodig', 'klok', o.filter(x => x.nodig), 'Niets nodig op dit moment.');
    kaart('s-wil', 'Wil ik hebben', 'ster', o.filter(x => !x.nodig), 'Nog geen wensen.');
    $('#s-klaar').hidden = !k.length;
    verf('s-klaar', k.length ? `<div class="kop"><h2>${ic('vink')}Gekocht</h2><button class="knop duw" data-act="spulOpruim">Lijst opruimen</button></div><ul class="regels">${k.slice(0, 20).map(regel).join('')}</ul>${k.length > 20 ? `<p class="klein">En nog ${k.length - 20} van langer geleden.</p>` : ''}` : '');
  }
  /* Seintje op Vandaag: alleen wat je nodig hebt, zo snel mogelijk of binnen drie dagen */
  function sein() {
    const l = open().filter(x => x.nodig && haast(x)); if (!l.length) return ''; const n = l.slice(0, 3).map(x => x.naam);
    const t = l.length === 1 ? `Nodig: ${l[0].naam}. ${wanneer(l[0])}` : `Snel nodig: ${l.length > 3 ? `${n.join(', ')} en nog ${l.length - 3}` : `${n.slice(0, -1).join(', ')} en ${n.at(-1)}`}`;
    return `<li>${ic('kar')}<span>${esc(t)}</span><button data-act="spulBekijk">Bekijk</button></li>`;
  }
  return { SNEL, SOORT, lijst, haal, weg, bewaar, open, klaar, wanneer, haast, snel, prijs, lees, bedrag, vorm, teken, sein };
})();

VIEWS.boodschappen.spullen = Spullen.teken;
ACT.spulBekijk = () => { S.bood.tab = 'spullen'; if (S.view === 'boodschappen') teken(); else location.hash = 'boodschappen'; };
WIJZIG.spulSnel = el => { const d = $(`#${el.id}-d`), doos = d.closest('label') || d; doos.hidden = el.value !== 'datum'; if (!doos.hidden) d.focus(); };
FORM.spul = f => {
  const e = f.elements, t = e.t.value.trim(); if (!t) return e.t.focus();
  const l = Spullen.lees(t), s = l.snel || Spullen.snel(e.snel.value, e.voor.value); if (!s) { toast('Kies eerst een datum.'); return e.voor.focus(); }
  const x = { id: nieuwId(), naam: l.naam, nodig: !!e.nodig.value, ...s, prijs: l.prijs, link: '', tekst: '', klaar: null, door: Store.ik, op: Date.now(), samen: false };
  doe(`Toegevoegd: ${x.naam}. ${Spullen.wanneer(x)}`, () => Spullen.bewaar(x)); e.t.value = ''; e.snel.value = ''; e.voor.value = ''; e.voor.hidden = true; e.t.focus();
};
ACT.spulVink = el => { const x = Spullen.haal(el.dataset.id); if (x) doe(x.klaar ? `Weer op je lijst: ${x.naam}` : `Gekocht: ${x.naam}`, () => Spullen.bewaar({ ...x, klaar: x.klaar ? null : vandaag() })); };
ACT.spulOpruim = () => doe('Gekochte spullen gewist', () => Spullen.klaar().forEach(Spullen.weg));
ACT.spulWeg = el => { const x = Spullen.haal(el.dataset.id); sluit(); if (x) doe(`${x.naam} verwijderd`, () => Spullen.weg(x)); };
ACT.spulOpen = el => {
  const x = Spullen.haal(el.dataset.id); if (!x) return; const k = x.nu ? 'nu' : x.voor ? 'datum' : '', mijn = !x.samen || x.door === Store.ik, ander = anderNaam();
  dialoog('Spullen', `${veld('Wat', `<input name="naam" id="f-naam" value="${esc(x.naam)}" maxlength="120">`)}
    <div class="g2">${veld('Soort', `<select name="nodig" id="f-nodig">${opties(Spullen.SOORT, x.nodig ? '1' : '')}</select>`)}${veld('Hoe snel', `<select name="snel" id="f-snel" data-wijzig="spulSnel">${opties(Spullen.SNEL, k)}</select>`)}</div>
    <label class="v"${k === 'datum' ? '' : ' hidden'}>Uiterlijk op<input type="date" name="voor" id="f-snel-d" value="${x.voor || ''}"></label>
    <div class="g2">${veld('Prijs in euro', `<input name="prijs" id="f-prijs" inputmode="decimal" value="${x.prijs != null ? esc(x.prijs % 1 ? x.prijs.toFixed(2).replace('.', ',') : x.prijs) : ''}" placeholder="Mag leeg blijven" maxlength="14" autocomplete="off">`)}${veld('Link', `<input type="url" name="link" id="f-link" value="${esc(x.link || '')}" placeholder="https://" maxlength="600" autocomplete="off">`)}</div>
    ${veld('Notitie', `<textarea name="tekst" id="f-tekst" rows="2" maxlength="600" placeholder="Maat, kleur of winkel">${esc(x.tekst || '')}</textarea>`)}
    ${mijn ? `<label class="ch"><input type="checkbox" name="samen"${x.samen ? ' checked' : ''}>Samen${ander ? ` met ${esc(ander)}` : ', ook te zien voor wie met je meedoet'}</label>` : `<p class="klein">${esc(Store.lid(x.door)?.naam || 'Je huisgenoot')} deelt dit met jou.</p>`}
    <div class="rij"><button type="button" class="knop gevaar" data-act="spulWeg" data-id="${esc(x.id)}">${ic('weg')}Verwijderen</button><button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const t = n => (fd.get(n) || '').trim(), mis = (id, tekst) => { toast(tekst); $(id).focus(); return false; };
    const naam = t('naam').replace(/\s+/g, ' '), s = Spullen.snel(fd.get('snel'), fd.get('voor')), prijs = Spullen.prijs(t('prijs')); let link = t('link'); if (link && !/^[a-z][a-z\d+.-]*:/i.test(link)) link = 'https://' + link; link = link.replace(/^http:/i, 'https:');
    if (!naam) return mis('#f-naam', 'Vul in wat het is.'); if (!s) return mis('#f-snel-d', 'Kies een datum.'); if (prijs === undefined) return mis('#f-prijs', 'Vul een bedrag in, bijvoorbeeld 79,95.'); if (link && !veiligeLink(link)) return mis('#f-link', 'Deze link klopt niet. Kopieer hem opnieuw uit je browser.');
    const nu = Spullen.haal(x.id) || x; doe('Opgeslagen', () => Spullen.bewaar({ ...nu, naam, nodig: !!fd.get('nodig'), ...s, prijs, link, tekst: t('tekst'), samen: mijn ? !!fd.get('samen') : true }, nu));
  });
};
