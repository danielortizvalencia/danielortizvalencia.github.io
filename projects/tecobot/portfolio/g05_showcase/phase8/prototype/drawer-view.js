import * as THREE from "three";

const stages = [
  ["initial", "Initial state"],
  ["approach", "Handle approach"],
  ["engage", "Bilateral engagement"],
  ["open", "Drawer opening"],
  ["release", "Release"],
  ["reapproach", "Reapproach"],
  ["close", "Closing"],
  ["retreat", "Final withdrawal"],
  ["verification", "Verification"]
];

const presets = {
  orbit: ["Full environment", [-.50,.54,.57], [.025,.175,.22]],
  handle: ["Handle engagement", [-.37,.48,.26], [.065,.29,.13]],
  open: ["Drawer opening", [-.42,.625,.43], [.045,.34,.13]],
  close: ["Drawer closing", [-.43,.07,.41], [.085,.29,.125]]
};

const stageNotes = {
  approach:"The gripper approaches the existing handle with open jaws.",
  engage:"Both pads engaged the handle before the opening stroke.",
  open:"During the opening stroke, the cabinet-side pad pulled the drawer outward after the two-pad grip relaxed.",
  release:"The pads unload and clear the bar. The passive drawer stays open.",
  reapproach:"The gripper returns to the outside of the handle for the closing push.",
  close:"The robot pushes the passive slide toward its closed position.",
  retreat:"The robot withdraws after the closing push."
};

const metrics = [
  ["clock","Simulation time"], ["distance","Outward slide · simulator"],
  ["handle-status","Handle load at playhead · simulator"], ["gripper","Gripper shaft · simulator"],
  ["plate","Tool XYZ · simulator"], ["closure","Offset from joint zero · simulator"],
  ["clearance","Non-pad clearance · stage minimum"]
];

function configurePage() {
  document.title = "TeCoBot · Recorded empty-drawer replay";
  document.querySelector(".eyebrow").textContent = "TeCoBot · MuJoCo drawer";
  document.querySelector(".intro").textContent =
    "Explore the verified empty-drawer cycle. Prescribed arm motion drives simulated gripper contact and the passive drawer.";
  document.querySelector(".environments [aria-current]").removeAttribute("aria-current");
  document.querySelector(".environments a[href='?scene=drawer']").setAttribute("aria-current","page");
  document.querySelector(".replay-layout").closest("section").setAttribute("aria-label","Recorded 3D drawer replay");
  const strip = document.getElementById("event-strip");
  strip.classList.add("drawer-events");
  strip.replaceChildren(...stages.map(([id,label])=>{
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.kind = id;
    button.textContent = label;
    button.disabled = true;
    return button;
  }));
  const picker = document.getElementById("camera");
  picker.replaceChildren(...Object.entries(presets).map(([value,[label]])=>new Option(label,value)));
  const list = document.querySelector(".metrics");
  list.classList.add("drawer-metrics");
  list.replaceChildren(...metrics.map(([id,label])=>{
    const wrapper = document.createElement("div");
    wrapper.append(Object.assign(document.createElement("dt"),{textContent:label}),
      Object.assign(document.createElement("dd"),{id,textContent:"—"}));
    return wrapper;
  }));
  const notes = document.querySelector(".notes");
  const protocol = Object.assign(document.createElement("a"),{
    textContent:"Experiment protocol",
    href:"../../../../working/setups/g05_showcase_drawer_v1/PROTOCOL.md"
  });
  const video = Object.assign(document.createElement("a"),{
    textContent:"Original synchronized video",
    href:"../../../../working/setups/g05_showcase_drawer_v1/runs/014_guarded_cycle/replay/synchronized.mp4"
  });
  notes.replaceChildren("Handle loads are simulated. Clearance is the evaluator’s minimum for the current stage. ",
    video);
}

function timeline(events) {
  return events.flatMap((event,index)=>{
    if (event.kind === "observation") return [{...event,id:"initial",label:"Initial drawer observation"}];
    if (event.kind === "verification") return [{...event,id:"verification"}];
    const stage = event.payload?.action;
    if (event.kind !== "execution_receipt" || !stageNotes[stage]) return [];
    const next = events[index+1];
    const observation = next?.kind === "feedback" && next.simulation_s === event.simulation_s ? next : null;
    const request = events.find(item=>item.kind === "action_request" &&
      item.payload?.action_id === event.payload.action_id);
    return [{...event,id:stage,label:stages.find(([id])=>id===stage)[1],
      observation_id:observation?.observation_id,
      payload:{...event.payload,request:request?.payload}}];
  });
}

const mm = (value,digits=3) => Number.isFinite(value) ? `${value.toFixed(digits)} mm` : "Not recorded.";

