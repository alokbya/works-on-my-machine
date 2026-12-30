// The 3D office. index.tsx does not import this file directly, so three.js and the models load after the first screen.

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { Belongings } from "./Belongings.tsx";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BufferAttribute, BufferGeometry, Color, type DirectionalLight, DirectionalLight as Sun, type Group, HemisphereLight, type Mesh, MeshBasicMaterial, MeshLambertMaterial, NeutralToneMapping, type Object3D, type PerspectiveCamera, PlaneGeometry, PointLight, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import { PERSON_IDS } from "../../shared/people.ts";
import { coffeeHelps, computerPhase, type GameState, restartDone } from "../../shared/state.ts";
import { type Light, lightAt } from "../daylight.ts";
import type { Hud } from "../hud.ts";
import { FLOOR, NEAREST } from "../layout.ts";
import { monitorBox } from "../monitor-box.ts";
import { screenShape } from "../monitor-view.ts";
import { atMonitor, type OfficeState } from "../player.ts";
import { createWalker } from "../walker.ts";
import dianeUrl from "../models/diane.glb?url";
import furnitureUrl from "../models/furniture.glb?url";
import gwenUrl from "../models/gwen.glb?url";
import marcusUrl from "../models/marcus.glb?url";
import samUrl from "../models/sam.glb?url";
import { buildFloor, type Furniture } from "./build-floor.ts";
import { Coworker } from "./coworker.ts";
import { Outside, OutsideView } from "./Outside.tsx";
import { COFFEE_IN_HAND, coffeeOnDesk, PlayerDesk } from "./PlayerDesk.tsx";
import { PlayerRig } from "./player-rig.ts";
import { printScreens, printSigns } from "./signs.ts";
import { Steam } from "./steam.ts";
import { SmoothClock } from "./story-clock.ts";
import { ceilingTexture, floorTexture, footShadowTexture, steamTexture } from "./surfaces.ts";

const PEOPLE_URLS = [dianeUrl, marcusUrl, gwenUrl, samUrl]; // In the order of PERSON_IDS

/** The lamps in the ceiling, from left to right and from front to back. */
const LAMPS: readonly (readonly [x: number, z: number])[] = [
  ...[1.2, 4.6, 8.6, 12.6, 16.6, 20.2, 22.8].flatMap((x) => [1.2, 4, 6.1, 8.4, 10.9].map((z) => [x, z] as const)),
  [3.4, 13.8], [6.4, 13.8], [10, 13.8], [13, 13.2],
];

/**
 * Pictures are drawn all the time only while the player looks around the room. At the monitor, in front of the duck,
 * and behind the phone or the notebook, a new one is drawn only when something changes.
 */
const moves = (state: GameState): boolean =>
  !state.clock.paused && !state.desk.section && !state.player.holding && !atMonitor(state) && state.player.place !== "outside" && state.story.stage !== "score";

/**
 * How much work a picture may be, from the best to the cheapest. The game starts with the first one, and goes on to the
 * next when pictures come too slowly. Without a graphics card it starts with the last one, because the processor then
 * draws every picture and also has to run the rest of the game.
 */
const QUALITIES = [
  { pixels: [1, 1.5] as [number, number], shadows: "percentage", sparing: false },
  { pixels: 0.6, shadows: "basic", sparing: false },
  { pixels: 0.5, shadows: "basic", sparing: true },
] as const;

/** `sparing` draws a new picture only when there is something to see. Walking and the prompts keep their pace. */
const SPARING = {
  /** Seconds between two pictures while the player walks or turns, and while only someone else moves. */
  moving: 1 / 12,
  watching: 1 / 5,
  /** After the last movement, people still turn their heads. Then they stand still until something happens. */
  settling: 1.2,
};

/** While the coffee helps, its steam also moves beside the monitor. That is seconds between two pictures. */
const STEAM = 1 / 10;
/** The steam gets thinner in the last story minutes. */
const STEAM_FADES = 3;

