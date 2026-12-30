"""Platos españoles y catalanes de PLAN'EAT Expert-Curated Meal Database (CC BY 4.0, https://doi.org/10.5281/zenodo.20730330).
Cambios respecto al original: nombres en castellano e ingredientes pasados a los de CIQUAL (tabla MAP)."""
import csv, io, urllib.request, zipfile, pathlib

URL = 'https://zenodo.org/api/records/20730330/files/'
# id de la fila en Spanish_Dishes.csv|cocina|español|inglés. Solo los que no están ya en recetas.txt.
PICK = """
51|Española|Hígado encebollado|Liver with onion
54|Catalana|Calamares rellenos a la antigua|Stuffed squid with pine nuts
55|Española|Croquetas de bacalao (6)|Salt cod croquettes (6)
62|Española|Ternera a la jardinera|Beef with garden vegetables
64|Española|Garbanzos con pulpo|Chickpeas with octopus
73|Española|Caballa en escabeche|Pickled mackerel
76|Española|Chipirones encebollados|Baby squid with onion
80|Catalana|Brandada de bacalao con tostada|Cod brandade on toast
83|Española|Guisantes con beicon|Peas with bacon
87|Española|Calamares al ajillo|Garlic squid
88|Española|Patatas rellenas de carne|Stuffed potatoes
93|Española|Pollo a la sidra|Chicken in cider
123|Catalana|Canelones de pescado|Fish cannelloni
128|Española|Conejo con champiñones|Rabbit with mushrooms
135|Italiana|Arroz a la milanesa|Milanese rice
136|Española|Dorada en adobo|Marinated bream
137|Española|Coliflor con alubias|Cauliflower with butter beans
156|Catalana|Fideuá con sepia y cigalas|Fideua with cuttlefish and crayfish
160|Española|Arroz con calamares y alcachofas|Squid and artichoke rice
164|Española|Alubias con acelgas|Beans with chard
170|Española|Sopa de merluza|Hake soup
"""
# comienzo del nombre en CoFID → ingrediente de dishes.py (None: se omite, aporta casi nada)
MAP = [
    ('Liver, pig', 'higado'), ('Onions', 'cebolla'), ('Wine, white', 'vino_blanco'), ('Wine, red', 'vino_tinto'), ('Cider', 'sidra'),
    ('Oil, olive', 'aceite'), ('Salt', 'sal'), ('Pepper, black', None), ('Pepper, white', None), ('Pepper, cayenne', None), ('Bay leaf', None),
    ('Squid', 'calamar'), ('Beef, mince', 'ternera_picada'), ('Beef, stewing', 'ternera_guiso'), ('Pork, mince', 'cerdo_picado'), ('Pine nuts', 'pinones'), ('Almonds', 'almendra'),
    ('Tomato sauce', 'tomate_frito'), ('Sauce, tomato', 'tomate_frito'), ('Tomatoes', 'tomate'), ('Bread, white, sliced, fried', 'pan_rallado'), ('Bread', 'pan'),
    ('Milk', 'leche'), ('Garlic', 'ajo'), ('Butter', 'mantequilla'), ('Flour, wheat', 'harina'), ('Cod, dried, salted, boiled', 'bacalao_salado'), ('Cod, flesh only, raw', 'bacalao'),
    ('Eggs, chicken', 'huevo'), ('Carrots', 'zanahoria'), ('Peas', 'guisante'), ('Beans, chick peas, Kabuli, whole, dried', 'garbanzo'), ('Octopus', 'pulpo'),
    ('Mackerel', 'caballa'), ('Vinegar', 'vinagre'), ('Parsley', 'perejil'), ('Bacon', 'panceta'), ('Potatoes', 'patata'), ('Aubergine', 'berenjena'),
    ('Cheese, Emmental', 'queso_rallado'), ('Cheese, Parmesan', 'parmesano'), ('Oregano', None), ('Chicken, leg', 'pollo'),
    ('Pasta, white', 'pasta'), ('Leeks', 'puerro'), ('Hake', 'merluza'), ('Rabbit', 'conejo'), ('Mushrooms', 'champinon'),
    ('Rice, white', 'arroz'), ('Ham', 'jamon_cocido'), ('Water', 'agua'), ('Bream', 'dorada'), ('Cauliflower', 'coliflor'),
    ('Beans, butter', 'alubia_c'), ('Beans, haricot, whole, dried, raw', 'alubia'), ('Noodles, egg', 'pasta'), ('Prawns', 'gamba'), ('Crayfish', 'cigala'),
    ('Cuttlefish', 'sepia'), ('Paprika', 'pimenton'), ('Artichoke', 'alcachofa'), ('Chard', 'acelga'),
]

def alias(name):
    for prefix, k in MAP:
        if name.startswith(prefix): return k
    raise SystemExit('PLAN\'EAT: ingrediente sin equivalencia: ' + name)

def recipes(path=None):
    if path: text = pathlib.Path(path).read_text(encoding='utf-8-sig')
    else:
        with urllib.request.urlopen(URL, timeout=300) as r: files = __import__('json').load(r)['entries']
        z = next(f for f in files if f['key'].endswith('.zip'))
        with urllib.request.urlopen(z['links']['content'], timeout=300) as r: zf = zipfile.ZipFile(io.BytesIO(r.read()))
        text = zf.read(next(n for n in zf.namelist() if n.endswith('Spanish_Dishes.csv'))).decode('utf-8-sig')
    rows = {r[0]: r for r in list(csv.reader(io.StringIO(text)))[1:] if r}
    out = []
    for line in PICK.strip().split('\n'):
        rid, cuisine, es, en = line.split('|')
        r = rows[rid]
        items = [(alias(r[i + 1]), float(r[i + 2])) for i in range(4, len(r) - 2, 3) if r[i + 1].strip()]
        out.append((cuisine, es, en, 1, [(k, g) for k, g in items if k]))
    return out
