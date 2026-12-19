# Dino Overdrive

A 3D party racing game for one to four players, made in Unreal Engine 5.9 with Blueprints for CSC317 Computer Graphics. Players build the track a few pieces at a time, then race dinosaurs on it. The first player to reach the target score wins.

## Team

| Member | ID | Main contribution |
|---|---|---|
| Moaz Hassan El-Garawany | 320240032 | Gameplay mechanics and weapons |
| Youssef Maged | 320240134 | Dinosaurs, player movement and controls |
| Adham Ahmed Atia | 320240123 | Environment, maps and racing parts |

## Run the game

1. Install Unreal Engine 5.9 on a Windows PC with a DirectX 12 graphics card.
2. Open `unreal/Dino_overdrive/Dino_overdrive.uproject`.
3. Open the map `Content/DinoRacer/Frontend/Maps/L_Frontend`.
4. Press **Play**, then **Q** to start.

The Fab scenery packs are not included because of their licences and size. `docs/SOURCE-README.md` lists them. Without them the race maps open with missing scenery.

## Controls

| Player | Move | Shove / confirm | Use weapon |
|---|---|---|---|
| Keyboard 1 | W A S D | Q | E |
| Keyboard 2 | Arrow keys | Right Shift | Right Ctrl |
| Keyboard 3 | I J K L | U | O |
| Keyboard 4 | Numpad 8 4 5 6 | Numpad 7 | Numpad 9 |
| Gamepad (not tested on hardware) | Stick and triggers | A | X |

On the dino selection screen: **M** map, **R** target score, **T** number of AI racers, **G** walls. **Esc** returns to the menu during a match.

## Where things are

| Path | Content |
|---|---|
| `unreal/Dino_overdrive/Content/DinoRacer/Gameplay` | Rounds, weapons, racer, cameras and race display |
| `unreal/Dino_overdrive/Content/DinoRacer/Dinos` | Dinosaur meshes, materials and animation |
| `unreal/Dino_overdrive/Content/DinoRacer/World` | Track builder, hazards, worlds and effects |
| `docs/blueprint-text` | Blueprint logic as readable text |
| `CREDITS.md` | Third-party content and licences |
| `src`, `public` | The earlier web version of the game |
