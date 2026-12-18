# Dino Racer: demo video plan (CSC317)

Target length: about 4 minutes (the course allows 2 to 5). Upload as MP4 or an unlisted YouTube / Google Drive
link, and test the link in an incognito window.

The brief asks the video to show: live gameplay, at least 3 input types, dynamic camera control, animated
elements, and the objective being achieved. The "Covers" column below ticks them off.

Who plays: two people on one laptop (Keyboard 1 = WASD + Q + E, Keyboard 2 = arrows + Right Shift + Right Ctrl)
plus one gamepad if you have one. The AI fills the fourth seat. One person speaks the voice-over (or record it
afterwards).

## Shot list

| Time | On screen | What is said | Covers |
|---|---|---|---|
| 0:00 to 0:15 | Title: the lobby, four dinos idling on the start straight, the lava moving behind them | "This is Dino Racer, our CSC317 project: a 3D party racing game in Three.js. You build the course together, then race it." | animated elements |
| 0:15 to 0:40 | Players join: Q (Keyboard 1), Right Shift (Keyboard 2), A on the gamepad. Left / right picks species (Raptor, Triceratops, Pteranodon, T-Rex). Press G a few times: the world changes (Volcano, Jungle, Canyon, Tar Swamp) and the lighting and floor shader change with it; press R to show the guard rails (Walls On); end on one world | "Up to four players on keyboards and gamepads; the AI fills empty seats. Four worlds, each with its own light rig and floor shader." | keyboard, gamepad |
| 0:40 to 0:50 | Click "Start race" with the mouse (or Enter) | "The objective: win rounds. Winner +3, runner-up +1, first to 10 wins the match." | mouse, objective |
| 0:50 to 1:25 | Build phase. The camera shows the whole course, then the end. P1 moves through the 3 cards with A / D, **clicks one card with the mouse**, the ghost piece glows and drops into place. Scroll the wheel to zoom the build map. Another player places a hazard with the cursor (geyser or bumper). | "Each player gets two road pieces and a hazard. The ghost is a custom shader using the stone texture. The build camera fits the whole course from the field of view." | mouse (click, wheel), keyboard |
| 1:25 to 1:35 | 3-2-1-GO countdown, camera looking up the road, then the GO flash and FOV kick | "One shared camera follows the leader." | dynamic camera |
| 1:35 to 2:10 | Racing on the shared camera: drifting (Left Shift), a shove (Q), an item box, an Egg Bomb (E) bouncing with physics, someone falls into the lava (splash particles), the red edge glow as a dino nears the bottom, an "OUT!" knockout | "Leave the road and you sink and respawn. Fall off the screen and you are out: the game projects each dino to normalised device coordinates with a hidden rule camera." | live gameplay, keyboard, animation |
| 2:10 to 2:45 | Press **C**: the orbit chase camera behind P1. **Drag the mouse** to orbit around the dino, **wheel** to zoom out and in. On the gamepad, move the **right stick** to orbit. Show the sky dome, the props, the dino's run animation and outline up close. Press C again to go back. | "C switches to our user-controlled orbit camera: mouse drag orbits, the wheel zooms, the right stick works too. The rules still use the shared camera, so switching views is fair." | dynamic camera control, mouse, gamepad |
| 2:45 to 3:00 | Close-ups while racing: a geyser warning and eruption, a bumper squashing, a boost pad's scrolling chevrons, tar bubbles | "The hazards animate in code and in shaders: the boost pad chevrons are a fragment shader." | animated elements |
| 3:00 to 3:15 | Someone crosses the finish: slow motion, confetti, then the scoreboard with +3 and +1 ticking up | "Round won: +3 for the winner, +1 for the runner-up." | objective achieved |
| 3:15 to 3:45 | Speed up: one or two more rounds (or jump-cut to a later round); optionally a second short match in another world (jungle river, canyon quicksand) with Walls On | "The course grows every round. Each match is played in one world; walls on or off changes the whole game." | live gameplay |
| 3:45 to 4:05 | A player reaches 10 points: the winner screen with the camera circling the champion and confetti | "First to 10 wins the match." | objective achieved |
| 4:05 to 4:20 | End card: game title, team names, live link https://dino-racer-xi.vercel.app | "Thanks for watching." | |

Tip: to reach 10 points quickly for the last shot, play the earlier rounds for real but record the final round
separately, then cut. Do not fake scores; just cut the boring middle rounds.

Backup footage: `docs/submission/dino-racer-gameplay.webm` is an automated capture (AI on autopilot, 1280 x 720,
no sound) made with `record_gameplay.cjs`. It is fine for B-roll but it has no human input or audio, so the main
video should be recorded by hand as above.

## Recording checklist

- [ ] OBS Studio: Settings, Video: base and output resolution 1920 x 1080, 60 fps. Output: recording format MP4 (or MKV and remux to MP4), encoder hardware (NVENC / QuickSync) if available, quality "high".
- [ ] Source: "Window Capture" of the browser (or "Display Capture" in full screen). Press F11 for full-screen browser so no tabs show.
- [ ] Audio: desktop audio on (the game's synthesised sound and music), microphone for the voice-over, check levels so the game is quieter than the voice.
- [ ] Use the production build (the live link, or `npm run build` then `npm run preview`), not `?debug`, so no fps box or tuning panel shows.
- [ ] Mute notifications: Windows Focus / Do Not Disturb on, close WhatsApp, Discord, email and chat apps.
- [ ] Laptop plugged in, high-performance power mode, other heavy apps closed (the game targets 60 fps).
- [ ] Gamepad connected and pressed once before recording (browsers only see a pad after a button press).
- [ ] Do a 20 second test recording, watch it back, check sound and that the mouse cursor is visible during the orbit shot.
- [ ] Trim the start and end, add the title and end cards, export MP4 1080p.
- [ ] Upload (unlisted YouTube or Google Drive, "anyone with the link"), then open the link in an incognito window.
