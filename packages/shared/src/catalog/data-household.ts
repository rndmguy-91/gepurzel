import { block } from './block';

/** Küchenhelfer, Haushalt, Drogerie. Format der Zeilen: siehe `block.ts`. */
export const household = [
  ...block(
    'household',
    'utensil',
    'utensils',
    `
    air_fryer | Heißluftfritteuse | Airfryer, Air Fryer, Fritteuse
    apron | Schürze | Kochschürze, Schürzen
    baking_dish | Auflaufform | Auflaufformen, Backform
    baking_sheet | Backblech | Backbleche
    bench_scraper | Teigschaber | Teigkarte, Teigabstecher
    blender | Standmixer | Mixer, Smoothie-Maker
    bottle_opener | Flaschenöffner |
    bowl | Schüssel | Schüsseln, Schale, Müslischale, Salatschüssel
    bread_knife | Brotmesser |
    bundt_pan | Gugelhupfform | Kranzform
    butter_dish | Butterdose |
    butter_knife | Buttermesser | Streichmesser
    cake_server | Tortenheber | Kuchenheber
    can_opener | Dosenöffner |
    carafe | Karaffe | Wasserkaraffe
    casserole_dish | Kasserolle | Schmortopf
    champagne_flute | Sektgläser | Sektglas, Champagnerglas
    chef_knife | Kochmesser | Küchenmesser, Messer
    cherry_pitter | Kirschentkerner | Entsteiner
    chopsticks | Essstäbchen | Stäbchen
    citrus_juicer | Zitruspresse | Zitronenpresse, Saftpresse
    cocktail_shaker | Cocktailshaker | Shaker
    coffee_dripper | Kaffeefilterhalter | Handfilter, Filterhalter
    colander | Nudelsieb | Seiher, Abtropfsieb
    cooling_rack | Kuchengitter | Abkühlgitter, Auskühlgitter
    corkscrew | Korkenzieher |
    coupe_glass | Cocktailschale | Sektschale, Cocktailschalen
    crepe_pan | Crêpe-Pfanne | Crepe-Pfanne, Pfannkuchenpfanne, Crêpepfanne
    cup | Tasse | Tassen
    cutting_board | Schneidebrett | Schneidebretter, Schneidbrett, Brettchen
    decanter | Dekanter | Weindekanter
    drinking_glass | Trinkgläser | Trinkglas, Wassergläser, Wasserglas, Gläser
    dutch_oven | Gusseisener Topf | Bräter gusseisern, Dutch Oven
    electric_kettle | Wasserkocher |
    espresso_cup | Espressotassen | Espressotasse
    espresso_machine | Espressomaschine | Siebträgermaschine, Kaffeemaschine, Kaffeevollautomat
    fish_spatula | Pfannenwender | Fischheber, Fischwender
    food_processor | Küchenmaschine | Zerkleinerer
    food_storage_container | Frischhaltedosen | Frischhaltedose, Tupperdosen, Tupperdose, Vorratsdosen, Vorratsdose, Brotdose
    fork | Gabeln | Gabel
    french_press | French Press | Kaffeepresse, Pressstempelkanne, Kaffeebereiter
    frying_pan | Bratpfanne | Pfanne, Pfannen
    funnel | Trichter |
    grater | Küchenreibe | Reibe, Käsereibe
    gravy_boat | Sauciere | Soßenkännchen
    griddle | Grillplatte aus Gusseisen | Plancha, Teppanyaki-Platte
    grill_pan | Grillpfanne | Grillschale, Grillschalen
    hand_mixer | Handrührgerät | Handmixer, Rührgerät
    highball_glass | Longdrinkgläser | Longdrinkglas
    honey_dipper | Honiglöffel | Honigheber
    ice_cream_scoop | Eisportionierer | Eislöffel, Eiskugelformer
    immersion_blender | Pürierstab | Stabmixer
    jigger | Messbecher für Cocktails | Barmaß, Jigger
    juicer | Entsafter |
    kettle | Teekessel | Wasserkessel, Flötenkessel
    kitchen_scale | Küchenwaage |
    kitchen_timer | Küchentimer | Eieruhr, Küchenwecker, Kurzzeitwecker
    ladle | Schöpfkelle | Suppenkelle, Kelle
    loaf_pan | Kastenform | Kuchenform, Brotbackform
    mandoline | Gemüsehobel | Mandoline, Hobel
    martini_glass | Cocktailgläser | Cocktailglas, Martiniglas
    measuring_spoons | Messlöffel | Messlöffel-Set
    meat_thermometer | Fleischthermometer | Bratenthermometer, Grillthermometer
    microplane | Feinreibe | Microplane, Muskatreibe
    microwave | Mikrowelle |
    milk_frother | Milchaufschäumer | Milchschäumer
    moka_pot | Espressokocher | Mokkakanne, Bialetti
    mortar_and_pestle | Mörser | Mörser mit Stößel
    muffin_tin | Muffinform | Muffinblech, Muffinförmchen
    mug | Kaffeebecher | Kaffeetasse, Kaffeetassen, Henkelbecher, Tassenbecher
    nutcracker | Nussknacker |
    oven_mitts | Ofenhandschuhe | Ofenhandschuh, Topflappen, Topfhandschuhe
    paella_pan | Paellapfanne | Paella-Pfanne
    paper_towel_holder | Küchenrollenhalter |
    paring_knife | Schälmesser | Gemüsemesser, Kneipchen
    pastry_brush | Backpinsel | Küchenpinsel
    pastry_cutter | Teigmischer | Teigrädchen, Teigschneider
    peeler | Sparschäler | Gemüseschäler, Kartoffelschäler, Schäler
    pepper_mill | Pfeffermühle | Gewürzmühle, Salzmühle
    pie_dish | Tarteform | Quicheform, Springform
    pint_glass | Biergläser | Bierglas
    piping_bag | Spritzbeutel | Spritztüte
    pitcher | Krug | Wasserkrug, Kanne, Messbecher
    pizza_cutter | Pizzaschneider | Pizzaroller
    pot | Kochtopf | Topf, Töpfe
    ramekin | Auflaufförmchen | Souffléförmchen, Dessertförmchen
    rice_cooker | Reiskocher |
    roasting_pan | Bräter | Bratreine
    rolling_pin | Nudelholz | Teigrolle, Wellholz
    salad_spinner | Salatschleuder |
    salt_shaker | Salzstreuer | Pfefferstreuer
    saucepan | Stielkasserolle | Stieltopf, Milchtopf
    saucer | Untertassen | Untertasse, Teller
    serrated_knife | Wellenschliffmesser | Tomatenmesser, Sägemesser
    serving_fork | Fleischgabel | Serviergabel, Vorlegegabel
    serving_spoon | Servierlöffel | Vorlegelöffel, Salatbesteck
    sheet_pan | Ofenblech | Blech
    shot_glass | Schnapsgläser | Schnapsglas, Shotglas, Shotgläser
    silicone_baking_mat | Silikonbackmatte | Backmatte, Dauerbackfolie
    silicone_spatula | Teigspatel | Silikonspatel, Gummischaber
    skillet | Gusseisenpfanne | Eisenpfanne, Gusseiserne Pfanne
    slotted_spoon | Schaumlöffel | Schaumkelle, Lochkelle
    slow_cooker | Schongarer | Slow Cooker, Crockpot
    spoon | Löffel | Esslöffel, Teelöffel, Besteck
    stand_mixer | Rührmaschine | Knetmaschine, Teigknetmaschine
    steak_knife | Steakmesser |
    stock_pot | Suppentopf | Großer Topf
    strainer | Küchensieb | Sieb, Haarsieb, Feinsieb
    teacup | Teetassen | Teetasse
    teapot | Teekanne |
    thermos | Thermoskanne | Isolierkanne, Thermobecher, Isolierflasche
    toaster | Toaster |
    toaster_oven | Minibackofen | Mini-Backofen, Backofen
    trivet | Topfuntersetzer | Untersetzer
    tumbler | Whiskygläser | Whiskyglas, Tumbler
    water_bottle | Trinkflasche | Trinkflaschen, Wasserflasche
    whisk | Schneebesen |
    wine_glass | Weingläser | Weinglas
    wok | Wok | Wokpfanne
    wooden_spoon | Kochlöffel | Holzlöffel
    zester | Zestenreißer | Zestenreibe, Zitronenreibe
  `,
  ),
  ...block(
    'household',
    'supply',
    'utensils',
    `
    -toilet_paper | *Toilettenpapier | Klopapier, WC-Papier, Klorollen
    -kitchen_roll | *Küchenrolle | Küchenrollen, Küchenpapier, Haushaltsrolle, Küchentücher
    -dish_soap | *Spülmittel | Spüli, Geschirrspülmittel | bottle
    -dishwasher_tabs | *Spülmaschinentabs | Spülmaschinen-Tabs, Spültabs, Geschirrspültabs, Tabs, Klarspüler, Spülmaschinensalz
    -detergent | *Waschmittel | Waschpulver, Flüssigwaschmittel, Colorwaschmittel, Vollwaschmittel
    -softener | *Weichspüler | | bottle
    -bin_bags | *Müllbeutel | Müllbeuteln, Müllsäcke, Mülltüten, Biomüllbeutel, Abfallbeutel
    -yellow_bags | *Gelbe Säcke | Gelber Sack
    -aluminium_foil | *Alufolie | Aluminiumfolie
    -cling_film | *Frischhaltefolie | Klarsichtfolie
    -baking_paper | *Backpapier | Butterbrotpapier
    -freezer_bags | Gefrierbeutel | Zip-Beutel, Zipbeutel, Beutel
    -coffee_filters | Kaffeefilter | Filtertüten, Filter
    -sponges | *Schwämme | Schwamm, Spülschwämme, Spülschwamm, Topfschwamm, Spüllappen, Putzlappen
    -all_purpose_cleaner | *Allzweckreiniger | Reiniger, Putzmittel, Badreiniger, Glasreiniger, WC-Reiniger, Essigreiniger, Bodenreiniger, Entkalker | bottle
    -batteries | *Batterien | Batterie, Akkus, Knopfzelle
    -tissues | *Taschentücher | Taschentuch, Tempos, Kosmetiktücher, Tücher
    -napkins | Servietten | Serviette
    -candles | Kerzen | Kerze, Teelichter
    -matches | Streichhölzer | Feuerzeug, Grillanzünder
    -charcoal | Grillkohle | Holzkohle, Grillbriketts, Kohle
    -light_bulb | Glühbirnen | Glühbirne, Leuchtmittel, LED-Lampe | utensil
    -cat_litter | Katzenstreu |
    -pet_food | Tierfutter | Katzenfutter, Hundefutter, Futter, Leckerlis
    -potting_soil | Blumenerde | Pflanzenerde, Dünger | utensil
  `,
  ),
  ...block(
    'drugstore',
    'supply',
    'utensils',
    `
    -toothpaste | *Zahnpasta | Zahncreme, Zahnpasten | utensil
    -toothbrush | *Zahnbürste | Zahnbürsten, Aufsteckbürsten | utensil
    -dental_floss | Zahnseide | Mundspülung, Mundwasser
    -shower_gel | *Duschgel | Duschbad, Badezusatz | utensil
    -shampoo | *Shampoo | Haarshampoo, Trockenshampoo | utensil
    -conditioner | *Spülung | Haarspülung, Haarkur | utensil
    -deodorant | *Deo | Deodorant, Deoroller, Deospray | utensil
    -soap | *Seife | Handseife, Flüssigseife, Seifen | utensil
    -hand_cream | *Handcreme | Creme, Gesichtscreme, Bodylotion, Hautcreme | utensil
    -sunscreen | *Sonnencreme | Sonnenmilch, Sonnenschutz, After Sun | utensil
    -razor | *Rasierer | Rasierklingen, Einwegrasierer, Rasierschaum
    -cotton_pads | *Wattepads | Wattestäbchen, Watte
    -plasters | *Pflaster | Heftpflaster, Verband
    -medicine | Schmerztabletten | Ibuprofen, Paracetamol, Aspirin, Tabletten, Medikamente, Vitamine
    -pads | Damenbinden | Binden, Tampons, Slipeinlagen
    -diapers | Windeln | Windel, Babywindeln
    -wet_wipes | Feuchttücher | Feuchtes Toilettenpapier, Babytücher
    -hairspray | Haarspray | Haargel, Haarwachs
  `,
  ),
];
