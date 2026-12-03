'use strict';

const film = document.querySelector('#research-film');
const chapterButtons = [...document.querySelectorAll('[data-time]')];
// Keep a chapter request until the browser has loaded metadata and completed
// the seek. In particular, setting currentTime before metadata can be lost.
let pendingChapter = null;
function seekPendingChapter() {
  if (pendingChapter === null || film.readyState < 1 || film.seeking) return;
  const target = Math.min(pendingChapter, Math.max(0, film.duration - 0.05));
  if (!Number.isFinite(target)) return;
  if (Math.abs(film.currentTime - target) < 0.25) {
    pendingChapter = null;
    film.play().catch(() => {});
    return;
  }
  try { film.currentTime = target; } catch (_) { /* Retry when media becomes seekable. */ }
}
['loadedmetadata', 'loadeddata', 'canplay', 'progress', 'seeked'].forEach(name => film.addEventListener(name, seekPendingChapter));
chapterButtons.forEach(button => button.addEventListener('click', () => {
  pendingChapter = Number(button.dataset.time);
  film.pause();
  if (film.readyState === 0) {
    film.preload = 'auto';
    film.load();
  } else seekPendingChapter();
}));
film.addEventListener('timeupdate', () => {
  let selected = chapterButtons[0];
  chapterButtons.forEach(button => { if (Number(button.dataset.time) <= film.currentTime) selected = button; });
  chapterButtons.forEach(button => {
    button.classList.toggle('active', button === selected);
    if (button === selected) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
  });
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting && !film.paused) film.pause(); }, { threshold: 0 }).observe(film);
}

