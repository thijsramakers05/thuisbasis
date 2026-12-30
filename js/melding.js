'use strict';
/* Meldingen op je telefoon, ook als Thuisbasis dicht is. De app zet de meldingen voor de komende twee weken klaar in
   Supabase (melding.sql) en die verstuurt ze op tijd. Bij elke wijziging wordt opnieuw gekeken wat er klaar moet staan. */

const Melding = (() => {
  const PLEK = 'thuisbasis.melding', VOORUIT = 14;
  const lees = () => { try { return JSON.parse(localStorage.getItem(PLEK)) || {}; } catch { return {}; } };
  const bewaar = d => { try { d ? localStorage.setItem(PLEK, JSON.stringify(d)) : localStorage.removeItem(PLEK); } catch { /* geldt dan tot je sluit */ } };
  let server = null; // null = nog niet bekend, 'ok', 'sql' of 'functie' = er is nog een stap nodig, 'offline'

  /* ---------- dit toestel ---------- */
  const kan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function stand() {
    if (!kan()) return Installeer.iphone && !Installeer.los() ? 'beginscherm' : 'kanniet';
    if (Notification.permission === 'denied') return 'geweigerd';
    const d = lees(); return d.aan && d.ik === Store.ik && Notification.permission === 'granted' ? 'aan' : 'uit';
  }
  const fout = code => Object.assign(new Error(code), { code });
  const naarBytes = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  const naarTekst = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const metKlok = (p, ms) => Promise.race([p, new Promise((_, nee) => setTimeout(() => nee(fout('traag')), ms))]);

  async function peil() {
    let s = null; try { s = await Wolk.rpc('tb_meld_sleutel'); server = s ? 'ok' : 'functie'; } catch (e) { server = e.status === 404 ? 'sql' : 'offline'; }
    return s;
  }
  /* Meldt dit toestel aan bij Apple, Google of Microsoft en geeft het adres door aan Supabase */
  async function meldAan() {
    const s = await peil(); if (!s) throw fout(server);
    const reg = await metKlok(navigator.serviceWorker.ready, 8000); let sub = await reg.pushManager.getSubscription(); const nu = sub?.options?.applicationServerKey;
    if (sub && nu && naarTekst(nu) !== s) { await sub.unsubscribe().catch(() => {}); sub = null; }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: naarBytes(s) });
    const j = sub.toJSON(); await Wolk.rpc('tb_toestel_zet', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  }
  /* Moet rechtstreeks uit een tik komen, anders vraagt de iPhone niet om toestemming. */
  async function aan() {
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (p !== 'granted') return p === 'denied' ? 'geweigerd' : 'uit';
    try { await meldAan(); } catch (e) { console.warn('Meldingen aanzetten mislukt', e.code, e.message); return e.code || 'anders'; }
    gezorgd = Store.ik; bewaar({ aan: true, ik: Store.ik }); await stuur(true); return 'ok';
  }
  async function uit() {
    if (!lees().aan) return; bewaar(null); gezorgd = null;
    try {
      const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription(); if (!sub) return;
      await metKlok(Wolk.rpc('tb_toestel_weg', { p_endpoint: sub.endpoint }), 4000).catch(() => {}); await sub.unsubscribe();
    } catch { /* geen verbinding: de server ruimt dit toestel later zelf op */ }
  }

  /* ---------- wat wil je weten en wanneer ---------- */
  const wens = () => ({ mVries: true, mVriesTijd: '20:00', mAfspraak: true, mVooraf: 30, mPlan: true, mHerhaal: false, mGewoonte: true, mGewoonteTijd: '21:00', mUit: [], ...Store.haal('eigen', 'algemeen') });
  function plan() {
    const w = wens(), nu = Date.now(), dagen = Array.from({ length: VOORUIT }, (_, i) => plus(vandaag(), i)), groepen = {}, alle = [];
    const erbij = (groep, id, d, min, titel, tekst) => { const [j, m, dag] = d.split('-').map(Number), t = new Date(j, m - 1, dag, 0, min); if (t > nu && groepen[groep].length < 150) groepen[groep].push({ id, om: t.toISOString(), titel, tekst }); };
    const vries = dagen.map(d => [d, vriesVoor(plus(d, 1))]).filter(([, o]) => o && !o.vb).map(([dag, o]) => ({ dag, tekst: `Haal ${o.naam} uit de vriezer voor morgen: ${o.recept}` }));
    if (w.mAfspraak) {
      if (w.mPlan) groepen.dagplan = [];
      /* Een agenda die hier nog niet is opgehaald blijft op de server staan zoals een ander toestel hem heeft klaargezet. */
      for (const a of Agenda.lijst()) if (!w.mUit.includes(a.id)) { alle.push(a.id); if (Agenda.geladen(a)) groepen[a.id] = []; }
      for (const d of dagen) for (const x of dagItems(d)) {
        const groep = x.soort === 'blok' ? 'dagplan' : x.soort === 'agenda' ? x.abo : null; if (!groepen[groep] || !x.tijd || x.vb) continue;
        /* Een plan van een huisgenoot alleen als jullie het samen doen */
        if (x.soort === 'blok' && (x.gedaan || (x.herhaal?.length && !w.mHerhaal) || (x.door && x.door !== Store.ik && !x.samen))) continue;
        if (x.soort === 'agenda' && x.van !== d) continue;
        erbij(groep, `${d}.${groepen[groep].length}`, d, naarMin(x.tijd) - w.mVooraf, x.titel, `${w.mVooraf ? 'Begint om ' + x.tijd : 'Begint nu'}${x.plek ? ', ' + x.plek.split('\n')[0].slice(0, 80) : ''}`);
      }
    }
    if (w.mGewoonte) {
      const g = Store.lijst('gewoonte').filter(x => !x.vb && !w.mUit.includes(x.id)).sort((a, b) => a.op - b.op); groepen.gewoonte = [];
      for (const d of dagen) { const klaar = Store.haal('glog', d)?.klaar || [], open = g.filter(x => !klaar.includes(x.id)); if (open.length) erbij('gewoonte', d, d, naarMin(w.mGewoonteTijd), 'Gewoontes', `Vandaag nog open: ${open.map(x => x.naam.toLowerCase()).join(', ')}`); }
    }
    return { vriestijd: w.mVries ? w.mVriesTijd : null, vries, groepen, alle: [...new Set([...alle, ...Object.keys(groepen)])] };
  }

  /* ---------- klaarzetten in Supabase ---------- */
  let timer = null, bezig = false, weer = false, gezorgd = null, hersteld = 0, laatst = {};
  const straks = (ms = 1500) => { clearTimeout(timer); timer = setTimeout(stuur, ms); };
  async function stuur(nu = false) {
    clearTimeout(timer); timer = null; if (!Store.klaar || !inst().gestart || !Store.laatst || Store.traag) return; if (bezig) { weer = weer || nu || 'later'; return; }
    const ik = Store.ik, hier = stand() === 'aan', rust = laatst.ik === ik && Date.now() < laatst.rust; if (rust && nu !== true) return; bezig = true;
    try {
      if (hier && gezorgd !== ik) { await meldAan(); gezorgd = ik; }
      const p = plan(), t = JSON.stringify(p); if (nu !== true && laatst.ik === ik && laatst.t === t && Date.now() - laatst.op < 12 * 36e5) return;
      const r = await Wolk.rpc('tb_meld_zet', { p }); server ||= 'ok';
      /* Heeft niemand in huis meldingen aan, dan een uur niet meer kijken. */
      laatst = { ik, t, op: Date.now(), rust: r.huis ? 0 : Date.now() + 36e5 };
      if (hier && !r.mijn && hersteld++ < 2) { gezorgd = null; laatst = {}; straks(3000); }
    } catch (e) {
      if (e.status === 404) server = 'sql'; else if (e.code !== 'offline') console.warn('Meldingen klaarzetten mislukt', e.code, e.message);
      laatst = { ik, rust: Date.now() + (e.code === 'offline' ? 3e4 : 6e5) };
    } finally { bezig = false; if (weer) { const w = weer; weer = false; w === true ? stuur(true) : straks(); } }
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'vandaag') location.hash = 'vandaag'; });
  return { stand, aan, uit, wens, plan, peil, straks, stuur, nu() { if (timer) stuur(); }, get server() { return server; } };
})();

