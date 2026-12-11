import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildAchievementBay } from "./achievement-bay";
import { rooms, roomHalf, type Exhibit, type Hotspot, type Rect, type RoomId } from "./layout";
import { wallCapacity, wallPose, wallRecords, type WallPages } from "./gallery-layout";

const turn = Math.PI / 2;

function addedBox(group: T.Object3D, material: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
}

function batch(group: T.Group) {
  group.updateWorldMatrix(true, true);
  const inverse = group.matrixWorld.clone().invert();
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  group.traverse(item => {
    if (!(item instanceof T.Mesh) || Array.isArray(item.material)) return;
    item.geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, item.matrixWorld));
    const list = batches.get(item.material) ?? [];
    list.push(item.geometry);
    batches.set(item.material, list);
  });
  group.clear();
  for (const [material, sources] of batches) {
    const geometry = sources.length === 1 ? sources[0] : mergeGeometries(sources);
    if (geometry) {
      group.add(new T.Mesh(geometry, material));
      if (sources.length > 1) sources.forEach(item => item.dispose());
    } else {
      for (const source of sources) group.add(new T.Mesh(source, material));
    }
  }
}

function titleAtlas(items: { title: string; group: string; paper: boolean }[], credentials: boolean) {
  const canvas = document.createElement("canvas");
  const width = 256, height = 128, columns = 4, rows = Math.ceil(items.length / columns);
  const resolution = credentials ? 1.5 : 1;
  canvas.width = columns * width * resolution;
  canvas.height = Math.max(1, rows) * height * resolution;
  const ctx = canvas.getContext("2d");
  items.forEach(({ title, group, paper }, index) => {
    if (!ctx) return;
    const x = (index % columns) * width, y = Math.floor(index / columns) * height;
    ctx.save();
    ctx.translate(x * resolution, y * resolution);
    ctx.scale(resolution, resolution);
    ctx.fillStyle = paper ? "#e9ddc2" : "#2d1917";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = paper ? "#9b764b" : "#bf9a5c";
    ctx.strokeRect(5, 5, width - 10, height - 10);
    ctx.strokeRect(8, 8, width - 16, height - 16);
    ctx.fillStyle = paper ? "#34231d" : "#f1d4a0";
    ctx.textAlign = "center";
    let size = paper ? 22 : 20;
    let lines: string[] = [];
    do {
      ctx.font = "bold " + size + "px Georgia";
      lines = [""];
      for (const word of title.split(/\s+/)) {
        const last = lines.length - 1;
        const combined = lines[last] ? lines[last] + " " + word : word;
        if (ctx.measureText(combined).width > 219 && lines[last]) lines.push(word);
        else lines[last] = combined;
      }
      if (!credentials || lines.length * (size + 2) <= 78 || size <= 10) break;
      size--;
    } while (true);
    const output = credentials ? lines : lines.slice(0, 3);
    const lineHeight = size + 2;
    output.forEach((line, i) => ctx.fillText(!credentials && i === 2 && lines.length > 3 ? line + "?" : line,
      width / 2, 57 - (output.length - 1) * lineHeight / 2 + i * lineHeight, 222));
    ctx.font = "11px Georgia";
    ctx.fillText(group.toUpperCase(), width / 2, 106, 222);
    ctx.restore();
  });
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new T.MeshBasicMaterial({ map: texture, toneMapped: false });
  return {
    material,
    plane(index: number, w: number, h: number) {
      const geo = new T.PlaneGeometry(w, h);
      const uv = geo.attributes.uv;
      for (let vertex = 0; vertex < uv.count; vertex++) {
        uv.setXY(vertex, (index % columns + 0.008 + uv.getX(vertex) * 0.984) / columns,
          1 - (Math.floor(index / columns) + 0.01 + (1 - uv.getY(vertex)) * 0.98) / Math.max(1, rows));
      }
      return new T.Mesh(geo, material);
    },
  };
}

