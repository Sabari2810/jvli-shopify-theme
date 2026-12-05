/* About us 2: the founders band and "That's JVLI." come up as they scroll
   into view, and a gold thread along the top fills as you read. Plain
   scripts, no libraries; skipped for people who prefer reduced motion. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var items = document.querySelectorAll('.jvli-about .jvli-about__team, .jvli-about .jvli-about__closing');
  if (items.length && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }
    );
    items.forEach(function (item) {
      item.classList.add('jvli-reveal');
      observer.observe(item);
    });
  }

  var bar = document.querySelector('.jvli-about__progress');
  if (bar) {
    var ticking = false;
    var update = function () {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.pageYOffset / max)) : 0;
      bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    };
    var request = function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();
  }
})();
