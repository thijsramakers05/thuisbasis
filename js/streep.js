'use strict';
/* Leest de streepjescode van een product (EAN-13, EAN-8 en UPC-A) uit een beeld. Geen opslag, geen scherm.
   Er worden lijnen over het beeld getrokken; op elke lijn worden de breedtes van strepen en witte stukken gemeten. */

const Streep = (() => {
  const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), G = L.map(p => [...p].reverse());
  const KOP = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const SOORTEN = [{ n: 59, c: 6, mod: 95, rust: 3.5 }, { n: 43, c: 4, mod: 67, rust: 5 }];

  /* Het laatste cijfer controleert de rest */
  function geldig(code) {
    if (!/^(\d{8}|\d{12,13})$/.test(code)) return false;
    const d = [...code].map(Number), controle = d.pop();
    return (10 - d.reverse().reduce((n, x, i) => n + x * (i % 2 ? 1 : 3), 0) % 10) % 10 === controle;
  }

  /* Van helderheid langs een lijn naar breedtes: [{b: breedte, z: zwart}]. De rand ligt halverwege een donkerste en een lichtste punt. */
  function stukken(v, drempel) {
    const top = []; let hi = 0, lo = 0, kant = 0;
    for (let i = 1; i < v.length; i++) {
      if (v[i] > v[hi]) hi = i; if (v[i] < v[lo]) lo = i;
      if (kant >= 0 && v[hi] - v[i] > drempel) { top.push(hi); kant = -1; lo = hi = i; }
      else if (kant <= 0 && v[i] - v[lo] > drempel) { top.push(lo); kant = 1; lo = hi = i; }
    }
    if (top.length < 40) return null; top.push(kant > 0 ? hi : lo);
    const uit = []; let vorige = 0;
    for (let k = 0; k + 1 < top.length; k++) {
      const a = top[k], b = top[k + 1], mid = (v[a] + v[b]) / 2, neer = v[a] > v[b]; let i = a;
      while (i < b && (neer ? v[i + 1] > mid : v[i + 1] < mid)) i++;
      const rand = i + (v[i] - mid) / ((v[i] - v[i + 1]) || 1); uit.push({ b: rand - vorige, z: !neer }); vorige = rand;
    }
    uit.push({ b: v.length - vorige, z: !uit[uit.length - 1].z }); return uit;
  }

  function cijfer(w, sets) {
    const een = (w[0] + w[1] + w[2] + w[3]) / 7; let best = null, tweede = 9;
    for (const [s, set] of sets) for (let c = 0; c < 10; c++) {
      const p = set[c], d = Math.abs(w[0] / een - p[0]) + Math.abs(w[1] / een - p[1]) + Math.abs(w[2] / een - p[2]) + Math.abs(w[3] / een - p[3]);
      if (!best || d < best.d) { if (best) tweede = best.d; best = { d, c, s }; } else if (d < tweede) tweede = d;
    }
    return best.d < 1.7 && tweede - best.d > .25 ? best : null;
  }
  const LG = [['L', L], ['G', G]], R = [['R', L]];

  function ontcijfer(r, i, soort) {
    const { n, c, mod, rust } = soort; if (i + n > r.length) return null;
    let tot = 0; for (let k = 0; k < n; k++) tot += r[i + k].b; const m = tot / mod, half = 3 + 4 * c;
    if (m < 1 || (i ? r[i - 1].b : 0) < rust * m || (i + n < r.length ? r[i + n].b : 0) < rust * m) return null;
    let zw = 0, wi = 0;
    for (const k of [0, 1, 2, half, half + 1, half + 2, half + 3, half + 4, n - 3, n - 2, n - 1]) { const b = r[i + k].b; if (b < .3 * m || b > 2.1 * m) return null; r[i + k].z ? zw += b : wi += b; }
    /* Door inkt en onscherpte lijken strepen dikker of dunner; de vaste strepen aan de randen en in het midden vertellen hoeveel */
    const dik = Math.max(-.6 * m, Math.min(.6 * m, (zw / 6 - wi / 5) / 2)); let code = '', vorm = '', kost = 0;
    for (let d = 0; d < 2 * c; d++) {
      const s = i + (d < c ? 3 : 8) + 4 * d, w = [0, 1, 2, 3].map(k => Math.max(.1 * m, r[s + k].b + (r[s + k].z ? -dik : dik))), som = w[0] + w[1] + w[2] + w[3];
      if (som < 5 * m || som > 9.5 * m) return null; const x = cijfer(w, d >= c || c === 4 ? (d < c ? LG.slice(0, 1) : R) : LG); if (!x) return null;
      code += x.c; kost += x.d; if (d < c) vorm += x.s;
    }
    if (c === 6) { const k = KOP.indexOf(vorm); if (k < 0) return null; code = k + code; }
    return geldig(code) && kost / (2 * c) < 1.15 ? code : null;
  }

  /* Onscherp beeld scherper maken: zoek de lijn die na vervagen (s pixels) weer op de gemeten lijn lijkt */
  function scherper(v, s) {
    const n = v.length, k = Math.ceil(2.5 * s), g = []; let som = 0; for (let i = -k; i <= k; i++) som += g[i + k] = Math.exp(-i * i / (2 * s * s));
    let x = Float32Array.from(v);
    for (let keer = 0; keer < 9; keer++) {
      const y = new Float32Array(n);
      for (let i = 0; i < n; i++) { let t = 0; for (let j = -k; j <= k; j++) t += g[j + k] * x[i + j < 0 ? 0 : i + j >= n ? n - 1 : i + j]; y[i] = Math.max(-40, Math.min(300, x[i] + 1.3 * (v[i] - t / som))); }
      x = y;
    }
    return x;
  }
  function lijn(v, stem, vaag) {
    if (vaag) v = scherper(v, vaag);
    let min = 300, max = -40; for (let i = 0; i < v.length; i++) { if (v[i] < min) min = v[i]; if (v[i] > max) max = v[i]; } if (max - min < 25) return;
    const gezien = new Set();
    for (const deel of vaag ? [.12, .28] : [.1, .2, .35]) {
      const r = stukken(v, Math.max(7, (max - min) * deel)); if (!r) continue;
      for (const q of [r, [...r].reverse()]) for (const soort of SOORTEN) for (let i = 0; i + soort.n <= q.length; i++) if (q[i].z) { const c = ontcijfer(q, i, soort); if (c) gezien.add(c); }
      if (gezien.size) break;
    }
    gezien.forEach(c => stem.set(c, (stem.get(c) || 0) + 1));
  }

  /* beeld = {data, width, height} zoals van een canvas. Geeft per gevonden code op hoeveel lijnen hij gelezen is. */
  function lees(beeld, hoeken = [0, 90], aantal = 24, vaag = [0, 1, 1.7, 2.8]) {
    const { data, width: b, height: h } = beeld, grijs = new Uint8Array(b * h), stem = new Map(), lijnen = [];
    for (let i = 0, j = 0; i < grijs.length; i++, j += 4) grijs[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8;
    for (const hoek of hoeken) {
      const dx = Math.cos(hoek * Math.PI / 180), dy = Math.sin(hoek * Math.PI / 180), lang = Math.abs(dx) * b + Math.abs(dy) * h, hoog = Math.abs(dy) * b + Math.abs(dx) * h;
      for (let k = 0; k < aantal; k++) {
        const af = ((k + .5) / aantal - .5) * hoog, v = [];
        for (let t = -lang / 2; t < lang / 2; t++) {
          let som = 0, n = 0;
          for (let z = -2; z <= 2; z++) {
            const x = b / 2 + t * dx - (af + z) * dy - .5, y = h / 2 + t * dy + (af + z) * dx - .5, x0 = Math.floor(x), y0 = Math.floor(y); if (x0 < 0 || y0 < 0 || x0 + 1 >= b || y0 + 1 >= h) continue;
            const fx = x - x0, fy = y - y0, p = y0 * b + x0; som += (grijs[p] * (1 - fx) + grijs[p + 1] * fx) * (1 - fy) + (grijs[p + b] * (1 - fx) + grijs[p + b + 1] * fx) * fy; n++;
          }
          if (n) v.push(som / n);
        }
        if (v.length > 90) lijnen.push(v);
      }
    }
    for (const s of vaag) { lijnen.forEach(v => lijn(v, stem, s)); if (beste(stem)) break; }
    return stem;
  }
  /* De code met de meeste stemmen, als die duidelijk wint */
  function beste(stem, nodig = 2) { const l = [...stem].sort((a, b) => b[1] - a[1]); return l.length && l[0][1] >= nodig * (l[0][0].length === 8 ? 2 : 1) && l[0][1] >= 3 * (l[1]?.[1] || 0) ? l[0][0] : null; }
  return { lees, beste, geldig };
})();
