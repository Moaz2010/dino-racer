# Original synthesized race music loop (our own, no downloads): 128 bpm, Am F C G, 16 bars.
import sys, wave, numpy as np
SR=44100; BPM=128; beat=60/BPM; bars=16; N=int(bars*4*beat*SR)
buf=np.zeros(N)
def hz(m): return 440*2**((m-69)/12)
def add(sig,t0):
    i=int(t0*SR); n=min(len(sig),N-i)
    if n>0: buf[i:i+n]+=sig[:n]
def tone(f,d,vol,kind='saw'):
    n=int(d*SR); t=np.arange(n)/SR
    if kind=='saw': w=2*((t*f)%1)-1
    elif kind=='sq': w=np.sign(np.sin(2*np.pi*f*t))
    else: w=np.sin(2*np.pi*f*t)
    e=np.minimum(t/0.005,1)*np.exp(-t/(d*0.45))
    return w*e*vol
def kick(vol=0.9):
    n=int(0.22*SR); t=np.arange(n)/SR
    f=50+110*np.exp(-t*28); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*14)*vol
rng=np.random.default_rng(3)
def hat(vol=0.18):
    n=int(0.05*SR); t=np.arange(n)/SR; return rng.standard_normal(n)*np.exp(-t*90)*vol
def snare(vol=0.4):
    n=int(0.16*SR); t=np.arange(n)/SR; return (rng.standard_normal(n)*0.7+np.sin(2*np.pi*190*t)*0.5)*np.exp(-t*24)*vol
chords=[(57,60,64),(53,57,60),(48,52,55),(55,59,62)]  # Am F C G
roots=[45,41,36,43]
for b in range(bars):
    c=chords[(b//1)%4]; r=roots[b%4]; t0=b*4*beat
    for s in range(16):
        ts=t0+s*beat/4
        if s%4==0: add(kick(),ts)
        if s%4==2: add(hat(),ts)
        if s in (4,12): add(snare(),ts)
        if s%2==0: add(tone(hz(r+(12 if s%8==6 else 0)),beat/2.2,0.30,'saw'),ts)
        arp=c[(s//2)%3]+12*((s//6)%2)
        add(tone(hz(arp+12),beat/3,0.11,'sq'),ts)
    if b>=4:
        for k,n in enumerate((c[0]+12,c[1]+12,c[2]+12)): add(tone(hz(n),4*beat*0.95,0.07,'sin'),t0)
    if b>=8 and b%2==0:
        for s in range(8): add(tone(hz(c[(s%3)]+24),beat/2.2,0.09,'sq'),t0+s*beat/2)
buf=np.tanh(buf*1.3)
buf/=max(1e-6,np.abs(buf).max()); buf*=0.8
fade=int(0.01*SR); buf[:fade]*=np.linspace(0,1,fade); buf[-fade:]*=np.linspace(1,0,fade)
with wave.open(sys.argv[1],'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf*32767).astype(np.int16).tobytes())
print(len(buf)/SR,'s')
