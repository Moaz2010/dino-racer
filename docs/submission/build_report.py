"""Builds the CSC317 final report PDF for Dino Racer.

    python docs/submission/build_report.py

Writes docs/submission/CSC317_FinalReport_DinoRacer.pdf. Needs reportlab and Pillow (both already installed).
Screenshots come from docs/submission/img/ (made by tools/shots.cjs); they are downscaled to JPEG on the fly so
the PDF stays small. Every fact in here comes from the code in src/ and from STATUS.md.
"""
import os
import tempfile

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    CondPageBreak, Image, KeepTogether, ListFlowable, ListItem, PageBreak, Paragraph, SimpleDocTemplate, Spacer,
    Table, TableStyle,
)

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, 'img')
OUT = os.path.join(HERE, 'CSC317_FinalReport_DinoRacer.pdf')
TMP = tempfile.mkdtemp(prefix='dino_report_')

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm
TEXT_W = PAGE_W - 2 * MARGIN

# ---------------------------------------------------------------- colours and styles
INK = colors.HexColor('#1d1b1a')
MUTED = colors.HexColor('#6b625c')
ACCENT = colors.HexColor('#d9541e')  # lava orange
ACCENT_DARK = colors.HexColor('#8a2c0b')
RULE = colors.HexColor('#e6dcd3')
HEAD_BG = colors.HexColor('#2a1e1a')
ROW_BG = colors.HexColor('#faf6f2')

base = getSampleStyleSheet()
S = {
    'body': ParagraphStyle('body', parent=base['Normal'], fontName='Helvetica', fontSize=9.6, leading=13.4,
                           textColor=INK, spaceAfter=5),
    'small': ParagraphStyle('small', parent=base['Normal'], fontName='Helvetica', fontSize=8.4, leading=11,
                            textColor=INK),
    'cell': ParagraphStyle('cell', parent=base['Normal'], fontName='Helvetica', fontSize=8.4, leading=10.8,
                           textColor=INK),
    'cellb': ParagraphStyle('cellb', parent=base['Normal'], fontName='Helvetica-Bold', fontSize=8.4, leading=10.8,
                            textColor=INK),
    'th': ParagraphStyle('th', parent=base['Normal'], fontName='Helvetica-Bold', fontSize=8.4, leading=10.8,
                         textColor=colors.white),
    'h1': ParagraphStyle('h1', parent=base['Heading1'], fontName='Helvetica-Bold', fontSize=16, leading=20,
                         textColor=ACCENT_DARK, spaceBefore=4, spaceAfter=7),
    'h2': ParagraphStyle('h2', parent=base['Heading2'], fontName='Helvetica-Bold', fontSize=11.5, leading=15,
                         textColor=INK, spaceBefore=7, spaceAfter=3),
    'caption': ParagraphStyle('caption', parent=base['Normal'], fontName='Helvetica-Oblique', fontSize=8,
                              leading=10.2, textColor=MUTED, spaceBefore=2, spaceAfter=6),
    'code': ParagraphStyle('code', parent=base['Normal'], fontName='Courier', fontSize=8.2, leading=10.6,
                           textColor=INK, backColor=ROW_BG, borderPadding=(4, 5, 4, 5), spaceBefore=3,
                           spaceAfter=7, leftIndent=5, rightIndent=5),
    'title': ParagraphStyle('title', fontName='Helvetica-Bold', fontSize=40, leading=44, textColor=ACCENT_DARK,
                            alignment=TA_CENTER),
    'subtitle': ParagraphStyle('subtitle', fontName='Helvetica', fontSize=13, leading=17, textColor=INK,
                               alignment=TA_CENTER),
    'centre': ParagraphStyle('centre', fontName='Helvetica', fontSize=10, leading=14, textColor=MUTED,
                             alignment=TA_CENTER),
}


def P(text, style='body'):
    return Paragraph(text, S[style])


def code(name):
    """Inline code font for file and function names."""
    return f'<font face="Courier" size="8.6">{name}</font>'


C = code


def bullets(items, style='body'):
    return ListFlowable(
        [ListItem(P(t, style), leftIndent=11) for t in items],
        bulletType='bullet', start='•', leftIndent=11, bulletFontSize=8, spaceAfter=4,
    )


def table(rows, widths, header=True, first_bold=False):
    data = []
    for i, row in enumerate(rows):
        out = []
        for j, cell in enumerate(row):
            if isinstance(cell, str):
                st = 'th' if header and i == 0 else ('cellb' if first_bold and j == 0 else 'cell')
                out.append(P(cell, st))
            else:
                out.append(cell)
        data.append(out)
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 3.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5),
        ('LINEBELOW', (0, 0), (-1, -1), 0.4, RULE),
    ]
    if header:
        style += [('BACKGROUND', (0, 0), (-1, 0), HEAD_BG)]
        style += [('BACKGROUND', (0, r), (-1, r), ROW_BG) for r in range(2, len(rows), 2)]
    t.setStyle(TableStyle(style))
    return t


