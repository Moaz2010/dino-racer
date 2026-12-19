(fn `ClipAsset`
  (params (Clip :type String))
  (returns (Asset :type "Object Object Reference"))
  (bind s (`KismetStringLibrary.Conv_NameToString` (`self.Species`)))
  (bind p (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` (`KismetStringLibrary.Concat_StrStr` "/Game/DinoRacer/Meshes/Dinos/dino_" s) "/dino_") s) Clip) ".dino_") (`KismetStringLibrary.Concat_StrStr` s Clip)))
  (return (`KismetSystemLibrary.LoadAsset_Blocking` (`KismetSystemLibrary.Conv_SoftObjPathToSoftObjRef` (`KismetSystemLibrary.MakeSoftObjectPath` p)))))

(fn `PlayClip`
  (params (Clip :type String) (Loop :type Boolean))
  (set `self.CurAnim` Clip)
  (if (not (`KismetSystemLibrary.IsValid` (`self.Mesh`)))
    (return))
  (bind ca (`self.ClipAsset` Clip))
  (bind a (cast `AnimationAsset` ca))
  (if (`KismetSystemLibrary.IsValid` a)
    (`SkeletalMeshComponent.PlayAnimation` (`self.Mesh`) a Loop)))

(event `/Game/DinoRacer/Interfaces/BPI_DinoVisual.SetupDino`
  (params (Species) (PlayerColor) (PlayerName))
  (set `self.Species` Species)
  (bind comps (`Actor.GetComponentsByTag` (`ActorComponent.GetOwner` self) "/Script/Engine.SkeletalMeshComponent" "DinoMesh"))
  (if (> (`KismetArrayLibrary.Array_Length` comps) 0)
    (set `self.Mesh` (cast `SkeletalMeshComponent` (`|GetArrayItem` comps 0))))
  (if (`KismetSystemLibrary.IsValid` (`self.Mesh`))
    (bind cm (`self.ClipAsset` ""))
    (bind sk (cast `SkeletalMesh` cm))
    (if (`KismetSystemLibrary.IsValid` sk)
      (`SkeletalMeshComponent.SetSkeletalMeshAsset` (`self.Mesh`) sk)))
  (`self.PlayClip` "idle" true))

(event `/Game/DinoRacer/Interfaces/BPI_DinoVisual.SetMotion`
  (params (Speed) (Steer) (Grounded) (Drifting) (Boosting))
  (set `self.Speed` Speed)
  (if (< (`KismetSystemLibrary.GetGameTimeInSeconds`) (`self.OneShotUntil`))
    (return))
  (set `self.Want` "idle")
  (if (== (`self.Status`) "Out")
    (set `self.Want` "knockout")
    (elif (== (`self.Status`) "Sinking")
      (set `self.Want` "sink")
      (elif (== (`self.Status`) "Spin")
        (set `self.Want` "hit")
        (elif (== (`self.Status`) "Stunned")
          (set `self.Want` "stunned")
          (else
            (if (> (`KismetMathLibrary.Abs` Speed) 100.0)
              (set `self.Want` "run")))))))
  (if (!= (`self.Want`) (`self.CurAnim`))
    (`self.PlayClip` (`self.Want`) (!= (`self.Want`) "knockout")))
  (if (and (== (`self.Want`) "run") (`KismetSystemLibrary.IsValid` (`self.Mesh`)))
    (`SkeletalMeshComponent.SetPlayRate` (`self.Mesh`) (`KismetMathLibrary.FClamp` (/ (`KismetMathLibrary.Abs` Speed) 2500.0) 0.6 1.8))))

(event `/Game/DinoRacer/Interfaces/BPI_DinoVisual.PlayAction`
  (params (Action))
  (bind clip (`KismetStringLibrary.Conv_NameToString` Action))
  (`self.PlayClip` clip false)
  (if (`KismetSystemLibrary.IsValid` (`self.Mesh`))
    (`SkeletalMeshComponent.SetPlayRate` (`self.Mesh`) 1.0))
  (set `self.OneShotUntil` (+ (`KismetSystemLibrary.GetGameTimeInSeconds`) (`KismetMathLibrary.SelectFloat` 2.0 0.7 (== Action "win")))))

(event `/Game/DinoRacer/Interfaces/BPI_DinoVisual.SetStatus`
  (params (Status))
  (set `self.Status` Status)
  (set `self.CurAnim` ""))
