// Sound is synthesized in the browser. All scheduling uses the audio clock.
const rnd = (a, b) => a + Math.random() * (b - a);
const unit = n => Math.min(1, Math.max(0, n));
const side = () => (Math.random() < .5 ? -1 : 1) * rnd(.4, .95);

// Render the irregular sounds once at their useful bandwidth. The same samples
// are reused with small changes of pitch and intensity on later breaths or steps.
const sampleRate = 24000;
const tau = Math.PI*2;
const {sin,cos,exp,tanh} = Math;
const ease = x => (x=unit(x),x*x*(3-2*x));
const noise = () => Math.random()*2-1;

// Resonator with a movable centre and a constant bandwidth. The cascaded
// glottis and formant model below uses the same input for each mouth resonance.
function resonance(bw) {
  const r=exp(-Math.PI*bw/sampleRate), r2=r*r;
  let a=0,b=0,z=0,zz=0;
  return (input,hz)=>{
    const y=(1-r)*(input-zz)+2*r*cos(tau*hz/sampleRate)*a-r2*b;
    b=a;a=y;zz=z;z=input;
    return y;
  };
}
function render(ctx,seconds,wave,drive=1) {
  const audio=ctx.createBuffer(1,Math.ceil(sampleRate*seconds),sampleRate);
  const data=audio.getChannelData(0);
  let dc=0;
  for(let i=0;i<data.length;i++){
    const t=i/sampleRate,u=i/data.length,x=wave(t,u,i);
    dc+=(x-dc)*.006;
    data[i]=tanh((x-dc)*drive)*ease(t*350)*ease((seconds-t)*95);
  }
  return audio;
}
function folds(jitter,rough) {
  let phase=0,amp=1,bend=1,alt=1;
  return hz=>{
    phase+=hz*bend/sampleRate;
    if(phase>=1) {
      phase-=1;alt=-alt;
      bend=1+noise()*jitter;amp=(1+noise()*jitter)*(1+rough*alt);
    }
    return amp*(phase<.41?.44*sin(phase*7.6624):phase<.59?-sin((phase-.41)*17.4533):0);
  };
}

function breathClip(ctx,inhale,variant,effort) {
  const chest=resonance(110),jaw=resonance(245),tongue=resonance(330);
  const lips=resonance(560),air=resonance(840),larynx=folds(.067,.22);
  const throat=resonance(78);
  // Quiet, partly nasal airflow gives way to a voiced, open-mouth gasp.
  // In the last register the glottis briefly closes, then catches again.
  const hard=effort===2;
  const duration=(inhale?[.774,.409,.379]:[.928,.527,.451])[effort];
  let flutter=0,waver=0;
  return render(ctx,duration,(t,u)=>{
    flutter+=.014*(noise()-flutter);
    waver+=.002*(noise()-waver);
    const open=ease(u*(effort?5.3:3.6))*ease((1-u)*1.44);
    const catchAt=inhale?.31+.14*variant:.19+.12*variant;
    const choke=hard?1-.79*exp(-((u-catchAt)**2)/.003):1;
    const airPressure=inhale
      ?ease(u*6.4)*ease((1-u)*3.75)*(.66+.4*u)
      :ease(u*(effort?11:5))*ease((1-u)*(effort?1.37:1.7));
    const pitch=(inhale?135+40*u:150-52*u)+effort*16+variant*7+6*sin(t*48)+waver*190;
    const voice=inhale?.042+.17*effort:.17+.34*effort;
    const strained=larynx(pitch)*voice*ease(u*14)*ease((.76-u)*2.3);
    const stream=noise()*(.64+.5*open)*(1+flutter*.86+waver*1.8)+strained;
    const low=chest(stream,305+93*open);
    const middle=jaw(stream,(inhale?417:355)+open*((inhale?194:145)+effort*119)+26*variant);
    const high=tongue(stream,(inhale?1480:1250)+open*160);
    const hiss=lips(stream,2170+490*u+110*variant);
    const fine=air(stream,3150+970*u);
    const voiced=throat(strained,pitch*2+.5)*(inhale?.31:.52)+strained*.25;
    return choke*airPressure*(1+.07*sin(t*79)+.035*sin(121*t))*
      (low*.71+middle*1.58+high*(inhale?1.12:.76)+hiss*(inhale?.44:.26)+fine*.127+voiced);
  },2.17-.12*effort);
}

// Beyond the heavier pursuer's footsteps, the crawler has two high, broken
// registers: claws skipping over plaster and a whistling, rattling intake.
function clawClip(ctx,variant) {
  const nail=resonance(138), rasp=resonance(514), plaster=resonance(690);
  const foot=resonance(145), friction=resonance(61);
  let next=0,grain=0,decay=0;
  return render(ctx,variant?.245:.176,(t,u)=>{
    const drag=ease((u-.05)*9)*ease((1-u)*1.6);
    if(--next<0){
      next=Math.floor(rnd(20,130)*(1+u));
      grain=rnd(.14,1);
      decay=rnd(.92,.99);
    }
    grain*=decay;
    const contact=exp(-t*80)+.6*exp(-Math.abs(t-.027)*190);
    const x=noise()*(contact*2+(.19+grain)*drag);
    const a=nail(x,2370-870*drag+variant*275);
    const grit=rasp(x,3690-1310*u)+plaster(x,5220)*.4;
    const scratch=friction(x,934+430*drag+95*sin(36*t));
    return foot(x,315)*1.7+a*.81+scratch*1.3+grit*.67;
  },3.3);
}

function rattleClip(ctx,dying) {
  const rasp=folds(.17,.49),whine=folds(.054,.19);
  const throat=resonance(117),tongue=resonance(182), teeth=resonance(590);
  const hiss=resonance(1370), high=resonance(319);
  let trills=0;
  return render(ctx,dying?.954:.816,(t,u)=>{
    const curve=ease(u*4.1)*ease((1-u)*1.69);
    const shape=dying?1-ease(u*1.23):.32+.62*curve+.09*sin(15*t);
    trills+=tau*(9+16*shape+3*sin(25*t))/sampleRate;
    const rattle=.66+.34*(.5+.5*sin(trills))**3;
    const f=(143+236*shape)*(1+.039*sin(t*61)+.028*cos(t*29));
    const call=(rasp(f*.64)+.52*whine(f*1.88))*rattle+noise()*.26;
    const voice=throat(call,290+458*shape)+tongue(call,875+843*shape);
    const air=noise()*(.21+.72*shape)*(.59+rattle*.57);
    const sibilance=teeth(air,2150+1100*shape)+.44*hiss(air,4430+f);
    const squeal=high(call,1690+1310*shape)*.71;
    return ease(u*17)*ease((1-u)*2.42)*
      (voice+squeal+(dying?.29:.72)*sibilance+.29*call);
  },2.15);
}

