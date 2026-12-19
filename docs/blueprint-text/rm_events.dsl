(fn `OnRacerEvent`
  (params (Racer) (Event))
  (bind loc (`Actor.K2_GetActorLocation` Racer))
  (bind col (`/Game/DinoRacer/Gameplay/BP_DinoPawn.SeatColor` Racer))
  (`KismetSystemLibrary.PrintString` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` "DINO EV: " (`/Game/DinoRacer/Gameplay/BP_DinoPawn.TagName` Racer)) " ") (`KismetStringLibrary.Conv_NameToString` Event)) false true)
  (`self.PlaySfx` Event loc)
  (switch name Event
    (:`Hit`
      (`self.Pulse` (+ loc (0.0 0.0 120.0)) "/Engine/BasicShapes/Sphere.Sphere" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" (struct :`R` 1.0 :`G` 1.0 :`B` 0.9 :`A` 1.0) 0.3 0.5 3.0 1.0)
      (`/Game/DinoRacer/Gameplay/BP_LeaderCamera.AddShake` (`self.Cam`) 25.0 0.0))
    (:`Out`
      (`self.Pulse` (+ loc (0.0 0.0 100.0)) "/Engine/BasicShapes/Sphere.Sphere" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" col 0.6 0.5 9.0 1.0)
      (`self.Pulse` (+ loc (0.0 0.0 20.0)) "/Game/DinoRacer/Gameplay/Meshes/SM_FXRing.SM_FXRing" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" col 0.7 0.5 4.0 1.0)
      (`self.Pop` loc "OUT!" col))
    (:`Respawn`
      (`self.Pulse` (+ loc (0.0 0.0 20.0)) "/Game/DinoRacer/Gameplay/Meshes/SM_FXRing.SM_FXRing" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" col 0.5 2.0 0.4 1.0))
    (:`Shove`
      (`self.Pulse` (+ loc (0.0 0.0 60.0)) "/Game/DinoRacer/Gameplay/Meshes/SM_FXRing.SM_FXRing" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" col 0.25 0.5 1.8 1.0))
    (:`Pad` (`/Game/DinoRacer/Gameplay/BP_LeaderCamera.AddShake` (`self.Cam`) 0.0 3.0))
    (:`Drift` (`/Game/DinoRacer/Gameplay/BP_LeaderCamera.AddShake` (`self.Cam`) 0.0 2.0))
    (:`Stunt` (`/Game/DinoRacer/Gameplay/BP_LeaderCamera.AddShake` (`self.Cam`) 0.0 3.0))
    (:`Finish`
      (`self.Pulse` (+ loc (0.0 0.0 150.0)) "/Engine/BasicShapes/Sphere.Sphere" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" col 0.8 0.5 6.0 1.0))))

(fn `OnFell`
  (params (Racer) (Cause))
  (bind loc (`Actor.K2_GetActorLocation` Racer))
  (`KismetSystemLibrary.PrintString` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` "DINO EV: " (`/Game/DinoRacer/Gameplay/BP_DinoPawn.TagName` Racer)) " fell ") (`KismetStringLibrary.Conv_NameToString` Cause)) false true)
  (`self.PlaySfx` (`KismetMathLibrary.SelectName` "Geyser" "Lava" (== Cause "Geyser")) loc)
  (`self.Pulse` (`KismetMathLibrary.MakeVector` (.x loc) (.y loc) 0.0) "/Engine/BasicShapes/Sphere.Sphere" "/Game/DinoRacer/Gameplay/Materials/M_FXAdd.M_FXAdd" (struct :`R` 1.0 :`G` 0.35 :`B` 0.05 :`A` 1.0) 0.6 1.0 5.0 0.35)
  (`self.Pop` loc (`KismetMathLibrary.SelectString` "BOOM!" "SIZZLE!" (== Cause "Geyser")) (`/Game/DinoRacer/Gameplay/BP_DinoPawn.SeatColor` Racer)))

(fn `OnHazard`
  (params (Racer) (Hit))
  (bind hb (break `/Game/DinoRacer/Interfaces/S_HazardHit.S_HazardHit` Hit))
  (`KismetSystemLibrary.PrintString` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` "DINO EV: " (`/Game/DinoRacer/Gameplay/BP_DinoPawn.TagName` Racer)) " hazard ") (`KismetStringLibrary.Conv_NameToString` (.HazardRow hb))) false true)
  (`self.PlaySfx` (.Effect hb) (`Actor.K2_GetActorLocation` Racer)))

(fn `OnBump`
  (params (A :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference") (B :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference") (Strength :type "Float (double-precision)"))
  (if (> Strength 0.15)
    (message `/Game/DinoRacer/Interfaces/BPI_DinoVisual.Bump` (`/Game/DinoRacer/Gameplay/BP_DinoPawn.DinoVis` A) Strength)
    (message `/Game/DinoRacer/Interfaces/BPI_DinoVisual.Bump` (`/Game/DinoRacer/Gameplay/BP_DinoPawn.DinoVis` B) Strength)
    (`self.PlaySfx` "Bump" (`Actor.K2_GetActorLocation` A))))

(fn `Pop`
  (params (Loc :type "Vector Structure") (Text :type String) (Color :type "LinearColor Structure"))
  (bind a (`|SpawnActorFromClass` :`Class` "/Game/DinoRacer/Gameplay/FX/BP_PopText.BP_PopText_C" :`SpawnTransform` (`KismetMathLibrary.MakeTransform` (+ Loc (0.0 0.0 300.0)) (struct :`Yaw` 0.0) (1.0 1.0 1.0)) :`CollisionHandlingOverride` "AlwaysSpawn" :`Text` Text :`Color` Color)))

(fn `PlaySfx`
  (params (Kind :type Name) (Loc :type "Vector Structure")))
