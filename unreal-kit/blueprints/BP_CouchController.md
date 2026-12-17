# BP_CouchController (local couch input: 4 keyboard slots + gamepads)

Web source: `src/gameplay/controls.js` (`KEYBOARDS`, `readDevice`, `pressed`, `pollGamepads`, `endControlsFrame`).
Input assets: made by `scripts/create_input.py` (read its header for why keyboard slots have their own actions).

Parent class: **PlayerController**. Set it as Player Controller Class in BP_RoundManager.

The idea: the controller never drives a pawn directly. It only fills a table of **S_DeviceInput** per device in the
GameMode (`RoundManager.Devices`, a Map Name -> S_DeviceInput), exactly like `controls.js` keeps `held` and
`pressedKeys`. The RoundManager reads that table (lobby joins, build cards, driving) and clears the one-shot flags
at the end of its Tick (web `endControlsFrame`).

## 1. Variables
`RM` (BP_RoundManager ref), `PadDevice` (Name, for example `Pad1`).

## 2. BeginPlay
1. `RM` = Cast To BP_RoundManager (`Get Game Mode`).
2. `Get Local Player Subsystem` (Enhanced Input Local Player Subsystem) from `self`.
3. Branch on `Get Local Player Controller ID` == 0 (`Get Player Controller ID` node on self):
   * **Player 0 (the keyboard):** `Add Mapping Context` IMC_System (priority 1), IMC_Keyboard1, IMC_Keyboard2,
     IMC_Keyboard3, IMC_Keyboard4 (priority 0 each).
   * **Other players (one per gamepad):** `Add Mapping Context` IMC_Gamepad. `PadDevice` = "Pad" + controller id
     (`Append`, `String to Name`).
4. `Set View Target with Blend` (target = the BP_LeaderCamera actor from `Get Actor Of Class`, blend 0).
   Every controller looks through the same camera; with split screen off only player 0's view is drawn.

## 3. One helper: `Dev(Name) -> S_DeviceInput` and `SetDev(Name, S_DeviceInput)`
`Find` in `RM.Devices` (add a default entry if missing), and `Add` to write it back (Map Add overwrites).

## 4. Input events (Event Graph). Do this block once per slot (K1..K4) with that slot's actions, and once with the
plain actions for gamepads (device = `PadDevice`).

For keyboard slot N (device name `KN`):

1. **IA_Steer_KN** (Triggered and Completed): Dev.Steer = Action Value (Completed sends 0: set 0 on Completed).
2. **IA_Accelerate_KN** (Triggered / Completed): `AccelValue` (store in a local map or two floats per slot), and
   **IA_Brake_KN** likewise; Dev.Throttle = Accel - Brake (web `readDevice`: up minus down).
   For gamepads: same, with the analog trigger values (web: `max(A, RT) - max(B, LT)`; Enhanced Input already
   keeps the larger of two keys on one action).
3. **IA_Move_KN** (Started): one menu press. X = value.X, Y = value.Y. If Abs(X) >= Abs(Y): X > 0.5 ->
   PressRight = true, X < -0.5 -> PressLeft = true; else Y > 0.5 -> PressUp, Y < -0.5 -> PressDown.
   Also **Triggered**: Dev.MoveX/MoveY = value (held, for the hazard cursor repeat).
4. **IA_Shove_KN** (Started): PressShove = true. **IA_Confirm_KN** (Started): PressConfirm = true.
5. **IA_UseItem_KN** (Started): PressItem = true.
6. Only Keyboard 1: **IA_Drift** (Triggered: Dev(K1).Drift = true, Completed: false).

Player 0 only, system keys (no device): **IA_Start** (Started) -> `RM.OnStartPressed`; **IA_Pause** (Started) ->
`RM.OnPausePressed`; **IA_ToggleItems** (Started) -> `RM.OnToggleItems`; **IA_Mute** (Started) -> `RM.OnMute`.
Gamepad players: **IA_Start** (Started) -> PressStart on their device (the lobby starts on a pad's Start);
**IA_Pause** -> `RM.OnPausePressed`.

## 5. Gamepads at start (in BP_RoundManager BeginPlay)
`For Loop` 1..4: `Create Local Player` (Controller Id = i, Spawn Player Controller = true). With "Skip Assigning
Gamepad to Player 1" on, pad 0 talks to controller 1, pad 1 to controller 2, and so on. A pad that is not plugged in
simply never sends anything. `RM.ConnectedDevices` = K1, K2, K3, K4 + Pad1..Pad4 (web `connectedDevices`).

## 6. Test
Print `RM.Devices` each frame: WASD changes K1 Steer/Throttle, arrows change K2, and a pad changes PadN. Press
W + Up together (laptop keyboards drop some 3-key combos: test early, like the spec warns).
