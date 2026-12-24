// Makes the small .glb files in this folder from the original packs. The game does not run this file.
//
//   node src/office/models/make-models.mjs <folder of Kenney's .obj files> <folder of Quaternius' .glb files>
//
// CREDITS.md says where both packs come from. The originals are about 14 MB, and the results are well under 1 MB:
// - each person and each piece of furniture becomes one mesh with colors in its corners, so it needs one draw call
// - people keep the bones that this game moves (no fingers) and three of the 24 animations
// - normals are left out, because the scene shades every triangle flat

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [, , furnitureFolder, peopleFolder] = process.argv;
if (!furnitureFolder || !peopleFolder) {
  console.error("Usage: node make-models.mjs <kenney obj folder> <quaternius glb folder>");
  process.exit(1);
}

const toLinear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const hex = (color) => [1, 3, 5].map((at) => toLinear(Number.parseInt(color.slice(at, at + 2), 16) / 255));

/** Collects binary data and writes a .glb file. */
class Glb {
  json = { asset: { version: "2.0", generator: "make-models.mjs" }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
  parts = [];
  length = 0;

  /** Adds numbers as one accessor and returns its index. `target` is needed for vertex and index data. */
  add(array, type, { normalized, target, bounds } = {}) {
    const itemSize = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const componentType = new Map([[Int8Array, 5120], [Uint8Array, 5121], [Int16Array, 5122], [Uint16Array, 5123], [Uint32Array, 5125], [Float32Array, 5126]]).get(array.constructor);
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4);
    this.json.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, ...(target && { target }) });
    this.parts.push(bytes, padding);
    this.length += bytes.length + padding.length;
    const accessor = { bufferView: this.json.bufferViews.length - 1, componentType, count: array.length / itemSize, type, ...(normalized && { normalized }) };
    if (bounds) {
      const columns = Array.from({ length: itemSize }, (_, column) => array.filter((_, at) => at % itemSize === column));
      accessor.min = columns.map((column) => column.reduce((a, b) => Math.min(a, b)));
      accessor.max = columns.map((column) => column.reduce((a, b) => Math.max(a, b)));
    }
    this.json.accessors.push(accessor);
    return this.json.accessors.length - 1;
  }

  write(path) {
    this.json.buffers = [{ byteLength: this.length }];
    let text = Buffer.from(JSON.stringify(this.json));
    text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
    const header = Buffer.alloc(20);
    header.write("glTF", 0);
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + text.length + this.length, 8);
    header.writeUInt32LE(text.length, 12);
    header.write("JSON", 16);
    const binary = Buffer.alloc(8);
    binary.writeUInt32LE(this.length, 0);
    binary.write("BIN\0", 4);
    writeFileSync(path, Buffer.concat([header, text, binary, ...this.parts]));
    console.log(`${path}: ${((28 + text.length + this.length) / 1024).toFixed(0)} KB`);
  }
}

/** Gives equal corners one shared index. */
class Corners {
  index = [];
  list = [];
  #known = new Map();

  add(corner) {
    const key = corner.map((part) => part.map((value) => Math.round(value * 1e5)).join()).join("|");
    let at = this.#known.get(key);
    if (at === undefined) {
      at = this.list.push(corner) - 1;
      this.#known.set(key, at);
    }
    this.index.push(at);
  }

  column(which) {
    return this.list.flatMap((corner) => corner[which]);
  }
}

const color16 = (colors) => Uint16Array.from(colors, (value) => Math.round(value * 65535));

// ---------------------------------------------------------------------------------------------------------------------
// Furniture. Sizes are meters. Every piece stands on the floor, with its middle at 0, and its front looks to +z.

const wood = "#c29c70";
const paint = {
  wood, woodDark: "#94714b", metal: "#c9d1d3", metalLight: "#e4e8e8", metalMedium: "#7f898c", metalDark: "#3d444a",
  carpet: "#4f6d7a", carpetWhite: "#eef0ec", carpetDarker: "#a4553f", plant: "#5d8a55", glass: "#9db7c0", lamp: "#f4e6c3", _defaultMat: "#dfe3e2",
};

