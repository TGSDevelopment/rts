"""Render Blackwake's instrumental arrangements from the CC0 VSCO 2 CE library.
Optional developer tool, independent of the game build. See docs/AUDIO.md.
"""
import sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
from urllib.parse import quote

source = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/"
samples = Path(".preview/ensemble")
dest = Path(".preview/legacy-score")
library = {
    "flute": ("Woodwinds/Flute/susvib/LDFlute_susvib_{}_v1_1.wav", "C3 E3 A3 C4 E4 A4 C5"),
    "fiddle": ("Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_{}_p.wav", "G3 A3 C4 E4 G4 A4 C5 E5"),
    "harp": ("Strings/Harp/KSHarp_{}_mf.wav", "F2 A2 C3 E3 G3 B3 D4 F4 A4 C5"),
    "cello": ("Strings/Cello Section/susvib/susvib_{}_v1_1.wav", "C1 F2 A2 D2 C3 E3"),
    "pluck": ("Strings/Cello Section/pizzT/pizzT_{}_v2_RR1.wav", "C1 F2 A2 D2 C3 E3"),
    "bow": ("Strings/Violin Section/Spic/VlnEns_Spic_{}_v2_rr1.wav","A2 D3 A3 C4"),
    "horn": ("Brass/F Horn/sus/MOHorn_sus_{}_v2_1.wav", "G1 D2 F2 A2 C3"),
    "drum": ("Percussion/BDrumNewhit_v4_rr1_Sum.wav","hit"),
    "snare": ("Percussion/Snare2-HitSN_v3_rr1_Sum.wav","hit"),
    "frame": ("Percussion/Snare2-HitNS_v3_rr1_Sum.wav","hit"),
    "jingle": ("Percussion/Tamb1-Shake_v1_rr1_Sum.wav","hit"),
    "timp": ("Percussion/Timpani/Timpani3_Hit_v3_rr1_Sum.wav","hit"),
}
files = [(inst, key, fmt.format(key)) for inst,(fmt,keys) in library.items() for key in keys.split()]

def fetch(item):
    inst,key,name = item
    path = samples / f"{inst}-{key}.wav"
    if not path.exists():
        with urlopen(source + quote(name),timeout=45) as r:
            data = r.read()
        if not data.startswith(b"RIFF"):
            raise ValueError(name)
        path.write_bytes(data)

if "--fetch-samples" in sys.argv:
    samples.mkdir(exist_ok=True,parents=True)
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, files))
    print(len(files),"sample files ready")
    sys.exit()

import re
import numpy as np
import soundfile as sf
from scipy import signal
from functools import lru_cache

RATE = 44100
notes = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
bank = {}
pans = dict(fiddle=-.19, harp=.32, cello=-.26, flute=.16, bow=-.37, horn=.22,
            pluck=.09, drum=0, snare=.12, jingle=-.46, frame=-.2, timp=.08)

# VSCO uses two octave naming conventions. Tune to concert C4 = MIDI 60.
for inst,key,_ in files:
    pitch = 0 if key=="hit" else notes[key[0]] + (int(key[1]) + (1 if inst in ("harp","fiddle") else 2))*12
    bank.setdefault(inst,{})[pitch] = samples / f"{inst}-{key}.wav"

