// Mobile menu button and spacing tweaks for small screens.
(function () {
  var mq = window.matchMedia('(max-width: 760px)');

  function addMenuButtons() {
    document.querySelectorAll('header').forEach(function (header) {
      var nav = header.querySelector('nav');
      if (!nav || header.querySelector('.m-menu-btn')) return;
      var row = nav.parentElement; // the flex row that holds logo, nav and button
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm-menu-btn';
      btn.setAttribute('aria-label', 'Open menu');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML =
        '<svg class="m-open-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
        '<svg class="m-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      var logo = row.firstElementChild;
      logo.insertAdjacentElement('afterend', btn);
      btn.addEventListener('click', function () {
        var open = header.classList.toggle('m-open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
      nav.addEventListener('click', function (e) {
        if (e.target.closest('a')) header.classList.remove('m-open');
      });
    });
  }

  // Large desktop section padding (96-120px) eats a phone screen; trim it.
  function tightenSpacing() {
    var els = document.querySelectorAll('section, section > div, footer > div, .ed .wrap, .ed > div');
    els.forEach(function (el) {
      el.classList.remove('m-tight', 'm-tight-b');
      if (!mq.matches) return;
      var cs = getComputedStyle(el);
      if (parseFloat(cs.paddingTop) > 72) el.classList.add('m-tight');
      if (parseFloat(cs.paddingBottom) > 72) el.classList.add('m-tight-b');
    });
  }

  function init() {
    addMenuButtons();
    tightenSpacing();
    mq.addEventListener ? mq.addEventListener('change', tightenSpacing) : mq.addListener(tightenSpacing);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