function recruitmentSculpture() {
  const group = new T.Group();
  const gold = new T.MeshStandardMaterial({ color: 0xb08a45, metalness: 0.72, roughness: 0.36 });
  const bronze = new T.MeshStandardMaterial({ color: 0x593b28, metalness: 0.5, roughness: 0.46 });
  const ivory = new T.MeshStandardMaterial({ color: 0xf2dfb6, roughness: 0.68 });
  const dark = new T.MeshStandardMaterial({ color: 0x30231c, roughness: 0.63 });
  const caseBody = new T.Group();
  caseBody.position.set(-0.20, 0, -0.09);
  caseBody.rotation.y = -0.19;
  addedBox(caseBody, bronze, 0.75, 0.49, 0.27, 0, 0.245, 0);
  addedBox(caseBody, gold, 0.72, 0.46, 0.045, 0, 0.245, 0.145);
  addedBox(caseBody, bronze, 0.66, 0.011, 0.008, 0, 0.32, 0.171);
  for (const x of [-0.23, 0.23]) addedBox(caseBody, bronze, 0.049, 0.072, 0.026, x, 0.31, 0.176);
  for (const x of [-0.10, 0.10]) addedBox(caseBody, gold, 0.045, 0.09, 0.066, x, 0.52, 0);
  addedBox(caseBody, gold, 0.24, 0.045, 0.066, 0, 0.565, 0);
  group.add(caseBody);

  const resume = new T.Group();
  resume.position.set(0.21, 0.205, 0.145);
  resume.rotation.set(-0.40, 0.15, -0.16);
  addedBox(resume, ivory, 0.28, 0.4, 0.014, 0, 0, 0);
  addedBox(resume, bronze, 0.16, 0.019, 0.003, -0.023, 0.136, 0.009);
  for (let line = 0; line < 5; line++) {
    addedBox(resume, dark, line === 4 ? 0.12 : 0.205, 0.008, 0.003, line === 4 ? -0.041 : 0, 0.076 - line * 0.041, 0.009);
  }
  group.add(resume);

  const lens = new T.Group();
  lens.position.set(0.41, 0.30, 0.245);
  lens.rotation.set(-0.22, 0.14, 0.54);
  const rim = new T.Mesh(new T.TorusGeometry(0.105, 0.017, 7, 26), gold);
  lens.add(rim);
  const glass = new T.Mesh(new T.CircleGeometry(0.099, 26),
    new T.MeshPhysicalMaterial({ color: 0xdce4d2, transparent: true, opacity: 0.24, roughness: 0.17, depthWrite: false }));
  lens.add(glass);
  addedBox(lens, bronze, 0.043, 0.175, 0.041, 0, -0.186, 0);
  addedBox(lens, gold, 0.048, 0.044, 0.045, 0, -0.12, 0);
  group.add(lens);
  batch(group);
  return group;
}

