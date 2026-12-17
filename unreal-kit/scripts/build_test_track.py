"""Dino Racer: builds a grey-box test course in a level, from DT_Pieces, so the map is drivable before the art.

Run inside the Unreal Editor: Tools > Execute Python Script... > pick this file.

What it does (re-runnable: it first removes only the actors it made earlier, tagged "DinoTrack"):
  1. Opens /Game/DinoRacer/Maps/L_TestTrack (creates it the first time) with a sun and a sky light.
  2. Lays out the course exactly like src/world/course.js: the 8-cell start piece, EXTRA_PIECES random pieces
     that pass the placement rule (no overlap, no touching except the cell it extends from), then a finish cell.
  3. Spawns a path tile per cell (the imported gb_piece_* meshes if they exist, else scaled engine cubes),
     a lava plane under it, 4 start spots (TargetPoint actors tagged Spawn0..Spawn3), item box spots (tagged
     ItemBox, from each piece's item row), optional demo hazards, and a camera at the shared-camera height.
Every actor goes in the Outliner folder "DinoTrack". BP_TrackBuilder (blueprints/BP_TrackBuilder.md) does the
same thing at run time; this script is for looking at and driving a course early.

UNREAL AXES: X forward, Y right, Z up, centimetres. Grid direction d: 0 = +X, 1 = +Y, 2 = -X, 3 = -Y.
Turn left: d = (d + 3) % 4. Turn right: d = (d + 1) % 4. (Web: dir 0 = -Z, 1 = -X, ...; ue_dir = (4 - web_dir) % 4.)
"""
import math
import random
import unreal

SEED = 7  # same seed = same course; change it for another layout
EXTRA_PIECES = 6  # the game starts with 2; more makes a better test drive
DEMO_HAZARDS = True  # put one of each hazard on the course
LEVEL = "/Game/DinoRacer/Maps/L_TestTrack"
TAG = "DinoTrack"

CELL = 1200.0  # cm (12 m)
HALF_W = 528.0  # cm on-track half width (44% of a cell)
LAVA_Z = -90.0
SAMPLES_PER_CELL = 8
DX = [1, 0, -1, 0]
DY = [0, 1, 0, -1]

# Fallback piece list (src/world/pieces.js) if DT_Pieces is not imported yet.
FALLBACK_PIECES = {
    "start": ("FFFFFFFF", 5, 3, False),
    "straight": ("FF", 1, 3, True),
    "long": ("FFF", 1, 3, True),
    "left": ("LF", 1, 2, True),
    "right": ("RF", 1, 2, True),
    "sLeft": ("LR", -1, 0, True),
    "sRight": ("RL", -1, 0, True),
}

actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
assets = unreal.EditorAssetLibrary


# ---------------------------------------------------------------- data
def load_pieces():
    """{id: (moves, item_cell, item_count, in_hand)} from DT_Pieces, or the fallback."""
    dt = unreal.load_asset("/Game/DinoRacer/Data/DT_Pieces") if assets.does_asset_exist("/Game/DinoRacer/Data/DT_Pieces") else None
    if dt is None:
        unreal.log_warning("[DinoRacer] DT_Pieces not found: using the built-in piece list")
        return dict(FALLBACK_PIECES)
    try:
        lib = unreal.DataTableFunctionLibrary
        names = [str(n) for n in lib.get_data_table_row_names(dt)]
        moves = lib.get_data_table_column_as_string(dt, "Moves")
        item_cell = lib.get_data_table_column_as_string(dt, "ItemCell")
        item_count = lib.get_data_table_column_as_string(dt, "ItemCount")
        in_hand = lib.get_data_table_column_as_string(dt, "InHand")
        out = {}
        for i, n in enumerate(names):
            out[n] = (moves[i].strip('"'), int(item_cell[i]), int(item_count[i]), in_hand[i].lower() == "true")
        return out
    except Exception as err:  # UNSURE: column export format can differ by version (quotes, bool text)
        unreal.log_warning(f"[DinoRacer] could not read DT_Pieces ({err}): using the built-in piece list")
        return dict(FALLBACK_PIECES)


# ---------------------------------------------------------------- the grid (course.js nextCell / plan)
def next_cell(prev, move):
    entry = prev["dir"] if prev else 0
    x = prev["x"] + DX[prev["dir"]] if prev else 0
    y = prev["y"] + DY[prev["dir"]] if prev else 0
    d = (entry + 3) % 4 if move == "L" else (entry + 1) % 4 if move == "R" else entry
    return {"x": x, "y": y, "entry": entry, "dir": d, "move": move, "finish": False, "hazard": False}


