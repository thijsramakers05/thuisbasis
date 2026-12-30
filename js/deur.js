'use strict';
/* Voordeur: inloggen, een nieuw dashboard beginnen of meedoen, de eerste keer, en wie er meedoet. */

const GYMBIE = 'https://gymbie.github.io/', SQLPLEK = 'https://supabase.com/dashboard/project/fmnwgjmzfbdbnjvujciw/sql/new';
const uitleg = (kop, tekst, rest = '') => `<section class="start deur"><h1>${kop}</h1><p>${tekst}</p>${rest}</section>`;

const DEUR = {
  laden: () => '<p class="laden">Je gegevens worden geladen…</p>',
  traag: () => uitleg('Geen verbinding', 'Je gegevens zijn nog niet bereikbaar. Controleer je internet. Zodra het lukt, verschijnt alles vanzelf.', '<div class="rij"><button class="knop geel" data-act="opnieuw">Probeer opnieuw</button><button class="knop" data-act="uitloggen">Uitloggen</button></div>'),
  geentabellen: () => uitleg('Bijna klaar', 'Thuisbasis heeft een eigen plek nodig in jouw Supabase. Dat hoeft maar één keer.', `<ol class="stappen"><li>Kopieer de tekst met de gele knop.</li><li>Open <a href="${SQLPLEK}" target="_blank" rel="noopener">de SQL Editor van Supabase</a>, plak de tekst en klik op Run.</li><li>Staat er dat de zelftest goed is? Kom dan hier terug en ga verder.</li></ol>
    <div class="rij"><button class="knop geel" data-act="sqlKopie">Kopieer de tekst</button><button class="knop" data-act="opnieuw">Gedaan, ga verder</button><button class="knop" data-act="uitloggen">Uitloggen</button></div>`),
  uit: () => uitleg('Welkom thuis', 'Log in met hetzelfde e-mailadres en wachtwoord als in Gymbie.', `<form class="deurf" data-form="login" novalidate>
      ${veld('E-mailadres', '<input id="l-mail" name="mail" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" required>')}
      ${veld('Wachtwoord', '<input id="l-ww" name="ww" type="password" autocomplete="current-password" required>')}
      <p class="deurfout" id="l-fout" role="alert"></p>
      <button class="knop geel" id="l-knop">Inloggen</button></form>
    <p class="deurklein">Nog geen account, of je wachtwoord vergeten? Regel dat in <a href="${GYMBIE}" target="_blank" rel="noopener">Gymbie</a> en kom daarna hier terug.</p>`),
  geenhuis: () => uitleg('Alleen of samen?', 'Begin een nieuw dashboard, of doe mee met iemand die al een Thuisbasis heeft.', `<div class="deurf">${veld('Hoe heet je?', '<input id="h-naam" maxlength="24" autocomplete="given-name">')}</div>
    <div class="keus"><form data-form="nieuwHuis"><h2>Nieuw beginnen</h2><p>Je kunt later iemand uitnodigen.</p><button class="knop geel">Begin een dashboard</button></form>
      <form data-form="meedoen"><h2>Meedoen</h2><p>Vraag om de code uit Instellingen, bij Samen.</p><input id="h-code" aria-label="Code" placeholder="Code van 8 tekens" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12"><button class="knop">Doe mee</button></form></div>
    <p class="deurfout" id="h-fout" role="alert"></p><p class="deurklein">Je bent ingelogd als ${esc(Wolk.email)}. <button data-act="uitloggen">Uitloggen</button></p>`),
  start: () => uitleg('Alles op één plek', 'Had je al een Thuisbasis in Claude? Zet dan je gegevens over. Anders staan jullie 16 gerechten klaar, met 16 nieuwe om te proberen.',
    `<div class="rij"><button class="knop geel" data-act="herstel">Mijn gegevens overzetten</button><button class="knop" data-act="begin" data-id="leeg">Leeg beginnen</button><button class="knop" data-act="begin" data-id="vb">Rondkijken met voorbeelden</button></div>
    <p class="deurklein">Overzetten: open je oude Thuisbasis, ga naar Instellingen, kies Back-up kopiëren en plak die hier.</p>`),
};
/* Welk scherm hoort er nu te staan? null = de app zelf. */
const deurStand = () => {
  const m = Store.modus; if (m === 'uit' || m === 'geenhuis') return m;
  if (!Store.klaar) return Store.probleem || (Store.traag ? 'traag' : 'laden');
  return inst().gestart ? null : 'start';
};

