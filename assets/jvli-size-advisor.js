/* The "Find your size" pop-up on the product page (snippets/jvli-size-advisor):
   height and weight in, the smallest size in the chart that holds the
   estimated chest out. Choosing it selects the size on the page. */
(function () {
  if (window.JvliSizeAdvisor) return;
  window.JvliSizeAdvisor = true;

  var KEY = 'jvli:fit';
  var SIZE_INPUTS = '[data-jvli-property="Size"] input, [data-option-name="Size" i] input, [data-option-name="Sizes" i] input';

  function all(root, selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  function init(dialog) {
    var section = dialog.closest('[data-jvli-product]');
    if (!section || !dialog.showModal || dialog.jvliReady) return;
    dialog.jvliReady = true;

    var one = function (s) { return dialog.querySelector(s); };
    var rows = all(dialog, '[data-sa-row]').map(function (tr) {
      return { size: tr.cells[0].textContent.trim(), chest: 0, tr: tr };
    });
    var heads = all(dialog, '.jvli-advisor__chart th').map(function (th) { return th.textContent.trim().toLowerCase(); });
    var chestColumn = Math.max(1, heads.findIndex(function (h) { return h === 'chest' || h === 'bust'; }));
    rows.forEach(function (r) { r.chest = parseFloat(r.tr.cells[chestColumn].textContent); });

    var ranges = { height: one('[data-sa-range="height"]'), weight: one('[data-sa-range="weight"]') };
    var units = { height: 'cm', weight: 'kg' };
    var chosen = '';

    function save() {
      try {
        localStorage.setItem(KEY, JSON.stringify({ height: ranges.height.value, weight: ranges.weight.value, units: units }));
      } catch (e) {}
    }

    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved) {
        ranges.height.value = saved.height;
        ranges.weight.value = saved.weight;
        units = { height: saved.units.height, weight: saved.units.weight };
      }
    } catch (e) {}

    function text(name) {
      var v = Number(ranges[name].value);
      if (units[name] === 'ft') {
        var inches = Math.round(v / 2.54);
        return Math.floor(inches / 12) + ' ft ' + (inches % 12) + ' in';
      }
      if (units[name] === 'lb') return Math.round(v * 2.2046) + ' lb';
      return v + ' ' + units[name];
    }

    function draw() {
      ['height', 'weight'].forEach(function (name) {
        one('[data-sa-value="' + name + '"]').textContent = text(name);
        ranges[name].setAttribute('aria-valuetext', text(name));
        all(dialog, '[data-sa-unit="' + name + '"]').forEach(function (button) {
          button.setAttribute('aria-pressed', button.value === units[name]);
        });
      });
    }

    /* A rule of thumb: a 34 in chest at 50 kg and 160 cm, an inch more for
       every 4 kg, and a little less for the same weight on a taller body. */
    function recommended() {
      var estimate = 34 + (ranges.weight.value - 50) * 0.25 - (ranges.height.value - 160) * 0.08;
      return rows.filter(function (r) { return r.chest >= estimate - 0.25; })[0] || null;
    }

    function inputFor(size) {
      return all(section, SIZE_INPUTS).filter(function (i) {
        return i.value.trim().toUpperCase() === size.toUpperCase();
      })[0];
    }

    function soldOut(input) {
      return input.disabled || input.closest('label').classList.contains('is-unavailable');
    }

    function pick(size) {
      chosen = size;
      var input = inputFor(size);
      var can = !!input && !soldOut(input);
      one('[data-sa-size]').textContent = size;
      rows.forEach(function (r) { r.tr.classList.toggle('is-match', r.size === size); });
      all(dialog, '[data-sa-sizes] button').forEach(function (b) { b.setAttribute('aria-pressed', b.value === size); });
      var add = one('[data-sa-add]');
      add.disabled = !can;
      add.textContent = can ? 'Add size ' + size + ' to bag' : input ? 'Size ' + size + ' is sold out' : 'Size ' + size + ' is not made in this';
      var select = one('[data-sa-select]');
      select.hidden = !can;
      select.textContent = 'Select ' + size + ' on page';
    }

    function result() {
      var match = recommended();
      var sizes = one('[data-sa-sizes]');
      sizes.textContent = '';
      one('[data-sa-ask]').hidden = true;
      one('[data-sa-result]').hidden = false;
      ['[data-sa-size]', '[data-sa-add]', '[data-sa-select]'].forEach(function (s) { one(s).hidden = !match; });
      rows.forEach(function (r) { r.tr.classList.remove('is-match'); });
      if (!match) {
        one('[data-sa-headline]').textContent = 'Let’s make it to measure';
        one('[data-sa-why]').textContent = 'This is beyond our sizes, which go up to ' + rows[rows.length - 1].size + '. Message us and we will make it to fit you.';
        return;
      }
      one('[data-sa-headline]').textContent = match.size + ' is your size';
      one('[data-sa-why]').textContent = 'An estimate from your height and weight. If you like a relaxed fit, take one size up.';
      rows.forEach(function (r) {
        var input = inputFor(r.size);
        if (!input) return;
        var button = document.createElement('button');
        button.type = 'button';
        button.value = button.textContent = r.size;
        if (soldOut(input)) button.className = 'is-sold-out';
        sizes.appendChild(button);
      });
      pick(match.size);
    }

    function ask() {
      one('[data-sa-result]').hidden = true;
      one('[data-sa-ask]').hidden = false;
      rows.forEach(function (r) { r.tr.classList.remove('is-match'); });
      draw();
    }

    // The link also leads to the Find your size page, for when this can't open.
    section.addEventListener('click', function (event) {
      var opener = event.target.closest('[data-jvli-advisor-open]');
      if (!opener) return;
      event.preventDefault();
      ask();
      dialog.showModal();
    });

    dialog.addEventListener('input', draw);
    dialog.addEventListener('change', save);
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) { dialog.close(); return; }
      var b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-sa-close')) dialog.close();
      else if (b.hasAttribute('data-sa-unit')) { units[b.getAttribute('data-sa-unit')] = b.value; draw(); save(); }
      else if (b.hasAttribute('data-sa-step')) {
        var range = ranges[b.getAttribute('data-sa-step')];
        range.value = Number(range.value) + Number(b.value);
        draw();
        save();
      }
      else if (b.hasAttribute('data-sa-show')) { save(); result(); }
      else if (b.hasAttribute('data-sa-edit')) ask();
      else if (b.parentNode.hasAttribute('data-sa-sizes')) pick(b.value);
      else if (b.hasAttribute('data-sa-add') || b.hasAttribute('data-sa-select')) {
        var input = inputFor(chosen);
        if (!input) return;
        dialog.close();
        input.click();
        var add = section.querySelector('[data-jvli-add-button]');
        if (b.hasAttribute('data-sa-add') && add) add.click();
      }
    });

    draw();
  }

  function boot() {
    all(document, '[data-jvli-advisor]').forEach(init);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  document.addEventListener('shopify:section:load', boot);
})();
