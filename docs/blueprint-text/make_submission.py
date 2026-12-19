import os, shutil, subprocess, json
R='D:/Unreal Engine/Projects/Dino_Overdrive/'
SRC=R+'Dino_overdrive'; DST=R+'Submission'
if os.path.exists(DST): shutil.rmtree(DST)
os.makedirs(DST+'/Concept')
subprocess.run(['robocopy',SRC,DST+'/Dino_overdrive','/MIR','/XD','Saved','Intermediate','DerivedDataCache','.vs','Binaries','/XF','*.png','/NFL','/NDL','/NJH','/NJS'],capture_output=True)
n=0
for p in json.load(open(R+'_dsl/unused.json')):
    base=DST+'/Dino_overdrive/Content/'+p[len('/Game/'):]
    for e in ('.uasset','.umap','.uexp','.ubulk','.uptnl'):
        if os.path.exists(base+e):
            t=DST+'/_unused_assets/Content/'+p[len('/Game/'):]+e
            os.makedirs(os.path.dirname(t),exist_ok=True); shutil.move(base+e,t); n+=1
for root,d,f in os.walk(DST+'/Dino_overdrive/Content',topdown=False):
    if not os.listdir(root):
        try: os.rmdir(root)
        except Exception: pass
for ini in ['DefaultEngine.ini']:
    f=DST+'/Dino_overdrive/Config/'+ini
    L=[l for l in open(f,encoding='utf-8').read().split('\n') if 'SecurityToken' not in l]
    open(f,'w',encoding='utf-8').write('\n'.join(L))
g=DST+'/Dino_overdrive/Config/DefaultGame.ini'
open(g,'a',encoding='utf-8').write('''
[/Script/UnrealEd.ProjectPackagingSettings]
+DirectoriesToAlwaysStageAsNonUFS=(Path="Movies")
+MapsToCook=(FilePath="/Game/DinoRacer/Frontend/Maps/L_Frontend")
+MapsToCook=(FilePath="/Game/DinoRacer/Frontend/Maps/L_Podium")
+MapsToCook=(FilePath="/Game/DinoRacer/Gameplay/Maps/L_Race_Volcano")
+MapsToCook=(FilePath="/Game/DinoRacer/Gameplay/Maps/L_Race_Jungle")
+MapsToCook=(FilePath="/Game/DinoRacer/Gameplay/Maps/L_Race_Canyon")
+MapsToCook=(FilePath="/Game/DinoRacer/Concept/L_Concept")
''')
M=R+'media/'
for f in ['dino-mesh-concept.mp4','original-concept.mp4','Pteranodon_3D_concept_model_a0be039a.jpg','Triceratops_3D_model_turnaround_883792f1.jpg','Velociraptor_3D_concept_model_255b3210.jpg','Pteranodon_character_in_racing_game_407fa633.jpg']:
    shutil.copy(M+f,DST+'/Concept/'+f)
shutil.copytree(M+'music',DST+'/Concept/music')
for f in ['PROJECT-GUIDE.md','BUILD.md']: shutil.copy(R+'dino-racer-src/docs/'+f,DST+'/'+f)
tot=sum(os.path.getsize(os.path.join(a,b)) for a,_,c in os.walk(DST) for b in c)
print(n,'unused files moved to _unused_assets; submission size',round(tot/1e9,2),'GB')
