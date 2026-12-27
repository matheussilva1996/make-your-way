import { Layout } from '#shared/track/Layout.js';
import { AudioService } from './audio/AudioService.js';
import { canVibrate, setHaptics } from './device/haptics.js';
import { keepAwake } from './device/wakeLock.js';
import { Finale } from './finale/Finale.js';
import { BuildSession } from './build/BuildSession.js';
import { OrbitRig } from './build/OrbitRig.js';
import { InputController } from './input/InputController.js';
import { Connection } from './net/Connection.js';
import { RaceSession } from './race/RaceSession.js';
import { BuildView } from './ui/BuildView.js';
import { Hud } from './ui/Hud.js';
import { JoinView } from './ui/JoinView.js';
import { LobbyView } from './ui/LobbyView.js';
import { ResultsView } from './ui/ResultsView.js';
import { $, el } from './ui/dom.js';
import { QUALITY } from './world/quality.js';
import { loadProfile, saveProfile } from './ui/profile.js';
import { Stage } from './world/Stage.js';
import { TrackView } from './world/TrackView.js';
import * as THREE from 'three';

const SHOWCASE = ['curva', 'loop', 'salto', 'curva-parede', 'parafuso', 'caracol']; // pista de enfeite do menu

// Liga tudo: o estado que o servidor manda decide a tela e a sessão 3D (menu, montagem ou corrida).
export class App {
  #me = null;
  #phase = 'join';
  #session = null; // BuildSession, RaceSession ou a câmera do menu
  #profile = loadProfile();
  #connection = new Connection();
  #audio = new AudioService();
  #canvas = $('#game');
  #replay = null; // gravação da melhor batida, que chega antes do estado do fim da partida

