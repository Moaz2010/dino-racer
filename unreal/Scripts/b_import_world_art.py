# OWNER: B (world). Port step 2: imports the track cells and stone textures from the repo into the Unreal project,
# builds M_Stone and M_Checker, puts them on the cells, turns on "complex as simple" collision (for the OnTrack
# trace) and checks the size and direction of the cells.
#
# Run inside the Unreal Editor (needs the Python Editor Script Plugin and the glTF importer, on by default in UE5):
#   Tools > Execute Python Script...  and pick this file.
# Safe to run again (re-imports and replaces).
#
# Makes:
#   /Game/World/Textures  T_Stone_BaseColor, T_Stone_Normal_DX (normal map), T_Stone_Roughness (linear), T_Checker
#   /Game/World/Materials M_Stone (base colour, normal, roughness), M_Checker
#   /Game/World/Meshes    SM_Cell_Straight, SM_Cell_TurnLeft, SM_Cell_TurnRight, SM_Cell_Finish
#
# NOT TESTED in Unreal yet (written on the web laptop). Read the Output Log after the run: the last lines say if
# the cells came in at the right size and direction.
import os
import unreal

ROOT = "/Game/World"
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
MODELS = os.path.join(REPO, "public", "assets", "models")
TEXTURES = os.path.join(REPO, "public", "assets", "textures")

# repo file -> Unreal asset name
MESHES = {
    "track_cell_straight.glb": "SM_Cell_Straight",
    "track_cell_turn_left.glb": "SM_Cell_TurnLeft",
    "track_cell_turn_right.glb": "SM_Cell_TurnRight",
    "track_cell_finish.glb": "SM_Cell_Finish",
}
TEXTURE_FILES = ["T_Stone_BaseColor.png", "T_Stone_Normal_DX.png", "T_Stone_Roughness.png", "T_Checker.png"]

asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
eal = unreal.EditorAssetLibrary
mel = unreal.MaterialEditingLibrary


def import_files(files, folder):
    """Import files into a content folder without any dialog. Returns the imported asset paths."""
    tasks = []
    for f in files:
        t = unreal.AssetImportTask()
        t.set_editor_property("filename", f)
        t.set_editor_property("destination_path", folder)
        t.set_editor_property("automated", True)  # no dialogs
        t.set_editor_property("replace_existing", True)
        t.set_editor_property("save", True)
        tasks.append(t)
    asset_tools.import_asset_tasks(tasks)
    return [[str(p) for p in t.get_editor_property("imported_object_paths")] for t in tasks]


def textures():
    folder = f"{ROOT}/Textures"
    import_files([os.path.join(TEXTURES, f) for f in TEXTURE_FILES], folder)
    tex = {}
    for f in TEXTURE_FILES:
        name = f[:-4]
        tex[name] = eal.load_asset(f"{folder}/{name}")
    # The normal map is already DirectX style (green flipped on export): mark it as a normal map, no flip.
    n = tex["T_Stone_Normal_DX"]
    n.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
    n.set_editor_property("srgb", False)
    n.set_editor_property("flip_green_channel", False)
    # Roughness is data, not colour: linear.
    r = tex["T_Stone_Roughness"]
    r.set_editor_property("srgb", False)
    r.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_MASKS)
    for t in tex.values():
        eal.save_loaded_asset(t)
    return tex


def fresh_material(name):
    folder = f"{ROOT}/Materials"
    path = f"{folder}/{name}"
    if eal.does_asset_exist(path):
        m = eal.load_asset(path)
        mel.delete_all_material_expressions(m)
        return m
    return asset_tools.create_asset(name, folder, unreal.Material, unreal.MaterialFactoryNew())


def sampler(mat, texture, x, y, kind):
    s = mel.create_material_expression(mat, unreal.MaterialExpressionTextureSample, x, y)
    s.set_editor_property("texture", texture)
    s.set_editor_property("sampler_type", kind)
    return s