// A linked replay of four already recorded Lift episodes. No policy runs in the browser.
const replayAnchor = document.querySelector('#replay-anchor');
const replayComparison = document.querySelector('#replay-comparison');
const replayScrub = document.querySelector('#replay-scrub');
const replayPlay = document.querySelector('#replay-play');
const replayModes = [...document.querySelectorAll('[data-replay-mode]')];
const replayAction = document.querySelector('#replay-action');
const replayDistance = document.querySelector('#replay-distance');
const replayPaths = document.querySelector('#replay-paths');
const replaySettings = {
  repeat: { file: 'assets/lift-repeat.mp4', label: 'Same noise · independent recorded repeat', symbol: 'z₀ again' },
  near: { file: 'assets/lift-near.mp4', label: 'Nearby correlated noise · same reset', symbol: 'z near' },
  independent: { file: 'assets/lift-independent.mp4', label: 'Independent Gaussian noise · same reset', symbol: 'z new' },
};
let replayData = null;
let replayMode = replayModes.find(button => button.getAttribute('aria-pressed') === 'true').dataset.replayMode;
let replayFrame = 0;
let replayPlaying = false;
let replayAnimation = 0;
let pendingReplaySeek = 0;
function replaySeek(frame) {
  replayFrame = Math.max(0, Math.min(300, Math.round(frame)));
  pendingReplaySeek = replayFrame / 20;
  for (const video of [replayAnchor, replayComparison]) {
    if (video.readyState >= 1) {
      try { video.currentTime = pendingReplaySeek; } catch (_) { /* Retain seek for metadata. */ }
    }
  }
  replayScrub.value = String(replayFrame);
  replayAction.value = `${replayFrame} / 300`;
  replayScrub.style.setProperty('--replay-progress', `${replayFrame / 3}%`);
  drawReplayPaths();
}
for (const video of [replayAnchor, replayComparison]) video.addEventListener('loadedmetadata', () => {
  try { video.currentTime = pendingReplaySeek; } catch (_) { /* A later seek will retry. */ }
});
function stopReplay() {
  replayPlaying = false;
  replayAnchor.pause();
  replayComparison.pause();
  cancelAnimationFrame(replayAnimation);
  replayPlay.innerHTML = 'Play both <span aria-hidden="true">▶</span>';
  replayPlay.setAttribute('aria-label', 'Play both recorded robot episodes');
}
function tickReplay() {
  if (!replayPlaying) return;
  if (replayAnchor.ended || replayAnchor.currentTime >= 15) { stopReplay(); replaySeek(300); return; }
  if (Math.abs(replayComparison.currentTime - replayAnchor.currentTime) > .05 && replayComparison.readyState >= 1) {
    replayComparison.currentTime = replayAnchor.currentTime;
  }
  replayFrame = Math.max(0, Math.min(300, Math.round(replayAnchor.currentTime * 20)));
  replayScrub.value = String(replayFrame);
  replayAction.value = `${replayFrame} / 300`;
  replayScrub.style.setProperty('--replay-progress', `${replayFrame / 3}%`);
  drawReplayPaths();
  replayAnimation = requestAnimationFrame(tickReplay);
}
replayPlay.addEventListener('click', async () => {
  if (replayPlaying) { stopReplay(); return; }
  if (replayFrame >= 300) replaySeek(0);
  if (replayAnchor.readyState < 1 || replayComparison.readyState < 1) {
    await Promise.all([replayAnchor, replayComparison].map(video => new Promise(resolve => {
      if (video.readyState >= 1) resolve(); else video.addEventListener('loadedmetadata', resolve, { once: true });
    })));
  }
  replayComparison.currentTime = replayAnchor.currentTime;
  try {
    await Promise.all([replayAnchor.play(), replayComparison.play()]);
    replayPlaying = true;
    replayPlay.innerHTML = 'Pause both <span aria-hidden="true">Ⅱ</span>';
    replayPlay.setAttribute('aria-label', 'Pause both recorded robot episodes');
    replayAnimation = requestAnimationFrame(tickReplay);
  } catch (_) { stopReplay(); }
});
replayScrub.addEventListener('input', () => { stopReplay(); replaySeek(Number(replayScrub.value)); });
replayModes.forEach(button => button.addEventListener('click', () => {
  stopReplay();
  replayMode = button.dataset.replayMode;
  const setting = replaySettings[replayMode];
  replayModes.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  document.querySelector('#replay-comparison-caption').textContent = setting.label;
  replayComparison.querySelector('source').src = setting.file;
  replayComparison.load();
  replaySeek(replayFrame);
}));
const pathBody = document.querySelector('#path-body');
const pathPlane = document.querySelector('#path-plane');
const pathFrame = document.querySelector('#path-frame');
const pathComparison = document.querySelector('#path-comparison');
const pathNote = document.querySelector('#path-note');
const pathLegend = document.querySelector('#comparison-line-label');
const pathAction = document.querySelector('#path-action');
let displayedPathKey = '';
let pathView;

function niceGridStep(rawStep) {
  const unit = 10 ** Math.floor(Math.log10(rawStep));
  return ([1, 2, 5, 10].find(candidate => candidate * unit >= rawStep) || 10) * unit;
}

