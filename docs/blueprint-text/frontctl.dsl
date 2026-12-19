(event `self.ReceiveBeginPlay`
  (bind _returnvalue (`GameplayStatics.GetPlayerControllerID` self))
  (bind _returnvalue_2 (pcsubsystem `EnhancedInputLocalPlayerSubsystem` self))
  ; Same input mapping as the race controller: player 0 owns the four keyboard sets, players 1-3 are pads.
  (`KismetSystemLibrary.Delay` 0.05)
  (bind _returnvalue_3 (`GameplayStatics.GetActorOfClass` "/Game/DinoRacer/Frontend/BP_FrontDirector.BP_FrontDirector_C"))
  (bind _asbp_front_director (cast `/Game/DinoRacer/Frontend/BP_FrontDirector` _returnvalue_3))
  (set `self.Director` _asbp_front_director)
  (if (== _returnvalue 0)
    (`EnhancedInputSubsystemInterface.AddMappingContext` _returnvalue_2 "/Game/DinoRacer/Input/IMC_System.IMC_System" 1 (struct))
    (`EnhancedInputSubsystemInterface.AddMappingContext` _returnvalue_2 "/Game/DinoRacer/Input/IMC_Keyboard1.IMC_Keyboard1" 0 (struct))
    (`EnhancedInputSubsystemInterface.AddMappingContext` _returnvalue_2 "/Game/DinoRacer/Input/IMC_Keyboard2.IMC_Keyboard2" 0 (struct))
    (`EnhancedInputSubsystemInterface.AddMappingContext` _returnvalue_2 "/Game/DinoRacer/Input/IMC_Keyboard3.IMC_Keyboard3" 0 (struct))
    (`EnhancedInputSubsystemInterface.AddMappingContext` _returnvalue_2 "/Game/DinoRacer/Input/IMC_Keyboard4.IMC_Keyboard4" 0 (struct))
    (else
      (`EnhancedInputSubsystemInterface.AddMappingContext` _returnvalue_2 "/Game/DinoRacer/Input/IMC_Gamepad.IMC_Gamepad" 0 (struct))
      (set `self.PadDevice` (`KismetStringLibrary.Conv_StringToName` (`KismetStringLibrary.Concat_StrStr` "Pad" (`KismetStringLibrary.Conv_IntToString` _returnvalue)))))))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K1`
  (params (ActionValue :type "Vector2D Structure") (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Move_K1.IA_Move_K1"))
  (bind (_x _y) (`KismetMathLibrary.BreakVector2D` ActionValue))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InMove` (`self.Director`) "K1" _x _y)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K1`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Confirm_K1.IA_Confirm_K1"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K1" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K1`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_UseItem_K1.IA_UseItem_K1"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K1" "Back")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K2`
  (params (ActionValue :type "Vector2D Structure") (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Move_K2.IA_Move_K2"))
  (bind (_x _y) (`KismetMathLibrary.BreakVector2D` ActionValue))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InMove` (`self.Director`) "K2" _x _y)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K2`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Confirm_K2.IA_Confirm_K2"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K2" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K2`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_UseItem_K2.IA_UseItem_K2"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K2" "Back")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K3`
  (params (ActionValue :type "Vector2D Structure") (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Move_K3.IA_Move_K3"))
  (bind (_x _y) (`KismetMathLibrary.BreakVector2D` ActionValue))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InMove` (`self.Director`) "K3" _x _y)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K3`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Confirm_K3.IA_Confirm_K3"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K3" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K3`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_UseItem_K3.IA_UseItem_K3"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K3" "Back")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move_K4`
  (params (ActionValue :type "Vector2D Structure") (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Move_K4.IA_Move_K4"))
  (bind (_x _y) (`KismetMathLibrary.BreakVector2D` ActionValue))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InMove` (`self.Director`) "K4" _x _y)))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm_K4`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Confirm_K4.IA_Confirm_K4"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K4" "Confirm")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem_K4`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_UseItem_K4.IA_UseItem_K4"))
  (:`Started`
    (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "K4" "Back")))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Move`
  (params (ActionValue :type "Vector2D Structure") (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Move.IA_Move"))
  (bind (_x _y) (`KismetMathLibrary.BreakVector2D` ActionValue))
  (:`Started`
    (if (!= (`self.PadDevice`) "")
      (`/Game/DinoRacer/Frontend/BP_FrontDirector.InMove` (`self.Director`) (`self.PadDevice`) _x _y))))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Confirm`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Confirm.IA_Confirm"))
  (:`Started`
    (if (!= (`self.PadDevice`) "")
      (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) (`self.PadDevice`) "Confirm"))))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_UseItem`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_UseItem.IA_UseItem"))
  (:`Started`
    (if (!= (`self.PadDevice`) "")
      (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) (`self.PadDevice`) "Back"))))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Start`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Start.IA_Start"))
  (:`Started`
    (if (== (`self.PadDevice`) "")
      (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "Sys" "Start")
      (else
        (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) (`self.PadDevice`) "Start")))))

(event `EnhancedInput|/Game/DinoRacer/Input/IA_Pause`
  (params (ActionValue :type Boolean) (ElapsedSeconds :type "Float (double-precision)") (TriggeredSeconds :type "Float (double-precision)") (InputAction :type "InputAction Object Reference" :default "/Game/DinoRacer/Input/IA_Pause.IA_Pause"))
  (:`Started`
    (if (== (`self.PadDevice`) "")
      (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) "Sys" "Back"))))

(event `Key|Gamepad_FaceButton_Right`
  (params (Key :type "Key Structure"))
  (:`Pressed`
    (if (!= (`self.PadDevice`) "")
      (`/Game/DinoRacer/Frontend/BP_FrontDirector.InPress` (`self.Director`) (`self.PadDevice`) "Back"))))

(fn `UserConstructionScript`)

(event `Key|M`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Frontend/BP_FrontDirector.NextMap` (`self.Director`))))

(event `Key|R`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Frontend/BP_FrontDirector.NextScore` (`self.Director`))))

(event `Key|T`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Frontend/BP_FrontDirector.NextAI` (`self.Director`))))

(event `Key|C`
  (params (Key))
  (:`Pressed`
    (if (== (`/Game/DinoRacer/Frontend/BP_FrontDirector.State` (`self.Director`)) 0)
      (`GameplayStatics.OpenLevel` "/Game/DinoRacer/Concept/L_Concept" true ""))))

(event `Key|N`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Frontend/BP_FrontDirector.NextMusic` (`self.Director`))))

(event `Key|G`
  (params (Key))
  (:`Pressed` (`/Game/DinoRacer/Frontend/BP_FrontDirector.NextWalls` (`self.Director`))))