def materials(tex):
    MP = unreal.MaterialProperty
    ST = unreal.MaterialSamplerType

    stone = fresh_material("M_Stone")
    base = sampler(stone, tex["T_Stone_BaseColor"], -400, -200, ST.SAMPLERTYPE_COLOR)
    normal = sampler(stone, tex["T_Stone_Normal_DX"], -400, 50, ST.SAMPLERTYPE_NORMAL)
    rough = sampler(stone, tex["T_Stone_Roughness"], -400, 300, ST.SAMPLERTYPE_MASKS)
    mel.connect_material_property(base, "RGB", MP.MP_BASE_COLOR)
    mel.connect_material_property(normal, "RGB", MP.MP_NORMAL)
    mel.connect_material_property(rough, "R", MP.MP_ROUGHNESS)
    mel.recompile_material(stone)
    eal.save_loaded_asset(stone)

    checker = fresh_material("M_Checker")
    c = sampler(checker, tex["T_Checker"], -400, -100, ST.SAMPLERTYPE_COLOR)
    r = mel.create_material_expression(checker, unreal.MaterialExpressionConstant, -400, 150)
    r.set_editor_property("r", 0.7)
    mel.connect_material_property(c, "RGB", MP.MP_BASE_COLOR)
    mel.connect_material_property(r, "", MP.MP_ROUGHNESS)
    mel.recompile_material(checker)
    eal.save_loaded_asset(checker)
    return stone, checker


def meshes(stone, checker):
    folder = f"{ROOT}/Meshes"
    out = {}
    for file_name, name in MESHES.items():
        imported = import_files([os.path.join(MODELS, file_name)], folder)[0]
        sm_paths = [p for p in imported if isinstance(eal.load_asset(p), unreal.StaticMesh)]
        if len(sm_paths) != 1:
            unreal.log_error(f"World art: {file_name} gave {len(sm_paths)} static meshes (expected 1): {sm_paths}")
            continue
        target = f"{folder}/{name}"
        src = sm_paths[0].split(".")[0]
        if src != target:
            if eal.does_asset_exist(target):
                eal.delete_asset(target)
            eal.rename_asset(src, target)
        mesh = eal.load_asset(target)

        # Materials by slot name (the glTF material names), stone if the name is unknown.
        slots = mesh.get_editor_property("static_materials")
        for i, slot in enumerate(slots):
            slot_name = str(slot.get_editor_property("material_slot_name"))
            mesh.set_material(i, checker if "Checker" in slot_name else stone)

        # The OnTrack trace hits the real triangles (complex collision used as simple).
        body = mesh.get_editor_property("body_setup")
        if body:
            body.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
        eal.save_loaded_asset(mesh)
        out[name] = mesh
    return out


def check(meshes_by_name):
    """Size and direction check. Expected for every cell: X -600..600, Y -608..608 (rock sides stick out a bit
    across the road), Z -150..0. The road of a straight cell runs along X (the driving direction at the start)."""
    sm = meshes_by_name.get("SM_Cell_Straight")
    if not sm:
        return
    box = sm.get_bounding_box()
    lo, hi = box.min, box.max
    size = (hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
    unreal.log(f"World art: SM_Cell_Straight size X {size[0]:.0f}, Y {size[1]:.0f}, Z {size[2]:.0f} cm "
               f"(expected about 1200, 1216, 150)")
    if size[0] < 100:
        unreal.log_error("World art: the cells are 100 times too small: set the import scale to 100 and run again.")
    elif size[0] > size[1] + 4:
        unreal.log_warning("World art: the straight cell runs along Y, not X. Set MeshYawOffset = 90 on "
                           "BP_TrackBuilder (port plan, section 4).")
    else:
        unreal.log("World art: the straight cell runs along X. Good.")
    unreal.log("World art: last check by eye: drop SM_Cell_TurnLeft in the level at 0,0,0, rotation 0. "
               "The road must come in from -X (behind) and leave towards -Y (left). If it leaves to +Y, the "
               "left and right turn meshes are swapped: swap them in BP_TrackBuilder.")


def main():
    tex = textures()
    stone, checker = materials(tex)
    check(meshes(stone, checker))
    unreal.log("World art: done.")


main()
