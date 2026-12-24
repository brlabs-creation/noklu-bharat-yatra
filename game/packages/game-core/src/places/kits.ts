import type { KitName, RoadProfile, Scenery } from "./types";

type Kit = { road: RoadProfile; scenery: Scenery };

const ROAD: RoadProfile = {
  curves: 1,
  spacing: 1,
  grip: 1,
  breakers: 0.2,
  mix: { pothole: 1, water: 1, barrier: 2, traffic: 1 },
  skins: { ours: ["truck", "tractor", "car"], oncoming: ["car", "truck"] },
  crossing: [],
  zones: ["bridge", "market"],
};

const GREEN = ["#86b552", "#9dbd58", "#f0c64a", "#6fa54b", "#c4966a", "#b3c25e", "#e3b84a", "#5f9a4e"];

const LAND: Scenery = {
  packs: [],
  sky: "day",
  fog: [95, 245],
  horizon: "hills",
  weather: "clear",
  ground: { verge: ["#8cb653", "#94bc58"], fields: GREEN, relief: 1 },
  road: { tint: "#ffffff", shoulder: "#d9a873", line: "#ffd65c" },
  water: null,
  trees: ["tree_round", "tree_round", "tree_tall", "palm"],
  bushes: ["bush", "bush", "rock"],
  far: ["tree_round", "tree_tall", "haystack"],
  crop: "crop",
  buildings: ["house_a", "house_b", "house_c", "dhaba", "haystack", "shop_row"],
  gap: [50, 90],
  stalls: ["stall", "chai_stall", "fruit_cart"],
  props: ["cow_rest", "wall_advert", "lorry_parked", "school_bus", "film_poster"],
  overhead: "kites",
  landmark: "rail_crossing",
  signs: [["SPEED THRILLS", "JELLY SPILLS"], ["गरम चाय", "HOT CHAI 500 m"], ["HORN OK PLEASE"], ["WOBBLE ZONE", "HOLD THAT JELLY"], ["धीरे चलो", "DHEERE CHALO"], ["ONE AUTO", "FOUR EXPERTS"]],
  stopSign: "THANDA STOP",
};

const kit = (road: Partial<RoadProfile>, scenery: Partial<Scenery>): Kit => ({ road: { ...ROAD, ...road }, scenery: { ...LAND, ...scenery } });