/** `height` or `width` sets the size. `turned` pieces face the other way in the pack. `paint` replaces the pack's colors. */
const furniture = {
  desk: { width: 1.5 },
  chairDesk: { height: 1.0, name: "chair" },
  computerScreen: { width: 0.58, paint: { metalDark: "#2c3136", metal: "#20262b" }, turned: true, name: "screen" },
  computerKeyboard: { width: 0.42, paint: { metalDark: "#2f353b", metalMedium: "#59626a" }, turned: true, name: "keyboard" },
  computerMouse: { width: 0.062, paint: { metalDark: "#2f353b" }, turned: true, name: "mouse" },
  kitchenCabinet: { width: 0.9, paint: { metal: "#d8d4c8" }, name: "cabinet" },
  kitchenSink: { width: 0.9, paint: { metal: "#d8d4c8" }, name: "sinkCabinet" },
  kitchenFridge: { height: 1.8, name: "fridge" },
  kitchenMicrowave: { width: 0.5, name: "microwave" },
  toilet: { height: 0.78 },
  bathroomSink: { width: 0.62, name: "washbasin" },
  pottedPlant: { height: 1.25, name: "plant" },
  trashcan: { height: 0.62, name: "bin" },
  bookcaseOpen: { height: 1.75, name: "bookcase" },
  books: { width: 0.3 },
  loungeSofa: { width: 1.9, name: "sofa" },
  tableRound: { width: 1.1, name: "roundTable" },
  stoolBar: { height: 0.74, name: "stool" },
  cardboardBoxClosed: { width: 0.45, name: "box" },
  coatRackStanding: { height: 1.7, name: "coatRack" },
  plantSmall1: { height: 0.26, name: "smallPlant" },
  sideTableDrawers: { width: 0.95, name: "drawers" },
  lampSquareTable: { height: 0.42, name: "lamp" },
};

function readObj(file) {
  const corners = [];
  const triangles = [];
  let material = "_defaultMat";
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const [kind, ...values] = line.trim().split(/\s+/);
    if (kind === "v") {
      corners.push(values.map(Number));
    } else if (kind === "usemtl") {
      material = values[0];
    } else if (kind === "f") {
      const face = values.map((value) => corners[Number.parseInt(value, 10) - 1]);
      for (let at = 2; at < face.length; at++) {
        triangles.push({ material, corners: [face[0], face[at - 1], face[at]] });
      }
    }
  }
  return triangles;
}

const furnitureFile = new Glb();
for (const [source, { name = source, width, height, turned = false, paint: own = {} }] of Object.entries(furniture)) {
  const triangles = readObj(join(furnitureFolder, `${source}.obj`));
  const used = triangles.flatMap((triangle) => triangle.corners);
  const low = [0, 1, 2].map((axis) => Math.min(...used.map((corner) => corner[axis])));
  const high = [0, 1, 2].map((axis) => Math.max(...used.map((corner) => corner[axis])));
  const scale = width ? width / (high[0] - low[0]) : height / (high[1] - low[1]);
  const origin = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2];
  const mesh = new Corners();
  for (const { material, corners } of triangles) {
    const color = [...hex({ ...paint, ...own }[material] ?? wood), 1];
    for (const corner of corners) {
      mesh.add([corner.map((value, axis) => (value - origin[axis]) * (turned && axis !== 1 ? -scale : scale)), color]);
    }
  }
  furnitureFile.json.meshes.push({
    name,
    primitives: [{
      attributes: {
        POSITION: furnitureFile.add(Float32Array.from(mesh.column(0)), "VEC3", { target: 34962, bounds: true }),
        COLOR_0: furnitureFile.add(color16(mesh.column(1)), "VEC4", { normalized: true, target: 34962 }),
      },
      indices: furnitureFile.add(Uint16Array.from(mesh.index), "SCALAR", { target: 34963 }),
    }],
  });
  furnitureFile.json.scenes[0].nodes.push(furnitureFile.json.nodes.push({ name, mesh: furnitureFile.json.meshes.length - 1 }) - 1);
}
furnitureFile.write(join(import.meta.dirname, "furniture.glb"));

