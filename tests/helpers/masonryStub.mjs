// Just enough of THREE to lay the stones: a "matrix" is the list of placements applied innermost first.
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  applyMatrix4(m) { for (const f of m.steps) this.set(...f(this.x, this.y, this.z)); return this; }
  subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
  copy(a) { return this.set(a.x, a.y, a.z); }
  dot(b) { return this.x * b.x + this.y * b.y + this.z * b.z; }
  addScaledVector(b, k) { return this.set(this.x + b.x * k, this.y + b.y * k, this.z + b.z * k); }
  crossVectors(a, b) { return this.copy(a).cross(b); }
  cross(b) { return this.set(this.y * b.z - this.z * b.y, this.z * b.x - this.x * b.z, this.x * b.y - this.y * b.x); }
  normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; return this.set(this.x / l, this.y / l, this.z / l); }
}
class Matrix4 {
  steps = [];
  clone() { const m = new Matrix4(); m.steps = [...this.steps]; return m; }
  multiply(b) { this.steps = [...b.steps, ...this.steps]; return this; }
  compose(p, q) {
    const { x: pitch, y: yaw, z: roll } = q.euler, turn = (a, b, t) => [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)];
    this.steps = [(x, y, z) => { [x, y] = turn(x, y, roll); [y, z] = turn(y, z, pitch); [z, x] = turn(z, x, yaw); return [x + p.x, y + p.y, z + p.z]; }];
    return this;
  }
}
globalThis.THREE = {
  Vector3, Matrix4, Euler: class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } }, Quaternion: class { setFromEuler(e) { this.euler = e; return this; } },
  Color: class { constructor(h) { this.r = (h >> 16 & 255) / 255; this.g = (h >> 8 & 255) / 255; this.b = (h & 255) / 255; } convertSRGBToLinear() { return this; } },
  Float32BufferAttribute: class { constructor(array) { this.array = array; } }, BufferGeometry: class { attributes = {}; setIndex(a) { this.index = { array: a }; } setAttribute(n, a) { this.attributes[n] = a; } computeBoundingSphere() {} computeBoundingBox() {} },
};
