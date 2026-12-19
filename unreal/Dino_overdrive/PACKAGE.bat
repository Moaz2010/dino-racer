@echo off
rem Packages Dino Overdrive for Windows. Close the Unreal editor first.
rem Needs Visual Studio 2022 (C++ game development workload) + Windows 11 SDK.
rem Edit ENGINE if UE 5.9 is installed elsewhere.
set ENGINE=D:\Unreal Engine\UE_5.9
set PROJ=%~dp0Dino_overdrive.uproject
set OUT=%~dp0..\Build
call "%ENGINE%\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun -project="%PROJ%" -noP4 -platform=Win64 -clientconfig=Development -cook -build -stage -pak -archive -archivedirectory="%OUT%" -unattended -map="/Game/DinoRacer/Frontend/Maps/L_Frontend+/Game/DinoRacer/Frontend/Maps/L_Podium+/Game/DinoRacer/Gameplay/Maps/L_Race_Volcano+/Game/DinoRacer/Gameplay/Maps/L_Race_Jungle+/Game/DinoRacer/Gameplay/Maps/L_Race_Canyon+/Game/DinoRacer/Concept/L_Concept"
echo Done. The game is in %OUT%\Windows
pause
