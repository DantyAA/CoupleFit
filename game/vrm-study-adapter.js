import {SceneLoader, TransformNode, Vector3, Quaternion} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

/** Internal asset assessment only. Preserves the source glTF materials; no gameplay integration. */
export function readVRMMetadata(bytes) {
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Expected a binary glTF/VRM');
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, view.getUint32(12, true))));
  const extension = json.extensions?.VRM || {};
  const humanBones = Object.fromEntries((extension.humanoid?.humanBones || []).map(({bone,node}) => [bone, json.nodes[node].name]));
  const positionAccessors = new Set((json.meshes || []).flatMap(mesh => mesh.primitives.map(primitive => primitive.attributes.POSITION)));
  return {meta: extension.meta || {}, humanBones, animations: (json.animations || []).map(animation => animation.name),
    materialCount: json.materials?.length || 0,
    vertices: [...positionAccessors].reduce((total, index) => total + json.accessors[index].count, 0),
    triangles: (json.meshes || []).reduce((total, mesh) => total + mesh.primitives.reduce((sum, primitive) => sum + json.accessors[primitive.indices].count / 3, 0), 0),
    blendShapes: (extension.blendShapeMaster?.blendShapeGroups || []).map(({name,presetName}) => ({name,presetName}))};
}
export async function loadVRMStudy(scene, url, {name = 'adult-study', height = 1.7, position = [0,0,0]} = {}) {
  const response = await fetch(url); if (!response.ok) throw new Error('VRM study asset unavailable');
  const metadata = readVRMMetadata(await response.arrayBuffer());
  const slash = url.lastIndexOf('/');
  const container = await SceneLoader.LoadAssetContainerAsync(url.slice(0, slash + 1), url.slice(slash + 1), scene, undefined, '.glb');
  container.addAllToScene();
  const root = new TransformNode(name, scene);
  container.rootNodes.forEach(node => node.parent = root);
  root.getChildMeshes().forEach(mesh => mesh.computeWorldMatrix(true));
  const bounds = root.getHierarchyBoundingVectors(true);
  const scale = height / Math.max(0.001, bounds.max.y - bounds.min.y);
  root.scaling.setAll(scale); root.position.copyFrom(Vector3.FromArray(position)); root.position.y -= bounds.min.y * scale;
  const nodes = new Map(root.getDescendants().map(node => [node.name,node]));
  const bones = Object.fromEntries(Object.entries(metadata.humanBones).map(([semantic,nodeName]) => [semantic,nodes.get(nodeName)]));
  const rest = new Map(Object.values(bones).filter(Boolean).map(node => [node, {rotation: node.rotationQuaternion?.clone() || Quaternion.FromEulerVector(node.rotation), scaling: node.scaling.clone()}]));
  return {root, metadata, bones, container,
    relaxArms(angle = 1.15) {
      for (const [name, sign] of [['leftUpperArm',1],['rightUpperArm',-1]]) {
        const node = bones[name]; if (node) node.rotationQuaternion = rest.get(node).rotation.multiply(Quaternion.RotationAxis(Vector3.Forward(), angle * sign));
      }
    },
    resetPose() { for (const [node, pose] of rest) {node.rotationQuaternion = pose.rotation.clone();node.scaling.copyFrom(pose.scaling);} },
    dispose() {root.dispose(false,false);container.dispose();}
  };
}
