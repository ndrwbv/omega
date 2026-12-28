import blast from './assets/double.mp3';
import hingeOpen from './assets/open.mp3';
import feed from './assets/feed.mp3';
import hingeClose from './assets/close.mp3';
import pain from './assets/hurt.mp3';
import kamikazeYell from './assets/kamikaze-yell.mp3';
import { type Enemy, type MeltSound, type Run, type SoundEvent } from './simulation';

type Sound = SoundEvent;
const samples = { fire: blast, open: hingeOpen, feed, close: hingeClose, hurt: pain, kamikazeYell };
const tones: Record<Exclude<Sound, MeltSound | 'rocket-fire' | 'rocket-impact'>, [OscillatorType, number, number, number, number]> = {
  gun: ['triangle', 235, 410, .17, .17],
  fire: ['triangle', 119, 34, .22, .27],
  kick: ['triangle', 155, 66, .16, .15],
  impact: ['square', 220, 95, .13, .035],
  'visitor-cry': ['sine', 710, 390, .27, .066],
  'machine-gun-fire': ['triangle', 197, 47, .075, .14],
  'machine-gun-reload': ['square', 174, 76, .23, .052],
  'grenade-fire': ['square', 206, 93, .12, .09],
  'grenade-pop': ['triangle', 137, 42, .24, .16],
  pickup: ['triangle', 550, 760, .13, .16],
  heal: ['sine', 490, 730, .20, .19],
  hurt: ['sawtooth', 110, 58, .23, .085],
  open: ['triangle', 176, 85, .09, .11],
  feed: ['square', 170, 100, .075, .05],
  close: ['triangle', 120, 64, .085, .13],
  empty: ['square', 235, 128, .055, .04],
  win: ['triangle', 380, 760, .45, .15],
  lose: ['sine', 224, 65, .43, .13],
  shatter: ['triangle', 1380, 280, .17, .09],
  'wall-break': ['triangle', 178, 39, .32, .13],
  'partition-break': ['sawtooth', 530, 93, .22, .06],
  passage: ['sine', 260, 530, .24, .085],
  'enemy-fire': ['triangle', 170, 73, .22, .20],
};

const melts: Record<MeltSound, [frequency: number, whistle: number, duration: number, pulses: number]> = {
  'melt-scout': [3300, 820, .25, 2],
  'melt-roller': [1950, 415, .36, 3],
  'melt-heavy': [930, 158, .63, 4],
  'melt-flyer': [4600, 1130, .42, 2],
  'melt-crawler': [2500, 610, .28, 5],
  'melt-rocketeer': [134, 420, .49, 5],
  'melt-gunner': [1550, 245, .48, 3],
  'melt-rush': [3910, 980, .31, 4],
};
function isMelt(event: Sound): event is MeltSound { return event.startsWith('melt-'); }

