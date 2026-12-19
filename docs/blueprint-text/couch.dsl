(event `self.ReceiveBeginPlay`
  (bind gm (`GameplayStatics.GetGameMode`))
  (bind rm (cast `/Game/DinoRacer/Gameplay/BP_RoundManager.BP_RoundManager_C` gm))
  (set `self.RM` rm)
  (`KismetSystemLibrary.Delay` 0.2)
  (bind sub (pcsubsystem `EnhancedInputLocalPlayerSubsystem` self))
  (bind id (`GameplayStatics.GetPlayerControllerID` self))
  (if (== id 0)
    (`EnhancedInputSubsystemInterface.AddMappingContext` :`self` sub :`MappingContext` "/Game/DinoRacer/Input/IMC_System.IMC_System" :`Priority` 1)
    (`EnhancedInputSubsystemInterface.AddMappingContext` :`self` sub :`MappingContext` "/Game/DinoRacer/Input/IMC_Keyboard1.IMC_Keyboard1" :`Priority` 0)
    (`EnhancedInputSubsystemInterface.AddMappingContext` :`self` sub :`MappingContext` "/Game/DinoRacer/Input/IMC_Keyboard2.IMC_Keyboard2" :`Priority` 0)
    (`EnhancedInputSubsystemInterface.AddMappingContext` :`self` sub :`MappingContext` "/Game/DinoRacer/Input/IMC_Keyboard3.IMC_Keyboard3" :`Priority` 0)
    (`EnhancedInputSubsystemInterface.AddMappingContext` :`self` sub :`MappingContext` "/Game/DinoRacer/Input/IMC_Keyboard4.IMC_Keyboard4" :`Priority` 0)
    (else
      (`EnhancedInputSubsystemInterface.AddMappingContext` :`self` sub :`MappingContext` "/Game/DinoRacer/Input/IMC_Gamepad.IMC_Gamepad" :`Priority` 0)
      (set `self.PadDevice` (`KismetStringLibrary.Conv_StringToName` (`KismetStringLibrary.Concat_StrStr` "Pad" (`KismetStringLibrary.Conv_IntToString` id))))))
  (bind cam (`GameplayStatics.GetActorOfClass` "/Game/DinoRacer/Gameplay/BP_LeaderCamera.BP_LeaderCamera_C"))
  (if (`KismetSystemLibrary.IsValid` cam)
    (`PlayerController.SetViewTargetWithBlend` :`self` self :`NewViewTarget` cam)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Steer_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "Steer" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "Steer" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Accelerate_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "Accel" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "Accel" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Brake_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "Brake" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "Brake" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started`
    (bind (sx sy) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InMove` (`self.RM`) "K1" sx sy))
  (:`Triggered`
    (bind (tx ty) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "MoveX" tx)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "MoveY" ty))
  (:`Completed`
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "MoveX" 0.0)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K1" "MoveY" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Shove_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K1" "Shove")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K1" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K1`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K1" "Item")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Steer_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "Steer" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "Steer" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Accelerate_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "Accel" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "Accel" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Brake_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "Brake" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "Brake" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started`
    (bind (sx sy) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InMove` (`self.RM`) "K2" sx sy))
  (:`Triggered`
    (bind (tx ty) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "MoveX" tx)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "MoveY" ty))
  (:`Completed`
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "MoveX" 0.0)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K2" "MoveY" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Shove_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K2" "Shove")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K2" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K2`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K2" "Item")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Steer_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "Steer" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "Steer" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Accelerate_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "Accel" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "Accel" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Brake_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "Brake" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "Brake" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started`
    (bind (sx sy) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InMove` (`self.RM`) "K3" sx sy))
  (:`Triggered`
    (bind (tx ty) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "MoveX" tx)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "MoveY" ty))
  (:`Completed`
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "MoveX" 0.0)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K3" "MoveY" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Shove_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K3" "Shove")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K3" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K3`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K3" "Item")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Steer_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "Steer" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "Steer" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Accelerate_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "Accel" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "Accel" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Brake_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "Brake" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "Brake" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started`
    (bind (sx sy) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InMove` (`self.RM`) "K4" sx sy))
  (:`Triggered`
    (bind (tx ty) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "MoveX" tx)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "MoveY" ty))
  (:`Completed`
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "MoveX" 0.0)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) "K4" "MoveY" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Shove_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K4" "Shove")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K4" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K4`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) "K4" "Item")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Steer`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "Steer" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "Steer" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Accelerate`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "Accel" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "Accel" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Brake`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "Brake" ActionValue))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "Brake" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started`
    (bind (sx sy) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InMove` (`self.RM`) (`self.PadDevice`) sx sy))
  (:`Triggered`
    (bind (tx ty) (`KismetMathLibrary.BreakVector2D` ActionValue))
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "MoveX" tx)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "MoveY" ty))
  (:`Completed`
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "MoveX" 0.0)
    (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`self.PadDevice`) "MoveY" 0.0)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Shove`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) (`self.PadDevice`) "Shove")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) (`self.PadDevice`) "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) (`self.PadDevice`) "Item")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Drift`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Triggered` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`KismetMathLibrary.SelectName` "K1" (`self.PadDevice`) (== (`self.PadDevice`) "None")) "Drift" 1.0))
  (:`Completed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.InAxis` (`self.RM`) (`KismetMathLibrary.SelectName` "K1" (`self.PadDevice`) (== (`self.PadDevice`) "None")) "Drift" 0.0)))
(event `EnhancedInput|/Game/DinoRacer/Input/IA_Start`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started`
    (if (== (`self.PadDevice`) "None")
      (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnStartPressed` (`self.RM`))
      (else (`/Game/DinoRacer/Gameplay/BP_RoundManager.InPress` (`self.RM`) (`self.PadDevice`) "Start")))))
(event `EnhancedInput|/Game/DinoRacer/Input/IA_Pause`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnPausePressed` (`self.RM`))))
(event `EnhancedInput|/Game/DinoRacer/Input/IA_ToggleItems`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnToggleItems` (`self.RM`))))
(event `EnhancedInput|/Game/DinoRacer/Input/IA_Mute`
  (params (ActionValue) (ElapsedSeconds) (TriggeredSeconds))
  (:`Started` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnMute` (`self.RM`))))

(event `Key|G`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnToggleWalls` (`self.RM`))))

(event `Key|B`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnNextWorld` (`self.RM`))))

(event `Key|F8`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnToggleAutopilot` (`self.RM`))))

(event `Key|One`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.DebugWeapons` (`self.RM`) 0 false)))

(event `Key|Two`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.DebugWeapons` (`self.RM`) 1 false)))

(event `Key|Three`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.DebugWeapons` (`self.RM`) 2 false)))

(event `Key|Four`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.DebugWeapons` (`self.RM`) 3 false)))

(event `Key|R`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Gameplay/BP_RoundManager.OnNextScore` (`self.RM`))))
