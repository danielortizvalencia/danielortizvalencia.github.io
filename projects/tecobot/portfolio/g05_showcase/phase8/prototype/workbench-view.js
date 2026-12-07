import * as THREE from "three";

const steps = [
  ["scene","Initial scene"],["input","Model input"],["selection","Approach selection"],
  ["execution","Robot execution"],["score","Observe and verify"]
];
const gates = {approach:"gate-3",grasp:"gate-4",lift:"gate-5",transfer:"gate-7",release:"gate-8"};
const stillsBase = new URL("../media/workbench_story/",import.meta.url);
const runs = "working/setups/g05_showcase_workbench_v1/runs";
const planPaths = {A:`${runs}/009_A_transfer/plan.json`, B:`${runs}/010_B_transfer/plan.json`};
const workspace = new URL("../../../../", import.meta.url);
const fixed = (value,digits,unit) => Number.isFinite(value) ? `${value.toFixed(digits)} ${unit}` : "Not recorded.";
const iso = value => Number.isFinite(value) ? new Date(value*1000).toISOString() : "Not recorded.";

function configurePage() {
  document.body.classList.add("workbench-story");
  const strip = document.getElementById("event-strip");
  strip.classList.add("workbench-events");
  strip.replaceChildren(...steps.map(([id,label])=>{
    const button = document.createElement("button");
    button.type="button";
    button.dataset.kind=id;
    button.textContent=label;
    button.disabled=true;
    return button;
  }));
  const fields = [
    ["clock","Simulation time"],["stage","Recorded motion stage"],
    ["distance","Centre to mark · simulator"],["object-lift","Object lift · simulator"],
    ["object-centre","Object centre XYZ · simulator"],["target-centre","Target centre XY · simulator"],
    ["plate","Upper plate XYZ · simulator"],["gripper","Gripper shaft · simulator"]
  ];
  const metrics=document.querySelector(".metrics");
  const rows=fields.map(([id,textContent])=>{
    const wrapper=document.createElement("div");
    wrapper.append(Object.assign(document.createElement("dt"),{textContent}),
      Object.assign(document.createElement("dd"),{id,textContent:"—"}));
    return wrapper;
  });
  metrics.replaceChildren(...rows.slice(0,4));
  metrics.classList.add("workbench-metrics");
  const engineering=document.createElement("details");
  engineering.className="workbench-telemetry";
  engineering.append(Object.assign(document.createElement("summary"),{textContent:"Simulator measurements"}));
  const technical=document.createElement("dl");
  technical.className="metrics";
  technical.append(...rows.slice(4));
  engineering.append(technical);
  metrics.after(engineering);
  document.querySelector(".notes").firstChild.textContent=
    "Presentation pauses hold the saved pose. Simulation time and inference wall time are separate. ";
}

export function setupWorkbench() {
  configurePage();
  return {
    primary(id) { return id in gates ? "execution" : id; },
    timeline(events) {
      const start=events.find(event=>event.kind==="observation");
      const decision=events.find(event=>event.kind==="inference");
      const acceptance=events.find(event=>event.kind==="action_acceptance");
      const feedback=events.find(event=>event.kind==="feedback");
      this.before=start;
      this.decision=decision;
      this.feedback=feedback;
      this.completion=events.find(event=>event.kind==="execution_receipt");
      const item=(record,id,label,extra)=>record?[{...record,id,label,...extra}]:[];
      return [
        ...item(start,"scene","Transfer one wood block",{simulation_s:this.firstPose}),
        ...item(start,"input","What SmolVLM saw"),
        ...item(decision,"selection","SmolVLM chose Approach B"),
        ...item(acceptance,"execution","From approach to release"),
        ...Object.entries(gates).flatMap(([id,gate])=>{
          const still=this.stills.find(moment=>moment.id===id);
          const record=events.find(event=>event.id===gate);
          return item(record,id,"From approach to release",
            still?{simulation_s:still.simulation_s,gateSimulationS:record?.simulation_s}:undefined);
        }),
        ...item(events.find(event=>event.kind==="verification"),"score","Independently verified placement",
          {observation_id:feedback?.observation_id})
      ];
    }
  };
}

