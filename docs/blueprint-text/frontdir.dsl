(event `self.ReceiveBeginPlay`
  ; Front-end director: owns seats, species picks, countdown and the hand-off to the race.
  (`GameplayStatics.SetForceDisableSplitscreen` true)
  (bind mm (`GameplayStatics.SpawnSound2D` :`Sound` (`/Game/DinoRacer/Gameplay/BFL_Audio.MusicTrack` "menu" "") :`VolumeMultiplier` 0.4))
  (set `self.MenuMusic` mm)
  (if (== (`KismetArrayLibrary.Array_Length` (`self.SpeciesList`)) 0)
    (set `self.SpeciesList` (`|MakeArray` (`KismetStringLibrary.Conv_StringToName` "trex") (`KismetStringLibrary.Conv_StringToName` "triceratops") (`KismetStringLibrary.Conv_StringToName` "stegosaurus") (`KismetStringLibrary.Conv_StringToName` "raptor") (`KismetStringLibrary.Conv_StringToName` "pteranodon"))))
  (set `self.SeatDevice` (`|MakeArray` (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "")))
  (set `self.SeatSpecies` (`|MakeArray` 0 1 2 3))
  (set `self.SeatLocked` (`|MakeArray` false false false false))
  (bind _returnvalue (`|CreateWidget` "/Game/DinoRacer/Frontend/UI/WBP_Frontend.WBP_Frontend_C" (`GameplayStatics.GetPlayerController` 0)))
  (set `self.UI` _returnvalue)
  (`UserWidget.AddToViewport` _returnvalue 0)
  (`self.GoTitle`)
  ; "Change dinos" from the podium opens this map with ?Select: same players, same picks, straight to select
  (if (`GameplayStatics.HasOption` (`GameModeBase.OptionsString` (`GameplayStatics.GetGameMode`)) "Select")
    (bind _returnvalue_2 (`GameplayStatics.LoadGameFromSlot` "MatchSetup"))
    (bind _assg_match_setup (cast `/Game/DinoRacer/Data/SG_MatchSetup` _returnvalue_2 :!pure true))
    (if (`KismetSystemLibrary.IsValid` _assg_match_setup)
      (for _index (range 4)
        (if (`KismetArrayLibrary.Array_Get` (`/Game/DinoRacer/Data/SG_MatchSetup.Human` _assg_match_setup) _index)
          (`KismetArrayLibrary.Array_Set` (`self.SeatDevice`) _index (`KismetArrayLibrary.Array_Get` (`/Game/DinoRacer/Data/SG_MatchSetup.Device` _assg_match_setup) _index))
          (`KismetArrayLibrary.Array_Set` (`self.SeatSpecies`) _index (`KismetMathLibrary.Max` 0 (`KismetArrayLibrary.Array_Find` (`self.SpeciesList`) (`KismetArrayLibrary.Array_Get` (`/Game/DinoRacer/Data/SG_MatchSetup.Species` _assg_match_setup) _index)))))))
    (`self.GoSelect`))
  (for _index_2 (range 1 4)
    (`GameplayStatics.CreatePlayer` _index_2))
  (`KismetSystemLibrary.Delay` 0.1)
  (for _index_3 (range 4)
    (bind _returnvalue_3 (`GameplayStatics.GetPlayerController` _index_3))
    (if (and (`KismetSystemLibrary.IsValid` _returnvalue_3) (`KismetSystemLibrary.IsValid` (`self.ViewCam`)))
      (`PlayerController.SetViewTargetWithBlend` _returnvalue_3 (`self.ViewCam`) 0.0 "VTBlend_Linear" 0.0 false))))

(event `self.ReceiveTick`
  (params (DeltaSeconds :type "Float (single-precision)"))
  (if (== (`self.State`) 2)
    (set `self.CountLeft` (- (`self.CountLeft`) DeltaSeconds))
    (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetCount` (`self.UI`) (`KismetTextLibrary.Conv_IntToText` (`KismetMathLibrary.FCeil` (`self.CountLeft`))) true)
    (if (<= (`self.CountLeft`) 0.0)
      (`self.StartMatch`))))

(event `GoTitle`
  (set `self.State` 0)
  (set `self.SeatDevice` (`|MakeArray` (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "")))
  (set `self.SeatLocked` (`|MakeArray` false false false false))
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetMode` (`self.UI`) 0)
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetSub` (`self.UI`) "PRESS C FOR THE CONCEPT VIDEO")
  (`TextBlock.SetText` (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.TitleHint` (`self.UI`)) (`KismetTextLibrary.Conv_StringToText` "ESC  EXIT GAME      C  CONCEPT VIDEO"))
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetCount` (`self.UI`) "" false)
  (`self.RefreshAll`))

(event `GoSelect`
  (set `self.State` 1)
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetMode` (`self.UI`) 1)
  (`self.ShowSettings`)
  (`self.RefreshAll`))

