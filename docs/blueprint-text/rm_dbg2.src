(fn `DbgSetup`
  (locals (Sg :type "/Game/DinoRacer/Data/SG_MatchSetup Object Reference"))
  (set `local.Sg` (cast `/Game/DinoRacer/Data/SG_MatchSetup` (`GameplayStatics.CreateSaveGameObject` "/Game/DinoRacer/Data/SG_MatchSetup.SG_MatchSetup_C")))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Species` (`local.Sg`) (`|MakeArray` "trex" "stegosaurus" "raptor" "pteranodon" :!type "Name"))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Human` (`local.Sg`) (`|MakeArray` false false false false :!type "Boolean"))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Device` (`local.Sg`) (`|MakeArray` "None" "None" "None" "None" :!type "Name"))
  (set `/Game/DinoRacer/Data/SG_MatchSetup.Valid` (`local.Sg`) true)
  (`GameplayStatics.SaveGameToSlot` (`local.Sg`) "MatchSetup" 0))
