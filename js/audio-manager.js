export class AudioManager {
  constructor(scene) {
    this._scene = scene;
    this._music = null;
    this._userMusicVol = scene.game.registry.get("userMusicVol") ?? 1;
    this._meteringEnabled = false;
    this._analyser = null;
    this._meterBuffer = null;
    this._meterValue = 0.1;
    this._lastAudio = 0.1;
    this._lastPeak = 0;
    this._silenceCounter = 0;
  }

  _effectiveVolume() {
    return 0.8 * this._userMusicVol;
  }

  startMusic() {
    if (this._music) {
      this._music.stop();
      this._music.destroy();
    }
    this._music = this._scene.sound.add("stereo_madness", { loop: true, volume: this._effectiveVolume() });
    this._music.play();
    this._setupAnalyser();
  }

  stopMusic() {
    if (this._music) this._music.stop();
  }

  pauseMusic() {
    if (this._music && this._music.isPlaying) this._music.pause();
  }

  resumeMusic() {
    if (this._music && this._music.isPaused) this._music.resume();
  }

  getUserMusicVolume() {
    return this._userMusicVol;
  }

  setUserMusicVolume(volume) {
    this._userMusicVol = volume;
    this._scene.game.registry.set("userMusicVol", volume);
    if (this._music) this._music.volume = this._effectiveVolume();
  }

  getMusicVolume() {
    return this._effectiveVolume();
  }

  setMusicVolume(volume) {
    this.setUserMusicVolume(volume / 0.8);
  }

  fadeInMusic(duration = 1000) {
    if (this._music) {
      this._music.stop();
      this._music.destroy();
    }
    this._music = this._scene.sound.add("stereo_madness", { loop: true, volume: 0 });
    this._music.play();
    this._setupAnalyser();
    this._scene.tweens.add({ targets: this._music, volume: this._effectiveVolume(), duration });
  }

  fadeOutMusic(duration = 1500) {
    if (!this._music || !this._music.isPlaying) return;
    const music = this._music;
    music.setLoop(false);
    this._scene.tweens.add({
      targets: music,
      volume: 0,
      duration,
      onComplete: () => {
        music.stop();
      },
    });
  }

  playEffect(key, config = {}) {
    const sfxVolume = this._scene._sfxVolume !== undefined ? this._scene._sfxVolume : 1;
    config.volume = (config.volume || 1) * sfxVolume;
    this._scene.sound.play(key, config);
  }

  _setupAnalyser() {
    const ctx = this._scene.sound.context;
    if (!ctx) return;
    this._analyser = ctx.createAnalyser();
    this._analyser.fftSize = 2048;
    this._meterBuffer = new Float32Array(this._analyser.fftSize);
    this._scene.sound.masterVolumeNode.connect(this._analyser);
    this._meteringEnabled = true;
  }

  update(dt) {
    if (!this._meteringEnabled || !this._analyser) return;
    this._analyser.getFloatTimeDomainData(this._meterBuffer);
    let peak = 0;
    for (let i = 0; i < this._meterBuffer.length; i++) {
      const absVal = Math.abs(this._meterBuffer[i]);
      if (absVal > peak) peak = absVal;
    }
    const volume = this._effectiveVolume();
    if (volume > 0) peak /= volume;
    this._meterValue = 0.1 + peak;
    const factor = 60 * dt;
    if (
      this._silenceCounter < 3 ||
      this._meterValue < 1.1 * this._lastAudio ||
      (this._meterValue < 0.95 * this._lastPeak && this._lastAudio > 0.2 * this._lastPeak)
    ) {
      this._meterValue = this._lastAudio * Math.pow(0.92, factor);
    } else {
      this._silenceCounter = 0;
      this._lastPeak = this._meterValue;
      this._meterValue *= Math.pow(1.46, factor);
    }
    if (this._meterValue <= 0.1) this._lastPeak = 0;
    this._lastAudio = this._meterValue;
    this._silenceCounter++;
  }

  getMeteringValue() {
    return this._meterValue;
  }

  reset() {
    this._meterValue = 0.1;
    this._lastAudio = 0.1;
    this._lastPeak = 0;
    this._silenceCounter = 0;
    this.stopMusic();
  }
}