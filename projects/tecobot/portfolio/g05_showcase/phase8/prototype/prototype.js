import * as THREE from "three";
import {GLTFLoader} from "../third_party/package/examples/jsm/loaders/GLTFLoader.js";
import {OrbitControls} from "../third_party/package/examples/jsm/controls/OrbitControls.js";
import {mergeGeometries} from "../third_party/package/examples/jsm/utils/BufferGeometryUtils.js";
import {buildDeformables} from "./deformables.js";
import {loadEventInspector} from "./event-inspector.js";
import {createDrawerHighlights, setupDrawer, updateDrawerMetrics} from "./drawer-view.js";
import {loadWorkbenchRecords,setupWorkbench} from "./workbench-view.js";

const $=id=>document.getElementById(id);
const viewport=$("viewport");
const fetchOK=async path=>{
  const response=await fetch(path);
  if(!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response;
};
const toWorld=([x,y,z])=>new THREE.Vector3(x,z,-y);

function primitive(spec) {
  const [a,b,c]=spec.size;
  switch(spec.kind){
    case "box":return new THREE.BoxGeometry(2*a,2*b,2*c);
    case "sphere":return new THREE.SphereGeometry(a,14,10);
    case "ellipsoid":return new THREE.SphereGeometry(1,14,10).scale(a,b,c);
    case "cylinder":return new THREE.CylinderGeometry(a,a,2*b,14).rotateX(Math.PI/2);
    case "capsule":return new THREE.CapsuleGeometry(a,2*b,4,8).rotateX(Math.PI/2);
    case "plane":return new THREE.PlaneGeometry(a>0?2*a:5,b>0?2*b:5);
    default:throw new Error(`Unsupported primitive ${spec.kind}`);
  }
}

function readClosest(clock,time){
  let lo=0,hi=clock.length-1;
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    if(clock[mid]<time) lo=mid+1;
    else hi=mid;
  }
  return lo>0 && time-clock[lo-1]<clock[lo]-time ? lo-1 : lo;
}

