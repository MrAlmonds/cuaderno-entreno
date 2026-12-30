#!/usr/bin/env python3
"""Genera foods.js con la tabla CIQUAL 2025 (Anses, Licence Ouverte) desde la web oficial.
Uso: python3 tools/foods.py
La lista de abajo elige alimentos y les pone nombre; los valores salen tal cual de la tabla.
"-" queda como null. "traces" y "< x" (por debajo del límite de medida) quedan como 0."""
import json, pathlib, urllib.request

FOODS = """
# cereales, pasta, pan
9100|Arroz blanco, crudo|Rice, white, raw
9104|Arroz blanco, cocido|Rice, white, cooked
9119|Arroz basmati, crudo|Rice, basmati, raw
9125|Arroz basmati, cocido|Rice, basmati, cooked
9102|Arroz integral, crudo|Rice, wholegrain, raw
9103|Arroz integral, cocido|Rice, wholegrain, cooked
9810|Pasta seca, cruda|Pasta, dry, raw
9811|Pasta, cocida|Pasta, cooked
9870|Pasta integral seca, cruda|Pasta, wholewheat, dry, raw
9821|Pasta al huevo seca, cruda|Egg pasta, dry, raw
9683|Cuscús, cocido|Couscous, cooked
9340|Quinoa, cruda|Quinoa, raw
9341|Quinoa, cocida|Quinoa, cooked
9690|Bulgur, crudo|Bulgur, raw
9691|Bulgur, cocido|Bulgur, cooked
9310|Avena en grano, cruda|Oats, raw
32140|Copos de avena|Oat flakes
9313|Gachas de avena (cocidas en agua)|Porridge (oats cooked in water)
32014|Cereales de maíz (corn flakes)|Corn flakes
32004|Muesli|Muesli
9435|Harina de trigo|Wheat flour
7001|Pan de barra (baguette)|Baguette
7110|Pan integral|Wholemeal bread
7200|Pan de molde|Sliced sandwich bread
7111|Pan de molde integral|Wholemeal sliced bread
7180|Pan de pita|Pita bread
7815|Tortilla de trigo (wrap)|Wheat tortilla wrap
7813|Tortilla de maíz (wrap)|Corn tortilla wrap
7300|Biscotes|Rusks
7351|Galletas saladas de trigo|Wheat crackers
24000|Galleta|Biscuit (cookie)
7603|Cruasán|Croissant
23880|Rosquilla (donut) con azúcar|Doughnut with sugar
# patata
4008|Patata, cruda|Potato, raw
4003|Patata, cocida|Potato, boiled
4026|Patata, asada al horno|Potato, baked
4015|Patata, salteada con grasa|Potato, sautéed with fat
4032|Patatas fritas congeladas, fritas|French fries, frozen, deep-fried
4030|Patatas fritas congeladas, al horno|French fries, frozen, oven baked
4004|Patatas fritas de bolsa|Potato crisps
4047|Puré de patata|Mashed potatoes
4101|Boniato, crudo|Sweet potato, raw
4102|Boniato, cocido|Sweet potato, cooked
# legumbres y vegetales con proteína
20359|Lentejas, secas|Lentils, dried
20360|Lentejas, cocidas|Lentils, boiled
20516|Garbanzos, secos|Chickpeas, dried
20507|Garbanzos, cocidos|Chickpeas, boiled
20532|Garbanzos de bote, escurridos|Chickpeas, canned, drained
20501|Alubias blancas, secas|Haricot beans, dried
20502|Alubias blancas, cocidas|Haricot beans, boiled
20511|Alubias blancas de bote, escurridas|Haricot beans, canned, drained
20524|Alubias rojas de bote, escurridas|Red kidney beans, canned, drained
20503|Alubias rojas, cocidas|Red kidney beans, boiled
20072|Guisantes, crudos|Green peas, raw
20037|Guisantes, cocidos|Green peas, cooked
20904|Tofu natural|Tofu, plain
20917|Tempeh|Tempeh
25598|Seitán|Seitan
# carne
36017|Pechuga de pollo sin piel, cruda|Chicken breast, skinless, raw
36018|Pechuga de pollo sin piel, a la plancha|Chicken breast, skinless, grilled
36024|Muslo de pollo (carne), crudo|Chicken leg meat, raw
36030|Muslo de pollo (carne), cocido|Chicken leg meat, boiled
36005|Pollo con piel, asado|Chicken with skin, roasted
36304|Filete de pavo, crudo|Turkey escalope, raw
36306|Filete de pavo, a la plancha|Turkey escalope, grilled
6250|Ternera picada 5 % grasa, cruda|Minced beef 5% fat, raw
6251|Ternera picada 5 % grasa, cocinada|Minced beef 5% fat, cooked
6254|Ternera picada 15 % grasa, cruda|Minced beef 15% fat, raw
6255|Ternera picada 15 % grasa, cocinada|Minced beef 15% fat, cooked
6256|Ternera picada 20 % grasa, cruda|Minced beef 20% fat, raw
6116|Solomillo de ternera, crudo|Beef tenderloin, raw
6105|Lomo bajo de ternera, asado|Beef sirloin steak, roasted
6207|Cadera de ternera, a la plancha|Beef rump steak, grilled
6210|Rosbif, asado|Roast beef
28204|Solomillo de cerdo, crudo|Pork tenderloin, raw
28203|Solomillo de cerdo, cocinado|Pork tenderloin, cooked
28302|Lomo de cerdo, crudo|Pork loin, raw
28451|Lomo de cerdo, asado|Pork loin, roasted
28100|Chuleta de cerdo, cruda|Pork chop, raw
21500|Chuleta de cordero, cruda|Lamb cutlet, raw
34001|Conejo, crudo|Rabbit, raw
34002|Conejo, cocinado|Rabbit, cooked
28812|Jamón curado|Dry-cured ham
28845|Jamón serrano|Serrano ham
28900|Jamón cocido extra|Cooked ham, superior quality
28964|Fiambre de pavo en lonchas|Sliced turkey ham
28963|Fiambre de pollo en lonchas|Sliced chicken ham
28727|Beicon (lomo)|Back bacon
30350|Salami|Salami
30789|Mortadela|Mortadella
# pescado y marisco
26036|Salmón de piscifactoría, crudo|Salmon, farmed, raw
26230|Salmón de piscifactoría, al horno|Salmon, farmed, baked
26229|Salmón, a la plancha sin grasa|Salmon, grilled without fat
26037|Salmón ahumado|Smoked salmon
26053|Atún fresco, crudo|Tuna, raw
26041|Atún, al horno|Tuna, baked
26039|Atún al natural, escurrido|Tuna canned in brine, drained
26245|Atún en aceite de girasol, escurrido|Tuna in sunflower oil, drained
26044|Merluza, cruda|Hake, raw
26043|Bacalao fresco, crudo|Cod, raw
26023|Bacalao, al horno|Cod, baked
26088|Dorada de piscifactoría, cruda|Gilthead seabream, farmed, raw
27031|Dorada, al horno|Gilthead seabream, baked
26058|Lenguado, crudo|Sole, raw
26051|Caballa, cruda|Mackerel, raw
26065|Sardina, cruda|Sardine, raw
26034|Sardinas en aceite, escurridas|Sardines in oil, drained
26079|Boquerón, crudo|Anchovy, raw
26000|Boquerones en vinagre y aceite, escurridos|Anchovies marinated in oil, drained
27008|Trucha de piscifactoría, cruda|Trout, farmed, raw
10021|Gambas o langostinos, crudos|Prawns or shrimp, raw
10007|Gambas o langostinos, cocidos|Prawns or shrimp, boiled
10001|Calamar, crudo|Squid, raw
10018|Pulpo, crudo|Octopus, raw
10079|Pulpo, cocido|Octopus, cooked
10013|Mejillones, cocidos|Mussels, boiled
26046|Surimi (palitos de cangrejo)|Surimi crab sticks
# huevos y lácteos
22000|Huevo, crudo|Egg, raw
22010|Huevo duro|Egg, hard-boiled
22014|Huevo pasado por agua|Egg, soft-boiled
22011|Huevo escalfado|Egg, poached
22505|Huevo frito sin grasa añadida|Egg, fried without added fat
22502|Huevos revueltos con grasa|Scrambled eggs with fat
22001|Clara de huevo, cruda|Egg white, raw
22002|Yema de huevo, cruda|Egg yolk, raw
19016|Leche entera|Whole milk
19033|Leche semidesnatada|Semi-skimmed milk
19050|Leche desnatada|Skimmed milk
19060|Leche semidesnatada sin lactosa (reducida)|Semi-skimmed milk, reduced lactose
18900|Bebida de soja natural|Soy drink, plain
18107|Bebida de almendra sin azúcar añadido|Almond drink, no added sugar
18899|Bebida de avena sin azúcar añadido|Oat drink, no added sugar
19593|Yogur natural|Plain yogurt
19594|Yogur natural desnatado|Plain yogurt, 0% fat
19860|Yogur griego natural|Greek yogurt, plain
19575|Yogur de sabores azucarado|Flavoured yogurt, sweetened
19865|Kéfir de leche|Milk kefir
19644|Queso fresco batido (quark) 0 %|Quark, 0% fat
19646|Queso fresco batido (quark) 2-3 %|Quark, 2-3% fat
19590|Mozzarella de vaca|Mozzarella
19585|Ricota|Ricotta
12120|Parmesano|Parmesan
12115|Emmental|Emmental
12736|Gouda|Gouda
12729|Edam|Edam
12726|Cheddar|Cheddar
12122|Queso de oveja curado (pecorino)|Pecorino (ewe's milk cheese)
12805|Queso de cabra fresco|Fresh goat's cheese
12300|Queso fundido en lonchas|Processed cheese slices
19415|Nata 30 % grasa|Cream, 30% fat
16403|Mantequilla con sal|Salted butter
# grasas, salsas, dulces
17270|Aceite de oliva virgen extra|Extra virgin olive oil
17440|Aceite de girasol|Sunflower oil
11054|Mayonesa|Mayonnaise
11079|Mayonesa ligera|Light mayonnaise
11008|Kétchup|Ketchup
11013|Mostaza|Mustard
11018|Vinagre|Vinegar
11104|Salsa de soja|Soy sauce
11179|Salsa pesto|Pesto
20068|Tomate concentrado|Tomato paste
20170|Puré de tomate en conserva|Tomato puree, canned
25621|Hummus|Hummus
25620|Guacamole|Guacamole
31016|Azúcar blanco|White sugar
31017|Azúcar moreno|Brown sugar
31008|Miel|Honey
31037|Mermelada de albaricoque|Apricot jam
31032|Crema de cacao con avellanas|Chocolate hazelnut spread
31005|Chocolate negro 50 % cacao|Dark chocolate, 50% cocoa
31074|Chocolate negro 70 % cacao|Dark chocolate, 70% cocoa
31004|Chocolate con leche|Milk chocolate
31010|Chocolate blanco|White chocolate
18100|Cacao en polvo sin azúcar|Cocoa powder, no added sugar
39515|Helado|Ice cream
19674|Flan de huevo|Egg flan
39212|Arroz con leche|Rice pudding
# frutos secos y semillas
15000|Almendras con piel, sin sal|Almonds with skin, unsalted
15005|Nueces|Walnuts
15004|Avellanas, sin sal|Hazelnuts, unsalted
15054|Anacardos tostados, sin sal|Cashews, roasted, unsalted
15044|Pistachos tostados, sin sal|Pistachios, roasted, unsalted
15001|Cacahuetes, sin sal|Peanuts, unsalted
15202|Crema de cacahuete|Peanut butter
15045|Pipas de girasol tostadas con sal|Sunflower seeds, roasted, salted
15064|Pipas de calabaza|Pumpkin seeds
15047|Semillas de chía|Chia seeds
15034|Semillas de lino|Flaxseed
# fruta
13039|Manzana|Apple
13005|Plátano|Banana
13034|Naranja|Orange
13024|Mandarina o clementina|Mandarin or clementine
13037|Pera|Pear
13021|Kiwi|Kiwi
13014|Fresas|Strawberries
13395|Uvas|Grapes
13026|Melón cantalupo|Cantaloupe melon
13742|Melón verde (tipo honeydew)|Honeydew melon
13036|Sandía|Watermelon
13398|Melocotón sin piel|Peach, peeled
13399|Nectarina|Nectarine
13002|Piña|Pineapple
13025|Mango|Mango
13004|Aguacate|Avocado
13008|Cerezas|Cherries
13100|Ciruela|Plum
13000|Albaricoque|Apricot
13001|Orejones de albaricoque|Dried apricots
13012|Higo|Fig
13013|Higo seco|Dried fig
13011|Dátiles secos|Dried dates
13046|Pasas|Raisins
13042|Ciruelas pasas|Prunes
13028|Arándanos|Blueberries
13015|Frambuesas|Raspberries
13184|Aceitunas|Olives
13033|Aceitunas verdes en salmuera|Green olives in brine
2007|Zumo de limón casero|Lemon juice, homemade
# verdura
20031|Lechuga|Lettuce
20099|Canónigos|Lamb's lettuce
20217|Rúcula|Rocket
20276|Tomate|Tomato
20172|Tomate cherry|Cherry tomato
20048|Tomate pelado en conserva, escurrido|Peeled tomatoes, canned, drained
20019|Pepino con piel|Cucumber with skin
20009|Zanahoria, cruda|Carrot, raw
20034|Cebolla, cruda|Onion, raw
20035|Cebolla, cocinada|Onion, cooked
11000|Ajo|Garlic
20087|Pimiento rojo, crudo|Red pepper, raw
20085|Pimiento verde, crudo|Green pepper, raw
20088|Pimiento rojo, cocinado|Red pepper, cooked
20020|Calabacín, crudo|Courgette, raw
20021|Calabacín, cocinado|Courgette, cooked
20053|Berenjena, cruda|Aubergine, raw
20002|Berenjena, cocinada|Aubergine, cooked
20057|Brócoli, crudo|Broccoli, raw
20351|Brócoli, cocinado|Broccoli, cooked
20016|Coliflor, cruda|Cauliflower, raw
20017|Coliflor, cocida|Cauliflower, boiled
20059|Espinacas, crudas|Spinach, raw
20027|Espinacas, cocinadas|Spinach, cooked
20301|Acelgas, cocidas|Swiss chard, boiled
20014|Col lombarda, cruda|Red cabbage, raw
20116|Repollo, crudo|White cabbage, raw
20015|Col verde, cocinada|Green cabbage, cooked
20061|Judías verdes, crudas|Green beans, raw
20030|Judías verdes, cocinadas|Green beans, cooked
20279|Espárragos trigueros, crudos|Green asparagus, raw
20076|Espárragos en conserva, escurridos|Asparagus, canned, drained
20000|Alcachofa, cocinada|Artichoke, cooked
20039|Puerro, crudo|Leek, raw
20040|Puerro, cocinado|Leek, cooked
20044|Calabaza, cruda|Pumpkin, raw
20096|Calabaza, cocinada|Pumpkin, cooked
20023|Apio|Celery
20091|Remolacha, cruda|Beetroot, raw
20003|Remolacha, cocida|Beetroot, cooked
20010|Champiñones o setas, crudos|Mushrooms, raw
20125|Champiñones salteados sin grasa|Mushrooms, sautéed without fat
# platos
22510|Tortilla de patatas con cebolla (envasada)|Spanish omelette with onion (prepacked)
22500|Tortilla francesa casera|Plain omelette, homemade
25967|Gazpacho (envasado)|Gazpacho (prepacked)
25081|Lasaña de carne (envasada)|Meat lasagne (prepacked)
25516|Pizza|Pizza
25413|Hamburguesa de comida rápida|Fast food hamburger
36027|Nuggets de pollo|Chicken nuggets
25456|Sushi o maki con pescado o marisco|Sushi or maki with seafood
# bebidas
2070|Zumo de naranja|Orange juice
2074|Zumo de manzana|Apple juice
18018|Refresco de cola|Cola
18060|Refresco de cola sin azúcar|Sugar-free cola
18348|Bebida isotónica|Sports drink
18004|Café solo|Black coffee
18020|Té sin azúcar|Tea, unsweetened
5001|Cerveza|Beer
5214|Vino tinto|Red wine
5215|Vino blanco seco|Dry white wine
"""

