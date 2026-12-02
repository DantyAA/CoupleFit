import { Engine, Scene, Vector3, Color3, Color4, ArcRotateCamera, HemisphericLight, DirectionalLight, ShadowGenerator, Mesh, VertexData, VertexBuffer, Curve3, MeshBuilder, StandardMaterial, TransformNode, SceneLoader, PointerEventTypes, Ray, ImageProcessingConfiguration, ImageProcessingPostProcess, ColorCurves, Texture, Constants } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { createPetBrain } from './pet-brain.mjs';
import { createFarm } from './farm.js';
import { loadAnimatedVRM } from './avatar-vrm.mjs';
import { createGardenSurface } from './terrain-surface.js';
import { applyRenderQuality, getRenderViewport } from './render-quality.mjs';
import { frameTiming, integrateMovement } from './movement.mjs';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const toPosition = (value = [0, 0, 0]) => new Vector3(...value);
const defaultHuman = new URL('../assets/third-party/kaykit-adventurers/models/Mage.glb', import.meta.url).href;
const defaultPartner = new URL('../assets/third-party/kaykit-adventurers/models/Rogue.glb', import.meta.url).href;
const defaultPet = new URL('../assets/third-party/kenchoo-cat/cat-runtime.glb', import.meta.url).href;

/** A local 3D gameplay slice. Authoritative multiplayer and health rewards live outside the renderer. */
export async function createWorld(canvas, { onState = () => {}, onInteract = () => {}, onReady = () => {}, assetManifest, initialState } = {}) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, powerPreference: 'high-performance' });
  applyRenderQuality(engine, canvas, {pixelRatioCap: 2});
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.89, 0.89, 0.85, 1);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.08;
  scene.imageProcessingConfiguration.contrast = 1.04;
  scene.ambientColor = new Color3(0.14, 0.16, 0.14);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.011;
  scene.fogColor = new Color3(0.89, 0.89, 0.85);
  const camera = new ArcRotateCamera('island-camera', -Math.PI / 2.6, Math.PI / 3.5, 17, new Vector3(0, 0.6, 0), scene);
  camera.lowerRadiusLimit = 11; camera.upperRadiusLimit = 24;
  camera.minZ = 0.05; camera.maxZ = 150;
  scene.imageProcessingConfiguration.colorCurvesEnabled=true;
  scene.imageProcessingConfiguration.colorCurves=new ColorCurves();
  scene.imageProcessingConfiguration.colorCurves.globalSaturation=-28;
  new ImageProcessingPostProcess('garden-color',1,camera,Texture.BILINEAR_SAMPLINGMODE,engine,false,Constants.TEXTURETYPE_HALF_FLOAT,scene.imageProcessingConfiguration);
  // Camera follows the player; touch gestures belong to the shell's movement joystick.
  const ambient = new HemisphericLight('sky-light', new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.65;
  ambient.groundColor = new Color3(0.52, 0.55, 0.42);
  const sun = new DirectionalLight('late-afternoon-sun', new Vector3(-0.55, -1, 0.45), scene);
  sun.position = new Vector3(8, 16, -8); sun.intensity = 0.95;
  sun.diffuse = new Color3(1, 0.94, 0.84);
  const shadows = new ShadowGenerator(1024, sun);
  shadows.useBlurExponentialShadowMap = true;
  shadows.blurKernel = 16; shadows.darkness = 0.23;
  const island = createIslandTerrain(scene);
  const ground = island.ground;


  let manifest = assetManifest;
  let disposed = false;
  const containers = new Map();
  const interactables = [];
  const keys = new Set();
  const joystick = { x: 0, z: 0 };
  let destination = null;
  let pendingInteraction = null;
  let pendingPetAction = null;
  let companionMode = 'follow';
  let petFocused = false;
  let normalCamera = null;
  let renderedFrames = 0;
  let focusEnteredAt = null;
  let focusHiddenActors = [];
  let focusHiddenMeshes = [];
  const petBrain = createPetBrain();
  let petDecision = {state: 'idle', following: false};
  let elapsed = 0;
  let lastPublished = -1;
  let player;
  let partner;
  let pet;
  let farm;
  const avatarBodies = { player: null, partner: null };
  let ready = false;
  const limits = { minX: -11, maxX: 11, minZ: -11, maxZ: 11 };

  function reportState() {
    const playerPosition = player?.root.position || Vector3.Zero();
    const petPosition = pet?.root.position || Vector3.Zero();
    const nearest = interactables.filter(item => item.type !== 'scenery' && Vector3.Distance(playerPosition, item.root.position) < (item.reach || 2.5)).sort((a, b) => Vector3.Distance(playerPosition, a.root.position) - Vector3.Distance(playerPosition, b.root.position))[0];
    return { ready, petFocused, garden: farm?.getState() || [], avatarBodies: JSON.parse(JSON.stringify(avatarBodies)), partner: partner ? { position: partner.root.position.asArray(), moving: partner.moving, localCompanion: true } : null, player: { position: playerPosition.asArray(), moving: !!player?.moving }, pet: { position: petPosition.asArray(), moving: !!pet?.moving, mode: companionMode, behavior: petDecision.state, following: petDecision.following, near: Vector3.Distance(playerPosition, petPosition) < 2.8 }, destination: destination?.asArray() || null, nearby: nearest ? { id: nearest.id, type: nearest.type, label: nearest.label } : null, render: { engine: 'Babylon.js', viewport: getRenderViewport(engine, canvas), frame: renderedFrames, focusEnteredAt, camera: {radius: camera.radius, alpha: camera.alpha, beta: camera.beta, target: camera.target.asArray(), position: camera.position.asArray(), facingDot: petFocused && pet ? Vector3.Dot(new Vector3(camera.position.x - camera.target.x, 0, camera.position.z - camera.target.z).normalize(), petFaceView(pet).forward) : null}, meshes: scene.meshes.filter(mesh => mesh.getTotalVertices() > 0).length, playerAnimation: player?.currentAnimation?.name || null, petAnimation: pet?.currentAnimation?.name || null, partnerAnimation: partner?.currentAnimation?.name || null }, objects: interactables.filter(item => item.type !== 'scenery').map(({ id, type, label }) => ({ id, type, label })) };
  }
  async function loadContainer(url) {
    if (!containers.has(url)) {
      const slash = url.lastIndexOf('/');
      containers.set(url, SceneLoader.LoadAssetContainerAsync(url.slice(0, slash + 1), url.slice(slash + 1), scene));
    }
    return containers.get(url);
  }
  async function instance(spec, name) {
    if (spec.format === 'vrm') {
      const avatar = await loadAnimatedVRM(scene, spec.url, {name, height:spec.height || 1.7, sourceUrl:spec.sourceUrl, clips:['Idle','Walking_B','Interact']});
      const root = new TransformNode(name+'-actor', scene);
      avatar.root.parent=root; root.position.copyFrom(toPosition(spec.position));
      root.rotation.y=Number.isFinite(spec.facing)?spec.facing:Math.PI*.88;
      avatar.root.getChildMeshes().forEach(mesh=>{mesh.receiveShadows=true;if(mesh.isEnabled())shadows.addShadowCaster(mesh);});
      const animations=[...avatar.groups].map(([clip,group])=>{group.name=name+':'+clip;return group;});
      const actor={root,visual:avatar.root,avatar,animations,currentAnimation:null,moving:false,speed:spec.speed||3,forwardOffset:avatar.forwardOffset,human:true,displayHeight:spec.height||1.7,locomotionExpression:/Walking_B$/i};
      actor.bodyRig=createBodyRig(root,avatar.bones);animate(actor,false);return actor;
    }
    const container = await loadContainer(spec.url);
    const result = container.instantiateModelsToScene(sourceName => name + ':' + sourceName, false);
    const root = new TransformNode(name, scene);
    const visual = new TransformNode(name + '-visual', scene);
    visual.parent = root;
    result.rootNodes.forEach(node => { node.parent = visual; });
    root.getDescendants().forEach(node => {
      if ((spec.hideMeshes || []).some(name => node.name.endsWith(name)) || (spec.human && /(?:Mage_Hat|Mage_Cape|Rogue_Cape|Throwable|1H_Wand|2H_Staff|Spellbook|Crossbow|Knife|Dagger|Quiver|Arrow|Sword|Shield)/i.test(node.name))) node.setEnabled(false);
    });
    scene.incrementRenderId();
    visual.getChildMeshes().forEach(mesh => mesh.computeWorldMatrix(true));
    const bounds = visual.getHierarchyBoundingVectors(true, mesh => mesh.isEnabled() && mesh.isVisible);
    const height = Math.max(0.001, bounds.max.y - bounds.min.y);
    const scale = spec.height ? spec.height / height : spec.scale || 1;
    visual.scaling.setAll(scale);
    visual.position.y = -bounds.min.y * scale;
    visual.rotation.y = spec.rotationY || 0;
    root.position.copyFrom(toPosition(spec.position));
    root.rotation.y = Number.isFinite(spec.facing) ? spec.facing : spec.human ? Math.PI * 0.88 : 0;
    root.getChildMeshes().forEach(mesh => {
      mesh.receiveShadows = true; shadows.addShadowCaster(mesh);
      // Source FBX conversions marked organic surfaces as metallic. Restore matte, non-metallic shading.
      const material = mesh.material;
      if (!spec.preserveMaterials && material && 'metallic' in material) { material.metallic = 0; material.roughness = 0.88; if (material.albedoColor) material.emissiveColor = material.albedoColor.scale(0.09); }
    });
    for (const group of result.animationGroups) for (const targeted of group.targetedAnimations) { targeted.animation.enableBlending = true; targeted.animation.blendingSpeed = 0.08; }
    const actor = { root, visual, animations: result.animationGroups, currentAnimation: null, moving: false, speed: spec.speed || 3.0, forwardOffset: spec.forwardOffset || 0, human: !!spec.human, displayHeight: spec.height || height * scale, bodyRig: null };
    if (spec.human) actor.bodyRig = createBodyRig(root);
    animate(actor, false);
    return actor;
  }
  function findClip(actor, name) {
    const aliases = {idle_2: ['emote-yes', 'emote', 'alert', 'sit'], idle_2_headlow: ['crouch', 'alert', 'interact'], crouch: ['alert'], lie: ['sit'], eating: ['eat', 'alert'], gallop: ['run'], idle: ['idle'], walk: ['walk', 'walking_a']};
    let label = name.toLowerCase().replace(/^emote_/, 'emote-');
    // The cat's inherited sit clip raises its torso and does not preserve a natural
    // paw contact pose. Keep rest/attention on its authored standing idle instead.
    const catRig = actor.catRig ??= actor.root.getDescendants().some(node => /(?:^|:)Wolf_Neck_TopSHJnt_14$/.test(node.name));
    if (catRig && (label === 'sit' || label === 'lie')) label = 'idle';
    for (const candidate of [label, ...(aliases[label] || [])]) {
      const clip = actor.animations.find(group => group.name.split(/[|:]/).pop().toLowerCase() === candidate);
      if (clip) return clip;
    }
    return null;
  }
  function animate(actor, moving, gesture) {
    if (!gesture && actor.gestureUntil > elapsed) return;
    if (gesture) actor.gestureUntil = elapsed + 1.8;
    const expression = gesture ? new RegExp(gesture, 'i') : moving ? (actor.locomotionExpression || /(?:[|:]|^)Walk$|(?:[|:]|^)Walking_A$/i) : /(?:[|:]|^)Idle$/i;
    const group = (gesture ? findClip(actor, gesture) : null) || actor.animations.find(animation => expression.test(animation.name));
    if (group && (group !== actor.currentAnimation || gesture || !group.isPlaying)) {
      actor.currentAnimation?.stop(); group.start(!gesture, moving ? 1.25 : 1);
      actor.currentAnimation = group;
    }
    actor.moving = moving;
  }
  function allowed(position, actor) {
    if (!manifest?.terrain && !island.contains(position)) return false;
    if (position.x < limits.minX || position.x > limits.maxX || position.z < limits.minZ || position.z > limits.maxZ) return false;
    const otherActors = [player, partner, pet].filter(other => other && other !== actor);
    if (otherActors.some(other => Math.hypot(position.x - other.root.position.x, position.z - other.root.position.z) < (actor.human && other.human ? 0.58 : 0.48))) return false;
    return !interactables.some(item => item.blockRadius && item.root !== actor.root && Math.hypot(position.x - item.root.position.x, position.z - item.root.position.z) < item.blockRadius);
  }
  function move(actor, target, speed, dt) {
    if (actor.gestureUntil > elapsed) return false;
    const result = integrateMovement(actor.root.position, target, speed * dt, {allowed: point => allowed(point, actor), side: actor === partner ? -1 : 1});
    actor.root.position.set(result.position.x, result.position.y, result.position.z);
    if (result.moved) {
      const heading = Math.atan2(result.heading.x, result.heading.z) + actor.forwardOffset;
      const turn = Math.atan2(Math.sin(heading - actor.root.rotation.y), Math.cos(heading - actor.root.rotation.y));
      actor.root.rotation.y += turn * Math.min(1, dt * 12);
    }
    animate(actor, result.moved && !result.arrived);
    return !result.arrived;
  }
  function interact(id, petAction = 'pet') {
    if (!ready) return false;
    const nearby = id ? interactables.find(item => item.id === id) : interactables.find(item => item.id === reportState().nearby?.id);
    if (!nearby) {
      if (id === 'pet' || id === 'companion') {
        if (Vector3.Distance(player.root.position, pet.root.position) >= 2.8) { const approach = player.root.position.subtract(pet.root.position).normalize(); destination = pet.root.position.add(approach.scale(1.6)); destination.y = 0; pendingInteraction = 'companion'; pendingPetAction = petAction; player.gestureUntil = 0; return false; }
      }
      if (Vector3.Distance(player.root.position, pet.root.position) < 2.8) { pendingInteraction = null; pendingPetAction = null; destination = null; onInteract({ id: 'companion', type: 'pet', action: petAction, label: '和伙伴相处', position: pet.root.position.asArray() }); return true; }
      return false;
    }
    if (Vector3.Distance(player.root.position, nearby.root.position) > (nearby.reach || 2.5)) {
      pendingInteraction = nearby.id;
      pendingPetAction = null; player.gestureUntil = 0;
      const approach = player.root.position.subtract(nearby.root.position); approach.y = 0;
      if (approach.length() < 0.01) approach.z = 1;
      destination = nearby.root.position.add(approach.normalize().scale(Math.max(1.6, (nearby.blockRadius || 0) + 0.5))); destination.y = 0;
      return false;
    }
    pendingInteraction = null; destination = null;
    if (nearby.type !== 'scenery') animate(player, false, 'Interact');
    onInteract({ id: nearby.id, type: nearby.type, label: nearby.label, position: nearby.root.position.asArray() });
    return true;
  }
  const down = event => {
    if (petFocused) return;
    if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.target.isContentEditable) return;
    if (['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','e','E'].includes(event.key)) event.preventDefault();
    // Movement is an explicit player command: do not make the player wait for
    // a petting or gardening animation before they can regain control.
    if (player && ['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(event.key.toLowerCase())) player.gestureUntil = 0;
    keys.add(event.key.toLowerCase());
    if (event.key.toLowerCase() === 'e' && !event.repeat) interact();
  };
  const up = event => keys.delete(event.key.toLowerCase());
  const clearInput = () => { keys.clear(); joystick.x = 0; joystick.z = 0; };
  window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', clearInput);
  const pointer = scene.onPointerObservable.add(info => {
    if (!ready || info.type !== PointerEventTypes.POINTERTAP || !info.pickInfo?.hit) return;
    let node = info.pickInfo.pickedMesh;
    while (node && !node.metadata?.interactionId && !node.metadata?.companion && !node.metadata?.partner) node = node.parent;
    if (node?.metadata?.partner) { onInteract({ id: 'partner', type: 'partner', label: '本机伴侣', position: partner.root.position.asArray() }); animate(partner, false, 'Interact'); return; }
    if (node?.metadata?.companion) { interact('companion'); return; }
    if (petFocused) return;
    if (node?.metadata?.interactionId) { interact(node.metadata.interactionId); return; }
    const point = info.pickInfo.pickedPoint;
    if (point) { player.gestureUntil = 0; destination = new Vector3(clamp(point.x, limits.minX, limits.maxX), 0, clamp(point.z, limits.minZ, limits.maxZ)); if (!manifest?.terrain) destination = island.clampPosition(destination); pendingInteraction = null; }
  });
  const resize = () => {
    applyRenderQuality(engine, canvas, {pixelRatioCap: 2});
    if (petFocused) return;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.radius = aspect < 0.85 ? 12.8 : aspect > 1.8 ? 14 : 12.5;
    camera.beta = 1.05;
  };
  resize();
  window.addEventListener('resize', resize);
  const api = {
    setMoveInput(x, z) { if (petFocused) return; joystick.x = clamp(Number(x) || 0, -1, 1); joystick.z = clamp(Number(z) || 0, -1, 1); if (player && Math.hypot(joystick.x, joystick.z) > 0.08) player.gestureUntil = 0; },
    interact, getState: reportState,
    focusPet(enabled = !petFocused) {
      if (!ready || !!enabled === petFocused) return petFocused;
      petFocused = !!enabled; clearInput(); destination = null; pendingInteraction = null;
      if (petFocused) {
        normalCamera = {alpha: camera.alpha, beta: camera.beta, radius: camera.radius, lower: camera.lowerRadiusLimit, upper: camera.upperRadiusLimit, target: camera.target.clone()};
        const face = petFaceView(pet);
        camera.setTarget(face.target, false, true, true);
        camera.lowerRadiusLimit = 1.2; camera.upperRadiusLimit = 8; camera.alpha = Math.atan2(face.forward.z, face.forward.x); camera.beta = 1.24; camera.radius = clamp(pet.displayHeight * 3.2, 1.8, 3.5);
        camera.getViewMatrix(true); focusEnteredAt = renderedFrames;
        focusHiddenActors = [player,partner].filter(Boolean).map(actor => ({root: actor.root, enabled: actor.root.isEnabled()}));
        focusHiddenActors.forEach(({root}) => root.setEnabled(false));
        const direction = face.target.subtract(camera.position);
        const petMeshes = new Set(pet.root.getChildMeshes());
        const blockers = scene.multiPickWithRay(new Ray(camera.position, direction.normalizeToNew(), direction.length()), mesh => mesh.isVisible && mesh.isEnabled() && !petMeshes.has(mesh) && !mesh.metadata?.ground);
        focusHiddenMeshes = [...new Set((blockers || []).map(hit => hit.pickedMesh).filter(Boolean))];
        focusHiddenMeshes.forEach(mesh => mesh.isVisible = false);
        petBrain.react('look', 2);
      } else if (normalCamera) {
        focusHiddenActors.forEach(({root,enabled}) => root.setEnabled(enabled)); focusHiddenActors = [];
        focusHiddenMeshes.forEach(mesh => mesh.isVisible = true); focusHiddenMeshes = [];
        camera.setTarget(normalCamera.target, false, true, true);
        camera.alpha = normalCamera.alpha; camera.beta = normalCamera.beta; camera.radius = normalCamera.radius; camera.lowerRadiusLimit = normalCamera.lower; camera.upperRadiusLimit = normalCamera.upper; camera.getViewMatrix(true); normalCamera = null; focusEnteredAt = null; resize();
      }
      return petFocused;
    },
    setGardenState(saved) { if (!farm) return false; farm.applyState(saved); return true; },
    avatarGesture(name = 'Interact') { if (!ready) return false; animate(player, false, name); return true; },
    setAvatarBody(role, shape = {}) {
      const actor = role === 'player' ? player : role === 'partner' ? partner : null;
      if (!actor?.bodyRig) return false;
      avatarBodies[role] = actor.bodyRig.setShape(shape);
      return JSON.parse(JSON.stringify(avatarBodies[role]));
    },
    gesture(name = 'Idle_2', role = 'pet') { if (!ready) return false; const actor = role === 'player' ? player : role === 'partner' ? partner : pet; if (!actor) return false; if (actor === pet) petBrain.react(name === 'Eating' ? 'sniff' : 'look', 1.8); animate(actor, false, name); return true; },
    setCompanionMode(mode) { if (mode === 'follow' || mode === 'wander') { companionMode = mode; } },
    resize,
    dispose() {
      if (disposed) return; disposed = true;
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clearInput); window.removeEventListener('resize', resize);
      scene.onPointerObservable.remove(pointer); engine.stopRenderLoop(); scene.dispose(); engine.dispose();
    }
  };
  try {
    if (typeof manifest === 'string') { const response = await fetch(manifest); if (!response.ok) throw new Error('场景素材清单加载失败'); manifest = await response.json(); }
    manifest ||= { player: { url: defaultHuman, human: true, height: 1.5, position: [-1, 0, 0] }, partner: { url: defaultPartner, human: true, height: 1.42, position: [0.5, 0, 1] }, pet: { url: defaultPet, height: 0.65, position: [1, 0, 0] }, props: [] };
    Object.assign(limits, manifest.bounds || {});
    player = await instance({ url: defaultHuman, human: true, height: 1.5, position: [-1, 0, 0], ...manifest.player }, 'player');
    partner = await instance({ url: defaultPartner, human: true, height: 1.42, position: [0.7, 0, 1.0], ...manifest.partner }, 'partner');
    partner.root.metadata = { partner: true };
    api.setAvatarBody('player', manifest.player?.bodyShape || {});
    api.setAvatarBody('partner', manifest.partner?.bodyShape || {});
    scene.onAfterAnimationsObservable.add(() => { player.bodyRig?.apply(); partner.bodyRig?.apply(); for(const actor of [player,partner])actor.avatar?.update(engine.getDeltaTime()/1000,{lookAt:camera.position.asArray()}); });
    pet = await instance({ url: defaultPet, height: 0.65, position: [1, 0, 0], ...manifest.pet }, 'companion');
    pet.root.metadata = { companion: true };
    if (initialState?.player?.position) player.root.position.copyFrom(toPosition(initialState.player.position));
    if (initialState?.pet?.position) pet.root.position.copyFrom(toPosition(initialState.pet.position));
    for (const [index, spec] of (manifest.props || []).entries()) {
      const object = await instance(spec, spec.id || 'scenery-' + index);
      if (spec.interact || spec.type) {
        const data = { root: object.root, id: spec.id || 'object-' + index, type: spec.interact || spec.type, label: spec.label || '查看', reach: spec.reach || 2.5, blockRadius: spec.blockRadius || 0 };
        object.root.metadata = { interactionId: data.id }; interactables.push(data);
      } else if (spec.blockRadius) interactables.push({ root: object.root, id: spec.id || 'scenery-' + index, type: 'scenery', label: '风景', blockRadius: spec.blockRadius, reach: 0 });
    }
    if (manifest.farm !== false) {
      farm = await createFarm(scene, {shadows, interactables});
      // Farm import must not overwrite authored character and pet materials.
    }
    if (manifest.terrain) { island.landMeshes.forEach(mesh => mesh.isVisible = false); await instance(manifest.terrain, 'island-terrain'); }
    ready = true;
    engine.runRenderLoop(() => {
      if (disposed) return;
      const timing = frameTiming(engine.getDeltaTime() / 1000);
      const dt = timing.movement; elapsed += timing.elapsed;
      island.update(elapsed);
      let x = joystick.x + (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      let z = joystick.z + (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      if (petFocused) { x = 0; z = 0; }
      if (Math.hypot(x, z) > 0.08) {
        destination = null; pendingInteraction = null;
        const forward = camera.target.subtract(camera.position); forward.y = 0; forward.normalize();
        const right = Vector3.Cross(Vector3.Up(), forward).normalize();
        const direction = right.scale(x).add(forward.scale(-z)).normalize();
        const inputTarget = player.root.position.add(direction.scale(Math.max(1, player.speed * dt + 0.2)));
        move(player, inputTarget, player.speed * Math.min(1, Math.hypot(x,z)), dt);
      } else if (destination && !petFocused) {
        if (!move(player, destination, player.speed, dt)) { destination = null; if (pendingInteraction) interact(pendingInteraction, pendingPetAction || 'pet'); }
      } else animate(player, false);
      if (pendingInteraction) {
        const target = pendingInteraction === 'companion' ? {root: pet.root, reach: 2.8} : interactables.find(item => item.id === pendingInteraction);
        if (target && Vector3.Distance(player.root.position, target.root.position) < target.reach) interact(pendingInteraction, pendingPetAction || 'pet');
      }
      if (partner && !petFocused) {
        const side = new Vector3(Math.cos(player.root.rotation.y), 0, -Math.sin(player.root.rotation.y));
        const partnerTarget = player.root.position.add(side.scale(1.25)).add(new Vector3(-0.3, 0, 0.9));
        const gap = Vector3.Distance(partner.root.position, player.root.position);
        if (gap > 2.3 || (player.moving && Vector3.Distance(partner.root.position, partnerTarget) > 0.8)) move(partner, partnerTarget, gap > 4 ? 3.7 : 2.5, dt);
        else animate(partner, false);
        if (gap < 0.68) { const apart = partner.root.position.subtract(player.root.position); if (apart.length() < 0.01) apart.x = 1; const separated = player.root.position.add(apart.normalize().scale(0.72)); if (allowed(separated, partner)) partner.root.position.copyFrom(separated); }
      }
      petDecision = petBrain.step({ dt, position: {x: pet.root.position.x, z: pet.root.position.z}, owner: petFocused ? {x: pet.root.position.x, z: pet.root.position.z} : {x: player.root.position.x, z: player.root.position.z}, ownerMoving: !petFocused && player.moving, mode: companionMode });
      if (!(pet.gestureUntil > elapsed)) {
        if (petDecision.speed > 0) {
          pet.locomotionExpression = petDecision.state === 'trot' ? /(?:[|:]|^)(?:Gallop|run)$/i : /(?:[|:]|^)Walk$/i;
          const target = new Vector3(clamp(petDecision.target.x, limits.minX, limits.maxX), 0, clamp(petDecision.target.z, limits.minZ, limits.maxZ));
          if (!manifest.terrain) island.clampPosition(target);
          move(pet, target, petDecision.speed, dt);
        } else {
          pet.moving = false;
          const clips = {idle: /(?:[|:]|^)Idle$/i, sniff: /Idle_2_HeadLow$/i, look: /Idle_2$/i, rest: /Idle_2_HeadLow$/i};
          const expression = clips[petDecision.state] || clips.idle;
          const semantic = {idle: 'idle', sniff: 'crouch', look: 'sit', rest: 'lie'};
          const group = findClip(pet, semantic[petDecision.state] || 'idle') || pet.animations.find(animation => expression.test(animation.name));
          if (group && (group !== pet.currentAnimation || !group.isPlaying)) { pet.currentAnimation?.stop(); group.start(true, petDecision.state === 'rest' ? 0.6 : 0.9); pet.currentAnimation = group; }
          if (petDecision.lookAt && !petFocused) {
            const heading = Math.atan2(petDecision.lookAt.x - pet.root.position.x, petDecision.lookAt.z - pet.root.position.z) + pet.forwardOffset;
            const turn = Math.atan2(Math.sin(heading - pet.root.rotation.y), Math.cos(heading - pet.root.rotation.y));
            pet.root.rotation.y += turn * Math.min(1, dt * 2.5);
          }
        }
      }
      const desiredTarget = petFocused ? petFaceView(pet).target : player.root.position.add(new Vector3(0, 0.85, 0));
      camera.setTarget(Vector3.Lerp(camera.target, desiredTarget, Math.min(1, dt * 4)), false, false, true);
      if (elapsed - lastPublished > 0.2) { lastPublished = elapsed; onState(reportState()); }
      scene.render(); renderedFrames++;
    });
    onReady(reportState()); return api;
  } catch (error) { api.dispose(); throw error; }
}


// Continuous, vertex-coloured coastline rather than a collection of primitive props.
function createIslandTerrain(scene) {
  const coastline = angle => 14.4 + Math.sin(angle * 3 + 0.4) * 0.85 + Math.sin(angle * 5 - 0.7) * 0.42;
  const ground = new Mesh('walkable-island', scene);
  const positions = [], colors = [], indices = [], uvs = [];
  const segments = 96, rings = 30;
  const grass = new Color3(0.96, 0.98, 0.95), sand = new Color3(1, 1, 1);
  for (let ring = 0; ring <= rings; ring++) {
    const ratio = ring / rings;
    for (let segment = 0; segment <= segments; segment++) {
      const angle = segment / segments * Math.PI * 2;
      const radius = coastline(angle) * ratio;
      const shore = clamp((ratio - 0.82) / 0.18, 0, 1);
      positions.push(Math.cos(angle) * radius, -0.34 * shore * shore, Math.sin(angle) * radius);
      uvs.push((Math.cos(angle)*radius+16)/32,(Math.sin(angle)*radius+16)/32);
      const variation = 0.025 * Math.sin(angle * 7 + ratio * 24) * Math.sin(ratio * 18);
      const color = Color3.Lerp(grass, sand, clamp((ratio - 0.78) / 0.07, 0, 1));
      colors.push(color.r + variation, color.g + variation, color.b + variation, 1);
      if (ring < rings && segment < segments) {
        const a = ring * (segments + 1) + segment, b = a + segments + 1;
        indices.push(a, b + 1, b, a, a + 1, b + 1);
      }
    }
  }
  const normals = []; VertexData.ComputeNormals(positions, indices, normals);
  for (let i = 0; i < normals.length; i += 3) if (normals[i + 1] < 0) { normals[i] *= -1; normals[i + 1] *= -1; normals[i + 2] *= -1; }
  const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals; data.colors = colors; data.uvs = uvs; data.applyToMesh(ground);
  const landMaterial = new StandardMaterial('island-grass-and-sand', scene);
  landMaterial.backFaceCulling = false; landMaterial.diffuseColor = new Color3(0.8, 0.8, 0.8); landMaterial.specularColor = Color3.Black();
  ground.material = landMaterial; ground.receiveShadows = true; ground.metadata = { ground: true };

  const sea = MeshBuilder.CreateGround('open-water', { width: 160, height: 160, subdivisions: 36, updatable: true }, scene);
  sea.position.y = -0.37; sea.isPickable = false;
  const water = new StandardMaterial('quiet-lagoon', scene);
  water.diffuseColor = new Color3(0.35, 0.57, 0.60); water.specularColor = new Color3(0.46, 0.61, 0.58); water.specularPower = 50;
  water.alpha = 0.97; sea.material = water;
  const seaVertices = sea.getVerticesData(VertexBuffer.PositionKind);
  const seaBase = seaVertices.slice();
  const shorelinePaths = [[], []];
  for (let i = 0; i <= segments; i++) {
    const angle = i / segments * Math.PI * 2, radius = coastline(angle);
    shorelinePaths[0].push(new Vector3(Math.cos(angle) * (radius + 0.05), -0.30, Math.sin(angle) * (radius + 0.05)));
    shorelinePaths[1].push(new Vector3(Math.cos(angle) * (radius + 0.24), -0.30, Math.sin(angle) * (radius + 0.24)));
  }
  const foam = MeshBuilder.CreateRibbon('shoreline-foam', { pathArray: shorelinePaths, sideOrientation: Mesh.DOUBLESIDE }, scene);
  foam.isPickable = false;
  const foamMaterial = new StandardMaterial('shoreline-light', scene); foamMaterial.diffuseColor = new Color3(0.85, 0.95, 0.87); foamMaterial.emissiveColor = new Color3(0.16, 0.22, 0.19); foamMaterial.alpha = 0.30; foam.material = foamMaterial;

  const pathPoints = Curve3.CreateCatmullRomSpline([new Vector3(-1.5, 0.014, -10), new Vector3(-2.2, 0.014, -5), new Vector3(-0.8, 0.014, -1), new Vector3(1.5, 0.014, -1.5), new Vector3(4.6, 0.014, -1.7)], 12).getPoints();
  const sides = [[], []];
  pathPoints.forEach((point, i) => {
    const tangent = pathPoints[Math.min(i + 1, pathPoints.length - 1)].subtract(pathPoints[Math.max(0, i - 1)]).normalize();
    const width = 0.48 + Math.sin(i * 0.3) * 0.06;
    const normal = new Vector3(tangent.z, 0, -tangent.x).scale(width);
    sides[0].push(point.add(normal)); sides[1].push(point.subtract(normal));
  });
  const path = MeshBuilder.CreateRibbon('garden-footpath', { pathArray: sides, sideOrientation: Mesh.DOUBLESIDE }, scene);
  const pathMaterial = new StandardMaterial('warm-packed-earth', scene); pathMaterial.diffuseColor = new Color3(0.42, 0.36, 0.26); pathMaterial.specularColor = Color3.Black();
  path.material = pathMaterial; path.receiveShadows = true; path.metadata = { ground: true };
  path.isVisible = false;
  ground.material = createGardenSurface(scene, pathPoints, coastline);
  landMaterial.dispose();
  let lastWave = -1;
  return {
    ground, landMeshes: [ground, path, foam],
    contains(position) { return Math.hypot(position.x, position.z) < coastline(Math.atan2(position.z, position.x)) - 1.7; },
    clampPosition(position) { const max = coastline(Math.atan2(position.z, position.x)) - 1.8; const length = Math.hypot(position.x, position.z); if (length > max) { position.x *= max / length; position.z *= max / length; } return position; },
    update(time) {
      if (time - lastWave < 0.1) return; lastWave = time;
      for (let i = 0; i < seaVertices.length; i += 3) seaVertices[i + 1] = Math.sin(seaBase[i] * 0.35 + time * 0.8) * 0.035 + Math.cos(seaBase[i + 2] * 0.42 + time * 0.55) * 0.025;
      sea.updateVerticesData(VertexBuffer.PositionKind, seaVertices, false, false);
      foamMaterial.alpha = 0.22 + Math.sin(time * 1.1) * 0.08;
      water.specularPower = 45 + Math.sin(time * 0.4) * 8;
    }
  };
}


function createBodyRig(root, humanoid = {}) {
  const names = ['hips', 'spine', 'chest', 'head', 'upperarm.l', 'upperarm.r', 'upperleg.l', 'upperleg.r', 'foot.l', 'foot.r', 'hand.l', 'hand.r'];
  const nodes = new Map();
  root.getDescendants().forEach(node => {
    const name = node.name.split(':').pop();
    if (names.includes(name) && node.scaling) nodes.set(name, { node, base: node.scaling.clone() });
  });
  const semantics={hips:'hips',spine:'spine',chest:'chest',head:'head','upperarm.l':'leftUpperArm','upperarm.r':'rightUpperArm','upperleg.l':'leftUpperLeg','upperleg.r':'rightUpperLeg','foot.l':'leftFoot','foot.r':'rightFoot','hand.l':'leftHand','hand.r':'rightHand'};
  for(const [name,semantic] of Object.entries(semantics)){const node=humanoid[semantic];if(node?.scaling)nodes.set(name,{node,base:node.scaling.clone()});}
  let shape = { bmi: null, bodyWidth: 1, waistScale: 1, hipScale: 1, limbScale: 1, headScale: 1 };
  function apply() {
    const ratios = { hips: shape.hipScale, spine: shape.waistScale / shape.hipScale, chest: shape.bodyWidth / shape.waistScale, head: 1 / shape.bodyWidth, 'upperarm.l': shape.limbScale / shape.bodyWidth, 'upperarm.r': shape.limbScale / shape.bodyWidth, 'upperleg.l': shape.limbScale / shape.hipScale, 'upperleg.r': shape.limbScale / shape.hipScale, 'foot.l': 1 / shape.limbScale, 'foot.r': 1 / shape.limbScale, 'hand.l': 1 / shape.limbScale, 'hand.r': 1 / shape.limbScale };
    for (const [name, {node, base}] of nodes) { const ratio = ratios[name] || 1; node.scaling.set(base.x * ratio, base.y, base.z * ratio); }
  }
  return {
    apply,
    setShape(value) {
      const number = (key, min, max) => Number.isFinite(value[key]) ? clamp(value[key], min, max) : 1;
      shape = { bmi: Number.isFinite(value.bmi) ? value.bmi : null, bodyWidth: number('bodyWidth', 0.7, 1.6), waistScale: number('waistScale', 0.7, 1.7), hipScale: number('hipScale', 0.75, 1.5), limbScale: number('limbScale', 0.75, 1.5), headScale: 1 };
      apply();
      return { ...shape, appliedJoints: [...nodes.keys()], method: 'regional-skeleton', headPreserved: nodes.has('head') };
    }
  };
}


function petFaceView(actor) {
  // Use eye/head landmarks, including glTF coordinate conversion and animated facing.
  const nodes = actor.root.getDescendants();
  const find = name => nodes.find(node => node.name.split(/[|:]/).pop().toLowerCase() === name);
  const head = find('head'), left = find('eye_l'), right = find('eye_r');
  if (head && left && right) {
    for (const node of [head,left,right]) node.computeWorldMatrix(true);
    const eyes = left.getAbsolutePosition().add(right.getAbsolutePosition()).scale(0.5);
    const forward = eyes.subtract(head.getAbsolutePosition()); forward.y = 0;
    if (forward.length() > 0.005) return {target: eyes, forward: forward.normalize()};
  }
  // Bicolor Cat's original rig uses neck-top and jaw instead of eye bones.
  // Their world positions remain correct through root turns and authored head animation.
  const catHead = find('wolf_neck_topshjnt_14'), catJaw = find('wolf_head_jawshjnt_12');
  if (catHead && catJaw) {
    catHead.computeWorldMatrix(true); catJaw.computeWorldMatrix(true);
    const pivot = catHead.getAbsolutePosition(), jaw = catJaw.getAbsolutePosition();
    const back = find('wolf_spine_01shjnt_21'), chest = find('wolf_spine_topshjnt_17');
    if (back && chest) { back.computeWorldMatrix(true); chest.computeWorldMatrix(true); }
    // Frame the body-facing front while the cat naturally looks left/right; do
    // not swivel the camera with each idle head glance.
    const forward = back && chest ? chest.getAbsolutePosition().subtract(back.getAbsolutePosition()) : jaw.subtract(pivot); forward.y = 0;
    if (forward.length() > 0.005) return {target: pivot.add(new Vector3(0, actor.displayHeight * 0.08, 0)), forward: forward.normalize()};
  }
  const yaw = actor.root.rotation.y - actor.forwardOffset;
  return {target: actor.root.position.add(new Vector3(0, actor.displayHeight * 0.63, 0)), forward: new Vector3(Math.sin(yaw), 0, Math.cos(yaw))};
}
