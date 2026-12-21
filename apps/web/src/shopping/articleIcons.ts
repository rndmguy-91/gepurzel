import {
  AvocadoIcon,
  BabyIcon,
  BandaidsIcon,
  BatteryFullIcon,
  BeerBottleIcon,
  BowlFoodIcon,
  BrandyIcon,
  BreadIcon,
  CakeIcon,
  CarrotIcon,
  CatIcon,
  ChampagneIcon,
  CheeseIcon,
  CoffeeBeanIcon,
  CoffeeIcon,
  CookieIcon,
  CookingPotIcon,
  CowIcon,
  DropIcon,
  EggIcon,
  FishIcon,
  FlowerTulipIcon,
  GameControllerIcon,
  GiftIcon,
  GrainsIcon,
  HamburgerIcon,
  HandSoapIcon,
  IceCreamIcon,
  JarIcon,
  JarLabelIcon,
  LeafIcon,
  LightbulbIcon,
  OrangeIcon,
  PackageIcon,
  PawPrintIcon,
  PepperIcon,
  PillIcon,
  PizzaIcon,
  PopcornIcon,
  PopsicleIcon,
  PottedPlantIcon,
  ShowerIcon,
  ShrimpIcon,
  SnowflakeIcon,
  SockIcon,
  SprayBottleIcon,
  TeaBagIcon,
  ToiletPaperIcon,
  ToothIcon,
  TrashIcon,
  TShirtIcon,
  WashingMachineIcon,
  WineIcon,
  type Icon,
} from '@phosphor-icons/react';
import { articleKey } from '@gepurzel/shared';

/**
 * Icons für Artikel, alle aus Phosphor (gleicher Linienstil wie der Rest der App).
 * Geprüft wird der normalisierte Name („Frühlingszwiebeln“ → „fruehlingszwiebeln“), der
 * erste Treffer gewinnt, deshalb stehen genauere Begriffe vor allgemeinen.
 * Kein Treffer (oder ausdrücklich `null`): die Kachel zeigt den Anfangsbuchstaben.
 */
const RULES: [RegExp, Icon | null][] = [
  // Wörter, die sonst falsch treffen: Weintrauben (Wein), Schweinefleisch (Wein),
  // Preiselbeeren (Reis), Wassermelone (Wasser)
  [/trauben|schwein|preisel|melone/, null],
  // „Zahnpasta“ enthält „pasta“: Drogerie-Begriff vor den Nudeln prüfen
  [/zahnpasta|zahnbuerste|zahnseide|mundspuel/, ToothIcon],

  // Tiefkühl und Eis zuerst, sonst wird „Eis am Stiel“ zu Eiern und „TK-Pizza“ zu Pizza
  [/eisamstiel|stieleis/, PopsicleIcon],
  [/^eis$|^eiscreme|speiseeis/, IceCreamIcon],
  [/tiefkuehl|^tk|gefror/, SnowflakeIcon],

  // Obst und Gemüse
  [/moehre|karotte/, CarrotIcon],
  [/avocado/, AvocadoIcon],
  [/paprika|chili|peperoni|pfeffer/, PepperIcon],
  [/orange|mandarine|clementine|zitrone|limette|grapefruit/, OrangeIcon],
  [
    /salat|spinat|rucola|lauch|petersilie|basilikum|schnittlauch|koriander|dill|minze|kraeuter|kohl|brokkoli|mangold/,
    LeafIcon,
  ],

  // Backwaren und Süßes
  [/kuchen|torte|muffin/, CakeIcon],
  [/keks|cookie/, CookieIcon],
  [/brot|broetchen|baguette|toast|croissant|brezel|wrap/, BreadIcon],
  [/popcorn/, PopcornIcon],

  // Milchprodukte und Eier
  [/kaese|mozzarella|feta|parmesan|gouda|emmentaler|halloumi|camembert|brie/, CheeseIcon],
  [/^eier?$|^bioeier|eierkarton/, EggIcon],
  [/joghurt|quark|skyr|schmand|pudding/, JarIcon],
  [/marmelade|konfituere|honig|nutella|aufstrich|pesto/, JarLabelIcon],

  // Fleisch und Fisch
  [/garnele|shrimp|scampi/, ShrimpIcon],
  [/fisch|lachs|thunfisch|forelle|hering/, FishIcon],
  [/burger/, HamburgerIcon],
  [/rind|steak|gulasch|hack/, CowIcon],

  // Vorrat
  [/pizza/, PizzaIcon],
  [/nudel|spaghetti|penne|pasta|lasagne|tortellini|suppe/, BowlFoodIcon],
  [/reis|mehl|haferflocken|muesli|cornflakes|couscous|bulgur|quinoa|getreide/, GrainsIcon],
  [/bruehe|fond/, CookingPotIcon],

  // Getränke
  [/kaffeebohne/, CoffeeBeanIcon],
  [/kaffee|espresso|cappuccino/, CoffeeIcon],
  [/^tee|tee$|teebeutel/, TeaBagIcon],
  [/sekt|prosecco|champagner/, ChampagneIcon],
  [/wein/, WineIcon],
  [/bier|radler/, BeerBottleIcon],
  [/schnaps|whisky|wodka|rum|gin|likoer/, BrandyIcon],
  [/milch|sahne|wasser|saft|schorle|limo|cola/, DropIcon],

  // Drogerie
  [/toilettenpapier|klopapier|kuechenrolle|taschentuch/, ToiletPaperIcon],
  [/dusch|shampoo|spuelung/, ShowerIcon],
  [/seife/, HandSoapIcon],
  [/pflaster/, BandaidsIcon],
  [/tablette|medikament|vitamin|ibuprofen|paracetamol|aspirin/, PillIcon],
  [/windel|babynahrung|feuchttuecher/, BabyIcon],

  // Haushalt
  [/waschmittel|weichspueler/, WashingMachineIcon],
  [/reiniger|putzmittel|spuelmittel|spuelmaschinentabs|entkalker/, SprayBottleIcon],
  [/muellbeutel|muelltuete/, TrashIcon],
  [/gluehbirne|leuchtmittel|lampe/, LightbulbIcon],
  [/batterie|akku/, BatteryFullIcon],
  [/katzenstreu/, CatIcon],
  [/futter|leckerli/, PawPrintIcon],

  // Sonstiges
  [/konsole|controller|videospiel/, GameControllerIcon],
  [/geschenk/, GiftIcon],
  [/blume|tulpe|strauss/, FlowerTulipIcon],
  [/pflanze|blumenerde/, PottedPlantIcon],
  [/socke/, SockIcon],
  [/tshirt|shirt/, TShirtIcon],
  [/paket/, PackageIcon],
];

export function articleIcon(name: string): Icon | undefined {
  const key = articleKey(name);
  return RULES.find(([pattern]) => pattern.test(key))?.[1] ?? undefined;
}
