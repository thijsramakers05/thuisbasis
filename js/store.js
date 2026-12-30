'use strict';
/* Opslag. Alles staat eerst op dit apparaat en gaat daarna naar Supabase (tabel tb_items), dus Thuisbasis
   opent meteen en werkt ook zonder internet. Eén vorm: (soort, id, gegevens).
   - GEDEELD hoort bij het huis, PRIVE bij één persoon.
   - PLAN (afspraken, taken en trainingen) is van jou alleen en staat bij je eigen dingen, met de soort voor de id: eigen/blok.x.
     Alleen een afspraak waar "samen" bij staat hoort bij het huis: blok/x. De rest van de app merkt daar niets van.
   - Gewijzigde dingen staan in 'vuil' tot ze verstuurd zijn. Bij een botsing wint wie het laatst iets wijzigde. */

const Store = (() => {
  const GEDEELD = ['blok', 'taak', 'training', 'recept', 'menu', 'week', 'extra', 'vast', 'voorraad', 'vink', 'winkel', 'inst', 'spul', 'koop'];
  const PRIVE = ['gewoonte', 'glog', 'dag', 'wiel', 'notitie', 'eigen'];
  const PLAN = ['blok', 'taak', 'training'];
  const ALLE = [...GEDEELD, ...PRIVE], PLEK = 'thuisbasis.gegevens';
  const mem = {}, vuil = new Map();
  const luisteraars = new Set(), foutLuisteraars = new Set();
  let modus = 'laden', huis = null, leden = [], cursor = null, geladen = false, offline = false, probleem = null, standOp = 0;
  let logboek = null, gepland = false, teller = 0;
  ALLE.forEach(k => mem[k] = new Map());

  const kopie = o => JSON.parse(JSON.stringify(o));
  const meld = () => { if (gepland) return; gepland = true; queueMicrotask(() => { gepland = false; luisteraars.forEach(f => f()); }); };
  const roepFout = t => foutLuisteraars.forEach(f => f(t));

  /* ---------- op dit apparaat ---------- */
  let timer = null;
  const bewaar = () => { clearTimeout(timer); timer = setTimeout(schrijf, 150); };
  function schrijf() {
    clearTimeout(timer); timer = null; if (!Wolk.ik) return;
    const d = { ik: Wolk.ik, huis, leden, cursor, geladen, vuil: [...vuil.keys()], mem: Object.fromEntries(ALLE.map(k => [k, Object.fromEntries(mem[k])])) };
    try { localStorage.setItem(PLEK, JSON.stringify(d)); } catch { roepFout('Bewaren op dit apparaat lukt niet. Zolang je internet hebt gaat er niets verloren.'); }
  }
  function lees() {
    let d = null; try { d = JSON.parse(localStorage.getItem(PLEK)); } catch { /* leeg beginnen */ }
    if (!d || d.ik !== Wolk.ik || !d.huis) return;
    ({ huis, leden, cursor, geladen } = d); d.vuil.forEach(p => vuil.set(p, ++teller));
    ALLE.forEach(k => { mem[k] = new Map(Object.entries(d.mem[k] || {})); });
    /* Een oudere versie van Thuisbasis sloeg soorten die hij niet kende over: na het bijwerken alles nog een keer halen. */
    if (ALLE.some(k => !d.mem[k])) cursor = null;
    /* Heel lang niet geopend: alles opnieuw halen, want oude verwijderingen worden na een half jaar opgeruimd. */
    if (cursor && Date.now() - Date.parse(cursor) > 150 * 864e5) { cursor = null; geladen = false; if (!vuil.size) leeg(ALLE); }
    modus = 'aan';
  }
  const leeg = soorten => soorten.forEach(k => { mem[k] = new Map(); for (const p of [...vuil.keys()]) if (p.startsWith(k + '/')) vuil.delete(p); });
  const wisGeheugen = () => { clearTimeout(timer); timer = null; leeg(ALLE); vuil.clear(); huis = null; leden = []; cursor = null; geladen = false; standOp = 0; probleem = null; };
  function vergeet() { wisGeheugen(); try { localStorage.removeItem(PLEK); localStorage.removeItem('thuisbasis.agenda'); } catch { /* niets te wissen */ } }

  /* ---------- gelijk lopen met Supabase ---------- */
  function neemStand(s) {
    standOp = Date.now(); leden = s.leden || [];
    if (s.huis !== huis) { leeg(GEDEELD); huis = s.huis; cursor = null; geladen = false; }
    modus = huis ? 'aan' : 'geenhuis'; bewaar();
  }
  async function haal() {
    const wie = Wolk.ik; let vanaf = cursor ? new Date(Date.parse(cursor) - 15000).toISOString() : null, hoogste = cursor, wijzig = false;
    for (;;) {
      const rijen = await Wolk.api(`/rest/v1/tb_items?select=soort,id,data,weg,op&order=op.asc,soort.asc,id.asc&limit=1000${vanaf ? '&op=gte.' + encodeURIComponent(vanaf) : ''}`);
      if (Wolk.ik !== wie) return;
      for (const r of rijen) {
        if (!hoogste || r.op > hoogste) hoogste = r.op;
        if (!mem[r.soort] || !GOEDID.test(r.id) || vuil.has(r.soort + '/' + r.id)) continue;
        const nu = mem[r.soort].get(r.id);
        if (r.weg || !r.data) { if (nu) { mem[r.soort].delete(r.id); wijzig = true; } }
        else if (JSON.stringify(nu) !== JSON.stringify(r.data)) { mem[r.soort].set(r.id, r.data); wijzig = true; }
      }
      const eind = rijen.at(-1)?.op; if (rijen.length < 1000 || eind === vanaf) break; vanaf = eind;
    }
    if (hoogste !== cursor || !geladen) { cursor = hoogste; geladen = true; wijzig = true; }
    apart(); if (wijzig) bewaar();
  }

  /* ---------- planning: van jou of van jullie samen ---------- */
  const vanSamen = (k, v) => k === 'blok' && !!v?.samen;
  /* Van wie is iets dat nog bij het huis staat? Zonder naam, of van iemand die hier niet meedoet: van wie het dashboard begon. */
  const vanMij = v => { const wie = v.van || v.door, maker = leden.find(l => l.maker)?.id || Wolk.ik; return (leden.some(l => l.id === wie) ? wie : maker) === Wolk.ik; };
  function geef(k) {
    const uit = [], p = k + '.'; if (!PLAN.includes(k)) return [...mem[k]].map(([id, v]) => ({ ...v, id }));
    for (const [id, v] of mem[k]) if (vanSamen(k, v) || (vanMij(v) && !mem.eigen.has(p + id))) uit.push({ ...v, id });
    for (const [id, v] of mem.eigen) if (id.startsWith(p) && !vanSamen(k, mem[k].get(id.slice(p.length)))) uit.push({ ...v, id: id.slice(p.length) });
    return uit;
  }
  function vind(k, id) {
    const v = mem[k].get(id); if (!PLAN.includes(k) || vanSamen(k, v)) return v || null;
    return mem.eigen.get(`${k}.${id}`) || (v && vanMij(v) ? v : null);
  }
  /* Zet iets op de goede plek en haalt het van de andere plek weg */
  function leg(k, id, v) {
    if (!PLAN.includes(k)) return zet(k, id, v);
    const p = `${k}.${id}`, samen = vanSamen(k, v); if (v) samen ? zet(k, id, v) : zet('eigen', p, v);
    if (!samen && mem[k].has(id)) zet(k, id, null); if ((samen || !v) && mem.eigen.has(p)) zet('eigen', p, null);
  }
  /* Tot 30 december 2026 stond de hele planning bij het huis. Wat van jou alleen is gaat naar je eigen dingen. Dit blijft staan, want
     een toestel met een oudere versie kan er weer iets bij zetten. Alleen direct na het ophalen, anders wint iets ouds van iets nieuws. */
  function apart() {
    for (const k of PLAN) for (const [id, v] of [...mem[k]]) if (!vanSamen(k, v) && vanMij(v)) k === 'training' && mem.eigen.has(`${k}.${id}`) ? zet(k, id, null) : leg(k, id, v);
    /* Bij het gezamenlijke weekmenu stond soms waarom: met de naam van een eigen afspraak erin. */
    for (const [d, m] of [...mem.menu]) { const r = m.reden || '', n = r.startsWith('Snel klaar, want ') ? 'Snel klaar op een drukke avond' : r.replace(' op je trainingsdag', ''); if (n !== r) zet('menu', d, { ...m, reden: n }); }
  }
  const GOEDID = /^[\w.~:@+-]{1,120}$/;
  const rij = p => { const i = p.indexOf('/'), soort = p.slice(0, i), id = p.slice(i + 1), v = mem[soort].get(id), prive = PRIVE.includes(soort); return { huis_id: prive ? null : huis, user_id: prive ? Wolk.ik : null, soort, id, data: v || null, weg: !v }; };
  const stuur = paden => Wolk.api('/rest/v1/tb_items?on_conflict=bak,soort,id', { method: 'POST', body: paden.map(rij), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
  async function duw() {
    while (vuil.size) {
      const deel = [...vuil].slice(0, 100), klaar = l => l.forEach(([p, n]) => { if (vuil.get(p) === n) vuil.delete(p); });
      const weiger = e => e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status);
      try { await stuur(deel.map(d => d[0])); klaar(deel); }
      catch (e) {
        if (!weiger(e)) throw e;
        if (e.status === 403) { const oud = huis; neemStand(await Wolk.rpc('tb_stand')); if (huis !== oud) return; }
        for (const d of deel) { try { await stuur([d[0]]); } catch (f) { if (!weiger(f)) throw f; roepFout('Eén wijziging kon niet worden opgeslagen.'); } klaar([d]); }
      }
      bewaar();
    }
  }
  let lopend = null, weer = false, laatst = 0;
  function sync() {
    if (!Wolk.ik) return Promise.resolve(); if (lopend) { weer = true; return lopend; }
    return lopend = (async () => {
      const wie = Wolk.ik;
      try {
        if (!huis || Date.now() - standOp > 600000) neemStand(await Wolk.rpc('tb_stand'));
        if (huis) { await haal(); if (Wolk.ik === wie) await duw(); }
        offline = false; probleem = null;
      } catch (e) {
        if (e.code === 'offline' || e.status === 429) offline = true;
        else if (e.status === 404 || e.code === '42P01') probleem = 'geentabellen';
        else if (e.status !== 401) { offline = true; console.warn('Gelijk lopen mislukt', e.code, e.status, e.message); }
      } finally { lopend = null; laatst = Date.now(); meld(); }
      if (weer) { weer = false; straks(300); }
    })();
  }
  let straksTimer = null;
  const straks = (ms = 500) => { clearTimeout(straksTimer); straksTimer = setTimeout(sync, ms); };

  function zet(k, id, v) {
    if (!mem[k]) throw new Error('Onbekende soort: ' + k);
    if (logboek && !logboek.has(k + '/' + id)) logboek.set(k + '/' + id, [k, id, mem[k].has(id) ? kopie(mem[k].get(id)) : null]);
    if (v) mem[k].set(id, kopie(v)); else mem[k].delete(id);
    vuil.set(k + '/' + id, ++teller); bewaar(); straks(); meld();
  }
  /* Login verlopen: wat nog niet verstuurd was blijft op dit apparaat staan tot dezelfde persoon weer inlogt. */
  Wolk.bijUit(() => { if (timer) schrijf(); wisGeheugen(); modus = 'uit'; meld(); roepFout('Je bent uitgelogd. Log opnieuw in.'); });
  addEventListener('pagehide', () => { if (timer) schrijf(); });
  /* Ander venster op dit apparaat heeft iets gewijzigd */
  addEventListener('storage', e => { if (e.key === PLEK && e.newValue && Date.now() - laatst > 3000) straks(1500); });

  const metStand = async p => { const s = await p; if (s.huis !== undefined) neemStand(s); meld(); if (huis) sync(); return s; };
  return {
    ALLE, PRIVE,
    get modus() { return modus; }, get traag() { return offline; }, get probleem() { return probleem; }, get wacht() { return vuil.size; },
    get klaar() { return modus === 'aan' && geladen; },
    get ik() { return Wolk.ik; }, get leden() { return leden; }, get mij() { return leden.find(l => l.id === Wolk.ik) || null; },
    lid: id => leden.find(l => l.id === id) || null,
    start() { if (Wolk.ik) { lees(); sync(); } else modus = 'uit'; meld(); },
    sync, get laatst() { return laatst; }, vastleggen() { if (timer) schrijf(); },
    async login(email, ww) { await Wolk.login(email, ww); wisGeheugen(); modus = 'laden'; lees(); meld(); await sync(); },
    async uitloggen(toch) { if (vuil.size && !toch) await sync(); if (vuil.size && !toch) return false; await Melding.uit(); Wolk.uitloggen(); vergeet(); modus = 'uit'; meld(); return true; },
    nieuwHuis: naam => metStand(Wolk.rpc('tb_nieuw', { p_naam: naam })),
    meedoen: (code, naam) => metStand(Wolk.rpc('tb_meedoen', { p_code: code, p_naam: naam })),
    zetNaam: naam => metStand(Wolk.rpc('tb_naam', { p_naam: naam })),
    lidWeg: id => metStand(Wolk.rpc('tb_lid_weg', { p_user: id })),
    verlaat: () => metStand(Wolk.rpc('tb_verlaat')),
    code: () => Wolk.rpc('tb_code'),
    lijst: geef,
    haal(k, id) { const v = vind(k, id); return v ? { ...v, id } : null; },
    zet(k, id, v) { const { id: _, ...rest } = v; leg(k, id, rest); return id; },
    wijzig(k, id, deel) { const { id: _, ...rest } = { ...(vind(k, id) || {}), ...deel }; leg(k, id, rest); return id; },
    weg(k, id) { if (vind(k, id)) leg(k, id, null); },
    /* Voert f uit en geeft een functie terug die alles weer terugzet. */
    actie(f) { logboek = new Map(); try { f(); } finally { var l = logboek; logboek = null; } return () => l.forEach(([k, id, oud]) => zet(k, id, oud)); },
    /* Voor de back-up. Wat een ander met een oudere versie bij het huis zette, hoort daar niet in. */
    alles: () => Object.fromEntries(ALLE.map(k => [k, Object.fromEntries([...mem[k]].filter(([, v]) => !PLAN.includes(k) || vanSamen(k, v) || vanMij(v)))])),
    bij: f => luisteraars.add(f), bijFout: f => foutLuisteraars.add(f),
  };
})();
