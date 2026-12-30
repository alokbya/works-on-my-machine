// The player's eyes and feet: keys and mouse become steps and turns, and the camera follows. What the steps mean for
// the story is in ../player.ts.

import { Box3, type Camera, Euler, MathUtils, type Object3D, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3 } from "three";
import { computerSign } from "../../shared/computer-sign.ts";
import type { Game } from "../../shared/parts.ts";
import { PEOPLE, type PersonId } from "../../shared/people.ts";
import type { GameState } from "../../shared/state.ts";
import { Controls } from "../controls.ts";
import type { Hud, Prompt } from "../hud.ts";
import { BOARD, PRINTER, DESK, cubicleOf, direction, distance, DUCK, EYES, insideCubicle, KITCHEN, type Point, type Pose, STAND_UP, START, turnBetween, VISITOR } from "../layout.ts";
import { monitorView, type View } from "../monitor-view.ts";
import { approach, atDuck, atMonitor, coffeeStep, hasAttention, isFree, look, type Own, HEADPHONES_LABEL, rememberPose, sitDown, standUp, takeOut, useCoffeeMachine, useHeadphones, walkedTo } from "../player.ts";
import type { Walker } from "../walker.ts";
import type { Coworker } from "./coworker.ts";

const WALKING = 2.7;
const HURRYING = 4.6;
const TURNING = 2.1;
const ROOM_FOV = 60;
const BLEND_SECONDS = 0.42;
/** Farther than this, the view jumps instead of flying through walls. */
const FARTHEST_BLEND = 3;
const HIGHEST_LOOK = 1.35;
const TALKING_DISTANCE = 2.4;
const TALKING_CLICK_DISTANCE = 9;
/** Meters. A talk ends when the player and the coworker are this much farther apart than at its start. */
const WALKED_AWAY = 2;
/** Radians */
const FACE_ABOVE_MIDDLE = 0.16;
/** A hand on the mouse is never quite still. A smaller movement does not stop the view on its way to someone. */
const STEADY_HAND = 0.01;

const seat = insideCubicle(cubicleOf("player")).seat;

/** Close to the duck and a little above it. The conversation covers the lower part of the view, so the duck is above the middle. */
const DUCK_VIEW = { away: 0.4, above: 0.13, pitch: -0.36, fov: 40 } as const;
const duckView: View = {
  x: DUCK.x - Math.sin(DUCK.yaw) * DUCK_VIEW.away,
  z: DUCK.z - Math.cos(DUCK.yaw) * DUCK_VIEW.away,
  y: DESK.height + DUCK_VIEW.above,
  yaw: DUCK.yaw + Math.PI,
  pitch: DUCK_VIEW.pitch,
  fov: DUCK_VIEW.fov,
};
const angles = new Euler(0, 0, 0, "YXZ");
const goal = { position: new Vector3(), quaternion: new Quaternion(), fov: ROOM_FOV };
const pointer = new Vector2();
const around = new Box3();
const projected = new Vector3();

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const firstName = (person: PersonId): string => PEOPLE[person].name.split(" ")[0]!;

interface Options {
  readonly game: Game;
  readonly own: Own;
  readonly hud: Hud;
  readonly walker: Walker;
  readonly camera: PerspectiveCamera;
  readonly surface: HTMLElement;
  readonly coworkers: readonly Coworker[];
  /** The things on the desk that react to a click. */
  readonly onDesk: Readonly<Record<OnDesk, () => Object3D | null>>;
}

type OnDesk = "notebook" | "duck" | "headphones" | "objects";
type Mode = "monitor" | "duck" | "seat" | "feet";

export class PlayerRig {
  readonly #options: Options;
  readonly #controls: Controls;
  readonly #raycaster = new Raycaster();
  readonly #stop = new AbortController();
  /** The pose of this moment. The saved one is up to a second older. */
  pose: Pose;
  #saved: Pose | null;
  #mode: Mode | null = null;
  #speed = { x: 0, z: 0 };
  #walked = 0;
  #bob = 0;
  #sinceSaved = 0;
  /** Where the view comes from while it moves to a new spot. */
  #blend: { position: Vector3; quaternion: Quaternion; fov: number; part: number } | null = null;
  #glance: { yaw: number; pitch: number } | null = null;
  #greeted: PersonId | null = null;
  #wasActive = false;
  /** Whom the player talked to last, and how far away that person may go. */
  #talk: { readonly with: Coworker; readonly reach: number } | null = null;