(event `RefreshAll`
  (for _index (range 4)
    (`self.RefreshSeat` _index)))

(event `RefreshSeat`
  (params (Index :type Integer))
  (bind _item (`KismetArrayLibrary.Array_Get` (`self.SeatDevice`) Index))
  (bind _item_2 (`KismetArrayLibrary.Array_Get` (`self.SeatLocked`) Index))
  (bind _item_3 (`KismetArrayLibrary.Array_Get` (`self.SpeciesList`) (`KismetArrayLibrary.Array_Get` (`self.SeatSpecies`) Index)))
  (bind _returnvalue (!= _item ""))
  (bind _color (`/Game/DinoRacer/Frontend/UI/BFL_DinoStyle.PlayerColor` Index))
  (if (< Index (`KismetArrayLibrary.Array_Length` (`self.Turntables`)))
    (if (or _returnvalue (== (`self.State`) 0))
      (`/Game/DinoRacer/Frontend/BP_FrontTurntable.ShowDino` (`KismetArrayLibrary.Array_Get` (`self.Turntables`) Index) _item_3 _color)
      (else
        (`/Game/DinoRacer/Frontend/BP_FrontTurntable.HideDino` (`KismetArrayLibrary.Array_Get` (`self.Turntables`) Index)))))
  (bind _label (`/Game/DinoRacer/Frontend/UI/BFL_DinoStyle.SpeciesLabel` _item_3))
  (bind _hint (`self.DeviceHint` _item))
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetSeat` (`self.UI`) Index _returnvalue _item_2 (select `bool` _returnvalue :`false` (`KismetTextLibrary.Conv_StringToText` "EMPTY") :`true` _label) (`KismetTextLibrary.Conv_StringToText` (select `bool` _returnvalue :`false` "PRESS TO JOIN" :`true` (select `bool` _item_2 :`false` "<  PICK  >" :`true` "READY!"))) (select `bool` _returnvalue :`false` (`KismetTextLibrary.Conv_StringToText` "JOIN: Q  R-SHIFT  U  NUM 7  PAD A") :`true` _hint) _color)
  (`self.SetPic` Index _returnvalue _item_3))

(event `InMove`
  (params (Device :type Name) (X :type "Float (double-precision)") (Y :type "Float (double-precision)"))
  (bind _returnvalue (`KismetArrayLibrary.Array_Length` (`self.SpeciesList`)))
  (bind _cur (`self.Cur`))
  (if (or (== (`self.State`) 1) (== (`self.State`) 2))
    (set `self.Cur` (`KismetArrayLibrary.Array_Find` (`self.SeatDevice`) Device))
    (if (and (>= _cur 0) (> (`KismetMathLibrary.Abs` X) 0.5))
      (if (not (`KismetArrayLibrary.Array_Get` (`self.SeatLocked`) _cur))
        (`KismetArrayLibrary.Array_Set` (`self.SeatSpecies`) _cur (mod (+ (+ (`KismetArrayLibrary.Array_Get` (`self.SeatSpecies`) _cur) (select `bool` (> X 0.0) :`false` -1 :`true` 1)) _returnvalue) _returnvalue))
        (`self.RefreshSeat` _cur)))))

(event `InPress`
  (params (Device :type Name) (Action :type Name))
  (bind _cur (`self.Cur`))
  ; Action is Confirm, Back or Start. Device "Sys" is Enter / Space / Escape on the keyboard.
  (if (== (`self.State`) 0)
    (if (or (== Action "Confirm") (== Action "Start"))
      (`self.GoSelect`)
      (if (== Action "Back")
        (`KismetSystemLibrary.QuitGame` (`GameplayStatics.GetPlayerController` 0) "Quit" false)
        (else
          (if (!= Device "Sys")
            (`self.TryJoin` Device)))))
    (elif (or (== (`self.State`) 1) (== (`self.State`) 2))
      (if (== Device "Sys")
        (if (== Action "Back")
          (`self.GoTitle`))
        (else
          (set `self.Cur` (`KismetArrayLibrary.Array_Find` (`self.SeatDevice`) Device))
          (if (== Action "Back")
            (if (< _cur 0)
              (bind _count (`self.JoinedCount`))
              (if (== _count 0)
                (`self.GoTitle`))
              (elif (`KismetArrayLibrary.Array_Get` (`self.SeatLocked`) _cur)
                (`KismetArrayLibrary.Array_Set` (`self.SeatLocked`) _cur)
                (`self.RefreshSeat` _cur)
                (`self.CheckReady`)
                (else
                  (`KismetArrayLibrary.Array_Set` (`self.SeatDevice`) _cur)
                  (`self.RefreshSeat` _cur)
                  (`self.CheckReady`))))
            (elif (< _cur 0)
              (`self.TryJoin` Device)
              (elif (`KismetArrayLibrary.Array_Get` (`self.SeatLocked`) _cur)
                _
                (else
                  (`KismetArrayLibrary.Array_Set` (`self.SeatLocked`) _cur true)
                  (`self.RefreshSeat` _cur)
                  (if (< _cur (`KismetArrayLibrary.Array_Length` (`self.Turntables`)))
                    (`/Game/DinoRacer/Frontend/BP_FrontTurntable.PlayAction` (`KismetArrayLibrary.Array_Get` (`self.Turntables`) _cur) "attack_roar"))
                  (`self.CheckReady`))))))))))

(event `TryJoin`
  (params (Device :type Name))
  (set `self.Cur` (`KismetArrayLibrary.Array_Find` (`self.SeatDevice`)))
  (if (>= (`self.Cur`) 0)
    (`KismetArrayLibrary.Array_Set` (`self.SeatDevice`) (`self.Cur`) Device)
    (`KismetArrayLibrary.Array_Set` (`self.SeatLocked`) (`self.Cur`))
    (`self.RefreshSeat` (`self.Cur`))
    (`self.CheckReady`)))

(event `StartMatch`
  (set `self.State` 3)
  (if (< (`self.MapIdx`) 3)
    (set `self.RaceMap` (`KismetArrayLibrary.Array_Get` (`|MakeArray` "L_Race_Volcano" "L_Race_Jungle" "L_Race_Canyon") (`self.MapIdx`)))
    (else (set `self.RaceMap` (`KismetArrayLibrary.Array_Get` (`|MakeArray` "L_Race_Volcano" "L_Race_Jungle" "L_Race_Canyon") (`KismetMathLibrary.RandomIntegerInRange` 0 2)))))
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetCount` (`self.UI`) "GO!" true)
  (bind _returnvalue (`GameplayStatics.CreateSaveGameObject` "/Game/DinoRacer/Data/SG_MatchSetup.SG_MatchSetup_C"))
  (bind _assg_match_setup (cast `/Game/DinoRacer/Data/SG_MatchSetup` _returnvalue))
  (set `self.OutSpecies` (`|MakeArray` (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "")))
  (set `self.OutHuman` (`|MakeArray` false false false false))
  (set `self.OutDevice` (`|MakeArray` (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "") (`KismetStringLibrary.Conv_StringToName` "")))
  (bind hc (`self.JoinedCount`))
  (set `self.AILeft` (`KismetMathLibrary.Min` (`self.AICount`) (- 4 hc)))
  (if (== hc 0) (set `self.AILeft` 4))
  (if (and (== hc 1) (< (`self.AILeft`) 1)) (set `self.AILeft` 1))
  (for _index (range 4)
    (bind _item (`KismetArrayLibrary.Array_Get` (`self.SeatDevice`) _index))
    (`KismetArrayLibrary.Array_Set` (`self.OutHuman`) _index (!= _item ""))
    (`KismetArrayLibrary.Array_Set` (`self.OutDevice`) _index _item)
    (if (!= _item "")
      (`KismetArrayLibrary.Array_Set` (`self.OutSpecies`) _index (`KismetArrayLibrary.Array_Get` (`self.SpeciesList`) (`KismetArrayLibrary.Array_Get` (`self.SeatSpecies`) _index)))
      (else
        (if (> (`self.AILeft`) 0)
          (set `self.AILeft` (- (`self.AILeft`) 1))
          (`KismetArrayLibrary.Array_Set` (`self.OutSpecies`) _index (`KismetArrayLibrary.Array_Get` (`self.SpeciesList`) (`KismetMathLibrary.RandomIntegerInRange` 0 (- (`KismetArrayLibrary.Array_Length` (`self.SpeciesList`)) 1))))
          (else
            (`KismetArrayLibrary.Array_Set` (`self.OutSpecies`) _index (`KismetStringLibrary.Conv_StringToName` "")))))))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Species` _assg_match_setup (`self.OutSpecies`))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Human` _assg_match_setup (`self.OutHuman`))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Device` _assg_match_setup (`self.OutDevice`))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.WinScore` _assg_match_setup (`self.WinScore`))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Walls` _assg_match_setup (`self.Walls`))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.RaceMap` _assg_match_setup (`self.RaceMap`))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Valid` _assg_match_setup true)
  (`GameplayStatics.SaveGameToSlot` _assg_match_setup "MatchSetup")
  (`KismetSystemLibrary.Delay` 0.6)
  (`GameplayStatics.OpenLevel` (`self.RaceMap`)))

(fn `CheckReady`
  (locals (Joined :type Integer :default 0) (AllLocked :type Boolean :default true))
  (set `local.Joined` 0)
  (set `local.AllLocked` true)
  (for _index (range 4)
    (if (!= (`KismetArrayLibrary.Array_Get` (`self.SeatDevice`) _index) "")
      (set `local.Joined` (+ (`local.Joined`) 1))
      (if (not (`KismetArrayLibrary.Array_Get` (`self.SeatLocked`) _index))
        (set `local.AllLocked` false))))
  (if (and (> (`local.Joined`) 0) (`local.AllLocked`))
    (if (== (`self.State`) 1)
      (set `self.State` 2)
      (set `self.CountLeft` 3.0)
      (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetSub` (`self.UI`) "ALL READY!  BACK TO CANCEL"))
    (elif (== (`self.State`) 2)
      (set `self.State` 1)
      (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetCount` (`self.UI`) "" false)
      (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetSub` (`self.UI`) "LEFT / RIGHT TO PICK      CONFIRM TO LOCK IN      BACK TO LEAVE"))))

