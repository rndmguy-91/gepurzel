import { block } from './block';

/** Obst, Gemüse, Kräuter, Milchprodukte, Fleisch, Fisch. Format der Zeilen: siehe `block.ts`. */
export const fresh = [
  ...block(
    'produce',
    'piece',
    'ingredients',
    `
    apple | *Äpfel | Apfel, Tafelapfel, Tafeläpfel
    apricot | Aprikosen | Aprikose, Marille, Marillen
    artichoke | Artischocken | Artischocke
    avocado | *Avocado | Avocados
    banana | *Bananen | Banane
    beet | Rote Bete | Rote Beete, Rote Rübe, Rote Rüben, Randen
    bell_pepper | *Paprika | Paprikaschote, Paprikaschoten, Rote Paprika, Gelbe Paprika, Grüne Paprika, Spitzpaprika
    cantaloupe | Cantaloupe-Melone | Cantaloupemelone, Zuckermelone, Melone, Melonen
    chili_pepper | Chilischoten | Chilischote, Chili, Chilis, Peperoni
    corn | Maiskolben | Zuckermais
    daikon | Rettich | Daikon, Daikon-Rettich, Weißer Rettich
    dragon_fruit | Drachenfrucht | Drachenfrüchte, Pitahaya, Pitaya
    eggplant | *Aubergine | Auberginen, Melanzani
    endive | Chicorée | Chicoree
    fennel | Fenchel | Fenchelknolle, Fenchelknollen
    fig | Feigen | Feige
    garlic | *Knoblauch | Knoblauchknolle, Knoblauchknollen, Knoblauchzehe, Knoblauchzehen
    grapefruit | Grapefruit | Grapefruits, Pampelmuse, Pampelmusen
    guava | Guaven | Guave
    habanero | Habaneros | Habanero, Habanero-Chili
    jalapeno | Jalapeños | Jalapeño, Jalapenos, Jalapeno
    kiwi | *Kiwi | Kiwis
    kohlrabi | *Kohlrabi | Kohlrabis
    leek | *Lauch | Porree, Lauchstange, Lauchstangen
    lemon | *Zitronen | Zitrone, Biozitrone, Biozitronen
    lemongrass | Zitronengras | Zitronengrasstängel
    lime | *Limetten | Limette, Limone, Limonen
    mango | *Mango | Mangos
    mangosteen | Mangostane | Mangostanen
    onion | *Zwiebeln | Zwiebel, Gemüsezwiebel, Gemüsezwiebeln, Speisezwiebeln | kilo
    shallot~onion | Schalotten | Schalotte | fresh
    orange | *Orangen | Orange, Apfelsine, Apfelsinen
    papaya | Papaya | Papayas
    passion_fruit | Maracuja | Maracujas, Passionsfrucht, Passionsfrüchte
    peach | Pfirsiche | Pfirsich
    nectarine~peach | Nektarinen | Nektarine
    pear | *Birnen | Birne
    persimmon | Kaki | Kakis, Sharon, Sharonfrucht, Persimone
    plantain | Kochbananen | Kochbanane
    plum | Pflaumen | Pflaume, Zwetschge, Zwetschgen
    poblano | Poblano-Chili | Poblano, Poblanos
    pomegranate | Granatapfel | Granatäpfel, Granatapfelkerne
    red_onion | *Rote Zwiebeln | Rote Zwiebel | kilo
    star_fruit | Sternfrucht | Sternfrüchte, Karambole
    tomatillo | Tomatillos | Tomatillo
    yuzu | Yuzu | Yuzus
    calamansi | Calamansi | Kalamansi
    zucchini | *Zucchini | Zucchinis, Zucchetti
    yellow_squash | Gelbe Zucchini | Gelber Zucchino
    -mandarin | Mandarinen | Mandarine, Clementine, Clementinen, Satsuma | kilo
  `,
  ),
  ...block(
    'produce',
    'single',
    'ingredients',
    `
    acorn_squash | Eichelkürbis | Acorn-Kürbis
    bamboo_shoots | Bambussprossen | Bambussprosse, Bambus | can
    banana_blossom | Bananenblüte | Bananenblüten
    bok_choy | Pak Choi | Pakchoi, Pak Choy, Bok Choy
    broccoli | *Brokkoli | Broccoli
    butternut_squash | Butternut-Kürbis | Butternusskürbis, Butternut
    cabbage | Weißkohl | Weißkraut, Kohl, Kohlkopf
    savoy_cabbage~cabbage | Wirsing | Wirsingkohl, Spitzkohl
    cauliflower | *Blumenkohl | Karfiol
    celeriac | Knollensellerie | Sellerieknolle, Sellerie
    celery | Staudensellerie | Stangensellerie, Selleriestangen, Bleichsellerie
    coconut | Kokosnuss | Kokosnüsse
    cucumber | *Gurke | Gurken, Salatgurke, Salatgurken, Schlangengurke, Minigurken
    durian | Durian | Durianfrucht, Stinkfrucht
    frisee | Friséesalat | Frisée, Frisee, Friseesalat
    honeydew | Honigmelone | Honigmelonen
    jackfruit | Jackfrucht | Jackfruit
    lettuce | *Salat | Kopfsalat, Blattsalat, Romanasalat, Römersalat, Salatkopf, Lollo Rosso, Salatherzen
    iceberg_lettuce~lettuce | *Eisbergsalat | Eissalat
    napa_cabbage | Chinakohl | Japankohl
    pineapple | *Ananas | Ananasse
    pumpkin | Kürbis | Kürbisse, Hokkaido, Hokkaidokürbis
    radicchio | Radicchio | Radicchiosalat
    red_cabbage | Rotkohl | Rotkraut, Blaukraut
    watermelon | Wassermelone | Wassermelonen
  `,
  ),
  ...block(
    'produce',
    'kilo',
    'ingredients',
    `
    asparagus | Spargel | Grüner Spargel, Weißer Spargel, Spargelstangen
    brussels_sprouts | Rosenkohl | Kohlsprossen
    carrot | *Möhren | Möhre, Karotten, Karotte, Mohrrüben, Mohrrübe, Gelbe Rüben
    cassava,yuca | Maniok | Cassava, Yuca, Maniokwurzel
    collard_greens | Blattkohl | Collard Greens
    jicama | Yambohne | Jicama
    kale | Grünkohl | Braunkohl, Federkohl
    malanga | Malanga | Tannia, Taro
    parsnip | Pastinaken | Pastinake
    potato | *Kartoffeln | Kartoffel, Speisekartoffeln, Drillinge, Erdäpfel
    sweet_potato | *Süßkartoffeln | Süßkartoffel, Batate, Bataten
    turnip | Weiße Rüben | Weiße Rübe, Speiserübe, Speiserüben, Mairüben, Steckrübe, Steckrüben
    tomato | *Tomaten | Tomate, Strauchtomaten, Rispentomaten, Fleischtomaten, Paradeiser
    grape | *Weintrauben | Weintraube, Trauben, Traube, Tafeltrauben
    cherry | Kirschen | Kirsche, Süßkirschen, Sauerkirschen
    lychee | Litschis | Litschi, Lychee, Lychees
    rambutan | Rambutan | Rambutans
  `,
  ),
  ...block(
    'produce',
    'fresh',
    'ingredients',
    `
    arugula | *Rucola | Rauke, Rukola
    lambs_lettuce~arugula | *Feldsalat | Ackersalat, Nüsslisalat, Vogerlsalat
    baby_corn | Babymais | Mini-Mais, Minimais
    berries | Beeren | Beerenmischung, Beerenmix, Gemischte Beeren
    blackberry | Brombeeren | Brombeere
    blueberry | *Heidelbeeren | Heidelbeere, Blaubeeren, Blaubeere
    cherry_tomato | *Cherrytomaten | Cherrytomate, Kirschtomaten, Cocktailtomaten, Datteltomaten, Snacktomaten
    cranberry | Cranberrys | Cranberry, Cranberries, Moosbeeren
    lingonberry~cranberry | Preiselbeeren | Preiselbeere
    currant | Johannisbeeren | Johannisbeere, Ribisel
    edamame | Edamame | Sojabohnen, Sojabohne
    elderberry | Holunderbeeren | Holunderbeere, Holunder
    enoki | Enoki-Pilze | Enoki, Enokipilze
    fava_beans | Dicke Bohnen | Ackerbohnen, Saubohnen, Favabohnen
    galangal | Galgant | Galgantwurzel
    ginger | *Ingwer | Ingwerwurzel, Ingwerknolle
    gooseberry | Stachelbeeren | Stachelbeere
    green_beans | *Bohnen | Grüne Bohnen, Grüne Bohne, Buschbohnen, Brechbohnen, Prinzessbohnen, Fisolen
    morel | Morcheln | Morchel, Spitzmorcheln
    mushroom | *Champignons | Champignon, Pilze, Pilz
    nopales | Kaktusblätter | Nopales, Nopal
    okra | Okraschoten | Okra, Okraschote
    oyster_mushroom | Austernpilze | Austernpilz, Austernseitlinge, Kräuterseitlinge
    radish | *Radieschen | Radies | herb
    raspberry | *Himbeeren | Himbeere
    shiitake | Shiitake-Pilze | Shiitake, Shiitakepilze
    snap_peas | Zuckererbsen | Zuckererbse, Knackerbsen
    snow_peas | Zuckerschoten | Zuckerschote, Kaiserschoten, Kefen
    spinach | *Spinat | Blattspinat, Babyspinat
    strawberry | *Erdbeeren | Erdbeere
    truffle | Trüffel | Trüffeln, Trüffelpilz
    turmeric_root | Kurkumawurzel | Frische Kurkuma, Kurkumaknolle
  `,
  ),
  ...block(
    'produce',
    'herb',
    'ingredients',
    `
    basil | *Basilikum | Basilikumtopf
    chives | *Schnittlauch |
    cilantro | *Koriander | Koriandergrün, Frischer Koriander
    curry_leaf | Curryblätter | Curryblatt
    dill | *Dill | Dillspitzen
    kaffir_lime_leaf | Kaffirlimettenblätter | Limettenblätter, Kaffirlimettenblatt
    mint | Minze | Pfefferminze, Minzblätter
    parsley | *Petersilie | Blattpetersilie, Glatte Petersilie, Krause Petersilie
    rosemary | Rosmarin | Rosmarinzweige, Rosmarinzweig
    sage | Salbei | Salbeiblätter
    scallion | *Frühlingszwiebeln | Frühlingszwiebel, Lauchzwiebel, Lauchzwiebeln
    shiso | Shiso | Shisoblätter, Perilla
    tarragon | Estragon |
    thyme | Thymian | Thymianzweige
    -mixed_herbs | Kräuter | Frische Kräuter, Gemischte Kräuter
  `,
  ),

  ...block(
    'dairy',
    'milk',
    'ingredients',
    `
    milk,beverages/milk | *Milch | Vollmilch, Frischmilch, H-Milch, Fettarme Milch
    buttermilk | *Buttermilch |
    soy_milk | Sojamilch | Sojadrink, Soja-Drink
    kefir,beverages/kefir | Kefir | Milchkefir
    beverages/almond_milk | Mandelmilch | Mandeldrink, Mandel-Drink
    beverages/oat_milk | *Hafermilch | Haferdrink, Hafer-Drink
    beverages/chocolate_milk | Schokomilch | Kakaodrink, Schokodrink, Kakaomilch
  `,
  ),
  ...block(
    'dairy',
    'cream',
    'ingredients',
    `
    cream | *Sahne | Schlagsahne, Süße Sahne, Schlagobers, Obers, Rahm
    heavy_cream | *Kochsahne | Kochcreme, Crème double, Creme double, Doppelrahm
  `,
  ),
  ...block(
    'dairy',
    'cup',
    'ingredients',
    `
    cottage_cheese | *Hüttenkäse | Körniger Frischkäse, Cottage Cheese
    cream_cheese | *Frischkäse | Philadelphia, Doppelrahmfrischkäse
    creme_fraiche | Crème fraîche | Creme fraiche
    schmand~creme_fraiche | *Schmand |
    greek_yogurt | Griechischer Joghurt | Joghurt griechischer Art
    skyr~greek_yogurt | *Skyr | Isländischer Skyr
    labneh | Labneh | Labné, Labneh-Frischkäse
    mascarpone | Mascarpone |
    ricotta | Ricotta |
    sour_cream | *Saure Sahne | Sauerrahm, Sour Cream
    yogurt | *Joghurt | Jogurt, Naturjoghurt, Fruchtjoghurt, Joghurts
    quark~ricotta | *Quark | Magerquark, Speisequark, Topfen, Kräuterquark
  `,
  ),
  ...block(
    'dairy',
    'butter',
    'ingredients',
    `
    butter | *Butter | Süßrahmbutter, Kräuterbutter
    margarine | *Margarine | Pflanzenmargarine
    ghee | Ghee | Butterschmalz, Geklärte Butter
  `,
  ),
  ...block(
    'dairy',
    'cheese',
    'ingredients',
    `
    asiago | Asiago |
    blue_cheese | Blauschimmelkäse | Edelpilzkäse, Blauschimmel
    brie | Brie |
    burrata | Burrata | | piece
    camembert | Camembert | Weichkäse
    cheddar | Cheddar | Cheddarkäse
    comte | Comté | Comte
    cotija | Cotija | Cotija-Käse
    edam | Edamer | Edamer Käse
    emmental | *Emmentaler | Emmental
    feta | *Feta | Schafskäse, Hirtenkäse, Fetakäse
    fontina | Fontina |
    goat_cheese | Ziegenkäse | Ziegenfrischkäse
    gorgonzola | Gorgonzola |
    gouda | *Gouda |
    gruyere | Gruyère | Gruyere, Greyerzer
    halloumi | *Halloumi | Grillkäse
    havarti | Havarti | Butterkäse
    manchego | Manchego |
    monterey_jack | Monterey Jack |
    mozzarella | *Mozzarella | Büffelmozzarella, Mini-Mozzarella
    muenster | Munster | Münsterkäse, Munsterkäse
    oaxaca_cheese | Oaxaca-Käse | Queso Oaxaca
    paneer_indian | Paneer | Panir
    parmesan | *Parmesan | Parmigiano Reggiano, Grana Padano, Hartkäse
    pecorino | Pecorino |
    provolone | Provolone |
    raclette | Raclettekäse | Raclette
    roquefort | Roquefort |
    stilton | Stilton |
    swiss_cheese | Schweizer Käse | Bergkäse, Appenzeller, Tilsiter
    cheese~swiss_cheese | *Käse | Schnittkäse, Käsestück
    sliced_cheese~swiss_cheese | *Käseaufschnitt | Käsescheiben, Scheibenkäse, Schmelzkäse, Toastkäse
    grated_cheese~cheddar | *Reibekäse | Geriebener Käse, Streukäse, Pizzakäse
    taleggio | Taleggio |
  `,
  ),
  ...block(
    'dairy',
    'eggs',
    'ingredients',
    `
    eggs | *Eier | Ei, Bio-Eier, Hühnereier, Freilandeier
    egg_white | Eiweiß | Eiklar | piece
    egg_yolk | Eigelb | Eidotter | piece
  `,
  ),

  ...block(
    'meat',
    'meat',
    'ingredients',
    `
    beef | Rindfleisch | Rind, Rinderbraten, Roastbeef, Suppenfleisch, Rinderfilet
    goulash~beef | *Gulasch | Rindergulasch, Gulaschfleisch
    beef_ribs | Rinderrippen | Beef Ribs, Rinderrippe
    chicken | Hähnchen | Hühnchen, Huhn, Hähnchenfleisch, Hühnerfleisch, Geflügel, Geflügelfleisch
    chicken_breast~chicken | *Hähnchenbrust | Hähnchenbrustfilet, Hühnerbrust, Hähnchenfilet
    chicken_thigh~chicken | *Hähnchenschenkel | Hähnchenkeule, Hähnchenkeulen, Hähnchenflügel
    duck | Ente | Entenbrust, Entenkeule, Entenfleisch
    goat_meat | Ziegenfleisch | Ziege, Zicklein
    goose | Gans | Gänsebraten, Gänsekeule, Gänsebrust, Gänsefleisch
    ground_beef | *Hackfleisch | Hack, Gehacktes, Rinderhack, Rinderhackfleisch, Faschiertes, Gemischtes Hackfleisch
    ground_lamb | Lammhackfleisch | Lammhack
    ground_pork | Schweinehackfleisch | Schweinehack, Mett, Schweinemett, Thüringer Mett
    lamb | Lammfleisch | Lamm, Lammkeule, Lammkotelett, Lammkoteletts
    pork | Schweinefleisch | Schwein, Schweinefilet, Schweinebraten, Schweinenacken, Kotelett, Koteletts, Nackensteak
    pork_ribs | Spareribs | Schweinerippchen, Rippchen, Ribs
    rabbit | Kaninchen | Kaninchenfleisch, Hase, Hasenfleisch
    steak_beef | *Rindersteak | Steak, Steaks, Rindersteaks, Rumpsteak, Entrecôte, Hüftsteak
    turkey | Putenfleisch | Pute, Truthahn
    turkey_breast~turkey | *Putenbrust | Putenschnitzel, Putenbrustfilet
    veal | Kalbfleisch | Kalb, Kalbsschnitzel
    venison | Wildfleisch | Wild, Hirsch, Hirschfleisch, Reh, Rehfleisch, Wildschwein, Hirschgulasch
    dishes/wiener_schnitzel | *Schnitzel | Wiener Schnitzel, Schweineschnitzel, Paniertes Schnitzel
    dishes/roast_chicken | Brathähnchen | Grillhähnchen, Backhähnchen, Brathuhn | piece
    dishes/fried_chicken | Paniertes Hähnchen | Frittiertes Hähnchen, Backhendl | pack
    chicken_nuggets~dishes/fried_chicken | Chicken Nuggets | Hähnchen-Nuggets, Nuggets | pack
    dishes/buffalo_wings | Chicken Wings | Hähnchenflügel mariniert, Buffalo Wings
    dishes/bbq | Grillfleisch | BBQ, Grillgut, Grillplatte
    dishes/osso_buco | Beinscheiben | Beinscheibe, Ossobuco, Osso Buco
    dishes/satay | Fleischspieße | Saté-Spieße, Satéspieße, Satay, Hähnchenspieße, Grillspieße | piece
    dishes/kebab | Dönerfleisch | Kebab, Döner, Kebap
    dishes/shawarma | Schawarma | Shawarma
    gyros~dishes/shawarma | Gyros | Gyrosfleisch
  `,
  ),
  ...block(
    'meat',
    'sausage',
    'ingredients',
    `
    bacon | *Speck | Bacon, Frühstücksspeck, Speckwürfel, Schinkenwürfel
    chorizo | Chorizo |
    ham | *Schinken | Kochschinken, Gekochter Schinken
    pancetta | Pancetta |
    prosciutto | Rohschinken | Prosciutto, Parmaschinken, Serranoschinken, Räucherschinken
    salami | *Salami | Salamischeiben, Minisalami
    sausage | *Bratwurst | Bratwürste, Bratwürstchen, Rostbratwurst, Grillwurst, Grillwürstchen, Wurst, Würste, Krakauer
    wieners~dishes/hot_dog | *Wiener Würstchen | Wiener, Würstchen, Frankfurter Würstchen, Frankfurter, Bockwurst
    cold_cuts~salami | *Aufschnitt | Wurstaufschnitt, Fleischwurst, Lyoner, Mortadella, Leberwurst
  `,
  ),
  ...block(
    'meat',
    'fish',
    'ingredients',
    `
    anchovy | Sardellen | Sardelle, Anchovis, Sardellenfilets | jar
    bluefish | Blaufisch | Bluefish
    bonito | Bonito | Bonitoflocken, Katsuobushi
    carp | Karpfen |
    catfish | Wels | Catfish, Waller
    clams | Venusmuscheln | Venusmuschel, Vongole
    cod | Kabeljau | Dorsch, Kabeljaufilet, Skrei
    crab | Krabben | Krabbe, Krebs, Krebsfleisch, Taschenkrebs, Nordseekrabben
    crawfish | Flusskrebse | Flusskrebs, Flusskrebsfleisch
    eel | Aal | Räucheraal
    flounder | Flunder | Scholle, Schollenfilet, Seezunge
    haddock | Schellfisch | Schellfischfilet
    halibut | Heilbutt | Heilbuttfilet
    herring | Hering | Heringe, Matjes, Heringsfilet, Rollmops
    lobster | Hummer |
    mackerel | Makrele | Makrelen, Räuchermakrele, Makrelenfilet
    monkfish | Seeteufel |
    mussels | Miesmuscheln | Miesmuschel, Muscheln
    octopus | Oktopus | Octopus, Krake, Pulpo
    oysters | Austern | Auster | piece
    pike | Hecht | Hechtfilet
    zander~pike | Zander | Zanderfilet
    pollock | Seelachs | Seelachsfilet, Alaska-Seelachs, Pollack
    prawns | Riesengarnelen | Riesengarnele, Gambas, Scampi
    rockfish | Rotbarsch | Rotbarschfilet, Felsenfisch
    salmon | *Lachs | Lachsfilet, Räucherlachs, Lachsfilets
    sardine | Sardinen | Sardine, Ölsardinen | can
    scallops | Jakobsmuscheln | Jakobsmuschel
    sea_bass | Wolfsbarsch | Seebarsch, Loup de Mer
    shrimp | *Garnelen | Garnele, Shrimps, Shrimp
    smelt | Stint | Stinte
    squid | Tintenfisch | Tintenfischringe, Calamari, Kalmar
    swordfish | Schwertfisch |
    tilapia | Tilapia | Tilapiafilet, Viktoriabarsch
    trout | Forelle | Forellen, Forellenfilet, Räucherforelle
    tuna | *Thunfisch | Thunfischsteak, Thunfisch in der Dose
    whitefish | Weißfisch | Fischfilet, Fisch, Felchen, Renke
    yellowtail | Gelbschwanzmakrele | Hamachi
    dishes/sashimi | Sashimi | Sushi-Fisch
    dishes/ceviche | Ceviche |
    dishes/fish_and_chips | Backfisch | Fish and Chips, Panierter Fisch
    fish_fingers~dishes/fish_and_chips | *Fischstäbchen | | pack
  `,
  ),
];
