'use strict';
/* Agenda-abonnementen (webcal of .ics), bijvoorbeeld de wedstrijden van een club. Alleen lezen.
   Supabase haalt de link op (supabase/agenda.sql), want een website mag dat zelf niet. Hier wordt de agenda uitgeplozen.
   De links staan bij jezelf (soort eigen) of bij jullie samen (soort inst). De afspraken staan alleen op dit apparaat. */

/* ---------- een .ics-bestand lezen ---------- */
const Ics = (() => {
  const DAG = 864e5, DW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const nr = (j, m, d) => Date.UTC(j, m - 1, d) / DAG, vanNr = n => { const x = new Date(n * DAG); return { j: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; }, wd = n => (n + 4) % 7;
  const datum = n => new Date(n * DAG).toISOString().slice(0, 10);

  /* Outlook schrijft tijdzones met eigen namen */
  const ZONES = { 'W. Europe Standard Time': 'Europe/Amsterdam', 'Romance Standard Time': 'Europe/Paris', 'Central Europe Standard Time': 'Europe/Budapest', 'Central European Standard Time': 'Europe/Warsaw', 'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'UTC', 'E. Europe Standard Time': 'Europe/Bucharest', 'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Pacific Standard Time': 'America/Los_Angeles', GMT: 'UTC' };
  const klokken = new Map();
  function klok(naam) {
    if (!klokken.has(naam)) {
      const kaal = naam.replace(/"/g, ''), deel = kaal.split('/').filter(Boolean); let f = null; // soms staat er nog iets voor, zoals /iets.nl/Europe/Amsterdam
      for (const z of new Set([ZONES[kaal] || kaal, deel.slice(-3).join('/'), deel.slice(-2).join('/')])) {
        try { f = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }); break; } catch { /* onbekend: volgende, en anders geldt de tijd van dit apparaat */ }
      }
      klokken.set(naam, f);
    }
    return klokken.get(naam);
  }
  /* Tijdstip van dag n, minuut min op de klok van een zone. Zone null = de klok van dit apparaat. */
  function tijdstip(n, min, zone) {
    const g = n * DAG + min * 6e4; if (zone === 'UTC') return g; const f = zone && klok(zone);
    if (!f) { const { j, m, d } = vanNr(n); return new Date(j, m - 1, d, 0, min).getTime(); }
    const scheel = t => { const p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
    const u = g - scheel(g); return g - scheel(u);
  }

  /* NAAM;PARAM=x:waarde. Tussen aanhalingstekens mag een dubbele punt staan. */
  function regel(r) {
    let i = 0, q = false; for (; i < r.length; i++) { if (r[i] === '"') q = !q; else if (r[i] === ':' && !q) break; } if (i >= r.length) return null;
    const [naam, ...rest] = r.slice(0, i).split(';'), p = {}; rest.forEach(x => { const k = x.indexOf('='); if (k > 0) p[x.slice(0, k).toUpperCase()] = x.slice(k + 1); });
    return { naam: naam.toUpperCase(), p, w: r.slice(i + 1).trim() };
  }
  const tekst = (w, max) => w.replace(/\\([nN,;\\])/g, (_, c) => /n/i.test(c) ? ' ' : c).replace(/\s+/g, ' ').trim().slice(0, max);
  function moment(w, p = {}) {
    const m = w.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null; const n = nr(+m[1], +m[2], +m[3]); if (!Number.isFinite(n)) return null;
    return m[4] === undefined ? { n, heel: true } : { n, min: +m[4] * 60 + +m[5], zone: m[7] ? 'UTC' : p.TZID || null };
  }
  const ms = x => x.heel ? x.n * DAG : tijdstip(x.n, x.min, x.zone);
  function duurVan(w) { const m = w.match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/); return m && m[1] !== '-' ? (+m[2] || 0) * 10080 + (+m[3] || 0) * 1440 + (+m[4] || 0) * 60 + (+m[5] || 0) : 0; }

  /* Dagen waarop een herhaling valt, van de eerste keer tot en met dag tot */
  function herhaling(rr, s, tot) {
    const R = Object.fromEntries(rr.toUpperCase().split(';').map(x => x.split('='))), stap = Math.max(1, +R.INTERVAL || 1), max = +R.COUNT > 0 ? +R.COUNT : Infinity, einde = R.UNTIL && moment(R.UNTIL);
    const eind = Math.min(tot, einde ? einde.n + 1 : tot), getallen = x => x ? x.split(',').map(Number).filter(Number.isFinite) : null, uit = new Set([s]), begin = vanNr(s);
    const dagen = R.BYDAY?.split(',').map(x => x.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/)).filter(Boolean).map(m => [+m[1] || 0, DW.indexOf(m[2])]) || null, mnd = getallen(R.BYMONTH), md = getallen(R.BYMONTHDAY), pos = getallen(R.BYSETPOS);
    const vol = () => uit.size >= max, zet = n => { if (n > s && n <= eind && !vol()) uit.add(n); };
    if (R.FREQ === 'DAILY' || R.FREQ === 'WEEKLY') {
      const wk = Math.max(0, DW.indexOf(R.WKST || 'MO')), week = n => n - (wd(n) - wk + 7) % 7, wil = dagen ? dagen.map(x => x[1]) : R.FREQ === 'WEEKLY' ? [wd(s)] : null;
      for (let n = s + 1; n <= eind && !vol(); n++) {
        if (R.FREQ === 'DAILY' ? (n - s) % stap : (week(n) - week(s)) / 7 % stap) continue; if (wil && !wil.includes(wd(n))) continue;
        if (mnd || md) { const x = vanNr(n); if (mnd && !mnd.includes(x.m) || md && !md.includes(x.d)) continue; } zet(n);
      }
    } else if (R.FREQ === 'MONTHLY' || R.FREQ === 'YEARLY') {
      const jaar = R.FREQ === 'YEARLY', maanden = jaar ? (mnd || [begin.m]).slice().sort((a, b) => a - b) : null;
      for (let k = 0; !vol(); k += stap) {
        const lijst = jaar ? maanden.map(m => [begin.j + k, m]) : [[begin.j + Math.floor((begin.m - 1 + k) / 12), (begin.m - 1 + k) % 12 + 1]]; if (nr(lijst[0][0], lijst[0][1], 1) > eind) break;
        for (const [j, m] of lijst) {
          if (!jaar && mnd && !mnd.includes(m)) continue; const een = nr(j, m, 1), lang = nr(m === 12 ? j + 1 : j, m % 12 + 1, 1) - een; let set = [];
          for (let d = 1; d <= lang; d++) {
            const w = wd(een + d - 1), a = !md || md.includes(d) || md.includes(d - lang - 1), b = !dagen || dagen.some(([o, x]) => x === w && (!o || (o > 0 ? Math.ceil(d / 7) === o : -Math.ceil((lang - d + 1) / 7) === o)));
            if (md || dagen ? a && b : d === begin.d) set.push(een + d - 1);
          }
          if (pos) set = pos.map(p => set.at(p > 0 ? p - 1 : p)).filter(x => x !== undefined).sort((a, b) => a - b); set.forEach(zet);
        }
      }
    }
    return { dagen: [...uit], voor: einde && !einde.heel ? tijdstip(einde.n, einde.min, einde.zone) : null, laatste: einde?.heel ? einde.n : null };
  }

  /* Geeft { naam, items: [{ t: titel, d: datum, e: laatste dag (hele dagen), u: tijd, m: minuten, p: plek }] } tussen twee datums */
  function lees(bron, van, tot) {
    const regels = bron.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'), alle = []; let naam = '', nu = null, diep = 0;
    for (const r of regels) {
      if (!nu && !/^(BEGIN:VEVENT|X-WR-CALNAME|NAME)/i.test(r)) continue; const x = regel(r); if (!x) continue;
      if (x.naam === 'BEGIN') { if (!nu) { if (/^vevent$/i.test(x.w)) nu = { weg: [], bij: [], rr: [] }; } else diep++; continue; }
      if (x.naam === 'END') { if (nu && diep) diep--; else if (nu) { if (nu.s) alle.push(nu); nu = null; } continue; }
      if (!nu) { if (!naam) naam = tekst(x.w, 40); continue; } if (diep) continue;
      if (x.naam === 'SUMMARY') nu.t = tekst(x.w, 120); else if (x.naam === 'LOCATION') nu.p = tekst(x.w, 120); else if (x.naam === 'UID') nu.uid = x.w; else if (x.naam === 'STATUS') nu.stand = x.w.toUpperCase();
      else if (x.naam === 'DTSTART') nu.s = moment(x.w, x.p); else if (x.naam === 'DTEND') nu.e = moment(x.w, x.p); else if (x.naam === 'DURATION') nu.duur = duurVan(x.w); else if (x.naam === 'RRULE') nu.rr.push(x.w); else if (x.naam === 'RECURRENCE-ID') nu.voor = moment(x.w, x.p);
      else if (x.naam === 'EXDATE') nu.weg.push(...x.w.split(',').map(w => moment(w, x.p)).filter(Boolean)); else if (x.naam === 'RDATE') nu.bij.push(...x.w.split(',').map(w => moment(w, x.p)).filter(Boolean));
    }
    const [vj, vm, vd] = van.split('-').map(Number), [tj, tm, td] = tot.split('-').map(Number), a = nr(vj, vm, vd), z = nr(tj, tm, td), uit = [], anders = new Map();
    alle.filter(x => x.voor && x.uid).forEach(x => { if (!anders.has(x.uid)) anders.set(x.uid, new Set()); anders.get(x.uid).add(ms(x.voor)); });
    for (const v of alle) {
      if (v.stand === 'CANCELLED') continue; const s = v.s, herhaalt = (v.rr.length || v.bij.length) && !v.voor;
      let minuten = v.duur || 0; if (v.e) minuten = Math.max(0, Math.round((ms(v.e) - ms(s)) / 6e4)); const lengte = Math.ceil(minuten / 1440); if (!herhaalt && (s.n > z + 1 || s.n + lengte < a - 1)) continue;
      const keren = new Map(), zet = x => { const t = ms(x); if (!keren.has(t)) keren.set(t, x); }; zet(s);
      if (herhaalt) { for (const rr of v.rr) { const h = herhaling(rr, s.n, z + 1); h.dagen.forEach(n => { if (n !== s.n && (n + lengte < a - 1 || h.laatste !== null && n > h.laatste)) return; const x = { ...s, n }; if (h.voor !== null && ms(x) > h.voor) return; zet(x); }); } v.bij.forEach(zet); }
      const weg = new Set(v.weg.filter(x => x.heel === s.heel).map(ms)), wegDag = new Set(v.weg.filter(x => x.heel && !s.heel).map(x => x.n)), ander = v.voor ? null : anders.get(v.uid);
      for (const [t, x] of keren) {
        if (weg.has(t) || wegDag.has(x.n) || ander?.has(t)) continue; const basis = { t: v.t || 'Afspraak', ...(v.p ? { p: v.p } : {}) }; let d, e, u = null;
        if (x.heel) { d = datum(x.n); e = datum(x.n + Math.max(1, lengte) - 1); }
        else { const b = new Date(t); d = iso(b); if (minuten >= 1440) e = iso(new Date(t + minuten * 6e4 - 1)); else u = `${pad(b.getHours())}:${pad(b.getMinutes())}`; }
        if (d > tot || (e || d) < van) continue; uit.push(u ? { ...basis, d, u, m: minuten } : { ...basis, d, e });
      }
    }
    return { naam, items: uit.sort((x, y) => (x.d + (x.u || '')).localeCompare(y.d + (y.u || ''))).slice(0, 5000) };
  }
  return { lees };
})();