_img_cache = {}


def jpeg(name, max_w=1100):
    """Downscale a screenshot to a JPEG in a temp folder (keeps the PDF small)."""
    if name in _img_cache:
        return _img_cache[name]
    src = os.path.join(IMG, name)
    im = PILImage.open(src).convert('RGB')
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), PILImage.LANCZOS)
    dst = os.path.join(TMP, os.path.splitext(name)[0] + '.jpg')
    im.save(dst, 'JPEG', quality=82, optimize=True)
    _img_cache[name] = (dst, im.width, im.height)
    return _img_cache[name]


def picture(name, width, caption=None):
    path, w, h = jpeg(name)
    img = Image(path, width=width, height=width * h / w)
    if not caption:
        return img
    return KeepTogether([img, P(caption, 'caption')])


def two_up(left, right, gap=6 * mm):
    """Two screenshots side by side, each with its caption."""
    w = (TEXT_W - gap) / 2
    def cell(item):
        path, iw, ih = jpeg(item[0])
        return [Image(path, width=w, height=w * ih / iw), P(item[1], 'caption')]
    cells = [[cell(left), cell(right) if right else '']]
    t = Table(cells, colWidths=[w + gap / 2, w + gap / 2])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0),
                           ('RIGHTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 0),
                           ('BOTTOMPADDING', (0, 0), (-1, -1), 0)]))
    return t


