# HUD v2 layout pass on WBP_GameUI, in place (keeps every existing widget variable).
# Run inside execute_python: exec(open(ui_build.py).read()); exec(open(ui_upgrade.py).read()); exec(open(ui_v2.py).read()); await ui_v2()
WBPP = WBP + '.WBP_GameUI:WidgetTree.'

async def W2(parent, cls, name, var=False, index=-1):
    r = await call_tool(WS + 'CreateAndAddWidget', widgetBlueprint=WBPR, widgetClass={'refPath': cls},
                        widgetDisplayName=name, parentWidget=({'refPath': parent} if parent else None), childIndex=index)
    w = unreal.load_object(None, r['widget']['refPath'])
    s = unreal.load_object(None, r['slot']['refPath']) if r.get('slot') and r['slot'].get('refPath') else None
    if var:
        await call_tool(WS + 'ToggleWidgetAsVariable', widgetBlueprint=WBPR, widget={'refPath': r['widget']['refPath']}, bIsVariable=True)
    return r['widget']['refPath'], w, s

async def move(name, parent, index=-1):
    r = await call_tool(WS + 'MoveWidget', widgetBlueprint=WBPR, widget={'refPath': WBPP + name},
                        newParent={'refPath': parent}, childIndex=index)
    return unreal.load_object(None, r['slot']['refPath'])

async def wrap(name, cls):
    r = await call_tool(WS + 'WrapWidgets', widgetBlueprint=WBPR, widgets=[{'refPath': WBPP + name}],
                        wrapperClass={'refPath': cls})
    info = r[0] if isinstance(r, list) else r['returnValue'][0]
    return info['widget']['refPath'], unreal.load_object(None, info['widget']['refPath'])

def sizebox(w, wdt=None, hgt=None):
    if wdt is not None:
        w.set_editor_property('width_override', float(wdt)); w.set_editor_property('override_width_override', True)
    if hgt is not None:
        w.set_editor_property('height_override', float(hgt)); w.set_editor_property('override_height_override', True)

def tfont(name, size, bold=True, color=None, outline=None):
    t = wobj(name)
    font(t, size, bold, outline if outline is not None else (2 if size < 40 else 4), color)
    return t