(fn `DeviceHint`
  (params (Device :type Name))
  (returns (Hint :type Text))
  (switch `name` Device
    (:`Default`
      (return "STICK  PICK    A  LOCK    B  BACK"))
    (:`K1`
      (return "A D  PICK    Q  LOCK    E  BACK"))
    (:`K2`
      (return "ARROWS    R-SHIFT  LOCK    R-CTRL  BACK"))
    (:`K3`
      (return "J L  PICK    U  LOCK    O  BACK"))
    (:`K4`
      (return "NUM 4 6    NUM 7  LOCK    NUM 9  BACK"))))

(fn `JoinedCount`
  (returns (Count :type Integer))
  (locals (N :type Integer :default 0))
  (set `local.N` 0)
  (for _index (range 4)
    (if (!= (`KismetArrayLibrary.Array_Get` (`self.SeatDevice`) _index) "")
      (set `local.N` (+ (`local.N`) 1))))
  (return (`local.N`)))

(fn `UserConstructionScript`)

(fn `MusicName`
  (returns (Nm :type String))
  (if (== (`/Game/DinoRacer/Gameplay/BFL_Audio.GetMusicSet`) 0)
    (return "PROVIDED"))
  (return "GENERATED"))

(fn `ShowPreview`
  (return))

(fn `SetPic`
  (params (Index :type Integer) (On :type Boolean) (Sp :type Name))
  (return))

