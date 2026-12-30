'use strict';
/* Eiwit, koolhydraten, vet en kosten uitrekenen uit de ingrediënten. Alles gebeurt op het toestel zelf.
   Per regel: [herkenning, eiwit, koolhydraten, vet per 100 g zoals je het koopt, prijs per kilo, gewicht in gram per maat].
   Het zijn afgeronde gemiddelden, de prijzen zijn een schatting voor een gewone supermarkt eind 2026.
   Namen worden eerst kleine letters zonder accenten. De eerste regel die past telt, dus bijzondere namen staan boven algemene. */

const VOEDING = [
  // geeft geen of bijna geen voedingswaarde
  [/^(warm |heet |koud |lauw |kokend )?(kraan|kokos|bruis|kook)?water$|ijsblok/, 0, 0, 0, 0, { stuk: 1 }],
  [/bouillon(blok|tablet|poeder)|fondblok/, 0, 0, 0, 15, { stuk: 10, tl: 5 }], [/bouillon|\bfond\b/, 0, 0, 0, 0.4, { stuk: 10, pot: 350, blik: 400 }],
  [/bakpoeder|baksoda|\bgist\b|gelatine|vanille(stok|extract|aroma)/, 0, 0, 0, 15, { stuk: 4, zak: 8 }],
  [/citroengras|sereh|\blaos|limoenblad|\bnori\b|zeewier|wakame/, 0, 0, 0, 25, { stuk: 5, pak: 20 }], [/(citroen|limoen|sinaasappel)(rasp|schil)/, 0, 0, 0, 0, { stuk: 2 }],
  [/balsamico/, 0.5, 17, 0, 8, { fles: 500 }], [/azijn/, 0, 0, 0, 3, { fles: 500 }], [/tabasco|liquid smoke|worcester/, 0, 0, 0, 25, { fles: 60 }],
  // sauzen en smaakmakers
  [/\bijs\b|roomijs|waterijs/, 3.5, 24, 9, 5, { stuk: 50, bak: 500 }], [/soep\b/, 2, 6, 2, 3, { blik: 400, zak: 570, pak: 570 }],
  [/bonen in tomatensaus|baked beans|witte bonen in/, 4.5, 13, 0.4, 2.5, { blik: 400 }], [/salsa|taco\s?saus/, 1.2, 6, 0.3, 8, { pot: 230 }],
  [/kaas\s?saus/, 5, 7, 14, 8, { pot: 250, zak: 200 }], [/hollandaise|bearnaise/, 1.5, 5, 25, 8, { pak: 250 }], [/bechamel/, 3, 8, 6, 4, { pak: 400, pot: 400 }], [/(room|champignon|peper|stroganoff|carbonara|alfredo)\S*\s?saus/, 1.5, 6, 9, 6, { pak: 200, pot: 400 }],
  [/pasta\s?saus|tomatensaus|spaghetti\s?saus|bolognesesaus|arr?abb?iata|pizza\s?saus|lasagne\s?saus/, 1.5, 7, 2, 4, { pot: 400, blik: 400, pak: 400 }],
  [/pinda\s?saus|sate\s?saus/, 8, 18, 20, 6, { el: 20, pot: 350 }], [/(tikka|korma|madras|curry|zoetzure|wok)\S*\s\S*saus|woksaus|kormasaus|zoetzure saus/, 2, 12, 6, 7, { pot: 400, zak: 120 }],
  [/nutella|hazelnootpasta|choco(lade)?pasta/, 6, 57, 31, 8, { el: 20, tl: 8 }], [/pindakaas|pindaboter|notenpasta|notenboter|amandelpasta/, 24, 14, 51, 7, { el: 20, tl: 8, pot: 350 }], [/tahin/, 22, 10, 56, 12, { el: 18, tl: 7, pot: 300 }],
  [/sojasaus|\bsoja$|tamari|ketjap asin/, 8, 7, 0, 9, { fles: 150 }], [/vissaus/, 9, 5, 0, 9, { fles: 200 }], [/ketjap/, 4, 45, 0, 6, { el: 18, tl: 6, fles: 250 }],
  [/teriyaki/, 4, 32, 0.3, 10, { el: 18, fles: 250 }], [/oestersaus|hoisin/, 3, 30, 1, 10, { el: 18, fles: 250 }], [/chili\s?saus|sriracha|hot sauce|hete saus/, 1, 40, 0.5, 8, { el: 18, fles: 250 }],
  [/(barbecue|bbq)[\s-]?saus|\bbbq$/, 1, 32, 0.4, 6, { el: 18, fles: 400 }], [/ketchup|currysaus|curry gewurz/, 1.2, 24, 0.2, 4, { el: 17 }], [/frie?t(es)?saus/, 1, 9, 25, 4, { el: 15 }],
  [/mayo|aioli/, 1, 3, 72, 6, { el: 15, tl: 5 }], [/(knoflook|cocktail|whisky|tartaar|sla)\s?saus|dressing|vinaigrette|remoulade|ravigote/, 1, 8, 30, 8, {}],
  [/mosterd(?!zaad)/, 6, 4, 6, 5, { pot: 250 }], [/pesto/, 5, 5, 42, 13, { pot: 190 }], [/tapenade|ajvar|paprikapasta/, 2, 5, 15, 14, { pot: 180, bak: 150 }], [/hummus|houmous/, 7, 12, 22, 9, { el: 20, bak: 200 }], [/tzatziki/, 4, 4, 8, 9, { el: 20, bak: 200 }], [/guacamole/, 2, 4, 15, 12, { el: 20, bak: 200 }],
  [/sambal|harissa|gochujang|chilipasta/, 2, 12, 3, 12, { tl: 6, pot: 200 }], [/(curry|kerrie|tikka|tandoori|masala|korma|laksa|rendang|wok|kruiden)\s?pasta|boemboe|bumbu/, 3, 10, 10, 13, { pot: 100, pak: 100, zak: 100, bak: 100 }], [/\bmiso/, 12, 25, 6, 15, {}],
  [/honing|siroop|stroop|agave/, 0.3, 78, 0, 9, { el: 20, tl: 7 }], [/suiker/, 0, 100, 0, 1.8, { el: 12, tl: 4, zak: 8 }], [/\bjam\b|marmelade|gelei/, 0.5, 60, 0, 6, { el: 20 }],
  [/mirin|rijstwijn|\bsake\b|sherry|\bport\b|marsala/, 0.2, 20, 0, 9, {}], [/wijn\b|\bcider\b/, 0.1, 2, 0, 6.5, { fles: 750 }], [/\bbier\b/, 0.4, 3, 0, 3, { blik: 330, fles: 300, stuk: 330 }], [/\bjus\b(?! d)/, 0.5, 4, 3, 4, {}],
  [/citroen|limoen/, 0.4, 3, 0.1, 10, { stuk: 40 }], [/sap\b|jus d.?orange|\bcola\b|frisdrank|limonade/, 0.3, 10, 0, 2, { pak: 1000, fles: 1000 }],
  // vetten en zuivel
  [/(tonijn|sardine\S*|makreel|ansjovis).*olie/, 25, 0, 10, 14, { blik: 110, stuk: 110 }], [/gedroogde toma/, 5, 15, 15, 16, { stuk: 5, pot: 160, el: 15 }],
  [/(sesam|walnoot|truffel)\s?olie/, 0, 0, 100, 20, { el: 10, tl: 4, ml: 0.92 }], [/olijfolie/, 0, 0, 100, 11, { el: 10, tl: 4, ml: 0.92 }], [/olie\b/, 0, 0, 100, 4.5, { el: 10, tl: 4, ml: 0.92 }],
  [/(kruiden|knoflook)boter/, 1, 2, 70, 12, { stuk: 10 }], [/halvarine|light.*boter|boter.*light/, 0.3, 0.5, 40, 5, { stuk: 10 }], [/boter\b|margarine|\bghee|reuzel|bak en braad|\bbecel\b|\bcroma\b/, 0.7, 0.7, 81, 11, { stuk: 10, pak: 250 }],
  [/kokos(melk|room).*light|light.*kokos(melk|room)/, 1, 2, 7, 4, { blik: 400 }], [/kokos(melk|room|creme)|santen/, 1.6, 3, 17, 4, { blik: 400, pak: 200 }], [/kokos/, 6, 7, 62, 10, { el: 6 }],
  [/spinazie a la creme/, 2.5, 4, 3, 4, { pak: 450, zak: 450 }], [/kookzuivel|kookyog/, 3, 5.4, 7.2, 5.5, { pak: 250, bak: 250, fles: 250 }],
  [/creme fra.*light|light.*creme fra/, 3, 4.5, 15, 6, { el: 20, tl: 8, bak: 200 }], [/creme fra/, 2.5, 3, 32, 7, { el: 20, tl: 8, bak: 125 }], [/zure room/, 3.3, 4, 10, 6, { el: 20, bak: 125 }], [/mascarpone/, 5, 4, 41, 9, { el: 20, bak: 250 }],
  [/(philadelphia|roomkaas|smeerkaas|zuivelspread).*light|light.*(philadelphia|roomkaas|smeerkaas|zuivelspread)/, 7.5, 5, 11, 10, { el: 20, bak: 150 }], [/philadelphia|roomkaas|kruidenkaas|boursin|smeerkaas|zuivelspread|smeltkaas|cream cheese|monchou/, 5.5, 4, 22, 10, { el: 20, bak: 150 }],
  [/(plantaardige|haver|soja|amandel)\S*\s?(kook)?room|(creme|soja) cuisine/, 1, 4, 14, 6, { pak: 250 }], [/slagroom/, 2.2, 3, 35, 6, { bak: 250 }], [/room.*light|light.*room/, 3, 5, 9, 5.5, { bak: 200 }], [/room\b|room\s?cul/, 3, 4, 20, 6, { bak: 200 }],
  [/karnemelk|buttermilk/, 3.1, 4, 0.2, 1.2, { pak: 1000 }], [/kefir/, 3.3, 4, 3, 3, { pak: 500, fles: 500 }], [/gecondenseerde melk/, 8, 55, 8, 6, { blik: 397 }], [/koffiemelk/, 6.5, 10, 4, 3, {}], [/magere melk/, 3.5, 4.8, 0.1, 1.2, { pak: 1000 }], [/halfvolle melk/, 3.4, 4.7, 1.5, 1.2, { pak: 1000 }], [/volle melk/, 3.4, 4.6, 3.5, 1.3, { pak: 1000 }],
  [/(haver|amandel|soja|rijst|plantaardige )\s?(melk|drink)/, 1.5, 4, 1.6, 2, { pak: 1000 }], [/melk\b/, 3.4, 4.7, 1.5, 1.2, { pak: 1000 }], [/\bvla\b|pudding/, 3, 14, 2.5, 2, { pak: 1000, el: 20 }], [/custard/, 0.5, 86, 0.5, 6, { el: 10 }],
  [/skyr/, 10.5, 4, 0.2, 4, { el: 25, bak: 450 }], [/(griekse|turkse).*yog.*(\b0|mager)|magere (griekse|turkse)/, 8, 4, 0, 3.5, { el: 25, bak: 500 }], [/(griekse|turkse) (stijl )?(yog|jog)/, 5, 4, 9, 4, { el: 25, bak: 500 }],
  [/magere (yog|jog)/, 4.5, 4.5, 0.1, 1.5, { el: 20, pak: 1000, bak: 500 }], [/yog?h?urt|joghurt/, 4, 4.5, 3, 1.8, { el: 20, pak: 1000, bak: 150 }], [/magere (franse )?kwark/, 9.5, 4, 0.1, 3, { el: 25, bak: 500 }], [/kwark/, 8, 4, 4, 3.5, { el: 25, bak: 500 }],
  [/kaas(schnitzel|souffle|stengel)|mozzarella\s?stick/, 12, 22, 16, 11, { stuk: 90 }], [/hut+enk|cottage/, 12, 2.5, 4.5, 7, { el: 25, bak: 200 }], [/ricotta/, 9, 4, 10, 8, { el: 20, bak: 250 }], [/moz+arel+a/, 18, 1.5, 18, 8.5, { stuk: 125, bak: 125, el: 10 }], [/burrata/, 12, 2, 23, 18, { stuk: 125, bak: 125 }],
  [/\bfeta|(witte|turkse) kaas/, 16, 1, 23, 10, { stuk: 200, pak: 200, el: 15 }], [/parm[ei]zan|parmezaan|parmesan|parmigiano|pecorino|\bgrana\b|padano/, 33, 0, 29, 21, { el: 7, tl: 3, pak: 80 }], [/halloumi|grillkaas/, 22, 2, 25, 14, { pak: 225, plak: 25 }], [/paneer/, 19, 3, 24, 13, { pak: 225 }],
  [/geiten/, 17, 1, 24, 16, { plak: 20, pak: 100, stuk: 100 }], [/\bbrie\b|camembert/, 20, 0.5, 28, 13, { stuk: 200, plak: 20 }], [/gorgonzola|roquefort|blauwe?\s?(schimmel)?kaas|blue cheese/, 20, 1, 31, 16, { stuk: 125, el: 10 }],
  [/(20|30)\s?\+|magere kaas/, 29, 0, 17, 13, { plak: 20, el: 8, zak: 150 }], [/kaas|cheddar|gruyere|emment(h)?al|gouda\b|goudse|edammer|raclette|manchego|provolone|belegen|old amsterdam|leerdammer|maasdam/, 25, 0.5, 31, 12, { plak: 20, el: 8, zak: 150, pak: 200, stuk: 20 }],
  [/eiwit(poeder|shake)|\bwhey/, 78, 7, 6, 25, { stuk: 30, el: 10 }], [/\beiwit(ten)?\b/, 10.5, 0.7, 0.2, 5, { stuk: 33 }], [/eigeel|dooier/, 16, 0.5, 30, 14, { stuk: 18 }], [/\bei\b|ei(eren|tjes?)\b/, 12.5, 0.7, 9.5, 5.2, { stuk: 55, bak: 550, pak: 550 }],
  // vervangers en gemengde burgers staan voor de gewone soorten
  [/(groente|bonen|linzen|kikkererwten|noten|veg[ae]\S*|plantaardige?|beyond)\s?-?\s?(burger|schijf|schnitzel)/, 11, 15, 10, 12, { stuk: 85, pak: 170 }], [/falafel/, 9, 22, 12, 11, { stuk: 20 }], [/quorn/, 13, 4, 3, 14, { pak: 300 }], [/\bveg[ae]|plantaardig|vleesverv|beyond|vivera/, 17, 6, 5, 13, { pak: 175, stuk: 85 }],
  // brood en deeg
  [/paneermeel|panko|broodkruim/, 11, 72, 2.5, 5, { el: 8 }], [/(rijst|mais)wafel/, 8, 80, 3, 8, { stuk: 8 }], [/crouton/, 11, 62, 14, 12, { zak: 75, el: 5 }], [/loempiavel|wontonvel/, 8, 60, 1, 10, { stuk: 12 }],
  [/knoflookbrood|knoflookbaguette|kruidenbaguette/, 7, 42, 16, 6, { stuk: 175 }], [/turkse? ?(brood|pide)|focaccia|\bpide\b/, 8.5, 48, 3, 5.5, { stuk: 300 }], [/stokbro|baguette/, 8.5, 54, 1.5, 4.5, { stuk: 250, plak: 20 }],
  [/\bpita|shoarmabrood/, 9, 50, 1.5, 5, { stuk: 60 }], [/ciabatta|panini/, 8.5, 50, 3, 6, { stuk: 90 }],
  [/hamburgerb|brioche|burgerbro|\bbuns?\b|\bbao\b|kaiserb|pistolet|bol(len|letjes?)?\b(?! (mozz|knof|gehakt))|broodjes?\b/, 9, 48, 4.5, 6.5, { stuk: 60, zak: 240 }],
  [/wrap|tortilla(?!.*chips)|burrito|fajita/, 8, 50, 7, 6, { stuk: 55, pak: 370 }], [/taco\s?(schelp|shell)|\btaco'?s$/, 7, 62, 20, 14, { stuk: 12, pak: 135 }], [/nacho|dorito|chips/, 6.5, 60, 25, 9, { zak: 185 }],
  [/bladerdeeg/, 5, 36, 23, 7, { plak: 45, stuk: 45, pak: 450, rol: 270 }], [/filodeeg/, 8, 58, 3, 9, { stuk: 25, plak: 25, pak: 270 }], [/pizza\s?(deeg|bodem)|brooddeeg/, 8, 48, 4, 6, { stuk: 250, pak: 400, rol: 400 }], [/deeg\b/, 7, 40, 18, 7, { rol: 270, pak: 270, plak: 45 }], [/\bpizza/, 10, 30, 10, 9, { stuk: 350 }],
  [/\bnaan/, 8.5, 48, 6, 7, { stuk: 110 }], [/croissant/, 8, 44, 22, 9, { stuk: 45 }], [/bagel/, 10, 50, 1.5, 8, { stuk: 85 }], [/\broti/, 8, 48, 8, 8, { stuk: 100 }], [/pannenkoek/, 6, 28, 8, 5, { stuk: 70 }],
  [/cracker|beschuit|knackebrod|toast/, 11, 72, 6, 7, { stuk: 10 }], [/(volkoren|rogge|spelt|meergranen).*brood/, 10.5, 40, 2.5, 3.2, { plak: 35, stuk: 35 }], [/brood|boterham(?!worst)/, 9, 46, 2, 3.2, { plak: 35, stuk: 35 }],
  // peulvruchten en soja
  [/spliterwt/, 22, 45, 1, 3, {}], [/kikkererwt/, 7.5, 16, 2.6, 4, { blik: 240, pot: 230 }], [/(kidney|zwarte|bruine|witte|chili|borlotti|cannellini|lima|reuzen|pinto|mung|adzuki)\s?-?bo(nen|ontjes)|bonenmix|black beans|kapucijner|refried/, 7.5, 14, 0.6, 4.2, { blik: 240, pot: 230 }], [/linzen/, 24, 48, 1.5, 4.5, { blik: 80, pot: 80 }],
  [/edamame|sojabo/, 11, 8, 5, 9, { zak: 400 }], [/erwt/, 5.5, 9.5, 0.5, 4.5, { blik: 280, pot: 230, zak: 450 }], [/tuinbo/, 6, 9, 0.5, 6, { zak: 400, pot: 230 }], [/(sperzie|snij|prinsessen)bo|haricot|boontjes/, 2, 4, 0.2, 6, { zak: 300 }], [/\bpeul|sugar\s?snap/, 3, 6, 0.2, 11, { zak: 150 }], [/bonen\b/, 7, 13, 0.6, 4.2, { blik: 240, pot: 230 }],
  [/tofu|tahoe/, 13, 1.5, 7.5, 8, { pak: 375, stuk: 375 }], [/tempe/, 19, 5, 9, 10, { pak: 200, stuk: 200 }], [/seitan/, 22, 5, 2, 15, { pak: 200 }],
  // vlees
  [/cordon ?bleu/, 16, 12, 12, 12, { stuk: 120 }], [/nugget/, 14, 16, 14, 9, { stuk: 18, zak: 500 }], [/kip.*(burger|schnitzel|krokant|vinger)|(krokante|gepaneerde) kip/, 14, 14, 12, 10, { stuk: 100 }], [/sate(stok\S*|spies\S*)?\b|kip(pen)?\s?spies/, 20, 3, 6, 14, { stuk: 60 }], [/kip(pen)?\s?gehakt/, 19, 0.5, 8, 11, { pak: 300 }],
  [/kip\S*\s?dij|kippendij|dijfilet/, 18, 0, 9, 11.5, { stuk: 90, pak: 400 }], [/drumstick|kippen(po|bo|vl)|kipkluif|kip(vleugel|bout)/, 18, 0, 11, 7, { stuk: 70 }], [/kip\s?(shoarma|gyros|doner)/, 20, 1, 4, 12, { pak: 300 }], [/(hele|soep|braad|gegrilde) ?kip/, 20, 0, 10, 9, { stuk: 700 }], [/kippenlever/, 19, 1, 5, 7, {}], [/gerookte kip|kipplak/, 23, 1, 2, 17, { plak: 12, pak: 150 }],
  [/kip(pen)?\s?(filet|vilet|borst|haas|reep|blok|stuk)/, 23, 0, 1.5, 12, { stuk: 150, pak: 300 }], [/\bkip|kip\b/, 21, 0, 4, 12, { stuk: 150, pak: 300 }], [/kalkoen/, 23, 0, 2, 14, { stuk: 125, plak: 15 }], [/\beend/, 19, 0, 15, 20, { stuk: 200 }],
  [/(gehakt|soep)balletje|meatball/, 17, 4, 17, 11, { stuk: 25 }], [/gehakt(bal|staaf)/, 17, 4, 17, 11, { stuk: 100 }], [/mager.*gehakt/, 21, 0, 7, 13, { pak: 300 }], [/half.*half.*gehakt|gehakt.*half/, 18.5, 0, 18, 9.5, { pak: 300 }], [/lams\s?gehakt/, 17, 0, 18, 16, { pak: 300 }], [/varken.*gehakt/, 17, 0, 22, 8.5, { pak: 300 }], [/rund.*gehakt|gehakt.*rund/, 20, 0, 15, 11.5, { pak: 300 }], [/gehakt/, 18.5, 0.5, 18, 10, { pak: 300 }],
  [/(vis|zalm|fish)\s?burger|lekkerbek|kibbeling|gepaneerde vis/, 14, 13, 11, 13, { stuk: 110 }], [/burger/, 17, 3, 17, 12, { stuk: 100 }], [/entrecote|rib-?eye|cote de boeuf/, 21, 0, 12, 32, { stuk: 200 }], [/biefstuk|steak|bavette|ossenhaas|kogelbief|picanha/, 22.5, 0, 3.5, 25, { stuk: 150 }],
  [/tartaar/, 21, 0, 4, 15, { stuk: 90 }], [/carpaccio/, 20, 0, 5, 30, { plak: 10, pak: 80 }], [/filet americain|ossenworst/, 15, 3, 20, 15, { el: 20, bak: 150 }], [/rosbief|rookvlees/, 22, 0, 3, 27, { plak: 12, pak: 100 }], [/su[ck]ade|(runder|rib|sudder|stoof)lap|stoofvlees|klapstuk|\bpoulet|hachee|goulash|\brund|\bossen|ossobuco/, 21, 0, 8, 17, { stuk: 150 }], [/\bkalf/, 20, 0, 4, 25, { stuk: 125 }],
  [/varkenshaas/, 22, 0, 3, 14, { stuk: 300 }], [/fricandeau/, 22, 0, 3, 14, { plak: 15 }], [/schnitzel/, 17, 13, 9, 11, { stuk: 120 }], [/karbonade|\bkotelet|varkenskotelet/, 21, 0, 10, 9, { stuk: 125 }], [/speklap|buikspek|procureur/, 16, 0, 28, 9, { stuk: 100 }], [/spare\s?rib/, 17, 1, 18, 9, { stuk: 500 }], [/pulled/, 19, 7, 8, 13, { pak: 300 }],
  [/spek|bacon|pancetta|guanciale/, 16, 1, 24, 12, { plak: 10, el: 15, pak: 200 }], [/ham\b|ham(blok|reep|lap)|prosciutto|serrano|coppa/, 20, 1, 5, 16, { plak: 15, pak: 100 }], [/shoarma|gyros|kebab|doner/, 19, 1, 9, 10, { pak: 400 }], [/slavink|blinde vink|cevapcici|berenhap/, 14, 5, 20, 10, { stuk: 90 }], [/bitterbal/, 8, 24, 14, 9, { stuk: 25 }], [/frikandel|\bkroket|(vlees|rund|kalfs|kip|garnalen|groente|sate|kaas|goulash)\s?kroket|kaassouffle/, 10, 15, 15, 7, { stuk: 70 }], [/varken/, 21, 0, 8, 10, { stuk: 125 }],
  [/rookworst/, 13, 3, 27, 8, { stuk: 275 }], [/chorizo|salami|pepperoni|\bfuet|cervelaat|nduja/, 21, 2, 36, 18, { plak: 6, stuk: 200 }], [/\bknak|hot\s?dog|frankfurter/, 12, 2, 22, 7, { stuk: 35, blik: 200, pot: 200 }], [/worst|merguez|chipolata|saucij[sz]/, 14, 2, 23, 9, { stuk: 100, plak: 15 }], [/\blam(s|\b)/, 19, 0, 14, 24, { stuk: 100 }], [/wildzwijn|\bhert|konijn|reebout|\bwild\b/, 21, 0, 3, 25, { stuk: 125 }], [/\bvlees\b/, 20, 0, 10, 13, { stuk: 125 }],
  // vis
  [/vissticks?/, 12, 19, 8, 8, { stuk: 30, pak: 450 }], [/gerookte zalm/, 22, 0, 11, 32, { plak: 20, pak: 100 }], [/zalm/, 20, 0, 14, 25, { stuk: 125, blik: 150, pak: 250 }], [/tonijn.*(steak|moot|moten)|verse tonijn/, 24, 0, 1, 28, { stuk: 125 }], [/tonijn/, 25, 0, 1, 14, { blik: 110, stuk: 110 }],
  [/makreel/, 19, 0, 24, 13, { stuk: 150, blik: 100 }], [/haring|sardi|sprot/, 18, 0, 15, 14, { stuk: 75, blik: 90 }], [/ansjovis/, 25, 0, 10, 35, { stuk: 4, blik: 30 }], [/paling|gerookte forel/, 20, 0, 12, 30, { stuk: 100 }], [/forel/, 20, 0, 5, 17, { stuk: 125 }],
  [/krabs(tick|urimi)|surimi/, 8, 14, 1, 9, { stuk: 15, pak: 250 }], [/garnaa?l|gamba|scampi|\bkrab|kreeft/, 18, 0.5, 1, 22, { stuk: 12, pak: 200, zak: 250 }], [/mosselvlees/, 11, 3, 2, 14, {}], [/mossel|vongole|kokkel/, 3.5, 1, 0.6, 5, { bak: 1000 }], [/inktvis|calamari|octopus/, 16, 2, 1, 14, {}], [/coquille|jakobsschelp/, 17, 3, 1, 40, { stuk: 25 }], [/zeevruchten|fruits de mer|vismix|paellamix/, 14, 1.5, 1.5, 14, { zak: 400 }],
  [/kabeljauw|koolvis|schelvis|tilapia|\bpanga|witvis|\bschol|\bheek|baars|dorade|wijting|heilbot|\btong(filet)?\b|zeeduivel|zeewolf/, 18, 0, 1.5, 17, { stuk: 130, pak: 250 }], [/\bvis(filets?|stuk\S*|jes)?\b/, 18, 0, 4, 15, { stuk: 130, pak: 250 }],
  // tomaat staat voor de aardappelpuree
  [/tomaten\s?pure/, 4.5, 14, 0.3, 7, { blik: 70, stuk: 70, el: 20, tl: 7 }], [/tomatenblok|gepelde toma|passata|gezeefde toma|polpa|pomodor|pelati|tomatenstuk|toma\S* (uit|in) (blik|blok|stuk)/, 1.3, 4, 0.2, 2.3, { blik: 400, pak: 500, pot: 680, fles: 680 }], [/(cherry|snoep|kers|pruim)\s?toma/, 1, 3.5, 0.3, 6.5, { stuk: 12, bak: 250 }], [/toma(at|ten|atje)/, 0.9, 3, 0.2, 3.5, { stuk: 90, blik: 400 }],
  // aardappel, rijst, pasta en granen
  [/zoete (aardappel|patat)(?!.*fri)/, 1.6, 18, 0.1, 2.8, { stuk: 250 }], [/aardappelkroket|duchesse/, 3, 23, 8, 5, { stuk: 30, zak: 450 }], [/rosti/, 2.5, 22, 7, 4.5, { stuk: 60, zak: 600 }], [/friet|frites|patat|aardappelpart|wedges/, 2.5, 23, 5, 3, { zak: 750 }], [/gnoc+h?i/, 4.5, 34, 0.6, 5, { pak: 500, zak: 500 }], [/aardappel\s?salade|huzaren/, 2, 14, 8, 6, { bak: 400 }], [/\bpuree|aardappelpuree/, 2, 14, 3, 4, { pak: 450, zak: 90 }], [/aardappel(schijf|blok|gratin)|gebakken aardappel/, 2, 16, 3, 4, { zak: 450 }], [/kriel/, 2, 16, 0.1, 2.8, { stuk: 30, zak: 700 }], [/aardappel(?!zetmeel)/, 2, 16, 0.1, 1.8, { stuk: 100, zak: 1000 }],
  [/bloemkool/, 2, 3, 0.3, 4, { stuk: 600, zak: 400 }], [/rijst(papier|vel)/, 3, 80, 0.5, 12, { stuk: 10 }], [/mihoen|rijst(noedel|mie)|glasnoedel/, 6, 80, 0.6, 7, { stuk: 60, pak: 250 }], [/(gekookte|kant-en-klare|voorgekookte|magnetron) ?rijst/, 3, 28, 0.5, 5, { bak: 250, zak: 250 }], [/(zilvervlies|volkoren|bruine |wilde )\s?rijst/, 8, 74, 2.7, 3, { zak: 125, el: 13 }], [/rijst|risotto|arborio|basmati|jasmijn|pandan/, 7.5, 78, 0.8, 2.6, { zak: 125, el: 13, pak: 400 }],
  [/(pasta|spaghetti|macaroni|nasi|bami|noedel|roerbak|soep|wok)\S*\s?groente/, 1.8, 4.5, 0.3, 5.5, { zak: 400 }], [/tortel|ravioli|verse pasta|cappelletti|agnolotti/, 11, 42, 7, 9, { zak: 250 }], [/gyoza|dumpling|dim\s?sum/, 7, 27, 6, 12, { stuk: 20 }], [/loempia/, 5, 25, 8, 9, { stuk: 100 }], [/kroepoek/, 3, 62, 28, 12, { zak: 75 }],
  [/volkoren.*(pasta|spaghet|penne|macaroni|fusil)/, 13, 63, 2.5, 2.4, { pak: 500 }], [/lasagn[ae]/, 12.5, 71, 1.5, 4, { stuk: 18, plak: 18, pak: 250 }], [/pasta|spag\S*t+i|penne|linguine|tagl?iatel|rigaton|macaroni|fusil+i|farfalle|orzo|cannelloni|orecchiette|vermicelli|fettuc|papp?ardelle|bucatini|casarecce|conchigl|tortiglioni|paccheri|cavatappi|mezze/, 12.5, 71, 1.5, 2.2, { pak: 500, stuk: 100 }],
  [/(verse|wok|voorgekookte)\s?(noedel|mie)/, 5, 28, 1.5, 6, { pak: 300 }], [/noedel|noodle|mie\b|mienest|\bbami\b|\budon|\bramen\b|\bsoba\b/, 11, 70, 2, 5, { stuk: 60, pak: 250 }], [/cous\s?cous|kouskous|koeskoes/, 12, 70, 1.5, 4, { el: 12, pak: 500 }], [/bul[gk]h?ur/, 12, 66, 1.7, 4, { el: 12, pak: 400 }], [/quinoa/, 14, 60, 6, 9, { el: 12, pak: 300 }], [/\bgerst|parelgort|spelt|\bfarro|freekeh/, 10, 65, 2, 4, { el: 12 }],
  [/havermout|havervlok/, 13, 59, 7, 2, { el: 10 }], [/granola|muesli|cruesli|cornflakes|ontbijtgran/, 10, 65, 10, 6, { el: 10 }], [/polenta/, 8, 74, 1.5, 4, {}], [/maizena|zetmeel|tapioca|allesbinder/, 0.3, 88, 0.1, 6, { el: 10, tl: 3 }], [/amandelmeel/, 21, 9, 50, 16, { el: 8 }], [/bloem\b|meel\b|pannenkoekmix/, 11, 71, 1.2, 1.3, { el: 10, tl: 4 }],
  // noten, pitten en zoet
  [/pijnboom/, 14, 7, 65, 40, { el: 10, zak: 50 }], [/(pompoen|zonnebloem)pit|pittenmix/, 27, 10, 49, 12, { el: 10 }], [/sesam|lijnzaad|\bchia|maanzaad|hennepzaad/, 18, 8, 45, 10, { el: 9, tl: 3 }], [/cashew/, 18, 27, 46, 17, { el: 10, zak: 150 }], [/\bpinda|borrelnoot/, 26, 12, 49, 7, { el: 10, zak: 250 }], [/amandel|walno|hazelno|\bpecan|pistache|macadamia|noten\b|nootjes/, 18, 9, 57, 16, { el: 10, zak: 150 }],
  [/cacao/, 20, 14, 18, 20, { el: 7, tl: 3 }], [/chocola/, 7, 48, 34, 12, { stuk: 5, el: 12 }], [/koek|biscuit|speculaas/, 6, 68, 20, 7, { stuk: 10 }],
  // groente
  [/\bmais/, 3, 15, 1.6, 4, { blik: 285, stuk: 120, el: 15 }], [/koolsalade|coleslaw/, 1, 10, 9, 5, { bak: 200 }], [/olijven|\bolijf\b/, 1, 1, 17, 11, { stuk: 4, pot: 160, blik: 150, el: 15 }], [/kappertjes/, 2, 1, 0.5, 18, { el: 10, tl: 4 }], [/augurk|zilverui|amsterdamse ui|piccalilly|atjar|kimchi/, 0.8, 5, 0.1, 6, { stuk: 30, pot: 300 }],
  [/gebakken ui/, 6, 40, 45, 10, { el: 7 }], [/bosui|lente-?\s?ui/, 1.8, 5, 0.2, 9, { stuk: 15, bos: 100 }], [/sjalot/, 1.5, 8, 0.1, 4, { stuk: 30 }], [/\bui(en|tjes?|en?ring\S*|snippers)?\b/, 1.2, 7, 0.1, 1.6, { stuk: 90 }], [/\b(bol|bollen|bolletje) knoflook/, 6, 28, 0.5, 9, { stuk: 40 }], [/knoflook/, 6, 28, 0.5, 9, { stuk: 4, teen: 4 }], [/\bgember/, 1.8, 13, 0.8, 7, { stuk: 20 }], [/\bprei/, 1.8, 4, 0.3, 3.5, { stuk: 200 }],
  [/(rode|groene|spaanse|chili|verse)\s?-?(peper(tje)?s?|chili)\b|jalape|\bpepers\b|pepertje|rawit|lombok/, 1.5, 5, 0.3, 14, { stuk: 15 }], [/punt\s?paprika/, 1, 5, 0.2, 8, { stuk: 100 }], [/paprika/, 1, 5, 0.2, 5.5, { stuk: 160 }], [/bro[ck]+ol+i|bimi/, 3, 3, 0.4, 4.2, { stuk: 350, zak: 400 }], [/courg/, 1.5, 2, 0.3, 3.6, { stuk: 275 }], [/aub[eu]rgine/, 1, 3, 0.2, 4, { stuk: 275 }], [/spinazie/, 2.6, 1, 0.5, 6, { zak: 300, pak: 450 }],
  [/little gem/, 1.2, 1.7, 0.2, 9, { stuk: 120 }], [/sla\b|rucola|slamix|salade|babyleaf|rauwkost|romaine|romana|postelein|waterkers|tuinkers/, 1.2, 1.7, 0.2, 7, { stuk: 200, zak: 100, bak: 100 }], [/komkom/, 0.7, 2, 0.1, 3, { stuk: 350 }], [/av[ao]c?[ao]do/, 2, 2, 17, 8.5, { stuk: 140 }], [/portobello/, 2.5, 1, 0.3, 11, { stuk: 80 }], [/cham?p|paddenst|\bzwam|oesterzwam|shii?take|cantharel|eekhoorntjes/, 2.5, 1, 0.3, 7, { stuk: 15, bak: 250 }],
  [/boerenkool/, 3.5, 4, 0.8, 5, { zak: 400 }], [/andijvie/, 1.2, 1.5, 0.2, 5, { stuk: 400, zak: 400 }], [/witlo/, 1, 2.5, 0.1, 5, { stuk: 120 }], [/zuurkool/, 1, 1.5, 0.2, 3, { zak: 500 }], [/spruit(?!groente)/, 3.5, 5, 0.5, 4, { zak: 500 }], [/koolra|\braap|rettich|daikon/, 1, 4, 0.1, 3, { stuk: 250 }], [/kool\b/, 1.4, 4, 0.2, 2.5, { stuk: 800, zak: 300 }], [/pompoen/, 1, 6, 0.1, 2.6, { stuk: 800, zak: 400 }], [/asperge/, 2, 2, 0.1, 12, { stuk: 25, bos: 400 }], [/venkel(?!zaad)/, 1.2, 3, 0.2, 5, { stuk: 250 }], [/knolselderij|pastinaak|schorsen|aardpeer/, 1.5, 7, 0.3, 3.5, { stuk: 400 }], [/selderij/, 0.7, 1.5, 0.2, 4, { stuk: 40 }],
  [/biet/, 1.6, 8, 0.1, 3.5, { stuk: 100, pak: 500 }], [/radijs/, 0.7, 2, 0.1, 7, { stuk: 10, bos: 150 }], [/taug|kiemgroente|spruitgroente|alfalfa/, 3, 3, 0.2, 4, { zak: 250 }], [/pak\s?soi/, 1.2, 1.5, 0.2, 5, { stuk: 200 }], [/artisjok/, 2.5, 4, 0.5, 10, { stuk: 60, blik: 240 }], [/\bokra|bamboe|waterkastanje|palmhart/, 2, 4, 0.2, 9, { blik: 140, stuk: 30 }], [/zeekraal/, 1, 3, 0.3, 25, { bak: 100 }], [/kastanje/, 3, 40, 2, 14, { stuk: 10, zak: 200 }], [/wortel|peen(tjes)?\b/, 0.8, 7, 0.2, 1.8, { stuk: 90, zak: 400 }], [/groente|roerbak|wokmix|ratatouille/, 1.8, 4.5, 0.3, 5.5, { zak: 400, pak: 400 }],
  // fruit
  [/granaatappel/, 1, 14, 1, 12, { stuk: 120, el: 12, bak: 100 }], [/mandarijn|clementine/, 0.7, 10, 0.1, 3, { stuk: 70 }], [/sinaas/, 0.9, 9, 0.1, 3, { stuk: 140 }], [/appelmoes/, 0.3, 17, 0.1, 2.5, { el: 25, pot: 350 }], [/appel|\bpeer\b|\w*peren\b/, 0.3, 12, 0.1, 3, { stuk: 130 }], [/bana(an|nen)/, 1.2, 20, 0.3, 2.2, { stuk: 120 }], [/mango/, 0.7, 14, 0.4, 6, { stuk: 200 }], [/ananas/, 0.5, 12, 0.1, 4, { blik: 340, plak: 40, stuk: 800 }],
  [/rozijn|cranberr|krenten/, 2, 70, 0.6, 8, { el: 10 }], [/dadel|vijg/, 2, 65, 0.4, 10, { stuk: 15 }], [/druiven/, 0.6, 16, 0.2, 5, { bak: 500 }], [/aardbei|frambo[oz]|be(s|ssen)\b|bramen|bosvrucht/, 0.9, 6, 0.3, 12, { bak: 250, zak: 500 }], [/kiwi|perzik|nectarine|pruim|abriko|meloen|\bkers(en)?\b|passievrucht|lychee|\bfruit/, 0.8, 10, 0.2, 5, { stuk: 80, blik: 240 }],
  [/saus\b|\bdips?\b/, 1.5, 8, 10, 7, { pot: 400, zak: 200, pak: 200 }],
];

const Voeding = (() => {
  const VELDEN = ['eiwit', 'kh', 'vet', 'kosten'];
  /* Gewicht per maat als de regel hierboven er geen heeft */
  const MATEN = { el: 15, tl: 5, snuf: 0.5, teen: 4, plak: 20, bos: 100, pak: 300, bak: 250, zak: 300, pot: 300, blik: 400, fles: 500, rol: 250 };
  /* Woorden vooraan die geen echte maat zijn: een gewicht, de naam van een verpakking, of alleen weg te laten */
  const VOOR = [[/^(flinke )?scheut(je)?s? /, 10], [/^klont(je)?s? /, 10], [/^hand(je|vol|jes)? /, 25], [/^(kop|mok)(je|jes|pen)? /, 150], [/^(schep(je|pen)?|lepel(s)?) /, 20],
    [/^(beker|kuip|doos|tray|schaal|cup)(tje|je)?s? /, 'bak'], [/^(krop|stronk|struik|stengel|tak|blok|stuk|nest|filet|moot|knol)(je)?s? /, null]];
  const kaal = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/\(.*?\)/g, ' ').replace(/,.*$/, '').replace(/\s+/g, ' ').trim();
  /* "tonijn in water", "yoghurt met honing", "olie om in te bakken": alleen het eerste deel telt */
  const kern = s => { const k = s.replace(/ (zonder|met|voor|of|om (in|te|mee|op)|naar|a) .*$/, m => /^ a la creme/.test(m) ? m : ''); return /tonijn|sardi|makreel|ansjovis/.test(k) && /olie/.test(k) ? k : k.replace(/ (in|op) ([a-z]*olie|water|eigen nat|sap|siroop|zuur|azijn|pekel)$/, ''); };
  const inhoud = (m, u) => m[u] ?? (['pak', 'bak', 'zak'].includes(u) ? m.pak ?? m.bak ?? m.zak : undefined) ?? MATEN[u];

  /* Zelf toegevoegde ingrediënten: {naam, eiwit, kh, vet per 100 g, prijs en inhoud van een verpakking, gewicht per stuk}.
     Ze staan bij de gedeelde instellingen, zodat iedereen in huis ze heeft. */
  const eigen = () => Store.lijst('inst').filter(x => x.id.startsWith('ing.') && x.naam);
  const woord = naam => { const k = kaal(naam); return ENKEL[k] || k; };
  const alsRij = x => { const doos = x.inhoud || x.stuk, m = x.stuk ? { stuk: x.stuk } : {}; if (x.inhoud) for (const u of ['pak', 'bak', 'zak', 'pot', 'blik', 'fles']) m[u] = x.inhoud; return [null, x.eiwit || 0, x.kh || 0, x.vet || 0, x.prijs && doos ? x.prijs / doos * 1000 : 0, m, x]; };
  /* Enkelvoud en meervoud zijn hetzelfde: zwuppel en zwuppels, bosbes en bosbessen */
  const meer = (a, b) => a.length > 2 && b.startsWith(a) && /^('?s|e?n|[a-z]en)$/.test(b.slice(a.length));
  const gelijk = s => { if (!s) return; const k = ENKEL[s] || s, l = eigen(), x = l.find(x => woord(x.naam) === k) || l.find(x => { const n = woord(x.naam); return meer(n, k) || meer(k, n); }); return x && alsRij(x); };
  /* "verse zeekraal" hoort bij het eigen ingrediënt "zeekraal"; het langste past het best */
  const bevat = s => { const x = eigen().filter(x => { const k = woord(x.naam); return k && [k, k.replace(/('?s|en)$/, '')].some(d => d.length > 2 && new RegExp(`(^| )${d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(e?n|'?s)?( |$)`).test(s)); }).sort((a, b) => b.naam.length - a.naam.length)[0]; return x && alsRij(x); };

  /* Eén ingrediënt: {g, waarde per 100 g, prijs in euro} of {mist: 'onbekend' | 'hoeveelheid'}; null als het niet meetelt */
  function lees(regel) {
    let { n, u, naam } = leesIng(regel), s = kaal(naam), maal = 1, vast = null;
    if (!s || /^(sap|rasp) van /.test(s)) return null;
    let rij = gelijk(s);
    if (!rij && isKruid(s)) return { g: 0, waarde: [0, 0, 0], prijs: { zak: 1, pak: 1, pot: 1.5, bos: 1.5, bak: 1.5 }[u] ? (n || 1) * (u === 'zak' || u === 'pak' ? 1 : 1.5) : 0.1 };
    if (/^halve? /.test(s)) { n = (n || 1) * 0.5; s = s.replace(/^halve? /, ''); }
    for (const [re, g] of VOOR) if (!u && re.test(s)) { if (typeof g === 'string') u = g; else vast = g; if (n === null) n = 1; s = s.replace(re, ''); break; }
    if (/^(grote|flinke) /.test(s)) maal = 1.25; else if (/^(kleine?|mini) /.test(s)) maal = 0.75;
    const zoek = t => t && VOEDING.find(([re]) => re.test(t)), gewoon = zoek(kern(s)) || zoek(s);
    rij = rij || gelijk(s) || gelijk(kern(s));
    if (!rij) { const b = bevat(s); rij = b && (!gewoon || woord(b[6].naam).includes(' ')) ? b : gewoon; }
    if (!rij) return { mist: 'onbekend', naam };
    const [, e, k, v, kilo, m] = rij;
    if (n === null) return e || k || v ? { mist: 'hoeveelheid', naam } : null;
    const stuk = m.stuk ?? m.bak ?? m.pak ?? m.zak ?? m.pot ?? m.blik ?? m.fles;
    const per = u === 'g' ? 1 : u === 'ml' ? m.ml || 1 : vast ?? (u ? inhoud(m, u) : stuk && stuk * maal);
    return per ? { g: n * per, waarde: [e, k, v], prijs: n * per * kilo / 1000, zonderPrijs: !!rij[6] && !kilo, naam } : { mist: 'hoeveelheid', naam };
  }

  /* Hoeveel van maat b gaat er in één maat a? Eén blik is bijvoorbeeld 400 g. null als dat voor dit product niet te zeggen is. */
  function omreken(naam, a, b) {
    if (a === b) return 1; const g = u => { if (u === 'g' || u === 'ml') return 1; const x = lees(`1 ${u} ${naam}`); return x && x.g > 0 ? x.g : null; };
    const ga = g(a), gb = ga && g(b); return gb ? ga / gb : null;
  }

  /* Voedingswaarde per persoon en kosten voor het hele recept, plus wat niet meegeteld kon worden */
  function reken(ing, personen) {
    const som = [0, 0, 0], onbekend = [], hoeveelheid = [], zonderPrijs = []; let mee = 0, geld = 0;
    for (const regel of ing || []) {
      const x = lees(regel); if (!x) continue;
      if (x.mist) { const l = x.mist === 'onbekend' ? onbekend : hoeveelheid; if (!l.includes(x.naam)) l.push(x.naam); continue; }
      if (x.zonderPrijs) zonderPrijs.push(x.naam);
      geld += x.prijs; if (x.g) mee++; x.waarde.forEach((w, i) => som[i] += w * x.g / 100);
    }
    const [eiwit, kh, vet] = som.map(x => mee ? Math.round(x / (personen > 0 ? personen : 2)) : null);
    return { eiwit, kh, vet, kosten: mee ? Math.max(0.05, Math.round(geld * 20) / 20) : null, onbekend, hoeveelheid, zonderPrijs };
  }

  /* Lege en eerder vanzelf ingevulde waarden van een recept bijwerken; wat iemand zelf invulde blijft staan */
  function vul(r) {
    const open = VELDEN.filter(k => r[k] == null || r.vanzelf?.includes(k)); if (!open.length) return r;
    const b = reken(r.ing, r.personen), kan = open.filter(k => b[k] != null); if (!kan.length) return r;
    return { ...r, ...Object.fromEntries(kan.map(k => [k, b[k]])), vanzelf: VELDEN.filter(k => kan.includes(k)) };
  }
  return { VELDEN, lees, omreken, reken, vul, eigen, woord };
})();