export function createSound() {
  const context = new AudioContext();
  const buffers = new Map<string, AudioBuffer>();
  const voices = new Map<Enemy, { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode }>();
  let lastHurt = -Infinity;
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * .7), context.sampleRate);
  const samplesOfNoise = noise.getChannelData(0);
  for (let i = 0; i < samplesOfNoise.length; i++) samplesOfNoise[i] = Math.random() * 2 - 1;
  for (const [event, url] of Object.entries(samples)) {
    void fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error('Sound file is unavailable');
        return response.arrayBuffer();
      })
      .then((buffer) => context.decodeAudioData(buffer))
      .then((buffer) => { buffers.set(event, buffer); })
      .catch(() => { /* A synthesized cue covers an unavailable sample. */ });
  }

  function tone(wave: OscillatorType, from: number, to: number, duration: number, volume: number, delay = 0) {
    const note = context.createOscillator(), gain = context.createGain(), at = context.currentTime + delay;
    note.type = wave;
    note.frequency.setValueAtTime(from, at);
    note.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + .012);
    gain.gain.exponentialRampToValueAtTime(.001, at + duration);
    note.connect(gain); gain.connect(context.destination);
    note.start(at); note.stop(at + duration + .018);
    note.onended = () => { note.disconnect(); gain.disconnect(); };
  }

  function melt(event: MeltSound) {
    const [frequency, whistle, duration, pulses] = melts[event];
    const variation = .86 + Math.random() * .30, now = context.currentTime;
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = .82;
    filter.frequency.setValueAtTime(frequency * variation, now);
    filter.frequency.exponentialRampToValueAtTime(frequency * .39, now + duration);
    gain.gain.setValueAtTime(.001, now);
    for (let i = 0; i < pulses; i++) {
      const at = now + i * duration / pulses;
      gain.gain.linearRampToValueAtTime(.32 * (1 - i / (pulses + 1)), at + .018);
      gain.gain.linearRampToValueAtTime(.034, at + duration * .83 / pulses);
    }
    gain.gain.linearRampToValueAtTime(.001, now + duration);
    source.connect(filter); filter.connect(gain); gain.connect(context.destination);
    source.start(now, Math.random() * .04, duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    tone('triangle', whistle * variation, whistle * .39, duration * .79, .11, .055);
    tone('sine', whistle * .67, whistle * .24, .105, .10, duration * .50);
  }

  function rocketNoise(type: BiquadFilterType, from: number, to: number, duration: number, volume: number, delay = 0) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    const at = context.currentTime + delay;
    source.buffer = noise;
    filter.type = type;
    filter.Q.value = type === 'bandpass' ? .95 : .7;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + .009);
    gain.gain.exponentialRampToValueAtTime(.001, at + duration);
    source.connect(filter); filter.connect(gain); gain.connect(context.destination);
    source.start(at, Math.random() * Math.max(0, .69 - duration), duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function stopKamikazeVoice(enemy: Enemy) {
    const voice = voices.get(enemy);
    if (!voice) return;
    voices.delete(enemy);
    const now = context.currentTime;
    voice.gain.gain.setTargetAtTime(0, now, .012);
    voice.source.stop(now + .065);
  }

  function stopKamikazeVoices() {
    for (const enemy of voices.keys()) stopKamikazeVoice(enemy);
  }

  function updateKamikazeVoices(run: Run) {
    const buffer = buffers.get('kamikazeYell');
    if (!buffer || context.state !== 'running') return;
    const player = run.player;
    const ranges = run.enemies.filter((enemy) => enemy.kind === 'kamikaze' && (enemy.charging || enemy.windup > 0) && enemy.hp > 0).map((enemy) => {
      const dx = enemy.x - player.x, dy = enemy.y - player.y;
      return { enemy, dx, dy, range: Math.hypot(dx, dy, (enemy.z - player.z) * 1.65) };
    }).filter(({ range }) => range < 19).sort((a, b) => a.range - b.range).slice(0, 3);

    for (const enemy of voices.keys()) {
      if (!ranges.some((audible) => audible.enemy === enemy)) stopKamikazeVoice(enemy);
    }
    const now = context.currentTime;
    for (const { enemy, dx, dy, range } of ranges) {
      let voice = voices.get(enemy);
      if (!voice) {
        const source = context.createBufferSource(), gain = context.createGain(), pan = context.createStereoPanner();
        source.buffer = buffer;
        source.loop = true;
        source.playbackRate.value = .92 + enemy.phase * .024;
        gain.gain.value = 0;
        source.connect(pan); pan.connect(gain); gain.connect(context.destination);
        source.onended = () => { source.disconnect(); pan.disconnect(); gain.disconnect(); };
        source.start();
        voice = { source, gain, pan };
        voices.set(enemy, voice);
      }
      const volume = .63 * (1 - range / 19) ** 1.4;
      const side = (-Math.sin(player.a) * dx + Math.cos(player.a) * dy) / Math.max(2, range);
      voice.gain.gain.setTargetAtTime(volume, now, .045);
      voice.pan.pan.setTargetAtTime(side * .75, now, .045);
    }
  }

  function play(event: Sound) {
    if (context.state !== 'running') return;
    if (isMelt(event)) { melt(event); return; }
    if (event === 'rocket-fire') {
      tone('triangle', 168, 61, .22, .21);
      tone('sine', 440, 1050, .30, .085, .032);
      rocketNoise('bandpass', 890, 2730, .43, .48);
      rocketNoise('highpass', 3100, 890, .08, .35);
      return;
    }
    if (event === 'rocket-impact') {
      tone('sine', 115, 28, .53, .42);
      tone('triangle', 184, 37, .31, .15, .018);
      rocketNoise('lowpass', 4800, 370, .62, .49);
      rocketNoise('highpass', 2500, 790, .14, .33, .009);
      rocketNoise('bandpass', 760, 150, .49, .27, .10);
      return;
    }
    if (event === 'hurt') {
      if (context.currentTime - lastHurt < .28) return;
      lastHurt = context.currentTime;
    }
    const clip = buffers.get(event === 'enemy-fire' ? 'fire' : event);
    if (clip) {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = clip;
      gain.gain.value = event === 'fire' ? .86 : event === 'enemy-fire' ? .36 : event === 'hurt' ? .71 : .54;
      // Keep the three mechanical cues distinct when the animation runs quickly.
      source.playbackRate.value = event === 'fire' ? 1.02 : event === 'enemy-fire' ? 1.58 : event === 'hurt' ? .98 + Math.random() * .13 : 1.24;
      source.connect(gain); gain.connect(context.destination);
      source.start();
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      return;
    }
    tone(...tones[event]);
    if (event === 'visitor-cry') tone('sine', 620, 280, .25, .063, .24);
    if (event === 'gun') tone('triangle', 460, 680, .16, .13, .07);
    if (event === 'pickup') tone('triangle', 870, 1170, .18, .14, .062);
    if (event === 'heal') {
      tone('sine', 736, 986, .18, .16, .067);
      tone('triangle', 982, 1314, .21, .115, .122);
    }
  }

  return {
    play,
    updateKamikazeVoices,
    stopKamikazeVoices,
    resume() { return context.resume(); },
    dispose() { if (context.state !== 'closed') void context.close().catch(() => {}); },
  };
}