/* ---------- scherm ---------- */
const MELDFOUT = {
  geweigerd: 'Je toestel staat meldingen van Thuisbasis niet toe.', uit: 'Je hebt nog geen toestemming gegeven.', sql: 'Er is nog een stap nodig in Supabase.', functie: 'Er is nog een stap nodig in Supabase.',
  offline: 'Geen verbinding. Controleer je internet.', anders: 'Aanzetten lukt nu niet. Sluit Thuisbasis helemaal, open hem opnieuw en probeer het nog eens.',
};
function meldStand() {
  const s = Melding.stand(), k = (act, t, soort = '') => `<button type="button" class="knop${soort}" data-act="${act}">${t}</button>`;
  verf('m-stand', s === 'aan' ? `<p><b>Meldingen staan aan op dit toestel.</b></p><div class="rij">${k('meldTest', 'Testmelding sturen')}${k('meldUit', 'Uitzetten op dit toestel')}</div>`
    : s === 'beginscherm' ? `<p class="let">Op de iPhone werken meldingen alleen in de app op je beginscherm. Open Thuisbasis daar en ga terug naar dit scherm.</p><div class="rij">${k('installeer', 'Zo zet je hem op je beginscherm')}</div>`
    : s === 'kanniet' ? `<p class="let">Dit toestel kan geen meldingen van Thuisbasis ontvangen. ${Installeer.iphone ? 'Werk je iPhone bij naar de nieuwste versie.' : 'Gebruik je telefoon of een andere browser.'}</p>`
    : s === 'geweigerd' ? `<p class="let">Meldingen van Thuisbasis staan uit op dit toestel. ${Installeer.iphone ? 'Zoek in de instellingen van je iPhone naar Thuisbasis en zet meldingen daar aan.' : 'Zet ze aan bij de instellingen van deze site in je browser.'}</p>`
    : ['sql', 'functie'].includes(Melding.server) ? `<p class="let">Supabase kan nog geen meldingen versturen. Dat stel je één keer in, het makkelijkst op je laptop.</p><div class="rij">${k('meldStappen', 'Bekijk de stappen')}</div>`
    : `<p>Krijg een melding op dit toestel, ook als Thuisbasis dicht is.</p><div class="rij">${k('meldAan', 'Meldingen aanzetten', ' vol')}</div>`);
}
ACT.meldingen = () => {
  const w = Melding.wens(), c = (n, t, aan, v = '') => `<label class="ch"><input type="checkbox" name="${n}"${v ? ` value="${esc(v)}"` : ''}${aan ? ' checked' : ''}><span>${t}</span></label>`, tijd = (n, t, v) => `<input type="time" name="${n}" aria-label="${t}" value="${v}" required>`;
  const gew = Store.lijst('gewoonte').sort((a, b) => a.op - b.op), uit = id => w.mUit.includes(id);
  dialoog('Meldingen', `<div id="m-stand"></div>
    <div class="mkeus"><div class="mrij">${c('mVries', '<b>Uit de vriezer halen</b>', w.mVries)}${tijd('mVriesTijd', 'Hoe laat', w.mVriesTijd)}</div><p class="klein">De avond voordat je vlees of vis uit de vriezer nodig hebt.</p></div>
    <div class="mkeus"><div class="mrij">${c('mAfspraak', '<b>Afspraken</b>', w.mAfspraak)}<select name="mVooraf" aria-label="Hoe lang van tevoren">${opties([[0, 'Bij het begin'], [10, '10 min ervoor'], [15, '15 min ervoor'], [30, '30 min ervoor'], [60, '1 uur ervoor'], [120, '2 uur ervoor']], w.mVooraf)}</select></div>
      <div class="msub">${c('mPlan', 'Uit het dagplan', w.mPlan)}${c('mHerhaal', 'Ook wat elke week terugkomt', w.mHerhaal)}${Agenda.lijst().map(a => c('mwel', esc(Agenda.naam(a)), !uit(a.id), a.id)).join('')}</div><p class="klein">Afspraken die de hele dag duren tellen niet mee.</p></div>
    <div class="mkeus"><div class="mrij">${c('mGewoonte', '<b>Gewoontes die nog open staan</b>', w.mGewoonte)}${tijd('mGewoonteTijd', 'Hoe laat', w.mGewoonteTijd)}</div>
      ${gew.length ? `<div class="msub">${gew.map(g => c('mwel', esc(g.naam), !uit(g.id), g.id)).join('')}</div>` : '<p class="klein">Je hebt nog geen gewoontes.</p>'}</div>
    <p class="klein">Deze keuzes gelden alleen voor jou, op elk toestel waar je meldingen aanzet. De tekst van een melding is ook te lezen als je telefoon op slot zit.</p>
    <div class="rij voet"><button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const wel = fd.getAll('mwel'), aan = k => !!fd.get(k);
    doe('Meldingen opgeslagen', () => Store.wijzig('eigen', 'algemeen', { mVries: aan('mVries'), mVriesTijd: fd.get('mVriesTijd') || w.mVriesTijd, mAfspraak: aan('mAfspraak'), mVooraf: +fd.get('mVooraf'), mPlan: aan('mPlan'), mHerhaal: aan('mHerhaal'),
      mGewoonte: aan('mGewoonte'), mGewoonteTijd: fd.get('mGewoonteTijd') || w.mGewoonteTijd, mUit: [...Agenda.lijst(), ...gew].map(x => x.id).filter(id => !wel.includes(id)) }));
  });
  meldStand(); if (Melding.stand() === 'uit') Melding.peil().then(meldStand);
};
ACT.meldAan = async el => { el.disabled = true; el.textContent = 'Even wachten…'; const r = await Melding.aan(); toast(r === 'ok' ? 'Meldingen staan aan op dit toestel.' : MELDFOUT[r] || MELDFOUT.anders); if ($('#m-stand')) { $('#m-stand')._h = null; meldStand(); } };
ACT.meldUit = async el => { el.disabled = true; await Melding.uit(); toast('Meldingen staan uit op dit toestel.'); meldStand(); };
ACT.meldTest = async el => {
  el.disabled = true; let ok = null; try { ok = await Wolk.rpc('tb_meld_test'); if (ok === false && await Melding.aan() === 'ok') ok = await Wolk.rpc('tb_meld_test'); } catch { /* hieronder */ } el.disabled = false;
  toast(ok ? 'Onderweg. Het duurt hooguit een minuut, je mag je telefoon alvast vergrendelen.' : 'De testmelding versturen lukt nu niet. Probeer het zo nog eens.');
};
ACT.meldStappen = () => dialoog('Eenmalig instellen', `<ol class="stappen">
    <li>Kopieer tekst 1, open <a href="${SQLPLEK}" target="_blank" rel="noopener">de SQL Editor van Supabase</a>, plak de tekst en klik op Run.</li>
    <li>Kopieer tekst 2 en open <a href="${SQLPLEK.replace('sql/new', 'functions')}" target="_blank" rel="noopener">Edge Functions</a>. Kies Deploy a new function en dan Via Editor.</li>
    <li>Haal de voorbeeldcode weg en plak tekst 2. Geef de functie precies deze naam: <b>thuisbasis-push</b>. Klik op Deploy.</li>
    <li>Open de functie, ga naar Settings, zet Verify JWT uit en sla op.</li>
    <li>Wacht een minuut en klik hier op Klaar.</li></ol>
  <div class="rij"><button type="button" class="knop" data-act="sqlKopie" data-id="melding.sql">Kopieer tekst 1</button><button type="button" class="knop" data-act="sqlKopie" data-id="thuisbasis-push.ts">Kopieer tekst 2</button><button type="button" class="knop vol duw" data-act="meldKlaar">Klaar</button></div>`);
ACT.meldKlaar = async el => {
  el.disabled = true; el.textContent = 'Even kijken…'; await Melding.peil(); if (!el.isConnected) return; if (Melding.server === 'ok') return ACT.meldingen(); el.disabled = false; el.textContent = 'Klaar';
  toast({ sql: 'Tekst 1 is nog niet uitgevoerd.', functie: 'Tekst 1 is goed. De functie draait nog niet. Kijk de naam en Verify JWT na en wacht een minuut.' }[Melding.server] || MELDFOUT.offline);
};