export function buildMuseum(scene: T.Scene, exhibits: Exhibit[], manager: T.LoadingManager, software: boolean, invalidate: () => void) {
  const blocks: Rect[] = [];
  const hotspots = new Map<string, Hotspot>();
  const targets: T.Mesh[] = [];
  const world = new T.Group();
  scene.add(world);
  const invisible = new T.MeshBasicMaterial({ visible: false });
  const grand = new T.Group();
  world.add(grand);
  const bay = buildAchievementBay(scene, grand, 0, 0, manager, software, invalidate);
  batch(grand);

  for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const wall = new T.Group();
    wall.position.set(dx * roomHalf, 0, dz * roomHalf);
    wall.rotation.y = Math.atan2(-dx, -dz);
    grand.add(wall);
    const width = roomHalf * 2;
    addedBox(wall, bay.wallSurface, width, 5.48, 0.31, 0, 2.74, 0);
    bay.wall(wall, 0, width);
    blocks.push({ x: dx * roomHalf, z: dz * roomHalf, w: dx ? 0.36 : width, d: dx ? width : 0.36 });
    if (dx === 0) {
      for (const x of [-5.94, 5.94]) {
        bay.column(wall, x, 0.55);
        blocks.push({ x, z: dz * 6.45, w: 0.8, d: 0.8 });
      }
    }
    batch(wall);
  }

  const bookCovers = new Map<string, T.Group>();
  const catalogue = new Map(rooms.map(({ id }) => [id, wallRecords(exhibits, id)]));
  const innovation = catalogue.get("innovation") ?? [];
  const projects = innovation.filter(item => !item.experience);
  const experience = innovation.filter(item => item.experience);
  const projectsPerPage = 2, experiencePerPage = 3;
  const innovationPages = Math.max(1, Math.ceil(projects.length / projectsPerPage), Math.ceil(experience.length / experiencePerPage));
  const projectSlots = Math.min(projects.length, projectsPerPage);
  const projectPose = (slot: number) => {
    const pose = wallPose("innovation", slot, projectSlots);
    return { ...pose, x: pose.x - 2.68 };
  };
  const experiencePose = (slot: number) => ({ x: 0.85 + slot * 1.72, y: 2.1, z: -6.60, angle: 0, width: 1.48, height: 0.89 });
  const addresses = new Map<string, { room: RoomId; index: number }>();
  for (const [room, records] of catalogue) {
    if (room === "innovation") continue;
    records.forEach(({ id }, index) => addresses.set(id, { room, index: Math.floor(index / wallCapacity[room]) }));
  }

  projects.forEach(({ id }, index) => addresses.set(id, { room: "innovation", index: Math.floor(index / projectsPerPage) }));
  experience.forEach(({ id }, index) => addresses.set(id, { room: "innovation", index: Math.floor(index / experiencePerPage) }));
  const wallLabels = titleAtlas([
    { title: "Projects", group: "", paper: false },
    { title: "Professional Journey", group: "", paper: false },
    { title: "Experience exhibits", group: "Awaiting publication", paper: true },
  ], false);
  const projectHeading = wallLabels.plane(0, 2.25, 0.62);
  const experienceHeading = wallLabels.plane(1, 2.65, 0.62);
  projectHeading.position.set(-2.68, 3.22, -6.57);
  experienceHeading.position.set(2.57, 3.22, -6.57);
  world.add(projectHeading, experienceHeading);
  if (!experience.length) {
    const empty = wallLabels.plane(2, 1.85, 0.9);
    empty.position.set(2.57, 2.1, -6.56);
    world.add(empty);
  }
  const plinths = new T.Group();
  world.add(plinths);
  for (let index = 0; index < projectSlots; index++) {
    const { x, y, z } = projectPose(index);
    addedBox(plinths, bay.stone, 1.54, 0.92, 0.95, x, y - 0.42, z - 0.50);
    addedBox(plinths, bay.stone, 1.72, 0.11, 1.07, x, y + 0.04, z - 0.50);
    blocks.push({ x, z: z - 0.52, w: 1.67, d: 1.04 });
    bay.projectLight(x, z - 0.43);
  }
  batch(plinths);
  const projectArt = new Map<number, T.Group>();
  const art: Record<string, [string, number, number, number, number, number?]> = {
    "project-outfitdiaries": ["dress-form.glb", 0.9, 0.64, 1.51, 0.57],
    "project-sap-procurement-analytics": ["ClassicConsole_01.gltf", 0.92, 1.21, 0.53, 0.61],
    "project-obesity-dashboard": ["chemistry_set.gltf", 0.9, 1.20, 0.75, 0.64],
    "project-netflix-eda": ["Camera_01.gltf", 0.90, 0.83, 0.70, 0.64, -0.38],
  };
  projects.forEach((exhibit, index) => {
    const asset = art[exhibit.id];
    const recruitment = exhibit.id === "project-talentbridge-recruitment-management-system";
    if (!asset && !recruitment) return;
    const page = Math.floor(index / projectsPerPage);
    let layer = projectArt.get(page);
    if (!layer) {
      layer = new T.Group();
      projectArt.set(page, layer);
      world.add(layer);
    }
    const { x, y: plinth, z } = projectPose(index % projectsPerPage);
    if (recruitment) {
      const sculpture = recruitmentSculpture();
      sculpture.position.set(x, plinth + 0.095, z - 0.48);
      layer.add(sculpture);
    } else if (asset) {
      const [file, y, width, height, depth, angle] = asset;
      bay.prop(file, x, y, z - 0.48, width, height, depth, angle, layer);
    }
  });

  const cleanups = new Map<RoomId, () => void>();
  let pageViews: WallPages = {};
  function showPage(room: RoomId, index: number) {
    const records = catalogue.get(room);
    const capacity = wallCapacity[room];
    const pages = room === "innovation" ? innovationPages : Math.max(1, Math.ceil((records?.length ?? 0) / capacity));
    if (!records || !Number.isInteger(index) || index < 0 || index >= pages || pageViews[room]?.index === index) return false;
    cleanups.get(room)?.();

    const projectEntries = room === "innovation" ? projects.slice(index * projectsPerPage, (index + 1) * projectsPerPage) : [];
    const entries = room === "innovation" ? [...projectEntries, ...experience.slice(index * experiencePerPage, (index + 1) * experiencePerPage)]
      : records.slice(index * capacity, (index + 1) * capacity);
    const credentials = room === "achievement";
    const layer = new T.Group();
    const plaques = new T.Group();
    layer.add(plaques);
    world.add(layer);
    const pictures: Parameters<typeof bay.frames>[0] = [];
    const pageTargets: T.Mesh[] = [];
    const atlas = titleAtlas(entries.map(exhibit => ({
      title: exhibit.title, group: (exhibit.experience ? exhibit.summary : exhibit.group) ?? "", paper: !!exhibit.experience || credentials || room === "biography",
    })), credentials);

    for (const [slot, exhibit] of entries.entries()) {
      const pedestal = room === "innovation" && !exhibit.experience;
      const { x, z, y, angle, width, height } = exhibit.experience ? experiencePose(slot - projectEntries.length)
        : pedestal ? projectPose(slot) : wallPose(room, slot, entries.length);
      const dx = Math.sin(angle), dz = Math.cos(angle);
      const focus = { x, y: pedestal ? y + 0.74 : y, z, angle };
      hotspots.set(exhibit.id, { id: exhibit.id, title: exhibit.title, room,
        x: x + dx * 0.52, z: z + dz * 0.52, focus });
      const pick = new T.Mesh(new T.BoxGeometry(width + 0.17, pedestal ? 1.9 : height + 0.13, 0.21), invisible);
      pick.position.set(x + dx * 0.05, pedestal ? y + 0.42 : y, z + dz * 0.05);
      pick.rotation.y = angle;
      pick.userData.hotspot = exhibit.id;
      layer.add(pick);
      targets.push(pick);
      pageTargets.push(pick);

      const label = atlas.plane(slot, width, height);
      const stand = new T.Group();
      stand.position.set(x, y, z);
      stand.rotation.y = angle;
      if (room === "literature") {
        stand.position.x -= dx * 0.06;
        const cover = new T.Group();
        cover.position.x = -width / 2;
        label.position.x = width / 2;
        cover.add(label);
        stand.add(cover);
        addedBox(stand, bay.paper, width, height, 0.14, 0, 0, -0.075);
        layer.add(stand);
        bookCovers.set(exhibit.id, cover);
        continue;
      }
      stand.add(label);
      plaques.add(stand);
      if (credentials) {
        pictures.push({ x: x - dx * 0.054, y, z: z - dz * 0.054, angle, preview: exhibit.credentialPreview });
        if (exhibit.credentialPreview) {
          label.position.set(0, -0.60, 0.04);
          label.scale.set(0.94, 0.47, 1);
        }
      } else if (exhibit.experience) {
        for (const edge of [-1, 1]) {
          addedBox(stand, bay.brass, width + 0.16, 0.075, 0.08, 0, edge * (height / 2 + 0.035), 0);
          addedBox(stand, bay.brass, 0.075, height, 0.08, edge * (width / 2 + 0.035), 0, 0);
        }
      } else if (pedestal) {
        label.position.set(0, -0.19, 0.071);
        label.scale.y = 0.79;
      }
    }
    batch(plaques);
    const disposePictures = credentials ? bay.frames(pictures) : undefined;
    if (room === "innovation") {
      for (const [page, art] of projectArt) art.visible = page === index;
    }
    pageViews = { ...pageViews, [room]: { index, pages, visible: pageTargets.length, total: records.length } };
    cleanups.set(room, () => {
      for (const target of pageTargets) {
        targets.splice(targets.indexOf(target), 1);
        const id = target.userData.hotspot;
        hotspots.delete(id);
        bookCovers.delete(id);
      }
      disposePictures?.();
      layer.traverse(item => { if (item instanceof T.Mesh) item.geometry.dispose(); });
      layer.removeFromParent();
      atlas.material.map?.dispose();
      atlas.material.dispose();
    });
    return true;
  }

  for (const { id } of rooms) showPage(id, 0);

  for (const z of [-2.85, 0, 2.85]) {
    blocks.push({ x: -6.49, z, w: 0.72, d: 2.77 });
    bay.prop("wooden_bookshelf_worn.gltf", -6.42, 0.06, z, 2.78, 4.32, 0.74, turn);
    for (const y of [0.29, 0.88, 1.43, 2.04, 2.69, 3.50]) {
      bay.prop("library-volumes.glb", -6.48, y, z - 0.06, 2.48, 0.44, 0.29, turn);
    }
  }
  bay.prop("gothic_statue.gltf", 5.45, 0.02, 5.65, 0.96, 2.02, 0.81, Math.PI);
  blocks.push({ x: 5.45, z: 5.65, w: 0.9, d: 0.78 });

  return {
    blocks, targets, hotspots, bookCovers, addresses, showPage,
    wallPages: () => pageViews,
    dispose() {
      for (const dispose of cleanups.values()) dispose();
      const materials = new Set<T.Material>([invisible]);
      world.traverse(item => {
        if (!(item instanceof T.Mesh)) return;
        if (item instanceof T.InstancedMesh) item.dispose();
        else item.geometry.dispose();
        for (const material of Array.isArray(item.material) ? item.material : [item.material]) materials.add(material);
      });
      bay.dispose();
      wallLabels.material.map?.dispose();
      for (const material of materials) material.dispose();
      world.removeFromParent();
    },
  };
}
