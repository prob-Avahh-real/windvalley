(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.NausicaaModels = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const GROUND = {
    wind: {
      color: '#234232',
      roughness: 0.92,
      metalness: 0,
      height: 0.22,
      jitter: 0.08,
      prop: 'grass',
      liquid: false,
      opacity: 1
    },
    cloud: {
      color: '#2c4a3c',
      roughness: 0.88,
      metalness: 0,
      height: 0.3,
      jitter: 0.1,
      prop: 'tree',
      liquid: false,
      opacity: 1
    },
    water: {
      color: '#1a6ea8',
      roughness: 0.16,
      metalness: 0.08,
      height: 0.08,
      jitter: 0.02,
      prop: 'none',
      liquid: true,
      opacity: 0.82
    },
    ice: {
      color: '#d7f1ff',
      roughness: 0.2,
      metalness: 0.12,
      height: 0.28,
      jitter: 0.04,
      prop: 'crystal',
      liquid: false,
      opacity: 1
    },
    river: {
      color: '#145e68',
      roughness: 0.22,
      metalness: 0.06,
      height: 0.06,
      jitter: 0.02,
      prop: 'none',
      liquid: true,
      opacity: 0.8
    },
    heat: {
      color: '#8a3d14',
      roughness: 0.96,
      metalness: 0.02,
      height: 0.5,
      jitter: 0.16,
      prop: 'rock',
      liquid: false,
      opacity: 1
    }
  };

  const PROP_GATE = {
    grass: 0.62,
    tree: 0.38,
    crystal: 0.55,
    rock: 0.48
  };

  const FORM_MODELS = {
    wind: { shape: 'icosahedron', color: '#dff6ff', emissive: '#3ad4ff', scale: 0.34 },
    water: { shape: 'sphere', color: '#8fd0f5', emissive: '#1a78c4', scale: 0.32 },
    ice: { shape: 'octahedron', color: '#f7fcff', emissive: '#9ad8f4', scale: 0.36 }
  };

  function groundSpec(zone) {
    return GROUND[zone] || GROUND.wind;
  }

  function formModel(form) {
    return FORM_MODELS[form] || FORM_MODELS.wind;
  }

  function tileLayout(col, row, zone, seedUnit) {
    const spec = groundSpec(zone);
    const height = Math.max(0.04, spec.height + (seedUnit - 0.5) * spec.jitter);
    const gate = PROP_GATE[spec.prop];
    const prop = spec.prop !== 'none' && seedUnit > gate ? spec.prop : 'none';
    return {
      x: col + 0.5,
      z: row + 0.5,
      y: height / 2,
      height,
      prop,
      liquid: spec.liquid
    };
  }

  function playerAnchor(pixelX, pixelY, tileSize, surfaceHeight) {
    return {
      x: pixelX / tileSize,
      y: surfaceHeight + 0.46,
      z: pixelY / tileSize
    };
  }

  function cameraWish(anchorX, anchorZ) {
    return {
      x: anchorX - 3.6,
      y: 5.2,
      z: anchorZ - 3.6,
      lookX: anchorX + 0.9,
      lookY: 0.15,
      lookZ: anchorZ + 0.9
    };
  }

  return {
    GROUND,
    FORM_MODELS,
    groundSpec,
    formModel,
    tileLayout,
    playerAnchor,
    cameraWish
  };
});
