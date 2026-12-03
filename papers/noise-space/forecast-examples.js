const forecastGallery = document.querySelector('#forecast-examples');
async function enableForecastGallery() {
  const response = await fetch('assets/forecast-frames/examples.json');
  if (!response.ok) throw new Error('Forecast measurements unavailable');
  const examples = await response.json();
  const task = forecastGallery.querySelector('[name="example-task"]');
  const draw = forecastGallery.querySelector('[name="example-draw"]');
  const scrub = forecastGallery.querySelector('[type="range"]');
  const image = forecastGallery.querySelector('.forecast-sheet');
  const poster = forecastGallery.querySelector('.forecast-poster');
  const frameLabel = forecastGallery.querySelector('.frame-label');
  const errorLabel = forecastGallery.querySelector('.frame-error');
  let current;
  let request = 0;

  function renderAction() {
    const action = Number(scrub.value);
    image.style.left = -100 * (action % 7) + '%';
    image.style.top = -100 * Math.floor(action / 7) + '%';
    frameLabel.textContent = action === 0 ? 'Before motion' : 'Action ' + action + ' of 20';
    errorLabel.textContent = action === 0 ? 'Both forecasts are visible before the first action.' :
      '3D position error at this action: ' + current.forecast[action - 1].toFixed(1) +
      ' mm with noise, ' + current.baseline[action - 1].toFixed(1) + ' mm with the mean path.';
    image.alt = 'Recorded arm and projected hand paths, task ' + (current.task + 1) +
      ', noise draw ' + (current.noise + 1) + ', action ' + action + '.';
  }

  async function selectExample() {
    const generation = ++request;
    current = examples.find(example => example.task === Number(task.value) && example.noise === Number(draw.value));
    const url = 'assets/forecast-frames/' + current.episode + '.webp';
    image.hidden = true;
    poster.hidden = true;
    scrub.disabled = true;
    errorLabel.textContent = 'Loading recorded frames…';
    try {
      image.src = url;
      await image.decode();
      if (generation !== request) return;
      image.hidden = false;
      scrub.disabled = false;
      renderAction();
    } catch {
      if (generation !== request) return;
      poster.hidden = false;
      frameLabel.textContent = 'Still image';
      errorLabel.textContent = 'The selected recording could not load. The still shows the first scene and noise draw after 20 actions.';
    }
  }

  task.addEventListener('change', selectExample);
  draw.addEventListener('change', selectExample);
  scrub.addEventListener('input', renderAction);
  if (!('IntersectionObserver' in window)) {
    await selectExample();
    return;
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      if (!request) selectExample();
    }
  }, {rootMargin:'200px'});
  observer.observe(forecastGallery);
}
enableForecastGallery().catch(() => {
  forecastGallery.querySelector('.frame-error').textContent = 'Interactive examples are unavailable. The still shows the first recorded example after 20 actions.';
});
