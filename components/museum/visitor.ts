import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type MotionTrack = { bone: string; rest: number[]; world: number[]; times: number[]; values: number[] };
type Motion = { duration: number; tracks: MotionTrack[] };
type Motions = { idle: Motion; walk: Motion };

const assetRoot = "/museum/imported/";

export function makeVisitor(scene: T.Scene, manager: T.LoadingManager, onReady: () => void, onFailure: () => void, personalized = false) {
  const root = new T.Group();
  scene.add(root);
  const resources = new Set<T.BufferGeometry | T.Material | T.Texture>();
  let mixer: T.AnimationMixer | undefined;
  let actions: { idle: T.AnimationAction; walk: T.AnimationAction } | undefined;
  let model: T.Group | undefined;
  let motionData: Motions | undefined;
  let walkWeight = 0;
  let disposed = false;
  let source: "rocketbox" | "personalized" | undefined;
  const lifetime = new AbortController();

  const shadowPixels = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 32 * 32; i++) {
    const radius = Math.hypot((i % 32 - 15.5) / 15.5, (Math.floor(i / 32) - 15.5) / 15.5);
    shadowPixels[i * 4 + 3] = Math.round(120 * Math.max(0, 1 - radius) ** 1.4);
  }
  const texture = new T.DataTexture(shadowPixels, 32, 32);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const shadowGeometry = new T.PlaneGeometry(1.36, 1.05);
  const shadowMaterial = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const shadow = new T.Mesh(shadowGeometry, shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.032;
  root.add(shadow);
  resources.add(texture).add(shadowGeometry).add(shadowMaterial);

  function connectMotions() {
    if (disposed || actions || !model || !motionData) return;
    const character = model;
    const motions = motionData;
    character.updateWorldMatrix(true, true);
    mixer = new T.AnimationMixer(character);
    const clips = (["idle", "walk"] as const).map(name => {
      const motion = motions[name];
      const tracks = motion.tracks.flatMap(({ bone, rest, world, times, values }) => {
        const joint = character.getObjectByName(bone);
        if (!joint) return [];
        const sourceRestInverse = new T.Quaternion().fromArray(rest).invert();
        const targetRest = joint.quaternion.clone();
        const facing = root.getWorldQuaternion(new T.Quaternion()).invert();
        const basis = joint.getWorldQuaternion(new T.Quaternion()).premultiply(facing).invert()
          .multiply(new T.Quaternion().fromArray(world));
        const inverseBasis = basis.clone().invert();
        const result = new Float32Array(values.length);
        const sample = new T.Quaternion();
        for (let offset = 0; offset < values.length; offset += 4) {
          sample.fromArray(values, offset).premultiply(sourceRestInverse).premultiply(basis).multiply(inverseBasis)
            .premultiply(targetRest).normalize().toArray(result, offset);
        }
        return new T.QuaternionKeyframeTrack(bone + ".quaternion", times, result);
      });
      return new T.AnimationClip(name, motion.duration, tracks);
    });
    actions = { idle: mixer.clipAction(clips[0]).play(), walk: mixer.clipAction(clips[1]).setEffectiveWeight(0).play() };
    mixer.update(0);
    onReady();
  }

  function loadRocketbox() {
    const loader = new T.FileLoader(manager);
    loader.setResponseType("json");
    loader.load(assetRoot + "visitor-motion.json", data => {
      motionData = data as unknown as Motions;
      connectMotions();
    }, undefined, () => { if (!disposed) onFailure(); });

    new GLTFLoader(manager).load(assetRoot + "visitor.glb", ({ scene: character }) => {
      const size = prepareCharacter(character);
      if (!size) {
        if (disposed) resources.forEach(resource => resource.dispose());
        else onFailure();
        return;
      }
      source = "rocketbox";
      root.add(size);
      model = character;
      connectMotions();
    }, undefined, () => { if (!disposed) onFailure(); });
  }

  function prepareCharacter(character: T.Group) {
    character.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      resources.add(node.geometry);
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        resources.add(material);
        for (const value of Object.values(material)) if (value instanceof T.Texture) resources.add(value);
      }
    });
    const bounds = new T.Box3().setFromObject(character);
    const center = bounds.getCenter(new T.Vector3());
    const height = bounds.max.y - bounds.min.y;
    if (disposed || !Number.isFinite(height) || height <= 0) return;
    character.position.sub(new T.Vector3(center.x, bounds.min.y, center.z));
    const size = new T.Group();
    size.scale.setScalar(1.7 / height);
    size.add(character);
    return size;
  }

  async function loadPersonalized() {
    try {
      const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(4500)]);
      const url = "/museum/personalized/mariya.glb";
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error("Avatar unavailable");
      const avatar = await new GLTFLoader(manager).parseAsync(await response.arrayBuffer(), "/museum/personalized/");
      const character = avatar.scene;
      const clips = ["idle", "walk"].map(name => avatar.animations.find(clip => clip.name.toLowerCase() === name && clip.duration > 0 && clip.tracks.length));
      let skinned = false;
      character.traverse(node => { if (node instanceof T.SkinnedMesh) skinned = true; });
      const prior = new Set(resources);
      const size = prepareCharacter(character);
      if (!size || !skinned || !clips[0] || !clips[1] || signal.aborted) {
        for (const resource of resources) if (!prior.has(resource)) { resource.dispose(); resources.delete(resource); }
        throw new Error("Avatar rig or clips unavailable");
      }
      model = character;
      root.add(size);
      mixer = new T.AnimationMixer(character);
      actions = { idle: mixer.clipAction(clips[0]).play(), walk: mixer.clipAction(clips[1]).setEffectiveWeight(0).play() };
      mixer.update(0);
      source = "personalized";
      onReady();
    } catch {
      if (!disposed) loadRocketbox();
    }
  }

  if (personalized) void loadPersonalized();
  else loadRocketbox();

  return {
    root,
    loaded: () => Boolean(actions),
    source: () => source,
    update(dt: number, speed: number, reduced: boolean) {
      if (!actions || !mixer || (!speed && !walkWeight)) return false;
      const target = T.MathUtils.smoothstep(speed, 0.02, 0.75);
      walkWeight = reduced ? target : T.MathUtils.damp(walkWeight, target, 13, dt);
      if (walkWeight < 0.008 && !target) walkWeight = 0;
      actions.idle.setEffectiveWeight(1 - walkWeight);
      actions.walk.setEffectiveWeight(walkWeight).setEffectiveTimeScale(0.55 + speed * 0.55);
      mixer.update(dt);
      return true;
    },
    dispose() {
      disposed = true;
      lifetime.abort();
      mixer?.stopAllAction();
      if (model) mixer?.uncacheRoot(model);
      root.removeFromParent();
      resources.forEach(resource => resource.dispose());
    },
  };
}
