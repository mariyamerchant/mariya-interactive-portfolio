import { readFile } from "node:fs/promises";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/check-museum-avatar.mjs path/to/avatar.glb");
  process.exit(2);
}

try {
  const bytes = await readFile(file);
  if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "glTF" ||
    bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length ||
    bytes.readUInt32LE(16) !== 0x4e4f534a || bytes.readUInt32LE(12) > bytes.length - 20) {
    throw new Error("Expected a valid glTF 2.0 binary container.");
  }

  const model = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const { nodes = [], meshes = [], skins = [], accessors = [], images = [], animations = [], buffers = [] } = model;
  const problems = [];
  const jointIds = new Set();
  let skinnedPrimitives = 0;
  let triangles = 0;
  let draws = 0;

  for (const node of nodes) {
    for (const primitive of meshes[node.mesh]?.primitives ?? []) {
      draws++;
      const count = accessors[primitive.indices ?? primitive.attributes.POSITION]?.count ?? 0;
      if ((primitive.mode ?? 4) === 4) triangles += Math.floor(count / 3);
      if (primitive.mode === 5 || primitive.mode === 6) triangles += Math.max(0, count - 2);

      const skin = skins[node.skin];
      if (skin?.joints?.length && accessors[primitive.attributes.JOINTS_0]?.count > 0 &&
        accessors[primitive.attributes.JOINTS_0]?.count === accessors[primitive.attributes.WEIGHTS_0]?.count) {
        skinnedPrimitives++;
        for (const id of skin.joints) if (nodes[id]) jointIds.add(id);
      }
    }
  }

  if (buffers.some(buffer => buffer.uri) || images.some(image => image.uri || !Number.isInteger(image.bufferView))) {
    problems.push("Embed textures and buffers in the GLB. External dependencies prevent a self-contained runtime load.");
  }
  if (!skinnedPrimitives || !jointIds.size) problems.push("The model has no weighted mesh connected to valid skeleton joints.");
  for (const required of ["idle", "walk"]) {
    const matching = animations.filter(clip => clip.name?.toLowerCase() === required);
    const movesJoints = matching[0]?.channels?.some(({ sampler, target }) => {
      const input = matching[0].samplers?.[sampler]?.input;
      const output = matching[0].samplers?.[sampler]?.output;
      const time = accessors[input];
      return jointIds.has(target?.node) && ["rotation", "translation", "scale"].includes(target.path) &&
        time?.count > 1 && time.max?.[0] > time.min?.[0] && accessors[output]?.count > 1;
    });
    if (matching.length !== 1 || !movesJoints) problems.push("Export one " + required + " clip with timed skeleton animation.");
  }

  console.log(JSON.stringify({ bytes: bytes.length, meshPrimitives: draws, triangles, embeddedImages: images.length,
    weightedMeshPrimitives: skinnedPrimitives, skeletonJoints: jointIds.size,
    clips: animations.map(clip => clip.name), problems }, null, 2));
  if (problems.length) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
