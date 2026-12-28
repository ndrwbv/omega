import * as T from 'three';
import { cellAt, distance, floorAt, free, rng, SIZE, type Level, type Point } from './level';
import { FIRE_SPRITE, makeFireSprites } from './fire-sprites';
import { makeToyBody, type Kit, type Resources } from './models';

const noise = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
      mix(hash(i + vec2(0., 1.)), hash(i + 1.), u.x), u.y);
  }
  vec3 smokeFog(vec3 color, vec3 point) {
    float fade = smoothstep(7., 35., distance(cameraPosition, point));
    return mix(color, vec3(.105, .021, .010), fade);
  }
`;

export function scorchMaterial(material: T.MeshBasicMaterial) {
  material.color.lerp(new T.Color(0x302421), .54);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 sootPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsootPoint = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = 'varying vec3 sootPoint;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 s = sootPoint;
      float zone = sin(s.x * .42 + sin(s.z * .58) * 1.6) + sin(s.z * .29 + s.y * .35);
      float drift = sin(s.x * 7.3 + sin(s.z * 8.3) * .62 + sin(s.y * 1.2));
      float scorch = sin(s.z * 4.1 + sin(s.x * 3.2 + s.y * 4.) * 2.) + sin(s.y * 3.7 + s.x * 2.8);
      float charring = smoothstep(-.65, 1.09, scorch + drift * .52);
      float drips = smoothstep(.44, .99, drift) * (.58 + .42 * sin(s.y * .8 + s.z * 2.4));
      diffuseColor.rgb *= mix(.91, .21, max(charring, drips * smoothstep(-1., .42, zone)));
      float fault = abs(sin(s.x * 11. + s.z * 9. + s.y * 12. + sin(s.x * 4.3 + s.y * 6.) * 2.2));
      float ember = (1. - smoothstep(.014, .095, fault)) * smoothstep(.84, 1.52, zone) * smoothstep(.61, .93, charring);
      diffuseColor.rgb += ember * vec3(.36, .047, .004);
    `);
  };
  material.customProgramCacheKey = () => 'omega-infernal-soot';
}

function placeRemains(k: Kit, scene: T.Scene, level: Level) {
  const random = rng(level.seed ^ 0x27e88a);
  const sites: (Point & { rank: number })[] = [];
  for (const [tile, cell] of level.grid.entries()) {
    if (!cell || cell.cover || cell.river || cell.iceTile !== undefined || cell.sector === 'stairs'
      || cell.sector === 'dodo' || level.lavaTiles?.has(tile) || level.fireTiles?.has(tile)) continue;
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    const rubble = !cellAt(level, x - 1, y) || !cellAt(level, x + 1, y) || !cellAt(level, x, y - 1) || !cellAt(level, x, y + 1);
    const nearStart = distance(level.start, { x, y }) < 7 && Math.abs(x - level.start.x) > 1;
    if (random() > (nearStart ? .21 : rubble ? .065 : .013) || !free(level, x, y, .43)) continue;
    sites.push({ x, y, rank: random() - (nearStart ? 1 : 0) });
  }
  sites.sort((a, b) => a.rank - b.rank);
  for (const [index, { x, y }] of sites.slice(0, 52).entries()) {
    const remains = k.group(scene, x, floorAt(level, x, y), y);
    remains.rotation.y = random() * 2 * Math.PI;
    const size = .64 + random() * .32;
    remains.scale.setScalar(size);
    k.orb(remains, 0x2a1815, 0, .009, .04, .63, .024, .67);
    if (index % 2 === 0) {
      const body = k.group(remains, 0, .28, 0);
      body.rotation.set(1.02, .38, (random() - .5) * .52);
      const features = makeToyBody(k, body, 0x422321, 0x65402d);
      features.eye.visible = false;
      features.white.visible = false;
      for (const side of [-1, 1]) k.block(body, 0x130e13, side * .054, .123, .516, .20, .026, .055).rotation.z = side * .41;
    } else {
      const bone = 0xad8d70, joints = 0x8b6a53;
      const skull = k.group(remains, .02, .23, .29);
      skull.rotation.x = -.35;
      k.orb(skull, bone, 0, .005, 0, .29, .23, .25);
      k.orb(skull, 0x281814, 0, .06, .208, .15, .12, .077);
      k.orb(skull, joints, 0, -.13, .115, .165, .06, .144);
      for (let i = -2; i <= 2; i++) k.block(skull, 0xc3a083, i * .041, -.101, .235, .027, .048, .042);
      for (const side of [-1, 1]) {
        k.mesh(skull, k.cone, k.mat(joints), side * .21, .22, -.09, .12, .23, .11).rotation.z = -side * .39;
        k.block(remains, bone, side * .38, .099, -.19, .25, .075, .081).rotation.y = side * .68;
        for (let rib = 0; rib < 4; rib++) {
          const z = -.15 - rib * .08;
          const arc = k.orb(remains, rib % 2 ? joints : bone, side * (.14 + rib * .019), .103, z, .15, .047, .024);
          arc.rotation.y = side * (.31 - rib * .105);
        }
      }
      k.block(remains, joints, 0, .089, -.24, .093, .074, .39);
    }
  }
}