/** Starting points that several places share. A place changes whatever is its own. */
export const KITS: Record<KitName, Kit> = {
  highway: kit({}, {}),
  desert: kit(
    { curves: 0.75, mix: { pothole: 0.7, water: 1.4, barrier: 1.8, traffic: 1.2 }, skins: { water: ["sand_drift"], barrier: ["barrier", "rocks", "produce"], ours: ["camel_cart", "tourist_bus", "jeep"], oncoming: ["jeep", "tourist_bus", "truck"] }, crossing: ["camel"], zones: ["market", "bridge"] },
    {
      packs: ["desert"], sky: "desert", horizon: "dunes", weather: "dust", fog: [70, 215],
      ground: { verge: ["#e6bd79", "#ecc584"], fields: ["#e9b872", "#e2ac62", "#f0c585", "#d9a15a", "#edbe7a"], relief: 1.9 },
      road: { tint: "#f3dcc0", shoulder: "#e6b97a", line: "#fff1d0" },
      trees: ["khejri", "khejri", "thorn_bush", "palm"], bushes: ["thorn_bush", "thorn_bush", "rock"], far: ["dune", "dune", "khejri"], crop: null,
      buildings: ["haveli", "sandstone_house", "chhatri", "fort_wall"], gap: [38, 66], stalls: ["chai_stall", "stall", "fruit_cart"], props: ["camel_sit", "camel_sit", "wall_advert", "film_poster"], overhead: "bunting", landmark: "fort_wall",
      signs: [["पधारो", "PADHARO!"], ["ऊँट आगे", "CAMELS AHEAD"], ["रेत से बचो", "MIND THE SAND"], ["CHAI & SHADE", "MOSTLY SHADE"], ["HOLD THE JELLY", "IT MELTS"]],
      stopSign: "ठंडा · THANDA",
    },
  ),
  salt: kit(
    { curves: 0.6, spacing: 1.05, mix: { pothole: 0.6, water: 1.6, barrier: 1.6, traffic: 1 }, skins: { water: ["salt"], barrier: ["barrier", "rocks"], ours: ["camel_cart", "jeep", "truck"], oncoming: ["tourist_bus", "jeep"] }, crossing: ["camel"] },
    {
      packs: ["desert"], sky: "evening", horizon: "plain", weather: "clear", fog: [90, 250],
      ground: { verge: ["#f1ece2", "#f7f3ea"], fields: ["#ffffff", "#f3f1ec", "#eef0f3", "#faf6ee"], relief: 0.15 },
      road: { tint: "#efe9e2", shoulder: "#e9e2d4", line: "#ffb21a" },
      trees: ["thorn_bush", "khejri"], bushes: ["salt_mound", "thorn_bush"], far: ["salt_mound", "salt_mound", "windmill"], crop: null,
      buildings: ["bhunga", "bhunga", "sandstone_house"], gap: [34, 60], stalls: ["stall", "chai_stall"], props: ["camel_sit", "wall_advert", "film_poster"], overhead: "bunting", landmark: "windmill",
      signs: [["ધીમે ચલો", "DHIME CHALO"], ["ચા", "CHA 300 m"], ["SO MUCH SALT", "NO CHIPS"], ["HOLD THE JELLY"]], stopSign: "ઠંડું · THANDU",
    },
  ),
  snow: kit(
    { curves: 1.25, grip: 0.62, breakers: 0.12, mix: { pothole: 0.7, water: 2, barrier: 1.8, traffic: 0.8 }, skins: { water: ["ice"], barrier: ["snow_pile", "rocks", "logs"], ours: ["jeep", "tourist_bus", "truck"], oncoming: ["jeep", "truck"] }, crossing: [], zones: ["bridge", "bridge"] },
    {
      packs: ["hills"], sky: "snow", horizon: "snow", weather: "snow", fog: [70, 215],
      ground: { verge: ["#eef4fb", "#f7fbff"], fields: ["#ffffff", "#e9f1fa", "#f4f8fd", "#dfeaf6"], relief: 2.1 },
      road: { tint: "#dfe7f2", shoulder: "#f2f6fb", line: "#ffd65c" },
      trees: ["pine_snow", "pine_snow", "deodar"], bushes: ["snow_mound", "snow_rock"], far: ["pine_snow", "pine_snow", "cliff"], crop: null,
      buildings: ["chalet", "chalet", "chalet", "snow_rock"], gap: [40, 72], stalls: ["chai_stall", "stall"], props: ["snow_mound", "wall_advert", "film_poster"], overhead: "bunting", landmark: "shikara",
      signs: [["قہوہ", "HOT KAHWA"], ["ICE AHEAD", "JELLY LOVES IT"], ["SLOW", "THE TREES ARE WATCHING"], ["SNOW JOKE", "HOLD TIGHT"]], stopSign: "KAHWA STOP",
    },
  ),
  cold_desert: kit(
    { curves: 1.3, grip: 0.8, mix: { pothole: 1.2, water: 1, barrier: 2.4, traffic: 0.8 }, skins: { water: ["ice"], barrier: ["rocks", "rocks", "barrier"], ours: ["truck", "jeep"], oncoming: ["truck", "jeep"] }, crossing: ["yak"], zones: ["bridge", "bridge"] },
    {
      packs: ["hills"], sky: "highland", horizon: "snow", fog: [110, 280],
      ground: { verge: ["#c5ac8c", "#cdb494"], fields: ["#c9b08e", "#bda07b", "#d3bd9c", "#b1967a"], relief: 3 },
      road: { tint: "#f0e8df", shoulder: "#c9b08e", line: "#ffd65c" },
      trees: ["tree_tall", "rock"], bushes: ["rock", "rock", "bush"], far: ["cliff", "cliff", "rock"], crop: null,
      buildings: ["stone_house", "stone_house", "cliff"], gap: [44, 78], stalls: ["chai_stall", "stall"], props: ["wall_advert", "lorry_parked", "rock"], overhead: "bunting", landmark: "stone_house",
      signs: [["THIN AIR", "THICK JELLY"], ["YAKS HAVE", "RIGHT OF WAY"], ["BE GENTLE", "ON MY CURVES"], ["HOT CHAI", "COLD HANDS"]], stopSign: "GARAM STOP",
    },
  ),
  pine_hills: kit(
    { curves: 1.4, spacing: 1.05, grip: 0.9, mix: { pothole: 1.2, water: 1, barrier: 2.2, traffic: 0.9 }, skins: { water: ["mud", "water"], barrier: ["rocks", "logs", "barrier"], ours: ["jeep", "tourist_bus", "truck"], oncoming: ["tourist_bus", "jeep", "car"] }, crossing: ["cattle"], zones: ["bridge", "bridge"] },
    {
      packs: ["hills"], sky: "highland", horizon: "snow", weather: "mist", fog: [60, 205],
      ground: { verge: ["#6f9f52", "#79a859"], fields: ["#5f9150", "#6e9f55", "#88b160", "#4f8248"], relief: 2.8 },
      trees: ["pine", "deodar", "pine", "apple_tree"], bushes: ["bush", "rock"], far: ["pine", "deodar", "cliff"], crop: null,
      buildings: ["hill_house", "hill_house", "house_c"], gap: [38, 66], stalls: ["chai_stall", "fruit_cart", "stall"], props: ["wall_advert", "school_bus", "cow_rest", "film_poster"], overhead: "bunting", landmark: "cliff",
      signs: [["भूस्खलन क्षेत्र", "LANDSLIDE ZONE"], ["गरम मोमो", "HOT MOMOS"], ["HAIRPIN AHEAD", "HOLD YOUR HAIR"], ["SHARP BEND", "SOFT JELLY"]], stopSign: "PAHADI STOP",
    },
  ),
  green_hills: kit(
    { curves: 1.35, grip: 0.88, mix: { pothole: 1.2, water: 1.6, barrier: 2, traffic: 0.7 }, skins: { water: ["mud", "water"], barrier: ["logs", "rocks", "barrier"], ours: ["jeep", "truck"], oncoming: ["jeep", "car"] }, crossing: ["cattle"], zones: ["bridge", "bridge"] },
    {
      packs: ["hills"], sky: "monsoon", horizon: "ghats", weather: "mist", fog: [60, 200],
      ground: { verge: ["#5fa552", "#69ad58"], fields: ["#4f9a4c", "#5dab52", "#7cbc5a", "#3f8a48"], relief: 2.6 },
      trees: ["bamboo", "tree_round", "bamboo", "pine"], bushes: ["bush", "bush", "rock"], far: ["tree_round", "pine", "bamboo"], crop: null,
      buildings: ["bamboo_house", "bamboo_house", "hill_house"], gap: [38, 66], stalls: ["fruit_cart", "chai_stall", "stall"], props: ["wall_advert", "film_poster", "cow_rest"], overhead: "bunting", landmark: "bamboo_house",
      signs: [["CLOUDS AHEAD", "DRIVE THROUGH"], ["BAMBOO BEND", "JELLY BENDS TOO"], ["HOT TEA", "WET SOCKS"], ["SLOW", "SCENERY AT WORK"]], stopSign: "CHAI STOP",
    },
  ),
  farm: kit(
    { curves: 0.7, spacing: 0.98, mix: { pothole: 0.9, water: 0.7, barrier: 1.6, traffic: 2 }, skins: { barrier: ["hay_spill", "barrier", "roadwork"], ours: ["tractor", "cane_truck", "truck", "tractor"], oncoming: ["truck", "tractor", "car"] }, crossing: ["cattle", "baraat"], zones: ["bridge", "market"] },
    {
      sky: "day", horizon: "plain", fog: [105, 260],
      ground: { verge: ["#8fbd4e", "#98c555"], fields: ["#f5cf2e", "#f2c81f", "#8fc04c", "#f7d640", "#6eaa49"], relief: 0.25 },
      trees: ["tree_tall", "tree_round", "tree_tall"], far: ["tree_round", "haystack", "haystack"], crop: "crop",
      buildings: ["dhaba", "house_a", "dhaba", "shop_row", "haystack"], gap: [44, 74], stalls: ["fruit_cart", "stall", "chai_stall"], props: ["lorry_parked", "cow_rest", "wall_advert", "film_poster", "lorry_parked"],
      signs: [["ਢਾਬਾ", "DHABA 200 m"], ["ਹੌਲੀ ਚਲੋ", "HAULI CHALO"], ["LASSI", "LARGER THAN YOU"], ["TRACTOR XING", "THEY WON'T WAIT"], ["HORN OK PLEASE"]], stopSign: "ਠੰਡਾ · THANDA",
    },
  ),
  planned_city: kit(
    { curves: 0.55, spacing: 0.94, breakers: 0.28, mix: { pothole: 0.5, water: 0.6, barrier: 2, traffic: 2.2 }, skins: { barrier: ["roadwork", "barrier"], ours: ["city_bus", "car", "taxi"], oncoming: ["car", "city_bus"] }, crossing: ["cyclist"], zones: ["roundabout", "roundabout"] },
    {
      packs: ["city"], sky: "day", horizon: "plain", fog: [105, 260],
      ground: { verge: ["#6fb74e", "#79bf57"], fields: ["#74b851", "#7fc05a", "#69ab4b", "#8bc663"], relief: 0.1 },
      road: { tint: "#eef0f6", shoulder: "#cfc9c0", line: "#ffffff" },
      trees: ["tree_round", "tree_round", "tree_tall"], bushes: ["bush"], far: ["tree_round", "modern_block"], crop: null,
      buildings: ["modern_block", "bungalow", "modern_block", "cafe"], gap: [30, 48], stalls: ["cafe", "fruit_cart", "chai_stall"], props: ["street_lamp", "signal", "auto_stand", "school_bus", "street_lamp"], overhead: null, landmark: "portico",
      signs: [["SECTOR 17", "SECTOR JELLY"], ["LANE DRIVING", "IS SANE DRIVING"], ["ROUNDABOUT", "GO ROUND, ABOUT"], ["RIGHT ANGLES", "WOBBLY JELLY"]], stopSign: "COOL STOP",
    },
  ),
  metro: kit(
    { curves: 0.8, spacing: 0.9, breakers: 0.24, mix: { pothole: 1.2, water: 0.7, barrier: 2, traffic: 2.6 }, skins: { barrier: ["roadwork", "barrier", "produce"], ours: ["taxi", "city_bus", "car"], oncoming: ["taxi", "car", "city_bus"] }, crossing: ["cyclist"], zones: ["bridge", "market"] },
    {
      packs: ["city"], sky: "haze", horizon: "city", fog: [80, 225],
      ground: { verge: ["#b9b2a8", "#c2bbb1"], fields: ["#a9b48a", "#b5ab9d", "#c4b8a6", "#9aa77f"], relief: 0.1 },
      road: { tint: "#e9e6ee", shoulder: "#a9a3a0", line: "#ffffff" },
      trees: ["tree_round", "tree_tall"], bushes: ["bush"], far: ["tower_a", "tower_b", "tower_a", "tower_b"], crop: null,
      buildings: ["shop_row", "tower_a", "shop_row", "tower_b", "house_b"], gap: [20, 32], stalls: ["stall", "chai_stall", "fruit_cart"], props: ["street_lamp", "auto_stand", "film_poster", "signal", "wall_advert"], overhead: "bunting", landmark: "arch_gate",
      signs: [["HORN NOT OK", "PLEASE"], ["5 MINUTES AWAY", "SINCE 2009"], ["NO PARKING", "NO JELLY"], ["FLYOVER", "SOON-ISH"]], stopSign: "CITY COOLER",
    },
  ),
  coast: kit(
    { curves: 1, grip: 0.95, mix: { pothole: 1, water: 1.4, barrier: 1.8, traffic: 1 }, skins: { barrier: ["boat_trolley", "coconuts", "barrier"], ours: ["car", "jeep", "city_bus"], oncoming: ["car", "tourist_bus"] }, crossing: ["cyclist"], zones: ["bridge", "market"] },
    {
      packs: ["south"], sky: "coast", horizon: "sea", fog: [100, 260],
      ground: { verge: ["#7dbb57", "#e8cf97"], fields: ["#84c05b", "#e9d29b", "#76b254", "#efdaa8"], relief: 0.3 }, water: { side: -1, kind: "sea" },
      trees: ["coconut", "coconut", "palm"], bushes: ["bush", "banana_plant"], far: ["coconut", "palm"], crop: null,
      buildings: ["house_c", "house_b", "kerala_house"], gap: [40, 70], stalls: ["fruit_cart", "stall", "chai_stall"], props: ["fishing_boat", "wall_advert", "film_poster", "fishing_boat"], overhead: "bunting", landmark: "lighthouse",
      signs: [["SEA ON YOUR LEFT", "JELLY ON TOP"], ["BEACH 100 m", "TRAFFIC 99 m"], ["SUSEGAD", "NO RUSH"], ["FRESH COCONUT", "OLD SCOOTER"]], stopSign: "BEACH COOLER",
    },
  ),
  backwater: kit(
    { curves: 1.2, grip: 0.76, mix: { pothole: 1, water: 2.4, barrier: 1.6, traffic: 0.9 }, skins: { water: ["water"], barrier: ["coconuts", "boat_trolley", "barrier"], ours: ["city_bus", "car", "jeep"], oncoming: ["city_bus", "car"] }, crossing: ["cyclist"], zones: ["bridge", "bridge"] },
    {
      packs: ["south"], sky: "monsoon", horizon: "ghats", weather: "rain", fog: [65, 205],
      ground: { verge: ["#4fae4b", "#59b753"], fields: ["#46a448", "#58b450", "#6fc05a", "#3c9441"], relief: 0.2 }, water: { side: 0, kind: "canal" },
      trees: ["coconut", "coconut", "areca", "banana_plant"], bushes: ["banana_plant", "bush"], far: ["coconut", "coconut"], crop: null,
      buildings: ["kerala_house", "kerala_house", "shop_row"], gap: [38, 64], stalls: ["fruit_cart", "chai_stall", "stall"], props: ["fishing_boat", "wall_advert", "film_poster"], overhead: null, landmark: "houseboat",
      signs: [["ചായ", "CHAYA 200 m"], ["പതുക്കെ", "PATHUKKE! SLOW"], ["RAIN", "WITH EXTRA RAIN"], ["BANANA CHIPS", "NO DIPS"]], stopSign: "നാരങ്ങ · COOL STOP",
    },
  ),
  south_plain: kit(
    { curves: 0.9, mix: { pothole: 1, water: 0.8, barrier: 1.8, traffic: 1.6 }, skins: { barrier: ["coconuts", "barrier", "roadwork"], ours: ["city_bus", "truck", "bullock_cart"], oncoming: ["city_bus", "car", "truck"] }, crossing: ["cattle"], zones: ["market", "bridge"] },
    {
      packs: ["south"], sky: "coast", horizon: "ghats", fog: [95, 245],
      ground: { verge: ["#a9b84f", "#b3c158"], fields: ["#7fb04a", "#cf8a55", "#96bd52", "#d99c62", "#6aa246"], relief: 0.5 },
      trees: ["coconut", "palm", "tree_round"], bushes: ["bush", "banana_plant"], far: ["coconut", "palm"], crop: null,
      buildings: ["tamil_house", "tamil_house", "shop_row"], gap: [36, 60], stalls: ["stall", "chai_stall", "fruit_cart"], props: ["film_poster", "wall_advert", "cow_rest", "film_poster"], overhead: "bunting", landmark: "gateway_tower",
      signs: [["காபி", "FILTER KAAPI"], ["மெதுவாக", "MEDHUVAAGA! SLOW"], ["இட்லி தோசை", "IDLI DOSA"], ["MEALS READY", "DRIVER IS NOT"]], stopSign: "ஜில் · JIL STOP",
    },
  ),
  plateau: kit(
    { curves: 0.95, mix: { pothole: 1.3, water: 0.8, barrier: 2, traffic: 1.2 }, skins: { barrier: ["rocks", "barrier", "hay_spill"], ours: ["truck", "tractor", "bullock_cart"], oncoming: ["truck", "car"] }, crossing: ["cattle"] },
    {
      sky: "day", horizon: "hills", fog: [95, 245],
      ground: { verge: ["#a7ad54", "#b1b65d"], fields: ["#c98a55", "#93a84c", "#b8763f", "#d6b25a", "#7f9c48"], relief: 1.1 },
      far: ["tree_round", "rock", "haystack"], buildings: ["house_a", "house_c", "dhaba", "shop_row"], landmark: "rail_crossing",
    },
  ),
  river_plain: kit(
    { curves: 0.8, mix: { pothole: 1.4, water: 1.2, barrier: 1.7, traffic: 1.5 }, skins: { barrier: ["hay_spill", "produce", "barrier"], ours: ["bullock_cart", "truck", "milk_van", "tractor"], oncoming: ["car", "truck", "milk_van"] }, crossing: ["cattle"], zones: ["bridge", "market"] },
    { packs: ["city"], sky: "haze", horizon: "plain", ground: { verge: ["#8dba55", "#97c25d"], fields: ["#79b04d", "#a2c35d", "#e4c24d", "#679f48"], relief: 0.2 }, water: { side: 1, kind: "canal" }, far: ["tree_round", "palm", "haystack"], landmark: "ghat_steps" },
  ),
  forest: kit(
    { curves: 1.1, mix: { pothole: 1.4, water: 1.2, barrier: 2.2, traffic: 0.9 }, skins: { water: ["mud"], barrier: ["logs", "rocks", "barrier"], ours: ["truck", "jeep"], oncoming: ["truck", "jeep"] }, crossing: ["cattle"], zones: ["bridge", "bridge"] },
    {
      sky: "highland", horizon: "ghats", weather: "mist", fog: [65, 210],
      ground: { verge: ["#5f9c4a", "#69a552"], fields: ["#4c8a42", "#5b9a49", "#b5764a", "#3f7c3d"], relief: 1.6 },
      trees: ["tree_round", "tree_round", "tree_tall", "tree_round"], far: ["tree_round", "tree_tall", "tree_round"], crop: null, buildings: ["house_a", "house_c", "haystack"], gap: [58, 95],
      signs: [["जंगल आगे", "FOREST AHEAD"], ["QUIET PLEASE", "TREES ASLEEP"], ["HOT CHAI", "COOL SHADE"], ["LEAVES FALLING", "JELLY NOT"]],
    },
  ),
  island: kit(
    { curves: 1.1, spacing: 1.05, grip: 0.9, mix: { pothole: 0.9, water: 1.8, barrier: 1.8, traffic: 0.5 }, skins: { barrier: ["coconuts", "boat_trolley", "logs"], ours: ["jeep", "car"], oncoming: ["jeep", "car"] }, crossing: ["cyclist"], zones: ["bridge", "bridge"] },
    {
      packs: ["south"], sky: "coast", horizon: "sea", fog: [110, 280],
      ground: { verge: ["#efdca6", "#f4e4b4"], fields: ["#6fbf5c", "#f3e2b0", "#59ad52"], relief: 0.15 }, water: { side: 0, kind: "sea" },
      trees: ["coconut", "coconut", "coconut", "palm"], bushes: ["bush", "banana_plant"], far: ["coconut"], crop: null, buildings: ["house_b", "house_c"], gap: [56, 90], stalls: ["fruit_cart", "stall"], props: ["fishing_boat", "fishing_boat", "film_poster"], overhead: "bunting", landmark: "lighthouse",
      signs: [["ISLAND TIME", "NO CLOCKS"], ["TURTLES", "OVERTAKE HERE"], ["MIND THE COCONUT", "ABOVE YOU"], ["LAST CHAI", "BEFORE THE SEA"]], stopSign: "ISLAND COOLER",
    },
  ),
  tea: kit(
    { curves: 1.4, grip: 0.85, mix: { pothole: 1, water: 1.6, barrier: 1.9, traffic: 0.9 }, skins: { water: ["mud", "water"], barrier: ["rocks", "logs", "barrier"], ours: ["jeep", "city_bus", "truck"], oncoming: ["tourist_bus", "jeep"] }, crossing: ["cyclist"], zones: ["bridge", "bridge"] },
    {
      packs: ["south", "hills"], sky: "monsoon", horizon: "ghats", weather: "mist", fog: [55, 195],
      ground: { verge: ["#57a84c", "#61b154"], fields: ["#3f9447", "#4da34c", "#5fb053", "#378a42"], relief: 2.4 },
      trees: ["areca", "tree_tall", "tree_round"], bushes: ["bush"], far: ["tree_round", "tree_tall"], crop: "tea_row", buildings: ["house_b", "hill_house", "kerala_house"], gap: [48, 80], stalls: ["chai_stall", "fruit_cart"], props: ["wall_advert", "film_poster"], overhead: null, landmark: "cliff",
      signs: [["TEA ON THE LEFT", "TEA ON THE RIGHT"], ["FOG AHEAD", "PROBABLY"], ["SIP SLOWLY", "DRIVE SLOWER"]], stopSign: "TEA STOP",
    },
  ),
};
