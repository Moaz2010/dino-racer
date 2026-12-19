(fn `DressWorld`
  ; realistic scenery (Gameplay/Look): re-skins the track and scatters cliffs, rocks and fires along the course
  (if (not (`KismetSystemLibrary.IsValid` (`self.Dresser`)))
    (set `self.Dresser` (`|SpawnActorFromClass` :`Class` "/Game/DinoRacer/Gameplay/Look/BP_WorldDresser.BP_WorldDresser_C" :`SpawnTransform` (`KismetMathLibrary.MakeTransform` (0.0 0.0 0.0) (struct :`Yaw` 0.0) (1.0 1.0 1.0)) :`CollisionHandlingOverride` "AlwaysSpawn")))
  (`/Game/DinoRacer/Gameplay/Look/BP_WorldDresser.Dress` (`self.Dresser`) (`self.Track`) (`self.RL`) (`self.Round`)))
