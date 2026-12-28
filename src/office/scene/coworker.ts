// One coworker: the figure, its animations, and the walk from place to place. The story decides where everyone is.
// This file only draws the way there, and the time a walk takes comes from the story's clock, so a pause or a reload
// does not break it.

import { AnimationClip, AnimationMixer, type AnimationAction, type Bone, type BufferGeometry, type KeyframeTrack, type Material, type MeshLambertMaterial, Mesh, type Object3D, Quaternion, QuaternionKeyframeTrack, type SkinnedMesh, Sphere, Vector3, VectorKeyframeTrack } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { PersonPlace, Whereabouts } from "../../shared/office.ts";
import type { PersonId } from "../../shared/people.ts";
import { clockPace, type GameState } from "../../shared/state.ts";
import { STAGES } from "../../shared/story.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../../shared/time.ts";
import { COWORKER_SPOTS, DESK, distance, direction, type Point, type Spot, turnBetween, VISITOR, WAY_OUT } from "../layout.ts";
import { alongPath, findPath, pathLength } from "../paths.ts";

/** Meters per second */
const WALKING = 1.35;
const HURRYING = 2.3;
/** Real seconds in one story minute. More than usual while a coffee helps the player, so everyone walks as always. */
const secondsPerMinute = (state: GameState): number => REAL_MS_PER_STORY_MINUTE / 1000 / clockPace(state);
/** Everyone has their own height. The original figures are all 1.83 meters. */
const SIZE: Readonly<Record<PersonId, number>> = { diane: 0.935, marcus: 1.0, gwen: 0.9, sam: 0.945 };
/** How far one step of the walking animation goes, compared with its speed. */
const STRIDE = 1.45;

type Motion = "Idle" | "Walk" | "Wave" | "Sit";

const up = new Vector3(0, 1, 0);
const a = new Vector3();
const b = new Vector3();
const turn = new Quaternion();
const parentTurn = new Quaternion();

function spotFor(person: PersonId, place: PersonPlace): Spot {
  switch (place) {
    case "player-desk":
      return VISITOR;
    case "gone-home":
      return WAY_OUT;
    default:
      return COWORKER_SPOTS[person][place];
  }
}

/** Turns a bone so that the next one lies in the given direction, as seen from the figure. */
function aim(bone: Object3D, next: Object3D, x: number, y: number, z: number): void {
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(a);
  next.getWorldPosition(b).sub(a).normalize();
  turn.setFromUnitVectors(b, a.set(x, y, z).normalize());
  bone.getWorldQuaternion(parentTurn);
  turn.multiply(parentTurn);
  bone.parent!.getWorldQuaternion(parentTurn).invert();
  bone.quaternion.copy(parentTurn.multiply(turn));
  bone.updateWorldMatrix(false, true);
}

/** Bends an arm so that the hand arrives at a point. `elbow` says to which side the elbow goes. */
function reach(upper: Object3D, lower: Object3D, hand: Object3D, target: Vector3, elbow: Vector3): void {
  upper.updateWorldMatrix(true, true);
  const [shoulder, middle, end] = [upper, lower, hand].map((bone) => bone.getWorldPosition(new Vector3())) as [Vector3, Vector3, Vector3];
  const [first, second] = [shoulder.distanceTo(middle), middle.distanceTo(end)];
  const way = target.clone().sub(shoulder);
  const length = Math.min(way.length(), (first + second) * 0.995);
  way.normalize();
  const along = (first ** 2 - second ** 2 + length ** 2) / (2 * length);
  const aside = elbow.clone().addScaledVector(way, -elbow.dot(way)).normalize();
  const bend = way.clone().multiplyScalar(along).addScaledVector(aside, Math.sqrt(Math.max(0, first ** 2 - along ** 2)));
  aim(upper, lower, bend.x, bend.y, bend.z);
  const rest = way.multiplyScalar(length).sub(bend);
  aim(lower, hand, rest.x, rest.y, rest.z);
}

/** Turns a bone that points forward around its own length. */
function roll(bone: Object3D, angle: number): void {
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(turn).premultiply(new Quaternion().setFromAxisAngle(a.set(0, 0, 1), angle));
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(parentTurn).invert().multiply(turn));
  bone.updateWorldMatrix(false, true);
}

