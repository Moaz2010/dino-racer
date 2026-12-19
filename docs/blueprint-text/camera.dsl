(event `self.ReceiveBeginPlay`
  (bind rrow (`|GetDataTableRow` :`DataTable` "/Game/DinoRacer/Data/DT_Rules.DT_Rules" :`RowName` "Default"))
  (set `self.R` rrow)
  (`CameraComponent.SetFieldOfView` (`self.Cam`) (.CamFOVHorizontal (break `/Game/DinoRacer/Data/S_Rules.S_Rules` (`self.R`)))))

(fn `Place`
  (params (DT :type "Float (double-precision)") (Snap :type Boolean) (LeadLoc :type "Vector Structure") (LeadVel :type "Vector Structure") (RoadYaw :type "Float (double-precision)"))
  (bind r (break `/Game/DinoRacer/Data/S_Rules.S_Rules` (`self.R`)))
  (bind want (+ (`KismetMathLibrary.MakeVector` (.x LeadLoc) (.y LeadLoc) 0.0) (* (`KismetMathLibrary.MakeVector` (.x LeadVel) (.y LeadVel) 0.0) (.CamLead r))))
  (if (or Snap (not (`self.Ready`)))
    (set `self.CamYaw` RoadYaw)
    (set `self.Target` want)
    (set `self.Ready` true)
    (else
      (bind diff (`KismetMathLibrary.NormalizeAxis` (- RoadYaw (`self.CamYaw`))))
      (set `self.CamYaw` (+ (`self.CamYaw`) (* diff (- 1.0 (`KismetMathLibrary.Exp` (* (- 0.0 (.CamTurnLag r)) DT))))))
      (set `self.Target` (`KismetMathLibrary.VLerp` (`self.Target`) want (- 1.0 (`KismetMathLibrary.Exp` (* (- 0.0 (.CamFollow r)) DT)))))))
  (bind f (`KismetMathLibrary.MakeVector` (`KismetMathLibrary.DegCos` (`self.CamYaw`)) (`KismetMathLibrary.DegSin` (`self.CamYaw`)) 0.0))
  (bind loc (+ (- (`self.Target`) (* f (.CamBack r))) (`KismetMathLibrary.MakeVector` 0.0 0.0 (.CamHeight r))))
  (bind shake (`KismetMathLibrary.MakeVector` (* (`KismetMathLibrary.RandomFloatInRange` -1.0 1.0) (`self.Shake`)) (* (`KismetMathLibrary.RandomFloatInRange` -1.0 1.0) (`self.Shake`)) 0.0))
  (set `self.Shake` (`KismetMathLibrary.FInterpTo` (`self.Shake`) 0.0 DT 6.0))
  (`Actor.K2_SetActorLocationAndRotation` self (+ loc shake) (`KismetMathLibrary.FindLookAtRotation` loc (`self.Target`)) false false)
  (`CameraComponent.SetFieldOfView` (`self.Cam`) (+ (.CamFOVHorizontal r) (`self.FovPunch`)))
  (set `self.FovPunch` (`KismetMathLibrary.FInterpTo` (`self.FovPunch`) 0.0 DT 4.0)))

(fn `PlaceBuild`
  (params (DT :type "Float (double-precision)"))
  (bind r (break `/Game/DinoRacer/Data/S_Rules.S_Rules` (`self.R`)))
  (bind want (+ (`self.BuildFocus`) (.BuildCamOffset r)))
  (bind loc (`KismetMathLibrary.VLerp` (`self.K2_GetActorLocation`) want (- 1.0 (`KismetMathLibrary.Exp` (* (- 0.0 (.BuildCamLerp r)) DT)))))
  (`Actor.K2_SetActorLocationAndRotation` self loc (`KismetMathLibrary.FindLookAtRotation` loc (`self.BuildFocus`)) false false)
  (set `self.Ready` false))

(fn `AddShake`
  (params (Amount :type "Float (double-precision)") (Fov :type "Float (double-precision)"))
  (set `self.Shake` (`KismetMathLibrary.FMax` (`self.Shake`) Amount))
  (set `self.FovPunch` (`KismetMathLibrary.FMax` (`self.FovPunch`) Fov)))