export function makeInfernalArt(res: Resources, k: Kit, scene: T.Scene, level: Level) {
  const clock = { value: 0 };
  const lava = res.own(new T.ShaderMaterial({
    uniforms: { clock }, side: T.DoubleSide,
    vertexShader: `
      attribute float depthBand;
      varying float deep;
      varying vec3 worldPoint;
      void main() {
        deep = depthBand;
        worldPoint = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying float deep;
      varying vec3 worldPoint;
      uniform float clock;
      ${noise}
      void main() {
        vec2 p = worldPoint.xz * vec2(.93, 1.24);
        p += vec2(-.18, .24) * clock;
        vec2 swirl = vec2(noise(p + clock*.19), noise(p - clock*.12));
        float ridges = abs(noise((p + swirl) * 3.2) - .48);
        float ember = noise(p * .61);
        float cracks = 1. - smoothstep(.015, .096 + ember * .045, ridges);
        vec3 rock = mix(vec3(.18,.014,.004), vec3(.64,.057,.006), ember);
        vec3 molten = mix(vec3(.97,.24,.012), vec3(1.,.72,.13), ember);
        vec3 crust = mix(rock * .64, molten * .62, cracks * .67);
        vec3 river = mix(rock, molten, max(.54 + ember * .21, cracks));
        gl_FragColor = vec4(smokeFog(mix(crust, river, deep), worldPoint), 1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  const floor = res.own(new T.BufferGeometry());
  const points: number[] = [], depthBands: number[] = [];
  for (const tile of level.lavaTiles ?? []) {
    const x = tile % SIZE, y = Math.floor(tile / SIZE);
    const cell = level.grid[tile]!;
    const z = floorAt(level, x + .5, y + .5) + (cell.river === 'water' && cell.sector === 'street' ? .371 : .041);
    const band = level.lavaRiverTiles?.has(tile) ? 1 : 0;
    depthBands.push(band, band, band, band, band, band);
    points.push(x,z,y, x+1,z,y, x+1,z,y+1, x,z,y, x+1,z,y+1, x,z,y+1);
  }
  floor.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  floor.setAttribute('depthBand', new T.Float32BufferAttribute(depthBands, 1));
  scene.add(new T.Mesh(floor, lava));

  placeRemains(k, scene, level);
  const random = rng(level.seed ^ 0x7d91e2), sites: { x: number; y: number; z: number; width: number; height: number }[] = [];
  for (const [tile, cell] of level.grid.entries()) {
    if (!cell || cell.cover || cell.iceTile !== undefined || cell.river === 'bridge') continue;
    const x = tile % SIZE + .5, y = Math.floor(tile / SIZE) + .5;
    const wall = !cellAt(level, x + 1, y) || !cellAt(level, x - 1, y) || !cellAt(level, x, y + 1) || !cellAt(level, x, y - 1);
    const molten = level.lavaTiles?.has(tile);
    const hazard = level.fireTiles?.has(tile);
    if (!hazard && random() >= (molten ? .24 : wall ? .34 : .027)) continue;
    const z = floorAt(level, x, y) + (level.lavaRiverTiles?.has(tile) ? .36 : 0);
    for (let i = 0; i < (hazard ? 4 : 1); i++) {
      const radius = hazard ? .34 + random() * .11 : .23;
      const angle = i * Math.PI / 2 + random() * 1.5;
      sites.push({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, z,
        width: (hazard ? .71 : .43) + random() * .78, height: (hazard ? 1.45 : .75) + random() * 1.60 });
    }
  }
  const sprites = makeFireSprites(level.seed);
  const atlas = res.own(new T.DataTexture(sprites.rgba, FIRE_SPRITE.width * FIRE_SPRITE.variants, FIRE_SPRITE.height));
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.minFilter = atlas.magFilter = T.NearestFilter;
  atlas.needsUpdate = true;

  const fire = res.own(new T.ShaderMaterial({
    uniforms: { atlas: { value: atlas } },
    vertexShader: `
      attribute float spriteFrame;
      varying vec2 flameUv;
      varying vec3 worldPoint;
      void main() {
        flameUv = vec2((uv.x + spriteFrame) / ${FIRE_SPRITE.variants}.0, uv.y);
        vec3 center = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        worldPoint = center + right * position.x * size.x + vec3(0., position.y * size.y, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 flameUv;
      varying vec3 worldPoint;
      ${noise}
      void main() {
        vec4 pixel = texture2D(atlas, flameUv);
        vec2 texel = floor(flameUv * vec2(${FIRE_SPRITE.width * FIRE_SPRITE.variants}.0, ${FIRE_SPRITE.height}.0));
        float stipple = mod(texel.x + 2. * texel.y, 4.) * .16 + .14;
        if (pixel.a < stipple) discard;
        gl_FragColor = vec4(smokeFog(pixel.rgb, worldPoint), 1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  const quad = res.own(new T.PlaneGeometry(1, 1));
  const frameNumbers = Float32Array.from(sites, (_, index) => index % FIRE_SPRITE.variants);
  quad.setAttribute('spriteFrame', new T.InstancedBufferAttribute(frameNumbers, 1));
  const flames = res.own(new T.InstancedMesh(quad, fire, sites.length));
  const transform = new T.Object3D();
  sites.forEach(({ x, y, z, width, height }, index) => {
    transform.position.set(x, z + height / 2, y);
    transform.scale.set(width, height, 1);
    transform.updateMatrix();
    flames.setMatrixAt(index, transform.matrix);
  });
  scene.add(flames);
  let frameAt = -Infinity;
  const firelight = new T.PointLight(0xff401e, 8, 11, 1.6);
  scene.add(firelight);
  return (time: number, x: number, y: number, z: number, reduced: boolean) => {
    if (time - frameAt >= (reduced ? .11 : .04)) {
      frameAt = time;
      sprites.advance();
      atlas.needsUpdate = true;
    }
    clock.value = reduced ? time * .24 : time;
    firelight.position.set(x, z + 1.9, y);
    firelight.intensity = reduced ? 8 : 8 + Math.sin(time * 11) * 1.35;
  };
}
