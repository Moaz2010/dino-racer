"""Dino Racer: Enhanced Input actions and mapping contexts for 4 keyboard slots + gamepads.

Run inside the Unreal Editor: Tools > Execute Python Script... > pick this file. Re-runnable: actions are reused,
and every mapping context is cleared and refilled, so running it twice never doubles a key.

WHY THERE ARE PER-SLOT KEYBOARD ACTIONS
Unreal sends the whole keyboard to local player 0 only. Four people on one keyboard therefore all arrive in the
same PlayerController, and the only way to tell them apart is a different Input Action per slot. So:
  * Gamepads (one local player each, created in the lobby) use the plain actions: IA_Steer, IA_Accelerate, ...
    with IMC_Gamepad.
  * Keyboard slot N uses IA_Steer_KN, IA_Accelerate_KN, ... with IMC_KeyboardN. All four IMC_KeyboardN and
    IMC_System are added to player 0 (BP_CouchController), which forwards each slot's values to its dino
    (see blueprints/BP_CouchController.md).

KEYS (exactly as src/gameplay/controls.js KEYBOARDS and PAD_BUTTONS, and docs/reference/makeway-breakdown.md 8):
  Slot        Move                Shove (= confirm)   Weapon          Drift
  Keyboard 1  W A S D             Q                   E               Left Shift
  Keyboard 2  Arrow keys          Right Shift         Right Ctrl      -
  Keyboard 3  I J K L             U                   O               -
  Keyboard 4  Numpad 8 4 5 6      Numpad 7            Numpad 9        -
  Gamepad     left stick / D-pad steer, A or RT accelerate, B or LT brake, X or RB shove, Y or LB weapon,
              A (or X/RB) confirm, Start = start / pause
  System      Enter or Space = start / skip, Esc or P = pause, T = weapons on/off (lobby), M = mute
Sign convention (Unreal): Steer +1 = RIGHT (the web code uses +1 = left; the pawn guide handles it).
Move is a 2D value for menus and the hazard cursor: X = right, Y = up / forward.
"""
import unreal

DEST = "/Game/DinoRacer/Input"
B, A1, A2 = "bool", "axis1d", "axis2d"

BASE_ACTIONS = {
    "Move": A2, "Steer": A1, "Accelerate": A1, "Brake": A1, "Shove": B, "UseItem": B, "Confirm": B,
    "Pause": B, "Drift": B, "Start": B, "ToggleItems": B, "Mute": B,
}
SLOT_ACTIONS = {"Move": A2, "Steer": A1, "Accelerate": A1, "Brake": A1, "Shove": B, "UseItem": B, "Confirm": B}

KEYBOARDS = {
    1: {"up": "W", "down": "S", "left": "A", "right": "D", "shove": "Q", "item": "E", "drift": "LeftShift"},
    2: {"up": "Up", "down": "Down", "left": "Left", "right": "Right", "shove": "RightShift", "item": "RightControl"},
    3: {"up": "I", "down": "K", "left": "J", "right": "L", "shove": "U", "item": "O"},
    4: {"up": "NumPadEight", "down": "NumPadFive", "left": "NumPadFour", "right": "NumPadSix",
        "shove": "NumPadSeven", "item": "NumPadNine"},
}

asset_tools = unreal.AssetToolsHelpers.get_asset_tools()


# ---------------------------------------------------------------- helpers
def make_key(name):
    """FKey from its name. UNSURE which form each UE version accepts, so three tries."""
    for attempt in (
        lambda: unreal.Key(key_name=name),
        lambda: _key_import(name),
        lambda: _key_set(name),
    ):
        try:
            k = attempt()
            if k is not None:
                return k
        except Exception:
            continue
    raise RuntimeError(f"could not make key {name}")


def _key_import(name):
    k = unreal.Key()
    k.import_text(name)
    return k


def _key_set(name):
    k = unreal.Key()
    k.set_editor_property("key_name", name)
    return k


