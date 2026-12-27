import * as THREE from 'three';
import { TICK_RATE } from '#shared/config/game.js';
import { CarView } from '../entities/CarView.js';
import { Effects } from '../entities/Effects.js';

const SLOW = { from: -0.45, to: 0.75, speed: 0.3 }; // câmera lenta em volta da batida (s)

// Repete a melhor batida gravada pelo servidor (server/game/CrashRecorder.js), com câmera lenta no impacto.
export class Replay {
  #views = new Map();
  #tick;
  #booms;
  #hit = false;
  #seat = new THREE.Vector3();
  #look = new THREE.Vector3();
  #fresh = true;

  constructor({ stage, track, audio }, clip, players) {
    Object.assign(this, { stage, track, audio, clip });
    this.effects = new Effects(stage.scene);
    this.#tick = clip.frames[0][0];
    this.#booms = [...clip.booms];
    const ids = new Set(clip.frames.flatMap(([, ...cars]) => cars.map(([id]) => id)));
    for (const player of players) if (ids.has(player.id)) this.#views.set(player.id, new CarView(stage.scene, player, player.id === clip.car, stage.theme.dark));
    const start = this.#pose(clip.car, 0) ?? this.#pose(clip.car, clip.frames.length - 1);
    const crash = this.#pose(clip.car, this.#at(clip.tick)) ?? start;
    // câmera ao lado do caminho até a batida, um pouco à frente
    const path = crash.position.clone().sub(start.position).setY(0);
    if (path.lengthSq() < 1) path.set(0, 0, -1).applyQuaternion(crash.rotation).setY(0);
    path.normalize();
    const side = new THREE.Vector3(-path.z, 0, path.x);
    this.#seat.copy(crash.position).addScaledVector(side, 9).addScaledVector(path, 5);
    this.#seat.y += 5.5;
    this.#look.copy(crash.position);
    stage.camera.up.set(0, 1, 0);
  }

  get over() { return this.#tick >= this.clip.frames.at(-1)[0]; }

  #at(tick) {
    const { frames } = this.clip;
    const next = frames.findIndex(([when]) => when >= tick);
    if (next <= 0) return next === 0 ? 0 : frames.length - 1;
    return next - 1 + (tick - frames[next - 1][0]) / (frames[next][0] - frames[next - 1][0]);
  }

  // Pose de um carro num quadro (com fração), ou null se ele não estava na pista.
  #pose(id, at) {
    const { frames } = this.clip;
    const find = (i) => frames[Math.min(i, frames.length - 1)].slice(1).find(([car]) => car === id);
    const a = find(Math.floor(at));
    if (!a) return null;
    const near = find(Math.floor(at) + 1) ?? a;
    const b = Math.hypot(near[1] - a[1], near[2] - a[2], near[3] - a[3]) > 12 ? a : near; // voltou ao checkpoint: não desliza
    const t = at % 1;
    return {
      position: new THREE.Vector3(a[1], a[2], a[3]).lerp(new THREE.Vector3(b[1], b[2], b[3]), t),
      rotation: new THREE.Quaternion(a[4], a[5], a[6], a[7]).normalize().slerp(new THREE.Quaternion(b[4], b[5], b[6], b[7]).normalize(), t),
    };
  }

  frame(dt) {
    const { clip, stage } = this;
    const away = (this.#tick - clip.tick) / TICK_RATE;
    const speed = away > SLOW.from && away < SLOW.to ? SLOW.speed : 1;
    this.#tick += dt * TICK_RATE * speed;
    const at = this.#at(this.#tick);
    for (const [id, view] of this.#views) {
      const pose = this.#pose(id, at);
      view.update(pose ?? { position: view.group.position, rotation: view.group.quaternion }, { visible: Boolean(pose), onGround: false }, stage.camera.position);
      if (id === clip.car && pose) this.#look.lerp(pose.position, this.#fresh ? 1 : 1 - Math.exp(-dt * 9));
    }
    this.#fresh = false;
    if (!this.#hit && this.#tick >= clip.tick) { this.#hit = true; this.audio.crash(1); }
    while (this.#booms[0]?.[0] <= this.#tick) {
      const spot = this.#views.get(this.#booms.shift()[1])?.group.position;
      if (!spot) continue;
      this.effects.explode(spot);
      this.audio.explosion(0.9);
    }
    this.effects.update(dt * speed);
    this.track.update(this.#tick);
    const { camera } = stage;
    camera.position.copy(this.#seat);
    camera.lookAt(this.#look);
    const far = this.#seat.distanceTo(this.#look);
    const fov = Math.max(22, Math.min(62, 620 / Math.max(far, 1))) * (camera.aspect < 1 ? 1.25 : 1); // aproxima quando o carro está longe
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return this.#look;
  }

  dispose() {
    for (const view of this.#views.values()) view.dispose();
    this.effects.dispose();
  }
}
