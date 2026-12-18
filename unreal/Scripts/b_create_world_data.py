# OWNER: B (world). Port step 1: creates the world Data Tables in the Unreal project and fills them from
# unreal/Data/DT_World.json, DT_Pieces.json and DT_Hazards.json (made by src/world/exportUnreal.js).
#
# Run inside the Unreal Editor (needs the Python Editor Script Plugin):
#   Tools > Execute Python Script...  and pick this file.
# Safe to run again: it refills the tables (re-export on the web, copy the JSON files, run again).
#
# BEFORE the first run, make the three row structs by hand (Python cannot add struct members in a Blueprint-only
# project). Content Browser > /Game/World/Data > right click > Blueprint > Structure. Member names and types
# exactly as in docs/handoff/2026-12-17-world-to-unreal.md, section 2 ("Row structs"):
#   S_World      S_PieceRow      S_HazardRow
# The script stops with a clear message if one is missing.
#
# NOT TESTED in Unreal yet (written on the web laptop). The JSON files were checked against the web data.
import os
import unreal

FOLDER = "/Game/World/Data"
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, "..", "Data"))

# Data Table name -> (row struct name, JSON file)
TABLES = {
    "DT_World": ("S_World", "DT_World.json"),
    "DT_Pieces": ("S_PieceRow", "DT_Pieces.json"),
    "DT_Hazards": ("S_HazardRow", "DT_Hazards.json"),
}

asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
eal = unreal.EditorAssetLibrary
dtl = unreal.DataTableFunctionLibrary


def load_struct(name):
    path = f"{FOLDER}/{name}"
    if not eal.does_asset_exist(path):
        return None
    return eal.load_asset(path)


def get_table(name, row_struct):
    """Load the Data Table, or create it with the given row struct."""
    path = f"{FOLDER}/{name}"
    if eal.does_asset_exist(path):
        return eal.load_asset(path)
    factory = unreal.DataTableFactory()
    factory.set_editor_property("struct", row_struct)
    return asset_tools.create_asset(name, FOLDER, unreal.DataTable, factory)


def fill(table, json_path, row_struct):
    """Replace all rows with the ones in the JSON file. Member names in the JSON = struct member names."""
    try:
        ok = dtl.fill_data_table_from_json_file(table, json_path, row_struct)
    except TypeError:  # older engine versions have no row-struct argument
        ok = dtl.fill_data_table_from_json_file(table, json_path)
    return ok


def main():
    missing = [s for s, _ in TABLES.values() if load_struct(s) is None]
    if missing:
        unreal.log_error(
            "World data: make these structs first in " + FOLDER + ": " + ", ".join(missing)
            + " (members in the port plan, section 2). Nothing was changed."
        )
        return

    for table_name, (struct_name, file_name) in TABLES.items():
        row_struct = load_struct(struct_name)
        json_path = os.path.join(DATA, file_name)
        if not os.path.exists(json_path):
            unreal.log_error(f"World data: {json_path} not found. Copy unreal/Data from the repo.")
            continue
        table = get_table(table_name, row_struct)
        if not fill(table, json_path, row_struct):
            unreal.log_error(
                f"World data: {table_name} did not fill. Check the Output Log above for the member name it did "
                f"not find, and compare {struct_name} with the plan."
            )
            continue
        eal.save_loaded_asset(table)
        rows = [str(r) for r in dtl.get_data_table_row_names(table)]
        unreal.log(f"World data: {table_name} has {len(rows)} rows: {', '.join(rows)}")

    unreal.log("World data: done. Expected rows: DT_World 1 (Default), DT_Pieces 7, DT_Hazards 5.")


main()
