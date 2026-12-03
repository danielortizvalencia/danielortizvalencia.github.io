for (const figure of document.querySelectorAll('[data-comparison]')) {
  const picker = figure.querySelector('select');
  const groups = Array.from(figure.querySelectorAll('tbody[data-setting]'));

  function showMeasurements() {
    const all = picker.value === 'all';
    for (const group of groups) {
      group.hidden = !all && group.dataset.setting !== picker.value;
    }
    figure.toggleAttribute('data-single', !all);
  }

  picker.addEventListener('change', showMeasurements);
  showMeasurements();
  figure.setAttribute('data-ready', '');
}
