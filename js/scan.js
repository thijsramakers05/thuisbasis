'use strict';
/* Producten scannen: camera, foto of cijfers. Daarna de gegevens opzoeken bij Open Food Facts; alleen de cijfers van de code gaan daarheen. */

const Scan = (() => {
  const vak = $('#scan'), doek = document.createElement('canvas'); let stroom = null, klok = 0, klaar = null, beurt = 0;
  const meld = t => { const p = $('#scan-stand'); if (p) p.textContent = t; };
  const pauze = () => new Promise(r => setTimeout(r));
  function stop() { beurt++; clearTimeout(klok); stroom?.getTracks().forEach(t => t.stop()); stroom = null; const v = $('video', vak); if (v) v.srcObject = null; }
  function sluiten(code = null) { stop(); if (vak.open) vak.close(); vak.innerHTML = ''; const k = klaar; klaar = null; k?.(code); }

  /* Tekent een deel van het beeld op een doek en geeft de punten terug */
  function punten(bron, x, y, b, h, max) {
    const s = Math.min(1, max / Math.max(b, h)); doek.width = Math.max(1, Math.round(b * s)); doek.height = Math.max(1, Math.round(h * s));
    const g = doek.getContext('2d', { willReadFrequently: true }); g.drawImage(bron, x, y, b, h, 0, 0, doek.width, doek.height); return g.getImageData(0, 0, doek.width, doek.height);
  }
  function geenCamera(t) { $('.camera', vak).hidden = true; meld(t); }

  async function start() {
    stop(); const mij = beurt, v = $('video', vak); if (!v) return;
    if (!navigator.mediaDevices?.getUserMedia) return geenCamera('De camera werkt hier niet. Maak een foto van de code of typ de cijfers.');
    $('.camera', vak).hidden = false; meld('De camera wordt gestart…'); let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } } }); }
    catch (e) { if (mij === beurt) geenCamera(e.name === 'NotAllowedError' ? 'Thuisbasis mag de camera nog niet gebruiken. Geef toestemming, maak een foto van de code of typ de cijfers.' : 'Er is geen camera gevonden. Maak een foto van de code of typ de cijfers.'); return; }
    if (mij !== beurt) return s.getTracks().forEach(t => t.stop());
    stroom = s; v.srcObject = s; v.play().catch(() => {}); meld('Houd de streepjescode in het vak, op ongeveer 20 cm.');
    /* Twee keer inzoomen: dan hoef je minder dichtbij te komen en blijft het beeld scherp */
    const t = s.getVideoTracks()[0], kan = t.getCapabilities?.() || {}, wens = {};
    if (kan.zoom?.max > 1) wens.zoom = Math.min(2, kan.zoom.max); if (kan.focusMode?.includes?.('continuous')) wens.focusMode = 'continuous';
    if (Object.keys(wens).length) t.applyConstraints({ advanced: [wens] }).catch(() => {});
    $('#scan-lamp').hidden = !kan.torch;

    const begin = Date.now(); let ronde = 0, stem = new Map();
    const kijk = () => {
      if (mij !== beurt) return; let code = null;
      if (v.readyState >= 2 && v.videoWidth) {
        const r = v.getBoundingClientRect(), sch = Math.max(r.width / v.videoWidth, r.height / v.videoHeight) || 1, b = Math.min(v.videoWidth, r.width / sch) * .96, h = Math.min(v.videoHeight, r.height / sch) * .8;
        if (ronde++ % 14 === 0) stem = new Map();
        Streep.lees(punten(v, (v.videoWidth - b) / 2, (v.videoHeight - h) / 2, b, h, 1500), ronde % 3 ? [0, 90] : [0, 24, -24]).forEach((n, c) => stem.set(c, (stem.get(c) || 0) + n));
        code = Streep.beste(stem, 3);
        if (ronde === 90) meld('Lukt het niet? Zorg voor meer licht, ga iets verder weg of typ de cijfers.');
      } else if (Date.now() - begin > 5000) meld('Blijft het beeld zwart? Maak dan een foto van de code of typ de cijfers.');
      if (code) return gevonden(code); klok = setTimeout(kijk, 80);
    };
    kijk();
  }
  const gevonden = code => { navigator.vibrate?.(60); sluiten(code.length === 12 ? '0' + code : code); };

  /* Een foto mag ook schuin of groot zijn: probeer meer hoeken en maten */
  async function vanFoto(bestand) {
    let bron; try { bron = await createImageBitmap(bestand); } catch {
      bron = await new Promise((ok, mis) => { const f = new FileReader(); f.onerror = mis; f.onload = () => { const i = new Image(); i.onload = () => ok(i); i.onerror = mis; i.src = f.result; }; f.readAsDataURL(bestand); });
    }
    const b = bron.naturalWidth || bron.width, h = bron.naturalHeight || bron.height;
    for (const max of [1400, 2400, 800]) for (const hoeken of [[0, 90], [-22, 22, 68, 112], [45, 135]]) {
      const code = Streep.beste(Streep.lees(punten(bron, 0, 0, b, h, max), hoeken, 44)); if (code) return code; await pauze();
    }
    return null;
  }
  async function foto(el) {
    const f = el.files[0]; el.value = ''; if (!f) return start(); const mij = beurt; meld('De foto wordt bekeken…'); await pauze();
    let code = null; try { code = await vanFoto(f); } catch { /* geen leesbare foto */ }
    if (mij !== beurt) return; if (code) return gevonden(code);
    await start(); meld('Geen streepjescode gevonden op de foto. Maak hem recht van voren en van dichtbij, of typ de cijfers.');
  }

  function open() {
    klaar?.(null); stop();
    vak.innerHTML = `<div class="dl"><div class="dkop"><h2 id="scan-t" tabindex="-1" autofocus>Streepjescode</h2><button type="button" class="ico" data-act="scanDicht" aria-label="Sluiten">${ic('kruis')}</button></div>
      <div class="camera"><video playsinline muted autoplay aria-label="Beeld van de camera"></video><i></i></div><p class="klein" id="scan-stand" role="status"></p>
      <div class="rij"><label class="knop bestand">${ic('camera')}Foto maken<input type="file" accept="image/*" capture="environment" data-wijzig="scanFoto" data-act="scanFotoKies"></label><button type="button" class="knop" id="scan-lamp" data-act="scanLamp" aria-pressed="false" hidden>${ic('zon')}Lamp</button></div>
      <form class="toevoeg" data-form="scanCode"><input id="scan-code" inputmode="numeric" autocomplete="off" maxlength="20" aria-label="Cijfers onder de streepjescode" placeholder="Of typ de cijfers"><button class="knop">Zoek op</button></form></div>`;
    if (!vak.open) vak.showModal(); vak.scrollTop = 0; start();
    return new Promise(r => { klaar = r; });
  }
  ACT.scanDicht = () => sluiten();
  /* De camera kan maar door één tegelijk gebruikt worden, dus stop hem voordat het fotoscherm opengaat */
  ACT.scanFotoKies = () => stop();
  WIJZIG.scanFoto = foto;
  ACT.scanLamp = el => { const aan = el.getAttribute('aria-pressed') !== 'true'; stroom?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: aan }] }).then(() => el.setAttribute('aria-pressed', aan), () => { el.hidden = true; }); };
  FORM.scanCode = () => { const e = $('#scan-code'), c = e.value.replace(/\D/g, ''); if (Streep.geldig(c)) return gevonden(c); meld(c ? 'Deze cijfers kloppen niet. Kijk of je ze allemaal hebt, ook het eerste en het laatste.' : 'Typ de cijfers die onder de streepjes staan.'); e.focus(); };
  vak.addEventListener('close', () => { if (!vak.open && klaar) sluiten(); });
  vak.addEventListener('click', e => { if (e.target === vak) sluiten(); });
  vak.addEventListener('cancel', e => { if (e.target === vak) { e.preventDefault(); sluiten(); } else { e.stopPropagation(); start(); } }); // Esc, of het fotoscherm gesloten zonder foto
  document.addEventListener('visibilitychange', () => { if (!vak.open) return; if (document.hidden) stop(); else if (!stroom) setTimeout(() => { if (vak.open && !stroom && $('#scan-stand').textContent !== 'De foto wordt bekeken…') start(); }, 700); });
  return { open, vanFoto };
})();

