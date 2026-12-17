"""Dino Racer: CSV -> Data Tables (DT_Species, DT_Handling, DT_Hazards, DT_Pieces, DT_Weapons, DT_Rules).

Before the first run, create the 6 structs by hand in /Game/DinoRacer/Data (unreal-kit/data/STRUCTS.md lists
every field and type). Then: Tools > Execute Python Script... > pick this file.

Re-runnable: an existing Data Table is refilled from its CSV (rows are replaced), so Blueprints that point at
it keep working. A missing struct stops that table with a clear message listing the fields to add.
"""
import csv
import json
import os
import unreal

HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else ""
DATA_DIR = os.path.normpath(os.path.join(HERE, "..", "data")) if HERE else r"C:/dino-racer/unreal-kit/data"
DEST = "/Game/DinoRacer/Data"


def load_struct_defs():
    with open(os.path.join(DATA_DIR, "structs.json"), encoding="utf-8") as fh:
        return json.load(fh)


def check_csv_header(csv_path, fields):
    with open(csv_path, encoding="utf-8", newline="") as fh:
        header = next(csv.reader(fh))
    want = ["Name"] + [f[0] for f in fields]
    if header != want:
        unreal.log_warning(f"[DinoRacer] {os.path.basename(csv_path)} header differs from structs.json; re-run make-data.mjs")
    return header


def get_or_create_table(table_name, struct):
    path = f"{DEST}/{table_name}"
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        table = unreal.load_asset(path)
        # A table made earlier with another struct would silently drop columns: warn.
        try:
            current = table.get_editor_property("row_struct")
            if current != struct:
                unreal.log_warning(f"[DinoRacer] {table_name} uses another row struct; delete it and run again")
        except Exception:
            pass  # UNSURE: row_struct may not be readable from Python on every version; the fill below still works
        return table
    factory = unreal.DataTableFactory()
    factory.set_editor_property("struct", struct)
    table = unreal.AssetToolsHelpers.get_asset_tools().create_asset(table_name, DEST, unreal.DataTable, factory)
    unreal.log(f"[DinoRacer] created {path}")
    return table


def fill(table, csv_path, struct):
    ok = False
    try:
        ok = unreal.DataTableFunctionLibrary.fill_data_table_from_csv_file(table, csv_path)
    except Exception as err:
        unreal.log_warning(f"[DinoRacer] fill_data_table_from_csv_file failed ({err}); trying an import task")
    if ok:
        return True
    # Fallback: the classic CSV import task (re-imports into the same asset).
    task = unreal.AssetImportTask()
    task.set_editor_property("filename", csv_path)
    task.set_editor_property("destination_path", DEST)
    task.set_editor_property("destination_name", table.get_name())
    task.set_editor_property("automated", True)
    task.set_editor_property("replace_existing", True)
    task.set_editor_property("save", True)
    factory = unreal.CSVImportFactory()
    settings = factory.get_editor_property("automated_import_settings")
    settings.set_editor_property("import_type", unreal.CSVImportType.ECSV_DATA_TABLE)
    settings.set_editor_property("import_row_struct", struct)
    factory.set_editor_property("automated_import_settings", settings)
    task.set_editor_property("factory", factory)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return bool(task.get_editor_property("imported_object_paths"))


def main():
    if not unreal.EditorAssetLibrary.does_directory_exist(DEST):
        unreal.EditorAssetLibrary.make_directory(DEST)
    defs = load_struct_defs()
    done, failed = [], []
    for struct_name, d in defs.items():
        table_name = d["table"]
        csv_path = os.path.join(DATA_DIR, f"{table_name}.csv").replace("\\", "/")
        struct_path = f"{DEST}/{struct_name}"
        if not unreal.EditorAssetLibrary.does_asset_exist(struct_path):
            fields = "\n".join(f"    {f[0]} : {f[1]}" for f in d["fields"])
            unreal.log_error(
                f"[DinoRacer] MISSING STRUCT {struct_path}. Create it (right click > Blueprint > Structure) "
                f"with these variables, save, and run this script again:\n{fields}"
            )
            failed.append(table_name)
            continue
        struct = unreal.load_asset(struct_path)
        check_csv_header(csv_path, d["fields"])
        table = get_or_create_table(table_name, struct)
        if fill(table, csv_path, struct):
            unreal.EditorAssetLibrary.save_loaded_asset(table)
            rows = unreal.DataTableFunctionLibrary.get_data_table_row_names(table)
            unreal.log(f"[DinoRacer] {table_name}: {len(rows)} rows ({', '.join(str(r) for r in rows)})")
            done.append(table_name)
        else:
            unreal.log_error(f"[DinoRacer] {table_name}: CSV import failed. Open the Output Log for the column it rejected "
                             "(usually a field name typo or a wrong type in the struct)")
            failed.append(table_name)
    unreal.log(f"[DinoRacer] data tables done: {len(done)} ok, {len(failed)} failed {failed if failed else ''}")


main()
