import {renderWorkbench} from "./workbench-view.js";

const workspace = new URL("../../../../", import.meta.url);
const format = (value, digits, unit) =>
  Number.isFinite(value) ? `${value.toFixed(digits)} ${unit}` : "Not recorded.";
const flag = (value, yes, no) => value === true ? yes : value === false ? no : "Not recorded.";

function add(parent, tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function showImage(parent, observation, modelInput, caption, linkOriginal=false) {
  if (!observation?.image) {
    add(parent, "p", "RGB image · Not recorded.");
    return;
  }
  const figure = add(parent, "figure", undefined, "event-image");
  const original = new URL(observation.image, workspace);
  const container = linkOriginal ? add(figure,"a") : figure;
  if(linkOriginal) container.href=original;
  const image = add(container, "img");
  image.alt = caption ?? (modelInput ? "Original overhead view supplied to SmolVLM" : "Original overhead workbench view after the transfer");
  image.addEventListener("error", () => {
    image.replaceWith(document.createTextNode("Archived RGB image unavailable."));
  }, {once:true});
  image.src = original;
  add(figure, "figcaption", caption ?? (modelInput ? "Exact overhead RGB supplied to SmolVLM" : "Fresh overhead RGB captured after motion"));
}

export async function loadEventInspector(url, meta, closest, seekTo, drawer, workbench) {
  const detail = document.getElementById("event-detail");
  const announcement = document.getElementById("evidence-announcement");
  const buttons = [...document.querySelectorAll("#event-strip button")];
  let episode;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Event archive unavailable");
    episode = await response.json();
    if (episode.schema !== "tecobot.harness-events/1" || episode.run_id !== meta.run_id ||
        episode.source_trace?.sha256 !== meta.source.trace.sha256 || !Array.isArray(episode.events)) {
      throw new Error("Event archive does not match this replay");
    }
  } catch {
    detail.textContent = "Recorded events are unavailable. The 3D replay is still usable.";
    return () => {};
  }

  const clock = meta.clock.seconds;
  const primaryKinds = new Set([...buttons.map(button => button.dataset.kind), "execution_receipt"]);
  const custom = drawer ?? workbench;
  const timeline = custom ? custom.timeline(episode.events) : episode.events;
  const entries = timeline.filter(event => (custom || primaryKinds.has(event?.kind)) &&
    Number.isFinite(event.simulation_s)).map(event => ({event, frame:closest(clock, event.simulation_s)}));
  const completion = entries.find(entry => entry.event.kind === "execution_receipt");
  if(workbench) workbench.presentationCues=["input","selection","score"].flatMap((id,index)=>{
    const entry=entries.find(item=>item.event.id===id);
    return entry?[{id,frame:entry.frame,holdMs:[2000,2400,2200][index],label:entry.event.label}]:[];
  });
  let current = null;

  function select(entry) {
    seekTo(entry.frame);
    render(entry);
    announcement.textContent = entry.event.label ?? "Recorded event";
  }

  function render(entry) {
    if (entry === current) return;
    current = entry;
    const kind = entry?.event.kind;
    const primary = drawer ? entry?.event.id : workbench
      ? workbench.primary(entry?.event.id)
      : kind === "execution_receipt" ? "action_acceptance" : kind;
    if(workbench) workbench.activeStep=entry?.event.id;
    for (const button of buttons) {
      if (button.dataset.kind === primary) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
    detail.replaceChildren();
    if (!entry) {
      announcement.textContent = "";
      add(detail, "h3", drawer ? "Initial pose" : "Before the first observation");
      add(detail, "p", drawer ? "Play the scripted cycle or select an event. The first archived RGB follows the settling stage."
        : "Play the replay or select an event to inspect its recorded evidence.");
      return;
    }

    const {event, frame} = entry;
    const data = {...event.payload};
    if(workbench && event.source_pointer?.startsWith("/gates/"))
      data.gateRecord=workbench.gates?.[Number(event.source_pointer.split("/").at(-1))];
    const observation = episode.observations?.[event.observation_id];
    const timeLabel=workbench && Number.isFinite(event.gateSimulationS)
      ? "rendered frame simulation time" : "event simulation time";
    add(detail, "p", `${event.simulation_s.toFixed(3)} s · ${timeLabel}`, "event-time");
    if (Math.abs(event.simulation_s - clock[frame]) > .0005)
      add(detail, "p", `Nearest saved state shown at ${clock[frame].toFixed(3)} s.`);
    add(detail, "h3", event.label ?? "Recorded event");

    if (drawer) {
      for (const paragraph of drawer.describe(event)) add(detail, "p", paragraph);
      if (kind !== "verification")
        showImage(detail, observation, false, "Archived RGB · drawer observation camera");
    } else if(workbench) {
      renderWorkbench({event,data,observation,episode,detail,add,workbench,frame,
        showImage:(parent,image,input,caption)=>showImage(parent,image,input,caption,true),
        selectStage:id=>{
          const target=entries.find(item=>item.event.id===id);
          if(target){
            select(target);
            detail.querySelector('.workbench-moments [aria-current="step"]')?.focus({preventScroll:true});
          }
        }});
    } else switch (kind) {
      case "observation":
        showImage(detail, observation, true);
        if (episode.perception?.object && episode.perception?.region)
          add(detail, "p", `Prompt context described the ${episode.perception.object.replaceAll("_", " ")} in the ${episode.perception.region}.`);
        add(detail, "p", "Detection boxes and visual estimates · Not recorded.");
        break;
      case "inference": {
        add(detail, "p", `Inference wall time · ${format(data.inference_s, 3, "s")}`);
        add(detail, "p", `Recorded response · ${data.raw_response?.trim() || "Not recorded."}`);
        const menu = add(detail, "ul", undefined, "event-menu");
        for (const [key, description] of Object.entries(data.menu ?? {})) {
          const option = add(menu, "li");
          const name = key === "C" ? "Abstain" : `Approach ${key}`;
          add(option, "strong", key === data.selected ? `${name} · Selected` : name);
          option.append(description);
        }
        if (!menu.children.length) add(menu, "li", "Available approaches · Not recorded.");
        add(detail, "p", "Confidence · Not recorded.");
        break;
      }
      case "action_acceptance":
        add(detail, "p", flag(data.accepted, data.selected
          ? `Command accepted for the registered Approach ${data.selected} plan.` : "Command accepted.", "Command rejected."));
        add(detail, "p", "The bounded executor uses the recorded prescribed-motion plan.");
        break;
      case "feedback":
        showImage(detail, observation, false);
        add(detail, "p", "The camera captured this frame before the executor wrote its completion receipt.");
        break;
      case "execution_receipt":
        add(detail, "p", flag(data.motion_completed, "Motion completed.", "Motion did not complete."));
        add(detail, "p", Array.isArray(data.errors)
          ? (data.errors.length ? `Executor errors · ${data.errors.join(", ")}` : "Executor errors · None recorded.") : "Executor errors · Not recorded.");
        break;
      case "verification": {
        const results = data.results ?? {};
        add(detail, "p", flag(data.passed, "Passed the original centre-position criterion.", "Failed the original centre-position criterion."));
        add(detail, "p", `Centre offset · ${format(results.final_com_target_center_distance_mm, 2, "mm")}`);
        add(detail, "p", `Allowed centre distance · ${format(results.marked_target_radius_mm, 2, "mm")}`);
        add(detail, "p", "The block’s footprint extends beyond the landing ring.");
        add(detail, "p", "Independent offline evaluation of the recorded simulator state.");
        break;
      }
    }

    function jumpToCompletion() {
      const jump = add(detail, "button", "View completion receipt", "event-jump");
      jump.type = "button";
      jump.addEventListener("click", () => {
        select(completion);
        const title = detail.querySelector("h3");
        title.tabIndex = -1;
        title.focus({preventScroll:true});
      });
    }
    // Feedback and the receipt share a sample, but the receipt follows feedback in the archive.
    if (!custom && completion && (kind === "action_acceptance" || kind === "feedback")) jumpToCompletion();

  }

  for (const button of buttons) {
    const entry = entries.find(item => (custom ? item.event.id : item.event.kind) === button.dataset.kind);
    if (!entry) {
      button.textContent += " · Not recorded";
      continue;
    }
    button.disabled = false;
    button.addEventListener("click", () => select(entry));
  }
  if (!entries.length) {
    detail.textContent = "No recorded events are available for this replay.";
    return () => {};
  }

  return (frame,stage) => render(stage && workbench
    ? entries.find(entry=>entry.event.id===stage)
    : entries.findLast(entry => entry.frame <= frame));
}
