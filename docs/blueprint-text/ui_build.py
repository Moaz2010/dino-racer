# Builds /Game/DinoRacer/Gameplay/UI/WBP_GameUI. Run inside execute_python: exec(open(...).read()); await build_ui()
WS = 'UMGEditor.WidgetBlueprintEditorSubsystem.'
UIF = '/Game/DinoRacer/Gameplay/UI'
WBP = UIF + '/WBP_GameUI'
WBPR = {'refPath': WBP + '.WBP_GameUI'}
LOG = []

def lc(r, g, b, a=1.0):
    return unreal.LinearColor(r, g, b, a)

async def W(parent, cls, name, var=False):
    r = await call_tool(WS + 'CreateAndAddWidget', widgetBlueprint=WBPR, widgetClass={'refPath': cls},
                        widgetDisplayName=name, parentWidget=({'refPath': parent} if parent else None))
    w = unreal.load_object(None, r['widget']['refPath'])
    s = unreal.load_object(None, r['slot']['refPath']) if r.get('slot') and r['slot'].get('refPath') else None
    if var:
        await call_tool(WS + 'ToggleWidgetAsVariable', widgetBlueprint=WBPR, widget={'refPath': r['widget']['refPath']}, bIsVariable=True)
    return r['widget']['refPath'], w, s

def font(w, size, bold=True, outline=2, color=None):
    f = w.get_editor_property('font')
    f.set_editor_property('size', size)
    f.set_editor_property('typeface_font_name', 'Bold' if bold else 'Regular')
    o = f.get_editor_property('outline_settings')
    o.set_editor_property('outline_size', outline)
    o.set_editor_property('outline_color', lc(0, 0, 0, 0.85))
    f.set_editor_property('outline_settings', o)
    w.set_editor_property('font', f)
    if color is not None:
        w.set_editor_property('color_and_opacity', unreal.SlateColor(color))

async def T(parent, name, text, size, bold=True, color=None, var=True, wrap=0.0, just=None):
    p, w, s = await W(parent, '/Script/UMG.TextBlock', name, var)
    w.set_editor_property('text', unreal.Text(text))
    font(w, size, bold, 2 if size < 40 else 4, color)
    if wrap > 0:
        w.set_editor_property('auto_wrap_text', True)
        w.set_editor_property('wrap_text_at', wrap)
    if just is not None:
        w.set_editor_property('justification', just)
    return p, w, s

def canvas(s, amin, amax, align, pos, size=None, auto=False):
    s.set_anchors(unreal.Anchors(minimum=unreal.Vector2D(*amin), maximum=unreal.Vector2D(*amax)))
    s.set_alignment(unreal.Vector2D(*align))
    s.set_position(unreal.Vector2D(*pos))
    if size is not None:
        s.set_size(unreal.Vector2D(*size))
    s.set_auto_size(auto)

def boxslot(s, h=None, v=None, pad=None, fill=False):
    if s is None:
        return
    if h is not None:
        s.set_horizontal_alignment(h)
    if v is not None:
        s.set_vertical_alignment(v)
    if pad is not None:
        s.set_padding(unreal.Margin(*pad))
    if fill and hasattr(s, 'set_size'):
        sz = unreal.SlateChildSize(); sz.set_editor_property('size_rule', unreal.SlateSizeRule.FILL); s.set_size(sz)

async def border(parent, name, color, pad=(16, 12, 16, 12), var=False):
    p, w, s = await W(parent, '/Script/UMG.Border', name, var)
    w.set_editor_property('brush_color', color)
    w.set_editor_property('padding', unreal.Margin(*pad))
    return p, w, s

HC = unreal.HorizontalAlignment.H_ALIGN_CENTER
HL = unreal.HorizontalAlignment.H_ALIGN_LEFT
HF = unreal.HorizontalAlignment.H_ALIGN_FILL
VC = unreal.VerticalAlignment.V_ALIGN_CENTER
JC = unreal.TextJustify.CENTER

