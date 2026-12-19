(event `self.ReceiveBeginPlay`
  (set `self.Base` (`self.K2_GetActorLocation`)))

(event `self.ReceiveTick`
  (params (DeltaSeconds))
  (bind t (+ (`KismetSystemLibrary.GetGameTimeInSeconds`) (`KismetMathLibrary.Conv_IntToDouble` (`self.Index`))))
  (`SceneComponent.K2_SetRelativeRotation` (`self.Box`) (`KismetMathLibrary.MakeRotator` :`Roll` (* (`KismetMathLibrary.Sin` (* t 1.3)) 17.0) :`Yaw` (* (`KismetSystemLibrary.GetGameTimeInSeconds`) 86.0)) false false)
  (`Actor.K2_SetActorLocation` self (+ (`self.Base`) (`KismetMathLibrary.MakeVector` 0.0 0.0 (* (`KismetMathLibrary.Sin` (* t 2.0)) 20.0))) false false)
  (if (> (`self.Cooldown`) 0.0)
    (set `self.Cooldown` (- (`self.Cooldown`) DeltaSeconds)))
  (`Actor.SetActorHiddenInGame` self (> (`self.Cooldown`) 0.0)))
