(fn `InAxis`
  (params (Device :type Name) (Axis :type Name) (Value :type "Float (double-precision)"))
  (locals (D :type "/Game/DinoRacer/Gameplay/S_DeviceInput Structure"))
  (set `local.D` (`self.Dev` Device))
  (switch name Axis
    (:`Steer` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`Steer` Value))
    (:`Accel` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`Accel` Value))
    (:`Brake` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`Brake` Value))
    (:`MoveX` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`MoveX` Value))
    (:`MoveY` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`MoveY` Value))
    (:`Drift` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`Drift` (> Value 0.5))))
  (bind db (break `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` (`local.D`)))
  (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`Throttle` (- (.Accel db) (.Brake db)))
  (`BlueprintMapLibrary.Map_Add` (`self.Devices`) Device (`local.D`)))

(fn `InPress`
  (params (Device :type Name) (Key :type Name))
  (locals (D :type "/Game/DinoRacer/Gameplay/S_DeviceInput Structure"))
  (set `local.D` (`self.Dev` Device))
  (switch name Key
    (:`Left` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressLeft` true))
    (:`Right` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressRight` true))
    (:`Up` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressUp` true))
    (:`Down` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressDown` true))
    (:`Shove` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressShove` true))
    (:`Confirm` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressConfirm` true))
    (:`Item` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressItem` true))
    (:`Start` (setmembers `/Game/DinoRacer/Gameplay/S_DeviceInput.S_DeviceInput` :`StructRef` (`local.D`) :`PressStart` true)))
  (`BlueprintMapLibrary.Map_Add` (`self.Devices`) Device (`local.D`)))

(fn `InMove`
  (params (Device :type Name) (X :type "Float (double-precision)") (Y :type "Float (double-precision)"))
  (if (>= (`KismetMathLibrary.Abs` X) (`KismetMathLibrary.Abs` Y))
    (if (> X 0.5) (`self.InPress` Device "Right"))
    (if (< X -0.5) (`self.InPress` Device "Left"))
    (else
      (if (> Y 0.5) (`self.InPress` Device "Up"))
      (if (< Y -0.5) (`self.InPress` Device "Down")))))

(fn `OnStartPressed`
  (set `self.StartPressed` true)
  (if (== (`self.State`) "Lobby")
    (`self.StartMatch`)))

(fn `OnPausePressed`
  (if (or (or (== (`self.State`) "Lobby") (== (`self.State`) "Scores")) (== (`self.State`) "Final"))
    (return))
  (set `self.Paused` (not (`self.Paused`)))
  (`self.OnPhase` (`KismetMathLibrary.SelectName` "Paused" "Unpaused" (`self.Paused`))))

(fn `OnToggleItems`
  (if (== (`self.State`) "Lobby")
    (set `self.ItemsOn` (not (`self.ItemsOn`)))
    (`self.OnPhase` "Lobby")))

(fn `OnMute`
  (set `self.Muted` (not (`self.Muted`)))
  (if (`KismetSystemLibrary.IsValid` (`self.MusicComp`))
    (`AudioComponent.SetVolumeMultiplier` :`self` (`self.MusicComp`) :`NewVolumeMultiplier` (`KismetMathLibrary.SelectFloat` 0.0 0.28 (`self.Muted`))))
  (`self.OnPhase` "Mute"))
