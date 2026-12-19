import re,sys
src=sys.argv[1]; s=open(src,encoding='utf-8').read()
s=re.sub(r'PAWN\.(\w+)', r'`/Game/DinoRacer/Gameplay/BP_DinoPawn.\1`', s)
s=re.sub(r'CAMF\.(\w+)', r'`/Game/DinoRacer/Gameplay/BP_LeaderCamera.\1`', s)
s=re.sub(r'\bRULES\b', '(break `/Game/DinoRacer/Data/S_Rules.S_Rules` (`self.R`))', s)
s=re.sub(r'\bHAND\b', '(break `/Game/DinoRacer/Data/S_Handling.S_Handling` (`self.H`))', s)
open(src.replace('.src','.dsl'),'w',encoding='utf-8').write(s)
