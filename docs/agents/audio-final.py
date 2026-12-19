import numpy as np, wave, os
SR=44100; OUT='D:/Unreal Engine/Projects/Dino_Overdrive/_art/audio/'
rng=np.random.default_rng(7)
def t(d): return np.arange(int(SR*d))/SR
def env(n,a=0.005,r=0.1,sus=1.0):
    e=np.ones(n)*sus; na=max(1,int(a*SR)); nr=max(1,int(r*SR)); e[:na]=np.linspace(0,sus,na); e[-nr:]*=np.linspace(1,0,nr); return e
def osc(f,d,kind='saw',vib=0):
    x=t(d); ph=2*np.pi*np.cumsum(np.full_like(x,1.0)*f*(1+vib*np.sin(2*np.pi*5*x)))/SR
    if kind=='sine': return np.sin(ph)
    if kind=='saw': return 2*((ph/(2*np.pi))%1)-1
    if kind=='sq': return np.sign(np.sin(ph))
    return 2*np.abs(2*((ph/(2*np.pi))%1)-1)-1
def lp(x,fc):
    a=np.exp(-2*np.pi*fc/SR); y=np.zeros_like(x); s=0
    for i in range(len(x)): s=(1-a)*x[i]+a*s; y[i]=s
    return y
def lpf(x,fc):  # fast one-pole via cumulative trick (block FFT)
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/(1+(f/fc)**4); return np.fft.irfft(X,len(x))
def hpf(x,fc):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1-1/(1+(f/fc)**4); return np.fft.irfft(X,len(x))
def mix(buf,x,at):
    i=int(at*SR); e=min(len(buf),i+len(x))
    if i<len(buf): buf[i:e]+=x[:e-i]
