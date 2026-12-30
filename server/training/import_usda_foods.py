"""Import real food values from USDA FoodData Central into data/catalogue/usda_foods.csv.

Source: USDA FoodData Central (https://fdc.nal.usda.gov/), public domain. Two datasets are used:
  - SR Legacy (April 2018): about 7,800 common foods, the classic USDA nutrient database.
  - Foundation Foods: newer lab analyses of basic foods. When a food is in both, Foundation wins.

Every row keeps its FDC id, so anyone can check a value at https://fdc.nal.usda.gov/food-details/<id>/nutrients

Run:   python run.py foods                       (downloads both zips into data/usda/, then converts)
       python run.py foods --sr path/to/sr.zip --foundation path/to/foundation.zip   (zips you downloaded)
Then:  python run.py catalogue                   (writes app/src/data/usdaFoods.js for the app)
"""

import argparse
import csv
import io
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "data" / "catalogue" / "usda_foods.csv"
DOWNLOADS = ROOT / "data" / "usda"

BASE = "https://fdc.nal.usda.gov/fdc-datasets/"
SR_ZIP = "FoodData_Central_sr_legacy_food_csv_2018-04.zip"
# Newest first; the first one that downloads is used.
FOUNDATION_ZIPS = (
    "FoodData_Central_foundation_food_csv_2026-10-29.zip",
    "FoodData_Central_foundation_food_csv_2026-04-30.zip",
    "FoodData_Central_foundation_food_csv_2025-12-18.zip",
)

COLUMNS = [
    "fdc_id",
    "food",
    "category",
    "kcal_per_100g",
    "protein_g",
    "carbs_g",
    "fat_g",
    "typical_serving_g",
    "serving_label",
    "usda_category",
    "data_type",
    "kcal_check_pct",
    "note",
]

# USDA category (lower case) -> the app's category. Categories mapped to None are left out.
CATEGORY = {
    "dairy and egg products": "dairy_eggs",
    "fats and oils": "nuts_fats",
    "nut and seed products": "nuts_fats",
    "poultry products": "meat",
    "pork products": "meat",
    "beef products": "meat",
    "lamb, veal, and game products": "meat",
    "sausages and luncheon meats": "meat",
    "finfish and shellfish products": "fish",
    "fruits and fruit juices": "fruit",
    "vegetables and vegetable products": "vegetables",
    "legumes and legume products": "legumes",
    "cereal grains and pasta": "grains",
    "breakfast cereals": "grains",
    "baked products": "grains",
    "sweets": "sweets",
    "beverages": "drinks",
    "snacks": "snacks",
    "fast foods": "fast_food",
    "restaurant foods": "fast_food",
    "soups, sauces, and gravies": "meals",
    "meals, entrees, and side dishes": "meals",
    "spices and herbs": None,  # used by the gram, not worth logging
    "baby foods": None,
    "american indian/alaska native foods": None,
}

# Nutrients by (name, unit) as they appear in nutrient.csv, with the usual FDC ids as a fallback.
NUTRIENTS = {
    "kcal": [("energy", "kcal", 1008)],
    "kcal_atwater": [
        ("energy (atwater general factors)", "kcal", 2047),
        ("energy (atwater specific factors)", "kcal", 2048),
    ],
    "protein": [("protein", "g", 1003)],
    "fat": [("total lipid (fat)", "g", 1004)],
    "carbs": [
        ("carbohydrate, by difference", "g", 1005),
        ("carbohydrate, by summation", "g", 1050),
    ],
}


def _download(name):
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    path = DOWNLOADS / name
    if path.exists() and path.stat().st_size > 0:
        return path
    print(f"Downloading {BASE + name} ...")
    req = urllib.request.Request(BASE + name, headers={"User-Agent": "ai-gym-assistant-import"})
    with urllib.request.urlopen(req, timeout=300) as r, open(path, "wb") as f:
        f.write(r.read())
    return path


def _tables(zip_path):
    """{'food.csv': [rows], ...} for the CSV files we need, wherever they sit inside the zip."""
    wanted = {
        "food.csv",
        "food_nutrient.csv",
        "nutrient.csv",
        "food_portion.csv",
        "food_category.csv",
    }
    out = {}
    with zipfile.ZipFile(zip_path) as z:
        for info in z.infolist():
            name = info.filename.rsplit("/", 1)[-1]
            if name in wanted:
                with z.open(info) as raw:
                    text = io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")
                    out[name] = list(csv.DictReader(text))
    missing = wanted - set(out)
    if missing - {"food_portion.csv"}:
        sys.exit(f"{zip_path} is missing {sorted(missing)}; is it a FoodData Central CSV zip?")
    out.setdefault("food_portion.csv", [])
    return out


def _nutrient_ids(nutrient_rows):
    by_name = {}
    for r in nutrient_rows:
        key = (r.get("name", "").strip().lower(), r.get("unit_name", "").strip().lower())
        by_name[key] = int(r["id"])
    ids = {}
    for what, options in NUTRIENTS.items():
        ids[what] = [by_name.get((name, unit), fallback) for name, unit, fallback in options]
    return ids