function plot(parent,add,series,labelApproaches=false) {
  const canvas=add(parent,"canvas",undefined,"evidence-plot");
  canvas.width=560;
  canvas.height=265;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-label",series.map(({label,points})=>{
    const locations=points.length<5 ? points.map(point=>point.slice(0,2).map(x=>(x*1000).toFixed(0)).join(", ")).join(" to ") : "";
    return `${label} ${locations}`;
  }).join(". "));
  const ctx=canvas.getContext("2d");
  const points=series.flatMap(line=>line.points);
  const x=points.map(row=>row[0]), y=points.map(row=>row[1]);
  const xmin=Math.min(...x), ymin=Math.min(...y);
  const width=Math.max(Math.max(...x)-xmin,.002), height=Math.max(Math.max(...y)-ymin,.002);
  const scale=Math.min(445/width,157/height);
  const pixel=([u,v])=>[280+(u-xmin-width/2)*scale,121-(v-ymin-height/2)*scale];
  ctx.fillStyle="#1b1b1b";ctx.fillRect(0,0,560,265);
  ctx.strokeStyle="#505050";ctx.strokeRect(26,20,508,197);
  series.forEach(({points,dashed},index)=>{
    ctx.strokeStyle=labelApproaches ? (index ? "#fff" : "#999") : (index ? "#bebebe" : "#fff");
    ctx.fillStyle=ctx.strokeStyle;
    ctx.lineWidth=labelApproaches && index ? 4 : 3;
    ctx.setLineDash(dashed?[10,7]:[]);
    ctx.beginPath();
    points.forEach((point,i)=>{const [u,v]=pixel(point);i?ctx.lineTo(u,v):ctx.moveTo(u,v);});
    ctx.stroke();ctx.setLineDash([]);
    const knots=points.length<5 ? points : [points.at(-1)];
    for(const point of knots){ctx.beginPath();ctx.arc(...pixel(point),4,0,Math.PI*2);ctx.fill();}
  });
  ctx.font="17px system-ui";
  ctx.fillStyle="#d5d5d5";ctx.fillText("MuJoCo XY · equal scale",26,246);
  if(labelApproaches){
    ctx.font="bold 23px system-ui";
    const [ax,ay]=pixel(series[0].points[0]);
    const [bx,by]=pixel(series[1].points[0]);
    ctx.fillText("A",ax-24,ay-7);
    ctx.fillText("B",bx+10,by+14);
    const [cx,cy]=pixel(series[0].points.at(-1));
    ctx.font="20px system-ui";
    ctx.fillText("Shared descent",cx+15,cy+27);
  }
}

const menu=(parent,add,options,selected)=>{
  const list=add(parent,"ul",undefined,"event-menu");
  for(const [id,description] of Object.entries(options ?? {})){
    const li=add(list,"li");
    const label=id==="C"?"Abstain":`Approach ${id}`;
    add(li,"strong",id===selected?`${label} · Selected`:label);
    li.append(description);
  }
  if(!list.children.length) add(list,"li","Choices · Not recorded.");
};