# ---------------------------------------------------------------- page decoration
def on_page(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(RULE)
    canvas.setLineWidth(0.6)
    canvas.line(MARGIN, 13 * mm, PAGE_W - MARGIN, 13 * mm)
    canvas.setFont('Helvetica', 7.8)
    canvas.setFillColor(MUTED)
    canvas.drawString(MARGIN, 9 * mm, 'Dino Racer  |  CSC317 Computer Graphics, final project report')
    canvas.drawRightString(PAGE_W - MARGIN, 9 * mm, f'Page {doc.page}')
    canvas.restoreState()


def on_first_page(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(ACCENT)
    canvas.rect(0, PAGE_H - 7 * mm, PAGE_W, 7 * mm, stroke=0, fill=1)
    canvas.restoreState()
    on_page(canvas, doc)


# ---------------------------------------------------------------- content
story = []

# ---- Title page
story += [
    Spacer(1, 14 * mm),
    P('DINO RACER', 'title'),
    Spacer(1, 4 * mm),
    P('A Three.js party racing game: build the course together, then race it', 'subtitle'),
    Spacer(1, 2 * mm),
    P('CSC317 Computer Graphics, final project report. Presented Sunday 20 December 2026.', 'centre'),
    Spacer(1, 8 * mm),
    picture('05-race-volcano.png', TEXT_W),
    Spacer(1, 8 * mm),
]
team_rows = [
    ['Team member', 'Student ID', 'Main area'],
    ['Moaz Hassan El-Garawany', 'ID: ________', 'C: gameplay, camera, AI, HUD, sound, integration'],
    ['Youssef Maged', 'ID: ________', 'A: dinosaurs, rigs, animation, model generator'],
    ['Adham Ahmed Atia', 'ID: 320240123', 'B: world, track, hazards, shaders, textures'],
]
story += [
    table(team_rows, [62 * mm, 34 * mm, TEXT_W - 96 * mm]),
    Spacer(1, 6 * mm),
    P(f'Play it in the browser: <b>https://dino-racer-xi.vercel.app</b> (also at <b>game.iqraxis.com</b> once its '
      f'DNS record is added). Source: the {C("graphics-dino-racer")} repository, see section 6.', 'centre'),
    PageBreak(),
]

# ---- Requirements checklist
story += [
    P('Course requirements checklist', 'h1'),
    P('Each item of the course pre-submission checklist, and where it lives in the game and in the code.'),
    table([
        ['Requirement', 'Where it is in Dino Racer'],
        ['Real-time 3D environment (about 30 to 60 fps) with primitive or imported objects',
         f'A WebGL scene drawn by Three.js every frame. Imported, skinned {C(".glb")} dinosaurs; primitive and '
         f'generated geometry for the track, hazards and scenery. The game targets 60 fps and lowers quality step '
         f'by step to hold it (the adaptive quality ladder in {C("src/core/renderer.js")}). Measured about '
         f'55 fps on average (minimum 37) on an Intel Iris Xe laptop in an automated play-test.'],
        ['At least one dynamic, user-controlled camera',
         f'The orbit chase camera ({C("createOrbitCamera")} in {C("src/gameplay/camera.js")}): press C, drag the '
         f'mouse to orbit, use the wheel to zoom, or the gamepad right stick. Also a moving shared leader camera '
         f'and a top-down build camera.'],
        ['At least one light source with diffuse / specular shading',
         f'Hemisphere light, a directional sun with PCF shadow maps and a rim light ({C("src/world/lighting.js")}). '
         f'Every lit object uses {C("MeshStandardMaterial")}, which computes a diffuse term and a specular highlight '
         f'per pixel (section 4.1).'],
        ['At least two textured objects or distinct material shading',
         f'Normal-mapped and roughness-mapped stone path ({C("src/world/stoneTextures.js")}), emissive gradient walls, '
         f'a checkered start line, glossy tar, flat-shaded rocks, and custom shader floors for lava, river, '
         f'quicksand and tar.'],
        ['At least three types of user input and one animated element',
         'Keyboard (four players on one keyboard), mouse (orbit, zoom, clicking build cards and buttons) and '
         'gamepads (Gamepad API). Animated: skeletal dinosaur clips, moving lava, erupting geysers, squashing '
         'bumpers, bubbling tar, particles.'],
        ['Clear game objective',
         'Win rounds: the round winner gets +3 points, the runner-up +1. The first player to 10 points wins the '
         'match. Fall off the shared screen and you are out for the round.'],
    ], [52 * mm, TEXT_W - 52 * mm], first_bold=True),
    Spacer(1, 3 * mm),
]

# ---- 1 + 2. Title, team, tools
story += [
    P('1. Game title and team', 'h1'),
    P('<b>Dino Racer</b>, by Moaz Hassan El-Garawany (ID: ________), Youssef Maged (ID: ________) and Adham Ahmed '
      'Atia (ID: 320240123). Each of us owned one folder of the code (section 7).'),
    P('2. Tools and frameworks', 'h1'),
    table([
        ['Tool', 'Version', 'What we used it for'],
        ['Three.js', '0.185.1', 'WebGL rendering: scene graph, cameras, lights, shadow maps, materials, '
         'ShaderMaterial, skinned meshes and AnimationMixer, InstancedMesh, Points, EffectComposer with '
         'UnrealBloomPass and OutputPass, GLTFLoader and GLTFExporter'],
        ['JavaScript (ES modules)', 'ES2022', 'All game code, plain modules with no framework'],
        ['GLSL', 'WebGL 2', 'Our own vertex and fragment shaders (section 4.4)'],
        ['Vite', '8.3.0', 'Development server with hot reload, and the production build'],
        ['cannon-es', '0.20.0', 'Rigid-body physics for the thrown Egg Bomb (gravity, bounce, friction)'],
        ['lil-gui', '0.20.0', 'Live tuning sliders (only shown with ?debug in the URL)'],
        ['stats.js', '0.17.0', 'Frame-rate meter while developing'],
        ['Web Audio API', 'browser', 'Every sound effect and the music are synthesised live in code (no audio files)'],
        ['Gamepad API', 'browser', 'Up to four gamepads next to the keyboards'],
        ['Playwright (Chromium)', 'dev tool', 'Automated play-tests: full matches on autopilot, fps logs, '
         'screenshots, a mocked gamepad test'],
        ['Our model generator', 'src/dinos/modelgen/', f'Node script ({C("build.mjs")}) that builds the dinosaur, '
         'egg, meteor and item box models with their skeletons and animation clips, and writes them as '
         '.glb with GLTFExporter'],
    ], [38 * mm, 26 * mm, TEXT_W - 64 * mm], first_bold=True),
    P('Every model, texture and sound in the game is ours, made in code. The only borrowed things are the code '
      'libraries above (MIT licences, listed in CREDITS.md) and two Google fonts for the HUD.', 'small'),
]

# ---- 3. Overview
story += [
    CondPageBreak(60 * mm),
    P('3. Game overview, story and objective', 'h1'),
    P('Dino Racer is a party racing game for one to four players on one shared screen. A herd of dinosaurs has '
      'to cross a world that is falling apart: a volcano, a jungle river, a canyon of quicksand and a tar swamp. '
      'There is no fixed track. Each round the players <b>build the course together</b>, piece by piece, and then '
      '<b>race</b> along it.'),
    bullets([
        '<b>Build phase.</b> Each player in turn gets a hand of three cards: two road pieces and one hazard. A road '
        'piece is added to the end of the course on a 12 m grid (a see-through ghost shows where it goes); a hazard '
        '(tar pit, boost pad, log, bumper or lava geyser) is placed on a cell with a cursor. The course carries '
        'over and grows every round.',
        '<b>Race phase.</b> After a 3-2-1-GO countdown everyone races from the start line. One camera follows the '
        'leader. Leave the road and you sink and respawn a little behind; drop off the bottom or the side of the '
        'shared screen and you are <b>out</b> for the round.',
        '<b>Scoring.</b> The first dinosaur to reach the finish wins the round (or the last one still in). '
        'Winner +3, runner-up +1. <b>First to 10 points wins the match.</b>',
        '<b>Players.</b> 1 to 4 local players on keyboards and gamepads; the AI fills the empty seats.',
        '<b>Species.</b> Raptor (fastest, light), Triceratops (heavy, shoves hardest), Pteranodon (glides over tar '
        'and geysers) and T-Rex (longer shove). A fifth, the Stegosaurus, is also in the lobby list. Mass decides '
        'who moves in a bump.',
        '<b>Shove and weapons.</b> Everyone can shove the dinosaurs next to them. Item boxes on the course give one '
        'of four weapons: Egg Bomb (thrown forward), Tail Swipe (side hit), Roar Wave (pushes nearby racers back) '
        'and Speed Meteor (a boost). T in the lobby turns weapons off for a clean race.',
        '<b>Worlds.</b> Volcano, Jungle, Canyon and Tar Swamp. The lobby picks one world (or Random, rolled once) '
        'and the whole match stays in it. <b>Walls.</b> A lobby option: On puts guard rails along both edges '
        '(dinos bounce off them); Off leaves open edges over the lava.',
    ]),
]

# ---- 4. Graphics techniques
story += [
    CondPageBreak(50 * mm),
    P('4. Graphics techniques implemented', 'h1'),
    P('Each technique below names the real file and function, then says in plain words what it does.'),
    P('4.1 Lighting and shading', 'h2'),
    P(f'{C("createLighting")} in {C("src/world/lighting.js")} builds one light rig that every world recolours with '
      f'{C("setTheme")} (colours in {C("src/world/themes.js")}):'),
    bullets([
        f'<b>Hemisphere light</b>: a sky colour from above and a "bounce" colour from below (lava orange in the '
        f'volcano, green in the jungle). It is a cheap ambient term that still changes with the surface direction.',
        f'<b>Directional sun with shadows</b>: {C("castShadow")} with a 1024 px shadow map, filtered with PCF '
        f'({C("THREE.PCFShadowMap")}, set in {C("src/core/renderer.js")}) for soft edges. The shadow camera '
        f'is a 120 m box that {C("lighting.follow()")} moves with the action, so shadows stay sharp but cheap. '
        f'Bias and normal bias remove shadow acne.',
        '<b>Rim light</b>: a weaker, cooler directional light from the opposite side, so dark dinosaurs keep a '
        'bright outline against a dark floor.',
        'Fog in the horizon colour and ACES filmic tone mapping finish the look.',
    ]),
    P(f'<b>Diffuse and specular.</b> In the Phong model the brightness of a point is ambient + diffuse + specular. '
      f'Diffuse is k<sub>d</sub> max(N.L, 0): a surface facing the light (normal N close to the light direction L) '
      f'is bright. The specular highlight in Phong is k<sub>s</sub> (R.V)<super>n</super>, where R is the '
      f'reflected light ray and V the view direction; Blinn-Phong uses the half vector H between L and V, '
      f'k<sub>s</sub> (N.H)<super>n</super>, which is cheaper and looks more natural. Three.js\'s '
      f'{C("MeshStandardMaterial")}, which we use, is the physically based version of the same idea: the diffuse '
      f'part is still Lambert (albedo times N.L) and the specular part is a GGX microfacet highlight '
      f'(Cook-Torrance), where a <b>roughness</b> value plays the role of the shininess exponent n (low roughness '
      f'= small sharp highlight) and a Fresnel term makes surfaces shinier at grazing angles. Both models compute '
      f'diffuse N.L and a view-dependent specular highlight; the physically based one also keeps the energy '
      f'balanced so the same material looks right under any light.'),
    P(f'<b>Phong (per-pixel) shading versus Gouraud.</b> Three.js evaluates lighting in the fragment shader, with '
      f'the normal interpolated across each triangle (Phong shading), not only at the vertices (Gouraud). Our '
      f'rocks, logs and hazards use {C("flatShading: true")} for a low-poly look: one normal per face. The normal '
      f'map on the path (4.3) bends the per-pixel normal further, so flat triangles light up like bumpy stones.'),

    P('4.2 Camera transformations', 'h2'),
    P(f'Every vertex goes through <b>model, view and projection</b> matrices. Our own shaders show the chain '
      f'directly:'),
    P('gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);', 'code'),
    bullets([
        f'<b>Model matrix</b> (object to world): each dinosaur\'s {C("root")} gets a position and a rotation around '
        f'Y (its heading) every physics step in {C("src/gameplay/racer.js")}; track pieces are placed by turning grid '
        f'moves into a position and a heading of n x 90 degrees ({C("src/world/course.js")}).',
        f'<b>View matrix</b> (world to camera): {C("camera.lookAt(target)")} builds the camera\'s orientation; the '
        f'view matrix is the inverse of the camera\'s world matrix.',
        f'<b>Projection matrix</b> (camera to clip space): {C("THREE.PerspectiveCamera")} with a field of view of 45 '
        f'degrees in the race, 40 in the build view and 58 or more for the chase camera. When the field of view '
        f'changes (speed, boosts, the FOV "kick" on GO) we call {C("updateProjectionMatrix()")}.',
    ]),
    P('We use four cameras:'),
    bullets([
        f'<b>Shared leader camera</b>: {C("createLeaderCamera")} in {C("src/gameplay/camera.js")}. It hangs 37 m up '
        f'and 20 m behind a point a little behind the leader, tilted about 60 degrees, and turns with the road with '
        f'an exponential lag ({C("1 - exp(-k dt)")}), so it never snaps. When the pack stretches it eases back '
        f'towards the stragglers. It also has camera shake and a short FOV kick.',
        f'<b>User-controlled orbit chase camera</b>: {C("createOrbitCamera")}. Press <b>C</b> (or a gamepad\'s '
        f'Back button) during a race: the camera moves behind Player 1\'s dinosaur. Dragging the mouse changes the '
        f'yaw and pitch (spherical coordinates around the dino), the wheel changes the distance (6 to 34 m), and a '
        f'gamepad\'s right stick orbits too. After 1.8 s without input it swings back behind the dino. C again '
        f'returns to the shared view.',
        f'<b>Hidden "rule camera"</b> in {C("src/gameplay/match.js")}: the leader camera actually drives a second, '
        f'invisible {C("ruleCam")}, and {C("syncView")} copies it to the screen camera unless the orbit view is on. '
        f'To decide knockouts, {C("screenOf")} calls {C("Vector3.project(ruleCam)")}, which applies the view and '
        f'projection matrices and the perspective divide, giving normalised device coordinates from -1 to 1. A '
        f'dinosaur more than 6% past the bottom or side edge (|x| or -y above 1.06) for 0.6 s is out (1.5 s in the '
        f'first 15 s). Because the rules use their own camera, switching to the chase view can never save or doom '
        f'anyone. The same projection drives the red danger glow and the name tags.',
        f'<b>Build camera</b>: {C("placeBuildCamera")} fits a bounding box around the course and the ghost piece and '
        f'computes the height from the field of view (height = half size / tan(fov / 2)), so the whole course fits '
        f'above the card panel; the mouse wheel zooms it.',
    ]),

    P('4.3 Texture mapping and materials', 'h2'),
    bullets([
        f'<b>Procedural PBR textures</b>: {C("getStoneTextures")} in {C("src/world/stoneTextures.js")} draws a '
        f'512 px height map of running-bond cobbles on a canvas, then derives a <b>normal map</b> from its slope '
        f'(central differences: n = normalize(-dh/du, -dh/dv, 1), stored as n x 0.5 + 0.5), a <b>roughness map</b> '
        f'(rough mortar, smoother worn tops) and a <b>colour map</b>. {C("getPathMaterial")} in '
        f'{C("course.js")} combines the three in one {C("MeshStandardMaterial")}. Nothing is downloaded.',
        f'<b>World-space planar UVs</b>: {C("buildPath")} in {C("course.js")} gives each path vertex the UV '
        f'(x, -z) / path width, so the stones keep one size on straights and corners (along-the-road UVs squeezed '
        f'the texture into a fan inside every bend).',
        f'<b>Emissive gradient walls</b>: the rock walls under the path use an {C("emissiveMap")} (a 4 x 64 px '
        f'canvas gradient), so they glow in the world\'s colour where they meet the lava, river or tar.',
        f'<b>Per-world materials</b>: {C("src/world/themes.js")} tints the path (mossy in the jungle, red '
        f'sandstone in the canyon, weathered wood in the swamp), the walls, the floor shader and the lights. Other '
        f'distinct materials: a nearest-filtered checker texture on the start and finish, glossy low-roughness tar, '
        f'emissive hazard glow, and instanced, flat-shaded props per world ({C("src/world/props.js")}).',
    ]),
]

story += [
    P('4.4 Custom shaders (GLSL)', 'h2'),
    table([
        ['Shader', 'File', 'What it does'],
        ['Floor: lava, river, quicksand, tar', C('src/world/lava.js') + '<br/>' + C('createLava'),
         'A ShaderMaterial on one big plane. A <b>Voronoi</b> pattern (nearest cell centre and distance to the '
         'cell border) makes crust plates that drift; value noise warps it and makes slow "hot spots" where the '
         'cracks widen and glow; a sine makes the glow breathe. Colours go above 1.0 (HDR) so bloom picks them '
         'up. The same shader is reused for all four worlds by changing uniforms (uHot, uCool, uCrust, uGlow, '
         'uSeam, uFlowSpeed, uScale): lava cracks, river caustics, sinking quicksand and bubbling tar. The vertex '
         'shader adds a small moving wave.'],
        ['Boost pad chevrons', C('src/world/hazards.js') + '<br/>' + C('makeBoostMaterial'),
         'Arrows from lines of constant v - |u - 0.5|, scrolled with time using fract(); smoothstep gives soft '
         'edges.'],
        ['Build ghost', C('src/gameplay/build.js') + '<br/>' + C('ghostMat'),
         'The next road piece, see-through in the builder\'s colour: samples the stone texture, adds glowing edges '
         'and flowing chevrons, and flashes when the piece drops into place.'],
        ['Particles', C('src/gameplay/effects.js') + '<br/>' + C('makeSystem'),
         'Point sprites: the vertex shader sets gl_PointSize from the size and the depth (far particles are '
         'smaller); the fragment shader draws a soft round dot from gl_PointCoord.'],
        ['Post-processing chain', C('src/core/renderer.js') + '<br/>' + C('createRenderer'),
         'The scene renders into a half-float HDR target, then UnrealBloomPass at half resolution (only colours '
         'above the threshold glow), then our code injected into the OutputPass fragment shader: vignette, a '
         'pulsing red danger glow on the screen edges, colour flashes, speed lines while boosting, and ACES tone '
         'mapping. ?nopost in the URL turns it off for comparison.'],
        ['Sky dome', C('src/world/lighting.js'),
         'An inside-out sphere whose fragment shader blends a horizon colour (equal to the fog colour) into a top '
         'colour by the view direction\'s height.'],
        ['Player outline', C('src/gameplay/match.js') + '<br/>' + C('addOutline'),
         'Inverted hull: a back-face copy of each skinned dinosaur mesh, pushed out along smoothed normals inside '
         'the vertex shader (onBeforeCompile after skinning), drawn in the player\'s colour. It follows the '
         'animation because it is bound to the same skeleton.'],
    ], [33 * mm, 36 * mm, TEXT_W - 69 * mm], first_bold=True),
    Spacer(1, 2 * mm),

    P('4.5 Animation and physics-like effects', 'h2'),
    bullets([
        f'<b>Skeletal animation</b>: each dinosaur is a skinned {C(".glb")} with a skeleton and clips (idle, run, '
        f'shove, attack and four weapon variants, hit, stunned, sink, knockout, win, and glide for the Pteranodon), '
        f'all generated by our own code in {C("src/dinos/modelgen/")}. {C("src/dinos/animator.js")} plays them with '
        f'an {C("AnimationMixer")} and a small state machine with priorities and cross-fades, and runs faster '
        f'with the dinosaur\'s real speed.',
        f'<b>Arcade vehicle physics</b> ({C("integrateRacer")} in {C("src/gameplay/racer.js")}): the velocity is '
        f'split into a forward and a sideways part. Forward speed follows acceleration, braking, drag and a top '
        f'speed; the sideways part decays with a <b>grip</b> factor every step (lower grip while drifting, so the '
        f'dino slides; a long drift gives a boost). Bumps between dinosaurs push them apart by mass with a '
        f'restitution of 0.5. Hazards apply slow, boost, wall bounce, knock-back and launch effects.',
        f'<b>Semi-fixed timestep</b> ({C("updateRace")} in {C("match.js")}): physics runs in equal steps of at most '
        f'1/60 s, so a slow 30 fps frame becomes two small steps and the handling feels the same on every laptop.',
        f'<b>Rigid-body physics</b>: the Egg Bomb is a {C("cannon-es")} sphere with gravity and a bouncy contact '
        f'material ({C("src/gameplay/items.js")}).',
        f'<b>Particles</b>: one pooled system: two {C("THREE.Points")} objects of up to 1400 particles each (one '
        f'additive, one normal), so all particles cost two draw calls, for dust, sparks, lava splashes, confetti and rising embers ({C("createFx")} in '
        f'{C("effects.js")}). Shockwave rings are pooled meshes.',
        f'<b>Instancing</b>: the scenery in {C("src/world/props.js")} ({C("buildProps")}) uses {C("InstancedMesh")}: '
        f'one draw call per prop part, however many props there are.',
        f'<b>Animated hazards</b> ({C("src/world/hazards.js")}): the geyser cycles off, warning glow and eruption '
        f'(every 3 s), the bumper squashes when hit, tar bubbles swell and pop, boost chevrons scroll.',
        '<b>Game feel</b>: camera shake, a field-of-view kick on GO and boosts, a short slow motion when the winner '
        'crosses the line.',
    ]),
]

# ---- 5. Screenshots
shots = [
    ('01-lobby.png', 'Figure 1. Lobby: four seats with their dinosaurs and player colours, and the match options '
     '(world, walls, weapons). Lit by the hemisphere, sun and rim lights.'),
    ('02-build-overview.png', 'Figure 2. Build phase: the camera shows the whole course and a builder picks one of '
     'three cards (road pieces and a hazard); every card in a hand can be played.'),
    ('03-build-hazard.png', 'Figure 3. Placing a hazard with the cursor (keys or mouse). Top-down build camera '
     'over the Voronoi floor shader.'),
    ('04-countdown.png', 'Figure 4. Countdown at the start line, with the camera looking up the road. Note the '
     'player-colour outlines and rings.'),
    ('05-race-volcano.png', 'Figure 5. Race in the Volcano world, shared leader camera. Item boxes, dust '
     'particles and bloom on the glowing walls.'),
    ('06-chase-camera.png', 'Figure 6. The user-controlled orbit chase camera (C): a low angle behind Player 1, '
     'with the sky dome and props.'),
    ('08-race-jungle.png', 'Figure 7. Jungle world with Walls On: guard rails with a kerb-striped top and posts, '
     'the same floor shader with river colours.'),
    ('09-race-canyon.png', 'Figure 8. Canyon world with Walls On: red and white kerbs, quicksand floor, red '
     'sandstone path, hoodoo props.'),
    ('10-race-swamp.png', 'Figure 9. Tar Swamp world with open edges: green-glowing tar, wooden path tint, glowing '
     'mushrooms.'),
    ('11-hazards.png', 'Figure 10. Hazards close up from a low angle, with shadows from the sun.'),
    ('14-boostpad.png', 'Figure 11. Boost pads seen from behind the start line: the shader chevrons point the '
     'driving direction and scroll forward.'),
    ('07-scoreboard.png', 'Figure 12. Scoreboard after a round: the winner gets +3 and the runner-up +1. First '
     'to 10 wins.'),
    ('13-final.png', 'Figure 13. Match winner: the champion on a pedestal in a golden light pillar (additive '
     'blending, bloom), confetti particles, results on the left.'),
]
story += [CondPageBreak(90 * mm), P('5. Screenshots', 'h1'),
          P('Captured from the production build at 1440 x 900 (scripted with Playwright, tools/shots.cjs). They '
            'show the different cameras, the four worlds, the interactions (build cards, hazard placement, racing) '
            'and the lighting.')]
for i in range(0, len(shots), 2):
    story.append(two_up(shots[i], shots[i + 1] if i + 1 < len(shots) else None))
    story.append(Spacer(1, 1.5 * mm))

# ---- 6. How to run
story += [
    PageBreak(),
    P('6. How to run the game', 'h1'),
    P('<b>Play online:</b> open <b>https://dino-racer-xi.vercel.app</b> in Chrome or Edge on a laptop or desktop '
      '(game.iqraxis.com will point to the same build once its DNS record is added).'),
    P('<b>Build and run from the source code</b> (needs Node.js 20 or newer):'),
    bullets([
        'Clone the repository and open a terminal in its folder.',
        f'{C("npm install")}: downloads three, cannon-es, lil-gui, stats.js and Vite (first time only).',
        f'{C("npm run dev")}: starts the development server; open the link it prints (http://localhost:5173).',
        f'{C("npm run build")}: makes the production build in {C("dist/")}; {C("npm run preview")} serves it.',
        f'Optional URL options: {C("?world=jungle")} picks the world, {C("?walls=1")} turns the guard rails on, {C("?debug")} shows the fps meter and '
        f'the tuning panel, {C("?nopost")} turns post-processing off.',
    ]),
    P('<b>Playing:</b> in the lobby each player presses their shove key (or a gamepad\'s A) to join and left / right '
      'to pick a dinosaur. Empty seats are AI. Press Enter to start.'),
    table([
        ['Device', 'Steer / drive', 'Shove (join, confirm)', 'Weapon', 'Drift'],
        ['Keyboard 1', 'W A S D', 'Q', 'E', 'Left Shift'],
        ['Keyboard 2', 'Arrow keys', 'Right Shift', 'Right Ctrl', ''],
        ['Keyboard 3', 'I J K L', 'U', 'O', ''],
        ['Keyboard 4', 'Numpad 8 4 5 6', 'Numpad 7', 'Numpad 9', ''],
        ['Gamepad', 'Stick or D-pad; A or RT go, B or LT brake', 'X or RB (A joins)', 'Y or LB', ''],
    ], [26 * mm, 52 * mm, 36 * mm, 26 * mm, TEXT_W - 140 * mm], first_bold=True),
    Spacer(1, 3 * mm),
    table([
        ['Input', 'What it does'],
        ['Mouse', 'In a race with the chase camera on: drag to orbit, wheel to zoom. In the build phase: click a '
         'card to play it, wheel to zoom the map. Click the lobby buttons.'],
        ['C (or gamepad Back)', 'Switch between the shared camera and the player\'s orbit chase camera'],
        ['Gamepad right stick', 'Orbit the chase camera'],
        ['G (lobby)', 'Pick the world for the match: Volcano, Jungle, Canyon, Tar Swamp or Random (or click it)'],
        ['R (lobby)', 'Walls on or off: guard rails along the edges, or open edges over the lava'],
        ['T (lobby)', 'Weapons on or off'],
        ['Enter', 'Start the match (gamepad: Start), skip the scoreboard (gamepad: A)'],
        ['Esc (or P)', 'Pause'],
        ['M', 'Mute or unmute sound and music'],
    ], [42 * mm, TEXT_W - 42 * mm], first_bold=True),
]

# ---- 7. Division of work
story += [
    P('7. Division of work', 'h1'),
    P('We split the game into three folders with one owner each, agreed contracts between them (for example '
      f'{C("createDino(type)")} returns an object with {C("setAnimation(name)")}, and the course answers '
      f'{C("onTrack(pos)")} and {C("hazardsAt(pos)")}), and a shared {C("STATUS.md")} where each person wrote '
      'done, next and blocked. The commit messages start with the owner\'s letter (A, B or C).'),
    table([
        ['Member', 'Area and folder', 'Main contributions'],
        ['Youssef Maged', f'A: dinosaurs and animation<br/>{C("src/dinos/")}',
         'The five species as rigged .glb models made by our own generator (src/dinos/modelgen/: shapes, skeleton, '
         'all animation clips, GLTFExporter), the animation state machine with cross-fades (animator.js), '
         'createDino with the player ring, name tag, ghost, bump and attack calls, the egg, meteor and item box '
         'models, a model preview page.'],
        ['Adham Ahmed Atia', f'B: world and graphics<br/>{C("src/world/")}',
         'The grid course and its placement rule, the six road pieces, the five hazards and their effects, the '
         'build ghost and hazard cursor, the lava shader, the procedural PBR stone textures with normal and '
         'roughness maps, bloom and embers (postfx.js, embers.js in the world preview), the light rig, the world '
         'preview page, the export of the world and the lava material to Unreal Engine, report part B.'],
        ['Moaz Hassan El-Garawany', f'C: gameplay and integration<br/>{C("src/gameplay/")}, shared {C("src/core/")}',
         'The match flow (lobby, build, countdown, race, scores, final), round rules and scoring, the build phase, '
         'racer handling and physics step, AI racers, the four weapons with cannon-es, all cameras (leader, orbit, '
         'rule and build), HUD and menus, synthesised sound and music, couch controls with gamepads, particles '
         'and the post chain. The finishing pass: the four worlds, instanced props, sky dome, the adaptive '
         'quality ladder, merging the three parts, play-test tools and this report.'],
    ], [33 * mm, 40 * mm, TEXT_W - 73 * mm], first_bold=True),
    Spacer(1, 2 * mm),
    P('The detailed, signed breakdown with percentages is in the separate Team Contribution Sheet. We used Claude '
      'Code as a coding assistant; each of us planned the steps for our own folder, checked every step in the '
      'browser and in automated play-tests, and kept the commits small.', 'small'),
    P('Testing and limits', 'h2'),
    bullets([
        'Automated play-tests in Chromium (Playwright): full matches to 10 points on autopilot, every hazard '
        'effect and every weapon fired through the real keys, two keyboard players joining, a mocked gamepad '
        'test. Measured on the production build: races of 15 to 42 s, about 55 fps on average (minimum 37) on an '
        'Intel Iris Xe laptop.',
        'The game is made for a keyboard or gamepad on a laptop or desktop; it does not have touch controls.',
        'Sound is synthesised in the browser, so the first key press or click is needed before audio starts.',
    ]),
]

doc = SimpleDocTemplate(
    OUT, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN, topMargin=16 * mm, bottomMargin=18 * mm,
    title='Dino Racer: CSC317 final report', author='Moaz Hassan El-Garawany, Youssef Maged, Adham Ahmed Atia',
    subject='CSC317 Computer Graphics final project',
)
doc.build(story, onFirstPage=on_first_page, onLaterPages=on_page)
print('wrote', OUT, f'{os.path.getsize(OUT) / 1e6:.1f} MB')
