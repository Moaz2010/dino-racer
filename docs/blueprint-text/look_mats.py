# Realistic look materials (Gameplay/Look). Run inside execute_python: exec(open(...).read())
import unreal
MEL = unreal.MaterialEditingLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()
EAL = unreal.EditorAssetLibrary
LOOK = '/Game/DinoRacer/Gameplay/Look'

def new_mat(name):
    p = LOOK + '/' + name
    if EAL.does_asset_exist(p):
        m = unreal.load_asset(p)
        MEL.delete_all_material_expressions(m)
    else:
        m = AT.create_asset(name, LOOK, unreal.Material, unreal.MaterialFactoryNew())
    for u in (unreal.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES, unreal.MaterialUsage.MATUSAGE_NANITE,
              unreal.MaterialUsage.MATUSAGE_STATIC_LIGHTING):
        MEL.set_material_usage(m, u)
    return m

def ex(m, cls, x, y):
    return MEL.create_material_expression(m, cls, x, y)

def scalar(m, name, v, x, y):
    e = ex(m, unreal.MaterialExpressionScalarParameter, x, y)
    e.set_editor_property('parameter_name', name); e.set_editor_property('default_value', v)
    return e

def vec(m, name, c, x, y):
    e = ex(m, unreal.MaterialExpressionVectorParameter, x, y)
    e.set_editor_property('parameter_name', name); e.set_editor_property('default_value', unreal.LinearColor(*c))
    return e

def texp(m, name, tex, x, y, normal=False, linear=False):
    e = ex(m, unreal.MaterialExpressionTextureSampleParameter2D, x, y)
    e.set_editor_property('parameter_name', name)
    t = unreal.load_asset(tex)
    e.set_editor_property('texture', t)
    if normal:
        e.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    elif t and t.get_editor_property('compression_settings') == unreal.TextureCompressionSettings.TC_MASKS:
        e.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_MASKS)
    elif t and t.get_editor_property('compression_settings') == unreal.TextureCompressionSettings.TC_GRAYSCALE:
        e.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_GRAYSCALE if not t.get_editor_property('srgb') else unreal.MaterialSamplerType.SAMPLERTYPE_GRAYSCALE)
    elif linear or (t and not t.get_editor_property('srgb')):
        e.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    return e

def con(a, ao, b, bi):
    MEL.connect_material_expressions(a, ao, b, bi)

def binop(m, cls, a, b, x, y, ao='', bo=''):
    e = ex(m, cls, x, y)
    con(a, ao, e, 'A'); con(b, bo, e, 'B')
    return e

def world_uv(m, tile_param, tile, x, y):
    wp = ex(m, unreal.MaterialExpressionWorldPosition, x, y)
    mask = ex(m, unreal.MaterialExpressionComponentMask, x + 200, y)
    mask.set_editor_property('r', True); mask.set_editor_property('g', True)
    con(wp, '', mask, '')
    t = scalar(m, tile_param, tile, x + 200, y + 100)
    return binop(m, unreal.MaterialExpressionDivide, mask, t, x + 400, y)

def build_ground():
    # world-projected PBR ground: road, rails, rocks. Textures are parameters, MIs swap them.
    m = new_mat('M_RealGround')
    uv = world_uv(m, 'TileSize', 800.0, -1400, 0)
    a = texp(m, 'Albedo', '/Game/Megascans/Surfaces/Rocky_Soil_Ground_2x2_M_vdkhdhoo_surface/T_Rocky_Soil_Ground_A', -800, -300)
    n = texp(m, 'Normal', '/Game/Megascans/Surfaces/Rocky_Soil_Ground_2x2_M_vdkhdhoo_surface/T_Rocky_Soil_Ground_N', -800, 0, normal=True)
    r = texp(m, 'Roughness', '/Game/Megascans/Surfaces/Rocky_Soil_Ground_2x2_M_vdkhdhoo_surface/T_Rocky_Soil_Ground_R', -800, 300, linear=True)
    for t in (a, n, r):
        con(uv, '', t, 'UVs')
    tint = vec(m, 'Tint', (0.55, 0.5, 0.48, 1), -600, -450)
    col = binop(m, unreal.MaterialExpressionMultiply, a, tint, -400, -300, 'RGB')
    rm = scalar(m, 'RoughMul', 1.0, -600, 450)
    rough = binop(m, unreal.MaterialExpressionMultiply, r, rm, -400, 300, 'R')
    MEL.connect_material_property(col, '', unreal.MaterialProperty.MP_BASE_COLOR)
    MEL.connect_material_property(n, 'RGB', unreal.MaterialProperty.MP_NORMAL)
    MEL.connect_material_property(rough, '', unreal.MaterialProperty.MP_ROUGHNESS)
    MEL.recompile_material(m); EAL.save_loaded_asset(m, False)
    return m

