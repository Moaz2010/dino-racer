"""Dino Racer: step 1 of the Unreal kit. Creates the content folders and checks the project settings.

Run inside the Unreal Editor (Python Editor Script Plugin + Editor Scripting Utilities enabled):
    Tools > Execute Python Script... > pick this file
or in the Output Log, switch the command box from "Cmd" to "Python" and type:
    exec(open(r"C:/path/to/dino-racer/unreal-kit/scripts/setup_project.py").read())

Safe to run again: it only creates what is missing and never deletes or overwrites anything.
"""
import unreal

ROOT = "/Game/DinoRacer"
FOLDERS = [
    "Blueprints",
    "Blueprints/Hazards",
    "Blueprints/Weapons",
    "Data",
    "Input",
    "Meshes",
    "Meshes/Dinos",
    "Meshes/Track",
    "Meshes/Hazards",
    "Meshes/Items",
    "Meshes/Misc",
    "Materials",
    "UI",
    "Maps",
    "FX",
]

# Structs the Data Tables need (create them by hand: see unreal-kit/data/STRUCTS.md).
STRUCTS = ["S_Species", "S_Handling", "S_Hazard", "S_Piece", "S_Weapon", "S_Rules"]


def make_folders():
    made = 0
    for sub in [""] + FOLDERS:
        path = f"{ROOT}/{sub}" if sub else ROOT
        if not unreal.EditorAssetLibrary.does_directory_exist(path):
            unreal.EditorAssetLibrary.make_directory(path)
            made += 1
            unreal.log(f"[DinoRacer] made {path}")
    unreal.log(f"[DinoRacer] folders ready ({made} new)")


def check_settings():
    """Local multiplayer needs two settings in Project Settings > Maps & Modes > Local Multiplayer.

    We try to set them from Python; if that fails, the log says what to click.
    """
    # UNSURE: GameMapsSettings property names in Python are use_splitscreen and
    # skip_assigning_gamepad_to_player1 (from bUseSplitscreen / bSkipAssigningGamepadToPlayer1).
    # Setting a config default from Python changes it for this session; the editor saves it to
    # DefaultEngine.ini only when the settings page is saved, so we also print the manual step.
    try:
        settings = unreal.get_default_object(unreal.GameMapsSettings)
        settings.set_editor_property("use_splitscreen", False)
        settings.set_skip_assigning_gamepad_to_player1(True)  # not an editor property (checked on UE 5.9)
        unreal.log("[DinoRacer] set Use Splitscreen = off, Skip Assigning Gamepad to Player 1 = on (this session)")
    except Exception as err:  # fallback: tell the person what to click
        unreal.log_warning(f"[DinoRacer] could not set local multiplayer settings from Python ({err})")
    unreal.log_warning(
        "[DinoRacer] MANUAL CHECK: Project Settings > Maps & Modes > Local Multiplayer: "
        "Use Splitscreen = OFF, Skip Assigning Gamepad to Player 1 = ON. "
        "Then Project Settings > Engine > Input: Default Player Input Class = EnhancedPlayerInput, "
        "Default Input Component Class = EnhancedInputComponent (the UE 5 default)."
    )


def check_structs():
    missing = []
    for name in STRUCTS:
        if not unreal.EditorAssetLibrary.does_asset_exist(f"{ROOT}/Data/{name}"):
            missing.append(name)
    if missing:
        unreal.log_warning(
            "[DinoRacer] structs still to create by hand in /Game/DinoRacer/Data: "
            + ", ".join(missing)
            + " (field lists: unreal-kit/data/STRUCTS.md)"
        )
    else:
        unreal.log("[DinoRacer] all 6 structs exist: run import_data_tables.py next")


make_folders()
check_settings()
check_structs()
unreal.log("[DinoRacer] setup_project.py done. Next: import_assets.py")
