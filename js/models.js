/* Optional Blender exports. The generated room and collision remain owned by the site. */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

const up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion();

export function disposeModel(root) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of (Array.isArray(object.material) ? object.material : object.material ? [object.material] : [])) materials.add(material);
  });
  for (const material of materials) for (const value of Object.values(material)) if (value && value.isTexture) textures.add(value);
  for (const texture of textures) { if (texture.image && typeof texture.image.close === 'function') texture.image.close(); texture.dispose(); }
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export function setModelDoorAngle(leaf, angle) {
  turn.setFromAxisAngle(leaf.axis, leaf.direction * angle);
  leaf.pivot.quaternion.copy(turn).multiply(leaf.closed);
}

export function attachModel(site, model) {
  let meshes = 0;
  model.traverse(object => { if (object.isMesh) { meshes++; object.castShadow = true; object.receiveShadow = true; } });
  if (!meshes) throw new Error('The model has no mesh.');
  const root = new THREE.Group(); root.position.x = site.door[0]; root.add(model); site.group.add(root);
  try {
    site.group.updateMatrixWorld(true);
    const door = model.getObjectByName('Door'), doorway = model.getObjectByName('Doorway');
    if (door && doorway && door !== doorway) {
      for (let ancestor = door.parent; ancestor; ancestor = ancestor.parent) if (ancestor === doorway) { model.attach(door); break; }
    }
    if (doorway && doorway !== door) doorway.visible = false;
    if (door) {
      site.group.updateMatrixWorld(true);
      const hinge = site.group.worldToLocal(door.getWorldPosition(new THREE.Vector3()));
      const box = new THREE.Box3().setFromObject(door), center = box.isEmpty() ? hinge.clone().add(new THREE.Vector3(1, 0, 0)) : site.group.worldToLocal(box.getCenter(new THREE.Vector3()));
      const axis = up.clone().applyQuaternion(door.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
      const leaf = { pivot: door, closed: door.quaternion.clone(), axis, direction: center.x >= hinge.x ? 1 : -1 };
      setModelDoorAngle(leaf, site.doorAngle);
      site.doorGroup.visible = false; site.doors = [leaf];
    }
    site.exterior.visible = false; site.modelRoot = root;
    return root;
  } catch (error) {
    site.group.remove(root); site.doorGroup.visible = true;
    throw error;
  }
}

export async function loadModel(site, url) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}