function howlClip(ctx,lunging) {
  const low=folds(.16,.6),high=folds(.095,.26),ragged=folds(.28,.7);
  const body=resonance(56),neck=resonance(80),jaw=resonance(159),mouth=resonance(111);
  const teeth=resonance(255),fry=resonance(435),aspiration=resonance(500);
  const duration=lunging?.92:1.29;
  let quiver=0;
  return render(ctx,duration,(t,u)=>{
    const attack=lunging?.075:.19;
    const gape=ease(u/attack)*ease((1-u)/.53);
    quiver+=.002*(noise()-quiver);
    const pitch=(.66+.76*gape-.37*u)*(1+.027*sin(t*27)+.44*quiver);
    const pressure=ease(u/(attack*.9))*ease((1-u)/.4)*(.94+.051*sin(t*16)+.43*quiver);
    const bass=low((lunging?82:68)*pitch);
    const rasp=ragged((lunging?130:102)*pitch);
    const wail=high((lunging?212:249)*pitch*(1+.078*sin(8*t)))*gape;
    const throat=bass+.64*rasp+.35*wail+.29*noise();
    const turbulent=tanh((.86+.76*gape)*throat);
    const foundation=body(bass,92+49*gape)+neck(turbulent,198+77*gape);
    const voice=jaw(turbulent,333+326*gape)*1.24+mouth(turbulent+.46*wail,629+464*gape)*.97;
    const snarl=teeth(turbulent+.29*wail,1284+537*gape)*.54+fry(turbulent,2590+380*gape)*.39;
    const grit=aspiration(noise(),2090-1336*u)*.35*(1+.72*quiver);
    return pressure*(.71*foundation+voice+snarl+grit);
  },1.55);
}

function floorClip(ctx,n) {
  const length=[.44,.59,.72,.36][n];
  const pitch=[211,324,181,268][n];
  const body=resonance(38),grain=resonance(45),overtone=resonance(100),hiss=resonance(300);
  let slip=0,pressure=0,impulse=0;
  return render(ctx,length,(t,u)=>{
    const load=ease(u*6)*ease((1-u)*1.8);
    const speed=.6+.46*load+.15*sin(22*t);
    if(--slip<0) {
      // Dry stick/slip in a loaded joint, with tiny gaps that interrupt the squeak.
      slip=sampleRate*rnd(.003,.024)/speed;
      pressure=rnd(.27,1.3);impulse=1;
    }
    impulse*=.94;
    const excitation=(.12+impulse*2.3)*noise()*pressure;
    const f=pitch*(1+.63*load+.19*u+.026*sin(31*t));
    const squeak=body(excitation,f)+.64*grain(excitation,2.212*f)+.34*overtone(excitation,3.13*f);
    const crack=hiss(excitation,1980)*.13;
    return load*(squeak+crack);
  },6.7);
}

function biteClip(ctx,chew) {
  const pop=resonance(180),snap=resonance(548),crackle=resonance(620);
  const throat=resonance(152),grind=resonance(396);
  let left=0,burst=0,pitch=0,rate=0,step=0;
  return render(ctx,chew?.48:.57,(t,u)=>{
    if(--left<0){
      left=sampleRate*rnd(.003,.032);
      burst=rnd(.21,1);
      pitch=rnd(200,1150);rate=rnd(.994,1.002);
      step=rnd(.938,.995);
    }
    pitch*=rate;burst*=step;
    const x=noise();
    const pressure=ease((1-u)*1.32)*(.55+.41*sin(33*t+.9)+.15*sin(166*t));
    const wet=pop(x*burst,pitch)+throat(x,365+117*cos(t*31))*.49;
    const grindNoise=grind(x,930+600*sin(t*27))*.21;
    const shards=(snap(x,1690)+.44*crackle(x,3970))*burst;
    return (wet+grindNoise)*pressure+(chew?.35:1.28)*shards*exp(-u*5.8);
  },5.4);
}
function bulbClip(ctx) {
  const hiss=resonance(760),spark=resonance(1580);
  let start=0;
  return render(ctx,.51,(t,u)=>{
    const live=t<.073||t>.116&&t<.168||t>.222&&t<.32;
    start+=(+live-start)*.045;
    const a=tau*t*100;
    const buzz=tanh(2.7*sin(a))+.38*sin(a*3)+.26*sin(a*7);
    const spike=Math.pow(Math.abs(sin(a*.5)),24);
    return (.19*buzz+(.27+spike)*hiss(noise(),2400)+.21*spark(noise(),5100))*start*ease((1-u)*1.35);
  },1.14);
}

// The two visitors on the staircase have different vocal tracts. The tall
// figure sustains a strained, sliding vowel. The smaller mouths catch, then
// split into two pitches, with a little air escaping between the teeth.
function stairVoice(ctx,small) {
  const cord=folds(small?.073:.034,small?.29:.14);
  const rasp=folds(.142,.45), edge=folds(.032,.15);
  const chest=resonance(80),jaw=resonance(144),mouth=resonance(167);
  const edgeBand=resonance(243),wind=resonance(610);
  let quiver=0,whine=0;
  return render(ctx,small?.884:1.63,(t,u)=>{
    quiver+=(noise()-quiver)*.0018;
    const open=ease(t/.154)*ease((1-u)/.41);
    const ragged=small?1-.64*exp(-((u-.46)**2)/.0035):1-.39*ease((u-.68)*18);
    const swell=ease(t/.072)*ease((1-u)/.39)*ragged;
    const bend=1+.027*sin(t*34+u*4)+.016*cos(26*t)+.62*quiver;
    const f=(small?330+336*open-151*u:260+224*open-78*u+48*sin(6*t))*bend;
    whine+=(noise()-whine)*.005;
    const base=cord(f);
    const growl=rasp(f*(small?.327:.484));
    const split=edge(f*(1.078+.082*sin(14*t)+.29*whine))*(small?.47:.286);
    const throat=tanh(1.67*(base+.49*growl+split+noise()*(.16+.14*u)));
    const vowels=chest(growl,310+163*open)+1.15*jaw(throat,490+513*open+150*small)
      +mouth(throat,1165+461*open+430*small+u*165);
    const air=.57*edgeBand(throat,2900-260*u+610*small)+.26*wind(noise(),3960-1100*u);
    return (.9*swell+.1*open)*(.92*vowels+air+.21*throat);
  },1.87);
}

