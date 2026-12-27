/* JVLI size finder (sections/jvli-size-finder): estimates the chest from the
   customer's height and weight, then suggests the smallest size in the chart
   on the page that holds it. */
(function () {
  if (window.JvliSizeFinder) return;
  window.JvliSizeFinder = true;

  function num(v) {
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) && n > 0 ? n : NaN;
  }

  function init(root) {
    var form = root.querySelector('[data-sf-form]');
    var rows = Array.prototype.map.call(root.querySelectorAll('[data-sf-row]'), function (tr) {
      var c = Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); });
      return { size: c[0], vals: c.slice(1).map(num), tr: tr };
    });
    var heads = Array.prototype.map.call(root.querySelectorAll('[data-sf-table] th'), function (th) {
      return th.textContent.trim().toLowerCase();
    }).slice(1);
    var chest = Math.max(0, heads.findIndex(function (h) { return h === 'chest' || h === 'bust'; }));
    var feet = root.querySelector('[data-sf-ft]');
    var inches = root.querySelector('[data-sf-in]');
    var kilos = root.querySelector('[data-sf-kg]');
    var placeholder = root.querySelector('[data-sf-placeholder]');
    var answer = root.querySelector('[data-sf-answer]');
    var sizeEl = root.querySelector('[data-sf-size]');
    var whyEl = root.querySelector('[data-sf-why]');
    if (!form || !rows.length) return;

    function show(size, why, row) {
      rows.forEach(function (r) { r.tr.classList.toggle('is-match', r === row); });
      sizeEl.textContent = size;
      whyEl.textContent = why;
      placeholder.hidden = true;
      answer.hidden = false;
    }

    function ask(message) {
      rows.forEach(function (r) { r.tr.classList.remove('is-match'); });
      answer.hidden = true;
      placeholder.hidden = false;
      placeholder.textContent = message;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ft = num(feet.value);
      var extra = inches.value.trim() === '' ? 0 : Number(inches.value);
      var kg = num(kilos.value);
      if (!(ft >= 4 && ft <= 6 && ft % 1 === 0 && extra >= 0 && extra < 12)) return ask('Enter your height in feet and inches, like 5 and 3.');
      if (!(kg >= 30 && kg <= 180)) return ask('Enter your weight in kg.');

      /* A rule of thumb: a 34 in chest at 50 kg and 160 cm, an inch more for
         every 4 kg, and a little less for the same weight on a taller body. */
      var cm = (ft * 12 + extra) * 2.54;
      var estimate = 34 + (kg - 50) * 0.25 - (cm - 160) * 0.08;
      var match = rows.filter(function (r) { return r.vals[chest] >= estimate - 0.25; })[0];
      if (!match) {
        show('Made to measure', 'This is beyond our standard sizes (up to ' + rows[rows.length - 1].size + '). Message us and we will make it to fit you.', null);
        return;
      }
      show(match.size, 'An estimate from your height and weight. If you like a relaxed fit, take one size up.', match);
    });
  }

  function boot() {
    document.querySelectorAll('[data-jvli-size-finder]').forEach(init);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
