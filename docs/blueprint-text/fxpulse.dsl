(event `self.ReceiveBeginPlay`
  (`StaticMeshComponent.SetStaticMesh` (`self.Mesh`) (`self.MeshAsset`))
  (bind mid (`PrimitiveComponent.CreateDynamicMaterialInstance` :`self` (`self.Mesh`) :`ElementIndex` 0 :`SourceMaterial` (`self.Material`)))
  (set `self.MID` mid)
  (`MaterialInstanceDynamic.SetVectorParameterValue` (`self.MID`) "Color" (`self.Color`))
  (`SceneComponent.SetRelativeScale3D` (`self.Mesh`) (`KismetMathLibrary.MakeVector` (`self.StartScale`) (`self.StartScale`) (* (`self.StartScale`) (`self.ZScale`)))))

(event `self.ReceiveTick`
  (params (DeltaSeconds))
  (set `self.Age` (+ (`self.Age`) DeltaSeconds))
  (bind t (`KismetMathLibrary.FMin` 1.0 (/ (`self.Age`) (`KismetMathLibrary.FMax` 0.01 (`self.Duration`)))))
  (bind e (- 1.0 (* (- 1.0 t) (- 1.0 t))))
  (bind s (`KismetMathLibrary.Lerp` (`self.StartScale`) (`self.EndScale`) e))
  (`SceneComponent.SetRelativeScale3D` (`self.Mesh`) (`KismetMathLibrary.MakeVector` s s (* s (`self.ZScale`))))
  (`MaterialInstanceDynamic.SetScalarParameterValue` (`self.MID`) "Opacity" (* (`self.Alpha`) (- 1.0 t)))
  (`MaterialInstanceDynamic.SetScalarParameterValue` (`self.MID`) "Glow" (* (`self.Glow`) (- 1.0 (* t t))))
  (`Actor.K2_AddActorWorldOffset` self (* (`self.Drift`) DeltaSeconds) false false)
  (if (>= (`self.Age`) (`self.Duration`))
    (`Actor.K2_DestroyActor` self)))