async function initialize(){
  const base=new URL("../data/",location.href);
  const drawer=new URLSearchParams(location.search).get("scene")==="drawer" ? setupDrawer() : null;
  const workbench=drawer ? null : setupWorkbench();
  const episode=drawer ? "drawer" : "workbench";
  const assets=new URL(drawer ? "drawer_8d/" : "workbench_8b/",base);
  const [meta,source,telemetry,derived]=await Promise.all([
    fetchOK(new URL(episode+"_scene.json",base)).then(r=>r.json()),
    fetchOK(new URL("manifest.json",assets)).then(r=>r.json()),
    drawer && fetchOK(new URL("telemetry.json",assets)).then(r=>r.json()),
    workbench && fetchOK(new URL("workbench_8c2.json",base)).then(r=>r.json()).catch(()=>null)
  ]);
  const physical=source.flexible;
  const [data,gltf,segments,skins]=await Promise.all([
    fetchOK(new URL(meta.track.file,base)).then(r=>r.arrayBuffer()),
    new GLTFLoader().loadAsync(new URL(source.geometry.file,assets).href),
    fetchOK(new URL(physical.segment_file,assets)).then(r=>r.arrayBuffer()),
    fetchOK(new URL(physical.skin_file,assets)).then(r=>r.arrayBuffer())
  ]);
  const track=new Float32Array(data);
  const stride=meta.track.stride_f32;
  const clock=meta.clock.seconds;
  if(track.length!==stride*clock.length) throw new Error("Replay length does not match metadata");
  if(drawer && (telemetry.rows.length!==clock.length || telemetry.run_id!==meta.run_id ||
      telemetry.trace?.sha256!==meta.source.trace.sha256))
    throw new Error("Drawer contact samples do not match the replay");
  if(drawer) drawer.telemetry=telemetry;
  if(workbench){
    if(derived?.schema==="tecobot.workbench-evidence/1" && derived.run_id===meta.run_id &&
       derived.trace_sha256===meta.source.trace.sha256 && derived.top_plate_command_m?.length===clock.length)
      workbench.derived=derived;
    await loadWorkbenchRecords(workbench,meta,track,fetchOK);
  }

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x252525);
  if(source.skybox){
    const background=await new THREE.CubeTextureLoader().loadAsync(
      source.skybox.faces.map(file=>new URL(file,assets).href));
    background.flipY=source.skybox.flip_y;
    background.colorSpace=THREE.SRGBColorSpace;
    background.needsUpdate=true;
    scene.background=background;
  }
  scene.add(gltf.scene);
  const adaptedMaterials=new Set();
  gltf.scene.traverse(node=>{
    if(!node.isMesh) return;
    node.castShadow=!node.material.transparent;
    node.receiveShadow=true;
    if(!node.material.map && !adaptedMaterials.has(node.material)){
      node.material.color.convertSRGBToLinear();
      adaptedMaterials.add(node.material);
    }
  });
  const frame=gltf.scene.getObjectByName(meta.alignment.gltf_world_root);
  if(!frame) throw new Error("Missing MuJoCo world node");
  const flexible=buildDeformables(frame,physical,new Float32Array(segments),new Float32Array(skins));
  const bodies=meta.bodies.map(body=>{
    const id=`body_${body.id}`;
    const existing=frame.getObjectByName(id);
    if(existing) return existing;
    const node=new THREE.Group();
    node.name=id;
    frame.add(node);
    return node;
  });

  // Bake source UVs before applying the geom-local pose. Batching preserves each body's motion.
  const textures=new Map();
  const loader=new THREE.TextureLoader();
  for(const {texture} of source.geometry.primitives){
    if(!texture || textures.has(texture.file)) continue;
    const image=await loader.loadAsync(new URL(texture.file,assets).href);
    image.flipY=texture.flip_y;
    image.colorSpace=THREE.SRGBColorSpace;
    image.wrapS=image.wrapT=THREE.RepeatWrapping;
    image.anisotropy=4;
    image.needsUpdate=true;
    textures.set(texture.file,image);
  }
  const groups=new Map();
  for(const spec of source.geometry.primitives){
    const texture=spec.texture;
    const isPlane=spec.kind==="plane";
    const key=`${spec.body}/${spec.rgba.join(",")}/${texture?.file ?? ""}/${isPlane}`;
    if(!groups.has(key)) groups.set(key,{body:spec.body,color:spec.rgba,map:textures.get(texture?.file),isPlane,geometries:[]});
    const raw=primitive(spec);
    if(texture){
      const uv=raw.getAttribute("uv");
      const pos=raw.getAttribute("position");
      const [su,sv]=texture.uv_scale;
      const [u0,v0]=texture.uv_offset;
      for(let i=0;i<uv.count;i++) uv.setXY(i,su*pos.getX(i)+u0,sv*pos.getY(i)+v0);
    }
    const geometry=raw.index ? raw.toNonIndexed() : raw;
    if(geometry!==raw) raw.dispose();
    const transform=new THREE.Matrix4().compose(new THREE.Vector3().fromArray(spec.position),
      new THREE.Quaternion().fromArray(spec.rotation),new THREE.Vector3(1,1,1));
    groups.get(key).geometries.push(geometry.applyMatrix4(transform));
  }
  for(const {body,color,map,isPlane,geometries} of groups.values()){
    const mesh=new THREE.Mesh(mergeGeometries(geometries),new THREE.MeshStandardMaterial({
      color:new THREE.Color().setRGB(...color.slice(0,3),map?THREE.LinearSRGBColorSpace:THREE.SRGBColorSpace),roughness:.82,
      opacity:color[3],transparent:color[3]<1,map
    }));
    mesh.castShadow=!isPlane && !mesh.material.transparent;
    mesh.receiveShadow=true;
    bodies[body].add(mesh);
    geometries.forEach(geometry=>geometry.dispose());
  }

  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  viewport.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-label","Orbitable reconstruction of the recorded TeCoBot "+episode);
  const camera=new THREE.PerspectiveCamera(43,1,.02,30);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.minDistance=.23;
  controls.maxDistance=6;
  scene.add(new THREE.HemisphereLight(0xf8f5ef,0x57514a,1.15));
  const keylight=new THREE.DirectionalLight(0xfff5e8,1.25);
  keylight.position.copy(toWorld([1,1,1.5]));
  keylight.castShadow=true;
  Object.assign(keylight.shadow.camera,{left:-1.2,right:1.2,top:1.2,bottom:-1.2,near:.1,far:5});
  keylight.shadow.mapSize.set(1024,1024);
  keylight.shadow.normalBias=.002;
  keylight.shadow.bias=-.00015;
  scene.add(keylight);
  let sample=0, started=0, startSim=0, playing=false;
  const plate=meta.bodies.find(b=>b.name===meta.interest.upper_plate).id;
  const wood=meta.bodies.find(b=>b.name===meta.interest.task_body).id;
  const checkBodies=[plate,wood,...["gripper_base","umi_left_jaw","umi_right_jaw"].map(name=>meta.bodies.find(b=>b.name===name).id)];
  const highlights=drawer && createDrawerHighlights(bodies,telemetry);
  const tool=checkBodies[2];
  const metricAt=Object.fromEntries(meta.track.metrics.map(({name},index)=>[name,7*bodies.length+index]));
  const seek=$("seek");
  seek.max=clock.length-1;

  const match=source.camera;
  const aspect=match.width/match.height;
  const half=match.fovy*.5;
  const comparison=match.orthographic
    ? new THREE.OrthographicCamera(-half*aspect,half*aspect,half,-half,.02,30)
    : new THREE.PerspectiveCamera(match.fovy,aspect,.02,30);
  comparison.position.copy(toWorld(match.origin_m));
  comparison.up.copy(toWorld(match.up));
  comparison.lookAt(comparison.position.clone().add(toWorld(match.optical_axis)));
  const {left,right,top,bottom,near,far}=match;
  if(match.orthographic) comparison.projectionMatrix.makeOrthographic(left,right,top,bottom,near,far);
  else comparison.projectionMatrix.makePerspective(left,right,top,bottom,near,far);
  comparison.projectionMatrixInverse.copy(comparison.projectionMatrix).invert();
  let activeCamera=camera;
  let syncEvidence=()=>{};
  let storyCues=[],storyRaf=0,storyTimer=0;
  const orbitHelp="Drag to orbit · right-drag to pan · scroll to zoom";
  function draw(){renderer.render(scene,activeCamera);}
  function place(index, updateEvidence=true){
    sample=index;
    const base=index*stride;
    bodies.forEach((node,id)=>{
      const at=base+7*id;
      node.position.fromArray(track,at);
      node.quaternion.fromArray(track,at+3).normalize();
    });
    flexible.place(index);
    seek.value=index;
    $("clock").textContent=`${clock[index].toFixed(3)} s`;
    const stage=meta.clock.stage[index];
    if(drawer){
      updateDrawerMetrics(track.subarray(base,base+stride),metricAt,
        track.subarray(base+7*tool,base+7*tool+3),telemetry,stage,index);
      highlights.place(stage,telemetry.rows[index],activeCamera===camera);
    }else{
      $("stage").textContent=stage;
      const xyz=[...track.slice(base+7*plate,base+7*plate+3)];
      $("plate").textContent=xyz.map(x=>(x*1000).toFixed(1)).join(", ")+" mm";
      $("distance").textContent=(track[base+stride-1]*1000).toFixed(2)+" mm";
      workbench.update(index);
    }
    if(updateEvidence) syncEvidence(index);
    draw();
  }
  function stop(){
    playing=false;$("play").textContent="Play";
    if(workbench){
      cancelAnimationFrame(storyRaf);
      clearTimeout(storyTimer);
      $("status").textContent=orbitHelp;
    }
  }
  function schedule(){
    const id=requestAnimationFrame(animate);
    if(workbench) storyRaf=id;
  }
  function animate(now){
    if(!playing) return;
    const t=startSim+(now-started)/1000;
    if(workbench && storyCues.length && t>=clock[storyCues[0].frame]){
      const cue=storyCues.shift();
      place(cue.frame,false);
      syncEvidence(cue.frame,cue.id);
      $("status").textContent=`Presentation pause · ${cue.label}`;
      startSim=clock[cue.frame];
      storyTimer=setTimeout(()=>{
        started=performance.now();
        schedule();
      },cue.holdMs);
      return;
    }
    if(workbench && $("status").textContent!==orbitHelp) $("status").textContent=orbitHelp;
    const index=readClosest(clock,t);
    place(workbench && storyCues.length ? Math.min(index,storyCues[0].frame-1) : index);
    if(t>=clock.at(-1)) stop();
    else schedule();
  }
  function preset(name){
    activeCamera=camera;
    controls.enabled=true;
    viewport.style.width="";
    viewport.style.height="";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
    if(drawer){
      const [,position,target]=drawer.preset(name);
      controls.target.copy(toWorld(target));
      camera.position.copy(toWorld(position));
      highlights.place(meta.clock.stage[sample],telemetry.rows[sample],true);
    }else{
      controls.target.set(0,.12,0);
      if(name==="overhead") camera.position.set(0,2.35,.001);
      else camera.position.copy(toWorld([1.09,-1.34,1.12]));
    }
    controls.update();
    draw();
  }
  const observer=new ResizeObserver(()=>{
    const {width,height}=viewport.getBoundingClientRect();
    if(!width || !height) return;
    if(activeCamera===camera){
      camera.aspect=width/height;
      camera.fov=camera.aspect<1.1?53:drawer?51:43;
      camera.updateProjectionMatrix();
      renderer.setSize(width,height,false);
    }
    draw();
  });
  observer.observe(viewport);
  controls.addEventListener("change",draw);
  seek.addEventListener("input",()=>{stop();place(Number(seek.value));});
  $("play").addEventListener("click",()=>{
    if(playing){stop();return;}
    if(sample===clock.length-1) place(0);
    if(workbench){
      const active=workbench.activeStep;
      storyCues=(workbench.presentationCues ?? []).filter(cue=>cue.frame>sample ||
        (cue.frame===sample && active==="input" && cue.id==="selection"));
    }
    playing=true;started=performance.now();startSim=clock[sample];
    $("play").textContent="Pause";
    schedule();
  });
  $("reset").addEventListener("click",()=>{
    stop();$("camera").value="orbit";preset("orbit");place(0);
  });
  $("camera").addEventListener("change",event=>preset(event.target.value));
  for(const id of ["play","reset","seek","camera"]) $(id).disabled=false;
  preset("orbit");place(0);
  $("status").textContent=orbitHelp;
  loadEventInspector(new URL(episode+"_events.json",base),meta,readClosest,index=>{
    stop();
    place(index,false);
  },drawer,workbench).then(sync=>{
    syncEvidence=sync;
    syncEvidence(sample);
  });
  window.replayProof=()=>{
    const matrix=new THREE.Vector3();
    const orientation=new THREE.Quaternion();
    return {sample,simulation_s:clock[sample],triangles:renderer.info.render.triangles,
      plateXYZ:bodies[plate].getWorldPosition(matrix).toArray(),
      woodXYZ:bodies[wood].getWorldPosition(matrix).toArray(),
      plateQuat:bodies[plate].getWorldQuaternion(orientation).toArray(),
      woodQuat:bodies[wood].getWorldQuaternion(orientation).toArray(),
      cameraXYZ:camera.position.toArray(),playing,episode,
      ...(drawer && {drawerSlideM:track[sample*stride+metricAt.goal_slidey],handleXYZ:highlights.handleWorld()})};
  };
  window.compareRecordedFrame=(index,captureCanvas=false)=>{
    stop();
    controls.enabled=false;
    activeCamera=comparison;
    viewport.style.width=`${match.width}px`;
    viewport.style.height=`${match.height}px`;
    renderer.setPixelRatio(1);
    renderer.setSize(match.width,match.height,false);
    place(index);
    const origin=comparison.getWorldPosition(new THREE.Vector3());
    const direction=comparison.getWorldDirection(new THREE.Vector3());
    const up=new THREE.Vector3().setFromMatrixColumn(comparison.matrixWorld,1);
    return {
      frame:sample, simulation_s:clock[sample], distance:$("distance").textContent,
      camera:{origin:origin.toArray(),direction:direction.toArray(),up:up.toArray(),
        orthographic:comparison.isOrthographicCamera===true,aspect,
        fovy:comparison.isOrthographicCamera?comparison.top-comparison.bottom:comparison.fov,
        projection:comparison.projectionMatrix.toArray()},
      dimensions:[renderer.domElement.width,renderer.domElement.height],
      bodyPoses:checkBodies.map(id=>({id,
        position:bodies[id].getWorldPosition(new THREE.Vector3()).toArray(),
        rotation:bodies[id].getWorldQuaternion(new THREE.Quaternion()).toArray()})),
      ...(drawer && {drawerSlideM:track[index*stride+metricAt.goal_slidey],
        handleXYZ:highlights.handleWorld(),handleVisual:highlights.handleVisual()}),
      ...(captureCanvas && {canvasImage:renderer.domElement.toDataURL("image/png")}),
      drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      ...flexible.probe()
    };
  };
}
initialize().catch(error=>{
  $("status").textContent="The 3D replay could not load. A WebGL-enabled browser is required.";
  console.error(error);
});
