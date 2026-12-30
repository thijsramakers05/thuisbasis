'use strict';
/* Trainingen uit Gymbie. Leest alleen, en alleen je eigen gegevens: weekschema, losse dagen, namen van workouts en
   oefeningen, en wanneer je getraind hebt. Gelogde gewichten, foto's en voeding worden niet opgehaald.
   De regels voor "wat staat er op een dag" zijn dezelfde als in js/plan.js van Gymbie. */

const Gymbie = (() => {
  const SPORT = { run: 'Hardlopen', bike: 'Wielrennen', swim: 'Zwemmen', strength: 'Krachttraining' };
  const sport = s => SPORT[s] ? s : 'run';
  const dagen = (a, b) => Math.round((dat(b) - dat(a)) / 864e5);
  const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };

  /* ---------- schema van één dag (zuiver rekenwerk, zonder opslag) ---------- */
  function rekenaar({ routines, dagplan, workouts, sessies }, nu) {
    const eenmalig = r => r.mode === 'once', actief = routines.find(r => r.on && !eenmalig(r)) || null;
    const eenmaligOp = d => routines.find(r => eenmalig(r) && r.week && r.week <= d && d <= plus(r.week, 6)) || null;
    const routineOp = d => eenmaligOp(d) || actief;
    const cardio = s => s.soort === 'cardio';
    const index = (r, d) => { if (r.mode !== 'cycle') return (dow(d) + 6) % 7; const n = r.days.length; return n ? ((dagen(r.start || r.from || nu, d) % n) + n) % n : -1; };
    const geldig = l => (l || []).filter(i => i.t === 'tpl' ? workouts.has(i.id) : i.t === 'cardio');
    const routineItems = (d, r) => r ? geldig(r.days[index(r, d)]) : [];
    const planOp = d => { const eigen = dagplan.get(d); if (eigen) return { items: geldig(eigen.items), voor: false }; const r = routineOp(d); return { items: routineItems(d, r), voor: !!(r?.from && d < r.from) }; };
    const itemKey = i => i.t === 'tpl' ? 'tpl:' + i.id : 'cardio:' + i.sport;
    const itemNaam = i => i.t === 'tpl' ? workouts.get(i.id)?.name || 'Workout' : i.label || SPORT[sport(i.sport)];
    /* Alle items met 'or' samen zijn één keuze: één ervan doen is genoeg. */
    function onderdelen(items) {
      const of = items.filter(i => i.or), uit = []; let gehad = false;
      for (const i of items) {
        if (i.or && of.length > 1) { if (gehad) continue; gehad = true; uit.push({ keuze: true, opties: of, opt: of.some(x => x.opt), key: 'or:' + [...new Set(of.map(itemKey))].sort().join('|') }); }
        else uit.push({ keuze: false, opties: [i], opt: !!i.opt, key: itemKey(i) });
      }
      return uit;
    }
    const opDag = d => sessies.filter(s => s.datum === d).sort((a, b) => a.start - b.start);
    const precies = (i, s) => i.t === 'tpl' ? !cardio(s) && s.tpl === i.id : cardio(s) && sport(s.sport) === i.sport;
    const ruim = (i, s) => i.t === 'tpl' && !cardio(s);
    const cache = new Map();
    function koppel(d) {
      if (cache.has(d)) return cache.get(d);
      const { items, voor } = planOp(d), gedaan = opDag(d), op = new Set(), delen = onderdelen(items).map(u => ({ ...u, s: null, item: null }));
      const ronde = (l, past) => l.forEach(u => { if (u.s) return; for (const s of gedaan) { if (op.has(s.id)) continue; const i = u.opties.find(o => past(o, s)); if (i) { u.s = s; u.item = i; op.add(s.id); return; } } });
      const vast = delen.filter(u => !u.opt), los = delen.filter(u => u.opt); ronde(vast, precies); ronde(los, precies); ronde(vast, ruim); ronde(los, ruim);
      const r = { d, delen, gedaan, extra: gedaan.filter(s => !op.has(s.id)), voor }; cache.set(d, r); return r;
    }
    /* "Of rust": hetzelfde onderdeel op meer dagen is samen één doel per week (of per ronde van de cyclus). */
    function periode(d) {
      const een = eenmaligOp(d); let begin = een ? een.week : maandagVan(d), n = 7;
      if (!een && actief?.mode === 'cycle' && actief.days.length) { begin = plus(d, -index(actief, d)); n = actief.days.length; }
      return { r: een || actief, dagen: Array.from({ length: n }, (_, i) => koppel(plus(begin, i))) };
    }
    const inGroep = (key, s) => (key.startsWith('or:') ? key.slice(3).split('|') : [key]).some(k => k.startsWith('tpl:') ? !cardio(s) && s.tpl === k.slice(4) : cardio(s) && 'cardio:' + sport(s.sport) === k);
    function doelGehaald(key, p) {
      const g = new Map(); for (const x of p.dagen) for (const u of x.delen) if (u.opt) { const y = g.get(u.key) || { kans: 0, raak: 0 }; y.kans++; if (u.s) y.raak++; g.set(u.key, y); }
      for (const x of p.dagen) for (const s of x.extra) for (const [k, y] of g) if (inGroep(k, s)) { y.raak++; break; }
      const y = g.get(key), doel = Math.min(14, Math.max(1, Math.round(+p.r?.optN?.[key]) || 1)); return y.raak >= Math.min(doel, y.kans);
    }
    const sNaam = s => cardio(s) ? s.naam || SPORT[sport(s.sport)] : s.naam || workouts.get(s.tpl)?.name || 'Workout';

    return function dag(d) {
      const k = koppel(d), uit = []; let p = null;
      for (const u of k.delen) {
        if (u.s) { uit.push({ key: u.key, naam: cardio(u.s) ? itemNaam(u.item) : u.s.naam || itemNaam(u.item), tpl: u.s.tpl, s: u.s }); continue; }
        if (d < nu && (u.opt || k.voor)) continue;
        if (u.opt) { p ||= periode(d); if (doelGehaald(u.key, p)) continue; }
        let over = u.opties;
        if (u.keuze && d >= nu) { p ||= periode(d); const anders = p.dagen.filter(x => x.d !== d).flatMap(x => x.gedaan), l = u.opties.filter(o => !anders.some(s => precies(o, s))); if (l.length) over = l; }
        const tpl = over.length === 1 && over[0].t === 'tpl' ? over[0].id : null;
        uit.push({ key: u.key, naam: [...new Set(over.map(itemNaam))].concat(u.opt ? ['rust'] : []).join(' of '), tpl, s: null });
      }
      k.extra.forEach(s => uit.push({ key: 'x:' + s.id, naam: sNaam(s), tpl: s.tpl, s }));
      return uit;
    };
  }

  /* Duurschema (modus Duur in Gymbie): trainingen met een vaste dag die nog open staan. */
  function duurschema({ schemas, tekens, duur, sessies }, nu, tot) {
    if (!duur?.on) return [];
    const s = schemas.find(x => x.id === duur.active) || [...schemas].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0]; if (!s) return [];
    const klaar = id => tekens.has(s.id + '|' + id) || sessies.some(x => x.ep === s.id + '|' + id), uit = [];
    for (const w of s.weeks || []) for (const t of w.sessions || []) {
      if (!t.day || !/^\d{4}-\d\d-\d\d$/.test(w.start || '') || klaar(t.id)) continue;
      const d = [0, 1, 2, 3, 4, 5, 6].map(i => plus(w.start, i)).find(x => (dow(x) + 6) % 7 + 1 === t.day);
      if (d >= nu && d <= tot) uit.push({ datum: d, key: 'ep:' + s.id + '|' + t.id, naam: (t.title || t.label || SPORT[t.sport] || 'Duurtraining') + (t.opt ? ' of rust' : ''), minuten: t.minutes || null });
    }
    return uit;
  }

  /* ---------- ophalen ---------- */
  const PAD = '/rest/v1/records?user_id=eq.', DEEL = 1000;
  async function haalOp(vanaf) {
    const q = async (select, filter) => { const uit = []; for (let n = 0; ; n += DEEL) { const r = await Wolk.api(`${PAD}${Wolk.ik}&deleted=eq.false&select=${select}&${filter}&order=kind.asc,id.asc&limit=${DEEL}&offset=${n}`); uit.push(...r); if (r.length < DEEL) return uit; } };
    const start = dat(vanaf).setHours(0, 0, 0, 0);
    const [schema, workouts, oefeningen, sessies] = await Promise.all([
      q('kind,id,data', 'kind=in.(routine,planday,endplan,endmark,endset)'),
      q('id,name:data->>name,items:data->items', 'kind=eq.template'),
      q('id,name:data->>name', 'kind=eq.exercise'),
      q('id,start:data->start,eind:data->end,tpl:data->>templateId,naam:data->>name,soort:data->>kind,sport:data->>sport,ep:data->>ep,oud:data->imported', 'kind=eq.session&data->start=gte.' + start),
    ]);
    const soort = k => schema.filter(r => r.kind === k && r.data);
    return {
      routines: soort('routine').map(r => ({ days: [], ...r.data, id: r.id })), dagplan: new Map(soort('planday').map(r => [r.id, r.data])),
      schemas: soort('endplan').map(r => ({ ...r.data, id: r.id })), tekens: new Map(soort('endmark').map(r => [r.id, r.data])), duur: soort('endset')[0]?.data || null,
      workouts: new Map(workouts.map(w => [w.id, w])), oefeningen: new Map(oefeningen.map(o => [o.id, o.name])),
      sessies: sessies.filter(s => !s.oud && s.start).map(s => ({ ...s, datum: iso(new Date(s.start)) })),
    };
  }

  /* ---------- in Thuisbasis zetten ---------- */
  function verwerk(g, nu = vandaag()) {
    const van = plus(maandagVan(nu), -7), tot = plus(nu, 27), dag = rekenaar(g, nu), ik = Store.ik, nieuw = new Map();
    const oude = Store.lijst('training').filter(t => t.van === ik && t.bron === 'gymbie'), vaak = [...oude].sort((a, b) => b.datum.localeCompare(a.datum));
    const minuten = s => s.eind > s.start ? Math.min(600, Math.max(5, Math.round((s.eind - s.start) / 60000))) : null;
    const duurVan = tpl => { const l = g.sessies.filter(s => tpl && s.tpl === tpl && minuten(s)).map(minuten); return l.length ? Math.round(l.reduce((a, b) => a + b) / l.length / 5) * 5 || 5 : null; };
    const zet = (d, x) => {
      const k = hash(x.key); let id = `g-${ik.slice(0, 8)}-${d}-${k}`; while (nieuw.has(id)) id += 'b';
      const er = Store.haal('training', id), w = x.tpl && g.workouts.get(x.tpl), s = x.s, u = s && new Date(s.start);
      const zelfdeDag = vaak.filter(t => t.tijd && dow(t.datum) === dow(d)), eerder = er || d < nu ? null : zelfdeDag.find(t => t.k === k) || zelfdeDag[0], tijd = (er || eerder)?.tijd ?? null, meld = (er || eerder)?.meld ?? null;
      nieuw.set(id, { naam: x.naam.slice(0, 80), datum: d, tijd, duur: er?.zelf ? er.duur : x.minuten || duurVan(x.tpl) || er?.duur || 70, zelf: !!er?.zelf, gedaan: !!s, echt: s ? `${pad(u.getHours())}:${pad(u.getMinutes())}` : null, echtDuur: s ? minuten(s) : null,
        ...(meld ? { meld } : {}), oefeningen: w ? (w.items || []).map(i => g.oefeningen.get(i.exerciseId)).filter(Boolean).slice(0, 20) : [], bron: 'gymbie', van: ik, k });
    };
    for (let d = van; d <= tot; d = plus(d, 1)) dag(d).forEach(x => zet(d, x));
    duurschema(g, nu, tot).forEach(x => zet(x.datum, x));
    const vorm = t => JSON.stringify(['naam', 'datum', 'tijd', 'duur', 'zelf', 'gedaan', 'echt', 'echtDuur', 'oefeningen', 'k'].map(x => t[x] ?? null));
    for (const [id, t] of nieuw) { const er = Store.haal('training', id); if (!er || vorm(er) !== vorm(t)) Store.zet('training', id, t); }
    oude.filter(t => t.datum >= van && !nieuw.has(t.id)).forEach(t => Store.weg('training', t.id));
    if (nieuw.size) Store.lijst('training').filter(t => t.vb).forEach(t => Store.weg('training', t.id));
    return nieuw.size;
  }

  let bezig = false, laatst = 0, merk = '', stand = 'nog niet', wie = null;
  async function sync(nu = false) {
    if (Store.ik !== wie) { wie = Store.ik; laatst = 0; merk = ''; stand = 'nog niet'; }
    if (bezig || !Store.klaar || !inst().gestart || !eigen().gymbie || (!nu && Date.now() - laatst < 60000)) return; bezig = true;
    try {
      const l = await Wolk.api(`${PAD}${Wolk.ik}&select=server_ts&order=server_ts.desc&limit=1`), m = (l[0]?.server_ts || 'leeg') + vandaag() + Wolk.ik;
      if (nu || m !== merk) { stand = l.length ? verwerk(await haalOp(plus(maandagVan(vandaag()), -35))) ? 'ok' : 'leeg' : 'leeg'; merk = m; }
    } catch (e) { if (e.code !== 'offline') { stand = 'fout'; console.warn('Gymbie lezen mislukt', e.code, e.status, e.message); } }
    finally { bezig = false; laatst = Date.now(); teken(); }
  }
  /* Uitgezet in Instellingen: mijn trainingen weer uit Thuisbasis halen. */
  const weg = () => { merk = ''; stand = 'uit'; Store.lijst('training').filter(t => t.van === Store.ik && t.bron === 'gymbie').forEach(t => Store.weg('training', t.id)); };
  return { sync, weg, verwerk, rekenaar, get stand() { return stand; } };
})();