function makePathView(tracks, axis) {
  const origin = tracks.anchor[0];
  const mm = (point, dimension) => (point[dimension] - origin[dimension]) * 1000;
  const points = Object.values(tracks).flat();
  const bounds = dimension => {
    const values = points.map(point => mm(point, dimension));
    return [Math.min(...values), Math.max(...values)];
  };
  const [xmin, xmax] = bounds(0);
  const [ymin, ymax] = bounds(axis);
  const width = 345, height = 190, left = 51, top = 28;
  // A common scale on both spatial axes preserves the shape. Provide a measurable
  // field around a stationary cube without magnifying floating-point variation.
  const scale = Math.min(width / Math.max(10, xmax - xmin), height / Math.max(10, ymax - ymin)) * .9;
  const xMid = (xmin + xmax) / 2, yMid = (ymin + ymax) / 2;
  const xPixel = x => left + width / 2 + (x - xMid) * scale;
  const yPixel = y => top + height / 2 - (y - yMid) * scale;
  const project = point => [xPixel(mm(point, 0)), yPixel(mm(point, axis))];
  const step = niceGridStep(58 / scale);
  const ticks = (center, span) => {
    const tickValues = [];
    for (let k = Math.ceil((center - span / 2) / step); k <= Math.floor((center + span / 2) / step); k++) tickValues.push(k * step);
    return tickValues;
  };
  const svgParts = [];
  for (const tick of ticks(xMid, width / scale)) {
    const x = xPixel(tick);
    svgParts.push(svgElement('line',{x1:x,x2:x,y1:top,y2:top+height,class:'path-grid'}),svgElement('text',{x,y:top+height+17,'text-anchor':'middle'},String(tick)));
  }
  for (const tick of ticks(yMid, height / scale)) {
    const y = yPixel(tick);
    svgParts.push(svgElement('line',{x1:left,x2:left+width,y1:y,y2:y,class:'path-grid'}),svgElement('text',{x:left-7,y:y+4,'text-anchor':'end'},String(tick)));
  }
  const axisLabel = axis === 1 ? 'y' : 'z';
  svgParts.push(svgElement('text',{x:left,y:16},axisLabel+' (mm)'),svgElement('text',{x:left+width/2,y:262,'text-anchor':'middle'},'x displacement (mm)'));
  const line = (track, css) => svgElement('polyline',{points:track.map(point=>project(point).map(v=>v.toFixed(2)).join(',')).join(' '),class:css});
  svgParts.push(line(tracks.anchor,'path-reference'),line(tracks[replayMode],'path-comparison'));
  const ring=svgElement('circle',{r:6,class:'path-ring'});
  const diamond=svgElement('path',{d:'M0 -3.8L3.8 0L0 3.8L-3.8 0Z',class:'path-diamond'});
  svgParts.push(ring,diamond);
  replayPaths.setAttribute('viewBox','0 0 420 273');
  replayPaths.replaceChildren(...svgParts);
  return {project,ring,diamond};
}

function drawReplayPaths() {
  if (!replayData) return;
  const key = [pathBody.value,pathPlane.value,replayMode].join('-');
  const tracks = replayData[pathBody.value];
  if (displayedPathKey !== key) {
    displayedPathKey = key;
    pathView = makePathView(tracks,Number(pathPlane.value));
    pathComparison.value = replayMode;
    const label = pathComparison.selectedOptions[0].text;
    pathLegend.textContent = label;
    if (pathBody.value === 'cube_m') {
      pathNote.textContent = Number(pathPlane.value) === 1
        ? 'The cube stayed at the same tabletop position in all four recordings. In this view both tracks occupy one point. Switch to Side to see the vertical settling.'
        : 'Both cube paths coincide. The cube settled vertically by about 12 mm in each recording and stayed on the table.';
    } else {
      pathNote.textContent = replayMode === 'repeat' ? 'The two saved gripper trajectories coincide for all 301 recorded positions. The dashed trace sits on the solid one.' : 'Both complete gripper paths are visible. The markers share a starting point and move as you scrub.';
    }
    replayPaths.setAttribute('aria-label',pathBody.selectedOptions[0].text+' paths with '+label.toLowerCase()+', '+pathPlane.selectedOptions[0].text+'. Axes show millimetres from the shared initial position.');
  }
  const a=tracks.anchor[replayFrame],b=tracks[replayMode][replayFrame];
  const [ax,ay]=pathView.project(a),[bx,by]=pathView.project(b);
  pathView.ring.setAttribute('cx',ax);pathView.ring.setAttribute('cy',ay);
  pathView.diamond.setAttribute('transform','translate('+bx+' '+by+')');
  pathFrame.value = replayFrame;
  pathAction.textContent = replayFrame+' / 300';
  const separation=1000*Math.hypot(...a.map((v,i)=>v-b[i]));
  replayDistance.textContent = separation.toFixed(1)+' mm apart at action '+replayFrame;
}
pathBody.addEventListener('change',drawReplayPaths);
pathPlane.addEventListener('change',drawReplayPaths);
pathFrame.addEventListener('input',()=>{stopReplay();replaySeek(Number(pathFrame.value));});
pathComparison.addEventListener('change',()=>replayModes.find(button=>button.dataset.replayMode===pathComparison.value).click());
fetch('assets/lift-demo.json').then(response => {
  if (!response.ok) throw new Error('Replay data unavailable');
  return response.json();
}).then(data => {
  if (data.frames !== 301 || data.control_hz !== 20 || !['anchor','repeat','near','independent'].every(key => data.tcp_m[key]?.length === 301)) throw new Error('Invalid replay data');
  replayData = data;
  replaySeek(0);
}).catch(() => { replayDistance.textContent = 'Path overlay unavailable; the recorded videos remain playable.'; });
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting) stopReplay(); }, { threshold: 0 }).observe(document.querySelector('#replay'));
}

