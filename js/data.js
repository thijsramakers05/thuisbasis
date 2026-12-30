'use strict';
/* Jullie 16 gerechten, 16 nieuwe ideeën en de voorbeeldgegevens.
   Recepten zijn voor 2 personen. Eiwit, koolhydraten en vet zijn schattingen per persoon, kosten een schatting voor 2. */

const SOORTEN = { kip: 'Kip', rund: 'Rund', varken: 'Varken', vis: 'Vis', vega: 'Vegetarisch' };

const STARTSET = [
  ['teriyaki-kip', 'Teriyaki-kip met broccoli', 'kip', 25, 47, 78, 9, 7.5, '300 g kipfilet;150 g rijst;1 broccoli;4 el teriyakisaus;1 el olie',
    'Kook de rijst.|Snijd de kip in reepjes en bak ze in 6 minuten bruin.|Voeg de broccoliroosjes toe met een scheut water en stoom 5 minuten met deksel.|Roer de teriyakisaus erdoor en laat 2 minuten inkoken.'],
  ['bolognese', 'Spaghetti bolognese', 'rund', 30, 47, 87, 31, 6.5, '250 g rundergehakt;200 g spaghetti;1 blik tomatenblokjes;1 ui;1 wortel;2 teentjes knoflook;40 g parmezaan;1 el olijfolie',
    'Fruit ui, wortel en knoflook in de olie.|Bak het gehakt rul.|Voeg de tomatenblokjes toe en laat 20 minuten pruttelen.|Kook de spaghetti en serveer met parmezaan.'],
  ['kipwraps', 'Kipwraps met avocado', 'kip', 20, 45, 56, 22, 8.5, '300 g kipfilet;4 tortillawraps;1 paprika;1 krop sla;1 avocado;100 g Griekse yoghurt;1 limoen',
    'Bak de kip in blokjes met paprikapoeder en komijn.|Snijd de groenten.|Meng de yoghurt met limoensap.|Vul de warme wraps.'],
  ['chili', 'Chili con carne', 'rund', 35, 42, 95, 21, 7, '250 g rundergehakt;1 blik kidneybonen;1 blik tomatenblokjes;1 paprika;1 ui;2 teentjes knoflook;150 g rijst',
    'Bak ui, knoflook en gehakt.|Voeg paprika, tomaat, bonen, komijn en chilipoeder toe.|Laat 25 minuten pruttelen.|Serveer met rijst.'],
  ['shakshuka', 'Shakshuka met feta', 'vega', 25, 30, 55, 28, 6, '4 eieren;1 blik tomatenblokjes;1 paprika;1 ui;2 teentjes knoflook;100 g feta;1 Turks brood',
    'Bak ui, paprika en knoflook zacht.|Voeg tomaat en komijn toe en laat 10 minuten inkoken.|Maak vier kuiltjes en breek daar de eieren in.|Laat 6 minuten garen met deksel en strooi de feta erover.'],
  ['biefstuk-noedels', 'Noedels met biefstukreepjes', 'rund', 15, 40, 62, 14, 9, '250 g biefstukreepjes;150 g noedels;400 g wokgroente;3 el sojasaus;2 teentjes knoflook;1 el olie',
    'Kook de noedels.|Bak de biefstuk 2 minuten op hoog vuur en haal uit de pan.|Wok de groente met knoflook 4 minuten.|Meng alles met de sojasaus.'],
  ['gnocchi-kip', 'Gnocchi met kip en spinazie', 'kip', 20, 46, 80, 22, 8, '500 g gnocchi;250 g kipfilet;200 g spinazie;125 ml kookroom;40 g parmezaan;1 el olijfolie',
    'Bak de kip in blokjes gaar.|Bak de gnocchi mee tot ze goudbruin zijn.|Roer de room en spinazie erdoor.|Maak af met parmezaan en peper.'],
  ['linzencurry', 'Rode-linzencurry met spinazie', 'vega', 30, 32, 98, 29, 5.5, '200 g rode linzen;400 ml kokosmelk;1 ui;2 teentjes knoflook;200 g spinazie;2 el currypasta;100 g rijst',
    'Fruit ui en knoflook met de currypasta.|Voeg linzen, kokosmelk en 200 ml water toe.|Kook 18 minuten op laag vuur.|Roer de spinazie erdoor en serveer met rijst.'],
  ['boerenomelet', 'Boerenomelet met volkorenbrood', 'vega', 15, 33, 38, 27, 4.5, '6 eieren;1 paprika;1 ui;150 g champignons;50 g geraspte kaas;4 plakken volkorenbrood',
    'Bak ui, paprika en champignons 5 minuten.|Klop de eieren los en giet ze erover.|Laat met deksel in 6 minuten stollen.|Strooi de kaas erover en serveer met brood.'],
  ['boerenkool', 'Boerenkool met rookworst', 'varken', 30, 28, 72, 36, 6, '750 g aardappelen;400 g boerenkool;1 rookworst;100 ml melk;1 el mosterd',
    'Kook de aardappelen met de boerenkool in 20 minuten gaar.|Verwarm de rookworst in water tegen de kook aan.|Stamp met melk en mosterd.|Serveer met plakken worst.'],
  ['andijviestamppot', 'Andijviestamppot met spekjes', 'varken', 30, 19, 66, 22, 5, '750 g aardappelen;400 g andijvie;125 g spekjes;1 ui;100 ml melk',
    'Kook de aardappelen gaar.|Bak de spekjes met de ui uit.|Stamp de aardappelen met de melk.|Schep de rauwe andijvie en de spekjes erdoor.'],
  ['tonijnpasta', 'Pasta met tonijn en tomaat', 'vis', 20, 46, 84, 8, 6, '200 g penne;2 blikken tonijn;1 blik tomatenblokjes;1 ui;2 teentjes knoflook;1 el kappertjes',
    'Kook de penne.|Fruit ui en knoflook.|Voeg tomaat en kappertjes toe en laat 8 minuten inkoken.|Schep de tonijn en de pasta erdoor.'],
  ['kip-traybake', 'Kip uit de oven met krieltjes', 'kip', 45, 45, 56, 28, 9, '500 g kipdijfilet;500 g krieltjes;1 paprika;1 courgette;1 ui;2 el olijfolie',
    'Verwarm de oven voor op 200 graden.|Meng alles op een bakplaat met olie en kruiden.|Bak 35 minuten en schep halverwege om.'],
  ['gehakt-couscous', 'Gehaktballetjes met couscous', 'rund', 30, 40, 64, 24, 7.5, '250 g rundergehakt;150 g couscous;1 courgette;1 ui;150 g Griekse yoghurt;1 limoen',
    'Draai balletjes van het gehakt met komijn.|Bak ze in 10 minuten rondom bruin.|Bak de courgette en ui mee.|Serveer op couscous met yoghurt.'],
  ['nasi', 'Nasi met kip en ei', 'kip', 25, 47, 72, 13, 7, '250 g kipfilet;150 g rijst;300 g nasigroente;2 eieren;2 el ketjap;1 tl sambal',
    'Kook de rijst en laat uitdampen.|Bak de kip gaar en voeg de groente toe.|Roerbak de rijst mee met ketjap en sambal.|Serveer met een gebakken ei.'],
  ['pompoensoep', 'Pompoensoep met feta', 'vega', 35, 19, 62, 20, 5.5, '1 flespompoen;1 ui;1 wortel;100 g feta;1 stokbrood;1 tl gemberpoeder',
    'Fruit de ui met gember.|Voeg pompoen, wortel en 700 ml water met bouillon toe.|Kook 20 minuten en pureer.|Serveer met feta en stokbrood.'],
];
/* Jullie eigen lijst. De namen komen van jullie; bij Spinaziepasta ook de ingrediënten. De rest is een invulling om aan te passen. */
const EIGEN = [
  ['pulled-chicken', 'Pulled chicken', 'kip', 40, 48, 72, 26, 8.5, '400 g kipdijfilet;100 ml barbecuesaus;4 zachte bolletjes;200 g koolsalade;1 ui',
    'Bak de ui en de kip rondom bruin.|Voeg de barbecuesaus en 100 ml water toe en stoof 30 minuten met deksel.|Trek de kip met twee vorken uit elkaar.|Serveer op de bolletjes met koolsalade.'],
  ['quesadillas', "Quesadilla's", 'kip', 20, 48, 66, 34, 7.5, '4 tortillawraps;250 g kipfilet;100 g geraspte kaas;1 paprika;1 blik maïs;1 limoen',
    'Bak de kip in kleine blokjes met paprika en komijn.|Beleg twee wraps met kip, maïs en kaas en dek af.|Bak 3 minuten per kant.|Snijd in punten en serveer met limoen.'],
  ['taco-bowl', 'Taco bowl', 'rund', 25, 41, 82, 36, 8.5, '250 g rundergehakt;100 g rijst;1 blik zwarte bonen;1 blik maïs;1 avocado;1 krop sla;1 zakje tacokruiden',
    'Kook de rijst.|Bak het gehakt rul met de tacokruiden.|Warm de bonen en maïs mee.|Verdeel alles over twee kommen met sla en avocado.'],
  ['butter-chicken', 'Butter chicken', 'kip', 35, 43, 76, 32, 8.5, '350 g kipdijfilet;150 g rijst;1 blikje tomatenpuree;125 ml kookroom;100 g Griekse yoghurt;1 ui;2 teentjes knoflook;2 el currypasta',
    'Marineer de kip in yoghurt en de helft van de currypasta.|Bak de kip bruin en haal uit de pan.|Fruit ui en knoflook met de rest van de currypasta en de tomatenpuree.|Voeg room en kip toe en laat 15 minuten pruttelen. Serveer met rijst.'],
  ['one-pot-lasagna', 'One pot lasagna', 'rund', 35, 50, 86, 33, 8, '250 g rundergehakt;200 g lasagnebladen;1 blik tomatenblokjes;1 ui;1 courgette;125 g mozzarella;2 teentjes knoflook',
    'Bak ui, knoflook en gehakt.|Voeg courgette, tomatenblokjes en 400 ml water toe.|Breek de lasagnebladen erdoor en kook 15 minuten, roer af en toe.|Leg de mozzarella erop en laat met deksel smelten.'],
  ['turkse-pasta', 'Turkse pasta', 'rund', 20, 46, 82, 36, 6.5, '250 g rundergehakt;200 g penne;250 g Griekse yoghurt;2 teentjes knoflook;1 blikje tomatenpuree;30 g boter;1 tl paprikapoeder',
    'Kook de pasta.|Bak het gehakt met tomatenpuree en kruiden.|Meng de yoghurt met geperste knoflook en zout.|Smelt de boter met paprikapoeder. Serveer pasta, yoghurt, gehakt en boter in lagen.'],
  ['kipburger', 'Kipburger', 'kip', 25, 32, 88, 30, 7.5, '2 kipburgers;2 hamburgerbollen;400 g ovenfriet;1 krop sla;1 tomaat;1 ui',
    'Bak de friet in de oven.|Bak de kipburgers volgens de verpakking.|Rooster de bollen kort.|Beleg met sla, tomaat en ui.'],
  ['risotto', 'Risotto met kip', 'kip', 35, 48, 90, 22, 7.5, '200 g risottorijst;250 g kipfilet;150 g doperwten;1 ui;50 g parmezaan;1 bouillonblokje;30 g boter',
    'Bak de kip gaar en houd warm.|Fruit de ui in de boter en bak de rijst glazig.|Voeg steeds een schep warme bouillon toe, ongeveer 18 minuten.|Roer doperwten, kip en parmezaan erdoor.'],
  ['steak', 'Steak met groente en aardappel', 'rund', 30, 42, 50, 24, 13, '2 biefstukken;500 g krieltjes;300 g sperziebonen;30 g boter',
    'Bak de krieltjes in 20 minuten goudbruin.|Kook de sperziebonen in 8 minuten.|Bak de steak 2 tot 3 minuten per kant.|Laat 5 minuten rusten onder folie.'],
  ['avg', 'AVG: aardappel, vlees, groente', 'rund', 35, 44, 58, 34, 7.5, '600 g aardappelen;300 g rundergehakt;1 broccoli;1 ei;30 g boter',
    'Kook de aardappelen gaar.|Draai twee ballen van het gehakt met ei en kruiden en braad ze 20 minuten in de boter.|Kook de broccoli in 6 minuten.|Serveer met de jus.'],
  ['zalm-pasta', 'Zalmpasta', 'vis', 20, 41, 78, 38, 11, '250 g zalmfilet;200 g tagliatelle;200 g spinazie;125 ml kookroom;1 citroen;2 teentjes knoflook',
    'Kook de tagliatelle.|Bak de knoflook en laat de spinazie slinken.|Voeg de room en de zalm in blokjes toe en gaar 4 minuten.|Meng met de pasta en wat citroensap.'],
  ['zalm-aardappel', 'Zalm met groente en aardappel', 'vis', 30, 34, 52, 28, 11, '250 g zalmfilet;500 g krieltjes;300 g sperziebonen;1 citroen;2 el crème fraîche',
    'Bak de krieltjes in 20 minuten goudbruin.|Kook de sperziebonen in 8 minuten.|Bak de zalm 4 minuten op de huid en 2 minuten op de andere kant.|Serveer met crème fraîche en citroen.'],
  ['spinaziepasta', 'Spinaziepasta', 'rund', 20, 46, 86, 36, 7.5, '200 g rigatoni;1 ui;250 g rundergehakt;450 g spinazie à la crème;100 g gekruide Philadelphia',
    'Kook de rigatoni.|Bak de ui en het gehakt rul.|Warm de spinazie à la crème mee.|Roer de Philadelphia en de pasta erdoor.'],
  ['gepofte-aardappel', 'Gepofte aardappel', 'varken', 60, 30, 68, 34, 6.5, '800 g aardappelen;125 g spekjes;100 g geraspte kaas;125 g zure room;1 krop sla',
    'Pof de aardappelen 50 minuten in de oven op 200 graden.|Bak de spekjes uit.|Snijd de aardappelen open en vul met kaas, spekjes en zure room.|Serveer met sla.'],
  ['gevulde-paprika', 'Gevulde paprika met zoete aardappel', 'rund', 45, 38, 58, 30, 8, "3 paprika's;400 g zoete aardappel;250 g rundergehakt;1 ui;75 g feta",
    'Rooster de zoete aardappel in blokjes 15 minuten op 200 graden.|Bak het gehakt met de ui rul.|Vul de halve paprika\'s met gehakt en zoete aardappel.|Strooi de feta erover en bak nog 20 minuten.'],
  ['creamy-pasta', 'Creamy pasta', 'kip', 20, 50, 78, 30, 7.5, '200 g penne;250 g kipfilet;125 ml kookroom;150 g cherrytomaten;50 g parmezaan;2 teentjes knoflook',
    'Kook de penne.|Bak de kip in blokjes met de knoflook.|Voeg tomaatjes en room toe en laat 5 minuten inkoken.|Roer de parmezaan en de pasta erdoor.'],
];
/* Kruiden bij de gerechten hierboven, voor 2 personen. Staat er in een recept zelf een lijstje, dan gaat dat voor.
   Peper en zout staan er niet bij. */