/* ---------- inloggen ---------- */
const LOGINFOUT = { invalid_credentials: 'E-mailadres of wachtwoord klopt niet.', email_not_confirmed: 'Je e-mailadres is nog niet bevestigd. Tik op de link in de e-mail die je van Gymbie kreeg.', over_request_rate_limit: 'Te vaak geprobeerd. Wacht een paar minuten.', offline: 'Geen verbinding. Controleer je internet.' };
FORM.login = async f => {
  const mail = $('#l-mail'), ww = $('#l-ww'), knop = $('#l-knop'), fout = $('#l-fout'); fout.textContent = '';
  if (!mail.value.trim()) return mail.focus(); if (!ww.value) return ww.focus();
  knop.disabled = true; knop.textContent = 'Bezig met inloggen…';
  try { await Store.login(mail.value.trim(), ww.value); }
  catch (e) { if (!f.isConnected) return; fout.textContent = LOGINFOUT[e.code] || (e.status === 429 ? LOGINFOUT.over_request_rate_limit : 'Inloggen lukt nu niet. Probeer het zo nog eens.'); knop.disabled = false; knop.textContent = 'Inloggen'; ww.select(); }
};
ACT.sqlKopie = async el => {
  let t; try { const r = await fetch('supabase/' + (el.dataset.id || 'thuisbasis.sql'), { cache: 'no-store' }); if (!r.ok) throw 0; t = await r.text(); } catch { return toast('De tekst ophalen lukt nu niet. Controleer je internet.'); }
  if (!await kopieer(t, 'Tekst gekopieerd. Plak hem in Supabase.')) dialoog('Tekst voor Supabase', `<p>Selecteer alles en kopieer het.</p><textarea rows="12" readonly aria-label="Tekst voor Supabase">${esc(t)}</textarea>`);
};
ACT.opnieuw = async el => { el.disabled = true; await Store.sync(); if (el.isConnected) { el.disabled = false; toast('Nog niet gelukt.'); } };
ACT.uitloggen = async () => {
  sluit(); if (await Store.uitloggen()) return toast('Je bent uitgelogd.');
  dialoog('Nog niet alles is opgeslagen', `<p>${Store.wacht} ${Store.wacht === 1 ? 'wijziging staat' : 'wijzigingen staan'} alleen op dit apparaat, omdat er geen verbinding is. Log je nu uit, dan gaan die verloren.</p><div class="rij"><button class="knop vol" data-act="sluit">Ingelogd blijven</button><button class="knop gevaar" data-act="uitloggenToch">Toch uitloggen</button></div>`);
};
ACT.uitloggenToch = () => { sluit(); Store.uitloggen(true); };

/* ---------- nieuw of meedoen ---------- */
const CODEFOUT = { onbekend: 'Deze code klopt niet of is verlopen. Vraag om een nieuwe.', te_vaak: 'Te vaak geprobeerd. Probeer het over een uur opnieuw.', vol: 'Dit dashboard heeft al 6 leden.', al_in_huis: 'Je doet al mee aan een dashboard. Herlaad de pagina.' };
const deurActie = async (f, wat) => {
  const naam = $('#h-naam').value.trim(), fout = $('#h-fout'), knop = $('button', f); fout.textContent = ''; if (!naam) { fout.textContent = 'Vul eerst je naam in.'; return $('#h-naam').focus(); }
  knop.disabled = true;
  try { const s = await wat(naam); if (s.stand && s.stand !== 'ok') fout.textContent = CODEFOUT[s.stand] || 'Dat lukt nu niet.'; }
  catch (e) { fout.textContent = e.code === 'offline' ? LOGINFOUT.offline : 'Dat lukt nu niet. Probeer het zo nog eens.'; }
  knop.disabled = false;
};
FORM.nieuwHuis = f => deurActie(f, naam => Store.nieuwHuis(naam));
FORM.meedoen = f => { const c = $('#h-code'); if (!c.value.trim()) return c.focus(); return deurActie(f, naam => Store.meedoen(c.value, naam)); };

