import * as THREE from "three";

function material(rgba, options = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color().setRGB(...rgba.slice(0, 3)),
    opacity: rgba[3],
    transparent: rgba[3] < 1,
    roughness: .74,
    ...options
  });
}

export function buildDeformables(world, spec, segmentData, skinData) {
  const segmentWidth = spec.segment_fields.length;
  const vertexWidth = spec.skin_fields.length;
  if (segmentWidth !== 9 || vertexWidth !== 6 ||
      segmentData.length !== spec.rows * spec.segments.length * segmentWidth ||
      skinData.length !== spec.rows * spec.vertices_per_row * vertexWidth) {
    throw new Error("Unexpected Stage 8B deformable track layout");
  }
  const groups = new Map();
  spec.segments.forEach((segment, index) => {
    const key = segment.rgba.join(",");
    if (!groups.has(key)) groups.set(key, {rgba: segment.rgba, indices: []});
    groups.get(key).indices.push(index);
  });
  const locations = [];
  for (const {rgba, indices} of groups.values()) {
    const surface = material(rgba);
    const pieces = [
      new THREE.CylinderGeometry(1, 1, 2, 12, 1, true),
      new THREE.SphereGeometry(1, 12, 6, 0, 2 * Math.PI, 0, Math.PI / 2),
      new THREE.SphereGeometry(1, 12, 6, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2)
    ].map(geometry=>{
      const mesh = new THREE.InstancedMesh(geometry.rotateX(Math.PI / 2), surface, indices.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      world.add(mesh);
      return mesh;
    });
    indices.forEach((id, instance) => { locations[id] = {pieces, instance}; });
  }

  const skins = spec.skins.map(item => {
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(item.vertex_count * 3), 3);
    const normals = new THREE.BufferAttribute(new Float32Array(item.vertex_count * 3), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    normals.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", positions);
    geometry.setAttribute("normal", normals);
    geometry.setIndex(item.indices);
    const mesh = new THREE.Mesh(geometry, material(item.rgba, {side: THREE.DoubleSide}));
    mesh.frustumCulled = false;
    mesh.name = item.name;
    world.add(mesh);
    return {item, mesh, positions, normals};
  });

  const vector = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  function place(frame) {
    for (let i = 0; i < locations.length; i++) {
      const {pieces, instance} = locations[i];
      const offset = (frame * locations.length + i) * segmentWidth;
      centre.fromArray(segmentData, offset);
      quaternion.fromArray(segmentData, offset + 3).normalize();
      const radius = segmentData[offset + 7];
      const half = segmentData[offset + 8];
      // Match MuJoCo's open cylinder and two signed cap placements, including short spans.
      pieces[0].setMatrixAt(instance, matrix.compose(centre, quaternion, scale.set(radius, radius, half + radius)));
      scale.setScalar(radius);
      for (let j = 1; j <= 2; j++) {
        vector.set(0, 0, j === 1 ? half : -half).applyQuaternion(quaternion).add(centre);
        pieces[j].setMatrixAt(instance, matrix.compose(vector, quaternion, scale));
      }
      if (instance === pieces[0].count - 1) for(const piece of pieces) piece.instanceMatrix.needsUpdate = true;
    }
    for (const {item, positions, normals} of skins) {
      const start = (frame * spec.vertices_per_row + item.first_vertex) * vertexWidth;
      for (let i = 0; i < item.vertex_count; i++) {
        const offset = start + i * vertexWidth;
        positions.setXYZ(i, skinData[offset], skinData[offset + 1], skinData[offset + 2]);
        normals.setXYZ(i, skinData[offset + 3], skinData[offset + 4], skinData[offset + 5]);
      }
      positions.needsUpdate = true;
      normals.needsUpdate = true;
    }
  }

  function probe() {
    world.updateWorldMatrix(true, true);
    return {
      segmentEndpoints: locations.map(({pieces:[mesh], instance}) => {
        mesh.getMatrixAt(instance, matrix);
        matrix.premultiply(mesh.matrixWorld);
        const a = vector.set(0, 0, -1).applyMatrix4(matrix).toArray();
        const b = vector.set(0, 0, 1).applyMatrix4(matrix).toArray();
        return [...a, ...b];
      }),
      skinVertices: skins.flatMap(({mesh, positions}) =>
        Array.from({length: positions.count}, (_, i) =>
          vector.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).toArray()))
    };
  }

  return {place, probe};
}