/** Too slow: on average more than this many seconds per picture. Some browsers draw only 30 per second to save power. */
const SLOW = 1 / 22;
/** The first pictures are always slow. After those, the game looks at this many. */
const WARMING_UP = 15;
const MEASURED = 30;

/** Sun, sky and lamps for one moment. */
class Lighting {
  readonly sun: DirectionalLight = new Sun("#fff", 0);
  readonly room = new HemisphereLight("#fff", "#fff", 1);
  /** A little light from the front, so that faces and boxes keep their shape on a cloudy day too. */
  readonly fill = new Sun("#fff", 0);
  /** The lamp above the player's cubicle, the last one that is still on in the evening. */
  readonly desk = new PointLight("#ffdca8", 0, 9, 1.6);
  readonly lamps = new MeshBasicMaterial({ color: "#fff" });
  readonly screens = new MeshBasicMaterial({ map: null });
  /** Lamps in a ceiling do not shine on it, so its brightness is set by hand. */
  readonly ceiling = new MeshBasicMaterial({ map: null });

  constructor() {
    const { sun, fill, desk } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 70 });
    sun.target.position.set(FLOOR.width / 2, 1, FLOOR.depth / 2 - 2);
    fill.position.set(4, 7, 14);
    fill.target.position.set(12, 0, 6);
    desk.position.set(8.8, 2.4, 4.1);
  }

  show(light: Light, late: boolean): void {
    const { sun, room, fill, desk, lamps } = this;
    const [x, y, z] = light.sun;
    sun.position.copy(sun.target.position).add({ x: x * 35, y: Math.max(y, 0.02) * 35, z: z * 35 });
    sun.color.setRGB(...light.sunColor, "srgb");
    sun.intensity = light.sunStrength * 4.6;
    const sky = new Color().setRGB(...light.skyTop, "srgb").lerp(new Color("#ffffff"), 0.55);
    room.color.set("#fff4e2").multiplyScalar(0.78 * light.lamps).add(sky.clone().multiplyScalar(0.5 * light.day + 0.12));
    room.groundColor.set("#cbbfac").multiplyScalar(0.72 * light.lamps).add(sky.multiplyScalar(0.3 * light.day + 0.08));
    room.intensity = 2.5;
    fill.intensity = 0.85 * light.lamps + 0.2 * light.day;
    this.ceiling.color.setScalar(0.06 + 0.7 * light.lamps ** 1.6 + 0.12 * light.day);
    desk.intensity = late ? 9 : 0;
    lamps.color.set("#fffdf5").multiplyScalar(late ? 0.32 : 1);
  }
}

interface WorldProps {
  readonly hud: Hud;
  readonly quality: number;
  readonly onSlow: () => void;
  readonly onRig: (rig: PlayerRig) => void;
  /** The first picture is on the screen. */
  readonly onDrawn: () => void;
}