def value_type(kind):
    t = unreal.InputActionValueType
    return {B: t.BOOLEAN, A1: t.AXIS1D, A2: t.AXIS2D}[kind]


def create(name, cls, factory_name):
    path = f"{DEST}/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        return unreal.load_asset(path)
    factory = None
    try:
        factory = getattr(unreal, factory_name)()  # InputAction_Factory / InputMappingContext_Factory
    except Exception:
        pass  # fallback: create_asset with no factory picks the class's default factory
    asset = asset_tools.create_asset(name, DEST, cls, factory)
    if asset is None:
        raise RuntimeError(f"could not create {path}: is the Enhanced Input plugin enabled?")
    return asset


def action(name, kind):
    ia = create(name, unreal.InputAction, "InputAction_Factory")
    ia.set_editor_property("value_type", value_type(kind))
    unreal.EditorAssetLibrary.save_loaded_asset(ia)
    return ia


def negate(imc):
    return unreal.new_object(unreal.InputModifierNegate, outer=imc)


def swizzle(imc):
    m = unreal.new_object(unreal.InputModifierSwizzleAxis, outer=imc)
    m.set_editor_property("order", unreal.InputAxisSwizzle.YXZ)  # key value goes to Y
    return m


def deadzone(imc):
    m = unreal.new_object(unreal.InputModifierDeadZone, outer=imc)
    m.set_editor_property("lower_threshold", 0.15)  # controls.js: stick ignored under 0.15
    return m


class Context:
    """Collects mappings, then writes them all at once (so re-running replaces instead of adding)."""

    def __init__(self, name):
        self.imc = create(name, unreal.InputMappingContext, "InputMappingContext_Factory")
        self.name = name
        self.rows = []

    def add(self, ia, key, mods=()):
        self.rows.append((ia, key, list(mods)))

    def save(self):
        mappings = []
        for ia, key, mods in self.rows:
            m = unreal.EnhancedActionKeyMapping()
            m.set_editor_property("action", ia)
            m.set_editor_property("key", make_key(key))
            m.set_editor_property("modifiers", [f(self.imc) for f in mods])
            mappings.append(m)
        if not self._write(mappings):
            self._write_with_map_key()
        unreal.EditorAssetLibrary.save_loaded_asset(self.imc)
        unreal.log(f"[DinoRacer] {self.name}: {len(self.rows)} key mappings")

    def _write(self, mappings):
        # UE 5.5+ (checked on 5.9): the list lives in "default_key_mappings.mappings". The old "mappings" property
        # still exists but is deprecated and is ignored there, so write the new one first and empty the old one.
        try:
            data = self.imc.get_editor_property("default_key_mappings")
            data.set_editor_property("mappings", mappings)
            self.imc.set_editor_property("default_key_mappings", data)
            try:
                self.imc.set_editor_property("mappings", [])
            except Exception:
                pass
            return True
        except Exception:
            pass
        try:  # UE 5.0 to 5.4
            self.imc.set_editor_property("mappings", mappings)
            return True
        except Exception as err:
            unreal.log_warning(f"[DinoRacer] {self.name}: could not write the mapping list ({err}); using map_key")
            return False

    def _write_with_map_key(self):
        """Fallback: MapKey keeps keys but cannot attach modifiers from Python, so we list them for a hand fix."""
        try:
            self.imc.unmap_all()
        except Exception:
            pass
        for ia, key, mods in self.rows:
            self.imc.map_key(ia, make_key(key))
            if mods:
                names = ", ".join(f.__name__ for f in mods)
                unreal.log_warning(f"[DinoRacer] {self.name}: add modifier(s) [{names}] by hand to {ia.get_name()} / {key}")