/** The packs have no sitting animation, so this makes one: someone at a desk who types and looks up now and then. */
function sittingClip(root: Object3D, size: number): AnimationClip {
  const bone = (name: string) => root.getObjectByName(name)!;
  const all: Bone[] = [];
  root.traverse((child) => (child as Bone).isBone && all.push(child as Bone));
  const standing = all.map((one) => ({ one, position: one.position.clone(), quaternion: one.quaternion.clone() }));

  root.updateWorldMatrix(true, true);
  const knees = { L: bone("LowerLegL").getWorldPosition(new Vector3()), R: bone("LowerLegR").getWorldPosition(new Vector3()) };
  const feet = { L: bone("FootL").getWorldPosition(new Vector3()), R: bone("FootR").getWorldPosition(new Vector3()) };
  const hips = bone("UpperLegL").getWorldPosition(new Vector3()).y;
  bone("Body").position.y -= hips - 0.56 / size;
  bone("Body").position.z -= 0.1;
  for (const [side, out] of [["L", 1], ["R", -1]] as const) {
    aim(bone(`UpperLeg${side}`), bone(`LowerLeg${side}`), 0.12 * out, -0.06, 1);
    // The lower leg ends where the foot begins, and no bone marks that point. The foot itself is not part of the leg.
    const knee = bone(`LowerLeg${side}`).getWorldPosition(new Vector3());
    const foot = bone(`Foot${side}`);
    foot.position.copy(foot.parent!.worldToLocal(knee.clone().add(feet[side]).sub(knees[side]).setY(feet[side].y)));
    const shin = bone(`LowerLeg${side}`);
    shin.getWorldQuaternion(turn);
    const down = new Vector3(0, 1, 0).applyQuaternion(turn); // A bone points along its own y axis.
    turn.premultiply(new Quaternion().setFromUnitVectors(down.normalize(), a.set(0, -1, -0.04).normalize()));
    shin.quaternion.copy(shin.parent!.getWorldQuaternion(parentTurn).invert().multiply(turn));
    reach(bone(`UpperArm${side}`), bone(`LowerArm${side}`), bone(`Wrist${side}`), new Vector3(0.13 * out, (DESK.height + 0.06) / size, 0.47 / size), new Vector3(0.45 * out, -1, -0.2));
    // Palms down, on the keyboard
    roll(bone(`LowerArm${side}`), 0.7 * out);
    roll(bone(`Wrist${side}`), 0.8 * out);
  }

  const keys = [0, 0.18, 0.36, 0.54, 0.72, 0.9, 1.08, 1.26, 3.4, 3.9, 5.6, 6.1, 7];
  /** How far each hand lifts at each moment, and how far the head turns and nods. */
  const hands = { L: [0, 1, 0, 0.7, 0, 1, 0.2, 0, 0, 0, 0, 0, 0], R: [0.8, 0, 1, 0, 0.9, 0, 0.8, 0, 0, 0, 0, 0, 0.8] };
  const head = [0.1, 0.1, 0.1, 0.12, 0.12, 0.1, 0.1, 0.1, 0.1, -0.1, -0.1, 0.1, 0.1];
  const headTurn = [0, 0, 0.03, 0.03, 0, 0, 0, 0, 0, 0.25, 0.3, 0, 0];
  const tracks: KeyframeTrack[] = all.flatMap((one) => {
    const base = one.quaternion.clone();
    let turns = [base.x, base.y, base.z, base.w];
    let times = [0];
    const side = one.name.endsWith("L") ? "L" : "R";
    const moves = one.name === `LowerArm${side}` ? hands[side].map((lift) => ({ nod: -lift * 0.07, turn: 0 })) : one.name === "Head" ? head.map((nod, at) => ({ nod, turn: headTurn[at]! })) : undefined;
    if (moves) {
      times = keys;
      one.parent!.getWorldQuaternion(parentTurn);
      const back = parentTurn.clone().invert();
      turns = moves.flatMap((move) => {
        const extra = new Quaternion().setFromAxisAngle(up, move.turn).multiply(new Quaternion().setFromAxisAngle(a.set(1, 0, 0), move.nod));
        const next = back.clone().multiply(extra).multiply(parentTurn).multiply(base);
        return [next.x, next.y, next.z, next.w];
      });
    }
    return [new QuaternionKeyframeTrack(`${one.name}.quaternion`, times, turns), new VectorKeyframeTrack(`${one.name}.position`, [0], one.position.toArray())];
  });
  for (const { one, position, quaternion } of standing) {
    one.position.copy(position);
    one.quaternion.copy(quaternion);
  }
  return new AnimationClip("Sit", 7, tracks);
}

