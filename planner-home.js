(function () {
  'use strict';
  function openLegacyPlan() {
    const hash = window.location.hash;
    if (hash.startsWith('#day-plan=') || hash === '#saturday-plan') {
      window.location.replace('/day-plan' + hash);
    }
  }
  openLegacyPlan();
  window.addEventListener('hashchange', openLegacyPlan);
  try {
    const saved = JSON.parse(localStorage.getItem('healthTravelsDayPlan.v1') || 'null');
    if (saved?.version === 1) document.getElementById('saved-day-plan').hidden = false;
  } catch (_) { /* The finder remains available when storage is blocked. */ }
}());