def plan(cells, moves):
    """Cells a piece adds (plus the new finish), or None if it breaks the placement rule."""
    body = cells[:-1]
    taken = {(c["x"], c["y"]) for c in body}
    out = []
    prev = body[-1]
    for m in list(moves) + ["F"]:
        c = next_cell(prev, m)
        if (c["x"], c["y"]) in taken:
            return None
        for d in range(4):
            n = (c["x"] + DX[d], c["y"] + DY[d])
            if n in taken and n != (prev["x"], prev["y"]):
                return None
        taken.add((c["x"], c["y"]))
        out.append(c)
        prev = c
    out[-1]["finish"] = True
    return out


def make_course(pieces, rng):
    cells, placed = [], []
    start_moves = pieces["start"][0]
    placed.append(("start", 0))
    for m in start_moves:
        cells.append(next_cell(cells[-1] if cells else None, m))
    fin = next_cell(cells[-1], "F")
    fin["finish"] = True
    cells.append(fin)
    hand_ids = [k for k, v in pieces.items() if v[3]]
    for _ in range(EXTRA_PIECES):
        fits = [k for k in hand_ids if plan(cells, pieces[k][0])]
        if not fits:
            break
        pick = rng.choice(fits)
        new = plan(cells, pieces[pick][0])
        cells.pop()  # the old finish cell moves to the new end
        placed.append((pick, len(cells)))
        cells.extend(new)
    return cells, placed


# ---------------------------------------------------------------- geometry (course.js cellGeometry / pointInCell)
def cell_centre(c):
    return unreal.Vector(c["x"] * CELL, c["y"] * CELL, 0.0)


def point_in_cell(c, t):
    """(location, yaw degrees) at fraction t through the cell, on the centre line."""
    h = CELL / 2
    cx, cy = c["x"] * CELL, c["y"] * CELL
    ax, ay = cx - DX[c["entry"]] * h, cy - DY[c["entry"]] * h
    bx, by = cx + DX[c["dir"]] * h, cy + DY[c["dir"]] * h
    yaw_in = c["entry"] * 90.0
    if c["entry"] == c["dir"]:
        return unreal.Vector(ax + (bx - ax) * t, ay + (by - ay) * t, 0.0), yaw_in
    kx, ky = ax + DX[c["dir"]] * h, ay + DY[c["dir"]] * h  # shared corner = arc centre
    a0 = math.atan2(ay - ky, ax - kx)
    sweep = math.atan2(by - ky, bx - kx) - a0
    sweep = math.atan2(math.sin(sweep), math.cos(sweep))
    a = a0 + sweep * t
    turn = 90.0 if c["move"] == "R" else -90.0
    return unreal.Vector(kx + math.cos(a) * h, ky + math.sin(a) * h, 0.0), yaw_in + turn * t


def sample(cells, cell_index, t):
    return point_in_cell(cells[cell_index], t)


def right_of(yaw_deg):
    r = math.radians(yaw_deg + 90.0)
    return unreal.Vector(math.cos(r), math.sin(r), 0.0)


# ---------------------------------------------------------------- spawning
def find_mesh(fragment):
    for p in assets.list_assets("/Game/DinoRacer/Meshes", recursive=True):
        if fragment in p.lower():
            a = unreal.load_asset(p)
            if isinstance(a, unreal.StaticMesh):
                return a
    return None


CUBE = unreal.load_asset("/Engine/BasicShapes/Cube")
PLANE = unreal.load_asset("/Engine/BasicShapes/Plane")
CYLINDER = unreal.load_asset("/Engine/BasicShapes/Cylinder")
BASIC_MAT = unreal.load_asset("/Engine/BasicShapes/BasicShapeMaterial")


