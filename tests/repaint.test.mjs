import test from 'node:test';
import assert from 'node:assert/strict';

// Just enough of THREE for merging: matrices only move things.
class Vector3 { constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  applyMatrix4(m) { return this.set(this.x + m.elements[12], this.y + m.elements[13], this.z + m.elements[14]); } applyMatrix3() { return this; } normalize() { return this; }
  toArray(a, i) { a[i] = this.x; a[i + 1] = this.y; a[i + 2] = this.z; } }
class Matrix4 { elements = Array(16).fill(0); static at(x) { const m = new Matrix4(); m.elements[12] = x; return m; }
  copy(m) { this.elements = [...m.elements]; return this; } invert() { this.elements = this.elements.map(v => -v || 0); return this; } determinant() { return 1; }
  multiplyMatrices(a, b) { this.elements = a.elements.map((v, i) => v + b.elements[i]); return this; } }
class Object3D { children = []; userData = {}; visible = true; matrixWorld = new Matrix4(); onBeforeRender() {} add(...o) { this.children.push(...o); } updateMatrixWorld() {} traverse(f) { f(this); this.children.forEach(c => c.traverse(f)); } }
Object3D.prototype.onBeforeRender = () => {};
class Mesh extends Object3D { isMesh = true; constructor(geometry, material) { super(); delete this.onBeforeRender; Object.assign(this, { geometry, material }); } }
class Material { type = 'M'; visible = true; onBeforeCompile() {} clone() { return Object.assign(new Material(), this); } }
globalThis.THREE = { Vector3, Matrix4, Object3D, Mesh, Material, Matrix3: class { getNormalMatrix() {} }, Color: class { convertSRGBToLinear() { return this; } },
  BufferAttribute: class { constructor(array, size) { this.array = array; this.count = array.length / size; } }, BufferGeometry: class { attributes = {}; setAttribute(n, a) { this.attributes[n] = a; } setIndex(i) { this.index = i; } } };
const { mergeStill } = await import('../src/rendering/repaint.js');

const attribute = { count: 3, getX: i => i, getY: () => 0, getZ: () => 0 };
const piece = (x, material = new Material(), child) => { const m = new Mesh({ attributes: { position: attribute, normal: attribute } }, material); m.matrixWorld = Matrix4.at(x); if (child) m.add(child); return m; };

test('still pieces that look alike become one visible mesh; moving, lone and far ones are left alone', () => {
  const root = new Object3D(), roof = piece(1), tower = piece(1, new Material(), roof), hut = piece(5), wheel = piece(6), far = piece(500);
  root.add(tower, hut, wheel, far);
  mergeStill(root, { moving: new Set([wheel]) });
  const baked = root.children.at(-1);
  assert.equal(root.children.length, 5);
  assert.equal(baked.geometry.attributes.position.count, 9);  // tower, its roof and the hut
  assert.equal(baked.material.visible, true);                 // the towers once vanished: hiding a parent also hid the merged copy
  assert.equal(baked.geometry.attributes.position.array[6 * 3], 5);
  assert.deepEqual([tower.material.visible, tower.visible, roof.visible, hut.visible, wheel.visible, far.visible], [false, true, false, false, true, true]);
});
