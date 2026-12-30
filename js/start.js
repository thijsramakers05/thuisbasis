'use strict';
/* Instellingen, back-up en alles aan elkaar knopen. */

ACT.begin = el => {
  const vb = el.dataset.id === 'vb';
  Store.actie(() => {
    (vb ? voorbeelden() : startRecepten().map(([id, r]) => ['recept', id, r])).forEach(([k, id, d]) => Store.zet(k, id, d));
    Store.zet('inst', 'algemeen', { gestart: true, voorbeeld: vb });
  });
};
ACT.voorbeeldenWeg = () => doe('Voorbeelden gewist', () => { Store.ALLE.forEach(k => Store.lijst(k).filter(x => x.vb).forEach(x => Store.weg(k, x.id))); Store.wijzig('inst', 'algemeen', { voorbeeld: false }); });

ACT.instellingen = () => {
  const i = inst(), e = eigen(), c = (n, t, aan) => `<label class="ch"><input type="checkbox" name="${n}"${aan ? ' checked' : ''}>${t}</label>`, ander = anderNaam() || 'de ander';
  const gym = { ok: 'Je trainingen lopen gelijk met je weekschema.', leeg: 'Nog geen weekschema gevonden in Gymbie.', fout: 'Gymbie lezen lukt nu niet.' }[Gymbie.stand] || 'Je weekschema komt vanzelf hierheen.';
  dialoog('Instellingen', `<div class="g2">${veld('Naam van jullie dashboard', `<input name="naam" id="f-naam" value="${esc(i.naam)}" maxlength="24">`)}${veld('Hoe heet jij?', `<input name="jij" id="f-jij" value="${esc(Store.mij?.naam || '')}" maxlength="24">`)}</div>
    ${veld('Weergave op dit apparaat', `<select name="weergave" id="f-weergave">${opties([['donker', 'Donker'], ['licht', 'Licht'], ['telefoon', 'Wisselt mee met je toestel']], document.documentElement.dataset.weergave)}</select>`)}
    ${veld('Nooit voorstellen, met komma ertussen', `<input name="nooit" id="f-nooit" value="${esc(i.nooit)}" placeholder="Bijvoorbeeld garnalen, pinda">`)}
    ${veld(apartMij() ? `Lust jij niet, ${esc(ander)} wel` : `Lust ${esc(ander)} niet, jij wel`, `<input name="apart" id="f-apart" value="${esc(i.apart)}">`)}
    ${veld('Slaapdoel in uren', `<input type="number" name="slaapdoel" id="f-sd" min="4" max="12" step="0.5" value="${e.slaapdoel}">`)}
    <div><h3>Seintjes bovenaan Vandaag</h3>${c('seinVries', 'Vlees of vis uit de vriezer halen', i.seinVries)}${c('seinTaak', 'Taken die zijn blijven liggen', e.seinTaak)}${c('seinGewoonte', "Gewoontes die 's avonds nog open staan", e.seinGewoonte)}${c('seinSpul', 'Spullen die je snel nodig hebt', e.seinSpul)}</div>
    <div><h3>Meldingen</h3><p class="klein">${Melding.stand() === 'aan' ? 'Staan aan op dit toestel.' : 'Krijg een seintje op je telefoon, ook als Thuisbasis dicht is.'}</p><div class="rij" style="padding-top:8px"><button type="button" class="knop" data-act="meldingen">Meldingen instellen</button></div></div>
    <div><h3>Gymbie</h3>${c('gymbie', 'Mijn trainingen uit Gymbie laten zien', e.gymbie)}<p class="klein">${gym} Alleen het schema, de namen en de tijden worden gebruikt.</p></div>
    <div><h3>Agenda's</h3><p class="klein">${Agenda.lijst().length ? 'Je bent geabonneerd op ' + esc(Agenda.lijst().map(Agenda.naam).join(', ')) + '.' : 'Laat wedstrijden, een rooster of een andere agenda zien in Vandaag en Week.'}</p><div class="rij" style="padding-top:8px"><button type="button" class="knop" data-act="agendaLijst">Agenda's beheren</button></div></div>
    <div>${samenBlok()}</div>
    <div><h3>App</h3><div class="rij" style="padding-top:8px">${Installeer.blok()}</div></div>
    <div><h3>Back-up</h3><p class="klein">${Store.traag ? `Geen verbinding. ${Store.wacht ? `${Store.wacht} ${Store.wacht === 1 ? 'wijziging wacht' : 'wijzigingen wachten'} op versturen.` : ''}` : 'Je gegevens lopen gelijk op al je apparaten.'}</p><div class="rij" style="padding-top:8px"><button type="button" class="knop" data-act="backup">Back-up kopiëren</button><button type="button" class="knop" data-act="herstel">Back-up terugzetten</button></div></div>
    <div><h3>Account</h3><p class="klein">Ingelogd als ${esc(Wolk.email)}</p><div class="rij" style="padding-top:8px"><button type="button" class="knop" data-act="uitloggen">Uitloggen</button>${heeftVb() ? '<button type="button" class="knop gevaar" data-act="wisDialoog">Voorbeelden wissen</button>' : ''}</div></div>
    <div class="rij voet"><button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const t = k => (fd.get(k) || '').trim(), aan = k => !!fd.get(k), naam = t('jij');
    document.documentElement.dataset.weergave = t('weergave'); try { localStorage.setItem('thuisbasis.weergave', t('weergave')); } catch { /* geldt dan tot je de pagina sluit */ }
    doe('Instellingen opgeslagen', () => {
      const deel = { naam: t('naam') || 'Thuisbasis', nooit: t('nooit'), apart: t('apart'), seinVries: aan('seinVries') }; if (deel.apart !== i.apart && !i.apart) deel.apartVan = Store.ik;
      if (Object.keys(deel).some(k => deel[k] !== i[k])) Store.wijzig('inst', 'algemeen', deel);
      Store.wijzig('eigen', 'algemeen', { slaapdoel: +t('slaapdoel') || 8, seinTaak: aan('seinTaak'), seinGewoonte: aan('seinGewoonte'), seinSpul: aan('seinSpul'), gymbie: aan('gymbie') });
    });
    if (aan('gymbie') !== e.gymbie) aan('gymbie') ? Gymbie.sync(true) : Gymbie.weg();
    if (naam && naam !== Store.mij?.naam) Store.zetNaam(naam).catch(() => toast('Je naam wijzigen lukt nu niet. Controleer je verbinding.'));
  });
};
ACT.wisDialoog = () => { sluit(); ACT.voorbeeldenWeg(); };
ACT.backup = async () => { const t = JSON.stringify({ app: 'thuisbasis', versie: 1, gegevens: Store.alles() }); if (await kopieer(t, 'Back-up gekopieerd. Plak hem in een notitie of bestand.')) return; dialoog('Back-up', `<p>Selecteer alles en kopieer het.</p><textarea rows="10" readonly aria-label="Back-up">${esc(t)}</textarea>`); };
ACT.herstel = () => dialoog(inst().gestart ? 'Back-up terugzetten' : 'Gegevens overzetten', `<p>${inst().gestart ? 'Plak je back-up. Wat al bestaat wordt overschreven, de rest blijft staan.' : 'Open je oude Thuisbasis, ga naar Instellingen en kies Back-up kopiëren. Plak het hier.'}</p><textarea name="b" id="f-b" rows="8" aria-label="Back-up"></textarea><div class="rij"><button class="knop vol duw">${inst().gestart ? 'Terugzetten' : 'Overzetten'}</button></div>`, fd => {
  let g; try { const j = JSON.parse(fd.get('b')); g = j.app === 'thuisbasis' && j.gegevens; } catch { g = null; }
  if (!g || typeof g !== 'object') { toast('Dit is geen geldige back-up. Kopieer hem opnieuw, helemaal van begin tot eind.'); return false; }
  const eerst = !inst().gestart; let n = 0;
  doe('', () => {
    Store.ALLE.forEach(k => { for (const [id, v] of Object.entries(g[k] || {})) if (v && typeof v === 'object' && !Array.isArray(v) && /^[\w.~:@+-]{1,120}$/.test(id) && !((k === 'training' || id.startsWith('training.')) && v.van)) { Store.zet(k, id, v); n++; } });
    if (!inst().gestart) Store.wijzig('inst', 'algemeen', { gestart: true });
  });
  toast(`${n} onderdelen ${eerst ? 'overgezet' : 'teruggezet'}.`); Gymbie.sync(true);
});

{
  $('#b-inst').innerHTML = ic('tand');
  const bij = (soort, kaart, sleutelNaam) => document.addEventListener(soort, e => { const el = e.target.closest?.(`[data-${sleutelNaam}]`); if (el && !el.disabled) kaart[el.dataset[sleutelNaam]]?.(el, e); });
  bij('click', ACT, 'act'); bij('change', WIJZIG, 'wijzig'); bij('input', TYP, 'typ');
  document.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target; if (f.dataset.form) return FORM[f.dataset.form]?.(f);
    if (opslaan && f.closest('#dlg')) { const o = opslaan; if (o(new FormData(f), f) !== false && opslaan === o) sluit(); }
  });
  document.addEventListener('keydown', e => { if (e.target.id === 'snel' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ACT.snelSorteer(); } });
  const dlg = $('#dlg'); dlg.addEventListener('click', e => { if (e.target === dlg) sluit(); }); dlg.addEventListener('close', () => { if (!dlg.open) opslaan = null; });
  const route = () => { const h = location.hash.slice(1); notKlaar(); S.view = VIEWS[h] ? h : 'vandaag'; teken(); scrollTo(0, 0); };
  addEventListener('scroll', () => $('#top').classList.toggle('los', scrollY > 12), { passive: true });
  addEventListener('hashchange', route);

  /* Gelijk lopen: bij openen, bij terugkomen, en zolang het scherm open is regelmatig. In de winkel vaker. */
  const bijwerken = () => { Store.sync(); Gymbie.sync(); Agenda.sync(); };
  addEventListener('pagehide', () => { notKlaar(); Store.vastleggen(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { notKlaar(); Store.vastleggen(); Melding.nu(); if (Store.wacht) Store.sync(); } else { teken(); bijwerken(); } });
  addEventListener('online', bijwerken); addEventListener('focus', () => { if (Date.now() - Store.laatst > 5000) bijwerken(); });
  setInterval(() => { if (!document.hidden && Store.ik && Date.now() - Store.laatst > (S.view === 'boodschappen' ? 8000 : 25000)) bijwerken(); }, 4000);
  setInterval(() => { if (!document.hidden && !$('.blok.sleep')) teken(); }, 60000);
  Store.bij(() => { if (!$('.blok.sleep')) teken(); Gymbie.sync(); Agenda.sync(); receptenBij(); Melding.straks(); }); Store.bijFout(t => toast(t));

  if (VIEWS[location.hash.slice(1)]) S.view = location.hash.slice(1);
  Store.start(); Installeer.start();
}
