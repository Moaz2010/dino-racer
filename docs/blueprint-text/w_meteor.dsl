(event `self.ReceiveBeginPlay`
  (bind gm (`GameplayStatics.GetGameMode`))
  (bind rm (cast `/Game/DinoRacer/Gameplay/BP_RoundManager.BP_RoundManager_C` gm))
  (set `self.RM` rm)
  (bind wrow (`|GetDataTableRow` :`DataTable` "/Game/DinoRacer/Data/DT_Weapons.DT_Weapons" :`RowName` "SpeedMeteor"))
  (set `self.Row` wrow)
  (bind w (break `/Game/DinoRacer/Data/S_Weapon.S_Weapon` (`self.Row`)))
  (set `/Game/DinoRacer/Gameplay/BP_DinoPawn.Boost` (`self.OwnerRacer`) (.Duration w))
  (set `/Game/DinoRacer/Gameplay/BP_DinoPawn.BoostKind` (`self.OwnerRacer`) "Meteor")
  (`/Game/DinoRacer/Gameplay/BP_RoundManager.WeaponFX` (`self.RM`) "Meteor" (`Actor.K2_GetActorLocation` (`self.OwnerRacer`)) (.ChipColor w)))

(event `self.ReceiveTick`
  (params (DeltaSeconds))
  (bind o (`self.OwnerRacer`))
  (if (or (or (!= (`/Game/DinoRacer/Gameplay/BP_DinoPawn.BoostKind` o) "Meteor") (<= (`/Game/DinoRacer/Gameplay/BP_DinoPawn.Boost` o) 0.0)) (or (> (`/Game/DinoRacer/Gameplay/BP_DinoPawn.Sink` o) 0.0) (`/Game/DinoRacer/Gameplay/BP_DinoPawn.Out` o)))
    (`Actor.K2_DestroyActor` self)
    (return))
  (`Actor.K2_SetActorLocation` self (+ (`Actor.K2_GetActorLocation` o) (0.0 0.0 320.0)) false false)
  (`SceneComponent.K2_AddLocalRotation` (`self.Rock`) (`KismetMathLibrary.MakeRotator` :`Roll` (* DeltaSeconds 344.0) :`Yaw` (* DeltaSeconds 229.0)) false false))