  constructor() {
    this.stage = new Stage(this.#canvas);
    this.stage.setQuality(this.#profile.quality);
    this.track = new TrackView(this.stage.scene);
    this.input = new InputController($('#wheel'), $('#brake'), $('#gas'));
    this.input.mode = this.#profile.mode;
    this.input.sens = this.#profile.sens;
    const send = (message) => this.#connection.send(message);
    this.send = send;
    this.views = {
      join: new JoinView(this.#profile, () => this.#join()),
      lobby: new LobbyView(this.#profile, { send, onMode: (mode) => this.#setMode(mode), onCar: (car) => this.#setCar(car),
        onSensitivity: (level) => this.#setSensitivity(level) }),
      build: new BuildView(),
      results: new ResultsView(send, () => { if (this.#session instanceof Finale) this.#session.skip(); }),
      hud: new Hud(),
    };
    this.views.hud.onCount = (count) => this.#audio.beep(count ? 440 : 880, count ? 0.18 : 0.5);
    this.#connection.onMessage = (message) => this.#receive(message);
    this.#connection.onStatus = (status) => { $('#offline').hidden = status === 'on'; };
    this.#bindKeys();
    this.#bindDevice();
    this.#bindLeave();
    this.#show('join');
    this.#menuScene();
    this.stage.loop((dt) => this.#session?.frame(dt));
  }

  ready() { this.views.join.ready(); }

  #join() {
    saveProfile(this.#profile);
    this.#audio.start();
    keepAwake(true);
    if (this.#profile.mode === 'tilt') this.input.setMode('tilt');
    this.#connection.join({ name: this.#profile.name, car: this.#profile.car });
  }

  async #setMode(mode) {
    this.#profile.mode = mode;
    saveProfile(this.#profile);
    this.views.lobby.showMode();
    if (!await this.input.setMode(mode)) this.views.lobby.showMode('O celular não liberou o sensor de movimento. Escolha outro controle.');
  }

  #setSensitivity(level) {
    this.#profile.sens[this.#profile.mode] = level;
    saveProfile(this.#profile);
    this.views.lobby.showSensitivity();
  }

  #setCar(car) {
    this.#profile.car = car;
    saveProfile(this.#profile);
    this.send({ t: 'car', car });
  }

  // Gráficos (na tela inicial e na sala) e vibração: guardados neste aparelho.
  #bindDevice() {
    const profile = this.#profile;
    const showQuality = () => {
      for (const button of document.querySelectorAll('.quality button')) button.setAttribute('aria-pressed', String(button.dataset.id === profile.quality));
      for (const hint of document.querySelectorAll('.qualityHint')) hint.textContent = QUALITY[profile.quality].hint;
    };
    for (const box of document.querySelectorAll('.quality')) {
      box.append(...Object.entries(QUALITY).map(([id, { label }]) => el('button', { type: 'button', 'data-id': id, text: label, on: () => {
        profile.quality = id;
        saveProfile(profile);
        this.stage.setQuality(id);
        showQuality();
      } })));
    }
    showQuality();
    const haptics = $('#haptics');
    const showHaptics = () => {
      setHaptics(profile.haptics);
      haptics.textContent = `📳 Vibração: ${profile.haptics ? 'ligada' : 'desligada'}`;
      haptics.setAttribute('aria-pressed', String(profile.haptics));
    };
    haptics.hidden = !canVibrate;
    haptics.addEventListener('click', () => { profile.haptics = !profile.haptics; saveProfile(profile); showHaptics(); });
    showHaptics();
  }

  #bindKeys() {
    const race = (action) => () => { if (this.#session instanceof RaceSession) this.#session[action](); };
    const actions = { c: race('nextCamera'), r: race('resetCar'), ' ': () => this.input.usePower() };
    window.addEventListener('keydown', (event) => { if (!event.repeat && event.target.tagName !== 'INPUT') actions[event.key.toLowerCase()]?.(); });
    $('#camera').addEventListener('click', race('nextCamera'));
    $('#resetCar').addEventListener('click', race('resetCar'));
    $('#power').addEventListener('pointerdown', () => this.input.usePower());
    const sound = $('#sound');
    const label = (muted) => { sound.textContent = muted ? '🔇' : '🔊'; };
    label(this.#audio.muted);
    sound.addEventListener('click', () => label(this.#audio.toggle()));
  }

  // "Sair" pede um segundo toque, para ninguém largar a corrida sem querer.
  #bindLeave() {
    const button = $('#leave');
    let timer;
    const disarm = () => { clearTimeout(timer); button.textContent = 'Sair'; button.classList.remove('armed'); };
    button.addEventListener('click', () => {
      button.blur(); // espaço é o poder na corrida: não pode apertar este botão
      if (!button.classList.contains('armed')) {
        button.textContent = 'Sair mesmo?';
        button.classList.add('armed');
        timer = setTimeout(disarm, 3000);
        return;
      }
      disarm();
      if (this.#connection.send({ t: 'leave' })) return; // o servidor responde 'left'
      this.#connection.stop();
      this.#backToStart();
    });
  }

  // Volta para a tela inicial. waiting: a partida segue sem a gente.
  #backToStart(waiting = false) {
    this.#me = null;
    keepAwake(false);
    this.#audio.rain(false);
    this.#phase = 'join';
    this.#menuScene();
    this.views.join.message('');
    this.views.join.waiting(waiting);
    this.#show('join');
  }

  #receive(message) {
    if (message.t === 'welcome') this.#me = message.id;
    else if (message.t === 'left') {
      if (!message.waiting) this.#connection.stop(); // esperando, a conexão fica aberta para o aviso de sala livre
      this.#backToStart(message.waiting);
    } else if (message.t === 'free') {
      this.#connection.stop();
      this.views.join.waiting(false);
    }
    else if (message.t === 'snap') { if (this.#session instanceof RaceSession) this.#session.onSnapshot(message); }
    else if (message.t === 'replay') this.#replay = message;
    else if (message.t === 'refused') this.#toast(message.reason);
    else if (message.t === 'crash') this.#toast(`A pista de ${message.name} bateu! A montagem da rodada recomeçou.`);
    else if (message.t === 'full') {
      this.#connection.stop();
      this.#show('join');
      this.views.join.message(`A sala está cheia (${message.max} jogadores). Tente de novo daqui a pouco.`);
    } else if (message.t === 'state') this.#onState(message);
  }

  #onState(state) {
    const layout = new Layout(state.layout, { walls: state.walls, wet: state.wet });
    const entering = this.#phase !== state.phase || this.#round !== state.round;
    this.#phase = state.phase;
    this.#round = state.round;
    const colors = Object.fromEntries(state.players.map(({ id, color }) => [id, color]));
    if (entering) this.#endSession();
    this.#audio.rain(state.phase === 'race' && state.wet);
    if (state.phase === 'lobby') {
      this.#replay = null;
      if (entering || this.#look !== state.scene + state.wet) this.#menuScene(state);
      this.views.lobby.render(state, this.#me);
    } else {
      this.#dress(state, layout);
      if (!(this.#session instanceof Finale)) this.track.sync(layout, colors, state.phase !== 'build');
      if (state.phase === 'build') {
        this.#session ??= new BuildSession({ stage: this.stage, track: this.track, canvas: this.#canvas, view: this.views.build, send: this.send, audio: this.#audio });
        this.#session.sync(state, layout, this.#me);
      }
      if (state.phase === 'race' && entering) {
        this.#session = new RaceSession({ stage: this.stage, track: this.track, input: this.input, audio: this.#audio, hud: this.views.hud, send: this.send }, state, layout, this.#me);
      }
      if (state.phase === 'results') {
        if (!this.#session) this.#startResults(state, layout, colors);
        this.views.results.render(state, this.#me);
      }
    }
    this.#show(state.phase === 'race' ? 'hud' : state.phase);
  }
  #round = 0;

  // Depois de uma rodada, um passeio pela pista; no fim da partida, replay e pódio.
  #startResults(state, layout, colors) {
    const { results } = this.views;
    results.replay(null);
    if (!state.final) { this.#session = this.#orbitOver(layout); return; }
    const clip = this.#replay?.frames.length > 8 ? this.#replay : null;
    const game = { stage: this.stage, track: this.track, audio: this.#audio };
    if (clip) results.replay(state.players.find(({ id }) => id === clip.car)?.name ?? '');
    this.#session = new Finale(game, state, layout, colors, clip, () => { results.replay(null); results.render(state, this.#me); });
  }

  #look = '';

  // Cenário e tempo escolhidos na sala.
  #dress({ scene, wet }, layout) {
    this.#look = scene + wet;
    this.stage.setScene(scene, wet, layout);
    this.track.setLook({ wet, neon: this.stage.theme.neon });
  }

  #endSession() {
    this.#session?.dispose();
    this.#session = null;
  }

  #menuScene(state = { scene: 'mar', wet: false }) {
    const layout = new Layout();
    for (const piece of SHOWCASE) for (const flip of [false, true]) if (layout.fits(piece, flip)) { layout.add({ piece, flip, owner: layout.count, objects: [] }); break; }
    this.track.sync(layout, ['#ff5a36', '#2f9bff', '#ffc928', '#39c46a', '#c063ff', '#ff6fb5'], true);
    this.#dress(state, layout);
    this.#endSession();
    this.#session = this.#orbitOver(layout);
  }

  // Câmera que passeia em volta da pista inteira (menu e ranking).
  #orbitOver(layout) {
    const box = new THREE.Box3().setFromPoints(layout.segments.flatMap(({ frames }) => frames.map(({ p }) => new THREE.Vector3().copy(p))));
    const center = box.getCenter(new THREE.Vector3());
    const distance = Math.min(260, box.getSize(new THREE.Vector3()).length() * 0.62);
    const rig = new OrbitRig(this.stage.camera, this.#canvas);
    const direction = new THREE.Vector3();
    let time = 0;
    return {
      frame: (dt) => {
        time += dt;
        this.track.update(time * 60);
        rig.look(center, distance, direction.set(Math.sin(time * 0.06 + 0.8), 0.5, Math.cos(time * 0.06 + 0.8)), true);
        return rig.update(dt);
      },
      dispose: () => rig.dispose(),
    };
  }

  #show(name) {
    for (const screen of document.querySelectorAll('[data-screen]')) screen.hidden = screen.dataset.screen !== name;
    $('#leave').hidden = name === 'join';
  }

  #toast(text) {
    const toast = $('#toast');
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
  }
  #toastTimer;
}