const KRUIDEN = Object.fromEntries(Object.entries({
  'teriyaki-kip': '1 tl gemberpoeder;0,5 tl chilivlokken',
  bolognese: '1 tl oregano;1 tl gedroogde basilicum;1 laurierblad',
  kipwraps: '1 tl paprikapoeder;1 tl komijn;0,5 tl knoflookpoeder',
  chili: '2 tl komijn;1 tl chilipoeder;1 tl paprikapoeder;1 tl oregano',
  shakshuka: '1 tl komijn;1 tl paprikapoeder;0,5 tl chilivlokken',
  'biefstuk-noedels': '1 tl gemberpoeder;0,5 tl chilivlokken',
  'gnocchi-kip': '1 tl Italiaanse kruiden;1 snuf nootmuskaat',
  linzencurry: '1 tl kurkuma;1 tl komijn;0,5 tl gemberpoeder',
  boerenomelet: '1 tl paprikapoeder;1 el bieslook',
  boerenkool: '1 laurierblad;1 snuf nootmuskaat',
  andijviestamppot: '1 snuf nootmuskaat',
  tonijnpasta: '1 tl oregano;0,5 tl chilivlokken',
  'kip-traybake': '2 tl paprikapoeder;1 tl tijm;1 tl rozemarijn;1 tl knoflookpoeder',
  'gehakt-couscous': '2 tl komijn;1 tl paprikapoeder;0,5 tl kaneel',
  nasi: '1 tl gemalen koriander;0,5 tl gemberpoeder;0,5 tl knoflookpoeder',
  pompoensoep: '0,5 tl kerriepoeder;1 snuf nootmuskaat',
  'pulled-chicken': '2 tl gerookte paprikapoeder;1 tl komijn;1 tl knoflookpoeder',
  quesadillas: '1 tl paprikapoeder;1 tl komijn;0,5 tl chilipoeder',
  'butter-chicken': '2 tl garam masala;1 tl paprikapoeder;0,5 tl kurkuma;0,5 tl gemberpoeder',
  'one-pot-lasagna': '2 tl Italiaanse kruiden;1 tl paprikapoeder',
  'turkse-pasta': '1 tl komijn;1 tl gedroogde munt;0,5 tl chilivlokken',
  kipburger: '1 tl paprikapoeder;0,5 tl knoflookpoeder',
  risotto: '1 tl tijm;1 el peterselie',
  steak: '1 tl rozemarijn;1 tl tijm;0,5 tl knoflookpoeder',
  avg: '1 tl gehaktkruiden;1 snuf nootmuskaat',
  'zalm-pasta': '1 tl dille;0,5 tl chilivlokken',
  'zalm-aardappel': '1 tl dille;1 tl rozemarijn',
  spinaziepasta: '1 tl paprikapoeder;1 snuf nootmuskaat',
  'gepofte-aardappel': '1 tl paprikapoeder;1 el bieslook',
  'gevulde-paprika': '1 tl komijn;1 tl paprikapoeder;1 tl oregano',
  'creamy-pasta': '2 tl Italiaanse kruiden;1 tl paprikapoeder',
}).map(([id, k]) => [id, k.split(';')]));
const startRecepten = () => [...EIGEN.map(r => [r, true]), ...STARTSET.map(r => [r, false])].map(([[id, naam, soort, min, eiwit, kh, vet, kosten, ing, stappen], eigen]) =>
  [id, { naam, soort, min, eiwit, kh, vet, kosten, personen: 2, ing: ing.split(';'), stappen: stappen.split('|'), bron: '', eigen }]);

