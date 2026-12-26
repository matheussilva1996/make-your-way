import * as THREE from 'three';
import { segmentMeshes } from '#shared/track/geometry.js';
import { frameAt } from '#shared/track/frames.js';
import { findObject } from '#shared/objects/catalog.js';
import { objectPose, placementError, snap } from '#shared/objects/placement.js';
import { phaseOf } from '#shared/objects/motion.js';
import { createObject } from '../world/objects.js';
import { toGeometry } from '../world/TrackView.js';
import { OrbitRig } from './OrbitRig.js';

// Montagem no navegador: mostra o trecho escolhido no fim da pista e o objeto no lugar tocado, antes de confirmar.
export class BuildSession {
  #ghost = null; // o que está sendo experimentado
  #choice = { piece: null, flip: false, object: null, segment: 0, s: 0, x: 0 };
  #step = null;
  #tick = 0;
  #ray = new THREE.Raycaster();
  #ghostMaterial = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.72, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  #marker;

  constructor({ stage, track, canvas, view, send, audio }) {
    Object.assign(this, { stage, track, view, send, audio });
    this.orbit = new OrbitRig(stage.camera, canvas);
    this.orbit.onTap = (event) => this.#tap(event, canvas);
    this.#marker = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false }));
    this.#marker.visible = false;
    stage.scene.add(this.#marker);
    view.bind({
      piece: (id) => this.#pickPiece(id),
      flip: () => this.#pickPiece(this.#choice.piece, !this.#choice.flip),
      confirmPiece: () => send({ t: 'piece', id: this.#choice.piece, flip: this.#choice.flip }),
      object: (id) => this.#pickObject(id),
      move: (delta) => this.#moveObject(delta),
      confirmObject: () => { const { object, segment, s, x } = this.#choice; send({ t: 'object', id: object, segment, s, x }); },
      skip: () => send({ t: 'skip' }),
    });
  }

  // Estado novo da sala: a pista pode ter crescido com a escolha de outro jogador.
  sync(state, layout, me) {
    const entering = state.step !== this.#step;
    const grew = layout.count !== this.layout?.count;
    this.layout = layout;
    this.state = state;
    this.#step = state.step;
    this.view.render(state, layout, me);
    if (state.step === 'piece') this.#pickPiece(this.#stillFits() ? this.#choice.piece : this.#firstFit(), this.#choice.flip, entering || grew);
    else if (state.step === 'object') {
      if (entering) this.#startObject(me);
      else this.#showObject();
    } else {
      this.#clearGhost();
      if (entering) this.#overview();
    }
  }

  frame(dt) {
    this.#tick += dt * 60;
    this.track.update(this.#tick);
    this.#ghost?.update?.(this.#tick);
    return this.orbit.update(dt);
  }

  #stillFits() { const { piece } = this.#choice; return piece && this.state.hand.pieces.includes(piece) && this.#sides(piece).length > 0; }
  #sides(piece) { return [false, true].filter((flip) => this.layout.fits(piece, flip)); }
  #firstFit() { return this.state.hand.pieces.find((id) => this.#sides(id).length) ?? null; }

  #pickPiece(id, flip = this.#choice.flip, travel = true) {
    const sides = id ? this.#sides(id) : [];
    if (sides.length === 0) { this.#clearGhost(); this.view.selectPiece(null); return; }
    const side = sides.includes(flip) ? flip : sides[0];
    Object.assign(this.#choice, { piece: id, flip: side });
    this.view.selectPiece(id, { flip: side, canFlip: sides.length > 1 });
    const segment = this.layout.preview(id, side);
    this.#clearGhost();
    this.#ghostMaterial.color.set(this.view.color);
    this.#ghostMaterial.emissive.set(this.view.color);
    const group = new THREE.Group();
    for (const mesh of Object.values(segmentMeshes(segment))) if (!mesh.empty) group.add(new THREE.Mesh(toGeometry(mesh), this.#ghostMaterial));
    this.#ghost = { group };
    this.stage.scene.add(group);
    if (travel) this.#frameSegment(segment, 1.05);
  }

  #frameSegment({ frames }, zoom) {
    const box = new THREE.Box3().setFromPoints(frames.map((f) => new THREE.Vector3().copy(f.p)));
    const { forward, right } = frames[0];
    const from = new THREE.Vector3().copy(forward).multiplyScalar(-0.75).addScaledVector(right, 0.55).setY(0.75);
    this.orbit.look(box.getCenter(new THREE.Vector3()), Math.max(45, box.getSize(new THREE.Vector3()).length() * zoom), from);
  }

  // A pista inteira, vista de cima, enquanto os outros terminam.
  #overview() {
    const frames = this.layout.segments.flatMap((segment) => segment.frames);
    this.#frameSegment({ frames }, 0.8);
  }

  #startObject(me) {
    const mine = this.layout.segments.findLastIndex(({ entry }) => entry.owner === me);
    this.#choice.segment = Math.max(1, mine);
    this.#choice.object = this.state.hand.objects[0];
    this.#resetSpot();
    this.#pickObject(this.#choice.object);
  }

  // Primeiro lugar livre do trecho, a partir do meio.
  #resetSpot() {
    const segment = this.layout.segments[this.#choice.segment];
    const middle = segment.length / 2;
    const options = Array.from({ length: 40 }, (_, i) => middle + (i % 2 ? 1 : -1) * i * 1.2);
    this.#choice.s = options.find((s) => !placementError(segment, { type: 'gelo', s })) ?? middle;
    this.#choice.x = 0;
  }

  #pickObject(id) {
    this.#choice.object = id;
    this.view.selectObject(id);
    this.#showObject(true);
  }

  // Botões ◀ ▶: trecho anterior ou seguinte.
  #moveObject(delta) {
    const { count } = this.layout;
    this.#choice.segment = ((this.#choice.segment - 1 + delta + count) % count) + 1;
    this.#resetSpot();
    this.#showObject(true);
  }

  #showObject(travel = false) {
    const { segment: index, object, s, x } = this.#choice;
    const segment = this.layout.segments[index];
    const placed = snap(segment, object, s, x);
    const error = placementError(segment, placed);
    const pose = objectPose(segment, placed);
    this.#clearGhost();
    this.#ghost = createObject(findObject(object), pose, placed.x < 0 ? -1 : 1, phaseOf(index, placed.s));
    this.stage.scene.add(this.#ghost.group);
    this.#marker.visible = true;
    this.#marker.position.copy(pose.position).y += 0.12;
    this.#marker.quaternion.copy(pose.rotation);
    this.#marker.material.color.set(error ? 0xff3b4e : 0x5dff9b);
    this.view.showSpot({ index, error });
    if (!travel) return;
    const { forward } = frameAt(segment.frames, placed.s);
    this.orbit.look(new THREE.Vector3().copy(pose.position), 34, new THREE.Vector3().copy(forward).multiplyScalar(-0.8).setY(0.9));
  }

  #tap(event, canvas) {
    if (this.#step !== 'object') return;
    const pointer = new THREE.Vector2((event.clientX / canvas.clientWidth) * 2 - 1, 1 - (event.clientY / canvas.clientHeight) * 2);
    this.#ray.setFromCamera(pointer, this.stage.camera);
    const [hit] = this.#ray.intersectObjects(this.track.decks.slice(1), false);
    if (!hit) return;
    Object.assign(this.#choice, { segment: hit.object.userData.segment, x: hit.uv.x, s: hit.uv.y });
    this.#showObject();
    this.audio.beep(520, 0.06);
  }

  #clearGhost() {
    this.#ghost?.group.removeFromParent();
    this.#ghost = null;
    this.#marker.visible = false;
  }

  dispose() {
    this.#clearGhost();
    this.#marker.removeFromParent();
    this.orbit.dispose();
  }
}
