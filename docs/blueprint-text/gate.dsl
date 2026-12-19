(event `self.ReceiveBeginPlay`
  (if (not (`KismetSystemLibrary.IsValid` (`self.GlowMID`)))
    (`self.MakeLook`)))

(event `self.ReceiveTick`
  (params (DeltaSeconds :type "Float (single-precision)"))
  (set `self.Pulse` (+ (`self.Pulse`) (* DeltaSeconds 2.5)))
  (if (not (`self.Passed`))
    (`self.ApplyColour`))
  (if (>= (`self.BurstT`) 0.0)
    (set `self.BurstT` (+ (`self.BurstT`) (/ DeltaSeconds 0.7)))
    (`SceneComponent.SetVisibility` (`self.Burst`) (< (`self.BurstT`) 1.0) false)
    (`SceneComponent.SetRelativeScale3D` (`self.Burst`) (* (`KismetMathLibrary.MakeVector` 1.0 1.0 0.6) (+ 2.0 (* (`self.BurstT`) 14.0))))
    (`MaterialInstanceDynamic.SetScalarParameterValue` (`self.BurstMID`) "Opacity" (* 0.7 (- 1.0 (`KismetMathLibrary.FMin` 1.0 (`self.BurstT`)))))
    (if (>= (`self.BurstT`) 1.0)
      (set `self.BurstT` -1.0))))

(fn `ApplyColour`
  (locals (C :type "LinearColor Structure") (K :type "Float (double-precision)"))
  ; idle: orange with a slow breathing glow; passed: green
  (set `local.K` (+ 1.0 (* 0.25 (`KismetMathLibrary.Sin` (`self.Pulse`)))))
  (set `local.C` (`KismetMathLibrary.SelectColor` (`KismetMathLibrary.MakeColor` 0.3 2.6 0.6) (`KismetMathLibrary.MakeColor` (* 3.0 (`local.K`)) (* 0.9 (`local.K`)) (* 0.15 (`local.K`))) (`self.Passed`)))
  (if (`KismetSystemLibrary.IsValid` (`self.GlowMID`))
    (`MaterialInstanceDynamic.SetVectorParameterValue` (`self.GlowMID`) "Color" (`local.C`)))
  (`TextRenderComponent.SetTextRenderColor` (`self.Number`) (`KismetMathLibrary.Conv_LinearColorToColor` (`KismetMathLibrary.SelectColor` (`KismetMathLibrary.MakeColor` 0.4 1.0 0.5) (`KismetMathLibrary.MakeColor` 1.0 0.6 0.2) (`self.Passed`))))
  (`TextRenderComponent.SetTextRenderColor` (`self.NumberBack`) (`KismetMathLibrary.Conv_LinearColorToColor` (`KismetMathLibrary.SelectColor` (`KismetMathLibrary.MakeColor` 0.4 1.0 0.5) (`KismetMathLibrary.MakeColor` 1.0 0.6 0.2) (`self.Passed`)))))

(fn `MakeLook`
  ; one glow material shared by every glowing part, so SetPassed recolours the whole gate at once
  (bind _returnvalue (`PrimitiveComponent.CreateDynamicMaterialInstance` (`self.RuneL`) 0 "/Game/DinoRacer/World/Materials/M_Glow.M_Glow" "None"))
  (set `self.GlowMID` _returnvalue)
  (`PrimitiveComponent.SetMaterial` (`self.RuneR`) 0 (`self.GlowMID`))
  (`PrimitiveComponent.SetMaterial` (`self.BeamGlow`) 0 (`self.GlowMID`))
  (`PrimitiveComponent.SetMaterial` (`self.CapL`) 0 (`self.GlowMID`))
  (`PrimitiveComponent.SetMaterial` (`self.CapR`) 0 (`self.GlowMID`))
  (`PrimitiveComponent.SetMaterial` (`self.PillarL`) 0 "/Game/DinoRacer/Gameplay/Look/MI_GateStone.MI_GateStone")
  (`PrimitiveComponent.SetMaterial` (`self.PillarR`) 0 "/Game/DinoRacer/Gameplay/Look/MI_GateStone.MI_GateStone")
  (`PrimitiveComponent.SetMaterial` (`self.Beam`) 0 "/Game/DinoRacer/Gameplay/Look/MI_GateStone.MI_GateStone")
  (`PrimitiveComponent.SetMaterial` (`self.FloorLine`) 0 (`self.GlowMID`))
  (bind _returnvalue_2 (`PrimitiveComponent.CreateDynamicMaterialInstance` (`self.Burst`) 0 "/Game/DinoRacer/World/Materials/M_HazardFX.M_HazardFX" "None"))
  (set `self.BurstMID` _returnvalue_2)
  (`MaterialInstanceDynamic.SetVectorParameterValue` (`self.BurstMID`) "Color" (`KismetMathLibrary.MakeColor` 0.3 2.6 0.6))
  (`SceneComponent.SetVisibility` (`self.Burst`) false false)
  (`self.ApplyColour`))

(fn `SetIndex`
  (params (NewIndex :type Integer))
  (set `self.Index` NewIndex)
  (`TextRenderComponent.K2_SetText` (`self.Number`) (`KismetTextLibrary.Conv_StringToText` (`KismetStringLibrary.Conv_IntToString` NewIndex)))
  (`TextRenderComponent.K2_SetText` (`self.NumberBack`) (`KismetTextLibrary.Conv_StringToText` (`KismetStringLibrary.Conv_IntToString` NewIndex))))

(fn `SetPassed`
  (params (bPassed :type Boolean))
  ; turning green starts the burst (a green shell that grows and fades in 0.7 s)
  (if (not (`KismetSystemLibrary.IsValid` (`self.GlowMID`)))
    (`self.MakeLook`))
  (if (and bPassed (not (`self.Passed`)))
    (set `self.BurstT` 0.0)
    (`NiagaraFunctionLibrary.SpawnSystemAtLocation` "/Game/DinoRacer/World/FX/NS_GatePass.NS_GatePass" (+ (`self.K2_GetActorLocation` self) (`KismetMathLibrary.MakeVector` 0.0 0.0 650.0)) (`self.K2_GetActorRotation` self) (`KismetMathLibrary.MakeVector` 1.0 1.0 1.0)))
  (set `self.Passed` bPassed)
  (`self.ApplyColour`))

(fn `UserConstructionScript`)