export function renderWorkbench({event,data,observation,episode,detail,add,showImage,workbench,frame,selectStage}) {
  const p=(text)=>add(detail,"p",text);
  const id=event.id;
  const expandable=(label)=>{
    const section=add(detail,"details");
    add(section,"summary",label);
    return section;
  };
  if(id==="scene"){
    p("Move the wood block with a 50 mm square footprint to its existing landing mark.");
    showImage(detail,observation,true,`First archived overhead view · ${fixed(observation?.simulation_s,3,"s")}`);
  }else if(id==="input"){
    showImage(detail,observation,true);
    p(`${observation?.camera ?? "Camera not recorded"} · captured at ${fixed(observation?.simulation_s,3,"s")} simulation time.`);
    p("SmolVLM received this RGB frame and a text prompt identifying the wood block. It had to choose a registered approach or abstain.");
    const inputs=expandable("Recorded model inputs");
    if(episode.perception?.region) add(inputs,"p",`The prompt placed the wood block in the ${episode.perception.region}.`);
    add(inputs,"p",`Host acquisition · ${iso(observation?.wall_unix_s)} UTC.`);
    menu(inputs,add,workbench.decision?.payload.menu);
  }else if(id==="selection"){
    p(`${data.model ?? "Model not recorded"} · ${fixed(data.inference_s,3,"s")} wall-clock inference.`);
    const paths=workbench.paths;
    if(paths){
      plot(detail,add,[{label:"Approach A lower-left",points:paths.A},
        {label:"Approach B upper-right",points:paths.B,dashed:true}],true);
      const legend=add(detail,"div",undefined,"workbench-choice");
      add(legend,"span","A · lower left");
      add(legend,"strong","B · upper right · Selected");
      p("Both qualified plans descend through the same final corridor. The plot connects planned jaw waypoints.");
    }else p("Archived approach geometry is unavailable.");
    const raw=expandable("Exact response and available choices");
    add(raw,"pre",JSON.stringify(data.raw_response) ?? "Not recorded.");
    menu(raw,add,data.menu,data.selected);
  }else if(id==="execution" || gates[id]){
    p(id==="execution"?"The executor accepted the registered Approach B transfer. The arm follows prescribed motion in MuJoCo."
      :{approach:"The gripper follows the approved upper-right approach.",grasp:"The jaws close around the wood block.",
        lift:"The gripper lifts the block off the surface.",transfer:"The gripper carries the block toward the mark.",
        release:"The jaws open over the mark, then withdraw as the block settles."}[id]);
    const picker=add(detail,"div",undefined,"workbench-moments");
    for(const moment of workbench.stills){
      const button=add(picker,"button",moment.label);
      button.type="button";
      if(id===moment.id) button.setAttribute("aria-current","step");
      button.addEventListener("click",()=>selectStage(moment.id,true));
    }
    const still=workbench.stills.find(moment=>moment.id===id) ?? workbench.stills[0];
    if(still){
      const figure=add(detail,"figure",undefined,"event-image");
      const image=add(figure,"img");
      image.src=new URL(still.file,stillsBase);
      image.alt=still.label+" viewed from the external replay camera";
      const label=id==="execution"?"Preview later in the approach · ":"";
      add(figure,"figcaption",`${label}Rendered replay crop · bench_external · ${fixed(still.simulation_s,3,"s")}`);
    }
    const panel=expandable("Execution details");
    if(Number.isFinite(event.gateSimulationS))
      add(panel,"p",`Archived execution gate · ${fixed(event.gateSimulationS,3,"s")} simulation time.`);
    if(Number.isFinite(data.gateRecord?.bilateral_samples))
      add(panel,"p",`Stage gate recorded ${data.gateRecord.bilateral_samples} loaded bilateral samples.`);
    if(id==="execution")
      add(panel,"p",`Acceptance at ${iso(event.wall_unix_s)} UTC. First saved approach pose at ${fixed(workbench.motionStart,3,"s")} simulation time.`);
    const paths=workbench.platePaths?.(frame);
    if(paths){
      plot(panel,add,[{label:"Achieved upper-plate trajectory",points:paths.achieved},
        {label:"Commanded upper-plate trajectory",points:paths.command,dashed:true}]);
      add(panel,"p","Solid achieved · dashed command. Both use saved upper-plate XY samples up to this event.");
    }else add(panel,"p","Recorded paths are unavailable.");
  }else if(id==="score"){
    const r=data.results ?? {};
    const pair=add(detail,"div",undefined,"workbench-rgb-pair");
    showImage(pair,episode.observations?.[workbench.before?.observation_id],true,"Before · model input");
    showImage(pair,observation,false,"After · fresh overhead capture");
    p(data.passed===true ? "The independent evaluator confirmed upright, supported placement under the original centre-position rule." : "Independent pass · Not recorded.");
    const outcomes=[
      ["Peak lift",fixed(r.peak_com_lift_mm,2,"mm")],
      ["Bilateral airborne contact",fixed(r.longest_bilateral_loaded_lift_s,2,"s")],
      ["Centre offset",fixed(r.final_com_target_center_distance_mm,2,"mm")],
      ["Allowed centre distance",fixed(r.marked_target_radius_mm,2,"mm")],
      ["Centre margin",fixed(r.marked_target_radius_mm-r.final_com_target_center_distance_mm,2,"mm")],
      ["Solver warnings",String(data.solver_warnings ?? "Not recorded.")]
    ];
    const dl=add(detail,"dl",undefined,"event-results");
    for(const [name,value] of outcomes){add(dl,"dt",name);add(dl,"dd",value);}
    p("The block’s footprint extends beyond the landing ring.");
    const verification=expandable("Observation and completion timing");
    add(verification,"p",`The final RGB was captured at ${iso(observation?.wall_unix_s)} UTC. The completion receipt was written at ${iso(workbench.completion?.wall_unix_s)} UTC, after capture.`);
  }
}

