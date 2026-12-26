import * as THREE from "three";
import {GLTFLoader} from "../../portfolio/g05_showcase/phase8/third_party/package/examples/jsm/loaders/GLTFLoader.js";
import {OrbitControls} from "../../portfolio/g05_showcase/phase8/third_party/package/examples/jsm/controls/OrbitControls.js";

const data = new URL("../../portfolio/g05_showcase/phase8/data/", import.meta.url);
const status = document.getElementById("status");

async function load(path) {
  const response = await fetch(new URL(path, data));
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response;
}

async function showWrist() {
  const [meta, manifest] = await Promise.all([
    load("workbench_scene.json").then(response => response.json()),
    load("workbench_8b/manifest.json").then(response => response.json())
  ]);
  const [gltf, bytes] = await Promise.all([
    new GLTFLoader().loadAsync(new URL(`workbench_8b/${manifest.geometry.file}`, data).href),
    load(meta.track.file).then(response => response.arrayBuffer())
  ]);
  const root = gltf.scene.getObjectByName(meta.alignment.gltf_world_root);
  const poses = new Float32Array(bytes);
  const wrist = meta.bodies.find(body => body.name === "gripper_base");
  if (!root || !wrist || poses.length !== meta.track.rows * meta.track.stride_f32)
    throw new Error("gripper wrist or saved pose is missing");

  // Phase 8 flattens the rigid bodies under its MuJoCo-to-Y-up root.
  // Each body receives its saved world pose once, at the initial sample.
  const wristIds = new Set([wrist.id]);
  for (const body of meta.bodies) {
    if (wristIds.has(body.parent)) wristIds.add(body.id);
  }
  const materials = new Set();
  for (const node of [...root.children]) {
    const id = /^body_(\d+)$/.exec(node.name);
    if (!id || !wristIds.has(Number(id[1]))) {
      node.removeFromParent();
      continue;
    }
    const offset = Number(id[1]) * 7;
    node.position.fromArray(poses, offset);
    node.quaternion.fromArray(poses, offset + 3).normalize();
    node.traverse(part => {
      if (part.isMesh && !part.material.map && !materials.has(part.material)) {
        part.material.color.convertSRGBToLinear();
        materials.add(part.material);
      }
    });
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeaeaea);
  scene.add(gltf.scene, new THREE.HemisphereLight(0xffffff, 0x969696, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(.4, .65, .8);
  scene.add(key);

  const bounds = new THREE.Box3().setFromObject(root);
  if (bounds.isEmpty()) throw new Error("gripper wrist mesh is missing");
  const {center, radius} = bounds.getBoundingSphere(new THREE.Sphere());
  const host = document.getElementById("view");
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "gripper wrist. Arrow keys pan. Use the zoom and reset buttons above.");
  host.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(37, 1, .005, 10);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.listenToKeyEvents(renderer.domElement);
  controls.minDistance = radius * .65;
  controls.maxDistance = radius * 14;
  const draw = () => renderer.render(scene, camera);
  controls.addEventListener("change", draw);

  const direction = new THREE.Vector3(.8, .58, 1).normalize();
  function reset() {
    const scale = 3.15 / Math.min(1, camera.aspect);
    camera.position.copy(center).addScaledVector(direction, radius * scale);
    controls.target.copy(center);
    controls.update();
    draw();
  }
  function zoom(scale) {
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * scale, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(offset);
    controls.update();
    draw();
  }

  function size() {
    camera.aspect = host.clientWidth / Math.max(host.clientHeight, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    draw();
  }
  size();
  reset();
  new ResizeObserver(size).observe(host);
  const buttons = {"zoom-in": () => zoom(.8), "zoom-out": () => zoom(1.25), reset};
  for (const [id, action] of Object.entries(buttons)) {
    const button = document.getElementById(id);
    button.addEventListener("click", action);
    button.disabled = false;
  }
  document.body.dataset.ready = "true";
  status.textContent = "Rigid wrist geometry · saved start pose";
}

showWrist().catch(error => {
  console.error(error);
  status.textContent = "The wrist view could not load. Open the enclosure design views for still images.";
});