@lru_cache(None)
def voice(inst,pitch):
    source = min(bank[inst],key=lambda p:abs(p-pitch))
    data,rate = sf.read(bank[inst][source],dtype="float32",always_2d=True,frames=44100*6)
    data = data.mean(axis=1)
    start = max(0,np.argmax(abs(data)>.03*max(abs(data))) - int(rate*.009))
    x = data[start:]
    speed = rate/RATE * 2**((pitch-source)/12)
    x = np.interp(np.arange(0,len(x)-1,speed),np.arange(len(x)),x)
    # Normalize the loudest 80 ms of each instrument.
    n = 3528
    level = np.max(np.mean(x[:len(x)//n*n].reshape(-1,n)**2,axis=1))**.5
    return (x / level).astype("float32")

# Melodies are in eighths, capitals in octave 4. Lowercase is the octave above.
# Each chord lasts a dotted quarter in compound time, a quarter in simple time.
def line(score):
    for accidental,name,low,length in re.findall(r"([_^]?)([A-Ga-gz])(,?)([0-9.]*)",score):
        pitch = 0 if name=="z" else 60+notes[name.upper()] + 12*(name.islower()-bool(low)) + {"_":-1,"^":1,"":0}[accidental]
        yield pitch,float(length or 1)

chords = {
    "d":(38,53,57,62), "a":(45,52,57,60), "A":(45,52,57,61),
    "g":(43,50,55,58), "G":(43,50,55,59), "F":(41,53,57,60),
    "B":(46,53,58,62), "C":(48,52,55,60), "e":(40,52,55,59),
    "D":(38,54,57,62), "E":(40,52,56,59),
}

def mix(name,bpm,meter,phrases,sections):
    random = np.random.default_rng(953)
    pulse = 60/bpm
    unit = pulse/meter
    total = sum(len(phrases[id][0]) for id,_,_,_ in sections)
    out = np.zeros((int(RATE*((total+7)*pulse+5)),2),dtype="float32")

    def play(inst,pitch,beat,length,vol,delay=0):
        if not pitch and inst not in ("drum","frame","snare","jingle","timp"):
            return
        t = max(0,int(RATE*(beat*pulse + delay + random.uniform(-.011,.011)+.1)))
        sustain = inst in ("horn","cello","flute","fiddle")
        tail = .1 if sustain else .24
        size = int((length*pulse+tail)*RATE)
        wave = voice(inst,pitch)[:size].copy()
        attack = min(len(wave),int(RATE*(.016 if sustain else .003)))
        wave[:attack] *= np.linspace(0,1,attack)
        release = min(len(wave),int(RATE*tail))
        wave[-release:] *= np.cos(np.linspace(0,np.pi/2,release))**2
        amp = vol*random.uniform(.87,1.08)
        pan = pans[inst]
        out[t:t+len(wave)] += wave[:,None]*np.array([amp*(1-pan),amp*(1+pan)])

    def accompaniment(harmony,pos,energy):
        for j,symbol in enumerate(harmony):
            t = pos+j
            bass,lo,mid,hi = chords[symbol]
            if j%2==0:
                play("cello",bass,t,1.92 if harmony[j:j+2]==symbol*2 else .93,.23+energy*.04)
                if energy>=2:
                    play("drum",0,t,1.8,.31 if j%4 else .48)
                if energy>=3 and j%4==0:
                    play("horn",lo,t,1.68,.22)
            elif energy:
                play("pluck",bass+12,t,.62,.29)
                play("frame" if energy<3 else "snare",0,t,.64,.13 if energy==1 else .23)
            if energy>=2:
                play("jingle",0,t+.5,.5,.07)
                if j%4==3:
                    play("frame",0,t+.72,.4,.11)
            if energy>=3:
                for k,p in enumerate([mid,hi]):
                    play("bow",p,t+k*.5,.47,.24)
                if j%8==7:
                    play("drum",0,t+.51,1,.36)
            pattern=[lo,mid,hi] if meter==3 else [mid,hi]
            for k,p in enumerate(pattern if j%2==0 else pattern[::-1]):
                play("harp",p+12,t+k/meter,.94,.21 if k else .32)
            play("harp",bass+12,t,.95,.31)

    tonic = phrases[sections[0][0]][0][0]
    accompaniment(tonic*4,0,0)
    pos=4
    for key,lead,energy,transpose in sections:
        harmony,melody = phrases[key]
        accompaniment(harmony,pos,energy)
        count=0
        for pitch,duration in line(melody):
            beat = pos+count/meter
            if pitch:
                play(lead,pitch+transpose,beat,duration/meter*.91,.65 if lead!="harp" else .84)
                if energy>=2 and (duration>=2 or energy>=3):
                    other="flute" if lead!="flute" else "fiddle"
                    play(other,pitch+(12 if pitch<=69 and other=="flute" else 0),beat,duration/meter*.85,.22,.02)
            count+=duration
        assert count==len(harmony)*meter,(name,key,count,len(harmony)*meter)
        pos+=len(harmony)
    bass,*tones=chords[tonic]
    play("cello",bass,pos,3,.36)
    for j,p in enumerate(tones):
        play("harp",p+12,pos+.11*j,4,.55)
    play("flute",bass+24,pos,2,.34)
    play("drum",0,pos,2,.32)
    # Short stereo reflections and a diffuse wooden hall tail.
    out=out[:int(RATE*(pos*pulse+4.5))]
    for side in range(2):
        t=np.arange(int(RATE*1.6))/RATE
        ir=random.normal(size=len(t))*np.exp(-4.6*t)*(t>.027)
        ir=signal.sosfilt(signal.butter(2,4600,fs=RATE,output="sos"),ir)
        ir*=.39/np.linalg.norm(ir)
        out[:,side]+=signal.fftconvolve(out[:,side],ir,mode="full")[:len(out)]
    out=signal.sosfilt(signal.butter(2,38,fs=RATE,btype="highpass",output="sos"),out,axis=0)
    out=.89*np.tanh(out*(.17/np.sqrt(np.mean(out**2))))
    out[-RATE:] *= np.linspace(1,0,RATE)[:,None]
    dest.mkdir(parents=True,exist_ok=True)
    sf.write(dest/f"{name}.mp3",out,RATE,compression_level=.57)
    print(name,round(len(out)/RATE,1),"seconds",flush=True)

# All parts, accompaniment, dynamics and orchestration are local arrangements.
# Traditional tune references are listed in docs/AUDIO.md.
def render():
    jig = {
        "A":("daFgdadd","ded ede fef efg agf ede d5 A"),
        "B":("aaaaddddaaagdadd","ecA ecA ecA ecA afd afd afd afd ecA ecA ecA efg agf ede d5 A"),
    }
    mix("black-nag",100,3,jig,[
        ("A","harp",0,0),("A","fiddle",1,-12),("B","flute",1,0),
        ("B","fiddle",2,0),("A","flute",1,0),("A","fiddle",2,0),
        ("B","harp",1,0),("B","fiddle",2,0),("A","flute",1,0),
    ])
    sailor = {
        "A":("ddddCCCCddddCadd","A0.5A0.5A0.5A0.5 A0.5A0.5A F D F A | G0.5G0.5G0.5G0.5 G0.5G0.5G E C E G | A0.5A0.5A0.5A0.5 A0.5A0.5A B c d2 | c A G E D3 z"),
        "B":("ddFdCCCCddFgCadd","A3 A F D F A | G3 G E C E G | A3 A B c d2 | c A G E D3 z")
    }
    mix("drunken-sailor",109,2,sailor,[
        ("B","harp",1,0),("A","fiddle",1,0),("B","flute",2,0),
        ("A","flute",1,0),("B","fiddle",2,0),("A","fiddle",2,0),
        ("B","flute",2,0),("B","fiddle",1,0),
    ])
    # Greensleeves in A minor.
    air = {
        "A":("aaGGaaEEaaGGaEaa","c2d e1.5^f0.5e | d2B G1.5A0.5B | c2A A1.5^G0.5A | B2^G E2A | c2d e1.5^f0.5e | d2B G1.5A0.5B | c1.5B0.5A ^G1.5^F0.5^G | A5 A"),
        "B":("CCGGaaEECCGGaEaa","g3 g1.5^f0.5e | d2B G1.5A0.5B | c2A A1.5^G0.5A | B2^G E3 | g3 g1.5^f0.5e | d2B G1.5A0.5B | c1.5B0.5A ^G1.5^F0.5^G | A5 z")
    }
    mix("greensleeves",72,3,air,[
        ("A","harp",0,0),("A","flute",0,0),("B","fiddle",1,0),
        ("A","fiddle",0,0),("B","flute",1,0),("B","harp",0,0),
    ])
    blow = {
        "A":("GGGGGCDDGDCDGGDG","ded BGB ded B2G | d3 e3 cBc A3 | D^FA cBA c2d e3 | ddd d2c BAB G3"),
        "B":("GGGGGCDDGDCDGGDG","d2d BGB d2d B2G | d3 e3 cBc A3 | D^FA cBA c2d e3 | d2d d2c BAB G3")
    }
    mix("blow-the-man-down",92,3,blow,[
        ("A","flute",0,0),("B","fiddle",1,0),("A","harp",1,0),
        ("B","flute",2,0),("A","fiddle",2,0),("B","flute",1,0),
    ])
    battle = {
        "A":("ddddBBggddFFAAAd","D2 A, D F2 G A | _B2 G2 D2 F G | A2 d c A2 F2 | ^C D E2 A,2 D2"),
        "B":("FFCCggddBBFFAAAd","c2 A c G2 E C | _B2 A G F E D2 | _B2 d2 c A F2 | E ^C A,2 ^C2 D2"),
        "C":("ddggBBAAddFFCCAd","D3 F G A _B2 | F3 D ^C D E2 | A3 d c A F2 | G2 E2 ^C2 D2")
    }
    mix("narrows",114,2,battle,[
        ("A","horn",1,0),("A","fiddle",3,0),("B","fiddle",3,0),
        ("C","horn",2,0),("C","flute",2,0),("A","fiddle",3,0),
        ("B","fiddle",3,0),("C","horn",3,0),("A","fiddle",3,0),
    ])

if __name__=="__main__":
    render()
