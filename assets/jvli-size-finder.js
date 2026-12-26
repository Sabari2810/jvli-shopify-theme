/* JVLI size finder (sections/jvli-size-finder): reads the size chart table
   on the page, takes the customer's measurements and suggests the smallest
   size that fits every measurement. Relaxed fit goes one size up. */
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
    var inputs = root.querySelectorAll('[data-sf-input]');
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

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var vals = Array.prototype.map.call(inputs, function (i) { return num(i.value); });
      var given = vals.filter(function (v) { return !isNaN(v); });
      if (!given.length) {
        rows.forEach(function (r) { r.tr.classList.remove('is-match'); });
        answer.hidden = true;
        placeholder.hidden = false;
        placeholder.textContent = 'Add at least one measurement to see your size.';
        return;
      }
      var relaxed = form.querySelector('[data-sf-fit]:checked').value === '1';

      /* For each measurement, the smallest size that holds it. The size that
         fits the whole body is the largest of those. */
      var idx = 0, over = false, driver = -1;
      vals.forEach(function (v, m) {
        if (isNaN(v)) return;
        var found = -1;
        for (var i = 0; i < rows.length; i++) {
          if (!isNaN(rows[i].vals[m]) && rows[i].vals[m] >= v - 0.25) { found = i; break; }
        }
        if (found === -1) { over = true; found = rows.length - 1; }
        if (found >= idx) { idx = found; driver = m; }
      });

      if (over) {
        var last = rows[rows.length - 1];
        show('Made to measure', 'Your measurements are beyond our standard sizes (up to ' + last.size + '). Message us and we will make it to fit you.', null);
        return;
      }

      var pick = idx, why;
      var name = heads[driver] || 'measurement';
      why = 'Your ' + name + ' sets this size.';
      var sizes = vals.map(function (v, m) {
        if (isNaN(v)) return -1;
        for (var i = 0; i < rows.length; i++) { if (rows[i].vals[m] >= v - 0.25) return i; }
        return rows.length - 1;
      }).filter(function (x) { return x >= 0; });
      var spread = Math.max.apply(null, sizes) - Math.min.apply(null, sizes);
      if (spread > 0) why += ' Your measurements fall across more than one size, so we went with the larger.';
      if (given.length < inputs.length) why += ' Add the rest of your measurements for a closer fit.';
      if (relaxed) {
        if (pick < rows.length - 1) { pick += 1; why += ' One size up for a relaxed fit.'; }
        else { why += ' This is our largest size, so it is already the roomiest.'; }
      }
      show(rows[pick].size, why, rows[pick]);
    });
  }

  function boot() {
    document.querySelectorAll('[data-jvli-size-finder]').forEach(init);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