def build_lava():
    m = new_mat('M_RealLava')
    F = '/Game/Fab/Megascans/Surfaces/Rippled_Lava_Rock_vlzheg0n/Medium/vlzheg0n_tier_2/Textures/'
    ar = unreal.AssetRegistryHelpers.get_asset_registry()
    tx = {str(x.asset_name): str(x.package_name) for x in ar.get_assets_by_path('/Game/Fab/Megascans', True)}
    B, N, ORM = tx['T_vlzheg0n_2K_B'], tx['T_vlzheg0n_2K_N'], tx['T_vlzheg0n_2K_ORM']
    # crust at 6 m tiles
    uv = world_uv(m, 'CrustTile', 900.0, -2200, -200)
    b = texp(m, 'CrustAlbedo', B, -1500, -500)
    n = texp(m, 'CrustNormal', N, -1500, -200, normal=True)
    o = texp(m, 'CrustORM', ORM, -1500, 100, linear=True)
    for t in (b, n, o):
        con(uv, '', t, 'UVs')
    # molten mask: engine 3D noise on world position, blobs about 35 m across (static, the cracks pulse instead)
    nz = ex(m, unreal.MaterialExpressionNoise, -1500, 500)
    nz.set_editor_property('scale', 0.0003); nz.set_editor_property('levels', 5)
    nz.set_editor_property('output_min', 0.0); nz.set_editor_property('output_max', 1.0)
    nz.set_editor_property('quality', 2)
    thr = scalar(m, 'MoltenLevel', 0.67, -1100, 650)
    d = binop(m, unreal.MaterialExpressionSubtract, nz, thr, -950, 500)
    sh = scalar(m, 'MoltenSharp', 2.5, -950, 650)
    mm = binop(m, unreal.MaterialExpressionMultiply, d, sh, -800, 500)
    molten = ex(m, unreal.MaterialExpressionSaturate, -650, 500); con(mm, '', molten, '')
    # cracks glow: 1 - AO, sharpened
    oneminus = ex(m, unreal.MaterialExpressionOneMinus, -1250, 100); con(o, 'R', oneminus, '')
    cp = scalar(m, 'CrackPower', 3.0, -1250, 250)
    crack = ex(m, unreal.MaterialExpressionPower, -1100, 100); con(oneminus, '', crack, 'Base'); con(cp, '', crack, 'Exp')
    cg = scalar(m, 'CrackGlow', 3.5, -1100, 250)
    crackg = binop(m, unreal.MaterialExpressionMultiply, crack, cg, -950, 100)
    glowmask = ex(m, unreal.MaterialExpressionLinearInterpolate, -500, 300)
    con(crackg, '', glowmask, 'A')
    # molten surface keeps the rippled crust pattern (cooling skin), brighter in the ripples
    bl = ex(m, unreal.MaterialExpressionComponentMask, -1000, 350); bl.set_editor_property('r', True); bl.set_editor_property('g', False); bl.set_editor_property('b', False); bl.set_editor_property('a', False)
    con(b, 'RGB', bl, '')
    dk = scalar(m, 'MoltenDetail', 2.6, -1000, 420)
    dm = binop(m, unreal.MaterialExpressionMultiply, bl, dk, -850, 350)
    db = ex(m, unreal.MaterialExpressionConstant, -850, 420); db.set_editor_property('r', 0.3)
    one = binop(m, unreal.MaterialExpressionAdd, dm, db, -700, 350)
    con(one, '', glowmask, 'B'); con(molten, '', glowmask, 'Alpha')
    # pulse
    tm = ex(m, unreal.MaterialExpressionTime, -900, 850)
    sp = scalar(m, 'PulseSpeed', 1.3, -900, 950)
    ts = binop(m, unreal.MaterialExpressionMultiply, tm, sp, -750, 850)
    sn = ex(m, unreal.MaterialExpressionSine, -600, 850); con(ts, '', sn, '')
    pa = ex(m, unreal.MaterialExpressionConstant, -600, 950); pa.set_editor_property('r', 0.12)
    s1 = binop(m, unreal.MaterialExpressionMultiply, sn, pa, -450, 850)
    pb = ex(m, unreal.MaterialExpressionConstant, -450, 950); pb.set_editor_property('r', 1.0)
    pulse = binop(m, unreal.MaterialExpressionAdd, s1, pb, -300, 850)
    lc = vec(m, 'LavaColor', (0.9, 0.07, 0.004, 1), -500, 550)
    li = scalar(m, 'LavaIntensity', 0.6, -500, 700)
    core = vec(m, 'CoreColor', (1.0, 0.42, 0.06, 1), -500, 620)
    ms = binop(m, unreal.MaterialExpressionMultiply, molten, molten, -650, 600)
    gc = ex(m, unreal.MaterialExpressionLinearInterpolate, -400, 560)
    con(lc, 'RGB', gc, 'A'); con(core, 'RGB', gc, 'B'); con(ms, '', gc, 'Alpha')
    e1 = binop(m, unreal.MaterialExpressionMultiply, glowmask, gc, -300, 400)
    e2 = binop(m, unreal.MaterialExpressionMultiply, e1, li, -150, 400)
    e3 = binop(m, unreal.MaterialExpressionMultiply, e2, pulse, 0, 400)
    MEL.connect_material_property(e3, '', unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    ct = vec(m, 'CrustTint', (0.22, 0.19, 0.18, 1), -1250, -650)
    crust = binop(m, unreal.MaterialExpressionMultiply, b, ct, -1000, -500, 'RGB')
    hot = vec(m, 'HotColor', (0.6, 0.12, 0.02, 1), -1000, -350)
    bc = ex(m, unreal.MaterialExpressionLinearInterpolate, -300, -400)
    con(crust, '', bc, 'A'); con(hot, 'RGB', bc, 'B'); con(molten, '', bc, 'Alpha')
    MEL.connect_material_property(bc, '', unreal.MaterialProperty.MP_BASE_COLOR)
    flat = ex(m, unreal.MaterialExpressionConstant3Vector, -650, -150); flat.set_editor_property('constant', unreal.LinearColor(0, 0, 1, 1))
    nn = ex(m, unreal.MaterialExpressionLinearInterpolate, -300, -150)
    con(n, 'RGB', nn, 'A'); con(flat, '', nn, 'B'); con(molten, '', nn, 'Alpha')
    MEL.connect_material_property(nn, '', unreal.MaterialProperty.MP_NORMAL)
    rr = ex(m, unreal.MaterialExpressionLinearInterpolate, -300, 100)
    hr = ex(m, unreal.MaterialExpressionConstant, -500, 150); hr.set_editor_property('r', 0.35)
    con(o, 'G', rr, 'A'); con(hr, '', rr, 'B'); con(molten, '', rr, 'Alpha')
    MEL.connect_material_property(rr, '', unreal.MaterialProperty.MP_ROUGHNESS)
    MEL.recompile_material(m); EAL.save_loaded_asset(m, False)
    return m

def mi(name, parent, scalars={}, vecs={}, texs={}):
    p = LOOK + '/' + name
    if EAL.does_asset_exist(p):
        i = unreal.load_asset(p)
    else:
        i = AT.create_asset(name, LOOK, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(i, parent)
    for k, v in scalars.items(): MEL.set_material_instance_scalar_parameter_value(i, k, v)
    for k, v in vecs.items(): MEL.set_material_instance_vector_parameter_value(i, k, unreal.LinearColor(*v))
    for k, v in texs.items(): MEL.set_material_instance_texture_parameter_value(i, k, unreal.load_asset(v))
    EAL.save_loaded_asset(i, False)
    return i
