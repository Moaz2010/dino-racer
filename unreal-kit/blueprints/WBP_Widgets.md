# Widgets: WBP_Lobby, WBP_Build, WBP_HUD, WBP_Scoreboard, WBP_NameTag

Web source: `src/gameplay/hud.js` (`createHud`, `renderLobby`, `renderBuild`, `renderScores`, `renderFinal`,
`update`, `pop`, `message`) and `src/gameplay/hud.css`. Make our own look (original UI, not Make Way's).
Folder: `/Game/DinoRacer/UI`. All are **Widget Blueprint**s (right click > User Interface > Widget Blueprint).
BP_RoundManager creates them, keeps references, and calls the functions named below; widgets never read input
themselves (only the RoundManager does, so keyboard slots and pads stay consistent).

Colours: seat colours from `R.SeatColors` (red, blue, yellow, green). Use one bold display font (import a free
.ttf: right click > User Interface > Font) and keep text big: four people read one screen from a sofa.

## 1. WBP_Lobby (web `renderLobby`)
Designer:
1. Canvas Panel > centred Vertical Box: Text "DINO RACER" (size 72), Text subtitle ("Build the course together,
   then race it. Fall off the screen and you are out. Round winner +3, runner-up +1, first to 10 wins.").
2. Horizontal Box `Slots` with 4 copies of a child widget **WBP_SeatCard** (make it: Border with a colour, Text
   `P1`, Text `Species` with arrows, Text `Twist`, Text `Device`).
3. Text help line: "Join: press your shove key (Q, Right Shift, U, Numpad 7) or a gamepad's A. Left and right pick
   your dino. Empty seats are AI dinos."
4. Text `ItemsText` ("Weapons: ON (T)"), Text "Start (Enter)", and a small "Graphics features" list (web
   `GRAPHICS_FEATURES`: update it for Unreal, see GRAPHICS-CHECKLIST.md).
Graph: function **Render(Seats Array of S_Seat, ItemsOn Boolean)**: for i 0..3: card i colour = R.SeatColors[i]
(joined: full colour, AI: 40% opacity), species = DT_Species[Seats[i].Species].DisplayName, twist = .Ability,
device = Device None ? "AI (press a shove key to join)" : device label (K1 -> "Keyboard 1 (WASD, Q shove, E
weapon)", K2 -> "Keyboard 2 (arrows, Right Shift shove, Right Ctrl weapon)", K3 -> "Keyboard 3 (IJKL, U shove,
O weapon)", K4 -> "Keyboard 4 (numpad 8456, 7 shove, 9 weapon)", PadN -> "Gamepad N"). ItemsText = ItemsOn ?
"Weapons: ON (T)" : "Weapons: OFF (T)".

## 2. WBP_Build (web `renderBuild`)
Designer: bottom-anchored Border `Panel` (tinted with the builder's colour); Text `BuilderName`; Text `Hint`;
Progress Bar `TimerBar`; Horizontal Box `Cards` with 3 **WBP_CardItem** children (Border, Text kind "ROAD PIECE" /
"HAZARD", Text name, Text card line, Text danger as that many triangles).
Function **Render(Hand Array of S_Card, Highlight Integer, TimeFraction Float, Builder BP_DinoPawn, Human Boolean,
Placing Boolean)**:
1. Panel colour = Builder.SeatColor. BuilderName = Builder.TagName + " builds".
2. Hint = Placing ? "Move the cursor along the course (left/right), lane (up/down), shove to drop" : Human ?
   "Left/right choose, shove plays the card" : "AI is choosing...".
3. TimerBar percent = TimeFraction.
4. Card i: fill from Hand[i]; the highlighted one scales to 1.12 (`Set Render Scale`) with a white outline; hide
   unused cards when the hand has fewer than 3.

## 3. WBP_HUD (web `hud.update`, the race overlay)
Designer: top-left Border "ROUND" + big Text `RoundNum` + small Text `RoundInfo`; top-right Vertical Box `Board`
(4 rows: colour dot, name, score, a line through if out); bottom Horizontal Box `Players` (one panel per human:
tag in colour, state text, weapon chip, shove ready); centre Text `CenterMsg` (size 96); a Canvas `Pops` for
floating "OUT!" / "SIZZLE!" / "BOOM!" texts.
Functions:
* **Refresh(Racers, Round, Info)** each frame: RoundNum = Round; RoundInfo = Info (web `roundInfo`: "N of 4 still
  in, L m course"); Board rows sorted by Score (out racers greyed); each human panel: weapon chip text and colour
  from DT_Weapons[Item] (DisplayName, ChipColor) or "no weapon"; shove = ShoveCooldown > 0 ? "shove " +
  ceil(cooldown) : "shove ready"; state = Out ? "OUT" : Sink > 0 ? "falling" : Ghost > 0 ? "ghost" : "".
* **Message(Text, Seconds)**: set CenterMsg, play a scale-in animation (Widget Animation `Pop`), hide after Seconds
  (`Set Timer by Event`).
* **Pop(Text, WorldLoc, Color)**: `Project World to Screen` (player 0); create a Text in `Pops` at that position;
  animate up 60 px and fade over 0.9 s; remove.

## 4. WBP_Scoreboard (web `renderScores`, `renderFinal`)
Designer: centred card, Text `Title`, Vertical Box `Bars` with 4 **WBP_ScoreBar** rows (colour dot, name + "AI"
tag, a Progress Bar coloured with the seat colour, Text score with "+3"/"+1", Text round result), Text `Hint`,
and a Final variant (title "WINNER: <name>", buttons hidden: Enter = play again).
Function **Render(Title, Order Array of BP_DinoPawn)**: for each row: name, result = Rc.RoundResult. **Animated
bars:** start each bar at (Score - RoundPoints) / R.TargetScore and `FInterp To` it to Score / R.TargetScore over
0.8 s (Tick or a Timeline), then reveal "+N". The winner's row gets a glow. Function **SetHint(Text)**.
Optional: a 3D "podium" with each dino playing `win` or `idle` (a Scene Capture 2D into a Render Target shown as
an Image) for the graphics report.

## 5. WBP_NameTag (on every dino, Widget Component in screen space)
Text `Tag` (big, bold, outline), function **SetTag(Name, Color)**. Hide it while the dino is out.

## 6. Test
Lobby: two keyboard players join, change dinos, T toggles weapons. Build: the panel turns the builder's colour,
the timer bar empties in 12 s. Race: board updates, "OUT!" pops where a dino leaves the screen. Scores: bars grow
by +3 / +1.
