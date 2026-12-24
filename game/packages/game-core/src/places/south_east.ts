import type { StateEntry } from "./types";

export const SOUTH_EAST: readonly StateEntry[] = [
  {
    id: "maharashtra", name: "Maharashtra", kind: "state", kit: "metro", difficulty: 3,
    blurb: "Local trains, black-and-yellow taxis and vada pav.", terrain: "Big cities, ghats and the Konkan coast", climate: "Warm and humid", features: ["Local trains overhead", "Black-and-yellow taxis", "Vada pav stalls"], obstacles: ["Taxis changing lanes", "Road works", "Buses"], treat: { name: "Vada pav", model: "vada_pav" },
    scenery: { signs: [["वडा पाव", "VADA PAV"], ["हळू चला", "HALU CHALA"], ["NEXT STATION", "WOBBLE ROAD"], ["TAXI!", "NOT YOU"]], stopSign: "थंड · THANDA" },
    cities: [
      { id: "mumbai", name: "Mumbai", lat: 19.08, lon: 72.88, blurb: "Sea on one side, trains on the other, taxis on top of you.", landmarkName: "A seafront arch, inspired by the Gateway of India", road: { spacing: 0.86 }, scenery: { landmark: "arch_gate", water: { side: -1, kind: "sea" }, props: ["street_lamp", "viaduct", "auto_stand", "film_poster", "viaduct"], sky: "coast" },
        mission: [{ name: "Local Rush", text: "Pass 5 blockers closely.", kind: "close_calls", target: 5 }, { name: "Vada Pav Run", text: "Collect 7 vada pavs.", kind: "specials", target: 7 }] },
      { id: "pune", name: "Pune", lat: 18.52, lon: 73.86, blurb: "Scooters, students and very strong opinions about lunch time.", difficulty: 2, landmarkName: "Old fort gates", scenery: { packs: ["city", "desert"], landmark: "fort_wall", horizon: "hills", sky: "day", buildings: ["shop_row", "house_c", "tower_a", "shop_row"] }, mission: { name: "One to Four Nap", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "ratnagiri", name: "Ratnagiri", lat: 16.99, lon: 73.31, blurb: "The Konkan coast, where mangoes have right of way.", kit: "coast", difficulty: 2, landmarkName: "A lighthouse over the Konkan sea", terrain: "Konkan coast", treat: { name: "Mango", model: "mango" }, scenery: { landmark: "lighthouse" }, mission: { name: "Mango Express", text: "Collect 7 mangoes.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "goa", name: "Goa", kind: "state", kit: "coast", difficulty: 1,
    blurb: "No hurry. The beach is not going anywhere.", terrain: "Beaches and palm groves", climate: "Sea breeze", features: ["Beach shacks", "Bright bungalows", "Coconut palms"], obstacles: ["Boat trolleys", "Spilled coconuts", "Wet sand"], treat: { name: "Cashew", model: "cashew" }, road: { skins: { water: ["sand_drift", "water"] } },
    cities: [
      { id: "panaji", name: "Panaji", lat: 15.49, lon: 73.83, landmarkName: "Bright riverside houses", scenery: { landmark: "bungalow", packs: ["south", "city"], buildings: ["bungalow", "house_b", "house_c", "cafe"] }, mission: { name: "Susegad Cruise", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "margao", name: "Margao", lat: 15.28, lon: 73.96, blurb: "Market town between palms and beaches.", landmarkName: "Boats pulled up on the sand", scenery: { landmark: "fishing_boat" }, mission: { name: "Shack to Shack", text: "Stop at 2 of the 3 stalls.", kind: "stops", target: 2 } },
    ],
  },
  {
    id: "karnataka", name: "Karnataka", kind: "state", kit: "plateau", difficulty: 2,
    blurb: "Tech parks, palaces and coffee hills.", terrain: "Plateau, city and misty hills", climate: "Pleasant", features: ["Darshini cafés", "Palace city", "Coffee estates"], obstacles: ["Office buses", "Cyclists", "Fallen branches"], treat: { name: "Filter coffee", model: "coffee" },
    scenery: { signs: [["ಕಾಫಿ", "KAAPI STOP"], ["ನಿಧಾನ", "NIDHANA! SLOW"], ["DARSHINI", "STAND AND EAT"], ["SWALPA ADJUST", "MAADI"]], stopSign: "ತಂಪು · COOL STOP" },
    cities: [
      { id: "bengaluru", name: "Bengaluru", lat: 12.97, lon: 77.59, blurb: "Two kilometres. Forty-five minutes. Excellent coffee.", kit: "metro", difficulty: 3, landmarkName: "A glass-and-steel tech park", scenery: { landmark: "tower_b", sky: "day", trees: ["tree_round", "tree_round", "tree_tall"], props: ["viaduct", "auto_stand", "signal", "street_lamp", "viaduct"], buildings: ["cafe", "tower_b", "shop_row", "tower_a"], signs: [["ಕಾಫಿ", "KAAPI STOP"], ["SILK BOARD", "ETA: TOMORROW"], ["STARTUP XING", "PIVOT AHEAD"], ["SWALPA ADJUST", "MAADI"]], ground: { verge: ["#8fae6a", "#99b874"] } }, mission: { name: "Signal Jam", text: "Pass 5 blockers closely.", kind: "close_calls", target: 5 } },
      { id: "mysuru", name: "Mysuru", lat: 12.3, lon: 76.65, blurb: "Tree-lined avenues to a palace.", difficulty: 1, landmarkName: "A long palace with domes", road: { zones: ["roundabout", "market"], curves: 0.7 }, scenery: { packs: ["city"], landmark: "palace_domes", buildings: ["colonial_block", "bungalow", "shop_row"], trees: ["tree_round", "tree_round", "palm"], gap: [32, 52] }, mission: { name: "Royal Route", text: "Pass the roundabout and the market without a wobble.", kind: "steady", target: 2 } },
      { id: "coorg", name: "Coorg", lat: 12.42, lon: 75.74, blurb: "Coffee under tall trees, mist over everything.", kit: "tea", terrain: "Misty coffee hills", climate: "Mist and drizzle", landmarkName: "A coffee estate house", scenery: { crop: "coffee_bush", landmark: "kerala_house", signs: [["COFFEE LEFT", "COFFEE RIGHT"], ["MIST AHEAD", "PROBABLY"], ["SIP SLOWLY", "DRIVE SLOWER"]], stopSign: "KAAPI STOP" }, mission: { name: "Coffee Run", text: "Collect 7 cups of coffee.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "tamil-nadu", name: "Tamil Nadu", kind: "state", kit: "south_plain", difficulty: 2,
    blurb: "Coconut palms, tiered towers and coffee at every bus stand.", terrain: "Palm plains, coast and blue hills", climate: "Hot and tropical", features: ["Tiered gateway towers", "Filter coffee stalls", "Auto stands"], obstacles: ["Buses that own the road", "Spilled coconuts", "Bullock carts"], treat: { name: "Dosa", model: "dosa" },
    cities: [
      { id: "chennai", name: "Chennai", lat: 13.08, lon: 80.27, blurb: "Beach road, bus road, coffee road.", landmarkName: "A lighthouse on the long beach", scenery: { packs: ["south", "city"], landmark: "lighthouse", water: { side: 1, kind: "sea" }, horizon: "city", buildings: ["shop_row", "tamil_house", "tower_a"], gap: [26, 42], props: ["auto_stand", "film_poster", "street_lamp", "film_poster"] }, mission: { name: "Kaapi Rush", text: "Stop at 2 of the 3 coffee stalls.", kind: "stops", target: 2 } },
      { id: "coimbatore", name: "Coimbatore", lat: 11.02, lon: 76.96, blurb: "Mills, mountains and a cool breeze.", landmarkName: "Windmills below the ghats", scenery: { packs: ["south", "desert"], landmark: "windmill" }, mission: { name: "Kovai Cruise", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
      { id: "madurai", name: "Madurai", lat: 9.93, lon: 78.12, blurb: "The city that eats at midnight.", landmarkName: "Tiered gateway towers", treat: { name: "Idli", model: "idli" }, scenery: { landmark: "gateway_tower" }, mission: { name: "Idli Rescue", text: "Collect 7 idlis.", kind: "specials", target: 7 } },
      { id: "kanyakumari", name: "Kanyakumari", lat: 8.08, lon: 77.54, blurb: "Where the road runs out of India.", kit: "coast", landmarkName: "The southern lighthouse", scenery: { landmark: "lighthouse", water: { side: 0, kind: "sea" }, sky: "evening", signs: [["முடிவு", "END OF ROAD"], ["THREE SEAS", "ONE JELLY"], ["KASHMIR", "ONLY 3,600 km"], ["COCONUTS", "FALLING"]], stopSign: "ஜில் · JIL STOP" }, treat: { name: "Coconut water", model: "coconut_water" }, mission: { name: "Land's End", text: "Land 5 perfect bounces by the sea.", kind: "bounces", target: 5 } },
      { id: "ooty", name: "Ooty", lat: 11.41, lon: 76.7, blurb: "Tea slopes, eucalyptus and a very slow train.", kit: "tea", difficulty: 3, terrain: "Nilgiri hills", climate: "Cool mist", landmarkName: "The hill railway crossing", treat: { name: "Tea leaf", model: "tea_leaf" }, scenery: { landmark: "rail_crossing" }, mission: { name: "Hill Queen", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
    ],
  },
  {
    id: "kerala", name: "Kerala", kind: "state", kit: "backwater", difficulty: 3,
    blurb: "Backwaters, coconut groves and rain that means it.", terrain: "Coastal lowland full of canals", climate: "Heavy rain", features: ["Houseboats", "Tiled roofs", "Banana chip stalls"], obstacles: ["Waterlogged road", "Narrow bridges", "Spilled coconuts"], treat: { name: "Banana", model: "banana" },
    cities: [
      { id: "kochi", name: "Kochi", lat: 9.93, lon: 76.27, blurb: "Harbour, ferries and giant fishing nets.", landmarkName: "Big cantilever fishing nets", scenery: { landmark: "fishing_net" }, mission: { name: "Monsoon Shuttle", text: "Cross both narrow bridges without a wobble.", kind: "steady", target: 2 } },
      { id: "thiruvananthapuram", name: "Thiruvananthapuram", lat: 8.52, lon: 76.94, blurb: "Red roofs over seven gentle hills.", difficulty: 2, landmarkName: "A lighthouse beach", scenery: { landmark: "lighthouse", water: { side: -1, kind: "sea" } }, mission: { name: "Long Name, Short Ride", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
      { id: "kozhikode", name: "Kozhikode", lat: 11.26, lon: 75.78, blurb: "Sweet halwa street, salty sea.", difficulty: 2, landmarkName: "Boats on the beach", scenery: { landmark: "fishing_boat", water: { side: -1, kind: "sea" }, weather: "clear", sky: "coast", fog: [95, 245] }, mission: { name: "Halwa Halt", text: "Stop at 2 of the 3 stalls.", kind: "stops", target: 2 } },
      { id: "alappuzha", name: "Alappuzha", lat: 9.5, lon: 76.34, blurb: "More water than road.", landmarkName: "Houseboats on the backwater", scenery: { landmark: "houseboat" }, mission: { name: "Backwater Bounce", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "munnar", name: "Munnar", lat: 10.09, lon: 77.06, blurb: "Tea carpets from here to the clouds.", kit: "tea", terrain: "Tea hills", climate: "Cloud and mist", treat: { name: "Tea leaf", model: "tea_leaf" }, landmarkName: "Tea slopes under a cliff", scenery: { landmark: "cliff" }, mission: { name: "Two Leaves and a Bud", text: "Collect 7 tea leaves.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "andhra-pradesh", name: "Andhra Pradesh", kind: "state", kit: "south_plain", difficulty: 2,
    blurb: "Chilli fields, port cities and meals that fight back.", terrain: "Coastal plains and river deltas", climate: "Hot", features: ["Red chilli fields", "River deltas", "A long coast"], obstacles: ["Buses", "Bullock carts", "Crossing cattle"], treat: { name: "Mango", model: "mango" },
    scenery: { signs: [["టీ", "TEA 200 m"], ["నెమ్మదిగా", "NEMMADIGA! SLOW"], ["MEALS", "EXTRA SPICY"], ["CHILLI AHEAD", "CRY LATER"]], stopSign: "చల్లని · COOL STOP", ground: { fields: ["#c8452f", "#7fb04a", "#d95a3a", "#96bd52", "#6aa246"] } },
    cities: [
      { id: "visakhapatnam", name: "Visakhapatnam", lat: 17.69, lon: 83.22, blurb: "Hills that run straight into the sea.", kit: "coast", landmarkName: "A lighthouse over the port", scenery: { landmark: "lighthouse", water: { side: 1, kind: "sea" }, ground: { relief: 1.4 }, signs: [["టీ", "TEA 200 m"], ["SEA VIEW", "ROAD VIEW BETTER"], ["నెమ్మదిగా", "SLOW"]] }, mission: { name: "Port Patrol", text: "Pass 4 blockers closely.", kind: "close_calls", target: 4 } },
      { id: "vijayawada", name: "Vijayawada", lat: 16.51, lon: 80.65, blurb: "A long bridge over a wide river.", landmarkName: "A steel river bridge", scenery: { packs: ["south", "city"], landmark: "truss_bridge", water: { side: 1, kind: "canal" } }, mission: { name: "Krishna Crossing", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "tirupati", name: "Tirupati", lat: 13.63, lon: 79.42, blurb: "Red hills and a road full of buses.", landmarkName: "Red rock hills", scenery: { packs: ["south", "hills"], landmark: "cliff", horizon: "hills" }, treat: { name: "Laddoo", model: "laddoo" }, mission: { name: "Seven Hills Hop", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
    ],
  },
  {
    id: "telangana", name: "Telangana", kind: "state", kit: "plateau", difficulty: 2,
    blurb: "Old gateways, new glass and biryani in traffic.", terrain: "Rocky Deccan plateau", climate: "Hot and dry", features: ["Balancing rocks", "Four-tower gateway", "Biryani houses"], obstacles: ["Boulders", "City buses", "Road works"], treat: { name: "Hot chai", model: "chai" },
    scenery: { signs: [["టీ", "IRANI CHAI"], ["నెమ్మదిగా", "SLOW"], ["BIRYANI", "WORTH THE JAM"], ["ROCKS", "BALANCING SINCE EVER"]], stopSign: "చల్లని · COOL STOP" },
    cities: [
      { id: "hyderabad", name: "Hyderabad", lat: 17.39, lon: 78.49, blurb: "Four towers in the middle, traffic all around.", kit: "metro", difficulty: 3, landmarkName: "A gateway with four towers, inspired by the Charminar", scenery: { landmark: "four_towers", sky: "day" }, mission: { name: "Biryani Delivery", text: "Pass both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "warangal", name: "Warangal", lat: 17.97, lon: 79.59, blurb: "Rocky hills and an ancient fort.", landmarkName: "Old stone fort walls", scenery: { packs: ["desert"], landmark: "fort_wall" }, mission: { name: "Fort to Fork", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
    ],
  },
  {
    id: "odisha", name: "Odisha", kind: "state", kit: "coast", difficulty: 2,
    blurb: "Golden beaches and the softest sweets.", terrain: "Coast, lagoons and rice fields", climate: "Humid", features: ["Fishing boats", "Sand art beaches", "Rice fields"], obstacles: ["Boat trolleys", "Wet road", "Crossing cattle"], treat: { name: "Rasgulla", model: "rasgulla" },
    scenery: { water: { side: 1, kind: "sea" }, signs: [["ଚା", "CHA STOP"], ["ଧୀରେ", "DHIRE! SLOW"], ["SAND CASTLES", "HAVE PRIORITY"], ["FISH MARKET", "FOLLOW THE CATS"]], stopSign: "ଥଣ୍ଡା · THANDA" }, road: { crossing: ["cattle"] },
    cities: [
      { id: "bhubaneswar", name: "Bhubaneswar", lat: 20.3, lon: 85.82, blurb: "Wide new roads around old stone.", kit: "plateau", landmarkName: "Old carved stone towers", scenery: { packs: ["south"], landmark: "gateway_tower" }, mission: { name: "Sweet Escape", text: "Collect 7 rasgullas.", kind: "specials", target: 7 } },
      { id: "puri", name: "Puri", lat: 19.81, lon: 85.83, blurb: "Sea wind, sand art and tea with a view.", landmarkName: "Fishing boats on the sand", scenery: { landmark: "fishing_boat" }, mission: { name: "Beach Express", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
    ],
  },
  {
    id: "west-bengal", name: "West Bengal", kind: "state", kit: "river_plain", difficulty: 2,
    blurb: "Yellow taxis, a giant bridge and a heated debate about sweets.", terrain: "River delta, city and tea hills", climate: "Humid", features: ["Yellow taxis", "A steel bridge", "Tea estates"], obstacles: ["Taxis", "Fish carts", "Wet road"], treat: { name: "Rasgulla", model: "rasgulla" },
    scenery: { signs: [["চা", "CHA & ADDA"], ["আস্তে", "ASTE! SLOW"], ["MISHTI", "ALL FLAVOURS"], ["FISH TODAY", "FISH TOMORROW"]], stopSign: "ঠান্ডা · THANDA" },
    cities: [
      { id: "kolkata", name: "Kolkata", lat: 22.57, lon: 88.36, blurb: "Over the great steel bridge and straight into an argument.", kit: "metro", difficulty: 3, landmarkName: "A great steel bridge, inspired by Howrah Bridge", scenery: { landmark: "truss_bridge", buildings: ["colonial_block", "shop_row", "colonial_block"], sky: "haze", water: { side: 1, kind: "canal" } }, mission: { name: "Mishti Mission", text: "Collect 7 rasgullas.", kind: "specials", target: 7 } },
      { id: "darjeeling", name: "Darjeeling", lat: 27.04, lon: 88.26, blurb: "Tea slopes, a toy train and big mountains behind.", kit: "tea", difficulty: 3, terrain: "Tea hills", climate: "Cold mist", landmarkName: "The toy train crossing", treat: { name: "Tea leaf", model: "tea_leaf" }, scenery: { landmark: "rail_crossing", horizon: "snow" }, mission: { name: "First Flush", text: "Stop at 2 of the 3 tea stalls.", kind: "stops", target: 2 } },
      { id: "siliguri", name: "Siliguri", lat: 26.73, lon: 88.4, blurb: "The gate to the hills and the east.", landmarkName: "Road and rail in one place", scenery: { landmark: "rail_crossing" }, mission: { name: "Gateway Dash", text: "Pass 4 blockers closely.", kind: "close_calls", target: 4 } },
    ],
  },
  {
    id: "bihar", name: "Bihar", kind: "state", kit: "river_plain", difficulty: 2,
    blurb: "Litchi orchards, a very wide river and litti on the coals.", terrain: "Flat river plain", climate: "Warm", features: ["Litchi orchards", "Long river bridges", "Litti stalls"], obstacles: ["Bullock carts", "Potholes", "Fallen hay"], treat: { name: "Litchi", model: "litchi" },
    cities: [
      { id: "patna", name: "Patna", lat: 25.59, lon: 85.14, landmarkName: "River steps on the Ganga", scenery: { landmark: "ghat_steps" }, mission: { name: "Long Bridge", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "muzaffarpur", name: "Muzaffarpur", lat: 26.12, lon: 85.36, blurb: "Orchards on both sides, bees everywhere.", landmarkName: "Litchi orchards", scenery: { landmark: "fruit_cart", trees: ["tree_round", "tree_round"], buildings: ["house_a", "haystack", "house_c"] }, mission: { name: "Litchi Season", text: "Collect 7 litchis.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "jharkhand", name: "Jharkhand", kind: "state", kit: "forest", difficulty: 2,
    blurb: "Forests, waterfalls and very heavy trucks.", terrain: "Forested plateau", climate: "Mild, with mist", features: ["Sal forest", "Waterfalls", "Ore trucks"], obstacles: ["Big trucks", "Rocks", "Mud"], treat: { name: "Corn on the cob", model: "corn" }, road: { mix: { traffic: 1.6 }, skins: { ours: ["truck", "truck", "jeep"] } },
    cities: [
      { id: "ranchi", name: "Ranchi", lat: 23.34, lon: 85.31, blurb: "City of waterfalls and cricket nets.", landmarkName: "Waterfall cliffs", scenery: { packs: ["hills"], landmark: "cliff" }, mission: { name: "Helicopter Shot", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "jamshedpur", name: "Jamshedpur", lat: 22.8, lon: 86.2, blurb: "Steel town with tidy avenues.", landmarkName: "Mill towers", scenery: { packs: ["city"], landmark: "tower_a", props: ["lorry_parked", "street_lamp", "wall_advert"], weather: "clear", fog: [90, 240] }, mission: { name: "Heavy Metal", text: "Pass 4 blockers closely.", kind: "close_calls", target: 4 } },
    ],
  },
  {
    id: "assam", name: "Assam", kind: "state", kit: "tea", difficulty: 2,
    blurb: "Tea gardens, a river like a sea and one more cup.", terrain: "Brahmaputra valley", climate: "Rain and mist", features: ["Tea gardens", "River ferries", "Bamboo houses"], obstacles: ["Mud", "Waterlogging", "Crossing cattle"], treat: { name: "Tea leaf", model: "tea_leaf" },
    road: { curves: 0.95, crossing: ["cattle"] }, scenery: { ground: { relief: 0.5 }, trees: ["areca", "bamboo", "tree_round"], buildings: ["bamboo_house", "house_b"], signs: [["চাহ", "SAH! TEA"], ["লাহে লাহে", "LAHE LAHE! SLOW"], ["RIVER AHEAD", "BIG ONE"]], stopSign: "TEA STOP" },
    cities: [
      { id: "guwahati", name: "Guwahati", lat: 26.14, lon: 91.74, landmarkName: "Boats on the Brahmaputra", scenery: { landmark: "fishing_boat", water: { side: 1, kind: "lake" } }, mission: { name: "Ferry Time", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
      { id: "jorhat", name: "Jorhat", lat: 26.75, lon: 94.2, blurb: "The tea capital, one cup at a time.", landmarkName: "A tea garden bungalow", scenery: { landmark: "bamboo_house" }, mission: { name: "One More Cup", text: "Collect 7 tea leaves.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "sikkim", name: "Sikkim", kind: "state", kit: "pine_hills", difficulty: 3,
    blurb: "Steep, green and spotless.", terrain: "Eastern Himalaya", climate: "Cold mist", features: ["Terraced slopes", "Bright flags", "Snow peaks"], obstacles: ["Hairpins", "Rocks", "Yaks"], treat: { name: "Momos", model: "momo" }, road: { crossing: ["yak"] },
    scenery: { signs: [["HOT MOMOS", "COLD HANDS"], ["CLOUD PARKING"], ["SHARP BEND", "SOFT JELLY"]] },
    cities: [
      { id: "gangtok", name: "Gangtok", lat: 27.33, lon: 88.61, landmarkName: "Houses stacked up the hill", scenery: { landmark: "hill_house" }, mission: { name: "Momo Ridge", text: "Collect 7 momos.", kind: "specials", target: 7 } },
      { id: "pelling", name: "Pelling", lat: 27.3, lon: 88.24, blurb: "A village with the biggest view.", landmarkName: "The great snow view", scenery: { landmark: "pine_snow", weather: "snow" }, road: { grip: 0.75, skins: { water: ["ice"] } }, mission: { name: "Yak Track", text: "Give way to 2 yaks.", kind: "dodges", skin: "yak", target: 2 } },
    ],
  },
  {
    id: "arunachal-pradesh", name: "Arunachal Pradesh", kind: "state", kit: "green_hills", difficulty: 3,
    blurb: "The first sunrise in India, and the last petrol pump.", terrain: "High green mountains", climate: "Cool mist", features: ["Bamboo bridges", "Deep valleys", "High passes"], obstacles: ["Logs", "Mud", "Rocks"], treat: { name: "Orange", model: "orange" },
    cities: [
      { id: "itanagar", name: "Itanagar", lat: 27.08, lon: 93.61, landmarkName: "Bamboo houses on the slope", scenery: { landmark: "bamboo_house" }, mission: { name: "First Light", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
      { id: "tawang", name: "Tawang", lat: 27.59, lon: 91.87, blurb: "Snow passes and cold blue lakes.", kit: "snow", landmarkName: "White houses in the snow", scenery: { landmark: "stone_house", signs: [["PASS AHEAD", "PASS IT"], ["COLD LAKE", "WARM TEA"]], stopSign: "GARAM STOP" }, treat: { name: "Hot momo", model: "momo" }, mission: { name: "High Pass Hustle", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
    ],
  },
  {
    id: "meghalaya", name: "Meghalaya", kind: "state", kit: "green_hills", difficulty: 3,
    blurb: "The home of the clouds. Bring a towel.", terrain: "Rain-washed hills", climate: "Very heavy rain", features: ["Cloud forests", "Waterfalls", "Clean villages"], obstacles: ["Waterlogging", "Fog", "Rocks"], treat: { name: "Pineapple", model: "pineapple" }, scenery: { weather: "rain" }, road: { grip: 0.78 },
    cities: [
      { id: "shillong", name: "Shillong", lat: 25.58, lon: 91.89, blurb: "Pine hills and guitar shops.", landmarkName: "Pine hills", scenery: { landmark: "pine", trees: ["pine", "pine", "bamboo"] }, mission: { name: "Rock Capital", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "cherrapunji", name: "Cherrapunji", lat: 25.27, lon: 91.73, blurb: "One of the wettest places on Earth.", landmarkName: "Rain cliffs", scenery: { landmark: "cliff", fog: [50, 170] }, mission: { name: "Wettest Delivery", text: "Collect 7 pineapples.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "nagaland", name: "Nagaland", kind: "state", kit: "green_hills", difficulty: 2,
    blurb: "Ridge-top villages and serious chillies.", terrain: "Steep green ridges", climate: "Cool", features: ["Ridge villages", "Carved wooden houses", "Terraced fields"], obstacles: ["Logs", "Mud", "Bends"], treat: { name: "Pineapple", model: "pineapple" },
    cities: [
      { id: "kohima", name: "Kohima", lat: 25.67, lon: 94.11, landmarkName: "A ridge-top village", scenery: { landmark: "bamboo_house" }, mission: { name: "Ridge Runner", text: "Pass 4 blockers closely.", kind: "close_calls", target: 4 } },
      { id: "dimapur", name: "Dimapur", lat: 25.91, lon: 93.73, blurb: "The flat bit before the climb.", difficulty: 1, landmarkName: "The railway crossing", scenery: { landmark: "rail_crossing", ground: { relief: 0.6 } }, mission: { name: "Last Flat Road", text: "Stop at 2 of the 3 stalls.", kind: "stops", target: 2 } },
    ],
  },
  {
    id: "manipur", name: "Manipur", kind: "state", kit: "green_hills", difficulty: 2,
    blurb: "A green bowl of hills with a floating lake.", terrain: "Valley and lake", climate: "Mild", features: ["Floating islands", "Rice valley", "Polo grounds"], obstacles: ["Mud", "Crossing cattle", "Logs"], treat: { name: "Pineapple", model: "pineapple" }, scenery: { weather: "clear", fog: [90, 240] },
    cities: [
      { id: "imphal", name: "Imphal", lat: 24.82, lon: 93.94, landmarkName: "The valley market", scenery: { landmark: "shop_row" }, mission: { name: "Valley Polo", text: "Let 2 cows cross.", kind: "dodges", skin: "cattle", target: 2 } },
      { id: "moirang", name: "Moirang", lat: 24.5, lon: 93.77, blurb: "Beside the lake with floating islands.", landmarkName: "Boats on the floating lake", scenery: { packs: ["hills", "south"], landmark: "fishing_boat", water: { side: 1, kind: "lake" } }, mission: { name: "Floating Island", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
    ],
  },
  {
    id: "mizoram", name: "Mizoram", kind: "state", kit: "green_hills", difficulty: 3,
    blurb: "Everybody here waits their turn. Try it.", terrain: "Folded green hills", climate: "Cool mist", features: ["Hill towns on stilts", "Bamboo forest", "Polite traffic"], obstacles: ["Bends", "Logs", "Mist"], treat: { name: "Orange", model: "orange" },
    cities: [
      { id: "aizawl", name: "Aizawl", lat: 23.73, lon: 92.72, landmarkName: "Houses on tall stilts", scenery: { landmark: "bamboo_house", buildings: ["bamboo_house", "hill_house", "house_b"], gap: [26, 44] }, mission: { name: "Silent Horn", text: "Pass 4 blockers closely.", kind: "close_calls", target: 4 } },
      { id: "champhai", name: "Champhai", lat: 23.47, lon: 93.33, blurb: "Rice fields between blue hills.", difficulty: 2, landmarkName: "Valley rice fields", scenery: { landmark: "haystack", crop: "crop" }, mission: { name: "Rice Valley Roll", text: "Collect 7 oranges.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "tripura", name: "Tripura", kind: "state", kit: "green_hills", difficulty: 2,
    blurb: "Palaces, rubber groves and pineapples.", terrain: "Low green hills", climate: "Humid", features: ["Lake palace", "Rubber groves", "Bamboo craft"], obstacles: ["Mud", "Bamboo loads", "Crossing cattle"], treat: { name: "Pineapple", model: "pineapple" }, road: { curves: 1.05 }, scenery: { ground: { relief: 1 } },
    cities: [
      { id: "agartala", name: "Agartala", lat: 23.83, lon: 91.28, landmarkName: "A white palace with domes", scenery: { packs: ["hills", "city"], landmark: "palace_domes" }, mission: { name: "Palace Parade", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
      { id: "udaipur-tripura", name: "Udaipur (Tripura)", lat: 23.53, lon: 91.48, blurb: "Another Udaipur, also with lakes.", landmarkName: "A lake among palms", scenery: { packs: ["hills", "south"], landmark: "fishing_boat", water: { side: 1, kind: "lake" } }, mission: { name: "Wrong Udaipur", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
    ],
  },
  {
    id: "puducherry", name: "Puducherry", kind: "ut", kit: "coast", difficulty: 1,
    blurb: "Yellow walls, blue sea and bicycles.", terrain: "Seaside town", climate: "Sea breeze", features: ["Mustard-yellow streets", "Promenade", "Cafés"], obstacles: ["Cyclists crossing", "Boat trolleys", "Sand"], treat: { name: "Filter coffee", model: "coffee" }, road: { skins: { water: ["sand_drift"] } },
    scenery: { water: { side: 1, kind: "sea" }, signs: [["காபி", "CAFÉ KAAPI"], ["RUE DE WOBBLE"], ["மெதுவாக", "SLOW"], ["BICYCLES", "WIN"]] },
    cities: [
      { id: "puducherry", name: "Puducherry", lat: 11.94, lon: 79.81, landmarkName: "Yellow arcades by the sea", scenery: { packs: ["south", "city"], landmark: "colonial_block", buildings: ["colonial_block", "bungalow", "cafe"], gap: [24, 40] }, mission: { name: "Promenade Pedal", text: "Let 2 cyclists cross.", kind: "dodges", skin: "cyclist", target: 2 } },
      { id: "karaikal", name: "Karaikal", lat: 10.93, lon: 79.84, blurb: "A small port in a green delta.", landmarkName: "The harbour lighthouse", scenery: { landmark: "lighthouse" }, mission: { name: "Delta Dash", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
    ],
  },
  {
    id: "andaman-and-nicobar-islands", name: "Andaman and Nicobar Islands", kind: "ut", kit: "island", difficulty: 2,
    blurb: "Rainforest, white sand and a ferry you just missed.", terrain: "Rainforest islands", climate: "Tropical", features: ["Rainforest", "White beaches", "Ferries"], obstacles: ["Fallen coconuts", "Wet road", "Boat trolleys"], treat: { name: "Coconut water", model: "coconut_water" }, scenery: { trees: ["coconut", "tree_round", "tree_tall", "coconut"], ground: { relief: 0.9 } },
    cities: [
      { id: "port-blair", name: "Port Blair (Sri Vijaya Puram)", lat: 11.62, lon: 92.73, landmarkName: "The harbour lighthouse", scenery: { landmark: "lighthouse" }, mission: { name: "Catch the Ferry", text: "Cross both bridges without a wobble.", kind: "steady", target: 2 } },
      { id: "swaraj-dweep", name: "Swaraj Dweep", lat: 12.0, lon: 92.98, blurb: "One road, many beaches.", difficulty: 1, landmarkName: "Boats on white sand", scenery: { landmark: "fishing_boat" }, mission: { name: "Coconut Patrol", text: "Collect 7 coconuts.", kind: "specials", target: 7 } },
    ],
  },
  {
    id: "lakshadweep", name: "Lakshadweep", kind: "ut", kit: "island", difficulty: 1,
    blurb: "A road so short you can see both ends.", terrain: "Coral islands and lagoons", climate: "Sunny", features: ["Turquoise lagoons", "Coral sand", "Coconut groves"], obstacles: ["Fallen coconuts", "Sand on the road", "Cyclists crossing"], treat: { name: "Coconut water", model: "coconut_water" }, road: { skins: { water: ["sand_drift"] } },
    cities: [
      { id: "kavaratti", name: "Kavaratti", lat: 10.57, lon: 72.64, landmarkName: "The lagoon lighthouse", scenery: { landmark: "lighthouse" }, mission: { name: "Lagoon Lap", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 } },
      { id: "agatti", name: "Agatti", lat: 10.85, lon: 72.19, blurb: "Island with a runway for a tail.", landmarkName: "Boats on the lagoon", scenery: { landmark: "fishing_boat" }, mission: { name: "Shortest Road Trip", text: "Collect 60 jelly drops.", kind: "drops", target: 60 } },
    ],
  },
  {
    id: "dadra-and-nagar-haveli-and-daman-and-diu", name: "Dadra and Nagar Haveli and Daman and Diu", kind: "ut", kit: "coast", difficulty: 1,
    blurb: "The longest name in India on some of its shortest roads.", terrain: "Coast and low forest", climate: "Sea breeze", features: ["Seaside forts", "Quiet beaches", "Green villages"], obstacles: ["Boat trolleys", "Sand", "Coconuts"], treat: { name: "Coconut water", model: "coconut_water" }, scenery: { signs: [["ધીમે ચલો", "SLOW"], ["NAME OF PLACE", "CONTINUES AHEAD"], ["FORT", "SEA ALSO"]] },
    cities: [
      { id: "daman", name: "Daman", lat: 20.4, lon: 72.83, landmarkName: "A seaside fort", scenery: { packs: ["south", "desert"], landmark: "fort_wall" }, mission: { name: "Fort by the Sea", text: "Cross both special stretches without a wobble.", kind: "steady", target: 2 } },
      { id: "diu", name: "Diu", lat: 20.71, lon: 70.98, blurb: "Island fort, island speed.", landmarkName: "A lighthouse on the rocks", scenery: { landmark: "lighthouse", water: { side: 0, kind: "sea" } }, mission: { name: "Island Speed", text: "Stop at 2 of the 3 stalls.", kind: "stops", target: 2 } },
      { id: "silvassa", name: "Silvassa", lat: 20.27, lon: 73.01, blurb: "Forest villages behind the coast.", kit: "forest", terrain: "Low forest hills", landmarkName: "Forest villages", scenery: { landmark: "house_a" }, treat: { name: "Mango", model: "mango" }, mission: { name: "Forest Lunch", text: "Collect 7 mangoes.", kind: "specials", target: 7 } },
    ],
  },
];
