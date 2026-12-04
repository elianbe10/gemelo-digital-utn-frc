function make() {
  const fn = function () {}; const st = new Map();
  return new Proxy(fn, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then') return undefined;
      if (!st.has(k)) st.set(k, make());
      return st.get(k);
    },
    set(t, k, v) { st.set(k, v); return true; },
    apply() { return make(); },
    construct() { return make(); }
  });
}
const H = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (t[k] = make())) });
export const Group = H.Group, Mesh = H.Mesh, BoxGeometry = H.BoxGeometry, CylinderGeometry = H.CylinderGeometry,
 RingGeometry = H.RingGeometry, MeshStandardMaterial = H.MeshStandardMaterial, MeshBasicMaterial = H.MeshBasicMaterial,
 PlaneGeometry = H.PlaneGeometry, Color = H.Color, Vector3 = H.Vector3, Vector2 = H.Vector2, SphereGeometry = H.SphereGeometry,
 CanvasTexture = H.CanvasTexture, SpriteMaterial = H.SpriteMaterial, Sprite = H.Sprite, DoubleSide = 2, Object3D = H.Object3D,
 Shape = H.Shape, ShapeUtils = H.ShapeUtils, ExtrudeGeometry = H.ExtrudeGeometry, ShapeGeometry = H.ShapeGeometry,
 InstancedMesh = H.InstancedMesh, Matrix4 = H.Matrix4, Quaternion = H.Quaternion, Euler = H.Euler;
