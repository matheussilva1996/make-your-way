import RAPIER from '@dimforge/rapier3d-compat';
import { GROUPS } from '../config/physics.js';
import { segmentMeshes } from '../track/geometry.js';
import { SOLID_PARTS } from '../objects/motion.js';

export const loadPhysics = () => RAPIER.init();
export { RAPIER };

const trimesh = (mesh, friction) => RAPIER.ColliderDesc
  .trimesh(new Float32Array(mesh.positions), new Uint32Array(mesh.indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
  .setFriction(friction).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
  .setCollisionGroups(GROUPS.track);

// Corpo fixo de um trecho: piso, laje e muretas.
export function addSegment(world, segment) {
  for (const [mesh, friction] of Object.values(segmentMeshes(segment)).map((m, i) => [m, i === 2 ? 0.02 : 0.3])) {
    if (!mesh.empty) world.createCollider(trimesh(mesh, friction));
  }
}

// Poste da borracha e do martelo não têm corpo: só a parte que bate importa.
export function addMovingBody(world, object, pose) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(pose.position.x, pose.position.y, pose.position.z).setRotation(pose.rotation));
  for (const { half, at } of SOLID_PARTS[object.solid](object)) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(at.x, at.y, at.z)
      .setFriction(0.1).setRestitution(0.6).setCollisionGroups(GROUPS.object), body);
  }
  return body;
}

