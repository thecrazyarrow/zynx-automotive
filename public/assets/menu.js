/* The phone menu. A real <dialog>, so Escape, focus and the page behind are handled by the browser. */
(function () {
  'use strict';
  var menu = document.querySelector('.menu'), open = document.querySelector('.menu-open');
  if (!menu || !menu.showModal) return;
  open.addEventListener('click', function () { menu.showModal(); });
  menu.addEventListener('click', function (e) { if (e.target === menu || e.target.closest('a, .menu-close')) menu.close(); });
  /* the screen got wide enough for the normal links: the menu is no longer needed */
  window.addEventListener('resize', function () { if (menu.open && !open.offsetWidth) menu.close(); });
})();
