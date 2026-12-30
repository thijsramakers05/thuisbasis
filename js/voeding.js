'use strict';
/* Eiwit, koolhydraten en vet uitrekenen uit de ingrediënten. Alles gebeurt op het toestel zelf.
   Per regel: [herkenning, eiwit, koolhydraten, vet per 100 g zoals je het koopt, gewicht in gram per maat].
   Het zijn afgeronde gemiddelden. De eerste regel die past telt, dus bijzondere namen staan boven algemene. */

const VOEDING = [
  // telt niet mee
  [/bouillon|\bwater\b|bakpoeder|gist\b|azijn|^ijsblok/, 0, 0, 0, { stuk: 10, el: 15, blik: 400 }],
  // sauzen en smaakmakers
  [/bonen in tomatensaus/, 4.5, 13, 0.4, { blik: 400 }], [/salsa|tacosaus/, 1.2, 6, 0.3, { pot: 230 }],
  [/pastasaus|tomatensaus|spaghettisaus/, 1.5, 7, 2, { pot: 400, blik: 400, pak: 400 }],
  [/pindasaus|satésaus/, 8, 18, 20, { el: 20, pot: 350 }],
  [/pindakaas|notenpasta/, 24, 14, 51, { el: 20, tl: 8 }],
  [/tahin/, 22, 10, 56, { el: 18, tl: 7 }],
  [/sojasaus|\bsoja\b$|tamari/, 8, 7, 0, {}], [/vissaus/, 9, 5, 0, {}], [/ketjap/, 4, 45, 0, { el: 18, tl: 6 }],
  [/teriyaki/, 4, 32, 0.3, { el: 18, fles: 250 }], [/oestersaus|hoisin/, 3, 30, 1, { el: 18 }], [/chilisaus|sriracha/, 1, 40, 0.5, { el: 18 }],
  [/barbecuesaus|bbq/, 1, 32, 0.4, { el: 18 }], [/ketchup|currysaus/, 1.2, 24, 0.2, { el: 17 }],
  [/mayo/, 1, 3, 72, { el: 15, tl: 5 }], [/knoflooksaus|cocktailsaus|whiskysaus|dressing/, 1, 8, 30, {}],
  [/mosterd/, 6, 4, 6, {}], [/pesto/, 5, 5, 42, { pot: 190 }], [/hummus|houmous/, 7, 12, 22, { el: 20, bak: 200 }], [/tzatziki/, 4, 4, 8, { el: 20, bak: 200 }], [/guacamole/, 2, 4, 15, { el: 20, bak: 200 }],
  [/sambal|harissa/, 2, 9, 3, { tl: 6 }], [/(curry|kerrie|tikka|tandoori|wok)\s?pasta|boemboe/, 3, 10, 10, { pot: 100, pak: 100, zak: 100 }], [/miso/, 12, 25, 6, {}],
  [/honing|siroop|stroop/, 0.3, 80, 0, { el: 20, tl: 7 }], [/suiker/, 0, 100, 0, { el: 12, tl: 4 }], [/\bjam\b/, 0.5, 60, 0, { el: 20 }],
  [/\bwijn\b/, 0.1, 2, 0, {}], [/\bbier\b/, 0.4, 3, 0, { blik: 330, fles: 300 }],
  // vetten en zuivel
  [/(tonijn|sardines?|makreel).*olie/, 25, 0, 10, { blik: 110 }],
  [/zongedroogde tomaa?t/, 5, 15, 15, { stuk: 5, pot: 160, el: 15 }],
  [/olie\b/, 0, 0, 100, { el: 10, tl: 4, ml: 0.92 }], [/kruidenboter|knoflookboter/, 1, 2, 70, { stuk: 10 }], [/boter\b|margarine|ghee|reuzel/, 0.7, 0.7, 81, { stuk: 10 }],
  [/kokosmelk.*light|light.*kokosmelk/, 1, 2, 7, { blik: 400 }], [/kokosmelk|kokosroom|santen/, 1.6, 3, 17, { blik: 400, pak: 200 }], [/kokosrasp/, 6, 7, 62, { el: 6 }],
  [/spinazie à la cr[eè]me|spinazie a la creme/, 2.5, 4, 3, { pak: 450 }],
  [/cr[eè]me fra[iî]che/, 2.5, 3, 32, { el: 20, tl: 8, bak: 125 }], [/zure room/, 3.3, 4, 10, { el: 20, bak: 125 }], [/mascarpone/, 5, 4, 41, { el: 20, bak: 250 }],
  [/philadelphia.*light|light.*(philadelphia|roomkaas)/, 7.5, 5, 11, { el: 20, bak: 150 }], [/philadelphia|roomkaas|kruidenkaas|boursin|smeerkaas/, 5.5, 4, 22, { el: 20, bak: 150, pak: 150 }],
  [/slagroom/, 2.2, 3, 35, { bak: 250, pak: 250 }], [/room\b/, 3, 4, 20, { bak: 125, pak: 200 }],
  [/karnemelk/, 3.1, 4, 0.2, { pak: 1000 }], [/magere melk/, 3.5, 4.8, 0.1, { pak: 1000 }], [/volle melk/, 3.4, 4.6, 3.5, { pak: 1000 }], [/(haver|amandel|soja|rijst|plantaardige )(melk|drink)/, 1.5, 4, 1.6, { pak: 1000 }], [/melk\b/, 3.4, 4.7, 1.5, { pak: 1000 }],
  [/skyr/, 10.5, 4, 0.2, { el: 25, bak: 450 }], [/griekse yoghurt.*(0|mager)|magere griekse/, 10, 4, 0, { el: 25, bak: 500 }], [/griekse yoghurt/, 5, 4, 9, { el: 25, bak: 500 }],
  [/magere yoghurt/, 4.5, 4.5, 0.1, { el: 20, pak: 1000 }], [/yoghurt/, 4, 4.5, 3, { el: 20, pak: 1000, bak: 150 }], [/magere kwark/, 9.5, 4, 0.1, { el: 25, bak: 500 }], [/kwark/, 8, 4, 4, { el: 25, bak: 500 }],
  [/h[uü]ttenk[aä]se|cottage/, 12, 2.5, 4.5, { el: 25, bak: 200 }], [/ricotta/, 9, 4, 10, { el: 20, bak: 250 }], [/mozzarella/, 18, 1.5, 18, { stuk: 125, bak: 125, zak: 125, pak: 125, el: 10 }], [/burrata/, 12, 2, 23, { stuk: 125 }],
  [/feta|witte kaas/, 16, 1, 23, { stuk: 200, pak: 200, el: 15 }], [/parmezaan|pecorino|grana padano/, 33, 0, 29, { el: 7, tl: 3, pak: 80 }], [/halloumi/, 22, 2, 25, { pak: 225, stuk: 225, plak: 25 }], [/geitenkaas/, 17, 1, 24, { plak: 20, pak: 100, stuk: 100 }],
  [/(20|30)\s?\+|magere kaas/, 29, 0, 17, { plak: 20, el: 8, zak: 150 }], [/kaas\b|cheddar|gruy[eè]re|emmentaler/, 25, 0.5, 31, { plak: 20, el: 8, zak: 150, pak: 150 }],
  [/eiwit(poeder|shake)|whey/, 78, 7, 6, { stuk: 30, el: 10 }], [/\beiwit(ten)?\b/, 10.5, 0.7, 0.2, { stuk: 33 }], [/eigeel|eidooiers?|dooiers?/, 16, 0.5, 30, { stuk: 18 }], [/\bei(eren|tjes?)?\b/, 12.5, 0.7, 9.5, { stuk: 55 }],
  // brood en deeg
  [/hamburgerb|brioche|bol(len|letjes?)?\b(?! (mozz|knof|gehakt))|kaiserbrood/, 9, 48, 5, { stuk: 60 }], [/wrap|tortilla(?!.*chips)/, 8, 50, 7, { stuk: 55 }], [/taco\s?(schelp|shell)/, 7, 62, 20, { stuk: 12 }], [/tortilla\s?chips|nacho/, 6.5, 62, 23, { zak: 185 }],
  [/bladerdeeg/, 5, 36, 23, { plak: 45, stuk: 45, pak: 450, rol: 270 }], [/filodeeg/, 8, 58, 3, { stuk: 25, plak: 25, pak: 270 }], [/pizza(deeg|bodem)/, 8, 48, 4, { stuk: 250, pak: 400, rol: 400 }],
  [/naan/, 8.5, 48, 6, { stuk: 110 }], [/pita/, 9, 50, 1.5, { stuk: 60 }], [/ciabatta|panini/, 8.5, 50, 3, { stuk: 90 }], [/turks brood|focaccia/, 8.5, 48, 3, { stuk: 300 }], [/stokbrood|baguette/, 8.5, 54, 1.5, { stuk: 250, plak: 20 }], [/croissant/, 8, 44, 22, { stuk: 45 }],
  [/cracker|beschuit/, 11, 72, 6, { stuk: 10 }], [/volkoren.*brood|roggebrood/, 10.5, 40, 2.5, { plak: 35, stuk: 35 }], [/brood\b/, 9, 46, 2, { plak: 35, stuk: 35 }],
  // peulvruchten en vegetarisch
  [/kikkererwten/, 7.5, 16, 2.6, { blik: 240, pot: 230 }], [/(kidney|zwarte|bruine|witte|chili)\s?bonen|bonenmix/, 7.5, 14, 0.6, { blik: 240, pot: 230 }], [/linzen/, 24, 48, 1.5, { blik: 80, pot: 80, zak: 80 }],
  [/edamame|sojabonen/, 11, 8, 5, {}], [/doperwt|erwten/, 5.5, 9.5, 0.5, { blik: 280, pot: 230 }], [/tuinbonen/, 6, 9, 0.5, {}], [/(sperzie|snij)bonen|haricots/, 2, 4, 0.2, { zak: 300 }], [/peultjes|sugarsnaps/, 3, 6, 0.2, { zak: 150, bak: 150 }],
  [/tofu|tahoe/, 13, 1.5, 7.5, { pak: 375, stuk: 375 }], [/tempeh/, 19, 5, 9, { pak: 200 }], [/falafel/, 9, 22, 12, { stuk: 20 }], [/seitan/, 22, 5, 2, {}], [/(vega|plantaardig).*(burger|schnitzel)/, 14, 14, 10, { stuk: 85 }], [/(vega|plantaardig)/, 17, 6, 5, { pak: 175, stuk: 85 }],
  // vlees
  [/kip.*(burger|schnitzel|krokant)|kipnugget|gepaneerde kip/, 14, 14, 12, { stuk: 100 }], [/kip(pen)?gehakt/, 19, 0.5, 8, {}], [/kip(pen)?\s?dij/, 18, 0, 9, { stuk: 90 }], [/drumstick|kippenpo|kipkluif|kippenvleugel/, 18, 0, 11, { stuk: 70 }], [/kipshoarma/, 20, 1, 4, {}],
  [/kip(pen)?\s?(filet|borst|haas|reepjes|blokjes)/, 23, 0, 1.5, { stuk: 150 }], [/\bkip/, 21, 0, 4, { stuk: 150 }], [/kalkoen/, 23, 0, 2, { stuk: 125, plak: 15 }], [/eend/, 19, 0, 15, { stuk: 200 }],
  [/mager.*gehakt/, 21, 0, 7, {}], [/rund.*gehakt|gehakt.*rund/, 20, 0, 15, {}], [/varken.*gehakt/, 17, 0, 22, {}], [/gehakt/, 18.5, 0.5, 18, { stuk: 30 }],
  [/hamburger/, 17, 3, 17, { stuk: 100 }], [/entrecote|rib-?eye/, 21, 0, 12, { stuk: 200 }], [/biefstuk|\bsteak|bavette|ossenhaas|kogelbief/, 22.5, 0, 3.5, { stuk: 150 }], [/sucade|runderlap|riblap|stoofvlees|\brund/, 21, 0, 8, { stuk: 150 }], [/rosbief/, 22, 0, 3, { plak: 15 }],
  [/varkenshaas/, 22, 0, 3, { stuk: 300 }], [/schnitzel/, 17, 13, 9, { stuk: 120 }], [/karbonade/, 21, 0, 10, { stuk: 125 }], [/speklap/, 16, 0, 30, { stuk: 100 }], [/spek|bacon|pancetta/, 16, 1, 24, { plak: 10, el: 15 }], [/\bham(blokjes|reepjes|lappen)?\b|prosciutto/, 20, 1, 5, { plak: 15 }], [/pulled pork/, 19, 7, 9, {}], [/shoarma|gyros/, 19, 1, 9, {}], [/varken/, 21, 0, 8, { stuk: 125 }],
  [/rookworst/, 13, 3, 27, { stuk: 275 }], [/chorizo|salami/, 21, 2, 36, { plak: 6, stuk: 200 }], [/worst/, 14, 2, 23, { stuk: 100 }], [/lam(s|sgehakt|svlees)?\b|lamsrack/, 19, 0, 14, { stuk: 100 }],
  // vis
  [/vissticks?/, 12, 19, 8, { stuk: 30 }], [/lekkerbek|kibbeling/, 14, 12, 12, { stuk: 125 }], [/gerookte zalm/, 22, 0, 11, { plak: 20, pak: 100 }], [/zalm/, 20, 0, 14, { stuk: 125, blik: 150 }], [/tonijn/, 25, 0, 1, { blik: 110, stuk: 125 }], [/makreel/, 19, 0, 24, { stuk: 150, blik: 100 }], [/haring|sardine/, 18, 0, 15, { stuk: 75, blik: 90 }], [/forel/, 20, 0, 5, { stuk: 125 }],
  [/garnaa?l|gamba|scampi/, 18, 0.5, 1, { stuk: 12 }], [/mossel/, 11, 3, 2, {}], [/inktvis|calamari/, 16, 2, 1, {}], [/kabeljauw|koolvis|tilapia|pangasius|witvis|schol|heek|zeebaars|dorade/, 18, 0, 1.5, { stuk: 130 }], [/surimi/, 8, 14, 1, { stuk: 15 }], [/ansjovis/, 25, 0, 10, { stuk: 4, blik: 30 }], [/\bvis(filets?)?\b/, 19, 0, 4, { stuk: 130 }],
  // pasta, rijst en aardappel
  [/zoete aardappel(?!.*friet)/, 1.6, 18, 0.1, { stuk: 250 }], [/friet|patat|aardappelpartjes|r[oö]sti/, 2.5, 23, 5, { zak: 750 }], [/gnocchi/, 4.5, 34, 0.6, { pak: 500, zak: 500 }], [/aardappel(schijfjes|blokjes)|gebakken aardappel/, 2, 16, 3, { zak: 450 }], [/aardappel(?!zetmeel)|\bkriel/, 2, 16, 0.1, { stuk: 100, zak: 1000 }],
  [/bloemkool/, 2, 3, 0.3, { stuk: 600, zak: 400 }], [/rijst(papier|vel)/, 3, 80, 0.5, { stuk: 10 }], [/mihoen|rijstnoedel|rijstmie|glasnoedel/, 6, 80, 0.6, { stuk: 60, pak: 250 }], [/gekookte rijst|kant-en-klare rijst/, 3, 28, 0.5, { bak: 250, zak: 250 }], [/(zilvervlies|volkoren|bruine )\s?rijst/, 8, 74, 2.7, { zak: 125 }], [/rijst/, 7.5, 78, 0.8, { zak: 125 }],
  [/(pasta|spaghetti|macaroni|nasi|bami|noedel)\S*groente/, 1.8, 4.5, 0.3, { zak: 400, pak: 400 }], [/tortellini|ravioli|verse pasta|cappelletti/, 11, 42, 7, { zak: 250, pak: 250 }], [/volkoren.*(pasta|spaghetti|penne|macaroni|fusilli)/, 13, 63, 2.5, { pak: 500 }], [/lasagne/, 12.5, 71, 1.5, { stuk: 18, plak: 18, pak: 250 }], [/pasta|spaghetti|penne|linguine|tagliatelle|rigatoni|macaroni|fusilli|farfalle|orzo|cannelloni|orecchiette|vermicelli|fettuccine/, 12.5, 71, 1.5, { pak: 500 }], [/noedel|mie\b|mienest|\bbami\b|udon|ramen/, 11, 70, 2, { stuk: 60, pak: 250 }],
  [/couscous/, 12, 70, 1.5, { el: 12 }], [/bulgur/, 12, 66, 1.7, { el: 12 }], [/quinoa/, 14, 60, 6, { el: 12 }], [/havermout|havervlok/, 13, 59, 7, { el: 10 }], [/granola|muesli|cruesli/, 10, 60, 14, { el: 10 }], [/polenta/, 8, 74, 1.5, {}], [/maizena|aardappelzetmeel/, 0.3, 88, 0.1, { el: 10, tl: 3 }], [/paneermeel|panko/, 11, 72, 2.5, { el: 8 }], [/bloem\b|\bmeel\b/, 11, 71, 1.2, { el: 10, tl: 4 }],
  // noten, pitten en zoet
  [/pijnboompit/, 14, 7, 65, { el: 10 }], [/(pompoen|zonnebloem)pit/, 27, 10, 49, { el: 10 }], [/sesam|lijnzaad|chiazaad/, 18, 8, 45, { el: 9, tl: 3 }], [/cashew/, 18, 27, 46, { el: 10 }], [/pinda/, 26, 12, 49, { el: 10 }], [/amandel|walnoot|walnoten|hazelnoot|pecan|pistache|\bnoten/, 18, 9, 57, { el: 10 }], [/cacao/, 20, 14, 18, { el: 7, tl: 3 }], [/chocola/, 7, 48, 34, { stuk: 5, el: 12 }], [/\bijs\b|roomijs/, 3.5, 24, 9, { stuk: 50 }],
  // groente
  [/tomatenpuree/, 4.5, 14, 0.3, { blik: 70, el: 20, tl: 7 }], [/tomatenblokjes|gepelde toma|passata|gezeefde toma|polpa|toma\S* (uit|in) blik/, 1.3, 4, 0.2, { blik: 400, pak: 500, pot: 680, fles: 680 }], [/(cherry|snoep|kers)\s?toma/, 1, 3.5, 0.3, { stuk: 12, bak: 250 }], [/toma(at|ten|atjes)/, 0.9, 3, 0.2, { stuk: 90, blik: 400 }],
  [/ma[iï]s/, 3, 15, 1.6, { blik: 285, stuk: 120, el: 15 }], [/koolsalade|coleslaw/, 1, 10, 9, { bak: 200 }], [/olijven/, 1, 1, 17, { stuk: 4, pot: 160, blik: 150, el: 15 }], [/kappertjes/, 2, 1, 0.5, { el: 10, tl: 4 }], [/augurk|zilverui/, 0.7, 3, 0.1, { stuk: 30, pot: 300 }],
  [/gebakken ui/, 6, 40, 45, { el: 7 }], [/bosui|lente-?ui/, 1.8, 5, 0.2, { stuk: 15, bos: 100 }], [/sjalot/, 1.5, 8, 0.1, { stuk: 30 }], [/\bui(en|tjes?)?\b/, 1.2, 7, 0.1, { stuk: 90 }], [/\b(bol|bollen|bolletje) knoflook/, 6, 28, 0.5, { stuk: 40 }], [/knoflook/, 6, 28, 0.5, { stuk: 4, teen: 4 }], [/\bgember/, 1.8, 13, 0.8, { stuk: 20 }], [/\bprei/, 1.8, 4, 0.3, { stuk: 200 }],
  [/(rode|groene|spaanse|chili)\s?peper(tje)?s?\b|jalape/, 1.5, 5, 0.3, { stuk: 15 }], [/puntpaprika/, 1, 5, 0.2, { stuk: 100 }], [/paprika/, 1, 5, 0.2, { stuk: 160 }], [/broccoli/, 3, 3, 0.4, { stuk: 350, zak: 400 }], [/courgette/, 1.5, 2, 0.3, { stuk: 275 }], [/aubergine/, 1, 3, 0.2, { stuk: 275 }], [/spinazie/, 2.6, 1, 0.5, { zak: 300, pak: 450 }],
  [/little gem/, 1.2, 1.7, 0.2, { stuk: 120 }], [/\S*sla\b|rucola|slamix/, 1.2, 1.7, 0.2, { stuk: 200, zak: 100, bak: 100 }], [/komkommer/, 0.7, 2, 0.1, { stuk: 350 }], [/avocado/, 2, 2, 17, { stuk: 140 }], [/champignon|paddenst|kastanjechamp|oesterzwam|shiitake/, 2.5, 1, 0.3, { stuk: 15, bak: 250 }],
  [/boerenkool/, 3.5, 4, 0.8, { zak: 400 }], [/andijvie/, 1.2, 1.5, 0.2, { stuk: 400, zak: 400 }], [/witlof/, 1, 2.5, 0.1, { stuk: 120 }], [/zuurkool/, 1, 1.5, 0.2, { zak: 500, pak: 500 }], [/spruit/, 3.5, 5, 0.5, { zak: 500 }], [/kool\b/, 1.4, 4, 0.2, { stuk: 800, zak: 300 }], [/pompoen/, 1, 6, 0.1, { stuk: 800, zak: 400 }], [/asperge/, 2, 2, 0.1, { stuk: 25, bos: 400 }], [/venkel/, 1.2, 3, 0.2, { stuk: 250 }], [/bleekselderij|stengels? selderij/, 0.7, 1.5, 0.2, { stuk: 40 }], [/knolselderij|pastinaak/, 1.5, 6, 0.3, { stuk: 400 }], [/biet/, 1.6, 8, 0.1, { stuk: 100, pak: 500 }], [/radijs/, 0.7, 2, 0.1, { stuk: 10, bos: 150 }], [/taug[eé]/, 3, 3, 0.2, { zak: 250 }], [/paksoi/, 1.2, 1.5, 0.2, { stuk: 200 }], [/wortel|peen/, 0.8, 7, 0.2, { stuk: 90, zak: 400 }], [/groente|roerbakmix|wokmix/, 1.8, 4.5, 0.3, { zak: 400, pak: 400 }],
  // fruit
  [/(citroen|limoen)(rasp|schil)/, 0, 0, 0, { stuk: 2, el: 5, tl: 2 }], [/citroen|limoen/, 0.4, 3, 0.1, { stuk: 40 }], [/granaatappel/, 1, 14, 1, { stuk: 120, el: 12, bak: 100 }], [/sinaasappel/, 0.9, 9, 0.1, { stuk: 140 }], [/appelmoes/, 0.3, 17, 0.1, { el: 25, pot: 350 }], [/appel|\bpeer\b|peren/, 0.3, 12, 0.1, { stuk: 130 }], [/banaan|bananen/, 1.2, 20, 0.3, { stuk: 120 }], [/mango/, 0.7, 14, 0.4, { stuk: 200 }], [/ananas/, 0.5, 12, 0.1, { blik: 340, plak: 40, stuk: 800 }], [/rozijn|cranberr/, 2, 70, 0.6, { el: 10 }], [/dadel|vijg/, 2, 65, 0.4, { stuk: 15 }], [/druiven/, 0.6, 16, 0.2, { bak: 500 }], [/aardbei|framboos|frambozen|bessen|bramen/, 0.9, 6, 0.3, { bak: 250 }],
];

