(function () {
  'use strict';

  const reset = document.getElementById('reset-consent');
  if (reset) reset.addEventListener('click', function () { window.App.resetConsent(); });

  const menu = document.querySelector('.menu-cards');
  if (!menu) return;

  menu.querySelectorAll('.menu-card').forEach(function (card) {
    function setHovered(event) {
      if (event.pointerType === 'touch') return;
      card.classList.toggle('is-pointer-hovered', event.type === 'pointerenter');
    }

    card.addEventListener('pointerenter', setHovered);
    card.addEventListener('pointerleave', setHovered);

    card.addEventListener('click', function () {
      if (window.App && window.App.track) {
        window.App.track('subject_open', { subject: card.dataset.subject });
      }
    });
  });
})();
