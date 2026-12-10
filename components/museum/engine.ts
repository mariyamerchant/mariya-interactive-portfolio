import * as T from "three";
import { rooms, visibleBetween, walkable, type Exhibit, type HallId, type Hotspot, type Rect, type RoomId } from "./layout";
import { buildMuseum } from "./world";
import { makeVisitor } from "./visitor";
import { guidePath, type FloorPoint } from "./guide-path";
import type { WallPages } from "./gallery-layout";
import type { CuratorTarget } from "@/lib/curator-contract";

export type VisitState = { hall: HallId; room: RoomId; nearby?: Hotspot; walls: WallPages; marked: number; x: number; z: number; facing: number };
export type GuideResult = "arrived" | "interrupted" | "unreachable";
export type Tour = {
  go: (room: RoomId) => void;
  guide: (target: CuratorTarget, finished: (state: GuideResult) => void) => boolean;
  stopGuide: () => void;
  highlight: (ids: string[]) => number;
  showPage: (room: RoomId, index: number) => void;
  interact: () => void;
  pause: (paused: boolean, exhibitId?: string) => void;
  joystick: (x: number, y: number) => void;
  setDetail: (detail: boolean) => void;
  dispose: () => void;
};

function clearCameraDistance(x: number, z: number, dx: number, dz: number, limit: number, blocks: Rect[]) {
  let distance = limit;
  for (const block of blocks) {
    const halfWidth = block.w / 2 + 0.20;
    const halfDepth = block.d / 2 + 0.20;
    const offsetX = x - block.x;
    const offsetZ = z - block.z;
    if ((Math.abs(dx) < 1e-6 && Math.abs(offsetX) >= halfWidth) ||
      (Math.abs(dz) < 1e-6 && Math.abs(offsetZ) >= halfDepth)) continue;
    const tx1 = Math.abs(dx) < 1e-6 ? -Infinity : (-halfWidth - offsetX) / dx;
    const tx2 = Math.abs(dx) < 1e-6 ? Infinity : (halfWidth - offsetX) / dx;
    const tz1 = Math.abs(dz) < 1e-6 ? -Infinity : (-halfDepth - offsetZ) / dz;
    const tz2 = Math.abs(dz) < 1e-6 ? Infinity : (halfDepth - offsetZ) / dz;
    const enter = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
    const exit = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
    if (exit > 0 && enter <= exit) distance = Math.min(distance, Math.max(0.24, enter - 0.08));
  }
  return distance;
}

function detectSoftwareRendering() {
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const context = probe.getContext("webgl2", { antialias: false });
  if (!context) return false;
  const extension = context.getExtension("WEBGL_debug_renderer_info");
  const device = extension ? String(context.getParameter(extension.UNMASKED_RENDERER_WEBGL)) : "";
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return /SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render/i.test(device);
}

const moveKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]);

