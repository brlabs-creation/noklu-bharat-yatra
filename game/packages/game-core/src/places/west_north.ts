import type { StateEntry } from "./types";

export const WEST_NORTH: readonly StateEntry[] = [
  {
    id: "rajasthan", name: "Rajasthan", kind: "state", kit: "desert", difficulty: 2,
    blurb: "Golden dunes, carved havelis and camels that never use indicators.", terrain: "Thar desert, dunes and old walled towns", climate: "Hot and dry, with blowing sand",
    features: ["Havelis and fort walls", "Camel carts", "Chai under a khejri tree"], obstacles: ["Sand drifts", "Crossing camels", "Dust in the air"], treat: { name: "Kulfi", model: "kulfi" },
    cities: [
      { id: "jaipur", name: "Jaipur", lat: 26.91, lon: 75.79, blurb: "The Pink City: narrow heritage streets, bazaars and a palace front full of windows.", landmarkName: "A pink palace front, inspired by Hawa Mahal", climate: "Warm and dusty",
        road: { curves: 0.95, spacing: 0.95, skins: { ours: ["camel_cart", "taxi", "tourist_bus"] }, zones: ["market", "market"] },
        scenery: { packs: ["desert", "city"], landmark: "palace_front", weather: "clear", horizon: "hills", fog: [85, 230], buildings: ["haveli", "shop_row", "sandstone_house", "haveli", "chhatri"], gap: [22, 36], ground: { verge: ["#e2a98a", "#e8b394"], fields: ["#d9a47e", "#b9b765", "#e0b189"], relief: 0.8 }, props: ["auto_stand", "camel_sit", "wall_advert", "film_poster", "street_lamp"] },
        mission: { name: "Pink City Dash", text: "Squeeze through 2 bazaars without losing the wobble.", kind: "steady", target: 2 } },
      { id: "jaisalmer", name: "Jaisalmer", lat: 26.92, lon: 70.91, blurb: "Deep Thar: big dunes, sand on the road and a golden fort on the horizon.", landmarkName: "A golden sandstone fort wall", difficulty: 3, road: { mix: { water: 2.2 } }, scenery: { landmark: "fort_wall", fog: [55, 180] },
        mission: { name: "Desert Jelly", text: "Save 6 kulfis from melting.", kind: "specials", target: 6 } },
      { id: "jodhpur", name: "Jodhpur", lat: 26.24, lon: 73.02, blurb: "Blue houses under a huge hill fort.", landmarkName: "A hill fort above blue houses", scenery: { landmark: "fort_wall", buildings: ["house_b", "haveli", "house_b", "chhatri"], weather: "clear", fog: [85, 235] },
        mission: { name: "Camel Diplomacy", text: "Let 2 camels cross without a scratch.", kind: "dodges", skin: "camel", target: 2 } },
      { id: "udaipur", name: "Udaipur", lat: 24.58, lon: 73.68, blurb: "Lakes, white palaces and gentle hills.", landmarkName: "A white lakeside palace", terrain: "Lakes between the Aravalli hills", climate: "Warm and clear", difficulty: 1,
        road: { curves: 1.15, mix: { water: 0.8 }, skins: { water: ["water"], ours: ["tourist_bus", "jeep", "camel_cart"] }, crossing: ["cattle"] },
        scenery: { packs: ["desert", "city"], landmark: "palace_domes", horizon: "hills", weather: "clear", fog: [100, 250], water: { side: -1, kind: "lake" }, ground: { verge: ["#c9bd6a", "#d2c674"], fields: ["#b9b15c", "#d0b46c", "#a3a653"], relief: 1.4 }, trees: ["tree_round", "khejri", "palm"], far: ["tree_round", "khejri"] },
        mission: { name: "Lakeside Ballet", text: "Land 5 perfect bounces by the water.", kind: "bounces", target: 5 } },
      { id: "bikaner", name: "Bikaner", lat: 28.02, lon: 73.31, blurb: "Snack country, with more camels than cars.", landmarkName: "Red sandstone pavilions", scenery: { landmark: "chhatri" }, treat: { name: "Jalebi", model: "jalebi" },
        mission: { name: "Snack Run", text: "Stop at 2 of the 3 roadside stalls.", kind: "stops", target: 2 } },
    ],
  },
  {
    id: "gujarat", name: "Gujarat", kind: "state", kit: "plateau", difficulty: 2,
    blurb: "Busy bazaars, a long coast and a desert made of salt.", terrain: "Dry plains, coast and salt flats", climate: "Hot and dry", features: ["White salt flats", "Round bhunga huts", "Farsan stalls"], obstacles: ["Crusty salt patches", "Decorated trucks", "Camel carts"], treat: { name: "Dhokla", model: "dhokla" },
    scenery: { packs: ["desert"], signs: [["ધીમે ચલો", "DHIME CHALO"], ["ચા", "CHA 300 m"], ["FARSAN", "BY THE KILO"], ["KEM CHHO?", "WOBBLY, THANKS"]], stopSign: "ઠંડું · THANDU" },
    cities: [
      { id: "ahmedabad", name: "Ahmedabad", lat: 23.02, lon: 72.57, blurb: "Old pols, new flyovers and a river between them.", landmarkName: "A bridge over the river", kit: "metro", scenery: { landmark: "clock_tower", packs: ["city", "desert"], water: { side: 1, kind: "canal" }, buildings: ["haveli", "shop_row", "tower_a", "shop_row"], sky: "day" }, mission: { name: "Farsan Express", text: "Collect 7 dhoklas while they are warm.", kind: "specials", target: 7 } },
      { id: "surat", name: "Surat", lat: 21.17, lon: 72.83, blurb: "Cloth markets where every truck is in a hurry.", landmarkName: "Rows of cloth market towers", kit: "metro", scenery: { landmark: "tower_a", sky: "coast" }, mission: { name: "Textile Traffic", text: "Pass 4 vehicles closely, but not too closely.", kind: "close_calls", target: 4 } },
      { id: "vadodara", name: "Vadodara", lat: 22.31, lon: 73.18, blurb: "Banyan trees and a palace the size of a village.", landmarkName: "A long palace with domes", scenery: { landmark: "palace_domes", packs: ["city", "desert"] }, mission: { name: "Royal Manners", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "bhuj", name: "Bhuj", lat: 23.24, lon: 69.67, blurb: "Embroidered villages at the edge of the salt.", landmarkName: "Round bhunga huts", kit: "salt", scenery: { landmark: "bhunga", sky: "desert" }, mission: { name: "Mirror Work", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "rann-of-kutch", name: "Rann of Kutch", lat: 23.83, lon: 69.83, blurb: "White salt to the end of the world.", landmarkName: "Windmills over white salt", kit: "salt", difficulty: 1, scenery: { landmark: "windmill" }, mission: { name: "White Desert Drift", text: "Slide past 2 camels.", kind: "dodges", skin: "camel", target: 2 } },
    ],
  },
  {
    id: "punjab", name: "Punjab", kind: "state", kit: "farm", difficulty: 2,
    blurb: "Mustard fields, tractors and dhabas you can hear before you see.", terrain: "Flat farmland and canals", climate: "Sunny with a breeze", features: ["Yellow mustard fields", "Decorated trucks", "Highway dhabas"], obstacles: ["Tractors joining the road", "A wedding on the move", "Fallen hay"], treat: { name: "Lassi", model: "lassi" },
    cities: [
      { id: "amritsar", name: "Amritsar", lat: 31.63, lon: 74.87, blurb: "Dhabas, old-city lanes and hot kulchas.", landmarkName: "An old brick clock tower", scenery: { packs: ["city"], landmark: "clock_tower", buildings: ["dhaba", "shop_row", "dhaba", "house_a"], gap: [28, 48] }, mission: { name: "Dhaba Hopper", text: "Pull in at 2 of the 3 dhaba stalls.", kind: "stops", target: 2 } },
      { id: "ludhiana", name: "Ludhiana", lat: 30.9, lon: 75.86, blurb: "Trucks, bicycles and more trucks.", landmarkName: "The truckers' dhaba", scenery: { landmark: "lorry_parked", props: ["lorry_parked", "lorry_parked", "wall_advert", "film_poster"] }, road: { crossing: ["cyclist"], mix: { traffic: 2.6 } }, mission: { name: "Truck Tango", text: "Slip past 4 blockers closely.", kind: "close_calls", target: 4 } },
      { id: "jalandhar", name: "Jalandhar", lat: 31.33, lon: 75.58, blurb: "Sports shops and wedding bands on one road.", landmarkName: "A stadium of straw bales", scenery: { landmark: "haystack" }, road: { crossing: ["baraat"] }, mission: { name: "Baraat Ahead", text: "Get around 2 wedding bands politely.", kind: "dodges", skin: "baraat", target: 2 } },
      { id: "patiala", name: "Patiala", lat: 30.34, lon: 76.39, blurb: "Everything here is large. Especially the lassi.", landmarkName: "A grand old palace", scenery: { packs: ["city"], landmark: "palace_domes" }, mission: { name: "Patiala Glass", text: "Collect 7 lassis.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "chandigarh", name: "Chandigarh", kind: "ut", kit: "planned_city", difficulty: 1,
    blurb: "A city drawn with a ruler, then full of roundabouts.", terrain: "Wide sector roads and green belts", climate: "Clear and mild", features: ["Numbered sectors", "Modernist concrete", "Tree-lined boulevards"], obstacles: ["Roundabouts", "City buses", "Cyclists crossing"], treat: { name: "Lime soda", model: "lime_soda" },
    cities: [
      { id: "chandigarh", name: "Chandigarh", lat: 30.73, lon: 76.78, landmarkName: "A concrete canopy, inspired by the Capitol Complex", scenery: { landmark: "portico" },
        mission: [{ name: "Roundabout Master", text: "Take both roundabouts without a wobble.", kind: "steady", target: 2 }, { name: "Sector Safari", text: "Let 2 cyclists cross safely.", kind: "dodges", skin: "cyclist", target: 2 }] },
      { id: "sukhna-lake", name: "Sukhna Lake", lat: 30.742, lon: 76.818, blurb: "Morning walkers, rowing boats and rose gardens.", terrain: "Lakeside promenade", landmarkName: "The lake promenade", scenery: { landmark: "fishing_boat", packs: ["city", "south"], water: { side: 1, kind: "lake" }, buildings: ["cafe", "bungalow", "modern_block"], horizon: "hills" }, mission: { name: "Lake Lap", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
    ],
  },
  {
    id: "himachal-pradesh", name: "Himachal Pradesh", kind: "state", kit: "pine_hills", difficulty: 3,
    blurb: "Hairpins, pine forests and momos at every bend.", terrain: "Himalayan slopes and river valleys", climate: "Cool, with mist", features: ["Slate-roofed houses", "Apple orchards", "Wooden bridges"], obstacles: ["Hairpin bends", "Fallen rocks", "Fog"], treat: { name: "Apple", model: "apple" },
    cities: [
      { id: "shimla", name: "Shimla", lat: 31.1, lon: 77.17, blurb: "Hill-station houses stacked like boxes.", landmarkName: "Old hill-station arcades", scenery: { packs: ["hills", "city"], landmark: "colonial_block", buildings: ["hill_house", "hill_house", "colonial_block"], gap: [26, 46] }, mission: { name: "Toy Town Turns", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
      { id: "manali", name: "Manali", lat: 32.24, lon: 77.19, blurb: "Snow peaks above, river below, jeeps everywhere.", landmarkName: "Snow peaks over a wooden lodge", scenery: { landmark: "chalet", weather: "snow", bushes: ["snow_mound", "bush", "rock"] }, road: { grip: 0.78, skins: { water: ["ice", "mud"] } }, mission: { name: "Apple Rescue", text: "Collect 7 apples.", kind: "specials", target: 7 } },
      { id: "dharamshala", name: "Dharamshala", lat: 32.22, lon: 76.32, blurb: "Tea gardens under a wall of mountains.", landmarkName: "A cricket ground with a view", scenery: { landmark: "bunting", crop: "tea_row", packs: ["hills", "south"] }, treat: { name: "Momos", model: "momo" }, mission: { name: "Momo Mission", text: "Collect 7 momos.", kind: "specials", target: 7 } },
      { id: "kasol", name: "Kasol", lat: 32.01, lon: 77.31, blurb: "Riverside pines and backpackers.", landmarkName: "A wooden riverside café", scenery: { landmark: "hill_house", water: { side: 1, kind: "canal" } }, mission: { name: "River Bounce", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "spiti", name: "Spiti", lat: 32.25, lon: 78.03, blurb: "Cold desert, thin air, huge sky.", kit: "cold_desert", terrain: "High cold desert", climate: "Cold and very clear", landmarkName: "White houses on a cliff", scenery: { landmark: "stone_house" }, mission: { name: "Yak Attack", text: "Give way to 2 yaks.", kind: "dodges", skin: "yak", target: 2 } },
    ],
  },
  {
    id: "jammu-and-kashmir", name: "Jammu and Kashmir", kind: "ut", kit: "snow", difficulty: 3,
    blurb: "Snowy meadows, wooden villages and hot kahwa.", terrain: "Snow mountains and the Kashmir valley", climate: "Snowfall", features: ["Deodar and pine forests", "Shikaras on the lake", "Kahwa stalls"], obstacles: ["Ice on the road", "Snow piles", "Rockfall"], treat: { name: "Saffron flower", model: "saffron" },
    cities: [
      { id: "srinagar", name: "Srinagar", lat: 34.08, lon: 74.8, blurb: "Shikaras, houseboats and a slippery lakeside road.", landmarkName: "Painted shikaras on the lake", scenery: { landmark: "shikara", water: { side: -1, kind: "lake" }, packs: ["hills", "south"] }, mission: { name: "Jelly on Ice", text: "Land 4 perfect bounces on the icy road.", kind: "bounces", target: 4 } },
      { id: "gulmarg", name: "Gulmarg", lat: 34.05, lon: 74.38, blurb: "A white bowl of snow.", landmarkName: "Snowed-in ski chalets", scenery: { landmark: "chalet" }, road: { grip: 0.55 }, mission: { name: "Snow Slalom", text: "Slip past 4 blockers closely.", kind: "close_calls", target: 4 } },
      { id: "pahalgam", name: "Pahalgam", lat: 34.01, lon: 75.19, blurb: "Pine valleys along a cold river.", landmarkName: "A river through the pines", scenery: { landmark: "deodar", water: { side: 1, kind: "canal" } }, mission: { name: "Bridge Whisperer", text: "Cross both wooden bridges without a wobble.", kind: "steady", target: 2 } },
      { id: "sonamarg", name: "Sonamarg", lat: 34.3, lon: 75.29, blurb: "The last meadow before the high pass.", landmarkName: "A rock wall under snow", scenery: { landmark: "cliff", fog: [55, 185] }, mission: { name: "Kahwa Run", text: "Stop at 2 of the 3 kahwa stalls.", kind: "stops", target: 2 } },
      { id: "jammu", name: "Jammu", lat: 32.73, lon: 74.86, blurb: "Warm foothills before the climb.", kit: "pine_hills", difficulty: 2, terrain: "Foothills", climate: "Mild", landmarkName: "A riverside fort", scenery: { landmark: "fort_wall", packs: ["hills", "desert"], weather: "clear" }, mission: { name: "Foothill Feast", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
    ],
  },
  {
    id: "ladakh", name: "Ladakh", kind: "ut", kit: "cold_desert", difficulty: 3,
    blurb: "The road to the sky. Please breathe slowly.", terrain: "High mountain desert", climate: "Cold, dry and bright", features: ["White flat-roofed houses", "Bare brown mountains", "Strings of bright flags"], obstacles: ["Yaks", "Fallen rocks", "Icy patches"], treat: { name: "Hot momo", model: "momo" },
    cities: [
      { id: "leh", name: "Leh", lat: 34.16, lon: 77.58, landmarkName: "White houses under bare mountains", scenery: { landmark: "stone_house" }, mission: { name: "High Pass", text: "Give way to 2 yaks.", kind: "dodges", skin: "yak", target: 2 } },
      { id: "kargil", name: "Kargil", lat: 34.56, lon: 76.13, blurb: "Apricot valleys between dry peaks.", landmarkName: "A river gorge", scenery: { landmark: "cliff", water: { side: 1, kind: "canal" }, trees: ["tree_tall", "apple_tree", "rock"] }, mission: { name: "Thin Air", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
    ],
  },
  {
    id: "uttarakhand", name: "Uttarakhand", kind: "state", kit: "pine_hills", difficulty: 3,
    blurb: "River valleys, forest rest houses and very patient bus drivers.", terrain: "Himalayan foothills and gorges", climate: "Cool, with mist", features: ["Deep river gorges", "Oak and pine forest", "Hill buses"], obstacles: ["Landslide rocks", "Sharp bends", "Mist"], treat: { name: "Hot chai", model: "chai" },
    cities: [
      { id: "dehradun", name: "Dehradun", lat: 30.32, lon: 78.03, difficulty: 2, blurb: "Valley town with a clock tower in the middle.", landmarkName: "A six-sided clock tower", scenery: { landmark: "clock_tower", packs: ["hills", "city"], weather: "clear" }, mission: { name: "Valley Vroom", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
      { id: "nainital", name: "Nainital", lat: 29.38, lon: 79.46, blurb: "A lake in a bowl of hills.", landmarkName: "Rowing boats on the lake", scenery: { landmark: "shikara", water: { side: -1, kind: "lake" } }, mission: { name: "Lake Loop", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "rishikesh", name: "Rishikesh", lat: 30.09, lon: 78.27, blurb: "White water below, a hanging bridge above.", landmarkName: "A steel bridge over the river", scenery: { landmark: "truss_bridge", packs: ["hills", "city"], water: { side: 1, kind: "canal" } }, mission: { name: "Bridge Balance", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
    ],
  },
  {
    id: "haryana", name: "Haryana", kind: "state", kit: "farm", difficulty: 2,
    blurb: "Straight roads, strong milk and stronger opinions.", terrain: "Flat farmland and new towers", climate: "Sunny", features: ["Dairy vans", "Wheat fields", "Glass towers near Delhi"], obstacles: ["Milk vans", "Crossing cattle", "Road works"], treat: { name: "Lassi", model: "lassi" },
    road: { skins: { ours: ["milk_van", "tractor", "truck"], oncoming: ["milk_van", "car", "truck"] }, crossing: ["cattle"] },
    scenery: { ground: { fields: ["#e4c24d", "#8fc04c", "#d9b843", "#7fb14b"] }, signs: [["ढाबा", "DHABA 200 m"], ["RAM RAM", "SLOWLY SLOWLY"], ["MILK", "STRAIGHT FROM TRAFFIC"], ["BUFFALO XING"]], stopSign: "ठंडा · THANDA" },
    cities: [
      { id: "gurugram", name: "Gurugram", lat: 28.46, lon: 77.03, blurb: "Glass towers and a permanent traffic jam.", kit: "metro", landmarkName: "Glass office towers", scenery: { landmark: "tower_b" }, mission: { name: "Late for Work", text: "Pass 4 blockers closely.", kind: "close_calls", target: 4 } },
      { id: "karnal", name: "Karnal", lat: 29.69, lon: 76.99, blurb: "Rice fields, dairies and highway dhabas.", landmarkName: "The highway dhaba", scenery: { landmark: "dhaba" }, mission: { name: "Milk Round", text: "Stop at 2 of the 3 roadside stalls.", kind: "stops", target: 2 } },
      { id: "kurukshetra", name: "Kurukshetra", lat: 29.97, lon: 76.85, blurb: "Wide fields and wide roads.", landmarkName: "A water tank with steps", scenery: { landmark: "ghat_steps", packs: ["city"] }, mission: { name: "Cattle Class", text: "Let 2 cows cross.", kind: "dodges", skin: "cattle", target: 2 } },
    ],
  },
  {
    id: "delhi", name: "Delhi", kind: "ut", kit: "metro", difficulty: 3,
    blurb: "Monuments, metro pillars and a horn for every feeling.", terrain: "Big city", climate: "Hazy", features: ["Sandstone monuments", "Metro overhead", "Street food"], obstacles: ["Buses", "Barricades", "Cyclists crossing"], treat: { name: "Samosa", model: "samosa" },
    cities: [
      { id: "new-delhi", name: "New Delhi", lat: 28.61, lon: 77.21, blurb: "Broad avenues, roundabouts and a great arch.", landmarkName: "A tall memorial arch, inspired by India Gate", road: { zones: ["roundabout", "roundabout"], curves: 0.6 }, scenery: { landmark: "arch_gate", buildings: ["bungalow", "colonial_block", "modern_block"], trees: ["tree_round", "tree_round"], ground: { verge: ["#79b356", "#83bc5f"], fields: ["#7db45a", "#88bd63"] } }, mission: { name: "Diplomatic Loop", text: "Take both roundabouts without a wobble.", kind: "steady", target: 2 } },
      { id: "old-delhi", name: "Old Delhi", lat: 28.656, lon: 77.23, blurb: "The narrowest shortcut in the capital.", landmarkName: "Red fort walls", scenery: { landmark: "fort_wall", packs: ["city", "desert"], buildings: ["shop_row", "haveli", "shop_row"], gap: [17, 26] }, mission: { name: "Samosa Sprint", text: "Collect 7 samosas.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "uttar-pradesh", name: "Uttar Pradesh", kind: "state", kit: "river_plain", difficulty: 2,
    blurb: "River steps, garden tombs and a sweet shop in between.", terrain: "The Ganga plain", climate: "Warm and hazy", features: ["River ghats", "Mughal gardens", "Sweet shops"], obstacles: ["Bullock carts", "Crossing cattle", "Potholes"], treat: { name: "Laddoo", model: "laddoo" },
    cities: [
      { id: "lucknow", name: "Lucknow", lat: 26.85, lon: 80.95, blurb: "After you. No, after you.", landmarkName: "A grand old gateway", scenery: { landmark: "arch_gate", buildings: ["shop_row", "colonial_block", "house_a"], gap: [28, 48], water: null }, mission: { name: "Pehle Aap", text: "Pass 4 blockers closely and politely.", kind: "close_calls", target: 4 } },
      { id: "varanasi", name: "Varanasi", lat: 25.32, lon: 82.97, blurb: "Boats, broad river steps and tiny lanes.", landmarkName: "River steps and boats", scenery: { landmark: "ghat_steps", sky: "evening" }, mission: { name: "Riverside Roll", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "agra", name: "Agra", lat: 27.18, lon: 78.01, blurb: "White marble, green gardens and petha.", landmarkName: "A white garden monument", scenery: { landmark: "stepped_tomb" }, mission: { name: "Marble Manners", text: "Collect 7 laddoos.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "madhya-pradesh", name: "Madhya Pradesh", kind: "state", kit: "forest", difficulty: 2,
    blurb: "The green middle of the map.", terrain: "Teak forest and plateau", climate: "Warm, with forest mist", features: ["Teak forests", "Hill forts", "Poha at sunrise"], obstacles: ["Fallen logs", "Muddy patches", "Crossing cattle"], treat: { name: "Corn on the cob", model: "corn" },
    cities: [
      { id: "bhopal", name: "Bhopal", lat: 23.26, lon: 77.41, blurb: "A city around two lakes.", landmarkName: "The upper lake", scenery: { landmark: "fishing_boat", packs: ["south"], water: { side: 1, kind: "lake" }, weather: "clear", fog: [95, 245] }, mission: { name: "Lake City Lap", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "indore", name: "Indore", lat: 22.72, lon: 75.86, blurb: "The night food street, but in daylight.", kit: "plateau", landmarkName: "A seven-storey wooden palace front", scenery: { packs: ["desert", "city"], landmark: "haveli", buildings: ["shop_row", "house_c", "shop_row"], gap: [26, 42] }, treat: { name: "Jalebi", model: "jalebi" }, mission: { name: "Sarafa Snacks", text: "Collect 7 jalebis.", kind: "specials", target: 7 } },
      { id: "gwalior", name: "Gwalior", lat: 26.22, lon: 78.18, blurb: "One long hill, one long fort.", kit: "plateau", landmarkName: "A fort along the hill", scenery: { packs: ["desert"], landmark: "fort_wall" }, mission: { name: "Fort Run", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
    ],
  },
  {
    id: "chhattisgarh", name: "Chhattisgarh", kind: "state", kit: "forest", difficulty: 2,
    blurb: "Deep forest, wide waterfalls and quiet villages.", terrain: "Sal forest and rice fields", climate: "Humid, with mist", features: ["Sal forests", "Waterfalls", "Rice fields"], obstacles: ["Logs", "Mud", "Crossing cattle"], treat: { name: "Mango", model: "mango" },
    cities: [
      { id: "raipur", name: "Raipur", lat: 21.25, lon: 81.63, blurb: "Rice fields and steel trucks.", kit: "plateau", landmarkName: "A lake in the old town", scenery: { landmark: "rail_crossing", water: { side: 1, kind: "lake" } }, mission: { name: "Rice Bowl Roll", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
      { id: "jagdalpur", name: "Jagdalpur", lat: 19.07, lon: 82.03, blurb: "Forest roads near a horseshoe of falling water.", landmarkName: "Cliffs near the falls", scenery: { landmark: "cliff", packs: ["hills"], water: { side: -1, kind: "canal" } }, mission: { name: "Waterfall Wobble", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
    ],
  },
];
