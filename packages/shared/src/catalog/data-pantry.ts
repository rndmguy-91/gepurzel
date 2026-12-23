import { block } from './block';

/** Vorrat, Gewürze, Backwaren, Süßes. Format der Zeilen: siehe `block.ts`. */
export const pantry = [
  ...block(
    'pantry',
    'flour',
    'ingredients',
    `
    almond_flour | Mandelmehl | Gemahlene Mandeln
    bread_flour | Brotmehl | Weizenmehl Type 1050, Mehl Type 1050
    cake_flour | Weizenmehl | Kuchenmehl, Mehl Type 405, Weizenmehl Type 405
    coconut_flour | Kokosmehl |
    cornmeal | Maismehl | Maisgrieß
    cornstarch | Speisestärke | Maisstärke, Stärke, Mondamin, Kartoffelstärke
    flour | *Mehl |
    pastry_flour | Dinkelmehl | Feines Mehl, Mehl Type 630
    plantain_flour | Kochbananenmehl | Bananenmehl
    whole_wheat_flour | Vollkornmehl | Weizenvollkornmehl, Roggenmehl
    brown_sugar | Brauner Zucker | Rohrzucker, Rohrohrzucker
    powdered_sugar | *Puderzucker | Staubzucker
    sugar | *Zucker | Kristallzucker, Würfelzucker, Gelierzucker
  `,
  ),
  ...block(
    'pantry',
    'dry',
    'ingredients',
    `
    adzuki_beans | Adzukibohnen | Azukibohnen
    amaranth | Amaranth |
    arborio_rice | Risottoreis | Arborio-Reis, Arborioreis
    barley | Gerste | Graupen, Gerstengraupen
    basmati_rice | *Basmatireis | Basmati-Reis, Basmati
    black_beans | Schwarze Bohnen | Schwarze Bohne
    black_eyed_peas | Augenbohnen | Schwarzaugenbohnen
    brown_rice | Naturreis | Vollkornreis, Brauner Reis
    buckwheat | Buchweizen | Buchweizengrütze
    bulgur | *Bulgur | Bulgurweizen
    cannellini_beans | Cannellini-Bohnen | Weiße Bohnen, Cannellinibohnen | can
    couscous | *Couscous | Cous Cous, Kuskus
    farro | Emmer | Farro, Dinkel, Dinkelkörner
    great_northern_beans | Große weiße Bohnen | Riesenbohnen
    green_jackfruit | Junge Jackfrucht | Jackfruit in Dosen | can
    jasmine_rice | Jasminreis | Duftreis, Jasmin-Reis
    lasagna_sheet | *Lasagneplatten | Lasagneplatte, Lasagneblätter
    lentils | *Linsen | Linse, Rote Linsen, Tellerlinsen, Belugalinsen
    millet | Hirse | Goldhirse
    mung_beans | Mungbohnen | Mungobohnen, Sojasprossen, Mungbohnensprossen
    pasta | *Nudeln | Nudel, Pasta, Fusilli, Farfalle, Makkaroni, Rigatoni, Spirelli, Suppennudeln
    penne~pasta | *Penne |
    dishes/fettuccine_pasta | Fettuccine | Tagliatelle, Bandnudeln
    spaghetti~dishes/fettuccine_pasta | *Spaghetti | Spagetti, Linguine
    pinto_beans | Pintobohnen | Wachtelbohnen
    polenta | Polenta | Polentagrieß
    quinoa | Quinoa |
    ramen_noodles | Ramen-Nudeln | Ramennudeln, Instantnudeln, Mie-Nudeln, Mienudeln, Asianudeln
    rice | *Reis | Langkornreis, Milchreis, Rundkornreis, Parboiled Reis, Sushireis
    rice_noodles | Reisnudeln | Glasnudeln, Reisbandnudeln
    soba | Soba-Nudeln | Sobanudeln, Buchweizennudeln
    tapioca | Tapioka | Tapiokaperlen, Tapioca
    teff | Teff | Zwerghirse, Teffmehl
    udon | Udon-Nudeln | Udonnudeln, Udon
    wild_rice | Wildreis |
    -oats | *Haferflocken | Haferflocke, Zarte Haferflocken, Kernige Haferflocken, Hafer
    -muesli | *Müsli | Granola, Knuspermüsli
    -cornflakes | *Cornflakes | Frühstücksflocken, Cerealien
    -semolina | Grieß | Weichweizengrieß, Hartweizengrieß
  `,
  ),
  ...block(
    'pantry',
    'can',
    'ingredients',
    `
    sweetcorn~corn | *Mais | Dosenmais, Gemüsemais, Maiskörner
    chickpeas | *Kichererbsen | Kichererbse
    coconut_cream | Kokoscreme | Kokossahne
    coconut_milk | *Kokosmilch |
    hearts_of_palm | Palmherzen | Palmenherzen
    hominy | Hominy | Weißer Mais
    kidney_beans | *Kidneybohnen | Kidneybohne, Rote Bohnen, Baked Beans
    water_chestnuts | Wasserkastanien | Wasserkastanie
    sieved_tomatoes~tomato | *Passierte Tomaten | Tomaten passiert, Passata | pack
    chopped_tomatoes~tomato | *Gehackte Tomaten | Tomaten gehackt, Dosentomaten, Stückige Tomaten, Geschälte Tomaten
    dishes/minestrone | Minestrone |
    vegetable_soup~dishes/minestrone | Gemüsesuppe | Dosensuppe, Suppe, Gemüseeintopf
    dishes/chowder | Cremesuppe | Chowder, Fischsuppe, Muschelsuppe
    dishes/chili_con_carne | Chili con Carne | Chili sin Carne
    dishes/beef_bourguignon | Boeuf Bourguignon | Bœuf bourguignon
    stew~dishes/beef_bourguignon | Eintopf | Rindereintopf, Gulaschsuppe, Linseneintopf
    dishes/gazpacho | Gazpacho |
    tomato_soup~dishes/gazpacho | Tomatensuppe | Tomatencremesuppe
    dishes/tom_kha_gai | Kokossuppe | Tom Kha Gai, Thai-Suppe
  `,
  ),
  ...block(
    'pantry',
    'jar',
    'ingredients',
    `
    vegetable_stock | *Gemüsebrühe | Gemüsefond, Gemüsebrühpulver
    applesauce | Apfelmus | Apfelmark
    capers | Kapern | Kaper
    cornichons | Cornichons | Mini-Gewürzgurken
    cranberry_sauce | Preiselbeersoße | Preiselbeersauce, Wildpreiselbeeren, Cranberrysoße
    honey | *Honig | Blütenhonig, Waldhonig
    hummus,dishes/hummus | Hummus | Humus, Kichererbsenpüree | cup
    kimchi | Kimchi |
    pickles | *Gewürzgurken | Gewürzgurke, Essiggurken, Saure Gurken, Gurkenglas
    sauerkraut | Sauerkraut | Weinsauerkraut
    tapenade | Olivenpaste | Tapenade
    olives~tapenade | *Oliven | Olive, Grüne Oliven, Schwarze Oliven, Kalamata-Oliven
    maple_syrup | Ahornsirup | | sauce
    agave | Agavendicksaft | Agavensirup | sauce
    molasses | Zuckerrübensirup | Melasse, Rübensirup, Rübenkraut
    corn_syrup | Maissirup | Glukosesirup | sauce
    dishes/baba_ganoush | Auberginencreme | Baba Ganoush, Auberginenaufstrich | cup
    -jam | *Marmelade | Konfitüre, Erdbeermarmelade, Gelee, Fruchtaufstrich
    -nutella | *Nutella | Schokoaufstrich, Nussnugatcreme, Schokocreme
    peanut_butter~peanuts | *Erdnussbutter | Erdnussmus, Erdnusscreme
  `,
  ),
  ...block(
    'pantry',
    'nuts',
    'ingredients',
    `
    almonds | Mandeln | Mandel, Mandelblättchen, Mandelstifte
    brazil_nuts | Paranüsse | Paranuss
    cashews | Cashewkerne | Cashews, Cashewnüsse, Cashew
    chia_seeds | Chiasamen | Chia, Chia-Samen
    date | Datteln | Dattel, Medjool-Datteln
    raisins~grape | Rosinen | Rosine, Sultaninen, Trockenobst
    flax_seeds | Leinsamen | Leinsaat
    hazelnuts | Haselnüsse | Haselnuss, Gemahlene Haselnüsse
    hemp_seeds | Hanfsamen | Hanf
    macadamia | Macadamianüsse | Macadamia, Macadamianuss
    peanuts | Erdnüsse | Erdnuss
    pecans | Pekannüsse | Pekannuss
    pine_nuts | Pinienkerne | Pinienkern
    pistachios | Pistazien | Pistazie
    poppy_seed | Mohn | Mohnsamen, Blaumohn
    pumpkin_seeds | Kürbiskerne | Kürbiskern
    sesame_seeds | Sesam | Sesamsamen, Sesamkörner
    walnuts | Walnüsse | Walnuss, Walnusskerne
  `,
  ),
  ...block(
    'pantry',
    'pack',
    'ingredients',
    `
    active_dry_yeast | Trockenhefe | Aktive Trockenhefe
    instant_yeast | *Hefe | Backhefe, Frischhefe, Instanthefe
    agar | Agar-Agar | Agar
    baking_powder | *Backpulver |
    baking_soda | Natron | Speisenatron, Kaisernatron
    chocolate_chips | Schokotropfen | Schokodrops, Schokostückchen, Backschokolade
    cocoa_powder | *Kakao | Kakaopulver, Backkakao, Trinkkakao
    coffee,beverages/black_coffee,beverages/french_press_coffee | *Kaffee | Filterkaffee, Kaffeepulver, Kaffeebohnen, Gemahlener Kaffee, Kaffeepads, Kaffeekapseln, Instantkaffee | coffee
    espresso,beverages/espresso | Espresso | Espressobohnen, Espressopulver | coffee
    dashi_powder | Dashi | Dashi-Pulver, Dashi-Brühe
    furikake | Furikake | Reisgewürz
    gelatin | Gelatine | Blattgelatine
    kombu | Kombu | Kombu-Alge, Seetang
    nori | Nori-Blätter | Nori, Noriblätter, Algenblätter
    wakame | Wakame | Wakame-Algen
    seaweed_salad_veg | Algensalat | Seetangsalat, Wakamesalat
    panko | Panko | Pankomehl, Panko-Paniermehl
    breadcrumbs~panko | *Semmelbrösel | Paniermehl
    stevia | Stevia | Süßstoff
    tea | *Tee | Teebeutel, Kräutertee, Früchtetee, Kamillentee, Pfefferminztee
    beverages/black_tea | Schwarzer Tee | Schwarztee, Earl Grey
    beverages/green_tea | Grüner Tee | Grüntee
    beverages/yerba_mate | Mate-Tee | Mate, Yerba Mate, Matetee
    beverages/matcha_latte | Matcha | Matchapulver, Matcha Latte
    beverages/chai_latte | Chai-Tee | Chai, Chai Latte
    beverages/hot_chocolate | Heiße Schokolade | Trinkschokolade, Kakao heiß
    tempeh | Tempeh | Tempe
    tofu | Tofu | Naturtofu, Räuchertofu, Seidentofu
    dishes/mac_and_cheese | Makkaroni mit Käse | Mac and Cheese, Käsemakkaroni
    dishes/miso_soup | Misosuppe | Miso-Suppe, Instantsuppe
    dishes/ramen | Ramen | Ramen-Suppe, Ramensuppe, Nudelsuppe
    dishes/pho | Pho | Pho-Suppe, Vietnamesische Nudelsuppe
    dishes/soba_noodles | Gebratene Nudeln | Yakisoba, Soba-Nudelgericht
    dishes/chow_mein | Chow Mein | Bratnudeln, Chinanudeln
    dishes/pad_thai | Pad Thai | Pad-Thai-Kit
    dishes/risotto | Risotto | Fertigrisotto
    dishes/tacos | Taco-Schalen | Tacos, Taco, Taco Shells, Tacoschalen
  `,
  ),

  ...block(
    'spices',
    'spice',
    'ingredients',
    `
    allspice | Piment | Pimentkörner, Nelkenpfeffer
    amchur | Amchur | Mangopulver
    annatto_seeds | Annattosamen | Annatto
    asafoetida | Asafoetida | Asant, Hing
    bay_leaf | Lorbeerblätter | Lorbeerblatt, Lorbeer
    black_pepper | *Pfeffer | Schwarzer Pfeffer, Pfefferkörner, Bunter Pfeffer
    caraway | Kümmel | Kümmelsamen
    cardamom | Kardamom | Kardamomkapseln
    cayenne | Cayennepfeffer | Cayenne
    chili_powder | Chilipulver | Chiliflocken, Chili gemahlen
    cinnamon | *Zimt | Zimtstange, Zimtstangen, Zimtpulver
    cloves_spice | Nelken | Gewürznelken, Nelke
    coriander_seed | Koriandersamen | Korianderkörner, Koriander gemahlen
    cumin_seed | Kreuzkümmel | Cumin
    curry_powder | *Curry | Currypulver
    fenugreek_seed | Bockshornklee | Bockshornkleesamen
    garam_masala | Garam Masala |
    gochugaru | Gochugaru | Koreanische Chiliflocken
    herbes_de_provence | Kräuter der Provence | Italienische Kräuter, Provence-Kräuter
    marjoram | Majoran |
    nigella_seed | Schwarzkümmel | Schwarzkümmelsamen
    nutmeg | Muskatnuss | Muskat, Muskatnüsse
    onion_powder | Zwiebelpulver | Zwiebelgranulat, Röstzwiebeln
    oregano | *Oregano |
    paprika | *Paprikapulver | Paprika edelsüß, Paprika rosenscharf, Geräuchertes Paprikapulver
    pickling_spice | Gurkengewürz | Einmachgewürz, Einlegegewürz
    saffron | Safran | Safranfäden
    salt | *Salz | Speisesalz, Jodsalz, Meersalz, Kräutersalz
    smoked_salt | Rauchsalz | Räuchersalz
    star_anise | Sternanis | Anis
    sumac | Sumach | Sumak
    turmeric | Kurkuma | Kurkumapulver, Gelbwurz
    vanilla_bean | Vanilleschote | Vanilleschoten, Vanille, Vanillezucker
    white_pepper | Weißer Pfeffer |
  `,
  ),
  ...block(
    'spices',
    'jar',
    'ingredients',
    `
    achiote_paste | Achiote-Paste | Achiote, Annattopaste
    ajvar | Ajvar | Paprikamus
    chimichurri | Chimichurri |
    curry_paste_massaman | Currypaste | Massaman-Currypaste, Rote Currypaste, Grüne Currypaste, Gelbe Currypaste
    dijon_mustard | Dijon-Senf | Dijonsenf
    doubanjiang | Doubanjiang | Chili-Bohnen-Paste
    gochujang | Gochujang | Koreanische Chilipaste
    harissa | Harissa | Harissapaste
    horseradish | Meerrettich | Kren, Meerrettichwurzel
    horseradish_sauce | Sahnemeerrettich | Meerrettichsoße, Meerrettichsauce
    mango_chutney | Mango-Chutney | Mangochutney
    miso | Misopaste | Miso, Miso-Paste
    mustard | *Senf | Mittelscharfer Senf, Süßer Senf, Senfkörner
    pesto | *Pesto | Pesto Genovese, Basilikumpesto, Pesto Rosso
    sambal_oelek | Sambal Oelek | Sambal
    tahini | Tahini | Tahin, Sesammus, Sesampaste
    tamarind_paste | Tamarindenpaste | Tamarinde
    tomato_chutney | Tomaten-Chutney | Tomatenchutney
    wasabi | Wasabi | Wasabipaste
    tomato_paste~tomato_chutney | *Tomatenmark | Tomatenpaste | can
    lard | Schmalz | Schweineschmalz | butter
    schmaltz | Gänseschmalz | Hühnerfett, Geflügelschmalz | butter
    beef_broth | Rinderbrühe | Fleischbrühe, Rinderfond, Bouillon
    chicken_broth | Hühnerbrühe | Hühnerfond, Geflügelfond
    fish_stock | Fischfond | Fischbrühe
    broth~vegetable_stock | *Brühe | Brühwürfel, Suppenwürfel, Fond
  `,
  ),
  ...block(
    'spices',
    'sauce',
    'ingredients',
    `
    adobo_sauce | Adobo-Soße | Adobo, Adobosauce, Chipotle in Adobo
    bbq_sauce | BBQ-Soße | BBQ-Sauce, Barbecuesauce, Barbecuesoße, Grillsoße, Grillsauce
    fish_sauce | Fischsoße | Fischsauce, Nuoc Mam
    hoisin | Hoisin-Soße | Hoisin, Hoisinsauce
    hot_sauce | Scharfe Soße | Hot Sauce, Tabasco, Chilisoße, Chilisauce, Scharfe Sauce
    ketchup | *Ketchup | Tomatenketchup, Curryketchup
    mayonnaise | *Mayonnaise | Mayo, Majonäse, Remoulade, Salatmayonnaise
    mirin | Mirin | Reiswein süß
    oyster_sauce | Austernsoße | Austernsauce
    rose_water | Rosenwasser |
    soy_sauce | *Sojasauce | Sojasoße, Soja-Sauce, Shoyu
    sriracha | Sriracha | Srirachasauce, Sriracha-Soße
    sweet_chili_sauce | Süße Chilisoße | Sweet Chili Sauce, Süß-scharfe Soße, Süße Chilisauce
    tamari | Tamari | Glutenfreie Sojasauce
    teriyaki | Teriyaki-Soße | Teriyaki, Teriyakisauce
    vanilla_extract | Vanilleextrakt | Vanillearoma, Vanillepaste
    worcestershire | Worcestersauce | Worcestershiresauce, Worcestersoße
    -tomato_sauce | Tomatensoße | Tomatensauce, Nudelsoße, Pastasauce, Bolognesesoße, Soße, Sauce
    -dressing | Salatdressing | Dressing, Salatsoße, Salatsauce
  `,
  ),
  ...block(
    'spices',
    'oil',
    'ingredients',
    `
    apple_cider_vinegar | Apfelessig |
    avocado_oil | Avocadoöl |
    balsamic_vinegar | *Balsamico | Balsamicoessig, Aceto Balsamico, Balsamessig, Crema di Balsamico
    black_vinegar | Schwarzer Reisessig | Chinesischer Essig
    canola_oil | Rapsöl |
    coconut_oil | Kokosöl | Kokosfett
    grapeseed_oil | Traubenkernöl |
    olive_oil | *Olivenöl | Natives Olivenöl
    peanut_oil | Erdnussöl |
    red_wine_vinegar | Rotweinessig |
    rice_wine_vinegar | Reisessig | Reisweinessig
    sesame_oil | Sesamöl |
    sherry_vinegar | Sherryessig | Sherry-Essig
    sunflower_oil | *Sonnenblumenöl |
    truffle_oil | Trüffelöl |
    vegetable_oil | Pflanzenöl | Öl, Speiseöl, Bratöl, Frittieröl
    walnut_oil | Walnussöl |
    linseed_oil~flax_seeds | Leinöl |
    white_wine_vinegar | Weißweinessig |
    vinegar~white_wine_vinegar | *Essig | Tafelessig, Branntweinessig, Kräuteressig
  `,
  ),

  ...block(
    'bakery',
    'piece',
    'dishes',
    `
    -bread | *Brot | Brote, Roggenbrot, Mischbrot, Graubrot, Weißbrot, Sauerteigbrot, Bauernbrot
    -whole_grain_bread | *Vollkornbrot | Schwarzbrot, Pumpernickel, Körnerbrot
    -toast_bread | *Toastbrot | Toast, Toasts, Buttertoast, Vollkorntoast, Sandwichtoast
    -rolls | *Brötchen | Semmel, Semmeln, Schrippen, Aufbackbrötchen, Weckchen, Milchbrötchen
    -baguette | *Baguette | Baguettes, Ciabatta, Kräuterbaguette, Knoblauchbaguette
    -croissant | *Croissants | Croissant, Hörnchen, Schokocroissant
    -pretzel | *Laugenbrezeln | Brezel, Brezeln, Laugenbrezel, Laugenstange, Laugengebäck, Brezn
    -crispbread | *Knäckebrot | Zwieback, Reiswaffeln | pack
    -burger_buns | Burgerbrötchen | Burger Buns, Hamburgerbrötchen, Hot-Dog-Brötchen | pack
    -flatbread | Fladenbrot | Naan, Pita, Pitabrot, Naan-Brot
    -cake | Kuchen | Torte, Torten, Obstkuchen, Muffins, Muffin
    apple_pie | Apfelkuchen | Apple Pie, Apfelstrudel
    cornbread | Maisbrot | Cornbread
    quiche | Quiche | Quiche Lorraine, Zwiebelkuchen
    yorkshire_pudding | Yorkshire-Pudding | Yorkshire Pudding
    grilled_cheese | Käsetoast | Käsesandwich, Käse-Sandwich, Grilled Cheese, Sandwich
    waffles | Waffeln | Waffel, Belgische Waffeln
    pancakes | Pfannkuchen | Pancakes, Eierkuchen, Palatschinken, Crêpes
    burrito | Burritos | Burrito
    wraps~burrito | *Wraps | Wrap, Tortillas, Tortilla-Wraps, Weizentortillas, Tortillafladen | pack
  `,
  ),

  ...block(
    'sweets',
    'pack',
    'dishes',
    `
    banana_split | Bananensplit | Banana Split, Eisbecher
    panna_cotta | Panna Cotta | | cup
    pudding~panna_cotta | Pudding | Vanillepudding, Schokopudding, Dessert | cup
    chocolate~ingredients/chocolate_chips | *Schokolade | Schoki, Tafel Schokolade, Vollmilchschokolade, Pralinen, Schokoriegel
    mixed_nuts~ingredients/hazelnuts | *Nüsse | Nuss, Nussmischung, Studentenfutter, Nussmix | nuts
    -chips | *Chips | Kartoffelchips, Paprikachips, Tortillachips, Nachos, Erdnussflips, Flips
    -cookies | *Kekse | Keks, Cookies, Butterkekse, Plätzchen
    -gummy_bears | *Gummibärchen | Fruchtgummi, Haribo, Weingummi, Lakritz, Süßigkeiten
    -pretzel_sticks | *Salzstangen | Salzbrezeln, Salzgebäck, Cracker
    -popcorn | *Popcorn | Mikrowellenpopcorn
    -protein_powder | Proteinpulver | Eiweißpulver, Whey
    -muesli_bar | *Müsliriegel | Müsli-Riegel, Proteinriegel, Riegel
    -chewing_gum | Kaugummi | Kaugummis, Bonbons
  `,
  ),
];
