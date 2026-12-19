(event `self.ReceiveBeginPlay`
  (`TextRenderComponent.K2_SetText` (`self.Label`) (`KismetTextLibrary.Conv_StringToText` (`self.Text`)))
  (`TextRenderComponent.SetTextRenderColor` (`self.Label`) (`KismetMathLibrary.Conv_LinearColorToColor` (`self.Color`) true))
  (`Actor.SetLifeSpan` self 0.9))

(event `self.ReceiveTick`
  (params (DeltaSeconds))
  (set `self.Age` (+ (`self.Age`) DeltaSeconds))
  (`Actor.K2_AddActorWorldOffset` self (`KismetMathLibrary.MakeVector` 0.0 0.0 (* DeltaSeconds 260.0)) false false)
  (bind s (+ 1.0 (* 0.6 (`KismetMathLibrary.FMax` 0.0 (- 1.0 (* (`self.Age`) 6.0))))))
  (`SceneComponent.SetWorldScale3D` (`self.Label`) (`KismetMathLibrary.MakeVector` s s s))
  (bind cam (`GameplayStatics.GetPlayerCameraManager` 0))
  (if (`KismetSystemLibrary.IsValid` cam)
    (`SceneComponent.K2_SetWorldRotation` (`self.Label`) (`KismetMathLibrary.FindLookAtRotation` (`SceneComponent.K2_GetComponentLocation` (`self.Label`)) (`PlayerCameraManager.GetCameraLocation` cam)) false false)))
