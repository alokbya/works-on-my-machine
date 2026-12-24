// The 3D office. index.tsx does not import this file directly, so three.js and the models load after the first screen.

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, type DirectionalLight, DirectionalLight as Sun, type Group, HemisphereLight, MeshBasicMaterial, MeshLambertMaterial, NeutralToneMapping, type Object3D, type PerspectiveCamera, PlaneGeometry, PointLight } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import { PERSON_IDS } from "../../shared/people.ts";
import type { GameState } from "../../shared/state.ts";
import { type Light, lightAt } from "../daylight.ts";
import type { Hud } from "../hud.ts";
import { FLOOR } from "../layout.ts";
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
import { PlayerDesk } from "./PlayerDesk.tsx";
import { PlayerRig } from "./player-rig.ts";
import { printScreens, printSigns } from "./signs.ts";
import { SmoothClock } from "./story-clock.ts";
import { ceilingTexture, floorTexture, footShadowTexture } from "./surfaces.ts";

const PEOPLE_URLS = [dianeUrl, marcusUrl, gwenUrl, samUrl]; // In the order of PERSON_IDS

/** The lamps in the ceiling, from left to right and from front to back. */
const LAMPS: readonly (readonly [x: number, z: number])[] = [
  ...[1.2, 4.6, 8.6, 12.6, 16.6, 20.2, 22.8].flatMap((x) => [1.2, 4, 6.1, 8.4, 10.9].map((z) => [x, z] as const)),
  [3.4, 13.8], [6.4, 13.8], [10, 13.8], [13, 13.2],
];

/**
 * Pictures are drawn all the time only while the player looks around the room. At the monitor, and behind the phone
 * or the notebook, a new one is drawn only when something changes.
 */
const moves = (state: GameState): boolean =>
  !state.clock.paused && !state.player.holding && !atMonitor(state) && state.player.place !== "outside" && state.story.stage !== "score";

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
  readonly onRig: (rig: PlayerRig) => void;
  /** The first picture is on the screen. */
  readonly onDrawn: () => void;
}

function World({ hud, onRig, onDrawn }: WorldProps) {
  const game = useGame();
  const player = useGameState((state) => state.player);
  const people = useGameState((state) => state.people);
  const story = useGameState((state) => state.story);
  // The light changes once per story minute, and with it the shadows.
  const minute = useGameState((state) => Math.floor(state.clock.minutes));
  const late = story.stage === "late";
  const paused = useGameState((state) => state.clock.paused);
  const [ownState, own] = useOwnData<OfficeState>("office");
  const { camera, gl, scene, size, invalidate } = useThree();
  const { rapier, world } = useRapier();
  const furnitureModel = useLoader(GLTFLoader, furnitureUrl);
  const peopleModels = useLoader(GLTFLoader, PEOPLE_URLS);
  const notebook = useRef<Object3D>(null);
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

  useEffect(() => {
    const walker = createWalker(rapier, world);
    const created = new PlayerRig({ game, own, hud, walker, camera: camera as PerspectiveCamera, surface: gl.domElement, coworkers, notebook: () => notebook.current });
    rig.current = created;
    onRig(created);
    invalidate();
    return () => {
      created.dispose();
      walker.dispose();
      rig.current = null;
    };
  }, [rapier, world, game, own, hud, camera, gl, coworkers, onRig, invalidate]);

  useEffect(() => {
    const light = lightAt(minute, late);
    lighting.show(light, late);
    outside.show(light);
    scene.fog = outside.fog;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [minute, late, lighting, outside, scene, gl, invalidate]);
  // Everything else that can change while the player looks at the monitor
  useEffect(() => invalidate(), [player, people, story, paused, ownState, size, invalidate]);

  useEffect(() => {
    // Prepares every material before the player sees the room, so that the first look around does not stutter.
    void gl.compileAsync(scene, camera).finally(() => invalidate());
  }, [gl, scene, camera, invalidate]);

  const drawn = useRef({ any: false, at: -1, waiting: 0 });
  useFrame((_, sinceLast) => {
    // The checks play hours in a few seconds and then ask for hundreds of pictures between two real ones. Only the real
    // ones are drawn. The page's own timeline tells them apart, because the checks cannot speed it up.
    const last = drawn.current;
    const now = Number(document.timeline.currentTime ?? last.at + 1);
    last.waiting += sinceLast;
    if (now === last.at) {
      invalidate();
      return;
    }
    const seconds = last.waiting;
    last.at = now;
    last.waiting = 0;

    const current = game.getState();
    const minutes = clock.update(current, seconds);
    const time = current.clock.paused ? 0 : seconds;
    const view = rig.current;
    if (!view) {
      return;
    }
    const busy = view.update(time, size.width, size.height);
    for (const coworker of coworkers) {
      coworker.update(current, minutes, time, view.pose);
    }
    if (hand.current?.visible) {
      hand.current.position.copy(camera.position);
      hand.current.quaternion.copy(camera.quaternion);
      hand.current.translateY(Math.sin(view.step * 3.7) * 0.004);
    }
    gl.render(scene, camera);
    if (busy) {
      invalidate();
    }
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
      <PlayerDesk player={player} own={ownState} furniture={furniture} material={material} shape={screenShape(monitorBox(size.width, size.height))} notebook={notebook} hand={hand} />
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
  readonly onRig: (rig: PlayerRig) => void;
  readonly onLost: () => void;
}

export default function OfficeScene({ hud, onReady, onRig, onLost }: OfficeSceneProps) {
  const moving = useGameState(moves);
  return (
    <Canvas
      frameloop={moving ? "always" : "demand"}
      dpr={[1, 1.5]}
      shadows="percentage"
      camera={{ fov: 60, near: 0.04, far: 700, position: [8.6, 1.2, 3.7] }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: NeutralToneMapping }}
      onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onLost)}
    >
      <Suspense fallback={null}>
        {/* Nothing here falls or rolls. The physics only answers where the player can walk, so its own clock is off. */}
        <Physics paused gravity={[0, 0, 0]}>
          <World hud={hud} onRig={onRig} onDrawn={onReady} />
        </Physics>
      </Suspense>
    </Canvas>
  );
}
