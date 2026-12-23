import { block } from './block';

/** Getränke und fertige Gerichte. Format der Zeilen: siehe `block.ts`. */
export const drinksAndMeals = [
  ...block(
    'drinks',
    'drink',
    'beverages',
    `
    ingredients/water,still_water | *Wasser | Stilles Wasser, Trinkwasser, Wasser still
    mineral_water,sparkling_water,club_soda | *Mineralwasser | Sprudelwasser, Sprudel, Sprudelndes Wasser, Selters, Soda, Sodawasser, Wasser mit Kohlensäure
    7_up | 7up | 7 Up, Seven Up
    apple_juice | *Apfelsaft | Apfeldirektsaft
    apple_spritzer~apple_juice | *Apfelschorle | Apfelsaftschorle, Schorle, Saftschorle
    arnold_palmer | Eistee mit Limonade | Arnold Palmer
    coca_cola | *Cola | Coca-Cola, Coca Cola, Coke, Cola Zero, Cola light
    coconut_water | Kokoswasser |
    cranberry_juice | Cranberrysaft | Cranberry-Saft, Preiselbeersaft
    cream_soda | Vanillelimonade | Cream Soda
    dr_pepper | Dr Pepper | Dr. Pepper, Doctor Pepper
    fanta | Fanta | Orangenlimonade
    fruit_punch | Fruchtpunsch | Kinderpunsch, Punsch, Bowle
    gatorade | Isotonisches Getränk | Gatorade, Isodrink, Sportgetränk, Iso-Drink
    ginger_ale | Ginger Ale |
    ginger_beer | Ingwerbier | Ginger Beer
    grape_juice | Traubensaft |
    green_juice | Gemüsesaft | Grüner Saft, Karottensaft, Möhrensaft
    green_smoothie | Grüner Smoothie |
    horchata | Horchata | Reismilch, Reisdrink, Erdmandelmilch
    iced_tea | *Eistee | Ice Tea, Pfirsicheistee, Zitroneneistee
    sweet_tea | Gesüßter Eistee | Sweet Tea
    thai_iced_tea | Thai-Eistee | Thai-Tee, Thai Iced Tea
    kombucha | Kombucha |
    kvass | Kwas | Kwass, Brottrunk
    lemonade | *Limonade | Limo, Limos, Zitronenlimonade, Bionade
    mountain_dew | Mountain Dew |
    orange_juice | *Orangensaft | O-Saft, Osaft, Multivitaminsaft, Saft
    pepsi | Pepsi | Pepsi-Cola, Pepsi Max
    protein_shake | Proteinshake | Eiweißshake, Protein-Drink
    root_beer | Root Beer | Wurzelbier
    smoothie | Smoothie | Smoothies, Fruchtsmoothie
    sprite | Sprite | Zitronenlimo
    tomato_juice,ingredients/tomato_juice | Tomatensaft |
    tonic_water | Tonic Water | Tonicwater, Tonic
    milkshake | Milchshake | Milchshakes, Milkshake
    bubble_tea | Bubble Tea | Bubbletea
  `,
  ),
  ...block(
    'drinks',
    'cans',
    'beverages',
    `
    energy_drink | Energydrink | Energy Drink, Energy, Energydrinks
    monster_energy | Monster Energy | Monster
    red_bull | Red Bull | Redbull
    iced_coffee | Eiskaffee | Iced Coffee, Kaffeedrink
    cold_brew_coffee | Cold Brew | Cold-Brew-Kaffee, Kaltgebrühter Kaffee
    americano | Caffè Americano | Americano, Verlängerter
    cappuccino | Cappuccino | Cappuccinopulver, Cappucino
    cortado | Cortado |
    flat_white | Flat White |
    latte | Latte macchiato | Caffè Latte, Latte, Milchkaffee
    macchiato | Espresso macchiato | Macchiato
    mocha | Mokka | Mocha, Caffè Mocha
  `,
  ),
  ...block(
    'drinks',
    'beer',
    'beverages',
    `
    beer,ingredients/beer | *Bier | Pils, Pilsener, Kölsch, Weizen, Weißbier, Weizenbier, Helles, Radler, Alkoholfreies Bier
    ipa_beer | IPA | India Pale Ale, Craftbier, Craft Beer
    pale_ale | Pale Ale |
    stout | Stout | Guinness, Schwarzbier, Dunkelbier
    cider | Cidre | Cider, Apfelwein, Äppelwoi
  `,
  ),
  ...block(
    'drinks',
    'wine',
    'beverages',
    `
    wine | Wein | Weine, Roséwein, Rosé
    red_wine,ingredients/wine_red | *Rotwein | Merlot, Spätburgunder
    white_wine,ingredients/wine_white | *Weißwein | Riesling, Grauburgunder, Chardonnay
    champagne | Champagner | Schampus
    prosecco | Prosecco | Secco, Frizzante
    sparkling_wine~prosecco | *Sekt | Rotkäppchen, Schaumwein, Crémant
    mulled_wine | Glühwein |
    sangria | Sangria |
    mead | Met | Honigwein
    sake,ingredients/sake | Sake | Reiswein
    soju | Soju |
    ingredients/vermouth | Wermut | Vermouth, Martini Bianco
    whiskey | Whisky | Whiskey, Bourbon, Scotch
    eggnog | Eierlikör | Eierpunsch, Eggnog, Likör
    aperol_spritz | Aperol | Aperol Spritz
    martini | Martini | Dry Martini, Martini-Cocktail
    gin~gin_and_tonic | Gin | Dry Gin
    gin_and_tonic | Gin Tonic | Gin and Tonic
    vodka_tonic | Wodka Tonic | Vodka Tonic
    vodka~vodka_tonic | Wodka | Vodka
    rum_and_coke | Rum-Cola | Cuba Libre
    rum~rum_and_coke | Rum | Weißer Rum, Brauner Rum
    margarita | Margarita |
    tequila~margarita | Tequila | Mezcal
    irish_coffee | Irish Coffee |
    irish_cream~irish_coffee | Sahnelikör | Baileys
    white_russian | White Russian |
    coffee_liqueur~white_russian | Kaffeelikör | Kahlúa
    negroni | Negroni |
    campari~negroni | Campari |
    bloody_mary | Bloody Mary |
    cosmopolitan | Cosmopolitan | Cosmo
    daiquiri | Daiquiri |
    long_island_iced_tea | Long Island Iced Tea | Long Island Ice Tea
    mai_tai | Mai Tai |
    mojito | Mojito |
    whiskey_sour | Whiskey Sour | Whisky Sour
  `,
  ),

  ...block(
    'frozen',
    'meal',
    'dishes',
    `
    pizza | *Pizza | Pizzen, TK-Pizza, Tiefkühlpizza, Salamipizza
    margherita_pizza | Pizza Margherita | Margherita
    lasagna | Lasagne | Lasagna
    french_fries | *Pommes | Pommes frites, Fritten, Backofenpommes, Kroketten, Wedges | frozen
    onion_rings | Zwiebelringe | Onion Rings | frozen
    baked_potato | Ofenkartoffeln | Ofenkartoffel, Backkartoffel, Folienkartoffel, Kartoffelpuffer, Rösti
    hamburger | Burger | Hamburger, Burgerpatties, Burger-Patties, Patties, Frikadellen
    cheeseburger | Cheeseburger |
    hot_dog | Hot Dogs | Hotdog, Hot Dog
    fried_rice | Gebratener Reis | Bratreis, Nasi Goreng
    biryani | Biryani | Biriyani
    paella | Paella |
    curry | Currygericht | Gemüsecurry, Hähnchencurry
    fish_curry | Fischcurry | Fisch-Curry
    butter_chicken | Butter Chicken | Chicken Tikka Masala
    tagine | Tajine | Tagine
    ratatouille | Ratatouille |
    vegetable_pan~ratatouille | Gemüsepfanne | Pfannengemüse | frozen
    shakshuka | Shakshuka | Schakschuka
    shepherd_s_pie | Hackfleischauflauf | Shepherd's Pie, Shepherds Pie, Auflauf
    empanadas | Empanadas | Empanada, Teigtaschen
    enchiladas | Enchiladas | Enchilada
    fajitas | Fajitas | Fajita, Fajita-Kit
    quesadilla | Quesadillas | Quesadilla
    tamales | Tamales | Tamale
    chiles_rellenos | Gefüllte Chilis | Chiles Rellenos, Gefüllte Paprika
    okonomiyaki | Okonomiyaki | Japanischer Pfannkuchen
    sukiyaki | Sukiyaki | Japanischer Feuertopf
    tempura | Tempura | Tempuragarnelen, Tempurateig
    -frozen_vegetables | *Tiefkühlgemüse | TK-Gemüse, Gemüsemischung, Buttergemüse, Suppengemüse | frozen
    -frozen_herbs | *Kräuter TK | TK-Kräuter, Tiefkühlkräuter | pack
    creamed_spinach~ingredients/spinach | *Rahmspinat | TK-Spinat, Tiefkühlspinat | frozen
    peas~ingredients/snap_peas | *Erbsen | Erbse, TK-Erbsen, Erbsen und Möhren | frozen
    -ice_cream | *Eis | Eiscreme, Speiseeis, Vanilleeis, Eis am Stiel, Stieleis | pack
    -ice_cubes | Eiswürfel | Crushed Ice | bag
  `,
  ),
  // Frisch aus dem Kühlregal: liegt bei den Molkereiprodukten bzw. bei Fleisch und Fisch
  ...block(
    'dairy',
    'meal',
    'dishes',
    `
    caprese_salad | Tomate-Mozzarella | Caprese, Caprese-Salat
    eggs_benedict | Eggs Benedict | Pochierte Eier, Eier Benedict
  `,
  ),
  ...block(
    'meat',
    'meal',
    'dishes',
    `
    sushi | Sushi | Maki, Nigiri, Sushi-Box
    poke_bowl | Poke Bowl | Pokebowl, Bowl
    lobster_roll | Hummerbrötchen | Lobster Roll, Fischbrötchen
  `,
  ),
  ...block(
    'produce',
    'meal',
    'dishes',
    `
    caesar_salad | Caesar Salad | Caesar-Salat, Cäsar-Salat, Fertigsalat, Salatmischung, Salatbowl
  `,
  ),
];