/* ---------- product opzoeken ---------- */
const WINKELMERK = /^(albert heijn|ah|jumbo|lidl|aldi|plus|spar|dirk|coop|hema|1 de beste|g'?woon|perfekt|markant)('s)?( (basic|biologisch|bio|excellent|terra|huismerk))?\s+(?=\S)/i;
/* De lijst wordt door iedereen aangevuld, dus alles wordt nagekeken en ingekort */
function productVan(p) {
  const per = k => { const x = parseFloat(p.nutriments?.[k + '_100g']); return x >= 0 && x <= 100 ? Math.round(x * 10) / 10 : null; }, tekst = x => typeof x === 'string' ? x.replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim() : '';
  const vol = (tekst(p.product_name_nl) || tekst(p.product_name)).slice(0, 80);
  const naam = vol.replace(WINKELMERK, '').replace(/\(.*?\)/g, ' ').replace(/\b(\d+\s*[x×]\s*)?\d+([.,]\d+)?\s*(kg|gr?|gram|ml|cl|dl|l|liter|stuks?)\b\.?/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–,.:]+|[\s\-–,.:]+$/g, '').slice(0, 60);
  const m = tekst(p.quantity).match(/(\d+\s*[x×*]\s*)?\d+([.,]\d+)?\s*(kg|gram|gr|g|ml|cl|dl|liter|litre|l|stuks?|st|eieren)\b/i); let n = null, u = '';
  if (m) { const g = leesIng(m[0].replace('*', 'x').replace(/litre$/i, 'l').replace(/(st|eieren)$/i, 'stuks') + ' x'); n = g.n; u = g.u; }
  else if (+p.product_quantity > 0) { n = +p.product_quantity; u = p.product_quantity_unit === 'ml' ? 'ml' : 'g'; }
  if (!(n > 0 && n <= 50000)) { n = null; u = ''; }
  const w = { eiwit: per('proteins'), kh: per('carbohydrates'), vet: per('fat') }; if ((w.eiwit || 0) + (w.kh || 0) + (w.vet || 0) > 101) w.eiwit = w.kh = w.vet = null;
  return { vol, naam: naam || vol.slice(0, 60), n, u, ...w };
}
async function zoekProduct(code) {
  const af = new AbortController(), t = setTimeout(() => af.abort(), 9000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_nl,quantity,product_quantity,product_quantity_unit,nutriments`, { signal: af.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 404) return { stand: 'onbekend' }; if (!r.ok) return { stand: 'fout' };
    const j = await r.json(), p = j.product && productVan(j.product); return p?.naam ? { stand: 'ok', ...p } : { stand: 'onbekend' };
  } catch { return { stand: 'fout' }; } finally { clearTimeout(t); }
}
/* Wat je bij een code invult wordt onthouden, voor iedereen in huis. In codes die met een 2 beginnen zit vaak het gewicht of de prijs, daarvan telt alleen het begin. */
const codeId = c => 'code.' + (/^2\d{12}$/.test(c) ? c.slice(0, 7) : c);

/* Namen uit jullie recepten en lijsten die op dit product lijken: "scharrelkipfilet" hoort bij "kipfilet" */
function lijktOp(naam) {
  const delen = s => sleutel(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(x => ENKEL[x] || x), p = delen(naam.replace(/ (met|in|op|zonder) .*$/i, '')), zelf = sleutel(naam);
  const namen = new Set([...Store.lijst('recept').flatMap(r => (r.ing || []).map(i => sleutel(leesIng(i).naam))), ...['voorraad', 'vast', 'extra'].flatMap(k => Store.lijst(k).map(x => sleutel(x.naam)))]);
  if (namen.has(zelf)) return []; const past = (x, y) => x === y || (x.length > 3 && y.includes(x)) || (y.length > 3 && x.startsWith(y) && x.length - y.length < 4);
  return [...namen].filter(k => { const w = delen(k); return w.length && w.every(x => p.some(y => past(x, y))); }).sort((a, b) => b.length - a.length).slice(0, 4);
}

/* ---------- scannen bij de voorraad ---------- */
let scanDoor = false;
ACT.vrScan = async () => {
  scanDoor = false; const code = await Scan.open(); if (!code) return;
  const ken = Store.haal('inst', codeId(code)); let p = ken;
  if (!ken) {
    dialoog('Product opzoeken', '<p class="klein" id="scan-zoekt" role="status">Even zoeken naar dit product…</p>'); const hier = $('#scan-zoekt');
    p = await zoekProduct(code); if (!hier.isConnected) return;
  }
  const uitleg = ken ? 'Dit product ken ik nog van de vorige keer.' : { ok: `Gevonden: <b>${esc(p.vol)}</b>. Klopt er iets niet, pas het dan aan.`, onbekend: 'Dit product staat niet in de productlijst. Vul het één keer in, daarna herkent Thuisbasis het.', fout: 'Opzoeken lukt nu niet. Vul het zelf in, dan herkent Thuisbasis het de volgende keer.' }[p.stand];
  const naam = p.naam || '', keus = ken || !naam ? [] : lijktOp(naam);
  dialoog('In de voorraad', `<p class="klein" role="status">${uitleg}</p>${veld('Naam', `<input name="naam" id="s-naam" maxlength="60" autocomplete="off" value="${esc(naam)}">`)}
    ${keus.length ? `<div class="rij keuzes"><span class="klein">In jullie recepten en lijsten heet het misschien:</span>${keus.map(k => `<button type="button" class="knop" data-act="scanNaam" data-id="${esc(k)}">${esc(k)}</button>`).join('')}</div>` : ''}
    <div class="g3">${veld('Aantal', '<input type="number" name="aantal" id="s-aantal" min="1" step="1" inputmode="numeric" value="1">')}${veld('Inhoud', `<input name="inhoud" id="s-inhoud" value="${p.n ? esc(hoeveel(p.n, p.u)) : ''}" placeholder="Bijv. 500 g">`)}${veld('Waar', `<select name="plek" id="s-plek">${opties(['Koelkast', 'Vriezer', 'Kast'].map(x => [x, x]), p.plek || plekVan(naam))}</select>`)}</div>
    <div class="rij"><button type="button" class="knop" data-act="vrScanDoor">${ic('scan')}Opslaan en volgende</button><button class="knop vol duw">Opslaan</button></div>`,
  fd => {
    const door = scanDoor; scanDoor = false; const n = sleutel((fd.get('naam') || '').replace(/\s+/g, ' ').trim()); if (!n) { $('#s-naam').focus(); return false; }
    const g = leesIng((fd.get('inhoud') || '1').trim() + ' x'), per = g.n > 0 ? g.n : 1, keer = Math.max(1, Math.min(99, Math.round(+fd.get('aantal')) || 1)), plek = fd.get('plek');
    const altijd = Store.lijst('voorraad').some(y => y.genoeg && sleutel(y.naam) === n);
    doe(altijd ? `${hoofdletter(n)} staat al op altijd in huis` : `${hoofdletter(n)} toegevoegd: ${hoeveel(per * keer, g.u)}`, () => { Store.zet('inst', codeId(code), { naam: n, n: per, u: g.u, plek }); naarVoorraad(n, per * keer, g.u, plek); });
    if (door) setTimeout(ACT.vrScan);
  });
  if (!naam) $('#s-naam').focus();
};
ACT.vrScanDoor = el => { scanDoor = true; el.form.requestSubmit(); };
ACT.scanNaam = el => { $('#s-naam').value = el.dataset.id; $('#s-plek').value = plekVan(el.dataset.id); };

/* ---------- scannen bij een eigen ingrediënt ---------- */
ACT.ingScan = async () => {
  const code = await Scan.open(), hier = $('#ei-scan'); if (!code || !hier) return; const zeg = t => { hier.textContent = t; }; zeg('Even zoeken naar dit product…');
  const p = await zoekProduct(code); if (!hier.isConnected) return;
  if (p.stand !== 'ok') return zeg(p.stand === 'onbekend' ? 'Dit product staat niet in de productlijst. Neem de getallen over van de verpakking.' : 'Opzoeken lukt nu niet. Neem de getallen over van de verpakking.');
  const zet = (k, w) => { if (w != null) $('#ei-' + k).value = w; }, heeft = ['eiwit', 'kh', 'vet'].every(k => p[k] != null);
  if (!$('#ei-naam').value.trim()) zet('naam', p.naam); ['eiwit', 'kh', 'vet'].forEach(k => zet(k, p[k])); if (p.u === 'g' || p.u === 'ml') zet('inhoud', p.n);
  zeg(`Gevonden: ${p.vol}. ${heeft ? 'Controleer de getallen en vul zelf de prijs in.' : 'Niet alle voedingswaarden zijn bekend, vul die aan van de verpakking.'}`);
};