export async function loadWorkbenchRecords(workbench,meta,track,fetchOK) {
  const load=path=>fetchOK(new URL(path,workspace)).then(response=>response.json());
  const executionPath=`${runs}/011_rgb_agent/execution.json`;
  const optional=promise=>promise.catch(()=>null);
  const [a,b,execution,stills]=await Promise.all([optional(load(planPaths.A)),optional(load(planPaths.B)),
    optional(load(executionPath)),optional(fetchOK(new URL("manifest.json",stillsBase)).then(response=>response.json()))]);
  const waypoints=plan=>plan?.filter(row=>row.gate==="approach").map(row=>row.target);
  if(a && b) workbench.paths={A:waypoints(a),B:waypoints(b)};
  workbench.gates=execution?.gates;
  workbench.stills=stills?.moments ?? [];
  workbench.firstPose=meta.clock.seconds[0];
  workbench.planPaths=planPaths;
  workbench.motionStart=meta.clock.seconds[meta.clock.stage.indexOf("approach")];
  const stride=meta.track.stride_f32;
  const byName=name=>meta.bodies.find(body=>body.name===name).id;
  const plate=byName(meta.interest.upper_plate), wood=byName(meta.interest.task_body);
  const metricIndex=name=>stride-meta.track.metrics.length+meta.track.metrics.findIndex(metric=>metric.name===name);
  const shaft=metricIndex("umi_motor_shaft");
  const paused=meta.clock.stage.lastIndexOf("settle");
  const offset=workbench.derived?.wood_com_local_m;
  const com=new THREE.Vector3(), rotation=new THREE.Quaternion();
  function centre(frame) {
    const at=frame*stride+wood*7;
    rotation.fromArray(track,at+3).normalize();
    return com.fromArray(offset).applyQuaternion(rotation).add(new THREE.Vector3().fromArray(track,at));
  }
  const baseline=offset?centre(paused).z:null;
  const show=(id,value)=>{document.getElementById(id).textContent=value;};
  const mmArray=values=>Array.from(values,x=>(x*1000).toFixed(1)).join(", ")+" mm";
  workbench.update=frame=>{
    const base=frame*stride;
    show("object-centre",offset?mmArray(centre(frame).toArray()):"Not recorded.");
    show("target-centre",mmArray(meta.landing_center_xy_m));
    show("object-lift",frame<paused?"—":baseline===null?"Not recorded.":
      fixed(Math.max(0,(centre(frame).z-baseline)*1000),2,"mm"));
    show("gripper",fixed(track[base+shaft],3,"rad"));
  };
  if(workbench.derived) workbench.platePaths=frame=>({
    command:workbench.derived.top_plate_command_m.slice(paused,frame+1),
    achieved:Array.from({length:frame-paused+1},(_,i)=>{
      const at=(paused+i)*stride+7*plate;
      return track.slice(at,at+3);
    })
  });
}
