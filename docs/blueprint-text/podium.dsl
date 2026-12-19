(event `self.ReceiveBeginPlay`
  (bind _item (`KismetArrayLibrary.Array_Get` (`self.ROrder`)))
  ; Results scene. Reuses the front-end controller, which sends InMove / InPress here.
  (set `self.State` 9)
  (`GameplayStatics.SpawnSound2D` :`Sound` (`/Game/DinoRacer/Gameplay/BFL_Audio.MusicTrack` "podium" "") :`VolumeMultiplier` 0.4)
  (`GameplayStatics.SetForceDisableSplitscreen` true)
  (bind _returnvalue (`|CreateWidget` "/Game/DinoRacer/Frontend/UI/WBP_Podium.WBP_Podium_C" (`GameplayStatics.GetPlayerController` 0)))
  (set `self.PUI` _returnvalue)
  (`UserWidget.AddToViewport` _returnvalue 0)
  (`self.LoadResult`)
  (for _index (range 4)
    (bind _item_2 (`KismetArrayLibrary.Array_Get` (`self.ROrder`) _index))
    (bind _item_3 (`KismetArrayLibrary.Array_Get` (`self.RSpecies`) _item_2))
    (bind _item_4 (`KismetArrayLibrary.Array_Get` (`self.Spots`) _index))
    (if (< _index (`KismetArrayLibrary.Array_Length` (`self.Spots`)))
      (set `/Game/DinoRacer/Frontend/BP_FrontTurntable.Spinning` _item_4 false)
      (`SceneComponent.K2_SetRelativeRotation` (`/Game/DinoRacer/Frontend/BP_FrontTurntable.DinoMesh` _item_4) (`KismetMathLibrary.MakeRotator` 0.0 0.0 (`self.FaceYaw`)) false false)
      (bind _color (`/Game/DinoRacer/Frontend/UI/BFL_DinoStyle.PlayerColor` _item_2))
      (`/Game/DinoRacer/Frontend/BP_FrontTurntable.ShowDino` _item_4 _item_3 _color))
    (bind _label (`/Game/DinoRacer/Frontend/UI/BFL_DinoStyle.SpeciesLabel` _item_3))
    (bind _color_2 (`/Game/DinoRacer/Frontend/UI/BFL_DinoStyle.PlayerColor` _item_2))
    (`/Game/DinoRacer/Frontend/UI/WBP_Podium.SetRow` (`self.PUI`) _index (`|FormatText` "{Place}.   P{Seat}   {Dino}   {Pts} PTS" (+ _index 1) (+ _item_2 1) _label (`KismetArrayLibrary.Array_Get` (`self.RPoints`) _item_2)) _color_2 (< _index (`KismetArrayLibrary.Array_Length` (`self.ROrder`)))))
  (bind _color_3 (`/Game/DinoRacer/Frontend/UI/BFL_DinoStyle.PlayerColor` _item))
  (`/Game/DinoRacer/Frontend/UI/WBP_Podium.SetWinner` (`self.PUI`) (`|FormatText` "P{Seat} WINS!" (+ _item 1)) _color_3)
  (for _index_2 (range 1 4)
    (`GameplayStatics.CreatePlayer` _index_2))
  (`KismetSystemLibrary.Delay` 0.1)
  (for _index_3 (range 4)
    (bind _returnvalue_2 (`GameplayStatics.GetPlayerController` _index_3))
    (if (and (`KismetSystemLibrary.IsValid` _returnvalue_2) (`KismetSystemLibrary.IsValid` (`self.Stand`)))
      (`PlayerController.SetViewTargetWithBlend` _returnvalue_2 (`self.Stand`) 0.0 "VTBlend_Linear" 0.0 false)))
  (`KismetSystemLibrary.Delay` 0.5)
  (if (> (`KismetArrayLibrary.Array_Length` (`self.Spots`)) 0)
    (`/Game/DinoRacer/Frontend/BP_FrontTurntable.PlayAction` (`KismetArrayLibrary.Array_Get` (`self.Spots`)) "win")))

(event `self.ReceiveTick`
  (params (DeltaSeconds :type "Float (single-precision)")))

(event `self.InMove`
  (params (Device :type Name :default "None") (X :type "Float (double-precision)") (Y :type "Float (double-precision)"))
  (if (> (`KismetMathLibrary.Abs` X) 0.5)
    (set `self.Choice` (`KismetMathLibrary.Clamp` (+ (`self.Choice`) (select `bool` (> X 0.0) :`false` -1 :`true` 1)) 0 2))
    (`/Game/DinoRacer/Frontend/UI/WBP_Podium.SetChoice` (`self.PUI`) (`self.Choice`))))

(event `self.InPress`
  (params (Device :type Name :default "None") (Action :type Name :default "None"))
  (if (and (!= Action "Back") (== (`self.State`) 9))
    (set `self.State` 10)
    (switch `int` (`self.Choice`)
      (:`0`
        ; rematch: same MatchSetup, same race map
        (bind _returnvalue (`GameplayStatics.LoadGameFromSlot` "MatchSetup"))
        (bind _assg_match_setup (cast `/Game/DinoRacer/Data/SG_MatchSetup` _returnvalue :!pure true))
        (if (`KismetSystemLibrary.IsValid` _assg_match_setup)
          (`GameplayStatics.OpenLevel` (`/Game/DinoRacer/Data/SG_MatchSetup.RaceMap` _assg_match_setup))
          (else
            (`GameplayStatics.OpenLevel` (`KismetStringLibrary.Conv_StringToName` "L_GameplayTest")))))
      (:`1`
        (`GameplayStatics.OpenLevel` "/Game/DinoRacer/Frontend/Maps/L_Frontend" true "Select"))
      (:`2`
        (`KismetSystemLibrary.QuitGame` (`GameplayStatics.GetPlayerController` 0))))))

(fn `LoadResult`
  ; Reads SG_MatchResult (slot MatchResult, user 0). Without a valid result it shows a demo order.
  (bind _returnvalue (`GameplayStatics.LoadGameFromSlot` "MatchResult"))
  (bind _assg_match_result (cast `/Game/DinoRacer/Frontend/SG_MatchResult` _returnvalue :!pure true))
  (if (and (`KismetSystemLibrary.IsValid` _assg_match_result) (`/Game/DinoRacer/Frontend/SG_MatchResult.Valid` _assg_match_result))
    (set `self.ROrder` (`/Game/DinoRacer/Frontend/SG_MatchResult.Order` _assg_match_result))
    (set `self.RSpecies` (`/Game/DinoRacer/Frontend/SG_MatchResult.Species` _assg_match_result))
    (set `self.RPoints` (`/Game/DinoRacer/Frontend/SG_MatchResult.Points` _assg_match_result))
    (else
      (set `self.ROrder` (`|MakeArray` 1 0 3 2))
      (set `self.RSpecies` (`|MakeArray` (`KismetStringLibrary.Conv_StringToName` "trex") (`KismetStringLibrary.Conv_StringToName` "raptor") (`KismetStringLibrary.Conv_StringToName` "triceratops") (`KismetStringLibrary.Conv_StringToName` "stegosaurus")))
      (set `self.RPoints` (`|MakeArray` 7 10 2 4)))))

(fn `UserConstructionScript`
  (`parent.UserConstructionScript`))
