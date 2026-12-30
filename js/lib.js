'use strict';
/* Datums, getallen, Nederlandse invoer herkennen en ingrediënten lezen. Geen opslag, geen scherm. */

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const DAGK = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const MNDK = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

const pad = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoofdletter = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const nieuwId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'x';

/* ---------- datums: altijd lokale datum als JJJJ-MM-DD ---------- */
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dat = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plus = (s, n) => { const d = dat(s); d.setDate(d.getDate() + n); return iso(d); };
const vandaag = () => iso(new Date());
const dow = s => dat(s).getDay();
const maandagVan = s => plus(s, -((dow(s) + 6) % 7));
const weekDagen = ma => [0, 1, 2, 3, 4, 5, 6].map(i => plus(ma, i));
const weekNr = s => { const d = dat(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const e = new Date(d.getFullYear(), 0, 4, 12); return 1 + Math.round(((d - e) / 864e5 - 3 + (e.getDay() + 6) % 7) / 7); };
const kort = s => `${DAGK[dow(s)]} ${dat(s).getDate()} ${MNDK[dat(s).getMonth()]}`;
const dagNaam = s => { const v = vandaag(); return s === v ? 'vandaag' : s === plus(v, 1) ? 'morgen' : s === plus(v, -1) ? 'gisteren' : kort(s); };
const naarMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const naarTijd = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const nuMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const duurTekst = m => m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} u ${m % 60}` : `${m / 60} uur`;

/* ---------- getallen ---------- */
const nl = (n, d = 2) => n.toLocaleString('nl-NL', { maximumFractionDigits: d });
const euro = n => '€ ' + n.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- ingrediënten ---------- */
const EENHEID = {
  g: ['g', 'gr', 'gram'], kg: ['kg', 'kilo'], ml: ['ml'], cl: ['cl'], dl: ['dl'], l: ['l', 'liter'],
  el: ['el', 'eetlepel', 'eetlepels'], tl: ['tl', 'theelepel', 'theelepels'], blik: ['blik', 'blikken', 'blikje', 'blikjes'],
  teen: ['teen', 'tenen', 'teentje', 'teentjes'], pak: ['pak', 'pakken', 'pakje', 'pakjes'], zak: ['zak', 'zakken', 'zakje', 'zakjes'],
  pot: ['pot', 'potten', 'potje', 'potjes'], fles: ['fles', 'flessen'], bos: ['bos', 'bosje', 'bosjes'], plak: ['plak', 'plakken', 'plakjes', 'sneetjes', 'sneden'],
  snuf: ['snuf', 'snufje', 'snufjes'], rol: ['rol', 'rollen'], krat: ['krat', 'kratten'], bak: ['bak', 'bakken', 'bakje', 'bakjes'], '': ['stuk', 'stuks', 'x'],
};
const EENH = {}; for (const [k, v] of Object.entries(EENHEID)) v.forEach(w => EENH[w] = k);
const MEER = { blik: 'blikken', teen: 'teentjes', pak: 'pakken', zak: 'zakken', pot: 'potten', fles: 'flessen', plak: 'plakken', bos: 'bossen', rol: 'rollen', krat: 'kratten', bak: 'bakken', snuf: 'snufjes' };
const MEERVOUD = { ui: 'uien', ei: 'eieren', tomaat: 'tomaten', wortel: 'wortels', paprika: "paprika's", courgette: 'courgettes', citroen: 'citroenen', limoen: 'limoenen', avocado: "avocado's", banaan: 'bananen', appel: 'appels', tortillawrap: 'tortillawraps', broccoli: "broccoli's", komkommer: 'komkommers', aardappel: 'aardappelen', cherrytomaat: 'cherrytomaten', champignon: 'champignons', rookworst: 'rookworsten', flespompoen: 'flespompoenen', laurierblad: 'laurierblaadjes' };
const ENKEL = {}; for (const [k, v] of Object.entries(MEERVOUD)) ENKEL[v] = k;
Object.assign(ENKEL, { wraps: 'tortillawrap', wrap: 'tortillawrap', aardappels: 'aardappel', eitjes: 'ei', uitjes: 'ui', cherrytomaatjes: 'cherrytomaat' });
const BREUK = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };

function getal(s) {
  s = s.trim(); let m;
  if (BREUK[s]) return BREUK[s];
  if ((m = s.match(/^(\d+)\s*([½¼¾⅓⅔])$/))) return +m[1] + BREUK[m[2]];
  if ((m = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/))) return +(m[1] || 0) + m[2] / m[3];
  return parseFloat(s.replace(',', '.'));
}
const ingCache = new Map();
/* "500 g kipfilet" -> {n:500, u:'g', naam:'kipfilet'}; n is null als er geen hoeveelheid staat */
function leesIng(regel) {
  if (ingCache.has(regel)) return ingCache.get(regel);
  let s = String(regel).replace(/^[\s\-–•*·]+/, '').replace(/^(ca\.?|circa|ongeveer|±)\s+(?=\d)/i, '').trim(), n = null, u = '', keer = 1, p;
  if ((p = s.match(/^(\d+)\s*[x×]\s*(?=\d)/i))) { keer = +p[1]; s = s.slice(p[0].length); }                                  // 2 x 400 g tomatenblokjes
  s = s.replace(/^\d+(?:[.,]\d+)?\s*(?:-|–|à|tot)\s*(?=\d+(?:[.,]\d+)?\s*[a-z])/i, '');                                       // 2-3 eieren: de hoogste
  if ((p = s.match(/^(.*[a-zà-ÿ)])[\s:(]+(\d+(?:[.,]\d+)?|[½¼¾])\s*([a-zë]+)?\)?$/i)) && !/^\d/.test(s) && (p[3] ? p[3].toLowerCase() in EENH : /^\d{1,2}$/.test(p[2]))) s = `${p[2]} ${p[3] || ''} ${p[1]}`; // kipfilet 300 g
  const m = s.match(/^(\d+\s+\d\/\d|\d+\s*[½¼¾⅓⅔]|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*(.*)$/);
  if (m) { n = getal(m[1]) * keer; s = m[2]; if ((p = s.match(/^(pond|ons)\s+(.+)$/i))) { n *= p[1].toLowerCase() === 'pond' ? 500 : 100; s = 'g ' + p[2]; } }
  const w = s.match(/^([a-zA-Zë]+)\.?(\s+|$)(.*)$/);
  if (w && w[1].toLowerCase() in EENH && w[3]) { u = EENH[w[1].toLowerCase()]; s = w[3]; if (n === null) n = u === 'snuf' ? null : 1; }
  if (u === 'kg') { n *= 1000; u = 'g'; } if (u === 'l') { n *= 1000; u = 'ml'; } if (u === 'dl') { n *= 100; u = 'ml'; } if (u === 'cl') { n *= 10; u = 'ml'; }
  const r = { n, u, naam: s.replace(/^(van de|van het|van|de|het|een)\s+/i, '').trim() || String(regel).trim() };
  ingCache.set(regel, r); return r;
}
const sleutel = naam => { const s = naam.toLowerCase().replace(/\(.*?\)/g, '').replace(/,.*$/, '').trim(); return ENKEL[s] || s; };
function hoeveel(n, u) {
  if (n == null) return '';
  if (u === 'g' && n >= 1000) return nl(n / 1000) + ' kg';
  if (u === 'ml' && n >= 1000) return nl(n / 1000) + ' l';
  if (u === 'g' || u === 'ml') return nl(Math.round(n), 0) + ' ' + u;
  return nl(n, 1) + (u ? ' ' + (n > 1 && MEER[u] ? MEER[u] : u) : '');
}
const toonNaam = (naam, n, u) => { const k = sleutel(naam); return !u && n > 1 && MEERVOUD[k] ? MEERVOUD[k] : (ENKEL[naam.toLowerCase()] && !(n > 1) ? k : naam); };

/* ---------- afdelingen in de winkel ---------- */
const AFDELINGEN = ['Groente en fruit', 'Brood', 'Vlees, vis en vega', 'Zuivel en eieren', 'Pasta, rijst en wereld', 'Conserven en sauzen', 'Kruiden en olie', 'Ontbijt en snacks', 'Drinken', 'Diepvries', 'Huishouden', 'Overig'];
const AFDREGELS = [
  [9, /diepvries|bevroren|friet|spinazie à la crème|\bijs(je|jes)?\b/], [10, /wc-?papier|toiletpapier|keukenrol|afwas|wasmiddel|schoonmaak|shampoo|tandpasta|vuilnis|zeep|deodorant|aluminium|bakpapier/],
  [5, /tomatenblokjes|tomatenpuree|passata|kokosmelk|bonen in|kidneybonen|zwarte bonen|kikkererwten|tonijn|linzen|kappertjes|olijven|teriyaki|sojasaus|ketjap|ketchup|mayo|mosterd|sambal|pesto|currypasta|maïs|bouillon|azijn|barbecuesaus/],
  [6, /olie|zout|peper(korrels)?$|poeder$|tacokruiden|komijn|kaneel|oregano|kerrie|kurkuma|kruiden|tijm|laurier|nootmuskaat|rozemarijn|masala|chilivlokken|gemalen koriander|gedroogde (munt|basilicum|peterselie|dille|bieslook)|suiker|bloem$|honing/],
  [4, /pasta|spaghetti|penne|linguine|tagliatelle|rigatoni|lasagne|macaroni|rijst|noedel|couscous|gnocchi|wrap|taco|bulgur|quinoa|mie\b|risotto|mihoen|fusilli|farfalle|orzo|tortellini|ravioli|\bbloem\b|maizena|paneermeel|panko|nacho/],
  [1, /brood|bolletje|bollen\b|croissant|pita|ciabatta|naan|beschuit/],
  [2, /kip|gehakt|biefstuk|rund|varken|spek|ham\b|worst|zalm|kabeljauw|vis\b|garnal|tofu|tempeh|burger|filet|falafel|shoarma|kalkoen|bacon|pancetta|chorizo|salami|steak|entrecote|lams|schnitzel|gyros|kebab|gamba|mossel|inktvis|tilapia|makreel|haring|forel|slavink|karbonade|sucade|vega/],
  [3, /melk|yoghurt|kwark|kaas|parmezaan|feta|mozzarella|room|crème|boter|\bei\b|eieren|vla\b|skyr|zuivel|kefir|creme fra|mascarpone|ricotta|burrata|cheddar|gouda|\bbrie\b|geiten|boursin|gorgonzola|paneer|pecorino|parmesan|philadelphia|zure room|halloumi|hummus/],
  [7, /havermout|muesli|cruesli|granola|pindakaas|jam|hagelslag|chips|noten|koek|chocola|reep|cracker|snoep/],
  [8, /koffie|thee\b|sap\b|cola|water\b|bier|wijn|frisdrank|limonade/],
  [0, /ui\b|uien|knoflook|paprika|tomaat|tomaten|wortel|broccoli|courgette|spinazie|sla\b|komkommer|avocado|citroen|limoen|aardappel|krieltjes|bonen|champignon|andijvie|boerenkool|pompoen|prei|gember|koriander|basilicum|peterselie|bieslook|\bdille\b|\bmunt\b|appel|bana|groente|fruit|bloemkool|doperwt|koolsalade|venkel|radijs|bosui|prei|aubergine|asperge|selderij|kool\b|spruit|witlof|taugé|paksoi|biet|sjalot|rucola|peultjes|sugarsnaps|kiwi|peper|druiven|bes(sen)?\b|mango|sinaasappel/],
  // minder gewone namen, pas aan de beurt als hierboven niets past
  [9, /visstick|kibbeling/], [1, /focaccia|tortilla|bagel|crouton|\bnaan|taco|deeg\b/], [4, /pappardelle|cannelloni|\bramen|\bgerst|polenta|kroepoek|gyoza|loempia|spliterwt|meel\b/],
  [5, /saus\b|balsamico|salsa|harissa|tahin|\bmiso|boemboe|\bjus\b|mirin|dressing|aioli|tzatziki|guacamole|augurk|zilverui|atjar|kimchi|siroop|artisjok|kapucijner|\bdip\b/], [6, /\bgist\b|ras el hanout|zeewier|\bnori\b|vijfkruiden|kokos/],
  [2, /drumstick|\beend|rib-?eye|su[ck]ade|riblap|stoofvlees|rosbief|carpaccio|tartaar|\bham|prosciutto|procureur|spare|pulled|saucij|pepperoni|konijn|pangasius|baars|heilbot|scampi|\bkrab|surimi|sardin|temp[eé]|seitan|quorn|vleesverv/], [3, /monchou|halvarine|ghee|camembert|manchego|moz+arel|h[uü]ttenk|eiwit\b|eidooier/],
  [7, /rozijn|dadel|cranberr|pitten|sesam|pinda|amandel|walno|cashew/], [0, /edamame|erwt|haricots|boontjes|r[oö]sti|jalape|bro[ck]+ol|bimi|koolrabi|romaine|little gem|salade|paddenst|portobello|shii?take|zwam|\bmais|peen(tjes)?\b|pastinaak|roerbak|\bpeer\b|peren|ananas|aardbei|frambo|perzik|abriko/],
];
const afdVan = naam => { const s = naam.toLowerCase(); const r = AFDREGELS.find(([, re]) => re.test(s)); return AFDELINGEN[r ? r[0] : 11]; };
const plekVan = naam => { const a = AFDELINGEN.indexOf(afdVan(naam)); return a === 9 ? 'Vriezer' : [0, 2, 3].includes(a) ? 'Koelkast' : 'Kast'; };

/* Is dit een kruid of specerij? "Rode peper" en "roomkaas met kruiden" dus niet. */
const isKruid = naam => /\b(paprika|chili|knoflook|uien|gember|kerrie|koriander)poeder\b|komijn|kaneel|kurkuma|kardemom|laurier|nootmuskaat|masala(?!\s*(pasta|saus))|chilivlokken|cayenne|vijfkruiden|ras el hanout|za.?atar|five spice|karwij|venkelzaad|mosterdzaad|fenegriek|piment\b|aromat\b|jeneverbes|\b(steranijs|anijs|dragon|kervel|marjolein|majoraan|lavas|oregano|tijm|rozemarijn|kerrie|basilicum|peterselie|koriander|bieslook|munt|dille|salie|kruidnagels?|steranijs|sumak|saffraan)$|^(\S+ )?\S*kruiden$|^((zwarte|witte|gemalen|versgemalen|vers gemalen) )?peper$|^citroenpeper$|^(peper en )?(zee)?zout$|^zout en peper$/i.test(naam.replace(/\(.*?\)|,.*$/g, '').trim());

/* ---------- vrije invoer: "tandarts di 16u, elke ma wo 7u gym, melk kopen" ---------- */
const TELW = { een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12 };
const uurGetal = w => /^\d+$/.test(w) ? +w : TELW[w.toLowerCase()];
const DAGRE = 'maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|ma|di|wo|do|vr|za|zo';
const dagIdx = w => { w = w.toLowerCase(); const i = DAGEN.indexOf(w); return i >= 0 ? i : DAGK.indexOf(w); };

function leesInvoer(regel, nu = vandaag()) {
  let s = ' ' + regel.trim() + ' ', m, t = null, duur = null, datum = null, herhaal = null;
  const weg = r => { s = s.replace(r, ' '); };
  if ((m = s.match(/^\s*(notitie|idee|onthouden)\s*:?\s+(.+)$/i))) return { soort: 'notitie', titel: hoofdletter(m[2].trim()) };

  const avond = /('s avonds|vanavond|avond\b)/i.test(s), ochtend = /('s ochtends|'s morgens|vanochtend|ochtend\b)/i.test(s);
  if (/\b(vanavond|vanochtend|vanmiddag)\b/i.test(s)) { datum = nu; weg(/\b(vanavond|vanochtend|vanmiddag)\b/i); }

  if ((m = s.match(new RegExp(`\\s(?:elke|iedere)\\s+dag\\b`, 'i')))) { herhaal = [0, 1, 2, 3, 4, 5, 6]; weg(m[0]); }
  else if ((m = s.match(/\s(?:elke|iedere)\s+werkdag\b/i))) { herhaal = [1, 2, 3, 4, 5]; weg(m[0]); }
  else if ((m = s.match(new RegExp(`\\s(?:elke|iedere)\\s+((?:(?:${DAGRE})(?:\\s+en\\s+|\\s+|$))+)`, 'i')))) {
    herhaal = [...new Set(m[1].trim().split(/\s+(?:en\s+)?/).map(dagIdx).filter(i => i >= 0))]; weg(m[0]);
  }

  if ((m = s.match(/\s(\d+(?:[.,]\d+)?)\s*(?:uur|u)\s+lang\b/i))) { duur = Math.round(parseFloat(m[1].replace(',', '.')) * 60); weg(m[0]); }
  else if ((m = s.match(/\s(\d{1,3})\s*(?:min|minuten)\b/i))) { duur = +m[1]; weg(m[0]); }

  const middag = (h, vast) => (avond && h < 12) || (!vast && !ochtend && h >= 1 && h <= 6) ? h + 12 : h;
  if ((m = s.match(/\s(?:van\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(u|uur)?\s*(-|–|tot)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(u|uur)?(?=\s)/i)) && (m[2] || m[3] || m[7] || m[4] === 'tot') && +m[1] < 24 && +m[5] < 25) {
    const a = middag(+m[1], m[2]) * 60 + +(m[2] || 0), b = middag(+m[5], m[6]) * 60 + +(m[6] || 0);
    t = a; if (b > a) duur = b - a; weg(m[0]);
  } else if ((m = s.match(/\s(?:om\s+)?half\s+(\d{1,2}|[a-z]+)(?=\s)/i)) && uurGetal(m[1])) { t = middag((uurGetal(m[1]) + 11) % 12 || 0) * 60 + 30; weg(m[0]); }
  else if ((m = s.match(/\s(?:om\s+)?kwart\s+(over|voor)\s+(\d{1,2}|[a-z]+)(?=\s)/i)) && uurGetal(m[2])) { t = middag(uurGetal(m[2])) * 60 + (m[1].toLowerCase() === 'over' ? 15 : -15); weg(m[0]); }
  else if ((m = s.match(/\s(?:om\s+)?(\d{1,2}):(\d{2})\s*(?:u|uur)?(?=\s)/i)) && +m[1] < 24) { t = (avond && +m[1] < 12 ? +m[1] + 12 : +m[1]) * 60 + +m[2]; weg(m[0]); }
  else if ((m = s.match(/\s(?:om\s+)?(\d{1,2})\s*(?:uur|u)(\d{2})?(?=\s)/i)) && +m[1] < 24) { t = middag(+m[1], m[2]) * 60 + +(m[2] || 0); weg(m[0]); }
  else if ((m = s.match(/\som\s+(\d{1,2})(?=\s)/i)) && +m[1] < 24) { t = middag(+m[1]) * 60; weg(m[0]); }
  weg(/\s('s avonds|'s ochtends|'s morgens|'s middags)(?=\s)/i);

  if (!herhaal && !datum) {
    if ((m = s.match(/\s(vandaag|overmorgen|morgen)(?=\s)/i))) { datum = plus(nu, { vandaag: 0, morgen: 1, overmorgen: 2 }[m[1].toLowerCase()]); weg(m[0]); }
    else if ((m = s.match(new RegExp(`\\s(?:op\\s+)?(\\d{1,2})\\s+(${MNDK.join('|')}|maa)[a-z]*(?=\\s)`, 'i')))) {
      const mi = m[2].toLowerCase() === 'maa' ? 2 : MNDK.indexOf(m[2].toLowerCase()); let j = dat(nu).getFullYear();
      if (`${j}-${pad(mi + 1)}-${pad(m[1])}` < nu) j++; datum = `${j}-${pad(mi + 1)}-${pad(m[1])}`; weg(m[0]);
    } else if ((m = s.match(/\s(?:op\s+)?(\d{1,2})\/(\d{1,2})(?=\s)/)) && +m[2] <= 12 && +m[1] <= 31) {
      let j = dat(nu).getFullYear(); if (`${j}-${pad(m[2])}-${pad(m[1])}` < nu) j++; datum = `${j}-${pad(m[2])}-${pad(m[1])}`; weg(m[0]);
    } else if ((m = s.match(/\s(volgende week\s+)?(?:op\s+|aanstaande\s+)?(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)(?:ochtend|middag|avond)?(?=\s)/i)) ||
      (m = s.match(/\s(volgende week\s+)?(?:op\s+)?(ma|di|wo|do|vr|za)(?=\s)/i)) || (t !== null && (m = s.match(/\s(volgende week\s+)?(?:op\s+)?(zo)(?=\s)/i)))) {
      const i = dagIdx(m[2]);
      datum = m[1] ? plus(maandagVan(nu), 7 + (i + 6) % 7) : plus(nu, i === dow(nu) && t !== null && nu === vandaag() && t < nuMin() ? 7 : (i - dow(nu) + 7) % 7); weg(m[0]);
    }
  }
  if (datum) weg(/\s(?:op\s+)?(ma|di|wo|do|vr|za|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)(?=\s)/i);
  const boodschap = /\s(kopen|koop|halen|haal|boodschap(pen)?)(?=[\s:])/i.test(s) && t === null && !herhaal;
  if (boodschap) weg(/\s(kopen|koop|halen|haal|boodschap(pen)?):?(?=\s)/i);
  const titel = hoofdletter(s.replace(/\s+/g, ' ').trim().replace(/\s+(om|op|van|en|voor)$/i, '').replace(/^(om|op)\s+/i, '')) || hoofdletter(regel.trim());
  if (boodschap) return { soort: 'boodschap', titel };
  if (herhaal && t === null) return { soort: 'gewoonte', titel };
  if (t !== null) return { soort: 'blok', titel, datum: datum || (herhaal ? nu : (t < nuMin() && nu === vandaag() ? plus(nu, 1) : nu)), tijd: naarTijd(((t % 1440) + 1440) % 1440), duur: duur || 60, herhaal };
  return { soort: 'taak', titel, datum };
}
const splitsInvoer = tekst => tekst.split(/\n|;|,(?!\d)/).map(r => r.trim()).filter(Boolean);

/* ---------- recepttekst zonder AI omzetten ---------- */
function leesRecept(tekst) {
  const regels = tekst.split(/\r?\n/).map(r => r.replace(/#[\wÀ-ÿ]+/g, '').trim()).filter(Boolean);
  const ing = [], kruiden = [], stap = [], rest = []; let deel = '', m;
  for (const r of regels) {
    if (/^(ingredi[eë]nten|benodigdheden|wat heb je nodig|je hebt nodig)\b.{0,25}$/i.test(r)) { deel = 'i'; continue; }
    if (/^(kruiden|specerijen)( en (kruiden|specerijen))?\s*:?$/i.test(r)) { deel = 'k'; continue; }
    if ((m = r.match(/^(?:kruiden|specerijen)\s*:\s*(.+)$/i))) { kruiden.push(...m[1].split(/,(?!\d)| en /).map(x => x.trim()).filter(Boolean)); continue; }
    if (/^(bereiding(swijze)?|zo maak je|werkwijze|instructies|stappen|recept)\b.{0,15}$/i.test(r)) { deel = 's'; continue; }
    if (/^(klaar in|bereidingstijd|totale tijd|voor \d+ personen|\d+ personen)\b/i.test(r) && r.length < 80) continue;
    const kaal = r.replace(/^[\s\-–•*·✅▪️]+/u, '');
    const maat = /^(\d|[½¼¾⅓⅔])/.test(kaal) && !/^\d+[.)]\s/.test(kaal) && kaal.length < 70;
    if (deel === 'k') kruiden.push(kaal);
    else if (deel === 'i' || (deel === '' && maat)) ing.push(kaal);
    else if (deel === 's' || /^\d+[.)]\s/.test(kaal)) stap.push(kaal.replace(/^\d+[.)]\s*/, ''));
    else rest.push(kaal);
  }
  const tijd = tekst.match(/(?:klaar in|bereidingstijd|totale tijd|totaal|tijd)\D{0,12}(\d{1,3})\s*(?:min\b|minuten)/i) || tekst.match(/(\d{1,3})\s*(?:min\b|minuten)\s*(?:klaar|bereiden)/i) || [0, Math.max(0, ...[...tekst.matchAll(/(\d{1,3})\s*(?:min\b|minuten)/gi)].map(m => +m[1])) || 30], pers = tekst.match(/(\d{1,2})\s*(?:personen|pers\b|porties)/i), eiw = tekst.match(/(\d{1,3})\s*(?:g|gr|gram)\s*(?:eiwit|prote)/i);
  return { naam: ((rest.shift() || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim() || 'Nieuw recept').slice(0, 80), min: +tijd[1], personen: pers ? +pers[1] : 2, ing, kruiden, stappen: stap.length ? stap : rest, eiwit: eiw ? +eiw[1] : null };
}