/* ---------- abonnementen ---------- */
const Agenda = (() => {
  const PLEK = 'thuisbasis.agenda', NAPIJP = { ok: 3 * 36e5, offline: 6e4 };
  let bak = null, perDag = null;
  const lijst = () => [...Store.lijst('eigen').map(x => ({ ...x, samen: false })), ...Store.lijst('inst').map(x => ({ ...x, samen: true }))].filter(x => x.id.startsWith('agenda.') && x.link).sort((a, b) => (a.op || 0) - (b.op || 0));
  function cache() {
    if (bak?.ik === Store.ik) return bak; let c = null; try { c = JSON.parse(localStorage.getItem(PLEK)); } catch { /* opnieuw ophalen */ }
    perDag = null; return bak = c?.ik === Store.ik && c.per ? c : { ik: Store.ik, per: {} };
  }
  const bewaar = () => { perDag = null; try { localStorage.setItem(PLEK, JSON.stringify(bak)); } catch { /* dan straks opnieuw ophalen */ } };
  const naam = a => a.naam || cache().per[a.id]?.naam || new URL(a.link).hostname.replace(/^www\./, '');

  /* Maakt van wat iemand plakt een gewone https-link, of null */
  function maakLink(t) {
    let s = String(t || '').trim().replace(/^<|>$/g, '').replace(/^(webcals?|https?):\/*/i, 'https://'); if (!/^https:/.test(s)) s = 'https://' + s; let u; try { u = new URL(s); } catch { return null; }
    if (!/\.[a-z][a-z0-9-]*$/i.test(u.hostname) || u.port || u.username || /\s/.test(s)) return null; u.hash = '';
    const cid = u.hostname === 'calendar.google.com' && u.searchParams.get('cid');
    if (cid) { let id = cid; if (!id.includes('@')) { try { id = atob(id.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; } } return `https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`; }
    return u.href;
  }

  async function haal(link) {
    let r; try { r = await Wolk.rpc('tb_agenda', { p_url: link }); } catch (e) { return { stand: e.status === 404 ? 'sql' : e.code === 'offline' && !e.status ? 'offline' : 'onbereikbaar' }; }
    if (r?.stand !== 'ok') return { stand: r?.stand || 'onbereikbaar' };
    try { return { stand: 'ok', ...Ics.lees(r.tekst, plus(vandaag(), -60), plus(vandaag(), 400)) }; } catch (e) { console.warn('Agenda lezen mislukt', e.message); return { stand: 'geen_agenda' }; }
  }
  /* Bij een storing blijft staan wat er al was */
  const zet = (a, r) => { const c = cache(), oud = c.per[a.id]?.link === a.link ? c.per[a.id] : { link: a.link, naam: '', items: [] }; c.per[a.id] = r.stand === 'ok' ? { link: a.link, op: Date.now(), stand: 'ok', naam: r.naam, items: r.items } : { ...oud, op: Date.now(), stand: r.stand }; bewaar(); };

  let bezig = false;
  async function sync(nu = false) {
    if (bezig || !Store.klaar || !inst().gestart) return; const c = cache(), l = lijst(), ik = Store.ik;
    const over = Object.keys(c.per).filter(id => !l.some(a => a.id === id)); if (over.length) { over.forEach(id => delete c.per[id]); bewaar(); }
    const oud = l.filter(a => { const x = c.per[a.id]; return nu || !x || x.link !== a.link || Date.now() - x.op > (NAPIJP[x.stand] || 6e5); }); if (!oud.length) return; bezig = true;
    try { for (const a of oud) { const r = await haal(a.link); if (Store.ik !== ik) return; if (lijst().some(x => x.id === a.id && x.link === a.link)) zet(a, r); } } finally { bezig = false; if (!$('.blok.sleep')) teken(); }
  }

  /* Afspraken op een dag, in dezelfde vorm als een blok. Alleen om te bekijken. */
  function op(d) {
    const c = cache(), l = lijst(), merk = l.map(a => [a.id, a.naam, a.eten, a.samen, a.link].join()).join('|') + '|' + Object.keys(c.per).length;
    if (!perDag || perDag.merk !== merk) {
      perDag = { merk, dagen: new Map() };
      for (const a of l) { const x = c.per[a.id]; if (!x || x.link !== a.link) continue; const van = naam(a);
        x.items.forEach((i, n) => { for (let y = i.d, k = 0; y <= (i.e || i.d) && k < 400; y = plus(y, 1), k++) { if (!perDag.dagen.has(y)) perDag.dagen.set(y, []); perDag.dagen.get(y).push({ id: `${a.id}.${n}`, abo: a.id, soort: 'agenda', bron: 'agenda', kijk: true, titel: i.t, datum: y, tijd: i.u || null, duur: i.m || 0, plek: i.p || '', agenda: van, van: i.d, tot: i.e || i.d, eten: !!a.eten, samen: a.samen }); } }); }
    }
    return perDag.dagen.get(d) || [];
  }
  const volgende = a => { const x = cache().per[a.id], v = vandaag(); return x?.link === a.link ? x.items.find(i => (i.e || i.d) > v || (i.e || i.d) === v && (!i.u || naarMin(i.u) + i.m > nuMin())) : null; };
  return { lijst, naam, maakLink, haal, zet, sync, op, volgende, geladen: a => { const x = cache().per[a.id]; return x?.link === a.link && (x.stand === 'ok' || x.items.length > 0); }, stand: a => cache().per[a.id]?.stand || 'nog niet' };
})();

const AGENDAFOUT = {
  link: 'Deze link klopt niet. Een agenda-link begint met webcal:// of https:// en eindigt vaak op .ics.', geen_agenda: 'Achter deze link zit geen agenda, maar een gewone pagina. Zoek de link om je te abonneren; die begint vaak met webcal:// of eindigt op .ics.',
  weg: 'Achter deze link zit niets meer. Kopieer hem opnieuw.', dicht: 'Deze agenda is niet openbaar. Zoek bij je agenda naar een link om te delen of te abonneren.', onbereikbaar: 'De agenda is nu niet te bereiken. Probeer het zo nog eens.',
  te_groot: 'Deze agenda is te groot om te laten zien.', te_vaak: 'Er is te vaak opgehaald. Probeer het over een uur opnieuw.', offline: 'Geen verbinding. Controleer je internet.', mag_niet: 'Dit kan alleen als je in een Thuisbasis zit.', sql: 'Wacht op één stap in Supabase.', 'nog niet': 'Wordt opgehaald.',
};
const wanneer = i => i.u ? `${dagNaam(i.d)} ${i.u}` : i.e > i.d ? `${dagNaam(i.d)} t/m ${dagNaam(i.e)}` : dagNaam(i.d);

ACT.agendaLijst = () => {
  const l = Agenda.lijst(), regel = a => { const s = Agenda.stand(a), v = Agenda.volgende(a); return `<li><div><button type="button" class="titel" data-act="agendaOpen" data-id="${esc(a.id)}">${esc(Agenda.naam(a))}</button><div class="meta">${v ? `<span>${esc(hoofdletter(wanneer(v)))}: ${esc(v.t)}</span>` : `<span>${s === 'ok' ? 'Er staat niets gepland.' : AGENDAFOUT[s] || AGENDAFOUT.onbereikbaar}</span>`}${a.samen ? `<span>${ic('samen')}samen</span>` : ''}</div></div>${ic('pen')}</li>`; };
  dialoog("Agenda's", `<p class="klein">Abonneer je op een agenda, bijvoorbeeld de wedstrijden van je club, een schoolrooster of de afvalkalender. De afspraken komen vanzelf in Vandaag en Week en blijven bijgewerkt.</p>
    ${l.length ? `<ul class="regels">${l.map(regel).join('')}</ul>` : ''}${l.some(a => Agenda.stand(a) === 'sql') ? `<div class="rij"><button type="button" class="knop" data-act="agendaSql">Bekijk de stap in Supabase</button></div>` : ''}
    <div class="rij"><button type="button" class="knop vol duw" data-act="agendaOpen">${ic('plus')}Agenda toevoegen</button></div>`);
};
ACT.agendaOpen = el => {
  const a = Agenda.lijst().find(x => x.id === el?.dataset.id), ander = anderNaam();
  dialoog(a ? Agenda.naam(a) : 'Agenda toevoegen', `${veld('Link van de agenda', `<input name="link" id="a-link" value="${esc(a?.link || '')}" placeholder="webcal://… of https://…ics" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="2000">`)}
    ${veld('Naam (mag leeg blijven)', `<input name="naam" id="a-naam" value="${esc(a?.naam || '')}" placeholder="Bijvoorbeeld Liverpool" maxlength="40" autocomplete="off">`)}
    <div><label class="ch"><input type="checkbox" name="samen"${a?.samen ? ' checked' : ''}>Ook laten zien aan ${esc(ander || 'wie er meedoet')}</label><label class="ch"><input type="checkbox" name="eten"${a?.eten ? ' checked' : ''}>Hou er rekening mee bij het avondeten</label></div>
    <details class="klein"><summary>Waar vind ik de link?</summary><ul><li><b>Website van de agenda:</b> houd de knop om je te abonneren ingedrukt en kopieer de link.</li><li><b>iPhone:</b> Instellingen, Apps, Agenda, Agenda-accounts, Geabonneerde agenda's. Tik op de agenda en kopieer wat er bij Server staat.</li><li><b>Google Agenda (op de computer):</b> Instellingen van de agenda, onderaan bij Agenda integreren, het geheime adres in iCal-indeling.</li></ul></details>
    <p class="deurfout" id="a-fout" role="alert"></p>
    <div class="rij">${a ? `<button type="button" class="knop gevaar" data-act="agendaWeg" data-id="${esc(a.id)}">${ic('weg')}Verwijderen</button>` : ''}<button class="knop vol duw" id="a-knop">${a ? 'Opslaan' : 'Toevoegen'}</button></div>`,
  fd => { bewaarAgenda(a, fd); return false; });
};
async function bewaarAgenda(a, fd) {
  const fout = $('#a-fout'), knop = $('#a-knop'), tekst = knop.textContent, link = Agenda.maakLink(fd.get('link')), zeg = s => { fout.textContent = AGENDAFOUT[s] || AGENDAFOUT.onbereikbaar; $('#a-link').focus(); }; fout.textContent = '';
  if (!fd.get('link').trim()) { fout.textContent = 'Plak hier eerst de link van de agenda.'; return $('#a-link').focus(); } if (!link) return zeg('link');
  if (Agenda.lijst().some(x => x.link === link && x.id !== a?.id)) { fout.textContent = 'Deze agenda staat er al.'; return; }
  let r = null; if (link !== a?.link) { knop.disabled = true; knop.textContent = 'Even ophalen…'; r = await Agenda.haal(link); if (!knop.isConnected) return; knop.disabled = false; knop.textContent = tekst; if (!['ok', 'sql'].includes(r.stand)) return zeg(r.stand); }
  const nieuw = { link, naam: fd.get('naam').trim(), eten: !!fd.get('eten'), op: a?.op || Date.now() }, id = a?.id || 'agenda.' + nieuwId(), samen = !!fd.get('samen'); if (r) Agenda.zet({ id, link }, r);
  sluit(); doe(a ? 'Opgeslagen' : r.stand === 'sql' ? '' : `${Agenda.naam({ ...nieuw, id })} toegevoegd, ${r.items.length} ${r.items.length === 1 ? 'afspraak' : 'afspraken'}`, () => { if (a && a.samen !== samen) Store.weg(a.samen ? 'inst' : 'eigen', id); Store.zet(samen ? 'inst' : 'eigen', id, nieuw); });
  if (r?.stand === 'sql') ACT.agendaSql();
}
ACT.agendaWeg = el => { const a = Agenda.lijst().find(x => x.id === el.dataset.id), n = Agenda.naam(a); sluit(); doe(`${n} verwijderd`, () => Store.weg(a.samen ? 'inst' : 'eigen', a.id)); };
ACT.agendaSql = () => dialoog('Nog één stap', `<p>Je abonnement is bewaard. Supabase moet nog leren om agenda-links op te halen. Dat hoeft maar één keer en gaat het makkelijkst op je laptop.</p>
  <ol class="stappen"><li>Kopieer de tekst met de knop hieronder.</li><li>Open <a href="${SQLPLEK}" target="_blank" rel="noopener">de SQL Editor van Supabase</a>, plak de tekst en klik op Run.</li><li>Staat er dat de zelftest goed is? Klik dan hier op Klaar.</li></ol>
  <div class="rij"><button type="button" class="knop" data-act="sqlKopie" data-id="agenda.sql">Kopieer de tekst</button><button type="button" class="knop vol duw" data-act="agendaKlaar">Klaar</button></div>`);
ACT.agendaKlaar = async el => {
  el.disabled = true; el.textContent = 'Even ophalen…'; await Agenda.sync(true); if (!el.isConnected) return;
  if (Agenda.lijst().some(a => Agenda.stand(a) === 'sql')) { el.disabled = false; el.textContent = 'Klaar'; return toast('Nog niet gelukt. Wacht een minuut en probeer het nog eens.'); } ACT.agendaLijst();
};
/* Eén afspraak bekijken */
function agendaDialoog(x) {
  const dag = hoofdletter(dagNaam(x.van)), eind = x.duur ? naarTijd((naarMin(x.tijd) + x.duur) % 1440) : '';
  dialoog(x.titel, `<p>${esc(x.tijd ? `${dag}, ${x.tijd}${eind ? ` tot ${eind}` : ''}` : x.tot > x.van ? `${dag} t/m ${dagNaam(x.tot)}` : `${dag}, hele dag`)}</p>${x.plek ? `<p>${ic('thuis')} ${esc(x.plek)}</p>` : ''}<p class="let">${ic('slot')}Uit de agenda ${esc(x.agenda)}. De tijd en de naam kun je hier niet wijzigen.</p>
    ${x.tijd ? meldVeld(x, 'Geldt voor alles met deze naam in deze agenda, alleen voor jou.') : ''}
    <div class="rij"><button type="button" class="knop" data-act="agendaLijst">Agenda's beheren</button>${x.tijd ? '<button class="knop vol duw">Opslaan</button>' : ''}</div>`,
  x.tijd ? fd => { const v = meldLees(fd); if (v !== Melding.keus(x)) doe('Opgeslagen', () => Melding.zetPunt(x, v)); } : null);
}
