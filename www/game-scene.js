import * as THREE from './vendor/three.module.min.js';

function create(canvas, zoneMap, landmarks) {
    const models = globalThis.NausicaaModels;
    const world = globalThis.NausicaaWorld;
    if (!THREE) throw new Error('missing THREE');
    if (!models || !world) throw new Error('missing world modules');

    const tile = world.TILE;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x071018, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x102033, 12, 36);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 140);
    camera.position.set(0, 8, 12);

    const hemi = new THREE.HemisphereLight(0xc5e4ff, 0x1a2418, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.35);
    sun.position.set(12, 22, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    scene.add(sun);
    scene.add(sun.target);
    const heatLight = new THREE.PointLight(0xff6a22, 0, 8);
    scene.add(heatLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 96),
      new THREE.MeshStandardMaterial({ color: '#101810', roughness: 1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(zoneMap[0].length / 2, -0.04, zoneMap.length / 2);
    floor.receiveShadow = true;
    scene.add(floor);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(90, 20, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#1a3c58') },
          bottomColor: { value: new THREE.Color('#070d14') }
        },
        vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vPos; uniform vec3 topColor; uniform vec3 bottomColor; void main(){ float h = clamp(vPos.y / 90.0 + 0.15, 0.0, 1.0); gl_FragColor = vec4(mix(bottomColor, topColor, h), 1.0); }'
      })
    );
    scene.add(sky);

    const dummy = new THREE.Object3D();
    const liquids = [];
    const buckets = {};
    const props = { grass: [], tree: [], crystal: [], rock: [] };

    for (let row = 0; row < zoneMap.length; row += 1) {
      for (let col = 0; col < zoneMap[0].length; col += 1) {
        const zone = zoneMap[row][col];
        const seed = world.unitFromSeed(world.tileSeed(col, row), 1);
        const layout = models.tileLayout(col, row, zone, seed);
        if (!buckets[zone]) buckets[zone] = [];
        buckets[zone].push(layout);
        if (layout.prop !== 'none') props[layout.prop].push(layout);
      }
    }

    Object.keys(buckets).forEach((zone) => {
      const spec = models.groundSpec(zone);
      const geo = new THREE.BoxGeometry(0.98, 1, 0.98);
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: spec.roughness,
        metalness: spec.metalness,
        transparent: spec.opacity < 1,
        opacity: spec.opacity
      });
      const mesh = new THREE.InstancedMesh(geo, mat, buckets[zone].length);
      mesh.receiveShadow = true;
      mesh.castShadow = !spec.liquid;
      buckets[zone].forEach((layout, index) => {
        dummy.position.set(layout.x, layout.y, layout.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, layout.height, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        if (spec.liquid) {
          liquids.push({ mesh, index, layout });
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
    });

    addProps(scene, THREE, dummy, props);

    const formGeos = {
      icosahedron: new THREE.IcosahedronGeometry(1, 1),
      sphere: new THREE.SphereGeometry(1, 28, 18),
      octahedron: new THREE.OctahedronGeometry(1, 0)
    };
    const playerMat = new THREE.MeshStandardMaterial({
      color: '#dff6ff',
      emissive: '#3ad4ff',
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.05
    });
    const playerMesh = new THREE.Mesh(formGeos.icosahedron, playerMat);
    playerMesh.castShadow = true;
    scene.add(playerMesh);
    const frostRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    frostRing.rotation.x = -Math.PI / 2;
    frostRing.visible = false;
    scene.add(frostRing);

    landmarks.forEach((mark) => {
      scene.add(labelSprite(THREE, mark.name, mark.x / tile, mark.y / tile));
    });

    const camPos = new THREE.Vector3();
    const tintColor = new THREE.Color();
    let formName = '';
    let framed = false;

    function resize(width, height) {
      const w = Math.max(1, width);
      const h = Math.max(1, height);
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function applyForm(form) {
      if (form === formName) return;
      formName = form;
      const spec = models.formModel(form);
      playerMesh.geometry = formGeos[spec.shape];
      playerMesh.material.color.set(spec.color);
      playerMesh.material.emissive.set(spec.emissive);
      playerMesh.scale.setScalar(spec.scale);
    }

    function render(state) {
      const zone = world.getZoneAt(zoneMap, state.player.x, state.player.y);
      const seed = world.unitFromSeed(
        world.tileSeed(Math.floor(state.player.x / tile), Math.floor(state.player.y / tile)),
        1
      );
      const surface = models.tileLayout(0, 0, zone, seed).height;
      const anchor = models.playerAnchor(state.player.x, state.player.y, tile, surface);
      applyForm(state.player.form);
      const bob = Math.sin(state.clock * 2.2) * 0.05;
      playerMesh.position.set(anchor.x, anchor.y + bob, anchor.z);
      playerMesh.rotation.y = state.clock * (state.player.form === 'wind' ? 0.8 : 0.25);

      frostRing.visible = world.frostOverlay(state.player.form, zone);
      frostRing.position.set(anchor.x, surface + 0.05, anchor.z);

      heatLight.intensity = zone === 'heat' ? 1.4 : 0;
      heatLight.position.set(anchor.x, anchor.y + 0.4, anchor.z);

      const wish = models.cameraWish(anchor.x, anchor.z);
      const blend = 1 - Math.exp(-3.2 * state.dt);
      camPos.set(wish.x, wish.y, wish.z);
      if (!framed) {
        camera.position.copy(camPos);
        framed = true;
      } else {
        camera.position.lerp(camPos, blend);
      }
      camera.lookAt(wish.lookX, wish.lookY, wish.lookZ);
      sun.target.position.set(anchor.x, 0, anchor.z);
      sun.target.updateMatrixWorld();

      const atmo = world.zoneAtmosphere(zone);
      tintColor.setRGB(atmo.tint[0] / 255, atmo.tint[1] / 255, atmo.tint[2] / 255);
      scene.fog.color.lerp(tintColor, 0.04);
      scene.fog.near = 14 - atmo.haze * 28;
      scene.fog.far = 40 - atmo.haze * 50;
      sky.material.uniforms.topColor.value.lerp(tintColor, 0.03);

      liquids.forEach((entry) => {
        const wave = Math.sin(state.clock * 1.7 + entry.layout.x * 0.7 + entry.layout.z) * 0.035;
        dummy.position.set(entry.layout.x, entry.layout.y + wave, entry.layout.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, entry.layout.height, 1);
        dummy.updateMatrix();
        entry.mesh.setMatrixAt(entry.index, dummy.matrix);
        entry.mesh.instanceMatrix.needsUpdate = true;
      });

      renderer.render(scene, camera);
    }

    return { resize, render };
  }

  function addProps(scene, THREE, dummy, props) {
    place(scene, THREE, dummy, props.grass, new THREE.BoxGeometry(0.05, 0.28, 0.05), '#7dbe86', (layout, index) => {
      dummy.position.set(layout.x, layout.height + 0.14, layout.z);
      dummy.rotation.set(0.15, index, 0.2);
      dummy.scale.set(1, 1, 1);
    });
    place(scene, THREE, dummy, props.tree, new THREE.ConeGeometry(0.28, 1.05, 6), '#1e4d34', (layout) => {
      dummy.position.set(layout.x, layout.height + 0.72, layout.z);
      dummy.rotation.set(0, layout.x, 0);
      dummy.scale.set(1, 1, 1);
    });
    place(scene, THREE, dummy, props.tree, new THREE.CylinderGeometry(0.06, 0.08, 0.42, 5), '#6a4a32', (layout) => {
      dummy.position.set(layout.x, layout.height + 0.2, layout.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
    });
    place(scene, THREE, dummy, props.crystal, new THREE.OctahedronGeometry(0.18, 0), '#e7f7ff', (layout) => {
      dummy.position.set(layout.x, layout.height + 0.2, layout.z);
      dummy.rotation.set(0.2, layout.z, 0);
      dummy.scale.set(1, 1.4, 1);
    });
    place(scene, THREE, dummy, props.rock, new THREE.DodecahedronGeometry(0.22, 0), '#5a2a12', (layout) => {
      dummy.position.set(layout.x, layout.height + 0.12, layout.z);
      dummy.rotation.set(0.4, layout.x, 0.2);
      dummy.scale.set(1.1, 0.7, 1);
    });
  }

  function place(scene, THREE, dummy, layouts, geometry, color, pose) {
    if (!layouts.length) return;
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
      layouts.length
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    layouts.forEach((layout, index) => {
      pose(layout, index);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  }

  function labelSprite(THREE, text, x, z) {
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8, 16, 28, 0.45)';
    ctx.fillRect(24, 8, 208, 48);
    ctx.fillStyle = '#e8f7ff';
    ctx.fillText(text, 128, 34);
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.position.set(x, 1.7, z);
    sprite.scale.set(2.4, 0.6, 1);
    return sprite;
}

export { create };
