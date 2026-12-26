const lab = document.querySelector("#lab");
const replay = document.querySelector("#replay");
const replayRoot = new URL(replay.getAttribute("src"), document.baseURI);
const replayTheme = new URL("dr-zhao-replay.css", document.baseURI);
const label = document.querySelector("#replay-label");
const scenes = lab.querySelectorAll("[data-scene]");
const nextExperiment = document.querySelector("#next-experiment");
let resize;
let activeReplay = replayRoot.href;

function integrateReplay() {
  const doc = replay.contentDocument;
  const content = doc?.querySelector("main");
  if (!content || doc.head.querySelector("[data-report-theme]")) return;

  const theme = doc.createElement("link");
  theme.rel = "stylesheet";
  theme.dataset.reportTheme = "";
  theme.href = replayTheme;
  theme.onload = () => {
    if (replay.contentDocument !== doc) return;
    const fit = () => {
      const height = Math.ceil(content.getBoundingClientRect().height);
      if (height > 0) replay.style.height = height + "px";
    };
    resize?.disconnect();
    resize = new ResizeObserver(fit);
    resize.observe(content);
    fit();
    replay.dataset.ready = "";
  };
  doc.head.append(theme);

  doc.querySelector(".evidence-jump")?.addEventListener("click", event => {
    event.preventDefault();
    const heading = doc.getElementById("evidence-heading");
    heading.focus({preventScroll: true});
    const scrollArea = document.fullscreenElement === lab ? lab : window;
    scrollArea.scrollBy(0, replay.getBoundingClientRect().top
      + heading.getBoundingClientRect().top - 12);
  });
}
replay.addEventListener("load", integrateReplay);
// Cached frames can finish loading before the report's script runs.
if (replay.contentDocument?.readyState === "complete") integrateReplay();

function sceneFromLocation() {
  return new URLSearchParams(location.search).get("scene") === "workbench" ? "workbench" : "drawer";
}

function selectScene(scene, updateUrl = false) {
  const drawer = scene === "drawer";
  for (const button of scenes) {
    button.setAttribute("aria-pressed", String(button.dataset.scene === scene));
  }
  nextExperiment.hidden = !drawer;
  label.textContent = "Recorded MuJoCo replay \u00b7 " +
    (drawer ? "Scripted empty-drawer cycle" : "Model-selected workbench approach");

  if (updateUrl && scene !== sceneFromLocation()) {
    const reportUrl = new URL(location.href);
    reportUrl.searchParams.set("scene", scene);
    history.pushState(null, "", reportUrl);
  }

  const url = new URL(replayRoot);
  if (!drawer) url.searchParams.delete("scene");
  if (activeReplay !== url.href) {
    activeReplay = url.href;
    resize?.disconnect();
    delete replay.dataset.ready;
    replay.contentWindow.location.replace(url.href);
  }
}

for (const button of scenes) {
  button.addEventListener("click", () => selectScene(button.dataset.scene, true));
}
nextExperiment.addEventListener("click", event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  selectScene("workbench", true);
  lab.querySelector('[data-scene="workbench"]').focus({preventScroll: true});
});
window.addEventListener("popstate", () => selectScene(sceneFromLocation()));
selectScene(sceneFromLocation());

const fullscreen = document.querySelector("#fullscreen");
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement === lab) await document.exitFullscreen();
    else await lab.requestFullscreen();
  } catch {
    fullscreen.hidden = true;
  }
});
document.addEventListener("fullscreenchange", () => {
  fullscreen.textContent = document.fullscreenElement === lab ? "Exit fullscreen" : "Fullscreen";
});

const gripper = document.querySelector("#gripper");
const gripperView = document.querySelector("#gripper-view");
const gripperCaption = document.querySelector("#gripper-caption");
function trimLegacyControls() {
  // The legacy viewer keeps its camera buttons and gesture controls in report mode.
  const builtInView = gripperView.contentDocument?.querySelector("label:has(select#view)");
  if (builtInView) builtInView.hidden = true;
}
gripperView.addEventListener("load", trimLegacyControls);
gripper.addEventListener("change", () => {
  const [option] = gripper.selectedOptions;
  gripperView.src = option.value;
  gripperView.title = option.textContent + " interactive gripper";
  gripperCaption.textContent = option.dataset.caption;
});

const task = document.querySelector("#task");
const video = document.querySelector("#task-video");
const taskCaption = document.querySelector("#task-caption");
const captionTrack = document.createElement("track");
captionTrack.kind = "captions";
captionTrack.srclang = "en";
captionTrack.label = "English";
task.addEventListener("change", () => {
  const [option] = task.selectedOptions;
  video.pause();
  captionTrack.remove();
  if (option.dataset.captions) {
    captionTrack.src = option.dataset.captions;
    video.append(captionTrack);
  }
  video.src = option.value;
  video.poster = option.dataset.poster;
  video.setAttribute("aria-label", option.textContent);
  taskCaption.textContent = option.dataset.caption;
  video.load();
});