async def ui_v2():
    log = []
    dark = lc(0.015, 0.014, 0.022, 0.78)
    # ---------- top left: round chip
    rounded('RoundBox', 14.0, lc(1, 0.62, 0.1, 0.35))
    wobj('RoundBox').set_editor_property('padding', unreal.Margin(20, 10, 22, 12))
    tfont('RoundTitle', 34, color=lc(1, 0.66, 0.16))
    tfont('RoundInfo', 17, bold=False, color=lc(0.9, 0.9, 0.9, 0.9))
    # ---------- top right: standings
    rounded('BoardBox', 14.0, lc(1, 1, 1, 0.14))
    wobj('BoardBox').set_editor_property('padding', unreal.Margin(20, 10, 20, 12))
    for i in range(4):
        tfont('Board%d' % i, 26)
        wobj('Board%d' % i).get_editor_property('slot').set_padding(unreal.Margin(0, 2, 0, 2))
    # ---------- bottom: player cards (badge | name + item | shove)
    for i in range(4):
        card = wobj('PlayerCard%d' % i)
        card.set_editor_property('padding', unreal.Margin(8, 8, 16, 8))
        rounded('PlayerCard%d' % i, 16.0, lc(1, 1, 1, 0.16))
        if not wobj('PPlace%d' % i):
            vbname = wobj('Player%d' % i).get_parent().get_name()
            hbp, hbw = await wrap(vbname, '/Script/UMG.HorizontalBox')
            sbp, sbw, sbs = await W2(hbp, '/Script/UMG.SizeBox', 'PBadgeSize%d' % i, index=0)
            sizebox(sbw, 72, 60)
            sbs.set_vertical_alignment(VC)
            bp_, bw, bs = await W2(sbp, '/Script/UMG.Border', 'PBadge%d' % i, var=True)
            bw.set_editor_property('horizontal_alignment', HC)
            bw.set_editor_property('vertical_alignment', VC)
            bw.set_editor_property('brush_color', lc(0.9, 0.2, 0.2, 1))
            _, pt, _ = await T(bp_, 'PPlace%d' % i, '1ST', 24, just=JC)
            vb = wobj(vbname)
            vs = vb.get_editor_property('slot')
            sz = unreal.SlateChildSize(); sz.set_editor_property('size_rule', unreal.SlateSizeRule.FILL); vs.set_size(sz)
            vs.set_vertical_alignment(VC); vs.set_padding(unreal.Margin(12, 0, 8, 0))
            _, sh, ss = await T(hbp, 'PShove%d' % i, 'SHOVE', 14, color=lc(1, 1, 1))
            ss.set_vertical_alignment(VC)
            log.append('card%d' % i)
        rounded('PBadge%d' % i, 12.0)
        tfont('Player%d' % i, 20)
        tfont('PlayerSub%d' % i, 17, bold=True, color=lc(1, 0.86, 0.35))
        tfont('PPlace%d' % i, 24)
    # ---------- build: banner at the top, floating cards at the bottom
    if not wobj('BuildBanner'):
        bp_, bw, bs = await W2(WBPP + 'Root', '/Script/UMG.Border', 'BuildBanner', var=True)
        canvas(bs, (0.5, 0), (0.5, 0), (0.5, 0), (0, 22), auto=True)
        vbp, vbw, _ = await W2(bp_, '/Script/UMG.VerticalBox', 'BannerVB')
        s = await move('BuildTitle', vbp); boxslot(s, h=HC)
        s = await move('BuildHint', vbp); boxslot(s, h=HC, pad=(0, 2, 0, 8))
        s = await move('BuildTimer', vbp); boxslot(s, h=HC)
        sbp, sbw = await wrap('BuildTimer', '/Script/UMG.SizeBox')
        sizebox(sbw, 560, 10)
        log.append('banner')
    bw = wobj('BuildBanner')
    bw.set_editor_property('padding', unreal.Margin(34, 12, 34, 16))
    bw.set_editor_property('brush_color', lc(0.2, 0.05, 0.05, 0.9))
    rounded('BuildBanner', 18.0, lc(1, 1, 1, 0.22))
    tfont('BuildTitle', 36, color=lc(1, 1, 1))
    t = wobj('BuildTitle'); t.set_editor_property('justification', JC)
    tfont('BuildHint', 18, bold=False, color=lc(1, 1, 1, 0.92))
    wobj('BuildHint').set_editor_property('justification', JC)
    tm = wobj('BuildTimer')
    st = tm.get_editor_property('widget_style')
    for k in ('background_image', 'fill_image'):
        b = st.get_editor_property(k)
        b.set_editor_property('draw_as', unreal.SlateBrushDrawType.ROUNDED_BOX)
        o = b.get_editor_property('outline_settings')
        o.set_editor_property('corner_radii', unreal.Vector4(5, 5, 5, 5))
        o.set_editor_property('rounding_type', unreal.SlateBrushRoundingType.FIXED_RADIUS)
        b.set_editor_property('outline_settings', o)
        if k == 'background_image':
            b.set_editor_property('tint_color', unreal.SlateColor(lc(0, 0, 0, 0.45)))
        st.set_editor_property(k, b)
    tm.set_editor_property('widget_style', st)
    bp = wobj('BuildPanel')
    bp.set_editor_property('brush_color', lc(0, 0, 0, 0))
    bp.set_editor_property('padding', unreal.Margin(0, 0, 0, 26))
    bp.set_editor_property('vertical_alignment', unreal.VerticalAlignment.V_ALIGN_BOTTOM)
    s = bp.get_editor_property('slot')
    canvas(s, (0, 1), (1, 1), (0, 1), (0, 0), size=(0, 270))
    for i in range(3):
        sizebox(wobj('CardSize%d' % i), 340, 214)
        wobj('CardSize%d' % i).get_editor_property('slot').set_padding(unreal.Margin(12, 0, 12, 0))
        c = wobj('Card%d' % i)
        c.set_editor_property('padding', unreal.Margin(20, 14, 20, 14))
        rounded('Card%d' % i, 18.0, lc(1, 1, 1, 0.25))
        tfont('CardKind%d' % i, 14, color=lc(1, 1, 1, 0.75), outline=0)
        tfont('CardName%d' % i, 28)
        tfont('CardText%d' % i, 17, bold=False, outline=1)
        wobj('CardText%d' % i).set_editor_property('wrap_text_at', 296.0)
        tfont('CardDanger%d' % i, 17, color=lc(1, 0.42, 0.3))
        wobj('CardName%d' % i).get_editor_property('slot').set_padding(unreal.Margin(0, 2, 0, 4))
    # ---------- messages
    tfont('CenterMsg', 66, color=lc(1, 0.96, 0.85), outline=5)
    tfont('SubMsg', 28, color=lc(1, 1, 1), outline=3)
    tfont('CountMsg', 200, color=lc(1, 0.8, 0.2), outline=8)
    for n in ('CenterMsg', 'CountMsg'):
        wobj(n).set_editor_property('render_transform_pivot', unreal.Vector2D(0.5, 0.5))
    # ---------- scores
    rounded('ScorePanel', 22.0, lc(1, 0.62, 0.1, 0.35))
    wobj('ScorePanel').set_editor_property('brush_color', lc(0.02, 0.018, 0.03, 0.92))
    tfont('ScoreTitle', 52, color=lc(1, 0.66, 0.16))
    for i in range(4):
        b = wobj('ScoreBar%d' % i)
        st = b.get_editor_property('widget_style')
        for k in ('background_image', 'fill_image'):
            br = st.get_editor_property(k)
            br.set_editor_property('draw_as', unreal.SlateBrushDrawType.ROUNDED_BOX)
            o = br.get_editor_property('outline_settings')
            o.set_editor_property('corner_radii', unreal.Vector4(10, 10, 10, 10))
            o.set_editor_property('rounding_type', unreal.SlateBrushRoundingType.FIXED_RADIUS)
            br.set_editor_property('outline_settings', o)
            if k == 'background_image':
                br.set_editor_property('tint_color', unreal.SlateColor(lc(1, 1, 1, 0.08)))
            st.set_editor_property(k, br)
        b.set_editor_property('widget_style', st)
    r = await call_tool(WS + 'CompileWidgetBlueprint', widgetBlueprint=WBPR)
    unreal.EditorAssetLibrary.save_asset(WBP)
    return [log, r]

