# OWNER: B (world). Creates M_Lava (and MI_Lava) in the Unreal project from unreal/Shaders/M_Lava_Custom.hlsl.
#
# Run inside the Unreal Editor (needs the Python Editor Script Plugin):
#   Tools > Execute Python Script...  and pick this file.
# Safe to run again: it rebuilds M_Lava from the .hlsl file (edit the .hlsl, run again).
#
# What it builds (Unlit material, everything goes into Emissive Color so the lava glows and blooms):
#   Absolute World Position -> mask XY -> / 3000 -> Custom node "Lava" (UV)
#   Time                                        -> Custom (Time)
#   FlowSpeed 0.35, Glow 1.0 (scalar parameters) -> Custom
#   HotColor, CoolColor (vector parameters, RGB) -> Custom
#   Custom (float3)                              -> Emissive Color
# Then MI_Lava, a material instance to tune the parameters without recompiling.
#
# NOT TESTED in Unreal yet (written on the web laptop). The HLSL compiles as plain HLSL. If Unreal shows an error
# in the material editor, see docs/handoff/2026-12-17-world-to-unreal.md, section 5b (fallback without code).
import os
import unreal

FOLDER = "/Game/World/Materials"
NAME = "M_Lava"
INSTANCE = "MI_Lava"
PLACE_TEST_FLOOR = True  # also put a big lava plane in the open level at Z = -90 to look at it

HERE = os.path.dirname(os.path.abspath(__file__))
HLSL_PATH = os.path.join(HERE, "..", "Shaders", "M_Lava_Custom.hlsl")

asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
mel = unreal.MaterialEditingLibrary
eal = unreal.EditorAssetLibrary


def read_hlsl():
    with open(HLSL_PATH, "r", encoding="utf-8") as f:
        return f.read()


def fresh_material():
    path = f"{FOLDER}/{NAME}"
    if eal.does_asset_exist(path):
        eal.delete_asset(path)
    return asset_tools.create_asset(NAME, FOLDER, unreal.Material, unreal.MaterialFactoryNew())


def node(material, cls, x, y, **props):
    expr = mel.create_material_expression(material, cls, x, y)
    for key, value in props.items():
        expr.set_editor_property(key, value)
    return expr


def custom_input(name):
    ci = unreal.CustomInput()
    ci.set_editor_property("input_name", name)
    return ci


def build():
    mat = fresh_material()
    mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)

    custom = node(
        mat, unreal.MaterialExpressionCustom, -300, 0,
        code=read_hlsl(),
        description="Lava",
        output_type=unreal.CustomMaterialOutputType.CMOT_FLOAT3,
        inputs=[custom_input(n) for n in ("UV", "Time", "FlowSpeed", "HotColor", "CoolColor", "Glow")],
    )

    # UV = world XY / 3000: one noise tile every 30 m, the same scale as the web lava floor.
    world = node(mat, unreal.MaterialExpressionWorldPosition, -900, -200)
    mask = node(mat, unreal.MaterialExpressionComponentMask, -700, -200, r=True, g=True, b=False, a=False)
    divide = node(mat, unreal.MaterialExpressionDivide, -550, -200, const_b=3000.0)
    mel.connect_material_expressions(world, "", mask, "")
    mel.connect_material_expressions(mask, "", divide, "A")
    mel.connect_material_expressions(divide, "", custom, "UV")

    time = node(mat, unreal.MaterialExpressionTime, -550, -100)
    mel.connect_material_expressions(time, "", custom, "Time")

    flow = node(mat, unreal.MaterialExpressionScalarParameter, -550, 0, parameter_name="FlowSpeed", default_value=0.35)
    glow = node(mat, unreal.MaterialExpressionScalarParameter, -550, 300, parameter_name="Glow", default_value=1.0)
    # Linear colours (Unreal parameters are linear): web 0xff5a10 and 0x2a0c05 converted from sRGB.
    hot = node(mat, unreal.MaterialExpressionVectorParameter, -550, 100, parameter_name="HotColor",
               default_value=unreal.LinearColor(1.0, 0.102, 0.005, 1.0))
    cool = node(mat, unreal.MaterialExpressionVectorParameter, -550, 200, parameter_name="CoolColor",
                default_value=unreal.LinearColor(0.023, 0.004, 0.002, 1.0))
    mel.connect_material_expressions(flow, "", custom, "FlowSpeed")
    mel.connect_material_expressions(glow, "", custom, "Glow")
    mel.connect_material_expressions(hot, "RGB", custom, "HotColor")  # RGB output: the shader expects float3
    mel.connect_material_expressions(cool, "RGB", custom, "CoolColor")

    mel.connect_material_property(custom, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.recompile_material(mat)
    eal.save_asset(f"{FOLDER}/{NAME}")
    unreal.log(f"[B] built {FOLDER}/{NAME}")
    return mat


def build_instance(parent):
    path = f"{FOLDER}/{INSTANCE}"
    if eal.does_asset_exist(path):
        eal.delete_asset(path)
    mi = asset_tools.create_asset(INSTANCE, FOLDER, unreal.MaterialInstanceConstant,
                                  unreal.MaterialInstanceConstantFactoryNew())
    mel.set_material_instance_parent(mi, parent)
    eal.save_asset(path)
    unreal.log(f"[B] built {path}")
    return mi


def place_test_floor(material):
    plane = unreal.load_asset("/Engine/BasicShapes/Plane")
    actor = unreal.EditorLevelLibrary.spawn_actor_from_object(plane, unreal.Vector(0, 0, -90))
    actor.set_actor_label("LavaFloor_Test")
    actor.set_actor_scale3d(unreal.Vector(400, 400, 1))  # the plane is 1 m: 400 m x 400 m
    actor.static_mesh_component.set_material(0, material)
    unreal.log("[B] placed LavaFloor_Test at Z = -90 (delete it once BP_TrackBuilder makes the floor)")


lava = build()
instance = build_instance(lava)
if PLACE_TEST_FLOOR:
    place_test_floor(instance)
