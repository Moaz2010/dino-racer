(event `self.ReceiveBeginPlay`
  (`self.SetColor` (1.0 0.55 0.1) 1.5))

(fn `SetColor`
  (params (C :type "Vector Structure") (Glow :type "Float (double-precision)"))
  (for m (`Actor.K2_GetComponentsByClass` :`self` self :`ComponentClass` "/Script/Engine.StaticMeshComponent")
    (bind sm (cast `/Script/Engine.StaticMeshComponent` m))
    (`MeshComponent.SetVectorParameterValueOnMaterials` :`self` sm :`ParameterName` "Color" :`ParameterValue` C)
    (`MeshComponent.SetScalarParameterValueOnMaterials` :`self` sm :`ParameterName` "Glow" :`ParameterValue` Glow)))

(fn `Activate`
  (if (`self.Passed`) (return))
  (set `self.Passed` true)
  (`self.SetColor` (0.2 1.0 0.35) 3.0))