/* Voorbeelden krijgen vb:true, zodat ze in één keer te wissen zijn. Alles draait om de dag van vandaag. */
function voorbeelden() {
  const v = vandaag(), ma = maandagVan(v), uit = [], voeg = (k, id, d) => uit.push([k, id, { ...d, vb: true }]);
  const blok = (id, dag, tijd, duur, titel, extra = {}) => voeg('blok', id, { titel, datum: plus(v, dag), tijd, duur, ...extra });
  blok('vb-overleg', 0, '10:00', 60, 'Werkoverleg', { bron: 'apple' });
  blok('vb-focus', 0, '13:00', 120, 'Focusblok');
  blok('vb-bellen', 0, '16:30', 30, 'Bellen met de garage');
  blok('vb-tandarts', 1, '16:00', 30, 'Tandarts', { bron: 'apple' });
  blok('vb-focus2', 1, '09:00', 120, 'Focusblok');
  blok('vb-verjaardag', 3, '15:00', 180, 'Verjaardag opa', { bron: 'apple', samen: true });
  blok('vb-wandelen', 5, '11:00', 90, 'Samen wandelen', { samen: true });
  blok('vb-padel', 2, '20:00', 90, 'Padel', { bron: 'apple' });
  blok('vb-opruimen', -1, '19:30', 45, 'Keuken opruimen', { gedaan: true });
  voeg('blok', 'vb-weekmenu', { titel: 'Weekmenu en boodschappen', datum: ma, tijd: '19:00', duur: 30, herhaal: [0], samen: true });

  const tr = (dag, tijd, naam, oef, gedaan) => voeg('training', 'vb-tr' + (dag + 9), { naam, datum: plus(v, dag), tijd, duur: 70, oefeningen: oef, gedaan: !!gedaan, bron: 'gymbie' });
  tr(-2, '18:00', 'Benen', ['Squat', 'Romanian deadlift', 'Leg press', 'Calf raise'], true);
  tr(0, '18:00', 'Push', ['Bench press', 'Shoulder press', 'Incline dumbbell press', 'Triceps pushdown']);
  tr(2, '17:30', 'Pull', ['Deadlift', 'Lat pulldown', 'Seated row', 'Biceps curl']);
  tr(4, '10:00', 'Full body', ['Squat', 'Bench press', 'Barbell row']);

  [['Paspoort verlengen', plus(v, 4)], ['Fietsband plakken', null], ['Cadeau voor opa regelen', plus(v, 1)], ['Zorgverzekering vergelijken', v], ['Schilderij ophangen', null]]
    .forEach(([titel, datum], i) => voeg('taak', 'vb-taak' + i, { titel, datum, gedaan: false, op: i }));

  startRecepten().forEach(([id, r]) => uit.push(['recept', id, r]));
  const week = ['taco-bowl', 'quesadillas', 'turkse-pasta', 'linzencurry', 'zalm-pasta', 'kipburger', 'risotto'], i0 = (dow(v) + 6) % 7;
  week.forEach((r, i) => {
    const d = plus(ma, i);
    if (i === i0) voeg('menu', d, { recept: 'creamy-pasta', personen: 2, reden: 'Veel eiwit op je trainingsdag' });
    else if (i === i0 + 1) voeg('menu', d, { recept: 'spinaziepasta', personen: 2, reden: 'Je hebt nog rundergehakt in de vriezer' });
    else if (i === i0 + 2) voeg('menu', d, { recept: 'biefstuk-noedels', personen: 2, reden: 'Snel klaar, want Padel om 20:00' });
    else voeg('menu', d, { recept: r, personen: 2, gekookt: i < i0 });
  });
  voeg('week', ma, { dagen: 7, eiwit: true, snel: false, budget: false, max: 60, nieuw: 1 });

  const vr = (naam, n, u, plek, genoeg) => voeg('voorraad', 'vb-' + slug(naam), { naam, n, u, plek, genoeg: !!genoeg });
  vr('rundergehakt', 500, 'g', 'Vriezer'); vr('kipdijfilet', 500, 'g', 'Vriezer'); vr('spinazie à la crème', 450, 'g', 'Vriezer');
  vr('ei', 4, '', 'Koelkast'); vr('parmezaan', 80, 'g', 'Koelkast'); vr('ui', 3, '', 'Kast'); vr('knoflook', 6, 'teen', 'Kast');
  vr('rijst', 800, 'g', 'Kast'); vr('spaghetti', 500, 'g', 'Kast'); vr('tomatenblokjes', 1, 'blik', 'Kast');
  vr('olijfolie', null, '', 'Kast', true); vr('boter', null, '', 'Koelkast', true); vr('olie', null, '', 'Kast', true); vr('sojasaus', null, '', 'Kast', true); vr('ketjap', null, '', 'Kast', true);

  [['2 l halfvolle melk', 1], ['1 volkorenbrood', 1], ['1 kg Griekse yoghurt', 1], ['6 bananen', 1], ['500 g havermout', 0], ['1 pak koffie', 1]]
    .forEach(([t, aan], i) => { const g = leesIng(t); voeg('vast', 'vb-vast' + i, { ...g, afd: afdVan(g.naam), aan: !!aan }); });
  [['1 pak toiletpapier'], ['4 appels']].forEach(([t], i) => { const g = leesIng(t); voeg('extra', 'vb-extra' + i, { ...g, afd: afdVan(g.naam), klaar: false }); });

  const gew = ['Voor elf uur naar bed', '30 minuten bewegen', 'Morgen voorbereiden', 'Telefoon weg na tien uur'];
  gew.forEach((naam, i) => voeg('gewoonte', 'vb-gw' + i, { naam, op: i }));
  const patroon = ['1011', '1110', '0111', '1101', '1010', '1111'];
  patroon.forEach((p, i) => voeg('glog', plus(v, i - 6), { klaar: [...p].flatMap((c, j) => c === '1' ? ['vb-gw' + j] : []) }));
  voeg('glog', v, { klaar: ['vb-gw0'] });

  [[6.8, 35, 7100], [7.4, 70, 10400], [6.2, 20, 5200], [7.9, 45, 8300], [7.1, 75, 11200], [6.6, 30, 6400], [7.6, 25, 4300]]
    .forEach(([slaap, minuten, stappen], i) => voeg('dag', plus(v, i - 6), { slaap, minuten, stappen, bron: 'garmin' }));

  const mk = v.slice(0, 7), vm = plus(mk + '-01', -1).slice(0, 7);
  voeg('wiel', vm, { scores: [6, 5, 7, 7, 6, 5, 6, 5] });
  voeg('wiel', mk, { scores: [7, 6, 8, 7, 6, 4, 7, 5] });

  [['Ideeën voor 2027', 'Weekend weg in het voorjaar\nEen keer per maand samen iets nieuws koken\nBalkon opknappen'], ['Maten', 'Raam slaapkamer: 142 x 118 cm\nNis naast de kast: 61 cm breed']]
    .forEach(([titel, tekst], i) => voeg('notitie', 'vb-not' + i, { titel, tekst, tijd: Date.now() - (i + 1) * 36e5, vast: i === 0 }));
  return uit;
}
const WIEL = ['Gezondheid', 'Geld', 'Relatie', 'Familie en vrienden', 'Werk', 'Groei', 'Plezier', 'Huis en rust'];