// Short, unvoiced phrases made from the breath stream, with lip, tongue
// and palate movements. Nothing intelligible is mixed into the music.
function whisperClip(ctx){
  const throat=resonance(102),lips=resonance(211),tongue=resonance(224);
  const nasal=resonance(130), teeth=resonance(780);
  return render(ctx,1.47,(t,u)=>{
    const a=exp(-((t-.18)**2)/.014), b=exp(-((t-.47)**2)/.031);
    const c=exp(-((t-.82)**2)/.016), d=exp(-((t-1.08)**2)/.038);
    const breath=noise(),sibilant=(.72*a+.16*c+.76*exp(-((t-1.28)**2)/.0045));
    const stream=breath*(.3*a+.82*b+.68*c+.64*d);
    const x=1.11*throat(stream,309+335*b+102*c+296*d)+
        tongue(stream,1520+510*c-380*b-331*d)+.64*lips(stream,2360+385*b-166*d);
    return x+nasal(stream,871-267*c)+teeth(breath,4990-1330*u)*sibilant*.71;
  },2.99);
}

// Brittle double-click of two jaws closing, distinct from footsteps and
// loose metal. Render once and play from several places at different speeds.
function chatterClip(ctx){
  const tooth=resonance(207), lip=resonance(311), cavity=resonance(119);
  let a=0,b=0;
  return render(ctx,.37,(t,u)=>{
    const hit=exp(-t*108)+.76*exp(-Math.abs(t-.088)*176)+.4*exp(-Math.abs(t-.13)*228);
    a+=tau*(407+142*sin(12*t))/sampleRate;
    b+=tau*242/sampleRate;
    const rattle=hit*noise(),voice=.57*ease(t*17)*ease((1-u)*1.65);
    const y=(sin(a)+.51*sin(a*2)+sin(b)*.53)*(.6+.34*sin(t*31));
    const wet=y*voice+noise()*voice;
    return tooth(rattle,2760)+cavity(wet,606-340*u)+lip(wet+rattle,1890-1040*u);
  },2.83);
}

// Use idle time on the title screen to warm the bank without asking for
// playback permission. An immediate first click simply fills any missing clip
// the first time the game needs it, even on browsers without idle callbacks.
function prepareBank(owner){
  const bank={}, jobs=[];
  let ctor;
  try {
    if(typeof AudioBuffer==='function'){
      const factory=(numberOfChannels,length,sampleRate)=>new AudioBuffer({numberOfChannels,length,sampleRate});
      factory(1,1,sampleRate);
      ctor={createBuffer:factory};
    }
  } catch {}
  const clip=(object,id,maker)=>{
    let value;
    const get=()=>value??=maker(ctor||owner.ctx);
    Object.defineProperty(object,id,{get,enumerable:true});
    jobs.push(get);
  };
  bank.boards=[];bank.draw=[];bank.release=[];bank.claws=[];
  for(let i=0;i<6;i++){
    clip(bank.draw,i,c=>breathClip(c,true,i%2,i>>1));
    clip(bank.release,i,c=>breathClip(c,false,i%2,i>>1));
  }
  for(let i=0;i<4;i++)clip(bank.boards,i,c=>floorClip(c,i));
  for(let i=0;i<2;i++)clip(bank.claws,i,c=>clawClip(c,i));
  clip(bank,'hiss',c=>rattleClip(c,false));
  clip(bank,'shrivel',c=>rattleClip(c,true));
  clip(bank,'bulb',bulbClip);
  clip(bank,'howl',c=>howlClip(c,false));
  clip(bank,'lunge',c=>howlClip(c,true));
  clip(bank,'bite',c=>biteClip(c,false));
  clip(bank,'chew',c=>biteClip(c,true));
  clip(bank,'wail',c=>stairVoice(c,false));
  clip(bank,'shriek',c=>stairVoice(c,true));
  clip(bank,'whisper',whisperClip);
  clip(bank,'chatter',chatterClip);
  function warm(){
    jobs.shift()();
    if(jobs.length)requestIdleCallback(warm);
  }
  if (ctor && typeof requestIdleCallback==='function')requestIdleCallback(warm);
  return bank;
}

export class Soundscape {
  constructor() {
    this.level = .75;
    this.ctx = null;
    this.sounds=prepareBank(this);
    this.again();
  }

  again() {
    this.foot = .13;
    this.left = 1;
    this.pulse = this.march = 0;
    this.breath = .24;
    this.lastBreath=this.lastScrape=this.lastHiss=this.lastDry=-100;
    this.strained=false;
    this.outOfBreath=0;
    this.running=false;
    this.board=0;
    this.inhale=true;
    this.catchActive=false;
    this.lastBuzz=-100;
    this.stepsToCreak=2;
    this.accident = rnd(2.7, 4.2);
    this.growl = rnd(2.6, 4.6);
    this.pan = this.fear = 0;
    this.skip=.34;
    this.chatter=1.36;
    this.hush=0;
    this.stairSide=side();
    this.nextWhisper=-100;
  }

