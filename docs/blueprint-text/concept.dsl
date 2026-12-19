(event `self.ReceiveBeginPlay`
  (bind pc (`GameplayStatics.GetPlayerController` 0))
  (`Actor.EnableInput` :`self` self :`PlayerController` pc)
  (bind cam (`GameplayStatics.GetActorOfClass` "/Script/Engine.CameraActor"))
  (`PlayerController.SetViewTargetWithBlend` pc cam 0.0 "VTBlend_Linear" 0.0 false)
  (`MediaPlayer.OpenSource` "/Game/DinoRacer/Concept/MP_Concept.MP_Concept" "/Game/DinoRacer/Concept/FMS_Concept.FMS_Concept")
  (`MediaPlayer.SetLooping` "/Game/DinoRacer/Concept/MP_Concept.MP_Concept" true)
  (`MediaPlayer.Play` "/Game/DinoRacer/Concept/MP_Concept.MP_Concept"))

(event `Key|Escape`
  (params (Key))
  (:`Pressed` (`GameplayStatics.OpenLevel` "L_Frontend" true "")))

(event `Key|BackSpace`
  (params (Key))
  (:`Pressed` (`GameplayStatics.OpenLevel` "L_Frontend" true "")))

(event `Key|Enter`
  (params (Key))
  (:`Pressed` (`GameplayStatics.OpenLevel` "L_Frontend" true "")))

(event `Key|One`
  (params (Key))
  (:`Pressed`
    (`MediaPlayer.OpenSource` "/Game/DinoRacer/Concept/MP_Concept.MP_Concept" "/Game/DinoRacer/Concept/FMS_Concept.FMS_Concept")))

(event `Key|Two`
  (params (Key))
  (:`Pressed`
    (`MediaPlayer.OpenSource` "/Game/DinoRacer/Concept/MP_Concept.MP_Concept" "/Game/DinoRacer/Concept/FMS_ConceptOriginal.FMS_ConceptOriginal")))
