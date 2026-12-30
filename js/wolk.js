'use strict';
/* Verbinding met Supabase: inloggen met je Gymbie-account en gegevens halen en sturen.
   Het wachtwoord gaat rechtstreeks naar Supabase en wordt nergens bewaard. */

const Wolk = (() => {
  const BASIS = 'https://fmnwgjmzfbdbnjvujciw.supabase.co';
  const SLEUTEL = 'sb_publishable_XCosIuFi8OlnLSSVmPpeww_8RMp0iZC'; // openbare sleutel, staat ook in Gymbie
  const PLEK = 'thuisbasis.login';
  const uitLuisteraars = new Set();

  class WolkFout extends Error { constructor(code, status = 0, tekst = '') { super(tekst || code); this.code = code; this.status = status; } }

  const lees = () => { try { const s = JSON.parse(localStorage.getItem(PLEK)); return s?.verversen && s.ik ? s : null; } catch { return null; } };
  let sessie = lees();
  const bewaar = s => { sessie = s; try { s ? localStorage.setItem(PLEK, JSON.stringify(s)) : localStorage.removeItem(PLEK); } catch { /* blijft dan ingelogd tot je sluit */ } };
  const uitAntwoord = j => ({ token: j.access_token, verversen: j.refresh_token, tot: Date.now() + (j.expires_in || 3600) * 1000, ik: j.user.id, email: j.user.email });

  async function roep(pad, { method = 'GET', body, token, headers = {}, ms = 20000 } = {}) {
    const stop = new AbortController(), klok = setTimeout(() => stop.abort(), ms);
    const h = { apikey: SLEUTEL, ...headers }; if (token) h.Authorization = 'Bearer ' + token; if (body !== undefined) h['Content-Type'] = 'application/json';
    try {
      let r, t;
      try { r = await fetch(BASIS + pad, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: stop.signal }); t = await r.text(); }
      catch { throw new WolkFout('offline'); }
      let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* geen json */ }
      if (r.ok) return j;
      if (r.status >= 500) throw new WolkFout('offline', r.status);
      throw new WolkFout(j?.error_code || j?.code || 'fout', r.status, j?.msg || j?.message || j?.error_description || '');
    } finally { clearTimeout(klok); }
  }

  /* Verversen gebeurt hooguit één keer tegelijk, ook als Thuisbasis in twee vensters openstaat. */
  let bezig = null;
  const opSlot = f => navigator.locks?.request ? navigator.locks.request(PLEK, f) : f();
  const ververs = () => bezig ||= opSlot(async () => {
    const nu = lees(); if (!nu) { uit(); throw new WolkFout('uitgelogd', 401); }
    if (nu.token !== sessie?.token && nu.tot > Date.now() + 60000) { sessie = nu; return; }
    try { bewaar(uitAntwoord(await roep('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: nu.verversen } }))); }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) uit(); throw e; }
  }).finally(() => { bezig = null; });
  function uit() { uitLuisteraars.forEach(f => f()); bewaar(null); }

  async function api(pad, opt = {}) {
    if (!sessie) throw new WolkFout('uitgelogd', 401);
    if (sessie.tot < Date.now() + 60000) await ververs();
    try { return await roep(pad, { ...opt, token: sessie.token }); }
    catch (e) { if (e.status !== 401 || !sessie) throw e; sessie.tot = 0; await ververs(); return roep(pad, { ...opt, token: sessie.token }); }
  }

  /* In een ander venster in- of uitgelogd: hier meteen hetzelfde. */
  addEventListener('storage', e => { if (e.key !== PLEK) return; const s = lees(); const ander = s?.ik !== sessie?.ik; sessie = s; if (ander) location.reload(); });

  return {
    get ik() { return sessie?.ik || null; }, get email() { return sessie?.email || ''; },
    api, rpc: (naam, args = {}) => api('/rest/v1/rpc/' + naam, { method: 'POST', body: args }),
    async login(email, wachtwoord) { bewaar(uitAntwoord(await roep('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: wachtwoord } }))); },
    uitloggen() { const t = sessie?.token; bewaar(null); if (t) roep('/auth/v1/logout?scope=local', { method: 'POST', token: t }).catch(() => {}); },
    bijUit: f => uitLuisteraars.add(f),
  };
})();
