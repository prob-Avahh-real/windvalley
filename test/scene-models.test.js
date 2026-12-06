const test = require('node:test');
const assert = require('node:assert/strict');
const world = require('../game-logic.js');
const models = require('../scene-models.js');

const { ZONE_NAMES, createZoneMap, tileSeed, unitFromSeed } = world;
const { GROUND, FORM_MODELS, groundSpec, formModel, tileLayout, playerAnchor, cameraWish } = models;

test('every biome has a solid model distinct from its neighbors', () => {
  const heights = {};
  for (const zone of Object.keys(ZONE_NAMES)) {
    const spec = groundSpec(zone);
    assert.equal(spec, GROUND[zone]);
    assert.match(spec.color, /^#[0-9a-f]{6}$/i);
    assert.ok(spec.height > 0);
    assert.ok(spec.opacity > 0 && spec.opacity <= 1);
    heights[zone] = spec.height;
  }
  assert.ok(heights.water < heights.wind);
  assert.ok(heights.river < heights.wind);
  assert.ok(heights.heat > heights.cloud);
  assert.equal(groundSpec('nope').prop, 'grass');
});

test('forms use different solids', () => {
  const shapes = Object.values(FORM_MODELS).map((model) => model.shape);
  assert.equal(new Set(shapes).size, shapes.length);
  assert.equal(formModel('wind').shape, 'icosahedron');
  assert.equal(formModel('water').shape, 'sphere');
  assert.equal(formModel('ice').shape, 'octahedron');
  assert.equal(formModel('nope').shape, 'icosahedron');
});

test('tile layout stays on the cell and props follow the biome', () => {
  const map = createZoneMap();
  let trees = 0;
  let waterProps = 0;
  for (let row = 0; row < map.length; row += 1) {
    for (let col = 0; col < map[0].length; col += 1) {
      const zone = map[row][col];
      const seed = unitFromSeed(tileSeed(col, row), 1);
      const tile = tileLayout(col, row, zone, seed);
      assert.ok(tile.x > col && tile.x < col + 1);
      assert.ok(tile.z > row && tile.z < row + 1);
      assert.ok(tile.height >= 0.04);
      if (tile.prop === 'tree') {
        trees += 1;
        assert.equal(zone, 'cloud');
      }
      if (zone === 'water' || zone === 'river') {
        assert.equal(tile.liquid, true);
        assert.equal(tile.prop, 'none');
        waterProps += tile.prop === 'none' ? 0 : 1;
      }
    }
  }
  assert.ok(trees > 0);
  assert.equal(waterProps, 0);
});

test('camera sits above and behind the player anchor', () => {
  const anchor = playerAnchor(128, 64, 64, 0.2);
  assert.equal(anchor.x, 2);
  assert.equal(anchor.z, 1);
  assert.ok(anchor.y > 0.2);
  const cam = cameraWish(anchor.x, anchor.z);
  assert.ok(cam.y > anchor.y);
  assert.ok(cam.x < anchor.x);
  assert.ok(cam.z < anchor.z);
  assert.ok(cam.lookX > anchor.x);
  assert.ok(cam.lookZ > anchor.z);
});
