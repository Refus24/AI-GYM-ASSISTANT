"""The USDA importer turns FoodData Central CSV zips into data/catalogue/usda_foods.csv rows.

The zips are built here in the same layout and column names that FoodData Central uses, so the test
runs without the internet.
"""

import csv
import io
import zipfile

from server.training import import_usda_foods as usda


def _csv(rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerows(rows)
    return buf.getvalue()


def _zip(path, data_type, foods, nutrients, portions=()):
    nutrient = [
        ["id", "name", "unit_name", "nutrient_nbr", "rank"],
        ["1003", "Protein", "G", "203", "600"],
        ["1004", "Total lipid (fat)", "G", "204", "800"],
        ["1005", "Carbohydrate, by difference", "G", "205", "1110"],
        ["1008", "Energy", "KCAL", "208", "300"],
        ["2047", "Energy (Atwater General Factors)", "KCAL", "957", "280"],
    ]
    category = [
        ["id", "code", "description"],
        ["5", "0500", "Poultry Products"],
        ["2", "0200", "Spices and Herbs"],
        ["14", "1400", "Beverages"],
    ]
    food = [["fdc_id", "data_type", "description", "food_category_id", "publication_date"]]
    food += [[fid, data_type, desc, cat, "2019-04-01"] for fid, desc, cat in foods]
    fn = [["id", "fdc_id", "nutrient_id", "amount", "data_points", "derivation_id", "min", "max"]]
    fn += [[str(i), fid, nid, amt, "", "", "", ""] for i, (fid, nid, amt) in enumerate(nutrients)]
    portion = [
        ["id", "fdc_id", "seq_num", "amount", "measure_unit_id", "portion_description", "modifier"]
        + ["gram_weight", "data_points", "footnote", "min_year_acquired"]
    ]
    portion += [[str(i), *p] for i, p in enumerate(portions)]
    folder = "FoodData_Central_csv/"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr(folder + "nutrient.csv", _csv(nutrient))
        z.writestr(folder + "food_category.csv", _csv(category))
        z.writestr(folder + "food.csv", _csv(food))
        z.writestr(folder + "food_nutrient.csv", _csv(fn))
        z.writestr(folder + "food_portion.csv", _csv(portion))
    return path


def test_sr_legacy_rows_keep_values_ids_and_servings(tmp_path):
    z = _zip(
        tmp_path / "sr.zip",
        "sr_legacy_food",
        foods=[
            ("171477", "Chicken, broilers or fryers, breast, meat only, cooked, roasted", "5"),
            ("170931", "Spices, pepper, black", "2"),
            ("999", "Something without carbs listed", "5"),
        ],
        nutrients=[
            ("171477", "1003", "31.02"),
            ("171477", "1004", "3.57"),
            ("171477", "1005", "0"),
            ("171477", "1008", "165"),
            ("170931", "1003", "10.4"),
            ("170931", "1004", "3.26"),
            ("170931", "1005", "63.95"),
            ("170931", "1008", "251"),
            ("999", "1003", "20"),
            ("999", "1004", "5"),
        ],
        portions=[
            ("171477", "2", "1", "9999", "", "cup, chopped or diced", "140", "", "", ""),
            ("171477", "1", "0.5", "9999", "", "breast, bone and skin removed", "86", "", "", ""),
        ],
    )
    rows = usda.convert(z, "sr_legacy_food")
    assert len(rows) == 1  # spices are left out, and the food without carbs is skipped
    r = rows[0]
    assert r["fdc_id"] == 171477
    assert r["category"] == "meat"
    assert (r["kcal_per_100g"], r["protein_g"], r["carbs_g"], r["fat_g"]) == (165, 31.0, 0.0, 3.6)
    assert r["typical_serving_g"] == 86  # the first portion (lowest seq_num)
    assert "breast" in r["serving_label"]
    assert r["kcal_check_pct"] < 10


def test_foundation_wins_over_sr_legacy_and_missing_kcal_uses_atwater(tmp_path):
    sr = _zip(
        tmp_path / "sr.zip",
        "sr_legacy_food",
        foods=[("1", "Milk, whole", "14")],
        nutrients=[
            ("1", "1003", "3.2"),
            ("1", "1004", "3.3"),
            ("1", "1005", "4.6"),
            ("1", "1008", "61"),
        ],
    )
    fo = _zip(
        tmp_path / "fo.zip",
        "foundation_food",
        foods=[("2", "Milk, whole", "14"), ("3", "Sample only", "14")],
        nutrients=[
            ("2", "1003", "3.3"),
            ("2", "1004", "3.2"),
            ("2", "1005", "4.6"),
            ("2", "2047", "60"),
        ],
    )
    rows = usda.merge(usda.convert(sr, "sr_legacy_food"), usda.convert(fo, "foundation_food"))
    assert [r["fdc_id"] for r in rows] == [2]
    assert rows[0]["kcal_per_100g"] == 60
    assert "Atwater" in rows[0]["note"]


def test_written_file_has_the_columns_the_catalogue_reads(tmp_path):
    out = tmp_path / "usda_foods.csv"
    usda.write(
        [
            {
                "fdc_id": 1,
                "food": "Test",
                "category": "meat",
                "kcal_per_100g": 100,
                "protein_g": 20,
                "carbs_g": 0,
                "fat_g": 2,
                "typical_serving_g": 100,
                "serving_label": "100 g",
                "usda_category": "Poultry Products",
                "data_type": "sr_legacy_food",
                "kcal_check_pct": 2.0,
                "note": "",
            }
        ],
        out,
    )
    header = out.read_text(encoding="utf-8").splitlines()[0].split(",")
    assert header == usda.COLUMNS