# Platos preparados que la tabla trae medidos. El último número es una ración orientativa en gramos.
PLATOS = """
25242|Paella casera|Homemade paella|350
25031|Paella (envasada)|Paella (prepacked)|350
25154|Brandada o pastel de pescado con patata|Fish and potato pie|300
25038|Gratinado de pescado y gambas|Fish and shrimp gratin|300
25210|Salmón relleno|Stuffed salmon|200
25128|Pescado blanco a la provenzal (con tomate)|White fish Provencal style|300
25142|Pescado blanco con salsa de mostaza|White fish with mustard sauce|250
24998|Pescado blanco en salsa|White fish in sauce|250
26249|Pescado blanco cocinado|White fish, cooked|180
25033|Estofado de buey a la borgoñona|Beef bourguignon|300
8601|Callos a la moda de Caen|Caen style tripe|300
8612|Callos a la provenzal, con tomate|Tripe with tomato|300
25174|Pollo al curry con leche de coco|Chicken coconut curry|300
25121|Gallo al vino tinto (coq au vin)|Coq au vin|300
25221|Kefta de ternera y cordero|Beef and lamb kofta|150
25211|Albóndigas de ternera con tomate|Beef meatballs in tomato sauce|300
25222|Albóndigas suecas|Swedish meatballs|200
36036|Escalope de pollo empanado|Breaded chicken escalope|150
36318|Escalope de pavo empanado|Breaded turkey escalope|150
25173|Escalope de ternera empanado (milanesa)|Breaded veal escalope|150
25089|Cordon bleu de ternera|Veal cordon bleu|180
25001|Blanqueta de ternera|Veal stew in white sauce|300
25207|Cerdo al caramelo|Caramel pork|200
25063|Conejo a la mostaza|Rabbit with mustard|300
25035|Cordero al curry|Lamb curry|300
25565|Yakitori (brochetas japonesas)|Yakitori|150
25506|Brocheta de carnes|Mixed meat skewer|150
25586|Brocheta de ave|Poultry skewer|150
25127|Cuscús con carnes variadas|Couscous royal|450
25138|Cuscús con pollo|Chicken couscous|450
25029|Cuscús con cordero|Mutton couscous|450
25009|Pastel de carne y puré de patata|Shepherd's pie|300
25587|Pastel de pato y puré de patata|Duck parmentier|300
25065|Estofado de ternera con zanahorias|Beef stew with carrots|300
25013|Carne hervida con verduras (puchero)|Boiled meat with vegetables|400
25204|Tajín de pollo|Chicken tagine|350
25159|Tajín de cordero|Mutton tagine|350
25190|Pollo a la vasca|Basque style chicken|300
25111|Chili con carne|Chili con carne|300
25205|Chop suey|Chop suey|300
25175|Molokhia con ternera|Molokhia with beef|300
25123|Musaka|Moussaka|300
25164|Ossobuco|Osso buco|350
25071|Guiso de salchichas con col y patata|Sausage and cabbage stew|350
25010|Lentejas con panceta salada|Lentils with salt pork|350
25003|Chucrut con embutidos|Sauerkraut with meats|400
25124|Cordero guisado con patatas y verduras|Lamb stew with vegetables|350
25106|Col rellena|Stuffed cabbage|300
25103|Tomates rellenos de carne|Stuffed tomatoes|300
25002|Alubias blancas guisadas de lata|Canned white bean stew|350
25098|Alubias blancas con cerdo de lata|Canned bean and pork stew|350
25099|Cassoulet de pato o ganso (de lata)|Duck cassoulet, canned|350
9085|Fideos asiáticos salteados con verduras y carne|Asian noodles with meat and vegetables|300
25085|Pasta a la boloñesa|Pasta bolognese|350
25135|Pasta a la carbonara|Pasta carbonara|350
25088|Arroz cantonés (tres delicias)|Cantonese fried rice|250
25110|Dumplings de gambas al vapor|Steamed shrimp dumplings|120
25149|Raviolis de queso, cocidos|Cheese ravioli|250
25158|Raviolis de carne, cocidos|Meat ravioli|250
25193|Raviolis de verduras, cocidos|Vegetable ravioli|250
25139|Lasaña o canelones de pescado|Fish lasagne or cannelloni|300
25635|Lasaña de queso de cabra y espinacas|Goat cheese and spinach lasagne|300
25131|Lasaña o canelones de verduras|Vegetable lasagne or cannelloni|300
25122|Pasta gratinada con jamón|Ham pasta bake|300
25189|Risotto de quesos|Cheese risotto|300
25188|Risotto de marisco|Seafood risotto|300
25187|Risotto de verduras|Vegetable risotto|300
25217|Hojas de parra rellenas de arroz (dolmas)|Stuffed vine leaves (dolmas)|120
25976|Sopa asiática de pollo con fideos|Asian chicken noodle soup|300
25901|Sopa de pollo y verduras (envasada)|Chicken vegetable soup, packaged|300
25916|Sopa minestrone (envasada)|Minestrone, packaged|300
25945|Crema de calabaza (envasada)|Pumpkin soup, packaged|300
25963|Crema de verduras verdes (envasada)|Green vegetable soup, packaged|300
25907|Crema de puerro y patata (envasada)|Leek and potato soup, packaged|300
25628|Ensalada César con pollo|Chicken Caesar salad|300
26262|Ensalada griega|Greek salad|250
26259|Ensalada de col (coleslaw)|Coleslaw|150
26277|Ensalada con surimi y piña|Surimi pineapple salad|250
25606|Ensalada de patata casera|Homemade potato salad|250
25664|Ensalada de patata con atún|Potato salad with tuna|250
26282|Ensalada de pasta con pollo|Chicken pasta salad|250
26263|Ensalada de arroz con atún|Tuna rice salad|250
26269|Tabulé con pollo|Chicken tabbouleh|250
25608|Tabulé de verduras|Vegetable tabbouleh|200
25629|Ensalada de bulgur o quinoa con verduras|Bulgur or quinoa salad|250
25101|Coliflor gratinada|Cauliflower gratin|250
25052|Berenjenas gratinadas|Aubergine gratin|250
25056|Patatas gratinadas a la delfinesa|Dauphinoise potatoes|200
25590|Falafel|Falafel|120
20240|Pisto a la vasca (piperrada)|Basque piperade|200
25018|Ratatouille (pisto provenzal)|Ratatouille|200
25238|Verduras gratinadas caseras|Homemade vegetable gratin|250
25556|Buñuelos de verduras|Vegetable fritters|120
22506|Tortilla francesa de queso|Cheese omelette|130
22507|Tortilla de beicon|Bacon omelette|130
22508|Tortilla de champiñones|Mushroom omelette|150
25674|Rollitos vietnamitas fritos (nem)|Fried spring rolls (nem)|100
25419|Rollito de primavera fresco|Fresh spring roll|120
25438|Samosas caseras|Homemade samosas|100
25169|Empanadillas chinas|Chinese dumplings|120
25396|Hojaldre de jamón y queso|Ham and cheese pastry|100
7814|Bizcocho salado (cake de jamón o verduras)|Savoury loaf cake|100
25459|Burrito de ternera|Beef burrito|250
25460|Fajitas caseras de kit|Homemade fajitas|250
25550|Tarta flambeada (flammekueche)|Flammekueche|200
25568|Pastela de pollo|Chicken pastilla|200
25404|Pizza margarita|Margherita pizza|350
25478|Pizza de quesos|Four cheese pizza|350
25548|Pizza de jamón, queso y champiñones|Ham and mushroom pizza|350
25462|Pizza de chorizo o salami|Salami or chorizo pizza|350
26270|Pizza de atún|Tuna pizza|350
25463|Pizza de marisco|Seafood pizza|350
25472|Pizza de verduras|Vegetable pizza|350
25405|Quiche lorraine|Quiche lorraine|180
25417|Tarta salada de verduras|Vegetable tart|180
25529|Tarta de cebolla|Onion tart|180
25415|Hamburguesa doble con queso (comida rápida)|Double cheeseburger, fast food|220
25414|Hamburguesa con queso (comida rápida)|Cheeseburger, fast food|130
25502|Hamburguesa de pollo (comida rápida)|Chicken burger, fast food|200
25416|Hamburguesa de pescado (comida rápida)|Fish burger, fast food|150
25403|Perrito caliente|Hot dog|150
7811|Focaccia rellena|Filled focaccia|150
25428|Kebab en pan de pita|Kebab in pita|300
25547|Sándwich mixto caliente (envasado)|Toasted ham and cheese|130
25400|Sándwich mixto casero con mantequilla|Homemade toasted ham and cheese|140
25542|Sándwich mixto con huevo frito|Toasted sandwich with fried egg|190
25434|Panini de jamón, mozzarella y tomate|Ham, mozzarella and tomato panini|220
25577|Sándwich club de pollo integral|Wholemeal chicken club|200
25647|Wrap de pollo y verduras|Chicken wrap|200
25020|Soufflé de queso|Cheese souffle|150
25509|Fondue de queso|Cheese fondue|200
25137|Tartiflette|Tartiflette|300
31040|Dulce de leche|Dulce de leche|20
"""

