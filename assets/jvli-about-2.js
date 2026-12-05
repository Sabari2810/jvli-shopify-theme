/* About us 2: the founders band and "That's JVLI." come up as they scroll
   into view, and a gold thread along the top fills as you read. Plain
   scripts, no libraries; skipped for people who prefer reduced motion. */
(function () {
  'use strict';

  /* The three dots: hover, focus or tap shows a line to that person and their name. */
  var founders = document.querySelector('[data-jvli-founders]');
  if (founders) {
    var people = founders.querySelectorAll('[data-jvli-person]');
    var show = function (person) {
      people.forEach(function (other) {
        var on = other === person;
        other.classList.toggle('is-on', on);
        other.querySelector('.jvli-about__dot').setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      founders.classList.toggle('is-paused', !!person);
      founders.classList.toggle('is-open', !!person);
    };
    var canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
    people.forEach(function (person) {
      var dot = person.querySelector('.jvli-about__dot');
      // Mouse: hover. Keyboard: focus. Touch: tap to open, tap again to close.
      dot.addEventListener('mouseenter', function () { if (canHover) show(person); });
      dot.addEventListener('focus', function () { if (dot.matches(':focus-visible')) show(person); });
      dot.addEventListener('blur', function () { if (dot.matches(':focus-visible')) show(null); });
      dot.addEventListener('click', function (event) {
        event.preventDefault();
        if (canHover) show(person);
        else show(person.classList.contains('is-on') ? null : person);
      });
    });
    founders.addEventListener('mouseleave', function () { if (canHover) show(null); });
    document.addEventListener('click', function (event) {
      if (!founders.contains(event.target)) show(null);
    });
  }

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var items = document.querySelectorAll('.jvli-about .jvli-about__founders, .jvli-about .jvli-about__closing');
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