(fn `ShowSettings`
  (`self.ShowPreview`)
  (bind mp (`KismetArrayLibrary.Array_Get` (`|MakeArray` "VOLCANO" "JUNGLE" "CANYON" "RANDOM") (`self.MapIdx`)))
  (bind sc (`KismetStringLibrary.Conv_IntToString` (`self.WinScore`)))
  (bind ai (`KismetStringLibrary.Conv_IntToString` (`self.AICount`)))
  (bind wl (`KismetMathLibrary.SelectString` "ON" "OFF" (`self.Walls`)))
  (`/Game/DinoRacer/Frontend/UI/WBP_Frontend.SetSub` (`self.UI`) (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` "MAP: " mp) (`KismetStringLibrary.Concat_StrStr` " (M)   FIRST TO " sc)) (`KismetStringLibrary.Concat_StrStr` " (R)   AI: " ai)) (`KismetStringLibrary.Concat_StrStr` " (T)   WALLS: " (`KismetStringLibrary.Concat_StrStr` wl " (G)")))))

(event `NextWalls`
  (set `self.Walls` (not (`self.Walls`)))
  (`self.ShowSettings`))

(event `NextMusic`
  (bind nv (`/Game/DinoRacer/Gameplay/BFL_Audio.ToggleMusicSet`))
  (if (`KismetSystemLibrary.IsValid` (`self.MenuMusic`))
    (`AudioComponent.Stop` (`self.MenuMusic`)))
  (bind mm (`GameplayStatics.SpawnSound2D` :`Sound` (`/Game/DinoRacer/Gameplay/BFL_Audio.MusicTrack` "menu" "") :`VolumeMultiplier` 0.4))
  (set `self.MenuMusic` mm)
  (bind mn (`self.MusicName`))
  (if (== (`self.State`) 1)
    (`self.ShowSettings`)))

(event `NextMap`
  (if (== (`self.State`) 1)
    (set `self.MapIdx` (mod (+ (`self.MapIdx`) 1) 4))
    (`self.ShowSettings`)))

(event `NextScore`
  (if (== (`self.State`) 1)
    (if (>= (`self.WinScore`) 20)
      (set `self.WinScore` 5)
      (else (set `self.WinScore` (+ (`self.WinScore`) 5))))
    (`self.ShowSettings`)))

(event `NextAI`
  (if (== (`self.State`) 1)
    (set `self.AICount` (mod (+ (`self.AICount`) 1) 4))
    (`self.ShowSettings`)))