const svgNS = 'http://www.w3.org/2000/svg';
function svgElement(name, attributes, text) {
  const element = document.createElementNS(svgNS, name);
  Object.entries(attributes || {}).forEach(([key, value]) => element.setAttribute(key, String(value)));
  if (text !== undefined) element.textContent = text;
  return element;
}
function normalizeRows(payload) {
  const rows = Array.isArray(payload) ? payload : (payload.rows || payload.horizons || payload.data);
  if (!Array.isArray(rows)) throw new Error('Horizon data is not a row array');
  return rows.map(row => ({
    horizon: Number(row.horizon ?? row.actions ?? row.H),
    gain: Number(row.gain_pct ?? row.gain_percent ?? row.gain),
    low: Number(row.ci_low_pct ?? row.ci_low_percent ?? row.ci_low ?? row.lower),
    high: Number(row.ci_high_pct ?? row.ci_high_percent ?? row.ci_high ?? row.upper),
    n: Number(row.n ?? row.n_test ?? row.eligible),
    modelError: Number(row.state_plus_z_error_mm),
    baselineError: Number(row.state_only_error_mm),
  })).sort((a, b) => a.horizon - b.horizon);
}
async function loadHorizonChart() {
  const status = document.querySelector('#data-status');
  try {
    const response = await fetch('assets/can-horizons.json');
    if (!response.ok) throw new Error('Data unavailable');
    const rows = normalizeRows(await response.json());
    if (rows.length !== 8 || rows.some(row => Object.values(row).some(value => !Number.isFinite(value)) || row.low > row.gain || row.high < row.gain)) throw new Error('Invalid horizon data');
    const container = document.querySelector('#horizon-chart');
    const svg = svgElement('svg', { viewBox:'0 0 720 325', 'aria-hidden':'true' });
    const left = 45, right = 695, top = 23, bottom = 278;
    const min = Math.floor(Math.min(-50, ...rows.map(row => row.low)) / 20) * 20;
    const max = Math.ceil(Math.max(80, ...rows.map(row => row.high)) / 20) * 20;
    const x = index => left + (rows[index].horizon - rows[0].horizon) * (right - left) / (rows[rows.length - 1].horizon - rows[0].horizon);
    const y = value => bottom - (value - min) / (max - min) * (bottom - top);
    for (let value = min; value <= max; value += 20) {
      svg.append(svgElement('line', {x1:left,y1:y(value),x2:right,y2:y(value),stroke:value === 0 ? '#a5b5bc' : '#344752','stroke-width':value === 0 ? 1.4 : .7,'stroke-dasharray':value === 0 ? '4 4' : 'none'}));
      svg.append(svgElement('text', {x:left-12,y:y(value)+4,fill:'#9fb0b9','font-size':11,'text-anchor':'end','font-family':'Consolas, monospace'}, `${value}`));
    }
    const marker = svgElement('line',{x1:0,y1:top-7,x2:0,y2:bottom+5,stroke:'#c3d0d5','stroke-width':.8,'stroke-dasharray':'2 5',opacity:.4});svg.append(marker);
    const pointGroups = rows.map((row,index) => {
      const group=svgElement('g',{'class':'chart-point','data-index':index});
      const color=row.horizon===100?'#e6a18a':'#91b4c6';
      group.append(svgElement('line',{x1:x(index),y1:y(row.low),x2:x(index),y2:y(row.high),stroke:color,'stroke-width':1.6}));
      [row.low,row.high].forEach(value=>group.append(svgElement('line',{x1:x(index)-5,y1:y(value),x2:x(index)+5,y2:y(value),stroke:color,'stroke-width':1.4})));
      group.append(svgElement('circle',{cx:x(index),cy:y(row.gain),r:15,fill:'transparent','class':'point-halo'}));
      group.append(row.horizon===100?svgElement('path',{d:`M${x(index)} ${y(row.gain)-7}l7 7-7 7-7-7Z`,fill:color}):svgElement('circle',{cx:x(index),cy:y(row.gain),r:5,fill:color}));
      svg.append(group);
      svg.append(svgElement('text',{x:x(index),y:bottom+25,fill:'#c5d0d5','font-size':11,'text-anchor':'middle','font-family':'Consolas, monospace'},row.horizon));
      group.addEventListener('click',()=>select(index));
      return group;
    });
    container.replaceChildren(svg);
    container.setAttribute('aria-label','Can forecast gains at eight separately fitted action horizons. Use the buttons below to read exact estimates and confidence intervals.');
    const options=document.querySelector('.horizon-options');
    const buttons=rows.map((row,index)=>{
      const button=document.createElement('button');button.type='button';button.textContent=row.horizon;button.setAttribute('aria-label',`Show ${row.horizon}-action forecast result`);button.addEventListener('click',()=>select(index));options.append(button);return button;
    });
    function fmt(number){return number.toFixed(3);}
    function select(index){
      const row=rows[index];
      marker.setAttribute('x1',x(index));marker.setAttribute('x2',x(index));
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      pointGroups.forEach((group,i)=>{group.querySelector('.point-halo').setAttribute('stroke',i===index?'#e6a18a':'none');group.querySelector('.point-halo').setAttribute('stroke-width','1');});
      document.querySelector('#selected-horizon').textContent=row.horizon;
      document.querySelector('#primary-tag').hidden=row.horizon!==100;
      const gain=document.querySelector('#gain-number');gain.replaceChildren(document.createTextNode(`${row.gain>=0?'+':'−'}${fmt(Math.abs(row.gain))}`));const percent=document.createElement('span');percent.textContent='%';gain.append(percent);gain.classList.toggle('negative',row.gain<0);
      document.querySelector('#gain-meaning').textContent='relative reduction in median path error';
      document.querySelector('#gain-ci').textContent=`${fmt(row.low)} to ${fmt(row.high)}%`;
      document.querySelector('#gain-n').textContent=`${row.n} / 512`;
      document.querySelector('#gain-model').textContent=`${fmt(row.modelError)} mm`;
      document.querySelector('#gain-baseline').textContent=`${fmt(row.baselineError)} mm`;
      document.querySelector('#gain-interpretation').textContent=row.horizon===100?'At 100 actions, noise adds useful information beyond the initial state for this locked test.':row.high<0?'At this horizon, the tested linear specification underperforms state-only. This does not prove that physical noise effects disappear.':row.low<=0?'This pointwise interval includes zero. The estimate alone does not establish a forecast advantage at this horizon.':'The tested linear specification improves this early-path forecast. This is a horizon-specific result, not a universal noise map.';
    }
    select(rows.findIndex(row=>row.horizon===100));status.textContent='';
  } catch (error) {
    status.textContent='The interactive data could not be loaded. The verified action-100 result remains shown; see the paper for the full horizon analysis.';
    document.querySelector('#horizon-chart').setAttribute('aria-label','Interactive data unavailable. Verified action-100 result is shown alongside.');
  }
}
loadHorizonChart();

const themeToggle = document.getElementById('theme-toggle');
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
}
let preferred = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try { preferred = localStorage.getItem('dov-theme') || preferred; } catch {}
applyTheme(preferred);
themeToggle.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('dov-theme', next); } catch {}
});
