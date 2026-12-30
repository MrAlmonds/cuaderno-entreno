#!/usr/bin/env python3
"""Genera dishes.js: platos como receta (ingredientes y gramos por ración) con los valores de CIQUAL.
Uso: python3 tools/dishes.py [ciqual.json|-] [Spanish_Dishes.csv]
Dos orígenes: tools/recetas.txt (recetas tipo nuestras, estimaciones) y los platos españoles de la base
PLAN'EAT Expert-Curated Meal Database (CC BY 4.0, https://doi.org/10.5281/zenodo.20730330), cuyos
ingredientes se pasan a los de CIQUAL con la tabla PLANEAT_ING."""
import csv, io, json, pathlib, sys, urllib.request, zipfile
from foods import val

# ingrediente|código CIQUAL|español|inglés
ING = """
aceite|17270|Aceite de oliva|Olive oil
girasol|17440|Aceite de girasol|Sunflower oil
sesamo_aceite|17400|Aceite de sésamo|Sesame oil
mantequilla|16400|Mantequilla|Butter
sal|11082|Sal|Salt
agua|18066|Agua|Water
cebolla|20034|Cebolla|Onion
cebolleta|20034|Cebolleta o calçots|Spring onion
ajo|11000|Ajo|Garlic
tomate|20276|Tomate|Tomato
tomate_triturado|20170|Tomate triturado|Crushed tomato
tomate_frito|20170|Tomate (salsa)|Tomato sauce
zanahoria|20009|Zanahoria|Carrot
patata|4008|Patata|Potato
boniato|4101|Boniato|Sweet potato
yuca|54031|Yuca|Cassava
platano_macho|53100|Plátano macho|Plantain
pimiento_rojo|20087|Pimiento rojo|Red pepper
pimiento_verde|20085|Pimiento verde|Green pepper
berenjena|20053|Berenjena|Aubergine
calabacin|20020|Calabacín|Courgette
calabaza|20044|Calabaza|Pumpkin
champinon|20010|Champiñones o setas|Mushrooms
puerro|20039|Puerro|Leek
apio|20023|Apio|Celery
pepino|20019|Pepino|Cucumber
lechuga|20031|Lechuga|Lettuce
rucula|20217|Rúcula|Rocket
rabano|20045|Rábano|Radish
espinaca|20059|Espinacas|Spinach
col|20116|Col|Cabbage
coliflor|20016|Coliflor|Cauliflower
brocoli|20057|Brócoli|Broccoli
judia_verde|20061|Judías verdes|Green beans
guisante|20072|Guisantes|Peas
alcachofa|20052|Alcachofa|Artichoke
remolacha|20091|Remolacha|Beetroot
maiz|20066|Maíz dulce|Sweet corn
brotes|20183|Brotes de soja|Bean sprouts
edamame|20901|Edamame (soja)|Edamame (soybean)
perejil|11014|Perejil|Parsley
cilantro|11094|Cilantro|Coriander
albahaca|11033|Albahaca|Basil
menta|11027|Menta|Mint
jengibre|11074|Jengibre|Ginger
guindilla|20151|Guindilla|Chilli
pimenton|11049|Pimentón|Paprika
comino|11042|Comino|Cumin
curry|11005|Especias de curry|Curry powder
aceituna|13033|Aceitunas verdes|Green olives
aceituna_negra|13032|Aceitunas negras|Black olives
pepinillo|11004|Pepinillos|Gherkins
alcaparra|11040|Alcaparras|Capers
manzana|13039|Manzana|Apple
platano|13005|Plátano|Banana
naranja|13034|Naranja|Orange
uva|13395|Uvas|Grapes
fresa|13014|Fresas|Strawberries
arandano|13028|Arándanos|Blueberries
pina|13002|Piña|Pineapple
aguacate|13004|Aguacate|Avocado
ciruela_pasa|13042|Ciruelas pasas|Prunes
pasas|13046|Pasas|Raisins
zumo_limon|2028|Zumo de limón|Lemon juice
zumo_lima|2031|Zumo de lima|Lime juice
almendra|15000|Almendras|Almonds
avellana|15004|Avellanas|Hazelnuts
nuez|15005|Nueces|Walnuts
pinones|15025|Piñones|Pine nuts
cacahuete|15001|Cacahuetes|Peanuts
anacardo|15054|Anacardos|Cashews
sesamo|15010|Sésamo|Sesame seeds
tahini|15203|Tahini|Tahini
arroz|9100|Arroz (crudo)|Rice (raw)
arroz_basmati|9119|Arroz basmati (crudo)|Basmati rice (raw)
arroz_c|9104|Arroz cocido|Cooked rice
pasta|9810|Pasta (cruda)|Pasta (dry)
pasta_fresca|9815|Pasta fresca|Fresh pasta
noquis|26265|Ñoquis|Gnocchi
fideo_trigo|9863|Fideos de trigo|Wheat noodles
fideo_arroz|9900|Fideos de arroz|Rice vermicelli
cuscus|9681|Cuscús (crudo)|Couscous (dry)
bulgur|9690|Bulgur (crudo)|Bulgur (raw)
avena|32140|Copos de avena|Oat flakes
lenteja|20585|Lentejas (secas)|Lentils (dried)
garbanzo|20516|Garbanzos (secos)|Chickpeas (dried)
garbanzo_c|20507|Garbanzos cocidos|Cooked chickpeas
alubia|20501|Alubias (secas)|Beans (dried)
alubia_c|20502|Alubias cocidas|Cooked beans
alubia_roja|20525|Alubias rojas o negras (secas)|Red or black beans (dried)
alubia_roja_c|20503|Alubias rojas o negras cocidas|Cooked red or black beans
tofu|20904|Tofu|Tofu
pan|7001|Pan de barra|Baguette
pan_molde|7200|Pan de molde o de hamburguesa|Sliced or burger bread
pita|7180|Pan de pita|Pita bread
pan_rallado|7500|Pan rallado|Breadcrumbs
harina|9436|Harina de trigo|Wheat flour
harina_maiz|9545|Harina de maíz|Maize flour
maicena|9510|Maicena|Cornstarch
fecula|9510|Almidón de yuca (como maicena)|Tapioca starch (as cornstarch)
tortilla_maiz|7813|Tortillas de maíz|Corn tortillas
tortilla_trigo|7815|Tortillas de trigo|Wheat tortillas
nachos|38417|Totopos de maíz|Tortilla chips
masa_pizza|37001|Masa de pizza|Pizza dough
masa_empanada|23410|Masa de empanada|Pastry dough
masa_quebrada|23410|Masa quebrada|Shortcrust pastry
filo|23445|Masa filo|Filo pastry
galleta|24000|Galleta|Biscuit
bizcocho|24430|Bizcochos de soletilla|Ladyfingers
cruasan|7603|Cruasán|Croissant
pollo|36016|Pollo con piel (sin hueso)|Chicken with skin (boneless)
pollo_pechuga|36017|Pechuga de pollo|Chicken breast
pollo_muslo|36024|Muslo de pollo (carne)|Chicken thigh meat
alita|36023|Alitas de pollo|Chicken wings
pato|36201|Pato|Duck
conejo|34001|Conejo|Rabbit
cerdo_lomo|28302|Lomo de cerdo|Pork loin
cerdo_guiso|28001|Paleta de cerdo|Pork shoulder
cerdo_picado|30051|Carne picada de cerdo|Minced pork
costilla|28400|Costillas de cerdo|Pork ribs
panceta|28002|Panceta|Pork belly
butifarra|30110|Butifarra o salchicha fresca|Fresh sausage
chorizo|30350|Chorizo (como salami)|Chorizo (as salami)
morcilla|8704|Morcilla|Black pudding
jamon_serrano|28845|Jamón serrano|Serrano ham
jamon_cocido|28900|Jamón cocido|Cooked ham
ternera_picada|6254|Carne picada de ternera|Minced beef
ternera_guiso|6270|Ternera para guisar|Stewing beef
ternera_solomillo|6116|Ternera magra (filete)|Lean beef steak
rabo|6311|Rabo de toro|Oxtail
callos|40502|Callos|Tripe
higado|40106|Hígado|Liver
cordero|21502|Cordero|Lamb
caracol|10008|Caracoles|Snails
bacalao|26043|Bacalao fresco o desalado|Cod
bacalao_salado|26024|Bacalao desalado cocido|Desalted cod
merluza|26044|Merluza|Hake
dorada|26088|Dorada|Gilthead bream
lubina|26072|Lubina|Sea bass
rape|26018|Rape|Monkfish
atun|26053|Atún fresco|Fresh tuna
atun_aceite|26245|Atún en aceite|Tuna in oil
salmon|26036|Salmón|Salmon
sardina|26065|Sardinas|Sardines
boqueron|26079|Boquerones|Fresh anchovies
anchoa|26177|Anchoas en aceite|Anchovies in oil
gamba|10021|Gambas o langostinos|Prawns
calamar|10001|Calamar|Squid
sepia|10016|Sepia|Cuttlefish
pulpo|10018|Pulpo|Octopus
mejillon|10014|Mejillones (sin concha)|Mussels (shelled)
almeja|10017|Almejas (sin concha)|Clams (shelled)
huevo|22000|Huevo|Egg
huevo_duro|22010|Huevo duro|Hard-boiled egg
yema|22002|Yema de huevo|Egg yolk
leche|19033|Leche|Milk
leche_cond|19027|Leche condensada|Condensed milk
leche_coco|18041|Leche de coco|Coconut milk
nata|19415|Nata para cocinar|Cooking cream
nata_agria|19415|Nata agria (como nata)|Sour cream (as cream)
yogur|19593|Yogur natural|Plain yogurt
yogur_griego|19860|Yogur griego|Greek yogurt
tzatziki|19864|Tzatziki|Tzatziki
queso|12726|Queso (tipo cheddar)|Cheese (cheddar type)
queso_curado|12119|Queso curado|Hard cheese
queso_rallado|12115|Queso rallado (emmental)|Grated cheese (emmental)
queso_fresco|19641|Queso fresco, mató o paneer|Fresh cheese, mato or paneer
queso_crema|19666|Queso crema (como petit suisse)|Cream cheese (as petit suisse)
queso_fundido|12300|Queso fundido|Processed cheese
mozzarella|19590|Mozzarella|Mozzarella
parmesano|12120|Parmesano|Parmesan
feta|12061|Queso feta|Feta
mascarpone|19584|Mascarpone|Mascarpone
bechamel|11101|Bechamel|Bechamel
helado|39515|Helado|Ice cream
mayonesa|11054|Mayonesa|Mayonnaise
ketchup|11008|Kétchup|Ketchup
mostaza|11013|Mostaza|Mustard
pesto|11179|Pesto|Pesto
guacamole|25620|Guacamole|Guacamole
soja|11104|Salsa de soja|Soy sauce
ostras|11223|Salsa de ostras|Oyster sauce
nuoc|11194|Salsa de pescado|Fish sauce
miso|20916|Miso|Miso
nori|20987|Alga nori|Nori seaweed
vinagre|11018|Vinagre|Vinegar
vino_blanco|5215|Vino blanco|White wine
vino_tinto|5214|Vino tinto|Red wine
sidra|5006|Sidra|Cider
caballa|26051|Caballa|Mackerel
cigala|10024|Cigalas|Crayfish
acelga|20301|Acelgas|Chard
cafe|18004|Café|Coffee
azucar|31016|Azúcar|Sugar
miel|31008|Miel o sirope|Honey or syrup
mermelada|31037|Mermelada|Jam
chocolate|31005|Chocolate negro|Dark chocolate
cacao|18100|Cacao en polvo|Cocoa powder
crema_cacao|31032|Crema de cacao|Chocolate spread
proteina|0|Proteína en polvo|Protein powder
"""
NOSALT = {'## Desayunos y meriendas', '## Postres'}
SALTY = ('sal', 'soja', 'miso', 'nuoc', 'ostras', 'bacalao_salado')