def grey_material(name, rgb):
    """A coloured instance of the engine's basic shape material (only used on the fallback cubes)."""
    path = f"/Game/DinoRacer/Materials/{name}"
    if assets.does_asset_exist(path):
        return unreal.load_asset(path)
    try:
        mi = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
            name, "/Game/DinoRacer/Materials", unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
        unreal.MaterialEditingLibrary.set_material_instance_parent(mi, BASIC_MAT)
        # UNSURE: BasicShapeMaterial's colour parameter is named "Color"; if not, the tile stays white.
        unreal.MaterialEditingLibrary.set_material_instance_vector_parameter_value(mi, "Color", unreal.LinearColor(*rgb, 1.0))
        assets.save_loaded_asset(mi)
        return mi
    except Exception as err:
        unreal.log_warning(f"[DinoRacer] could not make {name} ({err}); using the plain material")
        return None


def spawn_mesh(mesh, loc, yaw=0.0, scale=(1, 1, 1), label="", material=None):
    a = actors.spawn_actor_from_class(unreal.StaticMeshActor, loc, unreal.Rotator(roll=0.0, pitch=0.0, yaw=yaw))
    comp = a.static_mesh_component
    comp.set_static_mesh(mesh)
    if material is not None:
        for i in range(comp.get_num_materials()):
            comp.set_material(i, material)
    a.set_actor_scale3d(unreal.Vector(*scale))
    tag(a, label)
    return a


def tag(a, label, extra=()):
    a.set_actor_label(label)
    a.set_folder_path(TAG)
    a.set_editor_property("tags", [unreal.Name(TAG)] + [unreal.Name(t) for t in extra])


def clear_old():
    n = 0
    for a in actors.get_all_level_actors():
        if unreal.Name(TAG) in a.get_editor_property("tags"):
            actors.destroy_actor(a)
            n += 1
    if n:
        unreal.log(f"[DinoRacer] removed {n} actors from the previous run")


def open_level():
    if assets.does_asset_exist(LEVEL):
        levels.load_level(LEVEL)
    else:
        levels.new_level(LEVEL)
    have_sun = any(isinstance(a, unreal.DirectionalLight) for a in actors.get_all_level_actors())
    if not have_sun:
        sun = actors.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 3000), unreal.Rotator(roll=0.0, pitch=-55.0, yaw=-35.0))
        sun.set_actor_label("Sun")
        actors.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator())
        sky = actors.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 2000), unreal.Rotator())
        try:
            sky.light_component.set_editor_property("real_time_capture", True)
        except Exception:
            pass  # UNSURE of the property name on old versions; the sky light still works without it


