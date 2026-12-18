"""Dino Racer: imports every .glb from a folder into /Game/DinoRacer/Meshes/<kind> with Interchange.

Run inside the Unreal Editor: Tools > Execute Python Script... > pick this file.

* SOURCE_DIR: the folder with the .glb files. Default = unreal-kit/assets next to this script (the grey-box
  exports). Change it to the repo's public/assets/models to import Youssef's and Adham's real art.
* Re-runnable: existing assets are replaced (re-imported) in place, so Blueprints that use them keep working.
* Scale and axes: glTF is metres, Y up. Unreal's glTF importer turns that into centimetres, Z up by itself.
  The FIRST file imported is gb_axis_check.glb (an arrow pointing forward, 1 m wide). The script measures it
  and prints whether forward came in as +X (what we want) and whether 1 m became 100 cm. If not, it tells you
  which FORWARD_FIX_YAW / EXTRA_SCALE to set at the top of this file; set them and run again.
"""
import os
import unreal

HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else ""
# Change this if you run the script from somewhere else (use forward slashes).
SOURCE_DIR = os.path.normpath(os.path.join(HERE, "..", "assets")) if HERE else r"C:/dino-racer/unreal-kit/assets"
DEST_ROOT = "/Game/DinoRacer/Meshes"

FORWARD_FIX_YAW = 90.0  # measured on UE 5.9: glTF import faces -Y, +90 makes it +X (axis check + dino head bones)
EXTRA_SCALE = 1.0  # multiply on top of the importer's own metres -> centimetres (keep 1.0 unless the check fails)


def kind_for(filename):
    """Which sub folder a file goes to, from its name (asset naming rule: dino_*, track_*, weapon_*, ...)."""
    n = filename.lower()
    if "dino" in n:
        return "Dinos"
    if "piece" in n or "track" in n:
        return "Track"
    if "hazard" in n or "obstacle" in n:
        return "Hazards"
    if "weapon" in n or "item" in n:
        return "Items"
    return "Misc"


def make_pipeline():
    """An Interchange generic pipeline with our scale and rotation, or None to use the project default.

    UNSURE: property names on InterchangeGenericAssetsPipeline (import_offset_rotation, import_offset_uniform_scale)
    exist in UE 5.2+; on older versions or if they change, we fall back to the default pipeline (scale 1, no turn)
    and the axis check below still tells you what happened.
    """
    if FORWARD_FIX_YAW == 0.0 and EXTRA_SCALE == 1.0:
        return None
    try:
        pipeline = unreal.InterchangeGenericAssetsPipeline()
        pipeline.set_editor_property("import_offset_rotation", unreal.Rotator(roll=0.0, pitch=0.0, yaw=FORWARD_FIX_YAW))
        pipeline.set_editor_property("import_offset_uniform_scale", EXTRA_SCALE)
        return pipeline
    except Exception as err:
        unreal.log_warning(f"[DinoRacer] could not build an Interchange pipeline ({err}); using the default import")
        return None


def import_file(path, pipeline):
    """Imports one .glb into its own folder (<kind>/<file name>) so materials of different files never collide.

    Checked on UE 5.9: an Interchange pipeline must be passed as an override pipeline through InterchangeManager;
    AssetImportTask ignores it. Grey-box files (gb_*) go to Meshes/Greybox/<kind>.
    """
    name = os.path.splitext(os.path.basename(path))[0]
    base = f"{DEST_ROOT}/Greybox" if name.startswith("gb_") else DEST_ROOT
    dest = f"{base}/{kind_for(name)}/{name}"
    params = unreal.ImportAssetParameters()
    params.is_automated = True
    params.replace_existing = True
    if pipeline is not None:
        params.override_pipelines = [unreal.SoftObjectPath(pipeline.get_path_name())]
    manager = unreal.InterchangeManager.get_interchange_manager_scripted()
    manager.import_asset(dest, unreal.InterchangeManager.create_source_data(path), params)
    paths = [p for p in unreal.EditorAssetLibrary.list_assets(dest, recursive=True)]
    if not paths:
        unreal.log_error(f"[DinoRacer] nothing imported from {path}. Is the glTF Importer / Interchange plugin on?")
    return paths


def find_static_mesh(paths, name_hint):
    for p in paths:
        asset = unreal.load_asset(p)
        if isinstance(asset, unreal.StaticMesh):
            return asset
    # Fallback: search the destination folder by name (Interchange may name the mesh after the node).
    for p in unreal.EditorAssetLibrary.list_assets(DEST_ROOT, recursive=True):
        if name_hint.lower() in p.lower():
            asset = unreal.load_asset(p)
            if isinstance(asset, unreal.StaticMesh):
                return asset
    return None


def axis_check(mesh):
    """gb_axis_check: an arrow 1 m wide, 4.1 m long, pointing forward. Its bounds centre lies in front of the origin."""
    if mesh is None:
        unreal.log_warning("[DinoRacer] axis check mesh not found: check scale and facing by eye (see README)")
        return
    bounds = mesh.get_bounds()  # BoxSphereBounds: origin + box_extent, in cm
    o, e = bounds.origin, bounds.box_extent
    unreal.log(f"[DinoRacer] axis check bounds origin ({o.x:.0f}, {o.y:.0f}, {o.z:.0f}) extent ({e.x:.0f}, {e.y:.0f}, {e.z:.0f}) cm")
    length = max(e.x, e.y) * 2
    if abs(length - 410) < 30:
        unreal.log("[DinoRacer] scale OK: 1 m in the .glb = 100 cm")
    else:
        unreal.log_warning(f"[DinoRacer] scale is off: arrow is {length:.0f} cm long, expected 410. Set EXTRA_SCALE = {410 / max(length, 1):.3f} and run again")
    if abs(o.x) >= abs(o.y):
        if o.x > 0:
            unreal.log("[DinoRacer] facing OK: forward = +X")
        else:
            unreal.log_warning("[DinoRacer] models face -X. Set FORWARD_FIX_YAW = 180 and run again")
    else:
        fix = -90 if o.y > 0 else 90
        unreal.log_warning(f"[DinoRacer] models face {'+Y' if o.y > 0 else '-Y'}. Set FORWARD_FIX_YAW = {fix} and run again")
    if e.z < 40:
        unreal.log_warning("[DinoRacer] the arrow's up post is missing in Z: the model may be lying down (Y up not converted)")


def main():
    if not os.path.isdir(SOURCE_DIR):
        unreal.log_error(f"[DinoRacer] SOURCE_DIR not found: {SOURCE_DIR}. Edit it at the top of import_assets.py")
        return
    files = sorted(f for f in os.listdir(SOURCE_DIR) if f.lower().endswith(".glb"))
    if not files:
        unreal.log_warning(f"[DinoRacer] no .glb files in {SOURCE_DIR}")
        return
    # The axis check goes first so its report is at the top of the log.
    files.sort(key=lambda f: 0 if "axis_check" in f else 1)
    pipeline = make_pipeline()
    total = 0
    with unreal.ScopedSlowTask(len(files), "Importing Dino Racer models") as task:
        task.make_dialog(True)
        for f in files:
            if task.should_cancel():
                break
            task.enter_progress_frame(1, f)
            paths = import_file(os.path.join(SOURCE_DIR, f).replace("\\", "/"), pipeline)
            total += len(paths)
            unreal.log(f"[DinoRacer] {f} -> {len(paths)} asset(s)")
            if "axis_check" in f:
                axis_check(find_static_mesh(paths, "axis_check"))
    unreal.log(f"[DinoRacer] import done: {len(files)} files, {total} assets under {DEST_ROOT}")


main()
