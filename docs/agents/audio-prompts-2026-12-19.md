# Audio prompt pack (realistic sound effects and music)

The current sounds are synthesized placeholders (ported from the web game, plus one simple music loop). To make them
realistic, generate real recordings. Any AI sound tool works (ElevenLabs Sound Effects, Stable Audio, Suno / Udio for
music, etc.). Check the tool's licence allows use in a game.

Drop folder: `D:/Unreal Engine/Projects/Dino_Overdrive/_art/audio/`. Keep the exact file names; tell Moaz's agent
"audio is in _art/audio, wire it in" and it replaces the old ones one by one (same names, so no Blueprint changes).
Format: WAV 44.1 kHz, mono for effects (they play in 3D), stereo for music. Normalise to about -3 dB.

## Music (stereo WAV, seamless loop, 60 to 120 s)
Style anchor: "instrumental, no vocals, loopable, game soundtrack, mixed for gameplay, not too loud in the low end".
| File | Prompt |
|---|---|
| `MUS_race_volcano.wav` | driving epic action music, heavy tribal drums, low brass and distorted bass, fiery volcanic prehistoric feel, 140 bpm, builds and loops |
| `MUS_race_jungle.wav` | energetic adventure racing music, bongos, marimba, flutes, deep jungle percussion, playful but fast, 135 bpm |
| `MUS_race_canyon.wav` | desert racing music, twangy guitar and oud, hand drums, rolling bass, dusty western feel, 130 bpm |
| `MUS_menu.wav` | big heroic title theme, cinematic drums and horns with a catchy melody, prehistoric adventure, mid tempo, 100 bpm |
| `MUS_build.wav` | calm tense planning music, light percussion, plucked strings, curious and scheming mood, 95 bpm |
| `MUS_podium.wav` | triumphant victory fanfare then a joyful celebration loop, brass, drums, cheering mood, 110 bpm |
Short stingers (stereo, 2 to 4 s): `STG_round_win.wav` (bright victory sting), `STG_match_win.wav` (big fanfare).

## Sound effects (mono WAV, dry, no music, no reverb tail longer than 1 s)
Add to each prompt: "game sound effect, clean, no background noise".
| File (replaces) | Prompt |
|---|---|
| `SFX_shove.wav` | heavy thud of a large dinosaur body slamming into another, with a short grunt |
| `SFX_bump.wav` | soft bump and scrape between two big animals |
| `SFX_hit.wav` | pained dinosaur yelp with a body impact |
| `SFX_roar.wav` | powerful T-Rex roar, 1.5 s, deep and wide |
| `SFX_swipe.wav` | fast whoosh of a spiked tail swinging, with a whip crack |
| `SFX_egg_throw.wav` | egg lobbed through the air with a small wobble and fuse hiss |
| `SFX_explosion.wav` | cartoon-realistic explosion with debris, punchy, 1.2 s |
| `SFX_meteor.wav` | falling fireball whistle ending in a heavy ground impact and rumble |
| `SFX_boost.wav` | rising turbo whoosh with a burst of flame |
| `SFX_item.wav` | magical item pickup chime with a stone crack |
| `SFX_out.wav` | dinosaur falling off the edge, a long descending wail then a distant splash |
| `SFX_fall.wav` | short falling whoosh |
| `SFX_respawn.wav` | shimmering magical respawn with a low swell |
| `SFX_countdown.wav` | single deep drum hit with a metallic beep (played for 3, 2, 1) |
| `SFX_go.wav` | race start horn blast with a crowd cheer |
| `SFX_finish.wav` | checkered flag whoosh with cheering crowd and a small fanfare |
| `SFX_win.wav` | short triumphant brass fanfare |
| `SFX_menu.wav` | stone button click with a soft glow tone |
| `SFX_place.wav` | heavy stone block set down on the ground |
| `SFX_checkpoint.wav` | bright gate chime with a bronze gong |
| `SFX_rumble.wav` | low volcanic ground rumble, loopable, 3 s |
| `SFX_geyser.wav` | steam geyser building then erupting with a hiss and roar |
| `SFX_tar.wav` | sticky bubbling tar splash |
Ambience loops (stereo, 20 to 40 s, seamless): `AMB_volcano.wav` (lava bubbling, distant rumble, crackling fire),
`AMB_jungle.wav` (birds, insects, water, wind in leaves), `AMB_canyon.wav` (wind, distant eagle, sand).
Footsteps (mono, 0.3 s, 4 variations each): `FS_run_1..4.wav` (heavy dinosaur footstep on stone).

## Already owned on Fab (alternative, no generating)
All in the Fab library of the account that owns the project; install one at a time:
- Immersive Dark Ambient Music Pack (WOW Sound): moody, fits the volcano level and the build phase.
- Sound Phenomenon Fantasy Orchestra (Taylor Brook Music): epic orchestral, fits the menu and the podium.
- Interface & Item Sounds Pack (Daydream Sound): UI clicks and pickup sounds, replaces `SFX_menu`, `SFX_item`.
- Paragon: Male Announcer (Epic Games): countdown, "victory", "defeat" voice lines.
- Human Vocalizations (Gamemaster Audio): grunts and yells for the dino hit and out sounds.
Check each licence before putting the files in the team repo.