export function setupDrawer() {
  configurePage();
  return {
    timeline,
    describe(event) {
      const data = event.payload ?? {};
      if (event.kind === "verification") {
        const results = data.results ?? {};
        return [
          data.passed ? "Passed the unloaded open-and-close criteria." : "Empty-drawer qualification did not pass.",
          `Maximum opening · ${mm(results.peak_open_mm)}  •  Final offset from joint zero · ${mm(results.final_offset_mm)}`,
          `Bilateral handle engagement · ${Number.isFinite(results.bilateral_engagement_s) ? results.bilateral_engagement_s.toFixed(2)+" s" : "Not recorded."}`,
          `Minimum sampled non-pad clearance · ${mm(Math.min(...Object.values(this.telemetry?.clearance_by_stage ?? {}).map(record=>record.distance_m*1000)))}`,
          `Peak simulated handle load · ${Number.isFinite(this.telemetry?.peak_handle_load_N) ? this.telemetry.peak_handle_load_N.toFixed(2)+" N" : "Not recorded."}`,
          `Solver warnings · ${data.solver_warnings ?? "Not recorded."}`,
          "The independent evaluator scored the recorded simulator state. Three independent resets reproduced the same frozen cycle."
        ];
      }
      return [
        "Scripted execution · prescribed MuJoCo arm motion.",
        stageNotes[event.id] ?? "The executor recorded this RGB after settling, before handle approach.",
        event.id === "initial" ? "This episode used a fixed action sequence." :
          `Command ${data.request?.accepted === true ? "accepted" : data.request?.accepted === false ? "rejected" : "acceptance not recorded"} · Motion ${data.motion_completed === true ? "completed" : data.motion_completed === false ? "incomplete" : "completion not recorded"}.`
      ];
    },
    preset(name) { return presets[name] ?? presets.orbit; }
  };
}

export function updateDrawerMetrics(row, metricAt, xyz, telemetry, stage, index) {
  const contact = telemetry.rows[index];
  const slide = row[metricAt.goal_slidey]*1000;
  const values = {
    distance:mm(Math.max(0,-slide)),
    "handle-status":contact
      ? ["Unloaded","Left pad","Right pad","Both pads"][Number(contact[0])+2*Number(contact[1])]
      : "Not recorded.",
    gripper:`${row[metricAt.umi_motor_shaft].toFixed(3)} rad`,
    plate:Array.from(xyz,value=>(value*1000).toFixed(1)).join(", ")+" mm",
    closure:mm(Math.abs(slide)),
    clearance:telemetry.clearance_by_stage?.[stage]
      ? `${mm(telemetry.clearance_by_stage[stage].distance_m*1000)} · ${stage}` : "Not recorded."
  };
  for (const [id,value] of Object.entries(values)) document.getElementById(id).textContent = value;
}

export function createDrawerHighlights(bodies, telemetry) {
  const handle = telemetry.handle;
  const body = bodies[handle.body];
  const handleMesh = body.getObjectByName(telemetry.fixture.handle_mesh);
  const geometry = new THREE.CapsuleGeometry(handle.radius_m*1.12,handle.half_segment_m*2,4,16);
  geometry.rotateX(Math.PI/2);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry,17),
    new THREE.LineBasicMaterial({color:0xffcc83,transparent:true,opacity:.55}));
  geometry.dispose();
  outline.position.fromArray(handle.local_position_m);
  outline.quaternion.fromArray(handle.local_rotation_xyzw);
  body.add(outline);
  const tips = ["left","right"].map(side=>{
    const pad = telemetry.pads?.[side];
    if (!pad) return null;
    const marker = new THREE.Mesh(new THREE.SphereGeometry(.005,8,6),
      new THREE.MeshBasicMaterial({color:0xffcc83,transparent:true,opacity:.60}));
    marker.position.fromArray(pad.local_position_m);
    bodies[pad.body].add(marker);
    return marker;
  });
  const drawerMaterials = new Set();
  body.traverse(node=>{
    if (!node.isMesh || !node.material.emissive) return;
    node.material = node.material.clone();
    drawerMaterials.add(node.material);
  });
  function place(stage,contact,enabled) {
    outline.visible = enabled && ["approach","engage","open","release","reapproach","close"].includes(stage);
    tips.forEach((marker,index)=>{if(marker) marker.visible=enabled && contact?.[index] === true;});
    const slideActive = enabled && (stage === "open" || stage === "close");
    for (const material of drawerMaterials) material.emissive.setHex(slideActive ? 0x33210e : 0);
  }
  return {
    place,
    handleWorld:()=>outline.getWorldPosition(new THREE.Vector3()).toArray(),
    handleVisual:()=>({
      position:handleMesh.getWorldPosition(new THREE.Vector3()).toArray(),
      rotation:handleMesh.getWorldQuaternion(new THREE.Quaternion()).toArray()
    })
  };
}