/** Someone's way to the next place, in story minutes. */
interface Walk {
  readonly path: readonly Point[];
  readonly length: number;
  readonly start: number;
  readonly end: number;
}

export class Coworker {
  readonly id: PersonId;
  readonly root: Object3D;
  /** Where the figure stands now. */
  readonly at = { x: 0, z: 0, yaw: 0 };
  readonly #mixer: AnimationMixer;
  readonly #actions: Readonly<Record<Motion, AnimationAction>>;
  readonly #head: Object3D;
  /** How the animation holds the head, before it turns to the player. */
  readonly #headPose: Quaternion;
  #motion: Motion | null = null;
  #whereabouts: Whereabouts | null = null;
  #walk: Walk | null = null;
  #waving = 0;
  #headTurn = 0;

  constructor(id: PersonId, model: GLTF, material: MeshLambertMaterial, footShadow: BufferGeometry, footMaterial: Material) {
    this.id = id;
    this.root = model.scene;
    const figure = this.root.children[0]!;
    this.root.traverse((child) => {
      if ((child as SkinnedMesh).isSkinnedMesh) {
        const mesh = child as SkinnedMesh;
        mesh.material = material;
        // Big enough for every pose, so that three.js does not have to measure the figure again.
        mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.3);
      }
    });
    this.#head = this.root.getObjectByName("Head")!;
    this.#headPose = this.#head.quaternion.clone();
    this.#mixer = new AnimationMixer(this.root);
    const clip = (name: string) => this.#mixer.clipAction(model.animations.find((animation) => animation.name === name)!);
    const idle = clip("Idle");
    idle.play();
    this.#mixer.update(0);
    this.#actions = { Idle: idle, Walk: clip("Walk"), Wave: clip("Wave"), Sit: this.#mixer.clipAction(sittingClip(this.root, SIZE[id])) };
    idle.stop();
    figure.scale.setScalar(SIZE[id]);
    const shadow = new Mesh(footShadow, footMaterial);
    shadow.position.y = 0.012;
    shadow.rotation.x = -Math.PI / 2;
    this.root.add(shadow);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  isWalking(minutes: number): boolean {
    return this.#walk !== null && minutes >= this.#walk.start;
  }

  /** Whether this person walks somewhere, or is about to. */
  get isOnTheWay(): boolean {
    return this.#walk !== null;
  }

  /** How high the face is above the floor, in meters. */
  get faceHeight(): number {
    return this.#head.getWorldPosition(a).y + 0.1;
  }

  wave(): void {
    if (this.#motion === "Idle") {
      this.#waving = 1.6;
    }
  }