export function startTour(
  canvas: HTMLCanvasElement,
  exhibits: Exhibit[],
  onVisit: (state: VisitState) => void,
  onExhibit: (id: string) => void,
  onFailure: () => void,
  onReady: () => void,
  onCuratorPosition: (x: number, y: number) => void,
  onManualInput: () => void,
  personalizedAvatar = false,
): Tour {
  const compact = matchMedia("(pointer: coarse)").matches;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ceiling = Math.min(devicePixelRatio, compact ? 1 : 1.25);
  let resolution = Math.min(ceiling, 0.9);
  const software = detectSoftwareRendering();
  const renderer = new T.WebGLRenderer({ canvas, antialias: !software, powerPreference: "default" });
  renderer.setPixelRatio(resolution);
  renderer.setClearColor("#1b1210");
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.17;
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight("#fff0d7", "#806666", 1.38));
  const camera = new T.PerspectiveCamera(55, 1, 0.10, 32);
  const manager = new T.LoadingManager();
  const world = buildMuseum(scene, exhibits, manager, software, () => invalidate());
  let visitorReady = false, announcedReady = false;
  const visitor = makeVisitor(scene, manager, () => { visitorReady = true; invalidate(); }, onFailure, personalizedAvatar);

  const keys = new Set<string>();
  const stick = new T.Vector2();
  const movement = new T.Vector2();
  const velocity = new T.Vector2();
  const eye = new T.Vector3();
  const aim = new T.Vector3();
  const focusEye = new T.Vector3();
  const focusAim = new T.Vector3();
  const pointer = new T.Vector2();
  const raycaster = new T.Raycaster();
  const position = visitor.root.position;
  const curatorAnchor = new T.Vector3();
  const highlights = new T.Group();
  let highlightIds = new Set<string>();
  const highlightMaterial = new T.LineBasicMaterial({ color: "#ffd47e", toneMapped: false });
  scene.add(highlights);
  let guidance: {
    path: FloorPoint[]; index: number; speed: number; angle: number; room: RoomId; finished: (state: GuideResult) => void;
  } | undefined;
  const events = new AbortController();
  const signal = events.signal;
  let room: RoomId = "entrance";
  const hall: HallId = "grand";
  let yaw = 0, pitch = 0.3, targetYaw = yaw, targetPitch = pitch, bearing = 0, boom = 3.5;
  let wallOverview = 0;
  let paused = false, inspecting = false, blend = 0;
  let focus: Hotspot | undefined;
  let nearby: Hotspot | undefined;
  let drag: { id: number; x: number; y: number; dx: number; dy: number; turned: boolean } | undefined;
  let frame = 0, last = 0, lastDraw = 0, lastReport = 0;
  let lastProfileRender = 0;
  let drawn = false, dirty = true, disposed = false, lost = false;
  let sidePanel = false, lensShift = -1;
  let preferDetail = false;
  let averageFrame = 16.7, sampleCount = 0, adaptAt = 0;
  let reportedX = Infinity, reportedZ = Infinity, reportedYaw = Infinity;

  function wake() {
    if (!frame && !disposed && !lost && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function invalidate() {
    dirty = true;
    wake();
  }

  manager.onLoad = manager.onProgress = invalidate;

  function report() {
    reportedX = position.x;
    reportedZ = position.z;
    reportedYaw = yaw;
    onVisit({ hall, room, nearby, walls: world.wallPages(), marked: highlights.children.length, x: position.x, z: position.z, facing: yaw });
  }

  function sectionPoint(section: (typeof rooms)[number]) {
    return section.id === "achievement" && world.wallPages().achievement?.visible
      ? { ...section, x: 4.2, z: 0 }
      : section;
  }

  function revealExhibit(id: string) {
    const address = world.addresses.get(id);
    if (address && world.showPage(address.room, address.index)) {
      redrawHighlights();
      updateNearby();
      report();
    }
  }

  function showPage(room: RoomId, index: number) {
    if (!world.showPage(room, index)) return;
    finishGuide("interrupted");
    redrawHighlights();
    updateNearby();
    report();
  }

  function go(id: RoomId) {
    finishGuide("interrupted");
    const target = rooms.find(item => item.id === id);
    if (!target) return;
    if (focus) {
      const cover = world.bookCovers.get(focus.id);
      if (cover) cover.rotation.y = 0;
    }
    focus = undefined;
    inspecting = false;
    blend = 0;
    const point = sectionPoint(target);
    position.set(point.x, 0, point.z);
    room = id;
    velocity.set(0, 0);
    yaw = targetYaw = target.yaw;
    pitch = targetPitch = 0.3;
    bearing = yaw + Math.PI;
    visitor.root.rotation.y = bearing;
    boom = 3.5;
    nearby = undefined;
    invalidate();
    updateNearby();
    report();
  }

  function finishGuide(result: GuideResult) {
    const current = guidance;
    guidance = undefined;
    if (current) {
      velocity.set(0, 0);
      if (result === "interrupted") targetYaw = yaw;
      current.finished(result);
    }
  }

  function face(angle: number) {
    targetYaw = yaw + Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw));
  }

  function guide(target: CuratorTarget, finished: (state: GuideResult) => void) {
    if (paused || disposed || lost || !announcedReady) return false;
    if ("exhibitId" in target) revealExhibit(target.exhibitId);
    const point = "exhibitId" in target ? world.hotspots.get(target.exhibitId) : undefined;
    if ("exhibitId" in target && !point?.focus) return false;
    const section = rooms.find(item => item.id === ("section" in target ? target.section : point?.room));
    if (!section) return false;
    const angle = point?.focus?.angle ?? section.yaw;
    const end = point ? { x: point.x + Math.sin(angle) * 1.1, z: point.z + Math.cos(angle) * 1.1 } : sectionPoint(section);
    const path = guidePath(position, end, world.blocks);
    if (!path) return false;
    finishGuide("interrupted");
    resetInput();
    guidance = { path, index: 0, speed: 0, angle, room: section.id, finished };
    invalidate();
    return true;
  }

  function walkGuide(dt: number) {
    const current = guidance;
    if (!current) return 0;
    const next = current.path[current.index];
    if (!next) {
      face(current.angle);
      bearing = targetYaw + Math.PI;
      if (Math.abs(yaw - targetYaw) < 0.04) {
        room = current.room;
        report();
        finishGuide("arrived");
      }
      return 0;
    }
    const dx = next.x - position.x, dz = next.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.02) {
      current.index++;
      return 0;
    }
    const angle = Math.atan2(-dx, -dz);
    face(current.index === current.path.length - 1 && distance < 1.35 ? current.angle : angle);
    targetPitch = 0.3;
    bearing = Math.atan2(dx, dz);
    current.speed = T.MathUtils.damp(current.speed, Math.min(2.7, 0.35 + distance * 4), 9, dt);
    const fraction = Math.min(1, current.speed * dt / distance);
    const x = position.x + dx * fraction, z = position.z + dz * fraction;
    if (!walkable(x, z, world.blocks)) {
      finishGuide("unreachable");
      return 0;
    }
    position.x = x;
    position.z = z;
    if (fraction >= 1) current.index++;
    return current.speed / 3.4;
  }

  function redrawHighlights() {
    for (const item of highlights.children) (item as T.LineSegments).geometry.dispose();
    highlights.clear();
    for (const target of world.targets) {
      if (!highlightIds.has(target.userData.hotspot)) continue;
      const edges = new T.EdgesGeometry(target.geometry);
      target.geometry.computeBoundingBox();
      const bounds = target.geometry.boundingBox;
      if (bounds) {
        const top = bounds.max.y + 0.17;
        const front = bounds.max.z + 0.02;
        const marker = [-0.13, top, front, 0, top - 0.11, front, 0, top - 0.11, front, 0.13, top, front];
        edges.setAttribute("position", new T.Float32BufferAttribute([...edges.attributes.position.array, ...marker], 3));
      }
      const outline = new T.LineSegments(edges, highlightMaterial);
      outline.position.copy(target.position);
      outline.rotation.copy(target.rotation);
      outline.scale.setScalar(1.045);
      highlights.add(outline);
    }
    invalidate();
    return highlights.children.length;
  }

  function highlight(ids: string[]) {
    highlightIds = new Set(ids.filter(id => world.addresses.has(id)));
    const represented = new Set<RoomId>();
    for (const hotspot of world.hotspots.values()) {
      if (highlightIds.has(hotspot.id)) represented.add(hotspot.room);
    }
    for (const id of highlightIds) {
      const address = world.addresses.get(id);
      if (address && !represented.has(address.room)) {
        world.showPage(address.room, address.index);
        represented.add(address.room);
      }
    }
    const marked = redrawHighlights();
    updateNearby();
    report();
    return marked;
  }

  function canReach(hotspot: Hotspot) {
    return Math.hypot(position.x - hotspot.x, position.z - hotspot.z) <= 2.45 &&
      visibleBetween(position.x, position.z, hotspot.x, hotspot.z, world.blocks);
  }

  function updateNearby() {
    let closest = Infinity;
    let target: Hotspot | undefined;
    for (const hotspot of world.hotspots.values()) {
      const distance = Math.hypot(position.x - hotspot.x, position.z - hotspot.z);
      if (distance >= closest || distance > 2.45 || !canReach(hotspot)) continue;
      closest = distance;
      target = hotspot;
    }
    // In open floor space use the closest nearby section, rather than the last exhibit visited.
    const section = rooms.find(item => item.id === room);
    let nextRoom = target?.room ?? "entrance";
    if (!target) {
      let distance = 1.65;
      for (const item of rooms) {
        const candidate = Math.hypot(position.x - item.x, position.z - item.z);
        if (candidate >= distance) continue;
        distance = candidate;
        nextRoom = item.id;
      }
      if (nextRoom === "entrance" && section && Math.hypot(position.x - section.x, position.z - section.z) < 1.95) nextRoom = room;
    }
    if (nextRoom !== room || target !== nearby) {
      room = nextRoom;
      nearby = target;
      report();
    }
  }

  function interact(hotspot = nearby) {
    if (paused || blend > 0 || !hotspot || !canReach(hotspot)) return;
    pause(true, hotspot.id);
    onExhibit(hotspot.id);
  }

  function resetInput() {
    keys.clear();
    velocity.set(0, 0);
    stick.set(0, 0);
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = undefined;
  }

  function pause(value: boolean, exhibitId?: string) {
    paused = value;
    if (value) finishGuide("interrupted");
    resetInput();
    if (exhibitId) revealExhibit(exhibitId);
    const target = exhibitId ? world.hotspots.get(exhibitId) : undefined;
    if (focus && focus !== target) {
      const cover = world.bookCovers.get(focus.id);
      if (cover) cover.rotation.y = 0;
    }
    inspecting = Boolean(target?.focus);
    if (target && inspecting) focus = target;
    invalidate();
  }

  function keydown(event: KeyboardEvent) {
    if (paused || event.altKey || event.ctrlKey || event.metaKey || (event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, select, [contenteditable]"))) return;
    if (event.code === "Escape") {
      onManualInput();
      finishGuide("interrupted");
    }
    if (moveKeys.has(event.code)) {
      event.preventDefault();
      onManualInput();
      finishGuide("interrupted");
      keys.add(event.code);
      wake();
    }
    if (event.code === "KeyE" && !event.repeat) interact();
  }

  function pointerDown(event: PointerEvent) {
    if (paused || blend > 0 || (event.button !== 0 && event.button !== 2)) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, turned: event.button === 2 };
  }

  function pointerMove(event: PointerEvent) {
    if (paused || drag?.id !== event.pointerId) return;
    drag.dx += event.clientX - drag.x;
    drag.dy += event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (Math.hypot(drag.dx, drag.dy) > 4) drag.turned = true;
    if (drag.turned) { onManualInput(); finishGuide("interrupted"); wake(); }
  }

  function pointerUp(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    const click = !drag.turned && event.type === "pointerup";
    if (drag.turned && applyOrbit()) wake();
    drag = undefined;
    if (!click || paused) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(world.targets, false).find(item => {
      const target = world.hotspots.get(item.object.userData.hotspot);
      return target && canReach(target);
    });
    if (hit) interact(world.hotspots.get(hit.object.userData.hotspot));
  }

  function applyOrbit() {
    if (!drag?.turned || (!drag.dx && !drag.dy)) return false;
    targetYaw -= drag.dx * 0.0055;
    targetPitch = T.MathUtils.clamp(targetPitch + drag.dy * 0.003, 0.06, 0.68);
    drag.dx = drag.dy = 0;
    return true;
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    sidePanel = width >= 900;
    camera.aspect = width / height;
    lensShift = -1;
    renderer.setSize(width, height, false);
    invalidate();
  }

  function applyMovement(dt: number) {
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
    movement.set(held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + stick.x,
      held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp") + stick.y);
    if (movement.lengthSq() > 1) movement.normalize();
    const angle = -yaw;
    const dx = movement.x * Math.cos(angle) - movement.y * Math.sin(angle);
    const dz = movement.x * Math.sin(angle) + movement.y * Math.cos(angle);
    const easing = reduced ? 1 : 1 - Math.exp(-(movement.lengthSq() ? 12 : 17) * dt);
    velocity.x = T.MathUtils.lerp(velocity.x, dx * 3.4, easing);
    velocity.y = T.MathUtils.lerp(velocity.y, dz * 3.4, easing);
    if (velocity.lengthSq() < 0.0025) {
      velocity.set(0, 0);
      return 0;
    }
    const steps = Math.max(1, Math.ceil(dt * velocity.length() / 0.10));
    const sx = velocity.x * dt / steps;
    const sz = velocity.y * dt / steps;
    const previousX = position.x, previousZ = position.z;
    for (let i = 0; i < steps; i++) {
      if (walkable(position.x + sx, position.z, world.blocks)) position.x += sx;
      if (walkable(position.x, position.z + sz, world.blocks)) position.z += sz;
    }
    const deltaX = position.x - previousX, deltaZ = position.z - previousZ;
    if (deltaX || deltaZ) bearing = Math.atan2(deltaX, deltaZ);
    return Math.min(1, Math.hypot(deltaX, deltaZ) / (dt * 3.4));
  }

  function updateCamera(dt: number) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const overviewTarget = Number(room === "achievement" && sin < -0.55 && !inspecting);
    wallOverview = reduced ? overviewTarget : T.MathUtils.damp(wallOverview, overviewTarget, 8, dt);
    if (Math.abs(wallOverview - overviewTarget) < 0.006) wallOverview = overviewTarget;
    const targetBoom = (compact ? 2.89 : 3.65) + wallOverview * (compact ? 0.5 : 1);

    const safe = clearCameraDistance(position.x, position.z, sin, cos, targetBoom, world.blocks);
    boom = reduced || safe < boom ? safe : T.MathUtils.damp(boom, safe, 9, dt);
    if (Math.abs(boom - safe) < 0.008) boom = safe;
    aim.set(position.x, 1.92 + wallOverview * 0.63, position.z);
    eye.set(position.x + sin * boom, 1.63 + pitch * boom, position.z + cos * boom);
    const amount = T.MathUtils.smoothstep(blend, 0, 1);
    if (focus?.focus) {
      const { x, y, z, angle } = focus.focus;
      focusAim.set(x, y, z);
      focusEye.set(x + Math.sin(angle) * 2.34, y + 0.45, z + Math.cos(angle) * 2.34);
      eye.lerp(focusEye, amount);
      aim.lerp(focusAim, amount);
      const cover = world.bookCovers.get(focus.id);
      if (cover) cover.rotation.y = -amount * Math.PI * 0.77;
      if (!blend && !inspecting) focus = undefined;
    }
    if (lensShift !== amount) {
      lensShift = amount;
      camera.filmOffset = sidePanel ? amount * camera.getFilmWidth() * 0.18 : 0;
      camera.updateProjectionMatrix();
      if (!sidePanel && amount) {
        camera.projectionMatrix.elements[9] -= amount * 0.55;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
    }
    camera.position.copy(eye);
    camera.lookAt(aim);
  }

  function setQuality(now: number, active: boolean) {
    if (preferDetail || !active || !lastDraw || !last) {
      sampleCount = 0;
      return;
    }
    averageFrame = T.MathUtils.lerp(averageFrame, Math.min(now - lastDraw, 250), 0.13);
    if (++sampleCount < 3 || now < adaptAt) return;
    const next = averageFrame > 27 ? Math.max(Math.min(ceiling, 0.72), resolution - 0.08) :
      averageFrame < 18 && sampleCount > 90 ? Math.min(ceiling, resolution + 0.06) : resolution;
    if (next === resolution) return;
    resolution = next;
    sampleCount = 0;
    adaptAt = now + 1400;
    renderer.setPixelRatio(resolution);
  }

  function draw(now: number) {
    frame = 0;
    if (lost || disposed || document.hidden) return;
    if (paused && !inspecting && !blend && drawn && announcedReady) {
      last = 0;
      return;
    }
    const dt = last ? Math.max(0.001, Math.min((now - last) / 1000, 0.10)) : 1 / 60;
    const oldBlend = blend;
    blend = reduced ? Number(inspecting) : T.MathUtils.clamp(blend + dt * (inspecting ? 3.5 : -4), 0, 1);
    applyOrbit();
    yaw = reduced ? targetYaw : T.MathUtils.damp(yaw, targetYaw, 15, dt);
    pitch = reduced ? targetPitch : T.MathUtils.damp(pitch, targetPitch, 15, dt);
    const orbiting = Math.abs(yaw - targetYaw) + Math.abs(pitch - targetPitch) >= 0.001;
    if (!orbiting) { yaw = targetYaw; pitch = targetPitch; }

    const speed = !paused && !blend ? (guidance ? walkGuide(dt) : applyMovement(dt)) : 0;
    const toTurn = Math.atan2(Math.sin(bearing - visitor.root.rotation.y), Math.cos(bearing - visitor.root.rotation.y));
    const turning = Math.abs(toTurn) >= 0.008 && !reduced;
    visitor.root.rotation.y += turning ? toTurn * (1 - Math.exp(-12 * dt)) : toTurn;
    if (!paused && now - lastReport >= 68 && (dirty || speed || turning || orbiting || velocity.lengthSq())) {
      lastReport = now;
      updateNearby();
      if (Math.abs(position.x - reportedX) > 0.012 || Math.abs(position.z - reportedZ) > 0.012 || Math.abs(yaw - reportedYaw) > 0.012) report();
    }

    const movingCamera = orbiting || oldBlend !== blend;
    const input = !paused && !blend && (keys.size > 0 || stick.lengthSq() > 0 || velocity.lengthSq() > 0);
    const animating = !paused && visitor.update(dt, speed, reduced);
    const previousBoom = boom;
    const previousOverview = wallOverview;
    const needsRender = !drawn || dirty || movingCamera || speed > 0 || turning || animating;
    if (needsRender || last) updateCamera(dt);
    const cameraSettling = boom !== previousBoom || wallOverview !== previousOverview;
    const active = Boolean(guidance || input || turning || movingCamera || cameraSettling || animating);

    if (needsRender || cameraSettling) {
      setQuality(now, Boolean(speed || orbiting));
      const submitStart = profile ? performance.now() : 0;
      renderer.render(scene, camera);
      curatorAnchor.set(position.x, 1.99, position.z).project(camera);
      onCuratorPosition((curatorAnchor.x + 1) * 50, (1 - curatorAnchor.y) * 50);
      drawn = true;
      dirty = false;
      lastDraw = now;
      if (visitorReady && !announcedReady) {
        announcedReady = true;
        onReady();
      }
      if (profile) {
        canvas.dataset.render = JSON.stringify({
          calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
          textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries,
          pixelRatio: renderer.getPixelRatio(), shadowMaps: renderer.shadowMap.enabled, player: visitor.loaded(), avatar: visitor.source(), software,
          walls: world.wallPages(), visibleCertificates: [...world.hotspots.values()].filter(item => item.room === "achievement").map(item => item.id),
          submitMs: performance.now() - submitStart, intervalMs: lastProfileRender ? now - lastProfileRender : null,
        });
        lastProfileRender = now;
      }
    }
    last = active ? now : 0;
    if (active) wake();
  }

  const profile = new URLSearchParams(location.search).has("profile");
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener("keydown", keydown, { signal });
  window.addEventListener("keyup", event => { if (keys.delete(event.code)) wake(); }, { signal });
  window.addEventListener("blur", () => { resetInput(); wake(); }, { signal });
  document.addEventListener("visibilitychange", () => { resetInput(); last = 0; invalidate(); }, { signal });
  canvas.addEventListener("pointerdown", pointerDown, { signal });
  canvas.addEventListener("pointermove", pointerMove, { signal });
  canvas.addEventListener("pointerup", pointerUp, { signal });
  canvas.addEventListener("pointercancel", pointerUp, { signal });
  canvas.addEventListener("lostpointercapture", pointerUp, { signal });
  canvas.addEventListener("wheel", event => { if (!paused && !event.ctrlKey && !event.metaKey) event.preventDefault(); }, { signal, passive: false });
  canvas.addEventListener("contextmenu", event => event.preventDefault(), { signal });
  canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); lost = true; resetInput(); onFailure(); }, { signal });
  go(room);
  resize();
  wake();

  return {
    go, interact, pause, guide, highlight, showPage,
    stopGuide() { finishGuide("interrupted"); wake(); },
    setDetail(detail) {
      if (preferDetail === detail) return;
      preferDetail = detail;
      resolution = detail ? Math.min(devicePixelRatio, 1.6) : Math.min(ceiling, 0.9);
      sampleCount = 0;
      renderer.setPixelRatio(resolution);
      invalidate();
    },
    joystick(x, y) { if (!paused) { if (x || y) { onManualInput(); finishGuide("interrupted"); } stick.set(x, y); wake(); } },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resetInput();
      events.abort();
      guidance = undefined;
      for (const item of highlights.children) (item as T.LineSegments).geometry.dispose();
      highlightMaterial.dispose();
      visitor.dispose();
      world.dispose();
      renderer.dispose();
    },
  };
}