def val(s):
    s = (s or '').strip()
    if s in ('', '-'): return None
    if s == 'traces' or s.startswith('<'): return 0
    return round(float(s.replace(',', '.')), 2)

def main():
    q = {"size": 4000, "_source": ["code", "nomEng", "compos.constNomEng", "compos.compoTeneur"]}
    req = urllib.request.Request('https://ciqual.anses.fr/esearch/aliments/_search', json.dumps(q).encode(), {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=600) as r: hits = json.load(r)['hits']['hits']
    table = {h['_source']['code']: h['_source'] for h in hits}
    rows, missing = [], []
    for line in (FOODS.strip() + '\n' + PLATOS.strip()).split('\n'):
        if line.startswith('#'): continue
        code, es, en, unit = (line.split('|') + [None])[:4]
        s = table.get(code)
        if not s: missing.append(code + ' ' + es); continue
        c = {x['constNomEng']: x['compoTeneur'] for x in s['compos']}
        kcal = val(c.get('Energy, Regulation EU No 1169/2011 (kcal/100g)'))
        if kcal is None: kcal = val(c.get("Energy, N x Jones' factor, with fibres (kcal/100g)"))
        if kcal is None: missing.append(code + ' ' + es + ' (sin energía)'); continue
        rows.append([int(code), es, en, kcal] + [val(c.get(k)) for k in ('Protein (g/100g)', 'Carbohydrate (g/100g)', 'Fat (g/100g)', 'Fibres (g/100g)', 'Sugars (g/100g)', 'FA saturated (g/100g)', 'Salt (g/100g)')] + ([int(unit)] if unit else []))
        print(code, es, '=>', s['nomEng'])
    out = pathlib.Path(__file__).resolve().parent.parent / 'foods.js'
    out.write_text("'use strict';\n/* Tabla de composición Ciqual 2025, Anses (https://ciqual.anses.fr), Licence Ouverte. Valores por 100 g.\n   [código, español, inglés, kcal, proteína, carbohidratos, grasa, fibra, azúcares, saturada, sal, ración orientativa de los platos]. Generado con tools/foods.py. */\nconst FOODS = [\n"
                   + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n];\n', encoding='utf-8')
    print(len(rows), 'alimentos; faltan:', missing)

if __name__ == '__main__': main()
