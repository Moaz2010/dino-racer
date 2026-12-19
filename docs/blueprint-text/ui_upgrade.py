# In-place upgrade of WBP_GameUI (keeps graph variables). Run inside execute_python after exec(ui_build.py):
#   exec(open(UI_UPGRADE).read()); await ui_upgrade()
P = WBP + '.WBP_GameUI:WidgetTree.'

def wobj(n):
    return unreal.load_object(None, P + n)

def rounded(name, radius=14.0, outline=None):
    b = wobj(name)
    if not b:
        return name + '?'
    br = b.get_editor_property('background')
    br.set_editor_property('draw_as', unreal.SlateBrushDrawType.ROUNDED_BOX)
    os_ = br.get_editor_property('outline_settings')
    os_.set_editor_property('corner_radii', unreal.Vector4(radius, radius, radius, radius))
    os_.set_editor_property('rounding_type', unreal.SlateBrushRoundingType.FIXED_RADIUS)
    if outline is not None:
        os_.set_editor_property('width', 2.0)
        os_.set_editor_property('color', unreal.SlateColor(outline))
    br.set_editor_property('outline_settings', os_)
    b.set_editor_property('background', br)
    return name

async def ui_upgrade():
    out = []
    # 1. rounded panels
    for n in ['RoundBox', 'BoardBox', 'ScorePanel'] + ['PlayerCard%d' % i for i in range(4)] + \
             ['Card%d' % i for i in range(3)] + ['Seat%d' % i for i in range(4)]:
        out.append(rounded(n, 16.0 if n.startswith(('Card', 'Seat')) else 14.0, lc(1, 1, 1, 0.12)))
    # 2. player cards: share the bottom width, two lines (name + place, then weapon + shove)
    pb = wobj('PlayersBox')
    s = pb.get_editor_property('slot')
    s.set_anchors(unreal.Anchors(minimum=unreal.Vector2D(0, 1), maximum=unreal.Vector2D(1, 1)))
    s.set_alignment(unreal.Vector2D(0, 1))
    s.set_offsets(unreal.Margin(24, -18, 24, 0))
    s.set_auto_size(True)
    for i in range(4):
        card = wobj('PlayerCard%d' % i)
        cs = card.get_editor_property('slot')
        sz = unreal.SlateChildSize(); sz.set_editor_property('size_rule', unreal.SlateSizeRule.FILL); cs.set_size(sz)
        cs.set_padding(unreal.Margin(6, 0, 6, 0))
        card.set_editor_property('padding', unreal.Margin(16, 8, 16, 10))
        t = wobj('Player%d' % i)
        font(t, 24, True, 2)
        if not wobj('PlayerSub%d' % i):
            r = await call_tool(WS + 'WrapWidgets', widgetBlueprint=WBPR, widgets=[{'refPath': P + 'Player%d' % i}],
                                wrapperClass={'refPath': '/Script/UMG.VerticalBox'})
            vb = r[0]['widget']['refPath'] if isinstance(r, list) else r['returnValue'][0]['widget']['refPath']
            _, st, _ = await T(vb, 'PlayerSub%d' % i, 'no weapon', 15, bold=False, color=lc(0.92, 0.92, 0.92))
            st.set_editor_property('clipping', unreal.WidgetClipping.CLIP_TO_BOUNDS)
        t.set_editor_property('clipping', unreal.WidgetClipping.CLIP_TO_BOUNDS)
    # 3. big countdown number
    if not wobj('CountMsg'):
        _, w, s = await T(P + 'Root', 'CountMsg', '3', 190, color=lc(1, 0.85, 0.25), just=JC)
        canvas(s, (0.5, 0.4), (0.5, 0.4), (0.5, 0.5), (0, 0), auto=True)
    # 4. softer, warmer dark for HUD panels
    for n in ['RoundBox', 'BoardBox'] + ['PlayerCard%d' % i for i in range(4)]:
        wobj(n).set_editor_property('brush_color', lc(0.02, 0.018, 0.03, 0.72))
    r = await call_tool(WS + 'CompileWidgetBlueprint', widgetBlueprint=WBPR)
    unreal.EditorAssetLibrary.save_asset(WBP)
    return [out, r]
