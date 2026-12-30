// @ts-nocheck
// Thuisbasis: meldingen versturen. Dit is de Supabase Edge Function "thuisbasis-push" (de naam moet precies zo zijn).
// Instellen: eerst melding.sql uitvoeren. Daarna Edge Functions → nieuwe functie → deze code plakken → Deploy,
// en bij de instellingen van de functie "Verify JWT" uitzetten: de planner belt zonder login, maar met een geheime
// sleutel uit de database. De sleutels voor het versturen maakt deze functie zelf en die blijven in de database.
import postgres from 'npm:postgres@3.4.5';

// ---- versleutelen: Web Push volgens RFC 8291 (aes128gcm) en RFC 8292 (VAPID) ----
const enc = new TextEncoder();

function b64u(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
function plak(...delen) {
  const uit = new Uint8Array(delen.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of delen) { uit.set(p, o); o += p.length; }
  return uit;
}
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}
async function maakSleutels() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { publicKey: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), privateJwk: await crypto.subtle.exportKey('jwk', kp.privateKey) };
}
async function vapid(endpoint, publicKey, j) {
  const kop = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const inhoud = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'https://thijsramakers05.github.io/thuisbasis/' })));
  const key = await crypto.subtle.importKey('jwk', { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(kop + '.' + inhoud));
  return `vapid t=${kop}.${inhoud}.${b64u(sig)}, k=${publicKey}`;
}
async function versleutel(p256dh, geheim, tekst) {
  const uaPub = unb64u(p256dh);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hmac(await hmac(unb64u(geheim), ecdh), plak(enc.encode('WebPush: info\0'), uaPub, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, plak(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, plak(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plak(tekst, new Uint8Array([2]))));
  const kop = new Uint8Array(21);
  kop.set(salt, 0);
  new DataView(kop.buffer).setUint32(16, 4096);
  kop[20] = asPub.length;
  return plak(kop, asPub, ct);
}

// ---- server ----
const sql = postgres(Deno.env.get('SUPABASE_DB_URL'), { prepare: false, max: 3, idle_timeout: 20 });
const BEKEND = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)(:443)?\//;
// Hoe lang een melding nog zin heeft als het toestel uitstaat, in seconden
const GELDIG = { vries: 3 * 3600, gewoonte: 2 * 3600, test: 600 };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

function zelfde(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

let bewaard = null;
async function instellingen() {
  if (bewaard) return bewaard;
  let [c] = await sql`select public_key, private_jwk, cron_key from public.tb_push where id = 1`;
  if (!c) throw new Error('tb_push ontbreekt: voer eerst melding.sql uit');
  if (!c.public_key) {
    const k = await maakSleutels();
    await sql`update public.tb_push set public_key = ${k.publicKey}, private_jwk = ${sql.json(k.privateJwk)} where id = 1 and public_key is null`;
    [c] = await sql`select public_key, private_jwk, cron_key from public.tb_push where id = 1`;
  }
  return bewaard = c;
}

async function naarToestel(c, t, m, inhoud) {
  if (!BEKEND.test(t.endpoint)) { await sql`delete from public.tb_toestel where id = ${t.id}`; return 'weg'; }
  try {
    const r = await fetch(t.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapid(t.endpoint, c.public_key, c.private_jwk),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(GELDIG[m.groep] || 1800),
        Urgency: 'high',
      },
      body: await versleutel(t.p256dh, t.auth, inhoud),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    if (r.status >= 200 && r.status < 300) { await sql`update public.tb_toestel set mislukt = 0 where id = ${t.id} and mislukt > 0`; return 'verstuurd'; }
    console.warn('geweigerd', r.status, new URL(t.endpoint).host, (await r.text().catch(() => '')).slice(0, 200));
    // 404 en 410: de app is van het toestel gehaald of meldingen staan daar uit
    if (r.status === 404 || r.status === 410) { await sql`delete from public.tb_toestel where id = ${t.id}`; return 'weg'; }
  } catch (e) {
    console.error('fout bij versturen', String((e && e.message) || e));
  }
  await sql`update public.tb_toestel set mislukt = mislukt + 1 where id = ${t.id}`;
  await sql`delete from public.tb_toestel where id = ${t.id} and mislukt >= 20`;
  return 'mislukt';
}

async function verstuur(c) {
  const lijst = await sql`select wie, groep, id, titel, tekst from public.tb_meld_pak(200)`;
  const telling = { meldingen: lijst.length, verstuurd: 0, weg: 0, mislukt: 0 };
  await Promise.all(lijst.map(async (m) => {
    const toestellen = await sql`select id, endpoint, p256dh, auth from public.tb_toestel where user_id = ${m.wie}`;
    const inhoud = enc.encode(JSON.stringify({ titel: m.titel, tekst: m.tekst, tag: m.groep + '/' + m.id }));
    for (const t of toestellen) telling[await naarToestel(c, t, m, inhoud)]++;
  }));
  if (lijst.length) console.log(JSON.stringify(telling));
  return telling;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return json({ fout: 'kan niet' }, 405);
    const c = await instellingen();
    if (req.method === 'GET') return json({ ok: true });
    if (!zelfde(req.headers.get('x-tb-cron') || '', c.cron_key)) return json({ fout: 'geen toegang' }, 401);
    return json(await verstuur(c));
  } catch (e) {
    console.error(e);
    return json({ fout: 'storing' }, 500);
  }
});