async def ui_v2_lobby():
    for i in range(4):
        sizebox(wobj('SeatSize%d' % i), 300, 250)
        wobj('SeatSize%d' % i).get_editor_property('slot').set_padding(unreal.Margin(10, 0, 10, 0))
        wobj('Seat%d' % i).set_editor_property('padding', unreal.Margin(18, 14, 18, 14))
        tfont('SeatTag%d' % i, 34)
        tfont('SeatSpecies%d' % i, 28)
        tfont('SeatTwist%d' % i, 17, bold=False, outline=1)
        wobj('SeatTwist%d' % i).set_editor_property('wrap_text_at', 262.0)
        tfont('SeatDevice%d' % i, 16, bold=True, color=lc(1, 1, 1, 0.85), outline=1)
        wobj('SeatDevice%d' % i).set_editor_property('wrap_text_at', 262.0)
        wobj('SeatDevice%d' % i).get_editor_property('slot').set_padding(unreal.Margin(0, 10, 0, 0))
    lp = wobj('LobbyPanel')
    lp.set_editor_property('brush_color', lc(0.02, 0.015, 0.02, 0.82))
    t = wobj('LobbySub'); t.set_editor_property('wrap_text_at', 1100.0)
    t = wobj('LobbyHelp')
    t.set_editor_property('text', unreal.Text('Join: press your shove key (Q, Right Shift, U, Num 7) or A on a gamepad.   Left / Right picks your dino.   Your item key leaves.'))
    t.set_editor_property('wrap_text_at', 1150.0)
    font(t, 18, False, 1)
    r = await call_tool(WS + 'CompileWidgetBlueprint', widgetBlueprint=WBPR)
    unreal.EditorAssetLibrary.save_asset(WBP)
    return r

async def ui_v2_cards3():
    # SHOVE tag moved under the item line so long dino names get the full card width
    for i in range(4):
        vb = wobj('Player%d' % i).get_parent()
        if wobj('PShove%d' % i).get_parent() != vb:
            await move('PShove%d' % i, vb.get_path_name())
        tfont('Player%d' % i, 19); tfont('PlayerSub%d' % i, 15); tfont('PShove%d' % i, 13)
        sizebox(wobj('PBadgeSize%d' % i), 70, 66)