def save(name,x,vol=0.9):
    x=x/(np.max(np.abs(x))+1e-9)*vol; st=np.stack([x,x],1)
    w=wave.open(OUT+name+'.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype('<i2').tobytes()); w.close()
def kick(): d=0.3; f=np.linspace(150,45,int(SR*d)); return np.sin(2*np.pi*np.cumsum(f)/SR)*env(int(SR*d),0.001,0.25)
def snare(): d=0.22; n=rng.standard_normal(int(SR*d)); return (hpf(n,1500)*0.6+np.sin(2*np.pi*190*t(d))*0.4)*env(int(SR*d),0.001,0.2)
def hat(): d=0.05; return hpf(rng.standard_normal(int(SR*d)),7000)*env(int(SR*d),0.001,0.04)*0.5
NOTE={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def fr(n,o=4): return 440*2**((NOTE[n[0]]+(1 if '#' in n else 0)-9+12*(o-4))/12)
def music(name,bpm,bars,prog,lead,key_scale,bright=1.0):
    b=60/bpm; total=bars*4*b; buf=np.zeros(int(SR*(total+1.5)))
    for bar in range(bars):
        ch=prog[bar%len(prog)]; t0=bar*4*b
        root=ch[0]
        for k in range(4):  # drums
            mix(buf,kick()*0.9,t0+k*b)
            if k%2==1: mix(buf,snare()*0.55,t0+k*b)
            mix(buf,hat(),t0+k*b+b/2); mix(buf,hat()*0.6,t0+k*b)
        for k in range(8):  # bass
            mix(buf,lpf(osc(fr(root,2),b/2,'saw'),500)*env(int(SR*b/2),0.003,0.08)*0.5,t0+k*b/2)
        for n in ch:  # pad
            d=4*b; mix(buf,lpf(osc(fr(n,3),d,'saw',0.002),1800*bright)*env(int(SR*d),0.15,0.4)*0.10,t0)
        for k in range(16):  # arp lead
            n=lead[(bar*16+k*3)%len(lead)]; mix(buf,lpf(osc(fr(n[0],n[1]),b/4*1.6,'sq'),3500*bright)*env(int(SR*b/4*1.6),0.002,0.1)*0.11,t0+k*b/4)
    return buf
def loopfix(x,total):  # wrap tail onto head for seamless loop
    n=int(SR*total); y=x[:n].copy(); tail=x[n:]; y[:len(tail)]+=tail; return y
G=['G','B','D']; Dm=['D','F#','A']; Em=['E','G','B']; C=['C','E','G']
prog=[G,Dm,Em,C]
lead=[('G',5),('B',5),('D',6),('B',5),('A',5),('F#',5),('D',5),('E',5),('G',5),('B',5),('E',6),('D',6)]
x=music('race',140,16,prog,lead,None); save('MUS_race2',loopfix(x,16*4*60/140),0.8)
prog2=[C,G,['A','C','E'],['F','A','C']]; lead2=[('E',5),('G',5),('C',6),('G',5),('A',5),('E',5),('C',5),('D',5)]
x=music('menu',108,16,prog2,lead2,None,0.8); save('MUS_menu',loopfix(x,16*4*60/108),0.8)
# win fanfare
b=0.2; buf=np.zeros(int(SR*5))
for i,(n,o,d) in enumerate([('C',5,b),('E',5,b),('G',5,b),('C',6,b*2),('G',5,b),('C',6,b*4)]):
    s=sum(i2 for i2 in [0]); at=sum([0.2,0.2,0.2,0.4,0.2][:i])
    for dt,det in [(0,0),(0,0.004)]:
        mix(buf,lpf(osc(fr(n,o)*(1+det),d*1.5,'saw'),4000)*env(int(SR*d*1.5),0.005,0.2)*0.3,at)
for k,at in enumerate([0,0.4,0.8,1.2]): mix(buf,kick(),at)
mix(buf,hpf(rng.standard_normal(int(SR*1.5)),3000)*env(int(SR*1.5),0.5,1.0)*0.2,1.2)
save('MUS_win',buf)
# SFX
def sfx(name,x,vol=0.9): save('SFX2_'+name,x,vol)
d=1.6; n=rng.standard_normal(int(SR*d)); e=lpf(n,900)*env(int(SR*d),0.002,1.4)**1.5; sub=np.sin(2*np.pi*np.cumsum(np.linspace(90,28,int(SR*d)))/SR)*env(int(SR*d),0.002,1.2); crack=hpf(n,2500)*env(int(SR*d),0.001,0.18); sfx('explosion',e*1.0+sub*0.9+crack*0.5)
d=0.25; sfx('bump',np.sin(2*np.pi*np.cumsum(np.linspace(140,55,int(SR*d)))/SR)*env(int(SR*d),0.001,0.2)+lpf(rng.standard_normal(int(SR*d)),700)*env(int(SR*d),0.001,0.1)*0.6)
d=0.5; nn=rng.standard_normal(int(SR*d)); f=np.linspace(400,3500,int(SR*d)); sfx('swipe',lpf(nn,2500)*np.sin(np.pi*np.linspace(0,1,int(SR*d)))**1.5*np.sin(2*np.pi*np.cumsum(f)/SR*0+0)+hpf(nn,800)*np.sin(np.pi*np.linspace(0,1,int(SR*d)))**1.5*0.7)
d=0.9; f=np.linspace(300,2500,int(SR*d)); nn=rng.standard_normal(int(SR*d)); sfx('boost',hpf(nn,600)*np.linspace(0.1,1,int(SR*d))**2*env(int(SR*d),0.01,0.2)*0.6+0.4*np.sin(2*np.pi*np.cumsum(f)/SR)*env(int(SR*d),0.01,0.3))
d=1.1; f0=np.linspace(130,70,int(SR*d)); g=np.zeros(int(SR*d))
for h,a in [(1,1),(2,0.7),(3,0.9),(4,0.5),(6,0.4)]: g+=a*np.sin(2*np.pi*np.cumsum(f0*h*(1+0.03*np.sin(2*np.pi*22*t(d))))/SR)
sfx('roar',(g*0.5+lpf(rng.standard_normal(int(SR*d)),1800)*0.7)*env(int(SR*d),0.04,0.6))
d=0.7; nn=rng.standard_normal(int(SR*d)); sfx('splash',lpf(nn,3000)*env(int(SR*d),0.003,0.6)*np.linspace(1,0.2,int(SR*d))+hpf(nn,5000)*env(int(SR*d),0.001,0.15)*0.5)
d=0.18; sfx('hit',np.sin(2*np.pi*np.cumsum(np.linspace(300,90,int(SR*d)))/SR)*env(int(SR*d),0.001,0.15)+hpf(rng.standard_normal(int(SR*d)),2000)*env(int(SR*d),0.001,0.06)*0.6)
d=0.35; sfx('shove',lpf(rng.standard_normal(int(SR*d)),1400)*env(int(SR*d),0.01,0.3)+np.sin(2*np.pi*np.cumsum(np.linspace(180,80,int(SR*d)))/SR)*env(int(SR*d),0.002,0.3)*0.7)
print(sorted(os.listdir(OUT)))
