(fn `DebugWeapons`
  (params (Kind :type Integer) (FireNow :type Boolean))
  (bind names (`|MakeArray` "EggBomb" "TailSwipe" "RoarWave" "SpeedMeteor" :!type "Name"))
  (for (rc i) (`self.Racers`)
    (if (not (`/Game/DinoRacer/Gameplay/BP_DinoPawn.Out` rc))
      (set `/Game/DinoRacer/Gameplay/BP_DinoPawn.Item` rc (`|GetArrayItem` names (`KismetMathLibrary.Percent_IntInt` (+ Kind i) 4)))
      (set `/Game/DinoRacer/Gameplay/BP_DinoPawn.ItemHeld` rc 0.0)
      (if FireNow
        (`self.UseItem` rc)))))