  volume(v) {
    this.level = unit(v);
    if (this.ctx) this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, .024);
  }

  start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const c = this.ctx = new AC({latencyHint:'interactive'});
      c.resume().catch(() => {});
      this.master = this.gain(this.level, c.destination);
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -13;
      limit.knee.value = 14;
      limit.attack.value = .003;
      limit.release.value = .21;
      limit.ratio.value = 6;
      // Leave headroom for coincident stingers even at maximum volume. Only
      // the tips of peaks past .74 enter the soft knee, after compression.
      if(c.createWaveShaper){
        const guard=c.createWaveShaper();
        guard.curve=Float32Array.from({length:2049},(_,i)=>{
          const x=(i-1024)/512;
          return Math.abs(x)<.74?x:Math.sign(x)*(.74+.21*tanh((Math.abs(x)-.74)/.21));
        });
        limit.connect(this.gain(.5,guard));
        guard.connect(this.master);
      }else limit.connect(this.master);
      this.dry = this.gain(.96, limit);
      const room = this.room = c.createConvolver();
      room.connect(this.gain(.72, this.dry));
      const sr = c.sampleRate;
      this.dust = c.createBuffer(1, sr*3, sr);
      this.throat = c.createBuffer(1, sr*3, sr);
      const white = this.dust.getChannelData(0);
      const vocal = this.throat.getChannelData(0);
      // Broken glottal cycles with irregular subharmonics and aspiration.
      let p = 0, drive = .6, hz = 117;
      for(let i=0; i<white.length; ++i) {
        const t = i/sr;
        white[i] = rnd(-1, 1);
        if ((p += hz/sr) > 1) {
          p -= 1;
          drive = rnd(.55, 1);
          hz = rnd(94, 127) + 9*Math.sin(t*21) + 8*Math.sin(t*13.5);
        }
        const glottis = p < .31 ? Math.sin(Math.PI * p/.31) : -.28;
        vocal[i] = drive * glottis * (.79+.11*Math.sin(t*94)) + .15*white[i];
      }
      const ir = c.createBuffer(2, Math.round(sr*2.55), sr);
      for(let k=0; k<2; k++) {
        const a = ir.getChannelData(k);
        let lp=0;
        for (let i=Math.floor(sr*.022); i<a.length; i++) {
          lp += (rnd(-1,1)-lp)*.40;
          a[i] = lp * (1-i/a.length)**5;
        }
        for (const t of [.029,.043,.063,.099,.14]) a[Math.floor((t+rnd(-.004,.004))*sr)]+=5*(1-t*5);
      }
      room.buffer = ir;
      this.bed = this.gain(0, this.dry);
      this.rise = this.gain(0, this.dry);
      this.bed.gain.setTargetAtTime(.45, c.currentTime, .8);
      // Close pitches interfere slowly. Distant wind is independent of movement.
      for (const [f,a,pan] of [[43.65,.052,0],[65.4,.024,.3],[87.15,.021,-.48],[87.54,.024,.53],[130.97,.007,-.1],[174.7,.009,-.3]]) {
        const o = c.createOscillator();
        o.frequency.value = f;
        o.connect(this.gain(a, this.stereo(pan, this.bed)));
        o.start();
      }
      for (const [hz,q,amp,pan,rate] of [[165,.6,.24,-.2,.64],[520,4,.089,.6,.9],[3300,1,.014,-.5,1.07],[820,8,.045,-.65,.77],[94,2,.52,0,.41],[268,17,.16,.28,.75],[361,25,.09,-.4,.6]]) {
        const n = c.createBufferSource();
        n.buffer=this.dust;
        n.loop=true; n.playbackRate.value=rate;
        const f = c.createBiquadFilter();
        f.type='bandpass'; f.frequency.value=hz; f.Q.value=q;
        n.connect(f);
        f.connect(this.gain(amp, this.stereo(pan,q>10 || hz<100 ? this.rise : this.bed)));
        const lfo = c.createOscillator();
        lfo.frequency.value = rnd(.037,.18);
        lfo.connect(this.gain(hz*.22, f.frequency)); lfo.start();
        n.start(0,rnd(0,2.5));
      }
    } catch (error) {
      this.ctx?.close().catch(()=>{});
      this.ctx = null;
      console.warn('Sound unavailable',error);
    }
  }

  gain(v,out) {
    const g=this.ctx.createGain();
    g.gain.value=v; g.connect(out);
    return g;
  }

  stereo(pan,out) {
    if (!pan || !this.ctx.createStereoPanner) return out;
    const p=this.ctx.createStereoPanner();
    p.pan.value=Math.max(-1,Math.min(1,pan)); p.connect(out);
    return p;
  }

  sample(file,t,a,pan,wet=0,rate=1) {
    const src=this.ctx.createBufferSource();
    src.buffer=file;
    src.playbackRate.value=rate;
    const gain=this.gain(a,this.stereo(pan,this.dry));
    if (wet) gain.connect(this.gain(wet,this.room));
    src.connect(gain);
    src.start(t);
    return gain.gain;
  }

  // One-shot envelope, optionally sent to the corridor reverb.
  env(t,d,a,attack,pan,wet) {
    const g=this.gain(0,this.stereo(pan,this.dry));
    if (wet) g.connect(this.gain(wet,this.room));
    const peak=t+Math.min(d*.84,attack);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(a,peak);
    g.gain.exponentialRampToValueAtTime(Math.max(.000001,a*.011),t+d);
    g.gain.linearRampToValueAtTime(0,t+d+.015);
    return g;
  }

  tone(t,d,f,end,a,pan=0,wet=.3,attack=.005,wave='sine') {
    const o=this.ctx.createOscillator();
    o.type=wave;
    o.frequency.setValueAtTime(f,t);
    o.frequency.exponentialRampToValueAtTime(end,t+d*.77);
    o.connect(this.env(t,d,a,attack,pan,wet));
    o.start(t); o.stop(t+d+.02);
  }

  air(t,d,f,end,q,a,pan=0,wet=.35,attack=.005) {
    const n=this.ctx.createBufferSource();
    n.buffer=this.dust; n.loop=true;
    const b=this.ctx.createBiquadFilter();
    b.type='bandpass'; b.Q.value=q;
    b.frequency.setValueAtTime(f,t);
    b.frequency.exponentialRampToValueAtTime(end,t+d*.9);
    n.connect(b);
    b.connect(this.env(t,d,a,attack,pan,wet));
    n.start(t,rnd(0,2.7)); n.stop(t+d+.02);
  }

  // Vocal tract formants sweep from an open mouth to a low growl.
  cry(t,d,a,p,shriek=false) {
    const n=this.ctx.createBufferSource();
    n.buffer=this.throat; n.loop=true;
    n.playbackRate.setValueAtTime(shriek ? .81 : rnd(.43,.55),t);
    n.playbackRate.exponentialRampToValueAtTime(shriek ? 1.61 : rnd(.62,.77),t+d*.29);
    n.playbackRate.exponentialRampToValueAtTime(shriek ? .52 : .34,t+d*.94);
    const out=this.env(t,d,a,shriek ? .17 : d*.32,p,.75);
    const k=shriek ? 1.13 : .79;
    for (const [f,q,v] of [[450,4,1.9],[940,7,1.38],[1560,6,.7],[2910,10,.55]]) {
      const b=this.ctx.createBiquadFilter();
      b.type='bandpass'; b.Q.value=q;
      b.frequency.setValueAtTime(f*k,t);
      b.frequency.exponentialRampToValueAtTime(f*k*1.26,t+d*.23);
      b.frequency.exponentialRampToValueAtTime(f*.59,t+d);
      n.connect(b); b.connect(this.gain(v,out));
    }
    n.start(t,rnd(0,1.4)); n.stop(t+d+.02);
    this.air(t,d*1.2,860*k,165,1.1,a*1.27,p,.5,d*.18);
    this.air(t+.08,d*.66,2500,770,2,a*.41,p,.5,d*.15);
  }

  thud(t,a,p=0) {
    this.air(t,.36,200,52,.6,a*1.92,p,.6);
    this.air(t,.12,910,150,1,a*.72,p,.65);
    this.tone(t,.29,rnd(108,132),47,a*.66,p,.62,.008,'triangle');
  }

  creak(t,p,a,swift=false) {
    const bank=this.sounds.boards;
    this.board=(this.board+1+Math.floor(Math.random()*3))%bank.length;
    const shift=swift?rnd(1.1,1.48):rnd(.76,1.14);
    this.sample(bank[this.board],t,a,p,.39,shift);
    this.air(t,.23,rnd(161,249),76,1.32,a*.83,p,.3,.016);
    if (!swift && Math.random()<.38){
      this.sample(bank[(this.board+1)%4],t+.25,a*.47,p,.53,shift*.94);
    }
  }

  bulb(t,p){
    if(t-this.lastBuzz<.16)return;
    const loud=t-this.lastBuzz>.95;
    this.lastBuzz=t;
    this.sample(this.sounds.bulb,t,loud?.201:.087,p,.29,rnd(.94,1.12));
    this.air(t,.087,5750,1730,.84,.25,p,.49,.002);
    this.tone(t,.089,440,154,.065,p,.36,.004,'triangle');
    if(loud){
      const f=rnd(1410,1680);
      for (const [mult,amp] of [[1,.03],[1.77,.012],[2.93,.008]]) {
        this.tone(t+.012,.83/mult,f*mult,f*mult*.991,amp,p,.95,.002);
      }
    }
  }

  bite(t,chew=false) {
    const p=rnd(-.14,.14);
    this.sample(chew?this.sounds.chew:this.sounds.bite,t,chew?.48:.74,p,.11,rnd(.82,1.04));
    this.tone(t,.21,chew?133:180,42,chew?.098:.27,p,.21,.004,'triangle');
    this.air(t,.16,1950,301,.9,chew?.22:.43,p,.14,.002);
    this.air(t+.059,.26,419,191,1.6,chew?.37:.64,-p,.12,.023);
    if(!chew){
      this.thud(t,.47);
      this.tone(t,.46,81,32,.21,0,.35,.023);
    }
    for(let i=0;i<9;++i){
      const wave=rnd(271,1320);
      this.tone(t+rnd(.027,.296),rnd(.013,.039),wave,wave*rnd(.43,2),rnd(.034,.096),rnd(-.24,.24),.15,.002);
    }
  }

  strike(t,a,p) {
    this.air(t,.062,4400,1400,1,a,p,.27,.002);
    this.tone(t,.14,676,290,.28*a,p,.4,.002,'triangle');
    this.air(t+.064,.1,1350,1600,2,.72*a,p,.25);
  }

  scuttle(t,pan) {
    if(t-this.lastScrape<.24)return;
    this.lastScrape=t;
    const stride=rnd(.71,1.16), toward=Math.random()<.5?1:-1;
    const taps=Math.random()<.63?[0,.047,.141]:[0,.062,.152,.234];
    const a=rnd(.27,.37);
    for(const [i,gap] of taps.entries()){
      const p=pan*.9+toward*(i-1)*.084;
      const tt=t+gap*stride;
      this.sample(this.sounds.claws[i%2],tt,(i%2?.72:1)*a,p,.62,rnd(.82,1.22));
      if(!(i%2)){
        this.air(tt,.15,428,174,1.2,.29,p,.58,.002);
        this.tone(tt,.117,229,107,.054,p,.52,.003,'triangle');
      }
    }
    if(Math.random()<.51){
      for(const gap of [0,.046,.114]){
        const f=rnd(1080,1560);
        this.tone(t+gap,.059,f,f*.48,.033,pan,.72,.006,'triangle');
        this.air(t+gap,.046,f*2.2,f,2.4,.123,pan,.67);
      }
    }
  }

  // Short, inharmonic impacts shared by the player's equipment cues.
  glint(t,f,a,pan) {
    this.strike(t,a,pan);
    for(const [n,g] of [[1,.26],[2.69,.108],[4.13,.057]]){
      this.tone(t,.31/n,f*n,f*n*.988,a*g,pan,.37,.002);
    }
  }

  // A hollow heel impact, then a lighter slap that bounces off the riser.
  // Adjacent steps share a loose handrail resonance, slightly out of tune.
  stairStep(t,p,a){
    const wood=rnd(127,153);
    this.thud(t,.81*a,p);
    this.air(t+.033,.152,2100,467,.77,a*.69,p,.55,.003);
    this.tone(t+.004,.32,wood,wood*.78,a*.32,p,.87,.003,'triangle');
    this.tone(t+.016,.39,wood*2.31,wood*2.24,a*.097,p,.88);
    this.air(t+.087,.21,844,242,.8,a*.31,-p,.96);
    if(Math.random()<.35)this.tone(t+.053,.72,674,636,a*.066,side(),1.16);
  }

  // A handful of overlapping groups, with the louder footsteps changing
  // sides. The pack is heard long before the first open mouth reaches us.
  swarm(t,dt,pressure,pan){
    const intensity=unit(pressure),level=.042+.19*intensity;
    if((this.skip-=dt)<=0){
      this.skip=rnd(.31,.58)-intensity*.145;
      const p=unit(.5+.27*pan+.43*this.stairSide)*2-1;
      this.stairSide=-Math.sign(this.stairSide)*rnd(.27,.95);
      const n=intensity>.48?4:3;
      for(let i=0;i<n;i++){
        const pos=i===1?-p:p*(1-.16*i);
        const gap=i*rnd(.036,.073);
        const tone=rnd(.84,1.26);
        this.sample(this.sounds.claws[i%2],t+gap,level*rnd(.74,1.04),pos,.99-intensity*.55,tone);
      }
      this.air(t+.041,.225,478,161,1.2,.92*level,p,.84);
      this.tone(t+.097,.18,235,77,level*.54,-p,.7,.01,'triangle');
    }
    if((this.chatter-=dt)<=0){
      this.chatter=rnd(1.2,2.74)-intensity*.41;
      const p=side();
      this.sample(this.sounds.chatter,t,level*1.28,p,.61,rnd(.78,1.36));
      this.sample(this.sounds.release[2],t+rnd(.16,.34),level*.76,-p,.66,rnd(.65,1.36));
      if(Math.random()<.43)this.sample(this.sounds.chatter,t+rnd(.27,.59),level*.7,-p,.81,rnd(.84,1.49));
    }
  }

  staircase(t,dt,floor,pack,pan){
    if(this.hush>0){
      this.hush-=dt;
      return;
    }
    if(pack>0)this.swarm(t,dt,pack,pan);
    if((this.accident-=dt)>0)return;
    this.accident=rnd(4.7,8.4);
    const p=side();
    if(floor===0){
      this.creak(t,p,.093);
    }else if(pack>0){
      // Two steps behind and one above.
      this.air(t,1.75,661,120,1.56,.29,p,1.21,.16);
      this.sample(this.sounds.boards[3],t+.22,.23,-p,.87,.61);
    }else{
      this.tone(t,3.5,115+floor*4.2,77,.07,p,1.52,1.14);
      this.air(t+.18,2.2,2200,290,3,.16,-p,1.15,.78);
      if(floor>1)this.sample(this.sounds.claws[1],t+.83,.14,-p,.94,.54);
    }
  }

  cue(name,pan=0) {
    if (!this.ctx) return;
    const t=this.ctx.currentTime+.005, p=this.pan;
    switch (name) {
      case 'lampFail':
        this.sample(this.sounds.bulb,t,.168,.23,.13,1.46);
        this.tone(t+.094,.26,615,69,.062,.28,.22,.006,'triangle');
        this.air(t+.198,.118,1850,300,1.06,.21,.16,.12);
        break;
      case 'lampSmack': {
        const angle=rnd(.04,.27), shell=rnd(378,432);
        this.air(t,.084,1240,466,.64,.53,angle,.16,.002);
        this.tone(t,.088,187,83,.17,angle,.18,.003,'triangle');
        this.tone(t+.004,.185,shell,shell*.94,.061,angle,.23);
        this.air(t+.022,.178,3650,754,1.6,.19,angle,.17);
        this.tone(t+.046,.129,shell*2.46,shell*2.34,.028,angle,.18);
        break;
      }
      case 'lampFixed':
        this.strike(t,.27,.15);
        this.tone(t+.061,.32,448,904,.032,.24,.24,.014);
        this.air(t+.045,.225,1120,3290,1.87,.121,.16,.21,.015);
        break;
      case 'stairStart':
        this.again();
        this.tone(t,2.83,148,103,.115,-.35,1.1,.14);
        this.air(t,.79,161,84,.66,.47,.4,1.43,.2);
        this.sample(this.sounds.boards[1],t+.18,.24,.61,.79,.67);
        break;
      case 'doorSlam': {
        const pos=pan||side();
        this.thud(t,.67,pos);
        this.air(t,.44,412,128,.49,.64,pos,1.49);
        this.air(t+.008,.14,2910,888,.71,.38,pos,.7);
        for(const [i,f] of [71,153,246,685].entries())
          this.tone(t+.017,.79/(1+i*.2),f,f*.87,.193/(1+i),pos,1.23,.004,'triangle');
        this.strike(t+.083,.33,pos);
        this.thud(t+.128,.176,-pos*.76);
        this.creak(t+.21,pos,.195);
        break;
      }
      case 'whisper': {
        if(t<this.nextWhisper)break;
        this.nextWhisper=t+1.92;
        const pos=pan||side();
        this.sample(this.sounds.whisper,t,.35,pos,.34,rnd(.8,.96));
        this.sample(this.sounds.whisper,t+.309,.132,-pos,.88,.71);
        break;
      }
      case 'clock': {
        const pos=pan||.59;
        for(const [i,f] of [1262,932].entries()){
          this.air(t+i,.047,2830,889,1.52,.31,pos,.74,.002);
          this.tone(t+i,.067,f,f*.93,.082,pos,.63,.001,'triangle');
          this.tone(t+i+.012,.186,249,241,.04,pos,.93,.001);
          this.air(t+i+.031,.041,3100,1390,2,.171,pos,.61,.001);
        }
        break;
      }
      case 'horde':
        this.hush=.78;
        this.thud(t,.67,pan);
        this.tone(t,1.92,131,36,.262,pan,1.36,.02);
        this.air(t,1.96,171,1237,.68,.46,pan,1.37,.34);
        for(let i=0;i<10;i++){
          const when=t+.08+i*.087+rnd(0,.056);
          const pos=(i%2?1:-1)*rnd(.11,.93);
          this.sample(this.sounds.claws[i%2],when,.21,pos,.81,rnd(.67,1.48));
          if(i%3===0)this.sample(this.sounds.chatter,when,.154,pos,.96,rnd(.63,1.38));
        }
        this.sample(this.sounds.shriek,t+.17,.202,-.33,1.28,.74);
        this.sample(this.sounds.shriek,t+.34,.162,.56,1.42,1.17);
        break;
      case 'wail':
      case 'shriek': {
        const small=name==='shriek';
        this.hush=small?.83:1.43;
        this.thud(t,small?.58:.66,pan);
        this.sample(this.sounds[name],t,small?.706:.745,pan,small?.43:.82,rnd(.904,1.055));
        this.tone(t+.02,1.28,small?139:97,38,.241,pan,.84,.021,'triangle');
        this.air(t+.07,.744,1830,276,.68,.31,pan,.91,.036);
        if(small)this.sample(this.sounds.chatter,t+.33,.258,pan,.23,.77);
        else this.sample(this.sounds.wail,t+.17,.198,-pan,.85,.638);
        break;
      }
      case 'gasp':
        this.airflow?.setTargetAtTime(0,t,.012);
        this.airflow=this.sample(this.sounds.draw[5],t,.51,-.04,.11,.83);
        this.lastBreath=t;this.breath=.54;this.inhale=false;
        break;
      case 'stairWin':
        this.hush=4;
        this.thud(t,.38);
        this.air(t,3.34,137,780,.92,.28,.19,1.58,.67);
        for(const [i,f] of [97.99,146.83,293.66,369.99,493.88].entries())
          this.tone(t+.31*i,4.45,f*.989,f,.111/(1+i*.34),i%2?-.32:.32,1.56,.42);
        break;
      case 'start':
        this.again();
        this.thud(t,.5,0);
        this.tone(t,3.7,78,31,.22,0,1,.16);
        this.creak(t+.31,side(),.23);
        break;
      case 'click': this.strike(t,.112,-.12); break;
      case 'scuttle': this.scuttle(t,pan); break;
      case 'hiss':
        if(t-this.lastHiss<1.07)break;
        this.lastHiss=t;
        this.sample(this.sounds.hiss,t,.61,pan,.45,rnd(.724,.761));
        this.air(t+.025,.69,1050,3410,2,.31,pan,.38,.154);
        this.tone(t,.78,101,47,.13,pan,.52,.071);
        this.growl=Math.max(this.growl,2.7);
        break;
      case 'revive':
        // A dry joint snaps, a second one gives, then a rasp draws inward.
        this.air(t,.079,2370,560,1.2,.47,pan,.38,.002);
        this.tone(t,.099,421,106,.105,pan,.42,.001,'triangle');
        this.air(t+.126,.142,1230,307,1.1,.38,pan,.55,.003);
        this.sample(this.sounds.chew,t+.084,.18,pan,.24,.76);
        this.air(t+.166,.97,480,2070,1.46,.28,pan,.66,.39);
        this.sample(this.sounds.hiss,t+.24,.285,pan,.55,.686);
        this.tone(t+.138,1.21,53,94,.085,pan,.84,.41);
        this.lastHiss=t+.24;
        this.growl=Math.max(this.growl,2.9);
        break;
      case 'crawlerCatch':
        this.catchActive=true;
        this.thud(t,.64,pan*.4);
        this.sample(this.sounds.hiss,t,.69,pan*.35,.29,.885);
        this.sample(this.sounds.claws[1],t+.082,.62,-.51,.23,.82);
        this.sample(this.sounds.claws[0],t+.129,.51,.56,.22,.7);
        this.sample(this.sounds.shrivel,t+.24,.33,0,.4,.72);
        this.tone(t+.024,1.96,104,30,.26,0,.91,.04);
        break;
      case 'crawlerDown':
        this.sample(this.sounds.shrivel,t+.041,.63,pan,.61,rnd(.69,.76));
        this.sample(this.sounds.claws[1],t+.07,.38,pan,.44,.71);
        this.thud(t+.51,.52,pan);
        this.sample(this.sounds.chew,t+.55,.34,pan,.55,.84);
        break;
      case 'equip':
        this.air(t,.33,750,2400,1,.32,.09,.13,.073);
        this.air(t+.086,.28,2600,490,1.3,.22,.18,.21,.018);
        this.glint(t+.164,422,.24,.21);
        break;
      case 'blast':
        // A sharp, wide burst decays into two different corridor reflections.
        this.air(t,.147,4170,391,.61,.94,.08,.84,.001);
        this.air(t,.48,1100,146,.53,.85,.08,1.08,.003);
        this.tone(t,.39,166,37,.45,.08,.8,.003,'triangle');
        this.tone(t+.021,.66,93,32,.24,0,.72,.016);
        for(const [gap,stereo,a] of [[.087,-.69,.34],[.164,.72,.21]]) {
          this.air(t+gap,.6,1350,153,.71,a,stereo,1.32,.003);
        }
        this.tone(t+.06,1.14,3310,3190,.015,.04,.62,.094);
        break;
      case 'dry':
        if(t-this.lastDry<.12)break;
        this.lastDry=t;
        this.glint(t,rnd(682,761),.24,.13);
        this.tone(t,.093,243,98,.066,.14,.16,.003);
        break;
      case 'refill': {
        const pitch=rnd(325,563);
        this.air(t,.48,680,1960,.86,.22,.17,.1,.118);
        this.air(t+.195,.42,2170,625,1.28,.21,-.05,.12,.076);
        for(const [i,gap] of [0,rnd(.084,.176),rnd(.31,.48)].entries()){
          this.glint(t+gap,pitch*rnd(.76,1.34),rnd(.14,.24),i%2?-.04:.2);
        }
        break;
      }
      case 'loaded':
        this.glint(t,376,.34,.13);
        this.glint(t+.085,861,.25,.12);
        this.tone(t+.065,.178,145,63,.14,.15,.27,.007,'triangle');
        break;
      case 'supply':
        this.air(t,.33,3000,460,.95,.21,pan,.26,.03);
        this.glint(t+.034,527,.22,pan);
        this.glint(t+.11,784,.2,pan);
        this.tone(t+.118,.73,1568,1563,.037,pan,.73,.017);
        break;
      case 'torch':
        this.strike(t,.28,-.33);
        this.tone(t,.056,211,94,.14,-.27,.22);
        break;
      case 'map':
        this.air(t,.31,2000,500,.84,.23,-.19,.14,.046);
        this.air(t+.08,.15,4100,2700,1,.11,.1,.12,.026);
        break;
      case 'locked':
        for (const i of [0,.18]) {
          this.thud(t+i,.27,.09);
          this.strike(t+i+.025,.22,.16);
          this.tone(t+i,.21,171,142,.051,0,.55,.007,'triangle');
        }
        break;
      case 'grab':
        this.strike(t,.21,.13);
        this.strike(t+.092,.18,-.2);
        for (const [i,f] of [698.46,1046.5,1712,2520].entries())
          this.tone(t+.045*i,1.46-i*.15,f,f*.998,.058/(1+i),0,1.2,.019);
        this.air(t,.43,1200,3200,2,.11,0,.4,.09);
        break;
      case 'flash':
        this.thud(t,.48);
        this.air(t,.8,4400,160,.75,.49,0,1.13);
        this.tone(t,1.72,2440,2020,.044,0,.5,.067);
        this.cry(t+.12,1.72,.19,p,true);
        this.growl=3.8;
        break;
      case 'bulb': this.bulb(t,pan); break;
      case 'roar': {
        const level=.57+.23*this.fear;
        const rate=.72;
        this.sample(this.sounds.howl,t,level,pan,.41,rate);
        this.air(t,.75/rate,231,103,.92,.51,pan,.74,.25/rate);
        this.tone(t+.05,1.11/rate,61,34,.167,pan,.44,.22/rate);
        this.growl=4.9;
        break;
      }
      case 'bite': this.bite(t); break;
      case 'chew': this.bite(t,true); break;
      case 'reveal':
      case 'catch': {
        const caught = name==='catch';
        const pan = caught ? 0 : p;
        this.thud(t,.8,pan);
        this.tone(t,2.15,88,28,.32,0,.93,.024);
        if(caught){
          this.sample(this.sounds.lunge,t,.73,pan,.24,rnd(.803,.849));
          this.catchActive=true;
        }
        this.air(t,.67,1650,3260,4,.3,pan,.8,.054);
        for (const f of [932,987,1175]) this.tone(t,1.2,f,f*(caught ? .68 : 1.22),.04,side(),1,.104,'triangle');
        if(caught) {
          for (let i=0;i<4;i++) this.air(t+.29+.04*i,.12,rnd(430,2500),135,1,.52,side());
          this.thud(t+.47,.41);
        }
        this.growl=3.7;
        break;
      }
      case 'win':
        this.creak(t,.54,.22);
        this.thud(t+.4,.57);
        this.air(t,3.5,480,1170,1,.34,-.13,1,.72);
        for (const [i,f] of [130.81,196,261.63,392,523.25,659.25].entries())
          this.tone(t+i*.234,4,f*.998,f,.112/(1+i*.38),i%2 ? .27 : -.27,1.55,.18);
        break;
    }
  }

  update(dt, {speed=0,sprint=false,spent=false,stamina=1,danger=0,pan=0,chasing=false,playing=false,chapter=1,floor=0,pack=0,onStairs=false}={}) {
    const c=this.ctx;
    if (!c || c.state==='closed') return;
    const now=c.currentTime, t=now+.005;
    dt=Math.min(.18,Math.max(0,dt));
    this.pan=pan;
    const hall=chapter===2;
    this.fear+=(playing ? unit(hall?Math.max(danger,pack*.87):danger)-this.fear : -this.fear)*(1-Math.exp(-dt*6));
    const d=this.fear, rush=chasing ? .55+.45*d : d*.36;
    if (this.nextMix == null || this.nextMix < now || playing!==this.playing) {
      this.nextMix=now+.094; this.playing=playing;
      this.bed.gain.setTargetAtTime(playing ? 1-.48*rush : .32,now,.43);
      this.rise.gain.setTargetAtTime(playing ? rush : 0,now,.18);
    }
    if (!playing || this.catchActive || c.state==='suspended' || !this.level) return;
    if(speed>.22) {
      this.foot-=dt;
      if(this.foot<=0) {
        this.foot=rnd(.94,1.07)*Math.max(.245,Math.min(.72,.89/(.52+speed*.62)));
        const p=(this.left*=-1)*rnd(.12,.23);
        const a=rnd(.81,1.1)*(sprint ? .38 : .245);
        if(hall&&onStairs){
          this.foot*=.86;
          this.stairStep(t,p,a);
        }else{
          this.thud(t,a,p);
          this.air(t+.064,.18,1240,345,.82,a*.83,p,.43,.01);
          this.air(t+.11,.16,3430,1560,1.6,a*.24,p,.21,.018);
        }
        if (!(hall&&onStairs)&&--this.stepsToCreak<=0) {
          this.creak(t+rnd(.025,.084),p,rnd(.35,.49),sprint);
          this.stepsToCreak=sprint?Math.floor(rnd(2,5)):Math.floor(rnd(2,4));
        }
      }
    } else this.foot=Math.min(this.foot,.09);

    const running=sprint&&speed>.4;
    const strained=spent||stamina<.11;
    const demand=strained?1:unit((running?.56:speed>.4?.078:0)+(1-stamina)*.7+d*.3);
    this.outOfBreath+=(demand-this.outOfBreath)*(1-exp(-dt*(demand>this.outOfBreath?3.1:.68)));
    if ((running&&!this.running)||(strained&&!this.strained)) {
      // Leave a little space after the previous inhalation, even if sprint
      // was pressed several times in quick succession.
      this.breath=Math.min(this.breath,Math.max(.085,.37-(t-this.lastBreath)));
      this.outOfBreath=Math.max(this.outOfBreath,strained?.92:.39);
    }
    this.strained=strained;
    this.running=running;
    const fatigue=this.outOfBreath;
    if ((this.breath-=dt)<=0) {
      const bank=this.inhale?this.sounds.draw:this.sounds.release;
      const effort=strained||fatigue>.82?2:running||fatigue>.26?1:0;
      const period=rnd(.94,1.075)*(2.62-1.77*Math.pow(fatigue,.63));
      const rate=rnd(.94,1.055)*(effort?.84+.21*fatigue:.936+.39*fatigue);
      const a=(.161+.245*Math.sqrt(fatigue)+(strained?.04:0))*rnd(.92,1.07);
      const clip=bank[2*effort+(Math.random()<.5?0:1)];
      // Interrupt a long, quiet breath cleanly when the player starts running.
      this.airflow?.setTargetAtTime(0,t,.019);
      this.airflow=this.sample(clip,t,a,this.inhale?-.066:.052,.053,rate);
      this.lastBreath=t;
      this.breath=Math.max(clip.duration/rate*.91,period*(this.inhale?.43:.57));
      this.inhale=!this.inhale;
    }
    if ((this.pulse-=dt)<=0 && (chasing || d>.19 || fatigue>.62)) {
      this.pulse=.87-.39*Math.max(fatigue,rush);
      const a=.055+.17*Math.max(fatigue,rush);
      this.tone(t,.23,79,41,a,0,.09,.03);
      this.tone(t+.145,.18,92,54,.68*a,0,.12,.018);
      this.air(t,.295,121,63,.82,a*.82,0,.15,.029);
    }

    if(hall){
      this.staircase(t,dt,floor,pack,pan);
      return;
    }
    if (d>.02 || chasing) {
      if((this.march-=dt)<=0) {
        this.march=(chasing ? .435 : .795)*rnd(.86,1.14);
        const a=(.024+d**1.6*.49)*(chasing ? 1 : .75);
        this.thud(t,a,pan);
        this.air(t+.075,.43,630,157,1.5,a,pan,1.14,.025);
        if(chasing) this.tone(t,.37,51,38,.14*rush,0,.43,.008,'triangle');
      }
      if((this.growl-=dt)<=0) {
        this.growl=rnd(4.6,7.1)-(chasing ? .74 : 0);
        this.cry(t,rnd(1.17,1.79),.018+d*.12,pan);
      }
    }
    if((this.accident-=dt)<=0) {
      this.accident=rnd(3.7,8.2);
      if(chasing) return;
      const p=side(), r=Math.random();
      if(r<.37) this.creak(t,p,.164);
      else if(r<.64) {
        for(const gap of [0,.29,rnd(.72,1.3)]) this.thud(t+gap,rnd(.064,.126),p);
      } else if(r<.84) {
        for(const gap of [0,rnd(.5,1.3)]) {
          const hz=rnd(515,855);
          this.tone(t+gap,.088,hz,hz*2.41,.038,p,1.45,.006);
          this.air(t+gap,.175,2400,711,2,.053,p,1.8);
        }
      } else {
        this.air(t,3.6,321,678,26,.26,p,1.7,1.17);
        this.air(t,2.85,830,440,17,.19,-p,1.3,.81);
      }
    }
  }
}
