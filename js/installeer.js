'use strict';
/* Thuisbasis als eigen app op laptop en telefoon, werken zonder internet en nieuwe versies. */

const Installeer = (() => {
  const HINT = 'thuisbasis.hint', UA = navigator.userAgent;
  const iphone = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), edge = /Edg\//.test(UA), windows = /Windows/.test(UA);
  const los = () => matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)').matches || navigator.standalone === true;
  let vraag = null, wacht = null, vernieuwen = false;
  const gezien = () => { try { return localStorage.getItem(HINT) === 'weg'; } catch { return true; } };

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); vraag = e; teken(); });
  addEventListener('appinstalled', () => { vraag = null; hintWeg(); toast('Thuisbasis is geïnstalleerd.'); });
  const hintWeg = () => { try { localStorage.setItem(HINT, 'weg'); } catch { /* komt dan nog eens terug */ } teken(); };

  const stappen = () => iphone ? ['Open deze pagina in Safari.', 'Tik op het deelknopje (vierkant met pijl omhoog).', 'Kies Zet op beginscherm en tik op Voeg toe.', 'Open Thuisbasis voortaan met het nieuwe icoon en log daar één keer in.']
    : edge ? ['Klik rechtsboven op de drie puntjes.', 'Kies Meer hulpprogramma\'s, dan Apps, dan Deze site installeren als app.', 'Klik op Installeren.'] : ['Open het menu van je browser.', 'Kies App installeren of Toevoegen aan startscherm.'];
  const extra = windows ? '<p class="klein">Edge vraagt daarna wat je wilt. Zet Vastmaken aan de taakbalk aan. Kies ook Automatisch starten bij aanmelden op het apparaat, dan staat Thuisbasis klaar zodra je inlogt op je laptop.</p>' : '';
  ACT.installeer = async () => {
    if (vraag) { const v = vraag; vraag = null; sluit(); v.prompt(); const k = await v.userChoice.catch(() => null); if (k?.outcome === 'accepted') hintWeg(); return teken(); }
    dialoog('Thuisbasis installeren', `<ol class="stappen">${stappen().map(s => `<li>${s}</li>`).join('')}</ol>${extra}<div class="rij"><button class="knop vol duw" data-act="hintWeg">Begrepen</button></div>`);
  };
  ACT.hintWeg = () => { sluit(); hintWeg(); };

  /* Nieuwe versie: staat eerst klaar en gaat pas aan als je op Vernieuwen tikt, zodat je niets kwijtraakt waar je mee bezig bent. */
  const klaar = w => { wacht = w; teken(); };
  ACT.vernieuw = () => { notKlaar(); Store.vastleggen(); vernieuwen = true; wacht?.postMessage('nu'); setTimeout(() => location.reload(), 3000); };
  async function start() {
    if (!('serviceWorker' in navigator) || (location.hostname === 'localhost' && !location.search.includes('sw'))) return; // op de testcomputer alleen met ?sw
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (vernieuwen) location.reload(); });
    try {
      const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); if (r.waiting && navigator.serviceWorker.controller) klaar(r.waiting);
      r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed' && navigator.serviceWorker.controller) klaar(n); }); });
      setInterval(() => { if (!document.hidden) r.update().catch(() => {}); }, 36e5);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
    } catch (e) { console.warn('Werken zonder internet staat uit', e.message); }
  }
  return {
    start, los, iphone,
    balk: stil => wacht ? '<p class="voorbeeld">Er is een nieuwe versie van Thuisbasis. <button data-act="vernieuw">Vernieuwen</button></p>'
      : !stil && !los() && !gezien() ? `<p class="voorbeeld">Zet Thuisbasis als app op ${iphone ? 'je beginscherm' : windows ? 'je laptop' : 'dit apparaat'}. <button data-act="installeer">${vraag ? 'Installeren' : 'Zo werkt het'}</button><button data-act="hintWeg">Niet nu</button></p>` : '',
    blok: () => los() ? '<p class="klein">Thuisbasis draait hier als app.</p>' : '<button type="button" class="knop" data-act="installeer">Installeer als app</button>',
  };
})();