/* ---------- wie doet er mee (in Instellingen) ---------- */
const samenBlok = () => `<h3>Samen</h3><ul class="regels">${Store.leden.map(l => `<li><div>${esc(l.naam || 'Zonder naam')}${l.id === Store.ik ? ' (jij)' : ''}</div>${Store.mij?.maker && l.id !== Store.ik ? `<button type="button" class="knop" data-act="lidWeg" data-id="${l.id}">Verwijderen</button>` : ''}</li>`).join('')}</ul>
  <p class="klein">Jullie delen het eten, de boodschappen en de gezamenlijke agenda. In die agenda komen alleen afspraken waar je Samen bij kiest. De rest van je planning, je taken, trainingen, gewoontes, slaap en notities ziet niemand anders.</p>
  <div class="rij" style="padding-top:8px">${Store.mij?.maker ? '<button type="button" class="knop" data-act="uitnodigen">Iemand uitnodigen</button>' : ''}${Store.leden.length > 1 ? '<button type="button" class="knop" data-act="verlaat">Niet meer meedoen</button>' : ''}</div>`;
ACT.uitnodigen = async () => {
  let r; try { r = await Store.code(); } catch { return toast('Dat lukt nu niet. Controleer je verbinding.'); }
  if (r.stand !== 'ok') return toast('Alleen wie het dashboard begon kan uitnodigen.');
  const code = r.code.slice(0, 4) + '-' + r.code.slice(4), adres = location.origin + location.pathname;
  dialoog('Iemand uitnodigen', `<p>Geef deze code door. Hij werkt één keer en blijft 24 uur geldig.</p><p class="groot num" style="text-align:center;letter-spacing:.06em">${esc(code)}</p>
    <ol class="stappen"><li>De ander maakt een account in Gymbie, als die er nog geen heeft.</li><li>Daarna opent die ${esc(adres)} en logt in.</li><li>Kies Meedoen en vul de code in.</li></ol>
    <div class="rij"><button class="knop vol duw" data-act="codeKopie" data-id="${esc(code)}">Kopieer als bericht</button></div>`);
};
ACT.codeKopie = async el => { if (!await kopieer(`Doe mee met onze Thuisbasis: ${location.origin + location.pathname}\nLog in met je Gymbie-account, kies Meedoen en vul deze code in: ${el.dataset.id} (24 uur geldig).`, 'Bericht gekopieerd')) toast('Kopiëren lukt hier niet.'); };
ACT.lidWeg = el => { const l = Store.lid(el.dataset.id); dialoog(`${l.naam || 'Dit lid'} verwijderen?`, `<p>${esc(l.naam || 'Dit lid')} ziet jullie gezamenlijke agenda, eten en boodschappen dan niet meer. De eigen planning, gewoontes en notities blijven van ${esc(l.naam || 'dit lid')} zelf.</p><div class="rij"><button class="knop" data-act="sluit">Annuleren</button><button class="knop gevaar duw" data-act="lidWegOk" data-id="${l.id}">Verwijderen</button></div>`); };
ACT.lidWegOk = async el => { try { await Store.lidWeg(el.dataset.id); sluit(); toast('Verwijderd'); } catch { toast('Dat lukt nu niet. Controleer je verbinding.'); } };
ACT.verlaat = () => dialoog('Niet meer meedoen?', '<p>Je ziet de gezamenlijke agenda, recepten en boodschappen dan niet meer. Terugkomen kan alleen met een nieuwe code. Je eigen planning, gewoontes, levenswiel en notities blijven bewaard.</p><div class="rij"><button class="knop" data-act="sluit">Blijven meedoen</button><button class="knop gevaar duw" data-act="verlaatOk">Stoppen</button></div>');
ACT.verlaatOk = async () => { try { await Store.verlaat(); sluit(); } catch { toast('Dat lukt nu niet. Controleer je verbinding.'); } };