// ---------------------------------------------------------------------------------------------------------------------
// People

/**
 * Which meshes of the packs make up each person, and in which colors. A mesh is found by the end of its name: Body,
 * Feet, Head or Legs. `from` takes a part from another body, and `only` gives one part a color of its own.
 */
const people = {
  // Blond bob and a burgundy suit.
  diane: { body: "Female-Suit", paint: { Skin: "#eec3a0", Black: "#6e2436", White: "#f3efe6", Hair_Blond: "#d9b36c", Hair_Brown: "#8a6a3a", Brown: "#33241c" }, only: { Feet: { Black: "#2b2426" } } },
  // Short dark hair, a mustard sweater and dark blue trousers.
  marcus: { body: "Male-Casual_2", paint: { Skin: "#87553a", Skin_Darker: "#6e432c", LightBrown: "#d29a2e", Red_Dark: "#7b4a2c", White: "#e9e4d8", Hair: "#1f1815", Eyebrows: "#1a1412", Eye: "#120d0b", LightBlue: "#2f3f5c" } },
  // Red hair and a green dress.
  gwen: { body: "Female-Formal", paint: { Skin: "#f2cdb0", Red: "#b5431f", LimeGreen: "#3f7d58", Gold: "#d8b65a", Brown: "#3a241b" }, only: { Feet: { Red: "#5a3a2c" } } },
  // Black hair with a blue strand, a violet hoodie and gray trousers.
  sam: { body: "Male-Casual_Hoodie", from: { Head: "Female-SciFi", Legs: "Male-Casual_2" }, paint: { Skin: "#dba67c", Purple: "#6b5aa6", White: "#ece8f2", Hair_Black: "#22222b", Black: "#22222b", Blue: "#2f9fd0", Brown: "#241a16", LightBlue: "#4a525c" } },
};

const CLIPS = { Idle_Neutral: "Idle", Walk: "Walk", Wave: "Wave" };
const isFinger = (name) => /^(Index|Middle|Ring|Pinky|Thumb)/.test(name);

function readGlb(name) {
  const file = readFileSync(join(peopleFolder, `${name}.glb`));
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
  const binary = file.subarray(28 + jsonLength);
  const types = { 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  return {
    json,
    read(index) {
      const { bufferView, byteOffset = 0, componentType, count, type } = json.accessors[index];
      const Type = types[componentType];
      const view = json.bufferViews[bufferView];
      if (view.byteStride) {
        throw new Error("Interleaved data is not expected here.");
      }
      const start = (view.byteOffset ?? 0) + byteOffset;
      const length = count * sizes[type];
      return new Type(binary.buffer.slice(binary.byteOffset + start, binary.byteOffset + start + length * Type.BYTES_PER_ELEMENT));
    },
  };
}

const groups = (array, size) => Array.from({ length: array.length / size }, (_, at) => Array.from(array.subarray(at * size, at * size + size)));

/** Matrices in glTF's order, column by column. */
const multiply = (a, b) => Array.from({ length: 16 }, (_, at) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (at % 4)] * b[Math.floor(at / 4) * 4 + k], 0));

/** The inverse of a matrix that only turns and moves, which is all that these bones do. */
function invertRigid(m) {
  const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0];
  const move = [0, 1, 2].map((row) => -(r[row] * m[12] + r[row + 4] * m[13] + r[row + 8] * m[14]));
  return [...r, ...move, 1];
}

