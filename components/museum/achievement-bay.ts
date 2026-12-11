import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";

const assetPath = "/museum/achievement/";

function part(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function slab(parent: T.Object3D, material: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  return part(parent, new T.BoxGeometry(w, h, d), material, x, y, z);
}

function trim(parent: T.Object3D, material: T.Material, x: number, y: number, z: number, w: number, h: number, line: number) {
  for (const sign of [-1, 1]) {
    slab(parent, material, w, line, line * 0.85, x, y + sign * (h - line) / 2, z);
    slab(parent, material, line, h, line * 0.85, x + sign * (w - line) / 2, y, z);
  }
}

function attachLight(parent: T.Object3D, color: string, power: number, x: number, y: number, z: number) {
  const light = new T.PointLight(color, power, 13, 2);
  light.position.set(x, y, z);
  parent.add(light);
}

export function buildAchievementBay(scene: T.Scene, room: T.Group, worldX: number, worldZ: number, manager: T.LoadingManager, software: boolean, invalidate: () => void) {
  const loader = new T.TextureLoader(manager);
  const modelLoader = new GLTFLoader(manager);
  const assets = new T.Group();
  assets.position.set(worldX, 0, worldZ);
  scene.add(assets);
  let disposed = false;
  const resources = new Set<T.BufferGeometry | T.Material | T.Texture>();
  const patchPixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) {
    const height = y / 63;
    for (let x = 0; x < 64; x++) {
      const spread = 0.91 - height * 0.54;
      const sideways = Math.abs(x / 31.5 - 1) / spread;
      const falloff = Math.sin(Math.PI * height) ** 0.65 * Math.max(0, 1 - sideways * sideways) ** 1.6;
      const pixel = (y * 64 + x) * 4;
      patchPixels[pixel] = 255;
      patchPixels[pixel + 1] = 181;
      patchPixels[pixel + 2] = 86;
      patchPixels[pixel + 3] = Math.round(falloff * 81);
    }
  }
  const patch = new T.DataTexture(patchPixels, 64, 64);
  patch.colorSpace = T.SRGBColorSpace;
  patch.minFilter = patch.magFilter = T.LinearFilter;
  patch.needsUpdate = true;
  const spotlight = new T.MeshBasicMaterial({
    map: patch, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  });
  const spotlightShape = new T.PlaneGeometry(2.3, 2.28);
  resources.add(patch).add(spotlight).add(spotlightShape);
  const localLights = new T.Group();
  assets.add(localLights);

  function map(name: string, color = false, repeat = 1) {
    const texture = loader.load(assetPath + "textures/" + name + "_1k.jpg");
    texture.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.setScalar(repeat);
    texture.anisotropy = 4;
    resources.add(texture);
    return texture;
  }

  const marble = map("marble_01_diff", true);
  const stone = software ? new T.MeshLambertMaterial({ color: "#eee8df", map: marble }) : new T.MeshStandardMaterial({
    color: "#eee8df", map: marble, normalMap: map("marble_01_nor_gl"),
    normalScale: new T.Vector2(0.22, 0.22), roughnessMap: map("marble_01_rough"), roughness: 0.62,
  });
  const floor = stone.clone();
  floor.color.set("#f2e9dc");
  function floorTiles() {
    const geometry = new T.PlaneGeometry(13.98, 13.98);
    const uv = geometry.attributes.uv;
    for (let index = 0; index < uv.count; index++) uv.setXY(index, uv.getX(index) * 6, uv.getY(index) * 6);
    return geometry;
  }
  const gold = software ? new T.MeshLambertMaterial({ color: "#b88347", side: T.DoubleSide })
    : new T.MeshStandardMaterial({ color: "#b88347", roughness: 0.34, metalness: 0.89, side: T.DoubleSide });
  const woodGrain = map("wood_table_001_diff", true);
  const wood = software ? new T.MeshLambertMaterial({ color: "#653329", map: woodGrain }) : new T.MeshStandardMaterial({
    color: "#653329", map: woodGrain, normalMap: map("wood_table_001_nor_gl"),
    roughness: 0.62,
  });
  const plaster = new T.MeshLambertMaterial({ color: "#e4d4bd" });
  const burgundy = new T.MeshLambertMaterial({ color: "#52222a" });
  const black = new T.MeshLambertMaterial({ color: "#392328" });
  const lampGlass = new T.MeshStandardMaterial({ color: "#ffddad", emissive: "#ffb969", emissiveIntensity: 0.7 });
  for (const material of [stone, floor, gold, wood, plaster, burgundy, black, lampGlass]) resources.add(material);

  const tiles = part(room, floorTiles(), floor, 0, 0.013, 0);
  tiles.rotation.x = -Math.PI / 2;
  const carpet = loader.load(assetPath + "textures/kashan-carpet.jpg");
  carpet.colorSpace = T.SRGBColorSpace;
  carpet.anisotropy = 8;
  const textile = new T.MeshLambertMaterial({ map: carpet });
  resources.add(carpet);
  resources.add(textile);
  part(room, new T.PlaneGeometry(4.75, 7.77), textile, 0, 0.027, 0.68).rotation.x = -Math.PI / 2;
  const shadowPixels = new Uint8Array(48 * 48 * 4);
  for (let i = 0; i < 48 * 48; i++) {
    const r = Math.hypot((i % 48 - 23.5) / 23.5, (Math.floor(i / 48) - 23.5) / 23.5);
    shadowPixels[i * 4 + 3] = Math.round(88 * Math.max(0, 1 - r) ** 1.65);
  }
  const shadowMap = new T.DataTexture(shadowPixels, 48, 48);
  shadowMap.magFilter = shadowMap.minFilter = T.LinearFilter;
  shadowMap.needsUpdate = true;
  const shadow = new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  resources.add(shadowMap);
  resources.add(shadow);
  for (const [size, material] of [[12.7, black], [12.42, gold], [12.23, black]] as const) {
    for (const sign of [-1, 1]) {
      slab(room, material, size, 0.006, 0.035, 0, 0.017, sign * size / 2);
      slab(room, material, 0.035, 0.006, size, sign * size / 2, 0.017, 0);
    }
  }
  for (const x of [-4.5, 0, 4.5]) {
    for (const z of [-4.45, -1.48, 1.48, 4.45]) {
      const coffer = new T.Group();
      coffer.position.set(x, 5.413, z);
      coffer.rotation.x = Math.PI / 2;
      room.add(coffer);
      slab(coffer, plaster, 3.52, 2.67, 0.09, 0, 0, 0.03);
      trim(coffer, stone, 0, 0, 0.105, 3.59, 2.73, 0.14);
      trim(coffer, gold, 0, 0, 0.111, 3.22, 2.36, 0.026);
    }
  }

  const environment = software ? null : new RGBELoader(manager).load(assetPath + "reflections.hdr", texture => {
    if (disposed) return;
    texture.mapping = T.EquirectangularReflectionMapping;
    scene.environment = texture;
    scene.environmentIntensity = 0.60;
    invalidate();
  }, undefined, error => console.error("Museum reflection map failed to load", error));
  if (environment) resources.add(environment);

  const lightweightMaterials = new Map<T.Material, T.Material>();

  function loadModel(file: string, use: (model: T.Group) => void) {
    modelLoader.load(file.startsWith("/") ? file : assetPath + file, ({ scene: model }) => {
      model.traverse(item => {
        if (!(item instanceof T.Mesh)) return;
        const materials = Array.isArray(item.material) ? item.material : [item.material];
        resources.add(item.geometry);
        const prepared = materials.map(material => {
          resources.add(material);
          for (const value of Object.values(material)) if (value instanceof T.Texture) resources.add(value);
          if (!software || !(material instanceof T.MeshStandardMaterial)) return material;
          const previous = lightweightMaterials.get(material);
          if (previous) return previous;
          const simple = new T.MeshLambertMaterial({
            color: material.color, map: material.map, opacity: material.opacity,
            transparent: material.transparent, side: material.side, alphaTest: material.alphaTest,
            depthWrite: material.depthWrite, emissive: material.emissive, emissiveMap: material.emissiveMap,
            emissiveIntensity: material.emissiveIntensity,
          });
          simple.forceSinglePass = true;
          resources.add(simple);
          lightweightMaterials.set(material, simple);
          return simple;
        });
        item.material = Array.isArray(item.material) ? prepared : prepared[0];
      });
      if (disposed) resources.forEach(resource => resource.dispose());
      else {
        use(model);
        invalidate();
      }
    }, undefined, error => console.error("Museum checkpoint model failed to load", error));
  }

  loadModel("Chandelier_03_1k.gltf", model => {
    model.scale.setScalar(1.65);
    model.position.set(0, 5.38, -1.8);
    assets.add(model);
  });
  attachLight(localLights, "#ffe1b9", 74, 0, 4.15, -1.78);
  attachLight(localLights, "#fff0d4", 28, 0, 4.3, 3.35);

  const propModels = new Map<string, Promise<T.Group>>();

  const instances = new Map<string, T.Matrix4[]>();

  function prop(file: string, x: number, y: number, z: number, width: number, height: number, depth: number, angle = 0, parent: T.Group = assets) {
    let model = propModels.get(file);
    if (!model) {
      model = new Promise<T.Group>(resolve => loadModel("/museum/imported/" + file, source => {
        if (file === "wooden_bookshelf_worn.gltf") {
          source.traverse(item => {
            if (item instanceof T.Mesh && (item.material instanceof T.MeshStandardMaterial || item.material instanceof T.MeshLambertMaterial)) item.material.color.set("#ae8364");
          });
        }
        if (file === "corinthian.glb") {
          source.traverse(item => {
            if (!(item instanceof T.Mesh)) return;
            const geometry = item.geometry;
            const position = geometry.attributes.position;
            geometry.computeBoundingBox();
            const bounds = geometry.boundingBox;
            if (!bounds) return;
            const top = bounds.max.y - (bounds.max.y - bounds.min.y) * 0.155;
            const base: number[] = [], cap: number[] = [];
            const indices = geometry.index;
            for (let offset = 0; offset < (indices?.count ?? position.count); offset += 3) {
              const a = indices?.getX(offset) ?? offset;
              const b = indices?.getX(offset + 1) ?? offset + 1;
              const c = indices?.getX(offset + 2) ?? offset + 2;
              const target = (position.getY(a) + position.getY(b) + position.getY(c)) / 3 >= top ? cap : base;
              target.push(a, b, c);
            }
            geometry.setIndex([...base, ...cap]);
            geometry.clearGroups();
            geometry.addGroup(0, base.length, 0);
            geometry.addGroup(base.length, cap.length, 1);
            item.material = [stone, gold];
          });
        }
        resolve(source);
      }));
      propModels.set(file, model);
    }
    const batchKey = file + ":" + parent.uuid;
    let poses = instances.get(batchKey);
    const transform = new T.Matrix4().compose(new T.Vector3(x, y, z),
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), angle), new T.Vector3(width, height, depth));
    if (poses) {
      poses.push(transform);
      return;
    }
    poses = [transform];
    instances.set(batchKey, poses);
    const placement = poses;
    void model.then(source => {
      if (disposed) return;
      source.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(source);
      const size = bounds.getSize(new T.Vector3());
      const center = bounds.getCenter(new T.Vector3());
      const normalized = new T.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z)
        .multiply(new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z));
      const batches = new Map<T.Material, T.BufferGeometry[]>();
      const addInstances = (geometry: T.BufferGeometry, material: T.Material | T.Material[], local: T.Matrix4) => {
        const mesh = new T.InstancedMesh(geometry, material, placement.length);
        const matrix = new T.Matrix4();
        placement.forEach((transform, index) => mesh.setMatrixAt(index, matrix.multiplyMatrices(transform, local)));
        mesh.computeBoundingSphere();
        parent.add(mesh);
      };
      const batchParts = file === "chemistry_set.gltf" || file === "dress-form.glb";
      source.traverse(item => {
        if (!(item instanceof T.Mesh) || !item.visible) return;
        const local = normalized.clone().multiply(item.matrixWorld);
        if (batchParts && !Array.isArray(item.material) && !item.material.transparent) {
          const list = batches.get(item.material) ?? [];
          list.push(item.geometry.clone().applyMatrix4(local));
          batches.set(item.material, list);
        } else {
          addInstances(item.geometry, item.material, local);
        }
      });
      const identity = new T.Matrix4();
      for (const [material, geometries] of batches) {
        const merged = geometries.length > 1 ? mergeGeometries(geometries) : geometries[0];
        if (merged) {
          resources.add(merged);
          addInstances(merged, material, identity);
          if (geometries.length > 1) geometries.forEach(geometry => geometry.dispose());
        } else {
          for (const geometry of geometries) {
            resources.add(geometry);
            addInstances(geometry, material, identity);
          }
        }
      }
      invalidate();
    });
  }

  const waitingFrames = new Set<(model: T.Group) => void>();
  let giltFrame: T.Group | undefined;
  loadModel("fancy_picture_frame_01_1k.gltf", model => {
    model.traverse(item => {
      if (item instanceof T.Mesh && item.material instanceof T.MeshStandardMaterial) {
        item.material.metalness = 0.83;
        item.material.roughness = 0.66;
      }
    });
    model.scale.set(3.75, 3.39, 3.1);
    model.updateMatrixWorld(true);
    giltFrame = model;
    for (const mount of waitingFrames) mount(model);
    waitingFrames.clear();
  });
  const fixture = new T.Group();
  slab(fixture, wood, 0.58, 0.09, 0.08, 0, 1.01, 0);
  const shade = part(fixture, new T.CylinderGeometry(0.048, 0.048, 0.66, 18, 1, false, 0, Math.PI * 1.63), gold, 0, 1.015, 0.25);
  shade.rotation.z = Math.PI / 2;
  slab(fixture, lampGlass, 0.56, 0.014, 0.048, 0, 0.986, 0.244);
  part(fixture, spotlightShape, spotlight, 0, -0.10, 0.16);
  fixture.updateMatrixWorld(true);
  for (const item of fixture.children) if (item instanceof T.Mesh) resources.add(item.geometry);

  const spot = new T.SpotLight("#ffe0b1", 120, 13, 0.88, 0.95, 2);
  spot.position.set(0, 4.98, -3.2);
  spot.target.position.set(0, 1.1, -5.6);
  localLights.add(spot, spot.target);

  return {
    prop, paper: plaster, stone, brass: gold, wallSurface: burgundy,
    projectLight(x: number, z: number) {
      const recessed = part(room, new T.CircleGeometry(0.052, 12), lampGlass, x, 5.402, z);
      recessed.rotation.x = Math.PI / 2;
    },
    wall(side: T.Group, x: number, width: number) {
      const w = width - 0.14;
      slab(side, burgundy, w, 3.75, 0.11, x, 3.18, 0.198);
      slab(side, wood, w, 1.29, 0.16, x, 0.647, 0.245);
      for (const height of [0.12, 1.24, 1.3, 4.83, 4.96, 5.1, 5.29]) {
        const upper = height > 4.7;
        slab(side, upper ? stone : wood, w, upper ? 0.14 : 0.085, upper ? 0.30 + (height - 4.83) * 0.47 : 0.18, x, height, 0.29);
        slab(side, gold, w, upper ? 0.024 : 0.013, 0.035, x, height + 0.025, upper ? 0.47 + (height - 4.83) * 0.21 : 0.393);
      }
      const bays = Math.ceil(w / 1.37);
      for (let i = 0; i < bays; i++) {
        const center = x + w * ((i + 0.5) / bays - 0.5);
        trim(side, wood, center, 0.66, 0.35, w / bays - 0.13, 0.87, 0.08);
        trim(side, gold, center, 0.66, 0.399, w / bays - 0.30, 0.70, 0.012);
      }
      trim(side, gold, x, 3.18, 0.259, w - 0.64, 2.99, 0.017);
    },
    column(side: T.Group, x: number, z: number) {
      const point = side.localToWorld(new T.Vector3(x, 0, z));
      prop("corinthian.glb", point.x, 0, point.z, 0.79, 5.03, 0.79);
      part(side, new T.PlaneGeometry(1.58, 1.28), shadow, x, 0.024, z).rotation.x = -Math.PI / 2;
    },
    frames(entries: { x: number; y: number; z: number; angle: number; preview?: string }[]) {
      if (!entries.length) return () => {};
      const wall = new T.Group();
      assets.add(wall);
      const owned = new Set<T.BufferGeometry | T.Material | T.Texture | T.InstancedMesh>();
      let released = false;
      const transforms = entries.map(({ x, y, z, angle, preview }) => {
        const mount = new T.Group();
        mount.position.set(x, y, z);
        mount.rotation.y = angle;
        mount.scale.setScalar(0.75);
        mount.updateMatrix();
        if (preview) {
          wall.add(mount);
          const imageTexture = loader.load(preview, texture => {
            if (disposed || released) return;
            const aspect = texture.image.width / texture.image.height;
            const width = Math.min(1.94, 1.25 * aspect);
            const material = new T.MeshBasicMaterial({ map: texture });
            const image = part(mount, new T.PlaneGeometry(width, width / aspect), material, 0, 0, 0.074);
            owned.add(image.geometry).add(material);
            invalidate();
          });
          imageTexture.colorSpace = T.SRGBColorSpace;
          owned.add(imageTexture);
        }
        return mount.matrix.clone();
      });
      function addInstances(source: T.Group) {
        const matrix = new T.Matrix4();
        source.traverse(item => {
          if (!(item instanceof T.Mesh)) return;
          const batch = new T.InstancedMesh(item.geometry, item.material, transforms.length);
          transforms.forEach((transform, index) => batch.setMatrixAt(index, matrix.multiplyMatrices(transform, item.matrixWorld)));
          batch.computeBoundingSphere();
          wall.add(batch);
          owned.add(batch);
        });
      }
      addInstances(fixture);
      if (giltFrame) addInstances(giltFrame);
      else waitingFrames.add(addInstances);
      return () => {
        released = true;
        waitingFrames.delete(addInstances);
        wall.removeFromParent();
        owned.forEach(resource => resource.dispose());
      };
    },
    dispose() {
      disposed = true;
      assets.traverse(item => { if (item instanceof T.InstancedMesh) item.dispose(); });
      assets.removeFromParent();
      if (scene.environment === environment) scene.environment = null;
      resources.forEach(resource => resource.dispose());
    },
  };
}