# ---------------------------------------------------------------- build
def main():
    if not unreal.EditorAssetLibrary.does_directory_exist(DEST):
        unreal.EditorAssetLibrary.make_directory(DEST)

    base = {n: action(f"IA_{n}", k) for n, k in BASE_ACTIONS.items()}

    # Keyboard slots 1..4 (player 0 holds all four contexts).
    for slot, keys in KEYBOARDS.items():
        ia = {n: action(f"IA_{n}_K{slot}", k) for n, k in SLOT_ACTIONS.items()}
        ctx = Context(f"IMC_Keyboard{slot}")
        ctx.add(ia["Steer"], keys["right"])
        ctx.add(ia["Steer"], keys["left"], [negate])
        ctx.add(ia["Accelerate"], keys["up"])
        ctx.add(ia["Brake"], keys["down"])
        ctx.add(ia["Move"], keys["right"])
        ctx.add(ia["Move"], keys["left"], [negate])
        ctx.add(ia["Move"], keys["up"], [swizzle])
        ctx.add(ia["Move"], keys["down"], [swizzle, negate])
        ctx.add(ia["Shove"], keys["shove"])
        ctx.add(ia["Confirm"], keys["shove"])  # controls.js pressed(kb, 'confirm') = the action key
        ctx.add(ia["UseItem"], keys["item"])
        if "drift" in keys:
            ctx.add(base["Drift"], keys["drift"])  # only Keyboard 1 has a drift key
        ctx.save()

    # Gamepad (each pad is its own local player with this one context).
    pad = Context("IMC_Gamepad")
    pad.add(base["Steer"], "Gamepad_LeftX", [deadzone])
    pad.add(base["Steer"], "Gamepad_DPad_Right")
    pad.add(base["Steer"], "Gamepad_DPad_Left", [negate])
    pad.add(base["Accelerate"], "Gamepad_FaceButton_Bottom")  # A
    pad.add(base["Accelerate"], "Gamepad_RightTriggerAxis")  # RT (analog)
    pad.add(base["Brake"], "Gamepad_FaceButton_Right")  # B
    pad.add(base["Brake"], "Gamepad_LeftTriggerAxis")  # LT (analog)
    pad.add(base["Move"], "Gamepad_Left2D", [deadzone])
    pad.add(base["Move"], "Gamepad_DPad_Right")
    pad.add(base["Move"], "Gamepad_DPad_Left", [negate])
    pad.add(base["Move"], "Gamepad_DPad_Up", [swizzle])
    pad.add(base["Move"], "Gamepad_DPad_Down", [swizzle, negate])
    pad.add(base["Shove"], "Gamepad_FaceButton_Left")  # X
    pad.add(base["Shove"], "Gamepad_RightShoulder")  # RB
    pad.add(base["UseItem"], "Gamepad_FaceButton_Top")  # Y
    pad.add(base["UseItem"], "Gamepad_LeftShoulder")  # LB
    pad.add(base["Confirm"], "Gamepad_FaceButton_Bottom")  # A (controls.js: confirm = A or the action buttons)
    pad.add(base["Confirm"], "Gamepad_FaceButton_Left")
    pad.add(base["Start"], "Gamepad_Special_Right")  # Start: starts the match in the lobby
    pad.add(base["Pause"], "Gamepad_Special_Right")  # ... and pauses during a race (the GameMode checks the state)
    pad.save()

    # System keys (player 0).
    sys_ctx = Context("IMC_System")
    sys_ctx.add(base["Start"], "Enter")
    sys_ctx.add(base["Start"], "SpaceBar")
    sys_ctx.add(base["Pause"], "Escape")  # NOTE: in the editor, Esc also stops Play In Editor: test pause with P
    sys_ctx.add(base["Pause"], "P")
    sys_ctx.add(base["ToggleItems"], "T")
    sys_ctx.add(base["Mute"], "M")
    sys_ctx.save()

    unreal.log("[DinoRacer] input done: 12 base actions, 28 keyboard-slot actions, 6 mapping contexts in " + DEST)


main()