  constructor(options: Options) {
    this.#options = options;
    const { game, own, hud, surface } = options;
    this.#saved = own.getState().pose;
    this.pose = this.#saved ?? START.desk;
    this.#controls = new Controls({
      surface,
      isActive: () => hasAttention(game.getState()),
      // The phone is always in the player's pocket, so its key works everywhere and not only where a sign shows it.
      onKey: (key) => hud.press(key) || (key === "P" && takeOut(game, "phone")),
      onClick: (at) => this.#click(at),
      onMouseCaught: (mouseCaught) => hud.set({ mouseCaught }),
    });
    if (import.meta.env.MODE !== "production") {
      // The browser check steers with this. The saved pose is up to a second old.
      Object.assign(surface, { officePose: () => this.pose, officeMoves: () => this.isMoving });
    }
    // Saves the exact spot when the page closes. This runs before the game's own last save, because it catches the
    // event first.
    document.addEventListener("visibilitychange", () => document.hidden && this.#save(), { capture: true, signal: this.#stop.signal });
    surface.addEventListener("pointermove", ({ offsetX, offsetY }) => {
      const { player } = game.getState();
      const canClick = !this.#controls.mouseCaught && isFree(game.getState()) && !game.getState().desk.section && player.place === "desk" && !player.holding;
      surface.style.cursor = canClick && this.#onDeskAt(offsetX, offsetY) ? "pointer" : "";
    }, { signal: this.#stop.signal });
  }

  dispose(): void {
    this.#stop.abort();
    this.#controls.dispose();
    this.#save();
    this.#options.hud.set({ prompts: [], mouseCaught: false });
  }

  catchMouse(): void {
    this.#wasActive = true; // Otherwise the next picture asks again, and on a slow computer that undoes a quick Escape.
    this.#controls.catchMouse();
  }

  #save(): void {
    const { own } = this.#options;
    this.#adopt();
    if (own.getState().pose && this.pose !== this.#saved) {
      rememberPose(own, this.pose, this.#walked);
      this.#saved = this.pose;
      this.#walked = 0;
    }
    this.#sinceSaved = 0;
  }

  /** Runs something that may change the saved pose, and notices whether it is still this one. */
  #tell(action: () => void): void {
    const before = this.pose;
    action();
    if (this.#options.own.getState().pose === before) {
      this.#saved = before;
    }
  }

  /** Takes over a pose that came from the story, or from sitting down and getting up. */
  #adopt(): void {
    const { pose } = this.#options.own.getState();
    if (pose && pose !== this.#saved) {
      if (distance(pose, this.pose) > FARTHEST_BLEND && this.#mode) {
        this.#cut();
      }
      if (pose.seat && !this.pose.seat) {
        this.#controls.letGo(); // Otherwise a key that is still held gets the player up again.
      }
      this.pose = this.#saved = pose;
      this.#speed = { x: 0, z: 0 };
      this.#glance = null;
    }
  }

  #cut(): void {
    const { hud } = this.#options;
    this.#blend = null;
    this.#mode = null;
    hud.set({ cuts: hud.getState().cuts + 1 });
  }

  #onDeskAt(x: number, y: number): OnDesk | undefined {
    const { surface, camera, onDesk } = this.#options;
    pointer.set((x / surface.clientWidth) * 2 - 1, 1 - (y / surface.clientHeight) * 2);
    this.#raycaster.setFromCamera(pointer, camera as Camera);
    return (["duck", "notebook", "headphones", "objects"] as const).find((item) => {
      if (item==="objects" && atMonitor(this.#options.game.getState())) return false;
      const thing = onDesk[item]();
      if (item === "headphones") {
        // Most of them is a gap, and the stand under it takes them back.
        return thing && this.#raycaster.ray.intersectsBox(around.setFromObject(thing));
      }
      return thing?.visible && this.#raycaster.intersectObject(thing, true).length > 0;
    });
  }

  #click(at: { x: number; y: number } | null): "catch-mouse" | "done" {
    const { game, hud, surface, camera } = this.#options;
    const state = game.getState();
    if (!isFree(state) || state.clock.paused || state.desk.section || state.player.holding || this.#greeted) {
      return "done";
    }
    if (state.player.place === "desk") {
      // With a caught mouse, the player aims with the dot in the middle.
      const item = this.#onDeskAt(at?.x ?? surface.clientWidth / 2, at?.y ?? surface.clientHeight / 2);
      if (item==="objects") {
        const object = this.#options.onDesk.objects();
        const point = object && this.#raycaster.intersectObject(object,true)[0]?.point;
        if (point && Math.hypot(point.x-seat.x,point.z-seat.z) < 1.8) {
          const dx = point.x-seat.x;
          const section = point.y < DESK.height ? "box" : dx < -.49 ? "lamp" : dx < 0 ? "picture" :
            point.z > seat.z-.8 ? "build" : dx > .537 ? "plant" : dx > .43 ? "mug" : "notes";
          game.send({type:"desk/acted",action:{type:"view",section}});
        }
        return "done";
      }
      if (item) {
        return (item === "headphones" ? useHeadphones(game) : takeOut(game, item)) ? "done" : "catch-mouse";
      }
    }
    if (atMonitor(state)) {
      look(game, "room");
      return "catch-mouse";
    }
    if (at) {
      // The player clicked on a coworker, or wants to look around.
      const across = ((at.x / surface.clientWidth) * 2 - 1) * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      const person = this.#personAhead(this.pose.yaw - Math.atan(across), TALKING_CLICK_DISTANCE, 0.3);
      if (person) {
        this.#talkTo(person);
        return "done";
      }
      return "catch-mouse";
    }
    const [first] = hud.getState().prompts;
    if (first?.key === "E") {
      first.run?.();
    } else {
      const person = this.#personAhead(this.pose.yaw, TALKING_CLICK_DISTANCE, 0.35);
      if (person) {
        this.#talkTo(person);
      }
    }
    return "done";
  }

  #talkTo(person: PersonId): void {
    const coworker = this.#options.coworkers.find(({ id }) => id === person);
    if (coworker && approach(this.#options.game, person)) {
      this.#controls.releaseMouse(); // The answers can be clicked. The next step catches the mouse again.
      this.#talk = { with: coworker, reach: Math.max(TALKING_DISTANCE, distance(coworker.at, this.pose)) + WALKED_AWAY };
      coworker.wave();
      // The conversation covers the lower part of the view, so the face has to be a little above the middle.
      const eyes = this.pose.seat ? EYES.sitting : EYES.standing;
      const up = Math.atan2(coworker.faceHeight - eyes, distance(coworker.at, this.pose));
      this.#glance = { yaw: direction(this.pose, coworker.at), pitch: up - FACE_ABOVE_MIDDLE };
    }
  }

  /** The nearest coworker in one direction. `width` is half of what counts as that direction, in meters. */
  #personAhead(yaw: number, reach: number, width: number): PersonId | undefined {
    // Nobody can talk to someone who walks away. Whoever is on the way to the player stops for a talk.
    const visitor = this.#options.game.getState().people.visitor?.person;
    return this.#options.coworkers
      .filter(({ id, visible, isOnTheWay, at }) => visible && (!isOnTheWay || id === visitor) && distance(at, this.pose) < reach)
      .filter(({ at }) => Math.abs(turnBetween(yaw, direction(this.pose, at))) < Math.atan(width / Math.max(0.4, distance(at, this.pose))) + 0.05)
      .sort((one, other) => distance(one.at, this.pose) - distance(other.at, this.pose))[0]?.id;
  }

  /** Whether the player walks, turns or is about to, so that the next picture should come soon. */
  get isMoving(): boolean {
    return this.#blend !== null || this.#glance !== null || this.#speed.x !== 0 || this.#speed.z !== 0 || this.#controls.isUsed;
  }

  /**
   * Moves the player and the camera. `drawn` says whether a picture follows. Returns whether the view is still on its
   * way, so that another picture is needed.
   */
  update(seconds: number, width: number, height: number, drawn: boolean): boolean {
    const { game, hud, camera } = this.#options;
    const state = game.getState();
    const active = hasAttention(state);
    if (!active && this.#controls.mouseCaught) {
      this.#controls.releaseMouse();
    }
    this.#adopt();
    this.#greetVisitor(state);
    if (active && !this.#wasActive && !this.#greeted) {
      this.#controls.catchMouse(); // After a standup, a pause, the phone or the notebook, the player can aim at once.
    }
    this.#wasActive = active;
    if (this.#talk && distance(this.#talk.with.at, this.pose) > this.#talk.reach) {
      game.send({ type: "player/walked-away", person: this.#talk.with.id });
      this.#talk = null;
    }
    if (active) {
      const keys = this.#controls.walking();
      this.#turn(seconds, keys.turn);
      this.#move(seconds, keys);
      this.#sinceSaved += seconds;
      if (this.#sinceSaved > 1) {
        this.#save();
      }
    } else {
      this.#controls.takeLook();
    }
    hud.set({ prompts: active ? this.#prompts(game.getState()) : [] });

    const mode: Mode = atMonitor(state) ? "monitor" : atDuck(state) ? "duck" : this.pose.seat ? "seat" : "feet";
    if (mode !== this.#mode) {
      if (this.#mode && !reduceMotion.matches) {
        this.#blend = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov, part: 0 };
      }
      this.#mode = mode;
    }
    this.#aimCamera(mode === "monitor" ? monitorView(width, height) : mode === "duck" ? duckView : this.#ownView(), seconds);
    if (drawn) {
      this.#pointToDesk(state, active, width, height); // Moving this sign makes the browser draw the whole page again.
    }
    return this.#blend !== null || this.#glance !== null;
  }

  #ownView(): View {
    const { x, z, yaw, pitch, seat: sitting } = this.pose;
    const bob = reduceMotion.matches ? 0 : Math.sin(this.#bob * 3.7) * 0.016;
    return { x, z, yaw, pitch, y: sitting ? EYES.sitting : EYES.standing + bob, fov: sitting==="desk" ? Math.min(105, Math.max(ROOM_FOV, MathUtils.radToDeg(2*Math.atan(1.05 / this.#options.camera.aspect)))) : ROOM_FOV };
  }

  #aimCamera(view: View, seconds: number): void {
    const { camera } = this.#options;
    goal.position.set(view.x, view.y, view.z);
    goal.quaternion.setFromEuler(angles.set(view.pitch, view.yaw, 0));
    goal.fov = view.fov;
    if (this.#blend) {
      const blend = this.#blend;
      blend.part = Math.min(1, blend.part + Math.min(seconds, 0.1) / BLEND_SECONDS);
      const eased = blend.part * blend.part * (3 - 2 * blend.part);
      camera.position.lerpVectors(blend.position, goal.position, eased);
      camera.quaternion.slerpQuaternions(blend.quaternion, goal.quaternion, eased);
      // The angle changes evenly in size, not in degrees, so the monitor does not seem to jump at the end.
      camera.fov = Math.exp(MathUtils.lerp(Math.log(blend.fov), Math.log(goal.fov), eased));
      if (blend.part === 1) {
        this.#blend = null;
      }
    } else {
      camera.position.copy(goal.position);
      camera.quaternion.copy(goal.quaternion);
      camera.fov = goal.fov;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Someone waits at the desk, so the player turns to them (PPL-2, PPL-3). */
  #greetVisitor({ player, people }: GameState): void {
    const visitor = people.visitor?.arrived && player.place === "desk" && this.pose.seat === "desk" ? people.visitor.person : null;
    if (visitor && visitor !== this.#greeted) {
      this.#glance = { yaw: direction(this.pose, VISITOR), pitch: 0.2 };
      this.#controls.releaseMouse(); // The player needs the mouse for the conversation.
    }
    this.#greeted = visitor;
  }

  #turn(seconds: number, keys: number): void {
    const { x, y } = this.#controls.takeLook();
    const turn = x + keys * TURNING * Math.min(seconds, 0.1);
    if (Math.abs(turn) + Math.abs(y) > (this.#glance ? STEADY_HAND : 0)) {
      this.#glance = null;
      this.pose = { ...this.pose, yaw: turnBetween(0, this.pose.yaw + turn), pitch: Math.max(-HIGHEST_LOOK, Math.min(HIGHEST_LOOK, this.pose.pitch + y)) };
    } else if (this.#glance) {
      const part = reduceMotion.matches ? 1 : Math.min(1, seconds * 6);
      const left = turnBetween(this.pose.yaw, this.#glance.yaw);
      this.pose = { ...this.pose, yaw: this.pose.yaw + left * part, pitch: this.pose.pitch + (this.#glance.pitch - this.pose.pitch) * part };
      if (Math.abs(left) < 0.01) {
        this.#glance = null;
      }
    }
  }

  #move(seconds: number, { right, forward, hurry }: ReturnType<Controls["walking"]>): void {
    const { game, own, walker, coworkers } = this.#options;
    if (this.pose.seat) {
      if (right !== 0 || forward !== 0) {
        this.#leaveSeat();
      }
      return;
    }
    // Longer steps would let a slow computer walk far in one picture.
    const time = Math.min(seconds, 0.25);
    const pace = hurry ? HURRYING : WALKING;
    const [sin, cos] = [Math.sin(this.pose.yaw), Math.cos(this.pose.yaw)];
    const wanted = { x: (right * cos - forward * sin) * pace, z: (-right * sin - forward * cos) * pace };
    const grip = Math.min(1, time * 12);
    this.#speed.x += (wanted.x - this.#speed.x) * grip;
    this.#speed.z += (wanted.z - this.#speed.z) * grip;
    if (Math.hypot(this.#speed.x, this.#speed.z) < 0.02) {
      if (this.#speed.x !== 0 || this.#speed.z !== 0) {
        this.#speed = { x: 0, z: 0 };
        this.#save();
      }
      return;
    }
    // People are soft: they push the player aside a little, but they can never block the way.
    let [x, z] = [this.#speed.x * time, this.#speed.z * time];
    for (const { at, visible } of coworkers) {
      const away = distance(at, this.pose);
      if (visible && away < 0.55 && away > 0.01) {
        x += ((this.pose.x - at.x) / away) * (0.55 - away) * time * 3;
        z += ((this.pose.z - at.z) / away) * (0.55 - away) * time * 3;
      }
    }
    const next = walker.move(this.pose, x, z);
    const step = distance(next, this.pose);
    this.#walked += step;
    this.#bob += step;
    this.pose = { ...this.pose, x: next.x, z: next.z };
    this.#tell(() => walkedTo(game, own, this.pose));
  }

  #leaveSeat(): void {
    const { game, own } = this.#options;
    standUp(game, own, this.pose.seat === "bathroom-stall" ? 0 : this.pose.yaw);
  }

  /** What the player can do here, with the key for each. */
  #prompts(state: GameState): Prompt[] {
    const { game, own } = this.#options;
    if (this.pose.seat === "desk") {
      return state.people.visitor?.arrived ? [] : [
        { key: "E", label: "Look at the monitor", run: () => look(game, "monitor") },
        { key: "B", label: "My desk", run: () => game.send({type:"desk/acted",action:{type:"view",section:"desk"}}) },
        { key: "N", label: "Open the notebook", run: () => takeOut(game, "notebook") },
        { key: "T", label: "Talk to the duck", run: () => takeOut(game, "duck") },
        { key: "H", label: HEADPHONES_LABEL[state.player.headphones ? "on" : "off"], run: () => useHeadphones(game) },
        { key: "P", label: "Take out your phone", run: () => takeOut(game, "phone") },
        { key: "W", label: "Get up", run: () => this.#leaveSeat() },
      ];
    }
    if (this.pose.seat === "bathroom-stall") {
      return [
        { key: "E", label: "Take out your phone", run: () => takeOut(game, "phone") },
        { key: "W", label: "Leave the stall", run: () => this.#leaveSeat() },
      ];
    }

    const options: { readonly target: Point; readonly reach: number; readonly prompt: Prompt }[] = [
      { target: PRINTER, reach: 1.85, prompt: {key:"E",label:"Check the printer",run:()=>game.send({type:"desk/acted",action:{type:"view",section:"printer"}})} },
      { target: BOARD, reach: 2.4, prompt: {key:"E",label:"Read the team board",run:()=>game.send({type:"desk/acted",action:{type:"view",section:"board"}})} },
      { target: seat, reach: 1.5, prompt: { key: "E", label: "Sit down at your desk", run: () => sitDown(game, own, "desk") } },
      { target: { x: STAND_UP["bathroom-stall"].x, z: 14.9 }, reach: 1.9, prompt: { key: "E", label: "Sit down", run: () => sitDown(game, own, "bathroom-stall") } },
    ];
    const step = coffeeStep(own.getState(), state.clock.minutes);
    options.push({
      target: KITCHEN.machine,
      reach: 2.1,
      prompt: step === "wait"
        ? { key: null, label: "The coffee machine is thinking about it" }
        : { key: "E", label: step === "take" ? "Take your coffee" : "Make a coffee", run: () => useCoffeeMachine(game, own) },
    });
    // The thing that the player looks at wins, and something close by counts more than something far away.
    const best = options
      .map((option) => ({ ...option, away: distance(option.target, this.pose), off: Math.abs(turnBetween(this.pose.yaw, direction(this.pose, option.target))) }))
      .filter(({ away, off, reach }) => away < reach && (off < 1.1 || away < 0.9))
      .sort((one, other) => one.off + one.away * 0.3 - (other.off + other.away * 0.3))[0];
    // People have their own key, so that someone who stands at the coffee machine does not hide it.
    const person = this.#personAhead(this.pose.yaw, TALKING_DISTANCE, 0.45);
    const talk: Prompt[] = person ? [{ key: "T", label: `Talk to ${firstName(person)}`, run: () => this.#talkTo(person) }] : [];
    return best ? [best.prompt, ...talk] : talk;
  }

  /** A small sign that shows the way back to the desk. */
  #pointToDesk(state: GameState, active: boolean, width: number, height: number): void {
    const { hud, camera } = this.#options;
    const { marker } = hud;
    if (!marker) {
      return;
    }
    const away = distance(this.pose, seat);
    // PC-6: someone who waits for the computer sees the sign everywhere else than on their own chair.
    const waits = computerSign(state) !== null;
    const inStall = this.pose.seat === "bathroom-stall";
    const shown = active && (waits ? this.pose.seat !== "desk" && away > 1.2 : !this.pose.seat && away > 3) && state.player.place !== "outside";
    marker.style.visibility = shown ? "visible" : "hidden";
    if (!shown) {
      return;
    }
    projected.set(seat.x, DESK.height + 0.95, seat.z - 0.5).project(camera);
    const behind = projected.z > 1;
    const side = behind ? -Math.sign(projected.x || 1) : projected.x;
    const outside = behind || Math.abs(side) > 0.9;
    const x = (outside ? Math.sign(side) * 0.9 : side) * 0.5 + 0.5;
    const y = inStall ? 0.2 : outside ? 0.42 : Math.max(0.1, Math.min(0.6, 0.5 - projected.y * 0.5));
    marker.style.transform = `translate(${Math.round(x * width)}px, ${Math.round(y * height)}px) translate(-50%, -100%)`;
    marker.dataset["side"] = outside ? (side < 0 ? "left" : "right") : "ahead";
  }

  /** How far the camera swings, for the cup in the player's hand. */
  get step(): number {
    return this.#bob;
  }
}