  /** Moves everything forward. `minutes` is the story's clock, and `seconds` is the real time since the last picture. */
  update(state: GameState, minutes: number, seconds: number, player: Point): void {
    const whereabouts = state.people.whereabouts[this.id];
    if (whereabouts !== this.#whereabouts) {
      this.#plan(state, whereabouts, minutes);
      this.#whereabouts = whereabouts;
    }
    const near = distance(player, this.at);
    const target = spotFor(this.id, whereabouts.place);
    let motion: Motion = whereabouts.place === "own-desk" ? "Sit" : "Idle";
    let yaw = target.yaw;
    if (this.#walk && minutes < this.#walk.end) {
      const { path, length, start, end } = this.#walk;
      const done = Math.max(0, (minutes - start) / (end - start));
      if (done > 0) {
        const { at, from, to } = alongPath(path, done * length);
        this.at.x = at.x;
        this.at.z = at.z;
        motion = "Walk";
        yaw = direction(from, to);
        this.#actions.Walk.timeScale = length / ((end - start) * secondsPerMinute(state)) / STRIDE;
      } else {
        motion = this.#motion ?? motion;
        yaw = this.at.yaw;
      }
      this.root.visible = true;
    } else {
      this.#walk = null;
      this.at.x = target.x;
      this.at.z = target.z;
      this.root.visible = whereabouts.place !== "gone-home";
      if (motion === "Idle" && near < 3.5) {
        yaw = direction(this.at, player);
      }
    }
    if (!this.root.visible) {
      return;
    }
    if (this.#waving > 0 && motion === "Idle") {
      this.#waving -= seconds;
      motion = "Wave";
    }
    const first = this.#motion === null;
    this.#play(motion);
    this.at.yaw += turnBetween(this.at.yaw, yaw) * (first ? 1 : Math.min(1, seconds * 7));
    this.root.position.set(this.at.x, 0, this.at.z);
    this.root.rotation.y = this.at.yaw + Math.PI;
    // The mixer leaves a bone alone while the animation's own value stands still. Without this line, the turn of the last
    // picture would stay, the next one would come on top, and the head would spin.
    this.#head.quaternion.copy(this.#headPose);
    this.#mixer.update(first ? this.id.length * 1.7 : Math.min(seconds, 0.2));
    this.#headPose.copy(this.#head.quaternion);
    this.#lookAt(player, near, motion, seconds);
  }

  #plan(state: GameState, { place, from, arrivesAt }: Whereabouts, minutes: number): void {
    const target = spotFor(this.id, place);
    const known = this.#whereabouts !== null;
    // When a stage starts, the story puts everyone in place at once. After a standup they walk instead, which looks
    // better, and nothing in the story waits for it.
    const jumps = place === from && !(known && STAGES[state.story.stage].free);
    // A copy, because the path keeps its first point, and `at` moves with every picture.
    const start = known ? { x: this.at.x, z: this.at.z } : spotFor(this.id, from);
    if (jumps || (!known && minutes >= arrivesAt) || distance(start, target) < 0.05) {
      this.#walk = null;
      return;
    }
    const path = findPath(start, target);
    const length = pathLength(path);
    const natural = length / WALKING / secondsPerMinute(state);
    if (known) {
      // Someone who has said goodbye at the player's desk goes at once, and does not stand there for a while.
      const atOnce = place === from || from === "player-desk";
      const end = atOnce ? minutes + natural : Math.max(arrivesAt, minutes + length / HURRYING / secondsPerMinute(state));
      this.#walk = { path, length, start: Math.max(minutes, end - natural), end };
    } else {
      this.at.x = start.x;
      this.at.z = start.z;
      this.#walk = { path, length, start: arrivesAt - natural, end: arrivesAt };
    }
  }

  #play(motion: Motion): void {
    if (motion === this.#motion) {
      return;
    }
    const next = this.#actions[motion].reset().play();
    if (this.#motion) {
      next.crossFadeFrom(this.#actions[this.#motion], 0.28, false);
    } else {
      next.time = this.id.length;
    }
    this.#motion = motion;
  }

  /** People look at someone who comes close. */
  #lookAt(player: Point, near: number, motion: Motion, seconds: number): void {
    const wanted = near < 2.8 && motion !== "Walk" ? turnBetween(this.at.yaw, direction(this.at, player)) : 0;
    const reachable = Math.abs(wanted) < 2 ? Math.max(-1.15, Math.min(1.15, wanted)) : 0;
    this.#headTurn += (reachable - this.#headTurn) * Math.min(1, seconds * 5);
    if (Math.abs(this.#headTurn) > 0.01) {
      this.root.updateWorldMatrix(false, true);
      this.#head.parent!.getWorldQuaternion(parentTurn);
      turn.copy(parentTurn).invert().multiply(new Quaternion().setFromAxisAngle(up, this.#headTurn)).multiply(parentTurn);
      this.#head.quaternion.premultiply(turn);
    }
  }
}