def _num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def convert(zip_path, data_type):
    """Rows for one FDC zip. data_type is 'sr_legacy_food' or 'foundation_food'."""
    t = _tables(zip_path)
    ids = _nutrient_ids(t["nutrient.csv"])
    wanted_ids = {i for options in ids.values() for i in options}
    categories = {r["id"]: r["description"] for r in t["food_category.csv"]}
    foods = {r["fdc_id"]: r for r in t["food.csv"] if r.get("data_type") == data_type}

    amounts = {}
    for r in t["food_nutrient.csv"]:
        if r["fdc_id"] in foods:
            nid = int(float(r["nutrient_id"]))
            if nid in wanted_ids and _num(r["amount"]) is not None:
                amounts.setdefault(r["fdc_id"], {})[nid] = float(r["amount"])

    portions = {}
    for r in t["food_portion.csv"]:
        g = _num(r.get("gram_weight"))
        if r["fdc_id"] in foods and g and g > 0:
            seq = _num(r.get("seq_num")) or 999
            if r["fdc_id"] not in portions or seq < portions[r["fdc_id"]][0]:
                label = " ".join(
                    x
                    for x in (
                        r.get("amount", ""),
                        r.get("modifier", ""),
                        r.get("portion_description", ""),
                    )
                    if x and x.strip() and x.strip() != "Quantity not specified"
                ).strip()
                portions[r["fdc_id"]] = (seq, g, label)

    rows, skipped = [], {"category": 0, "nutrients": 0, "impossible": 0}
    for fid, food in foods.items():
        usda_cat = categories.get(food.get("food_category_id", ""), "")
        app_cat = CATEGORY.get(usda_cat.strip().lower(), "other")
        if app_cat is None:
            skipped["category"] += 1
            continue
        a = amounts.get(fid, {})

        def first(what, a=a):
            return next((a[i] for i in ids[what] if i in a), None)

        p, f, c = first("protein"), first("fat"), first("carbs")
        if p is None or f is None or c is None:
            skipped["nutrients"] += 1
            continue
        if p + f + c > 100.5 or min(p, f, c) < 0:
            skipped["impossible"] += 1
            continue
        kcal, note = first("kcal"), ""
        if kcal is None:
            kcal = first("kcal_atwater")
            note = "kcal from USDA Atwater factors"
        if kcal is None:
            kcal = 4 * p + 4 * c + 9 * f
            note = "kcal worked out from protein, carbs and fat"
        from_macros = 4 * p + 4 * c + 9 * f
        check = abs(kcal - from_macros) / kcal * 100 if kcal > 0 else 0.0
        if "alcohol" in food["description"].lower() or (app_cat == "drinks" and check > 25):
            note = (note + "; " if note else "") + "part of the calories may come from alcohol"
        serving = portions.get(fid)
        grams = min(500.0, max(5.0, serving[1])) if serving else 100.0
        rows.append(
            {
                "fdc_id": int(fid),
                "food": food["description"].strip(),
                "category": app_cat,
                "kcal_per_100g": round(kcal),
                "protein_g": round(p, 1),
                "carbs_g": round(c, 1),
                "fat_g": round(f, 1),
                "typical_serving_g": round(grams),
                "serving_label": serving[2] if serving else "100 g",
                "usda_category": usda_cat,
                "data_type": data_type,
                "kcal_check_pct": round(check, 1),
                "note": note,
            }
        )
    print(f"{Path(zip_path).name}: {len(rows)} foods kept, skipped {skipped}")
    return rows


def merge(sr_rows, foundation_rows):
    """Foundation first (newer lab values); an SR Legacy food with the same name is dropped."""
    seen, out = set(), []
    for r in foundation_rows + sr_rows:
        key = r["food"].lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(r)
    return sorted(out, key=lambda r: (r["category"], r["food"].lower()))


def write(rows, path=OUT):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, lineterminator="\r\n")
        w.writeheader()
        w.writerows(rows)
    print(
        f"Wrote {len(rows)} foods to {path.relative_to(ROOT) if path.is_relative_to(ROOT) else path}"
    )


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--sr", help="SR Legacy CSV zip you already downloaded")
    ap.add_argument("--foundation", help="Foundation Foods CSV zip you already downloaded")
    ap.add_argument("--no-foundation", action="store_true", help="use SR Legacy only")
    args = ap.parse_args(argv)

    sr_zip = Path(args.sr) if args.sr else _download(SR_ZIP)
    foundation_rows = []
    if not args.no_foundation:
        fz = Path(args.foundation) if args.foundation else None
        if fz is None:
            for name in FOUNDATION_ZIPS:
                try:
                    fz = _download(name)
                    break
                except OSError as e:
                    print(f"  could not download {name}: {e}")
        if fz is not None:
            foundation_rows = convert(fz, "foundation_food")
    write(merge(convert(sr_zip, "sr_legacy_food"), foundation_rows))
    print("Next: python run.py catalogue")


if __name__ == "__main__":
    main()