def build():
    rng = random.Random(SEED)
    pieces = load_pieces()
    cells, placed = make_course(pieces, rng)
    unreal.log(f"[DinoRacer] course: {len(cells)} cells, pieces {[p for p, _ in placed]}")

    stone = grey_material("MI_Grey_Stone", (0.25, 0.22, 0.19))
    lava = grey_material("MI_Grey_Lava", (1.0, 0.25, 0.02))
    white = grey_material("MI_Grey_Finish", (0.9, 0.9, 0.9))
    marker = grey_material("MI_Grey_Marker", (1.0, 0.8, 0.1))

    m_straight = find_mesh("piece_straight")
    m_corner = find_mesh("piece_corner")
    m_finish = find_mesh("piece_finish")

    # Path tiles.
    for i, c in enumerate(cells):
        centre = cell_centre(c)
        yaw = c["entry"] * 90.0
        label = f"Cell_{i:03d}_{'finish' if c['finish'] else c['move']}"
        if c["entry"] == c["dir"]:
            mesh = m_finish if (c["finish"] and m_finish) else m_straight
            if mesh:
                spawn_mesh(mesh, centre, yaw, label=label)
            else:
                spawn_mesh(CUBE, centre + unreal.Vector(0, 0, -25), yaw, (CELL / 100, HALF_W * 2 / 100, 0.5), label,
                           white if c["finish"] else stone)
        else:
            if m_corner:
                # gb_piece_corner turns LEFT from its own +X; a right turn is the same arc turned -90 degrees.
                spawn_mesh(m_corner, centre, yaw if c["move"] == "L" else yaw - 90.0, label=label)
            else:
                steps = 6
                for k in range(steps):
                    p0, _ = point_in_cell(c, k / steps)
                    p1, _ = point_in_cell(c, (k + 1) / steps)
                    mid = (p0 + p1) * 0.5
                    seg = math.hypot(p1.x - p0.x, p1.y - p0.y) * 1.15
                    seg_yaw = math.degrees(math.atan2(p1.y - p0.y, p1.x - p0.x))
                    spawn_mesh(CUBE, mid + unreal.Vector(0, 0, -25), seg_yaw, (seg / 100, HALF_W * 2 / 100, 0.5),
                               f"{label}_{k}", stone)

    # Lava plane under everything (engine plane is 100 x 100 cm).
    xs = [c["x"] * CELL for c in cells]
    ys = [c["y"] * CELL for c in cells]
    margin = 12000.0
    mid = unreal.Vector((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, LAVA_Z)
    spawn_mesh(PLANE, mid, 0.0, ((max(xs) - min(xs) + margin) / 100, (max(ys) - min(ys) + margin) / 100, 1), "LavaFloor", lava)

    # Start spots: 4 lanes across the middle of cell 0 (course.js spawns).
    loc, yaw = sample(cells, 0, 0.5)
    for i, lane in enumerate([-360.0, -120.0, 120.0, 360.0]):
        p = loc + right_of(yaw) * lane
        tp = actors.spawn_actor_from_class(unreal.TargetPoint, p + unreal.Vector(0, 0, 10), unreal.Rotator(roll=0.0, pitch=0.0, yaw=yaw))
        tag(tp, f"Spawn{i}", [f"Spawn{i}"])

    # Item boxes from each placed piece's item row (never cells 0-1, the finish or a hazard cell).
    box_mesh = find_mesh("item_box")
    hazard_cells = set()
    if DEMO_HAZARDS:
        candidates = [i for i, c in enumerate(cells) if i >= 2 and not c["finish"]]
        for hz in ["tar", "boostpad", "log", "bumper", "geyser"]:
            if not candidates:
                break
            ci = candidates.pop(rng.randrange(len(candidates)))
            hazard_cells.add(ci)
            cells[ci]["hazard"] = True
            p, y = sample(cells, ci, 0.5)
            lane = rng.choice([-246.4, 0.0, 246.4])
            p = p + right_of(y) * lane
            mesh = find_mesh(f"hazard_{hz}")
            if mesh:
                spawn_mesh(mesh, p, y, label=f"Hazard_{hz}")
            else:
                spawn_mesh(CYLINDER, p + unreal.Vector(0, 0, 25), y, (3.0, 3.0, 0.5), f"Hazard_{hz}", marker)
    n_boxes = 0
    for pid, first in placed:
        _, item_cell, count, _ = pieces[pid]
        if item_cell < 0:
            continue
        ci = first + item_cell
        if ci < 2 or ci >= len(cells) or cells[ci]["finish"] or ci in hazard_cells:
            continue
        p, y = sample(cells, ci, 0.5)
        spread = [-320.0, 0.0, 320.0] if count == 3 else [-220.0, 220.0] if count == 2 else [0.0]
        for lane in spread:
            q = p + right_of(y) * lane + unreal.Vector(0, 0, 120)
            if box_mesh:
                a = spawn_mesh(box_mesh, q - unreal.Vector(0, 0, 70), y, label=f"ItemBox_{n_boxes}")
            else:
                a = spawn_mesh(CUBE, q, y, (1.4, 1.4, 1.4), f"ItemBox_{n_boxes}", marker)
            a.set_editor_property("tags", [unreal.Name(TAG), unreal.Name("ItemBox")])
            n_boxes += 1

    # A camera where the shared leader camera would be at the start (66 m up, 6 m back, looking at cell 0).
    cam_target = loc
    back = unreal.Vector(math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), 0) * -600.0
    cam_loc = cam_target + back + unreal.Vector(0, 0, 6600)
    pitch = -math.degrees(math.atan2(6600, 600))
    cam = actors.spawn_actor_from_class(unreal.CameraActor, cam_loc, unreal.Rotator(roll=0.0, pitch=pitch, yaw=yaw))
    try:
        cam.camera_component.set_editor_property("field_of_view", 85.57)  # = web 55 degrees vertical at 16:9
    except Exception:
        pass
    tag(cam, "LeaderCameraPreview")

    unreal.log(f"[DinoRacer] spawned {len(cells)} cells, {n_boxes} item boxes, {len(hazard_cells)} demo hazards")


def main():
    open_level()  # outside the transaction: opening a level clears the undo history anyway
    with unreal.ScopedEditorTransaction("Dino Racer test track"):
        clear_old()
        build()
    levels.save_current_level()
    unreal.log(f"[DinoRacer] saved {LEVEL}. Pilot the 'LeaderCameraPreview' camera (right click > Pilot) to see the game view.")


main()