function World({ hud, quality, onSlow, onRig, onDrawn }: WorldProps) {
  const { sparing } = QUALITIES[quality]!;
  const game = useGame();
  const player = useGameState((state) => state.player);
  const people = useGameState((state) => state.people);
  const story = useGameState((state) => state.story);
  // The light changes once per story minute, and with it the shadows.
  const minute = useGameState((state) => Math.floor(state.clock.minutes));
  const late = story.stage === "late";
  const paused = useGameState((state) => state.clock.paused);
  const steaming = useGameState(coffeeHelps);
  const computer = useGameState(computerPhase);
  const restarted = useGameState(restartDone);
  const moving = useGameState(moves);
  const [ownState, own] = useOwnData<OfficeState>("office");
  const { camera, gl, scene, size, invalidate } = useThree();
  const { rapier, world } = useRapier();
  const furnitureModel = useLoader(GLTFLoader, furnitureUrl);
  const peopleModels = useLoader(GLTFLoader, PEOPLE_URLS);
  const objects = useRef<Object3D>(null);
  const desk = useGameState(s=>s.desk);
  const missions = useGameState(s=>s.missions);
  const notebook = useRef<Object3D>(null);
  const duck = useRef<Object3D>(null);
  const headphones = useRef<Object3D>(null);
  const hand = useRef<Group>(null);

  const material = useMemo(() => new MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const furniture = useMemo<Furniture>(() => Object.fromEntries(furnitureModel.scene.children.map((piece) => [piece.name, piece])), [furnitureModel]);
  const floor = useMemo(() => buildFloor(furniture), [furniture]);
  const outside = useMemo(() => new OutsideView(), []);
  const lighting = useMemo(() => new Lighting(), []);
  const surfaces = useMemo(() => {
    const signs = printSigns();
    const screens = printScreens();
    lighting.screens.map = screens.texture;
    lighting.ceiling.map = ceilingTexture();
    return {
      floor: new MeshLambertMaterial({ map: floorTexture() }),
      signs: { geometry: signs.geometry, material: new MeshLambertMaterial({ map: signs.texture }) },
      screens: screens.geometry,
      lamps: lampGeometry(),
      foot: { geometry: new PlaneGeometry(0.95, 0.95), material: new MeshBasicMaterial({ map: footShadowTexture(), transparent: true, depthWrite: false }) },
    };
  }, [lighting]);
  const coworkers = useMemo(
    () => PERSON_IDS.map((id, index) => new Coworker(id, peopleModels[index]!, material, surfaces.foot.geometry, surfaces.foot.material)),
    [peopleModels, material, surfaces],
  );
  const rig = useRef<PlayerRig | null>(null);
  const clock = useMemo(() => new SmoothClock(), []);
  const steam = useMemo(() => new Steam(steamTexture()), []);
  const coffee = useMemo(() => new Vector3(), []);
  const shape = screenShape(monitorBox(size.width, size.height));
  const onDesk = useMemo(() => coffeeOnDesk(shape), [shape]);
  const pictures = useRef({ prepared: false, any: false, at: -1, waiting: 0, sinceLast: 0, changed: true, viewChanged: true, settling: 0, measured: 0, took: 0 });
  /** Asks for one new picture. */
  const refresh = useCallback(() => {
    pictures.current.changed = true;
    invalidate();
  }, [invalidate]);

  useEffect(() => {
    const walker = createWalker(rapier, world);
    const created = new PlayerRig({ game, own, hud, walker, camera: camera as PerspectiveCamera, surface: gl.domElement, coworkers, onDesk: { objects: () => objects.current, notebook: () => notebook.current, duck: () => duck.current, headphones: () => headphones.current } });
    rig.current = created;
    onRig(created);
    refresh();
    return () => {
      created.dispose();
      walker.dispose();
      rig.current = null;
    };
  }, [rapier, world, game, own, hud, camera, gl, coworkers, onRig, refresh]);

  useEffect(() => {
    const light = lightAt(minute, late);
    lighting.show(light, late);
    outside.show(light);
    scene.fog = outside.fog;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    refresh();
  }, [minute, late, lighting, outside, scene, gl, refresh]);
  // Everything else that can change while the player looks at the monitor
  useEffect(() => refresh(), [paused, ownState, desk, missions, refresh]);
  useEffect(() => {
    // Only the best quality has time for this. Otherwise the steam stands still, and is still a sign.
    if (steaming && !moving && !paused && quality === 0) {
      const timer = setInterval(refresh, STEAM * 1000);
      return () => clearInterval(timer);
    }
  }, [steaming, moving, paused, quality, refresh]);
  useEffect(() => {
    pictures.current.settling = SPARING.settling;
    refresh();
  }, [people, story, refresh]);
  useEffect(() => {
    pictures.current.settling = SPARING.settling;
    pictures.current.viewChanged = true;
    refresh();
  }, [player, steaming, computer, restarted, size, sparing, refresh]);
  useEffect(() => {
    // Another kind of shadow is another program for the graphics card.
    scene.traverse((child) => {
      const materials = (child as Mesh).material ?? [];
      for (const each of Array.isArray(materials) ? materials : [materials]) {
        each.needsUpdate = true;
      }
    });
    gl.shadowMap.needsUpdate = true;
    pictures.current.measured = 0;
    pictures.current.took = 0;
  }, [quality, scene, gl]);

  useEffect(() => {
    // Prepares every material before the first picture. Otherwise that picture stops the page until all are ready, which
    // takes seconds without a graphics card.
    void gl.compileAsync(scene, camera).catch(() => {}).then(() => {
      pictures.current.prepared = true;
      refresh();
    });
  }, [gl, scene, camera, refresh]);

  /** Whether a new picture is worth its time. */
  function isDue(minutes: number, seconds: number): "now" | "later" | "no" {
    const last = pictures.current;
    last.sinceLast += seconds;
    if (!last.prepared) {
      return "no";
    }
    if (!sparing || !last.any) {
      return "now";
    }
    const moving = rig.current!.isMoving;
    last.viewChanged ||= moving;
    if (!moves(game.getState())) {
      // The monitor, the phone or a scene of the story covers the room. The light may wait until someone looks at it.
      last.settling = 0;
      if (!last.viewChanged) {
        return "no";
      }
    } else if (moving || coworkers.some((coworker) => coworker.isWalking(minutes))) {
      last.settling = SPARING.settling;
    } else {
      last.settling -= seconds;
      if (!last.changed && !last.viewChanged && last.settling <= 0) {
        return "no";
      }
    }
    return last.sinceLast >= (moving ? SPARING.moving : SPARING.watching) ? "now" : "later";
  }

  /** Notices a computer that cannot keep up. */
  function measure(seconds: number): void {
    const last = pictures.current;
    last.measured++;
    if (last.measured > WARMING_UP) {
      last.took += Math.min(seconds, 0.25); // A longer wait was something else, such as another tab.
    }
    if (last.measured === WARMING_UP + MEASURED) {
      if (last.took / MEASURED > SLOW) {
        onSlow();
      }
      last.measured = WARMING_UP;
      last.took = 0;
    }
  }

  useFrame((_, sinceLast) => {
    // The checks play hours in a few seconds and then ask for hundreds of pictures between two real ones. Only the real
    // ones are drawn. The page's own timeline tells them apart, because the checks cannot speed it up.
    const last = pictures.current;
    const now = Number(document.timeline.currentTime ?? last.at + 1);
    last.waiting += sinceLast;
    if (now === last.at) {
      invalidate();
      return;
    }
    const seconds = last.waiting;
    const took = (now - last.at) / 1000; // In real time
    last.at = now;
    last.waiting = 0;

    const current = game.getState();
    const minutes = clock.update(current, seconds);
    const time = current.clock.paused ? 0 : seconds;
    const view = rig.current;
    if (!view) {
      return;
    }
    if (moves(current)) {
      measure(took);
    }
    const due = isDue(minutes, seconds);
    const busy = view.update(time, size.width, size.height, due === "now");
    for (const coworker of coworkers) {
      coworker.update(current, minutes, time, view.pose);
    }
    if (busy || due === "later") {
      invalidate();
    }
    if (due !== "now") {
      return;
    }
    if (hand.current?.visible) {
      hand.current.position.copy(camera.position);
      hand.current.quaternion.copy(camera.quaternion);
      hand.current.translateY(Math.sin(view.step * 3.7) * 0.004);
      hand.current.updateMatrixWorld();
      hand.current.localToWorld(coffee.copy(COFFEE_IN_HAND));
    } else {
      coffee.copy(onDesk);
    }
    const cupIsSeen = hand.current?.visible || own.getState().cup === "desk";
    const helps = cupIsSeen ? current.player.coffee.helpsUntil - minutes : 0;
    steam.show(Math.min(1, Math.max(0, helps / STEAM_FADES)), coffee, camera, last.sinceLast);
    gl.render(scene, camera);
    last.changed = false;
    last.viewChanged = false;
    last.sinceLast = 0;
    if (!last.any) {
      last.any = true;
      requestAnimationFrame(onDrawn);
    }
  }, 1); // With a number above 0, this function draws the picture itself.

  return (
    <>
      <primitive object={lighting.sun} />
      <primitive object={lighting.sun.target} />
      <primitive object={lighting.fill} />
      <primitive object={lighting.fill.target} />
      <primitive object={lighting.room} />
      <primitive object={lighting.desk} />
      <Outside view={outside} />
      <mesh geometry={floor} material={material} castShadow receiveShadow />
      <mesh material={surfaces.floor} position={[FLOOR.width / 2, 0, FLOOR.depth / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[FLOOR.width, FLOOR.depth]} />
      </mesh>
      <mesh material={lighting.ceiling} position={[FLOOR.width / 2, FLOOR.height, FLOOR.depth / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[FLOOR.width, FLOOR.depth]} />
      </mesh>
      <Roof />
      <mesh geometry={surfaces.lamps} material={lighting.lamps} />
      <mesh geometry={surfaces.signs.geometry} material={surfaces.signs.material} receiveShadow />
      {!late && <mesh geometry={surfaces.screens} material={lighting.screens} />}
      {coworkers.map(({ id, root }) => <primitive key={id} object={root} />)}
      <primitive object={steam} />
      <Belongings objectRef={objects} material={material} empty={ownState.cup==="none" && ownState.coffeeReadyAt===null}/>
      <PlayerDesk player={player} own={ownState} furniture={furniture} material={material} computer={computer} restarted={restarted} shape={shape} notebook={notebook} duck={duck} headphones={headphones} hand={hand} />
    </>
  );
}

/** Keeps the sun out from above. Only its shadow is ever seen. */
function Roof() {
  return (
    <mesh position={[FLOOR.width / 2, FLOOR.height + 0.2, FLOOR.depth / 2]} castShadow>
      <boxGeometry args={[FLOOR.width + 1, 0.2, FLOOR.depth + 1]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

function lampGeometry(): BufferGeometry {
  const [width, depth, y] = [1.25, 0.32, FLOOR.height - 0.012];
  const corners = LAMPS.flatMap(([x, z]) =>
    [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([right, back]) => [x + (right! * width) / 2, y, z + (back! * depth) / 2]));
  return new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
}

export interface OfficeSceneProps {
  readonly hud: Hud;
  /** The scene is on the screen. */
  readonly onReady: () => void;
  /** The processor draws, because there is no graphics card. */
  readonly inSoftware: boolean;
  readonly onRig: (rig: PlayerRig) => void;
  readonly onLost: () => void;
}

export default function OfficeScene({ hud, inSoftware, onReady, onRig, onLost }: OfficeSceneProps) {
  const moving = useGameState(moves);
  const [quality, setQuality] = useState(inSoftware ? QUALITIES.length - 1 : 0);
  const onSlow = useCallback(() => setQuality((now) => Math.min(now + 1, QUALITIES.length - 1)), []);
  const { pixels, shadows } = QUALITIES[quality]!;
  return (
    <Canvas
      frameloop={moving ? "always" : "demand"}
      dpr={pixels}
      shadows={shadows}
      camera={{ fov: 60, near: NEAREST, far: 700, position: [8.6, 1.2, 3.7] }}
      gl={{ antialias: !inSoftware, powerPreference: "high-performance", toneMapping: NeutralToneMapping }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = import.meta.env.DEV; // Asking for errors stops the page until a shader is ready.
        gl.domElement.addEventListener("webglcontextlost", onLost);
      }}
    >
      <Suspense fallback={null}>
        {/* Nothing here falls or rolls. The physics only answers where the player can walk, so its own clock is off. */}
        <Physics paused gravity={[0, 0, 0]}>
          <World hud={hud} quality={quality} onSlow={onSlow} onRig={onRig} onDrawn={onReady} />
        </Physics>
      </Suspense>
    </Canvas>
  );
}
