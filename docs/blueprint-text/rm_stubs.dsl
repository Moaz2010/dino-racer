(fn `RespawnItemBoxes`)
(fn `ClearItems`)
(fn `UseItem`
  (params (Rc :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference")))
(fn `UpdateItemBoxes`
  (params (DT :type "Float (double-precision)")))
(fn `UpdateWeapons`
  (params (DT :type "Float (double-precision)")))
(fn `AIWantsItem`
  (params (Rc :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference"))
  (returns (Want :type Boolean))
  (return false))
(fn `OnPhase`
  (params (Phase :type Name)))
(fn `OnBump`
  (params (A :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference") (B :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference") (Strength :type "Float (double-precision)")))
(fn `MeteorRam`
  (params (A :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference") (B :type "/Game/DinoRacer/Gameplay/BP_DinoPawn Object Reference")))
(fn `UpdateBuild`
  (params (DT :type "Float (double-precision)")))
(fn `StartBuild`
  (`self.StartCountdown`))
(fn `ToLobby`
  (set `self.State` "Lobby"))
(fn `LobbyInput`)