function makePerson(name, { body, from = {}, paint: colors, only = {} }) {
  const main = readGlb(body);
  const boneNodes = main.json.skins[0].joints;
  const boneNames = boneNodes.map((node) => main.json.nodes[node].name);
  const inverseBinds = groups(main.read(main.json.skins[0].inverseBindMatrices), 16);
  const parentOf = new Map(main.json.nodes.flatMap((node, at) => (node.children ?? []).map((child) => [child, at])));

  // Fingers move with the wrist, so their corners belong to the wrist.
  const kept = boneNames.filter((bone) => !isFinger(bone));
  const newBone = boneNames.map((bone) => kept.indexOf(isFinger(bone) ? `Wrist${bone.slice(-2)}` : bone));

  const mesh = new Corners();
  const addMeshes = (source, wanted) => {
    const file = source === body ? main : readGlb(source);
    // A part from another body moves with the head bone, from where that body has its head to where this one has it.
    const otherBinds = groups(file.read(file.json.skins[0].inverseBindMatrices), 16);
    const headBone = boneNames.indexOf("Head");
    const move = multiply(invertRigid(inverseBinds[headBone]), otherBinds[headBone]);
    for (const node of file.json.nodes) {
      const part = node.name?.split("_").at(-1);
      if (node.mesh === undefined || node.skin === undefined || !wanted(part)) {
        continue;
      }
      for (const primitive of file.json.meshes[node.mesh].primitives) {
        const material = file.json.materials[primitive.material].name;
        const color = only[part]?.[material] ?? colors[material];
        if (!color) {
          throw new Error(`${name}: no color for ${part} ${material}`);
        }
        const position = groups(file.read(primitive.attributes.POSITION), 3);
        const joints = groups(file.read(primitive.attributes.JOINTS_0), 4);
        const weights = groups(file.read(primitive.attributes.WEIGHTS_0), 4);
        for (const at of file.read(primitive.indices)) {
          const [x, y, z] = position[at];
          const moved = source === body ? [x, y, z] : [0, 1, 2].map((row) => move[row] * x + move[row + 4] * y + move[row + 8] * z + move[row + 12]);
          // Several fingers may have become one wrist, so their weights add up.
          const sums = new Map();
          joints[at].forEach((joint, which) => weights[at][which] > 0 && sums.set(newBone[joint], (sums.get(newBone[joint]) ?? 0) + weights[at][which]));
          const strongest = [...sums].sort((a, b) => b[1] - a[1]);
          while (strongest.length < 4) {
            strongest.push([0, 0]);
          }
          const bytes = strongest.map(([, weight]) => Math.round(weight * 255));
          bytes[0] += 255 - bytes.reduce((a, b) => a + b);
          mesh.add([moved, [...hex(color), 1], strongest.map(([bone]) => bone), bytes]);
        }
      }
    }
  };
  addMeshes(body, (part) => !from[part]);
  for (const [borrowed, source] of Object.entries(from)) {
    addMeshes(source, (part) => part === borrowed);
  }

  // Positions become whole numbers in a box. The bones turn them back into meters.
  const positions = mesh.column(0);
  const low = [0, 1, 2].map((axis) => positions.reduce((min, value, at) => (at % 3 === axis ? Math.min(min, value) : min), Infinity));
  const high = [0, 1, 2].map((axis) => positions.reduce((max, value, at) => (at % 3 === axis ? Math.max(max, value) : max), -Infinity));
  const size = Math.max(...high.map((value, axis) => value - low[axis]));
  const whole = new Uint16Array(mesh.list.length * 4);
  positions.forEach((value, at) => { whole[Math.floor(at / 3) * 4 + (at % 3)] = Math.round(((value - low[at % 3]) / size) * 65535); });
  const back = [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0, ...low, 1];

  const file = new Glb();
  const { json } = file;
  json.extensionsUsed = json.extensionsRequired = ["KHR_mesh_quantization"];
  const tight = new Uint16Array(mesh.list.length * 3);
  for (let at = 0; at < tight.length; at++) {
    tight[at] = whole[Math.floor(at / 3) * 4 + (at % 3)];
  }
  // Each corner has to start at a multiple of 4 bytes, so x, y and z share 8 bytes.
  const position = file.add(whole, "VEC4", { normalized: true, target: 34962 });
  json.bufferViews.at(-1).byteStride = 8;
  Object.assign(json.accessors[position], { type: "VEC3", min: [0, 1, 2].map((axis) => tight.filter((_, at) => at % 3 === axis).reduce((a, b) => Math.min(a, b))), max: [0, 1, 2].map((axis) => tight.filter((_, at) => at % 3 === axis).reduce((a, b) => Math.max(a, b))) });
  json.meshes.push({
    name,
    primitives: [{
      attributes: {
        POSITION: position,
        COLOR_0: file.add(color16(mesh.column(1)), "VEC4", { normalized: true, target: 34962 }),
        JOINTS_0: file.add(Uint8Array.from(mesh.column(2)), "VEC4", { target: 34962 }),
        WEIGHTS_0: file.add(Uint8Array.from(mesh.column(3)), "VEC4", { normalized: true, target: 34962 }),
      },
      indices: file.add(Uint16Array.from(mesh.index), "SCALAR", { target: 34963 }),
    }],
  });

  // The bones
  const nodeOf = new Map(kept.map((bone, at) => [bone, at]));
  for (const bone of kept) {
    const source = main.json.nodes[boneNodes[boneNames.indexOf(bone)]];
    const children = (source.children ?? []).map((child) => nodeOf.get(main.json.nodes[child].name)).filter((child) => child !== undefined);
    json.nodes.push({ name: bone, ...(source.translation && { translation: source.translation }), ...(source.rotation && { rotation: source.rotation }), ...(children.length > 0 && { children }) });
  }
  const roots = kept.filter((bone) => !kept.includes(main.json.nodes[parentOf.get(boneNodes[boneNames.indexOf(bone)])]?.name)).map((bone) => nodeOf.get(bone));
  json.skins = [{
    joints: kept.map((bone) => nodeOf.get(bone)),
    inverseBindMatrices: file.add(Float32Array.from(kept.flatMap((bone) => multiply(inverseBinds[boneNames.indexOf(bone)], back))), "MAT4"),
  }];
  const skinned = json.nodes.push({ name: "Body mesh", mesh: 0, skin: 0 }) - 1;
  json.scenes[0].nodes = [json.nodes.push({ name, children: [...roots, skinned] }) - 1];

  // The animations: turns for every bone, and moves only where a bone really moves.
  json.animations = Object.entries(CLIPS).map(([source, clip]) => {
    const animation = main.json.animations.find((candidate) => candidate.name === source);
    const channels = [];
    const samplers = [];
    const times = new Map();
    for (const { sampler, target } of animation.channels) {
      const bone = main.json.nodes[target.node].name;
      if (!nodeOf.has(bone) || target.path === "scale") {
        continue;
      }
      const { input, output } = animation.samplers[sampler];
      const values = main.read(output);
      const itemSize = target.path === "rotation" ? 4 : 3;
      const still = values.every((value, at) => Math.abs(value - values[at % itemSize]) < 1e-4);
      let inputs = main.read(input);
      let outputs = values;
      if (still) {
        inputs = inputs.slice(0, 1);
        outputs = values.slice(0, itemSize);
      }
      const key = inputs.join();
      if (!times.has(key)) {
        times.set(key, file.add(inputs, "SCALAR", { bounds: true }));
      }
      samplers.push({
        input: times.get(key),
        interpolation: "LINEAR",
        output: target.path === "rotation"
          ? file.add(Int16Array.from(outputs, (value) => Math.round(value * 32767)), "VEC4", { normalized: true })
          : file.add(outputs, "VEC3"),
      });
      channels.push({ sampler: samplers.length - 1, target: { node: nodeOf.get(bone), path: target.path } });
    }
    return { name: clip, channels, samplers };
  });
  console.log(`${name}: ${mesh.list.length} corners, ${mesh.index.length / 3} triangles, ${kept.length} bones`);
  file.write(join(import.meta.dirname, `${name}.glb`));
}

for (const [name, person] of Object.entries(people)) {
  makePerson(name, person);
}