const Voeding = (() => {
  const VELDEN = ['eiwit', 'kh', 'vet'];
  const MATEN = { el: 15, tl: 5, snuf: 0.5 };
  /* Woorden vooraan die geen echte maat zijn, maar wel iets zeggen over de hoeveelheid */
  const VOOR = [[/^(flinke )?scheut(je)?s? /, 10], [/^klont(je)?s? /, 10], [/^hand(je|vol|jes)? /, 25], [/^(kop|mok)(je|jes|pen)? /, 150], [/^beker(tje|s)? /, 200], [/^(schep(je|pen)?|lepel(s)?) /, 20]];

  /* Eén ingrediënt: {g, waarde} of {mist: 'onbekend' | 'hoeveelheid'}; null als het niet meetelt (kruiden) */
  function lees(regel) {
    let { n, u, naam } = leesIng(regel), s = naam.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/,.*$/, '').replace(/\s+/g, ' ').trim(), maal = 1, vast = null;
    if (!s || isKruid(s) || /^(sap|rasp) van /.test(s)) return null;
    if (/^halve? /.test(s)) { n = (n || 1) * 0.5; s = s.replace(/^halve? /, ''); }
    for (const [re, g] of VOOR) if (!u && re.test(s)) { vast = g; if (n === null) n = 1; s = s.replace(re, ''); }
    if (/^(grote|flinke) /.test(s)) maal = 1.25; else if (/^(kleine?|mini) /.test(s)) maal = 0.75;
    const rij = VOEDING.find(([re]) => re.test(s)); if (!rij) return { mist: 'onbekend', naam };
    const [, e, k, v, m] = rij; if (!(e || k || v)) return null;
    if (n === null) return { mist: 'hoeveelheid', naam };
    const per = u === 'g' ? 1 : u === 'ml' ? m.ml || 1 : vast ?? (u ? m[u] ?? MATEN[u] : m.stuk && m.stuk * maal);
    return per ? { g: n * per, waarde: [e, k, v] } : { mist: 'hoeveelheid', naam };
  }

  /* Totaal per persoon, plus wat niet meegeteld kon worden */
  function reken(ing, personen) {
    const som = [0, 0, 0], onbekend = [], hoeveelheid = []; let mee = 0;
    for (const regel of ing || []) {
      const x = lees(regel); if (!x) continue;
      if (x.mist) { (x.mist === 'onbekend' ? onbekend : hoeveelheid).push(x.naam); continue; }
      mee++; x.waarde.forEach((w, i) => som[i] += w * x.g / 100);
    }
    const [eiwit, kh, vet] = som.map(x => Math.round(x / (personen > 0 ? personen : 2)));
    return mee ? { eiwit, kh, vet, onbekend, hoeveelheid } : { eiwit: null, kh: null, vet: null, onbekend, hoeveelheid };
  }

  /* Lege waarden van een recept aanvullen; wat al is ingevuld blijft staan */
  function vul(r) {
    const leeg = VELDEN.filter(k => r[k] == null); if (!leeg.length) return r;
    const b = reken(r.ing, r.personen); if (b.eiwit == null) return r;
    return { ...r, ...Object.fromEntries(leeg.map(k => [k, b[k]])), vanzelf: leeg };
  }
  return { VELDEN, lees, reken, vul };
})();
