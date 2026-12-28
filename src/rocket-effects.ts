import * as T from 'three';
import { flashTexture, rocketSmokeTexture } from './art';
import type { Kit, Resources } from './models';
import { EYE } from './level';
import { MAX_PARTICLES, ROCKET_BURST_TIME, type Run } from './simulation';

export function makeRocketEffects(res: Resources, k: Kit, scene: T.Scene) {
  const smokeMap = res.own(rocketSmokeTexture());
  const smoke = Array.from({ length: 112 }, () => {
    const sprite = new T.Sprite(res.own(new T.SpriteMaterial({
      map: smokeMap, transparent: true, depthWrite: false,
    })));
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });

  const sparks = res.own(new T.InstancedMesh(k.ball, res.own(new T.MeshBasicMaterial({
    toneMapped: false,
  })), MAX_PARTICLES));
  sparks.count = 0;
  sparks.frustumCulled = false;
  scene.add(sparks);

  const burstMap = res.own(flashTexture());
  const ringShape = res.own(new T.RingGeometry(.72, 1, 25));
  const bursts = Array.from({ length: 3 }, () => {
    const core = new T.Sprite(res.own(new T.SpriteMaterial({
      map: burstMap, color: 0xffc87a, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
    })));
    const ring = k.mesh(scene, ringShape, res.own(new T.MeshBasicMaterial({
      color: 0xffac52, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
      side: T.DoubleSide,
    })), 0, 0, 0);
    const light = new T.PointLight(0xff9a41, 0, 12, 1.35);
    core.visible = ring.visible = false;
    scene.add(core, light);
    return { core, ring, light };
  });
  const matrix = new T.Object3D(), velocity = new T.Vector3(), forward = new T.Vector3(0, 0, 1), color = new T.Color();

  return (run: Run, camera: T.Camera, reducedMotion: boolean) => {
    let count = 0, nextPuff = 0;
    for (const part of run.particles) {
      const t = 1 - part.life / part.max;
      if (part.kind === 'rocket-smoke') {
        const eye = run.player;
        if (nextPuff >= smoke.length || Math.hypot(part.x - eye.x, part.y - eye.y, part.z - eye.eyeZ - EYE) < .7) continue;
        const puff = smoke[nextPuff++]!;
        puff.visible = true;
        puff.position.set(part.x, part.z, part.y);
        puff.scale.setScalar(part.size * (1.09 + t * 1.8));
        puff.material.rotation = part.spin + t * .46;
        puff.material.opacity = Math.min(1, t * 7) * (1 - t) ** 1.35 * .64;
        puff.material.color.setHex(part.color);
      } else if (part.kind === 'rocket-spark') {
        matrix.position.set(part.x, part.z, part.y);
        velocity.set(part.vx, part.vz, part.vy);
        const speed = velocity.length();
        matrix.quaternion.setFromUnitVectors(forward, velocity.normalize());
        const size = part.size * (1 - t * .69);
        matrix.scale.set(size, size, size * (2.6 + speed * .22));
        matrix.updateMatrix();
        sparks.setMatrixAt(count, matrix.matrix);
        sparks.setColorAt(count++, color.setHex(part.color).multiplyScalar(1 - t * .56));
      }
    }
    for (let i = nextPuff; i < smoke.length; i++) smoke[i]!.visible = false;
    sparks.count = count;
    if (count > 0) {
      sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    }

    bursts.forEach(({ core, ring, light }, index) => {
      const burst = run.rocketBursts[index];
      const age = burst ? (run.elapsed - burst.born) / ROCKET_BURST_TIME : 1;
      core.visible = age < .57;
      ring.visible = age < .86 && !reducedMotion;
      light.intensity = burst ? (1 - age) ** 5 * (reducedMotion ? 32 : 70) : 0;
      if (!burst) return;
      light.position.set(burst.x, burst.z + .45, burst.y);
      core.position.set(burst.x, burst.z + .15, burst.y);
      core.scale.setScalar(1.05 + Math.min(.60, age) * 3.9);
      core.material.opacity = Math.max(0, 1 - age / .57) * (reducedMotion ? .6 : 1);
      ring.position.copy(core.position);
      ring.quaternion.copy(camera.quaternion);
      ring.scale.setScalar(.52 + 6.05 * age);
      ring.material.opacity = (1 - age) ** 2 * .64;
    });
  };
}