def ing_table():
    t = {}
    for line in ING.strip().split('\n'):
        k, code, es, en = line.split('|'); t[k] = (code, es, en)
    return t

def own_recipes():
    out, cuisine = [], None
    for line in (pathlib.Path(__file__).parent / 'recetas.txt').read_text(encoding='utf-8').split('\n'):
        if line.startswith('## '): cuisine = line; continue
        if not line or line.startswith('#'): continue
        es, en, rec = line.split('|')
        items = [(a, float(g)) for a, g in (p.split() for p in rec.split(', '))]
        # sal de cocina a los salados que no la lleven ya en una salsa o en un salazón
        if not (es.startswith('*') or cuisine in NOSALT or any(k in SALTY for k, _ in items)): items.append(('sal', 1.5))
        es = es.lstrip('*')
        out.append((cuisine[3:], es, en, 0, items))
    return out

def main():
    if len(sys.argv) > 1 and sys.argv[1] != '-': data = json.load(open(sys.argv[1]))
    else:
        q = {"size": 4000, "_source": ["code", "nomEng", "compos.constNomEng", "compos.compoTeneur"]}
        req = urllib.request.Request('https://ciqual.anses.fr/esearch/aliments/_search', json.dumps(q).encode(), {'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=600) as r: data = json.load(r)
    table = {h['_source']['code']: h['_source'] for h in data['hits']['hits']}
    ings = ing_table()
    from planeat import recipes as pe_recipes
    dishes = own_recipes() + pe_recipes(sys.argv[2] if len(sys.argv) > 2 else None)
    used, keys, rows = [], {}, []
    for k, (code, es, en) in ings.items():
        if k == 'proteina':
            v = None
        else:
            s = table.get(code)
            if not s: sys.exit('Falta el ingrediente ' + k + ' ' + code)
            c = {x['constNomEng']: x['compoTeneur'] for x in s['compos']}
            kcal = val(c.get('Energy, Regulation EU No 1169/2011 (kcal/100g)'))
            if kcal is None: kcal = val(c.get("Energy, N x Jones' factor, with fibres (kcal/100g)"))
            if kcal is None:
                kcal = 0 if k in ('agua', 'sal') else None
            if kcal is None:   # sin energía publicada: factores del Reglamento UE 1169/2011 sobre sus propios macros
                m = [val(c.get(n)) for n in ('Protein (g/100g)', 'Carbohydrate (g/100g)', 'Fat (g/100g)', 'Fibres (g/100g)')]
                if None not in m[:3]: kcal = round(4 * m[0] + 4 * m[1] + 9 * m[2] + 2 * (m[3] or 0))
            if kcal is None: sys.exit('Sin energía: ' + k + ' ' + s['nomEng'])
            v = [kcal] + [val(c.get(n)) for n in ('Protein (g/100g)', 'Carbohydrate (g/100g)', 'Fat (g/100g)', 'Fibres (g/100g)', 'Sugars (g/100g)', 'FA saturated (g/100g)', 'Salt (g/100g)')]
            if k in ('agua', 'sal'): v = [0, 0, 0, 0, 0, 0, 0, v[7] if k == 'sal' else 0]
        if v is None: continue
        keys[k] = len(rows); rows.append([es, en] + v)
    cuisines, out, names = [], [], set()
    for cuisine, es, en, src, items in dishes:
        if es.lower() in names: continue
        if any(k not in keys for k, _ in items): continue   # sin dato de algún ingrediente: fuera
        names.add(es.lower())
        if cuisine not in cuisines: cuisines.append(cuisine)
        out.append([cuisines.index(cuisine), es, en, src, [x for k, g in items for x in (keys[k], round(g, 1))]])
    used = sorted({d[4][i] for d in out for i in range(0, len(d[4]), 2)})
    remap = {o: n for n, o in enumerate(used)}
    for d in out:
        d[4] = [remap[x] if i % 2 == 0 else (int(x) if x == int(x) else x) for i, x in enumerate(d[4])]
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    path = pathlib.Path(__file__).resolve().parent.parent / 'dishes.js'
    path.write_text("'use strict';\n/* Platos como receta por ración. Generado con tools/dishes.py.\n   DISH_ING: [español, inglés, kcal, proteína, carbohidratos, grasa, fibra, azúcares, saturada, sal] por 100 g, de CIQUAL 2025 (Anses, Licence Ouverte).\n   DISHES: [cocina, español, inglés, origen (0 receta tipo nuestra, 1 PLAN'EAT CC BY 4.0), [ingrediente, gramos, ...]]. */\n"
        + 'const CUISINES = ' + j(cuisines) + ';\nconst DISH_ING = [\n' + ',\n'.join(j(rows[i]) for i in used) + '\n];\nconst DISHES = [\n' + ',\n'.join(j(d) for d in out) + '\n];\n', encoding='utf-8')
    print(len(out), 'platos,', len(used), 'ingredientes,', len(cuisines), 'cocinas,', path.stat().st_size, 'bytes')

if __name__ == '__main__': main()