async def build_ui():
    if unreal.EditorAssetLibrary.does_asset_exist(WBP):
        unreal.EditorAssetLibrary.delete_asset(WBP)
    await call_tool(WS + 'CreateWidgetBlueprint', folderPath=UIF, assetName='WBP_GameUI', parentClass={'refPath': '/Script/UMG.UserWidget'})
    root, rw, _ = await W(None, '/Script/UMG.CanvasPanel', 'Root')
    dark = lc(0.01, 0.012, 0.02, 0.6)
    # ---- HUD: round box (top left)
    p, w, s = await border(root, 'RoundBox', dark, var=True)
    canvas(s, (0, 0), (0, 0), (0, 0), (28, 22), auto=True)
    vb, _, _ = await W(p, '/Script/UMG.VerticalBox', 'RoundVB')
    await T(vb, 'RoundTitle', 'ROUND 1', 40, color=lc(1, 0.62, 0.1))
    await T(vb, 'RoundInfo', '4 of 4 still in', 20, bold=False)
    # ---- HUD: board (top right)
    p, w, s = await border(root, 'BoardBox', dark, var=True)
    canvas(s, (1, 0), (1, 0), (1, 0), (-28, 22), auto=True)
    vb, _, _ = await W(p, '/Script/UMG.VerticalBox', 'BoardVB')
    for i in range(4):
        await T(vb, 'Board%d' % i, 'P%d' % (i + 1), 28)
    # ---- HUD: players (bottom)
    p, w, s = await W(root, '/Script/UMG.HorizontalBox', 'PlayersBox', True)
    canvas(s, (0.5, 1), (0.5, 1), (0.5, 1), (0, -22), auto=True)
    for i in range(4):
        bp_, bw, bs = await border(p, 'PlayerCard%d' % i, dark, pad=(18, 10, 18, 10), var=True)
        boxslot(bs, pad=(10, 0, 10, 0))
        await T(bp_, 'Player%d' % i, 'P%d' % (i + 1), 24, wrap=0)
    # ---- centre message
    p, w, s = await T(root, 'CenterMsg', '', 72, color=lc(1, 0.95, 0.8), just=JC)
    canvas(s, (0.5, 0.38), (0.5, 0.38), (0.5, 0.5), (0, 0), auto=True)
    p, w, s = await T(root, 'SubMsg', '', 30, color=lc(1, 1, 1), just=JC)
    canvas(s, (0.5, 0.5), (0.5, 0.5), (0.5, 0.5), (0, 0), auto=True)
    # ---- build panel (bottom)
    p, w, s = await border(root, 'BuildPanel', lc(0.05, 0.05, 0.08, 0.85), pad=(30, 18, 30, 18), var=True)
    canvas(s, (0, 1), (1, 1), (0, 1), (0, 0), size=(0, 330))
    vb, _, _ = await W(p, '/Script/UMG.VerticalBox', 'BuildVB')
    _, _, ts = await T(vb, 'BuildTitle', 'P1 builds', 40)
    _, _, ts = await T(vb, 'BuildHint', 'Left/right choose, shove plays the card', 22, bold=False)
    pb, pw, ps = await W(vb, '/Script/UMG.ProgressBar', 'BuildTimer', True)
    pw.set_editor_property('percent', 1.0)
    boxslot(ps, pad=(0, 8, 0, 10))
    hb, _, hs = await W(vb, '/Script/UMG.HorizontalBox', 'CardsBox')
    boxslot(hs, h=HC)
    for i in range(3):
        sb, sw, ss = await W(hb, '/Script/UMG.SizeBox', 'CardSize%d' % i, True)
        sw.set_editor_property('width_override', 380.0); sw.set_editor_property('override_width_override', True)
        sw.set_editor_property('height_override', 190.0); sw.set_editor_property('override_height_override', True)
        boxslot(ss, pad=(14, 0, 14, 0))
        cb, cw, cs = await border(sb, 'Card%d' % i, lc(0.15, 0.15, 0.2, 1), pad=(16, 12, 16, 12), var=True)
        cv, _, _ = await W(cb, '/Script/UMG.VerticalBox', 'CardVB%d' % i)
        await T(cv, 'CardKind%d' % i, 'ROAD PIECE', 16, color=lc(0.8, 0.8, 0.8))
        await T(cv, 'CardName%d' % i, 'Stone Run', 30)
        await T(cv, 'CardText%d' % i, '2 cells straight', 18, bold=False, wrap=340.0)
        await T(cv, 'CardDanger%d' % i, '', 22, color=lc(1, 0.3, 0.2))
    # ---- score panel (centre)
    p, w, s = await border(root, 'ScorePanel', lc(0.03, 0.03, 0.05, 0.9), pad=(40, 28, 40, 28), var=True)
    canvas(s, (0.5, 0.5), (0.5, 0.5), (0.5, 0.5), (0, 0), auto=True)
    vb, _, _ = await W(p, '/Script/UMG.VerticalBox', 'ScoreVB')
    _, _, ts = await T(vb, 'ScoreTitle', 'Round 1', 48, color=lc(1, 0.62, 0.1))
    boxslot(ts, h=HC, pad=(0, 0, 0, 18))
    for i in range(4):
        hb, _, hs = await W(vb, '/Script/UMG.HorizontalBox', 'ScoreRow%d' % i)
        boxslot(hs, pad=(0, 6, 0, 6))
        nb, nw, ns = await W(hb, '/Script/UMG.SizeBox', 'ScoreNameSize%d' % i)
        nw.set_editor_property('width_override', 400.0); nw.set_editor_property('override_width_override', True)
        boxslot(ns, v=VC)
        await T(nb, 'ScoreName%d' % i, 'P1 Raptor', 30)
        bb, bw, bs = await W(hb, '/Script/UMG.SizeBox', 'ScoreBarSize%d' % i)
        bw.set_editor_property('width_override', 440.0); bw.set_editor_property('override_width_override', True)
        bw.set_editor_property('height_override', 34.0); bw.set_editor_property('override_height_override', True)
        boxslot(bs, v=VC)
        await W(bb, '/Script/UMG.ProgressBar', 'ScoreBar%d' % i, True)
        _, _, vs = await T(hb, 'ScoreVal%d' % i, '0', 30)
        boxslot(vs, v=VC, pad=(18, 0, 18, 0))
        _, _, rs = await T(hb, 'ScoreRes%d' % i, '', 20, bold=False, color=lc(0.85, 0.85, 0.85))
        boxslot(rs, v=VC)
    _, _, hs = await T(vb, 'ScoreHint', '', 22, bold=False)
    boxslot(hs, h=HC, pad=(0, 18, 0, 0))
    # ---- lobby (full screen)
    p, w, s = await border(root, 'LobbyPanel', lc(0.015, 0.02, 0.03, 0.85), pad=(60, 40, 60, 40), var=True)
    canvas(s, (0, 0), (1, 1), (0, 0), (0, 0), size=(0, 0))
    w.set_editor_property('horizontal_alignment', HC)
    w.set_editor_property('vertical_alignment', VC)
    vb, _, _ = await W(p, '/Script/UMG.VerticalBox', 'LobbyVB')
    _, _, ts = await T(vb, 'LobbyTitle', 'DINO RACER', 110, color=lc(1, 0.55, 0.08), var=False)
    boxslot(ts, h=HC)
    _, _, ts = await T(vb, 'LobbySub', 'Build the course together, then race it. Fall off the screen and you are out. Round winner +3, runner-up +1, first to 10 wins.', 22, bold=False, var=False, wrap=1300.0, just=JC)
    boxslot(ts, h=HC, pad=(0, 4, 0, 26))
    hb, _, hs = await W(vb, '/Script/UMG.HorizontalBox', 'SeatsBox')
    boxslot(hs, h=HC)
    for i in range(4):
        sb, sw, ss = await W(hb, '/Script/UMG.SizeBox', 'SeatSize%d' % i)
        sw.set_editor_property('width_override', 340.0); sw.set_editor_property('override_width_override', True)
        sw.set_editor_property('height_override', 250.0); sw.set_editor_property('override_height_override', True)
        boxslot(ss, pad=(12, 0, 12, 0))
        cb, cw, cs = await border(sb, 'Seat%d' % i, lc(0.3, 0.3, 0.3, 1), pad=(18, 14, 18, 14), var=True)
        cv, _, _ = await W(cb, '/Script/UMG.VerticalBox', 'SeatVB%d' % i)
        await T(cv, 'SeatTag%d' % i, 'P%d' % (i + 1), 40)
        await T(cv, 'SeatSpecies%d' % i, '< Raptor >', 32)
        await T(cv, 'SeatTwist%d' % i, '', 18, bold=False, wrap=300.0)
        await T(cv, 'SeatDevice%d' % i, 'AI', 18, bold=False, wrap=300.0, color=lc(0.9, 0.9, 0.9))
    _, _, ts = await T(vb, 'LobbyHelp', 'Join: press your shove key (Q, Right Shift, U, Numpad 7) or a gamepad A. Left/right picks your dino, your weapon key leaves. Empty seats are AI dinos.', 20, bold=False, var=False, wrap=1500.0, just=JC)
    boxslot(ts, h=HC, pad=(0, 26, 0, 8))
    _, _, ts = await T(vb, 'LobbySettings', 'Weapons ON (T)   Walls OFF (G)   World volcano (B)', 26)
    boxslot(ts, h=HC, pad=(0, 6, 0, 6))
    _, _, ts = await T(vb, 'LobbyStart', 'Press Enter or Start to race', 40, color=lc(1, 0.85, 0.3))
    boxslot(ts, h=HC, pad=(0, 14, 0, 0))
    # ---- pause
    p, w, s = await border(root, 'PausePanel', lc(0, 0, 0, 0.55), var=True)
    canvas(s, (0, 0), (1, 1), (0, 0), (0, 0), size=(0, 0))
    w.set_editor_property('horizontal_alignment', HC)
    w.set_editor_property('vertical_alignment', VC)
    await T(p, 'PauseText', 'PAUSED\nEsc or P to resume', 72, var=False, just=JC)
    r = await call_tool(WS + 'CompileWidgetBlueprint', widgetBlueprint=WBPR)
    unreal.EditorAssetLibrary.save_asset(WBP)
    return r
