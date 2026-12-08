export class MaximoAudio {
  constructor() {
    this.ctx = null; this.musicGain = null; this.sfxGain = null;
    this.isPlayingMusic = false; this.isMuted = false; this.gameActive = false;
    this.step = 0; this.nextNoteTime = 0; this.bpm = 92;
    this.customAudio = null; this.usingCustom = false;
    this.engineOsc1 = null; this.engineOsc2 = null; this.engineGain = null;
  }
  ensureCtx() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.001; this.musicGain.connect(comp);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.85; this.sfxGain.connect(comp);
    comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  async startMusic() {
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this.ensureCtx();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    try {
      const res = await fetch('./assets/music.mp3', { method: 'HEAD' });
      if (res.ok) {
        this.usingCustom = true;
        this.customAudio = new Audio('./assets/music.mp3');
        this.customAudio.loop = true;
        this.customAudio.volume = this.isMuted ? 0 : 0.7;
        await this.customAudio.play();
        return;
      }
    } catch (e) {}
    const now = this.ctx.currentTime;
    this.musicGain.gain.setValueAtTime(0.001, now);
    this.musicGain.gain.linearRampToValueAtTime(this.isMuted ? 0 : 0.58, now + 0.8);
    this.step = 0; this.nextNoteTime = now + 0.06;
    this.scheduler();
  }
  fadeMusicTo(level, dur = 1.0) {
    if (this.usingCustom && this.customAudio) this.customAudio.volume = this.isMuted ? 0 : level;
    else if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.linearRampToValueAtTime(this.isMuted ? 0 : level, now + dur);
    }
  }
  setMute(m) {
    this.isMuted = m;
    if (this.usingCustom && this.customAudio) this.customAudio.volume = m ? 0 : (this.gameActive ? 0.14 : 0.7);
    if (this.ctx && this.musicGain) this.musicGain.gain.linearRampToValueAtTime(m ? 0 : (this.gameActive ? 0.12 : 0.58), this.ctx.currentTime + 0.15);
    if (this.ctx && this.sfxGain) this.sfxGain.gain.linearRampToValueAtTime(m ? 0 : 0.85, this.ctx.currentTime + 0.1);
  }
  scheduler() {
    if (!this.isPlayingMusic || this.usingCustom) return;
    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this.playStep(this.step, this.nextNoteTime);
      this.nextNoteTime += ((60 / this.bpm) / 4) * (this.step % 2 === 0 ? 1.08 : 0.92);
      this.step = (this.step + 1) % 64;
    }
    setTimeout(() => this.scheduler(), 30);
  }
  playStep(s, t) {
    const sb = s % 16, bar = Math.floor(s / 16);
    if (sb === 0 || sb === 7 || sb === 10 || (bar === 3 && sb === 14)) this.kick(t, sb === 0 ? 0.9 : 0.7);
    if (sb === 4 || sb === 12) this.snare(t);
    if (sb % 2 === 0 || sb === 15) this.hat(t, sb % 4 === 2 ? 0.12 : 0.07, sb === 14);
    const bassMap = {0:[43.65,.35],3:[43.65,.18],6:[51.91,.22],10:[58.27,.3],14:[65.41,.22],16:[43.65,.35],19:[65.41,.18],22:[58.27,.22],26:[51.91,.28],30:[38.89,.24],32:[69.3,.38],35:[69.3,.18],38:[65.41,.22],42:[58.27,.3],46:[51.91,.22],48:[58.27,.35],54:[58.27,.22],56:[65.41,.38],60:[65.41,.18],62:[49,.2]};
    if (bassMap[s]) this.bass(t, bassMap[s][0], bassMap[s][1]);
    const chordMap = {0:[174.61,207.65,261.63,311.13],6:[174.61,207.65,261.63,311.13],16:[174.61,207.65,261.63,311.13],28:[155.56,196,233.08,293.66],32:[138.59,174.61,207.65,261.63],38:[138.59,174.61,207.65,261.63],48:[116.54,138.59,174.61,207.65],56:[130.81,164.81,196,233.08]};
    if (chordMap[s]) this.chord(t, chordMap[s], sb === 0 ? 0.85 : 0.42);
    const leadMap = {0:[1046.5,.55],4:[932.33,.32],6:[830.61,.48],10:[698.46,.65],16:[830.61,.35],18:[932.33,.35],20:[1046.5,.72],26:[1244.51,.5],32:[1108.73,.65],38:[1046.5,.4],42:[932.33,.55],48:[830.61,.55],52:[932.33,.32],56:[783.99,.7],62:[932.33,.32]};
    if (leadMap[s]) this.lead(t, leadMap[s][0], leadMap[s][1]);
  }
  kick(t,v){const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.09);g.gain.setValueAtTime(v*.72,t);g.gain.exponentialRampToValueAtTime(.001,t+.28);o.connect(g);g.connect(this.musicGain);o.start(t);o.stop(t+.29)}
  snare(t){const o=this.ctx.createOscillator(),og=this.ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(210,t);o.frequency.exponentialRampToValueAtTime(105,t+.08);og.gain.setValueAtTime(.25,t);og.gain.exponentialRampToValueAtTime(.001,t+.11);o.connect(og);og.connect(this.musicGain);o.start(t);o.stop(t+.12);const n=this.ctx.createBufferSource();n.buffer=this.noiseBuf;const f=this.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=1850;const ng=this.ctx.createGain();ng.gain.setValueAtTime(.3,t);ng.gain.exponentialRampToValueAtTime(.001,t+.17);n.connect(f);f.connect(ng);ng.connect(this.musicGain);n.start(t);n.stop(t+.18)}
  hat(t,v,open){const n=this.ctx.createBufferSource();n.buffer=this.noiseBuf;const hp=this.ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=7200;const g=this.ctx.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+(open?.16:.045));n.connect(hp);hp.connect(g);g.connect(this.musicGain);n.start(t);n.stop(t+(open?.17:.05))}
  bass(t,f,d){const o=this.ctx.createOscillator(),s=this.ctx.createOscillator(),fl=this.ctx.createBiquadFilter(),g=this.ctx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f*2,t);s.type='sine';s.frequency.setValueAtTime(f,t);fl.type='lowpass';fl.Q.value=3.2;fl.frequency.setValueAtTime(140,t);fl.frequency.exponentialRampToValueAtTime(620,t+.04);fl.frequency.exponentialRampToValueAtTime(150,t+d);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.3,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+d+.05);o.connect(fl);fl.connect(g);s.connect(g);g.connect(this.musicGain);o.start(t);s.start(t);o.stop(t+d+.06);s.stop(t+d+.06)}
  chord(t,fs,d){const fl=this.ctx.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(1250,t);fl.frequency.exponentialRampToValueAtTime(520,t+d);const g=this.ctx.createGain();g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.09,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+d);fl.connect(g);g.connect(this.musicGain);fs.forEach(fr=>{const o=this.ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(fr,t);o.connect(fl);o.start(t);o.stop(t+d+.02)})}
  lead(t,f,d){const o=this.ctx.createOscillator(),l=this.ctx.createOscillator(),lg=this.ctx.createGain(),g=this.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(f*.94,t);o.frequency.exponentialRampToValueAtTime(f,t+.075);l.frequency.value=5.4;lg.gain.value=f*.011;l.connect(lg);lg.connect(o.frequency);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.11,t+.06);g.gain.setValueAtTime(.095,t+Math.max(.07,d-.1));g.gain.exponentialRampToValueAtTime(.001,t+d+.05);o.connect(g);g.connect(this.musicGain);o.start(t);l.start(t);o.stop(t+d+.06);l.stop(t+d+.06)}
  startEngine(){this.ensureCtx();if(!this.engineOsc1){this.engineOsc1=this.ctx.createOscillator();this.engineOsc2=this.ctx.createOscillator();this.engineGain=this.ctx.createGain();const fl=this.ctx.createBiquadFilter();fl.type='lowpass';fl.frequency.value=240;this.engineOsc1.type='sawtooth';this.engineOsc2.type='triangle';this.engineOsc1.frequency.value=44;this.engineOsc2.frequency.value=88;this.engineGain.gain.value=0;this.engineOsc1.connect(fl);this.engineOsc2.connect(fl);fl.connect(this.engineGain);this.engineGain.connect(this.sfxGain);this.engineOsc1.start();this.engineOsc2.start()}this.engineGain.gain.linearRampToValueAtTime(.075,this.ctx.currentTime+.35)}
  updateEngine(v){if(!this.engineOsc1||!this.ctx)return;const b=44+v*3.1;this.engineOsc1.frequency.setTargetAtTime(b,this.ctx.currentTime,.06);this.engineOsc2.frequency.setTargetAtTime(b*2.02,this.ctx.currentTime,.06)}
  stopEngine(){if(this.engineGain&&this.ctx)this.engineGain.gain.linearRampToValueAtTime(.0001,this.ctx.currentTime+.25)}
  playDoorThud(open){this.ensureCtx();const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(open?180:120,t);o.frequency.exponentialRampToValueAtTime(open?75:38,t+.14);g.gain.setValueAtTime(.28,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(this.sfxGain);o.start(t);o.stop(t+.17)}
  playHorn(){this.ensureCtx();const t=this.ctx.currentTime;[385,485].forEach(fr=>{const o=this.ctx.createOscillator(),g=this.ctx.createGain(),fl=this.ctx.createBiquadFilter();o.type='sawtooth';fl.type='bandpass';fl.frequency.value=900;o.frequency.setValueAtTime(fr,t);g.gain.setValueAtTime(.09,t);g.gain.setValueAtTime(.08,t+.24);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(fl);fl.connect(g);g.connect(this.sfxGain);o.start(t);o.stop(t+.34)})}
  playFootstep(s){if(!this.ctx)return;const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(110+Math.random()*22,t);o.frequency.exponentialRampToValueAtTime(42,t+.065);g.gain.setValueAtTime(s?.14:.08,t);g.gain.exponentialRampToValueAtTime(.001,t+.075);o.connect(g);g.connect(this.sfxGain);o.start(t);o.stop(t+.08)}
}
