/* The hidden puzzle on the 404 page: drag the balls of yarn until no two
   threads cross. Loaded by sections/main-404 only once the big ball has been
   tapped three times. */
(function () {
  var KEY = 'jvli:untangle-best';
  var R = 17, MAROON = '#6b1f22', DARK = '#451517', GOLD = '#d6a84c';

  function side(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }

  function cross(a, b, c, d) {
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }

  function distance(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
  }

  // A puzzle that can always be solved: threads are first laid between points
  // without crossing, and only then are the points shuffled round a ring.
  function make(count) {
    var points = [];
    while (points.length < count) {
      var p = { x: Math.random(), y: Math.random() };
      if (points.every(function (q) { return Math.hypot(p.x - q.x, p.y - q.y) > 0.5 / Math.sqrt(count); })) points.push(p);
    }
    var pairs = [];
    for (var i = 0; i < count; i++) {
      for (var j = i + 1; j < count; j++) pairs.push([i, j]);
    }
    function length(e) { return Math.hypot(points[e[0]].x - points[e[1]].x, points[e[0]].y - points[e[1]].y); }
    pairs.sort(function (a, b) { return length(a) - length(b); });

    var flat = pairs.reduce(function (kept, e) {
      var clear = kept.every(function (k) { return !cross(points[e[0]], points[e[1]], points[k[0]], points[k[1]]); }) &&
        points.every(function (q, n) { return n === e[0] || n === e[1] || distance(q, points[e[0]], points[e[1]]) > 0.06; });
      if (clear) kept.push(e);
      return kept;
    }, []);

    // Keep enough to join every ball, then a few more.
    var group = points.map(function (_, n) { return n; });
    function find(n) { while (group[n] !== n) n = group[n]; return n; }
    var threads = [], spare = [];
    flat.forEach(function (e) {
      var a = find(e[0]), b = find(e[1]);
      if (a === b) { spare.push(e); return; }
      group[a] = b;
      threads.push(e);
    });
    spare.sort(function () { return Math.random() - 0.5; });
    return { points: points, threads: threads.concat(spare.slice(0, Math.max(0, Math.round(count * 1.6) - threads.length))) };
  }

  window.JvliYarnGame = function (box) {
    var canvas = box.querySelector('canvas');
    var next = box.querySelector('[data-yarn-next]');
    var ctx = canvas.getContext('2d');
    var art = new Image(), strand = new Image();
    art.onload = strand.onload = function () { draw(); };
    art.src = box.getAttribute('data-art');
    strand.src = box.getAttribute('data-strand');

    var W = 640, H = 440, TOP = 56, level = 1, best = 0;
    var web = [], gliding = 0;
    var balls = [], threads = [], tangled = [], crossings = 0, moves = 0, held = -1, won = false;
    try { best = Number(localStorage.getItem(KEY)) || 0; } catch (e) {}

    // Balls are kept as fractions of the board, so it can be resized.
    function at(n) {
      return { x: R + 6 + balls[n].x * (W - 2 * R - 12), y: TOP + R + balls[n].y * (H - TOP - 2 * R - 8) };
    }

    function check() {
      var places = balls.map(function (_, n) { return at(n); });
      tangled = threads.map(function () { return false; });
      crossings = 0;
      threads.forEach(function (a, i) {
        threads.forEach(function (b, j) {
          if (j <= i || a[0] === b[0] || a[0] === b[1] || a[1] === b[0] || a[1] === b[1]) return;
          if (cross(places[a[0]], places[a[1]], places[b[0]], places[b[1]])) {
            tangled[i] = tangled[j] = true;
            crossings++;
          }
        });
        // A thread running under another ball is still caught on it.
        places.forEach(function (p, n) {
          if (n !== a[0] && n !== a[1] && distance(p, places[a[0]], places[a[1]]) < R * 0.8) {
            tangled[i] = true;
            crossings++;
          }
        });
      });
    }

    /* A tidy way of drawing the same threads, for when the puzzle is solved:
       starting from the drawing it was made from, balls are nudged apart while
       nothing crosses, until threads and balls have room between them. */
    function tidy() {
      var low = { x: R + 6, y: TOP + R }, wide = W - 2 * R - 12, tall = H - TOP - 2 * R - 8;
      var spots = web.map(function (p) { return { x: low.x + p.x * wide, y: low.y + p.y * tall }; });
      var room = Math.sqrt(wide * tall / spots.length);

      function crossed() {
        return threads.some(function (a, i) {
          return threads.some(function (b, j) {
            return j > i && a[0] !== b[0] && a[0] !== b[1] && a[1] !== b[0] && a[1] !== b[1] &&
              cross(spots[a[0]], spots[a[1]], spots[b[0]], spots[b[1]]);
          });
        });
      }

      // How cramped the drawing is: lower is tidier.
      function cramped() {
        var total = 0;
        spots.forEach(function (p, n) {
          spots.forEach(function (q, m) {
            if (m > n) total += Math.pow(room / (Math.hypot(p.x - q.x, p.y - q.y) + 1), 2);
          });
          var angles = [];
          threads.forEach(function (t) {
            if (t[0] === n || t[1] === n) {
              var other = spots[t[0] === n ? t[1] : t[0]];
              angles.push(Math.atan2(other.y - p.y, other.x - p.x));
            } else {
              total += Math.pow(room * 0.6 / (distance(p, spots[t[0]], spots[t[1]]) + 1), 2);
            }
          });
          angles.sort(function (a, b) { return a - b; });
          for (var i = 1; i < angles.length; i++) total += Math.pow(0.5 / (angles[i] - angles[i - 1] + 0.05), 2);
        });
        return total;
      }

      var now = cramped(), tries = 4000;
      for (var k = 0; k < tries; k++) {
        var n = Math.floor(Math.random() * spots.length), was = spots[n];
        var step = 4 + 60 * (1 - k / tries);
        spots[n] = {
          x: Math.max(low.x, Math.min(low.x + wide, was.x + (Math.random() - 0.5) * step)),
          y: Math.max(low.y, Math.min(low.y + tall, was.y + (Math.random() - 0.5) * step))
        };
        var then = crossed() ? Infinity : cramped();
        if (then < now) now = then;
        else spots[n] = was;
      }
      return spots.map(function (p) { return { x: (p.x - low.x) / wide, y: (p.y - low.y) / tall }; });
    }

    function glide(to) {
      var from = balls.map(function (b) { return { x: b.x, y: b.y }; });
      var mine = ++gliding, start = performance.now();
      function move(now) {
        if (mine !== gliding) return;
        var t = Math.min(1, (now - start) / 900), eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        from.forEach(function (p, n) {
          balls[n] = { x: p.x + (to[n].x - p.x) * eased, y: p.y + (to[n].y - p.y) * eased };
        });
        draw();
        if (t < 1) requestAnimationFrame(move);
        else next.hidden = false;
      }
      requestAnimationFrame(move);
    }

    function deal() {
      gliding++;
      var count = Math.min(16, 4 + level * 2);
      // Deal again in the rare case the ring comes out already untangled.
      do {
        var made = make(count);
        threads = made.threads;
        web = made.points;
        var order = [];
        for (var i = 0; i < count; i++) order.push(i);
        order.sort(function () { return Math.random() - 0.5; });
        balls = order.map(function (slot) {
          var turn = slot / count * Math.PI * 2;
          return { x: 0.5 + Math.cos(turn) * 0.46, y: 0.5 + Math.sin(turn) * 0.46 };
        });
        check();
      } while (!crossings);
      moves = 0;
      held = -1;
      won = false;
      next.hidden = true;
      draw();
    }

    function size() {
      W = canvas.parentNode.clientWidth;
      H = Math.round(Math.max(360, Math.min(460, W * 0.75)));
      var dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (balls.length) { check(); draw(); }
    }

    function thread(a, b, free) {
      var length = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      // A gold glow marks a thread that is already free.
      if (free) {
        ctx.fillStyle = 'rgba(214, 168, 76, 0.55)';
        ctx.fillRect(0, -7, length, 14);
      }
      if (strand.complete && strand.width) {
        var h = strand.height * 0.55, w = strand.width * 0.55;
        ctx.beginPath();
        ctx.rect(0, -h, length, h * 2);
        ctx.clip();
        for (var x = 0; x < length; x += w) ctx.drawImage(strand, x, -h / 2, w + 0.5, h);
      } else {
        ctx.fillStyle = MAROON;
        ctx.fillRect(0, -2.5, length, 5);
      }
      ctx.restore();
    }

    function ball(p, lifted) {
      var r = lifted ? R * 1.18 : R;
      ctx.save();
      ctx.shadowColor = 'rgba(70, 40, 22, 0.4)';
      ctx.shadowBlur = lifted ? 12 : 4;
      ctx.shadowOffsetY = lifted ? 7 : 2;
      ctx.fillStyle = MAROON;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (art.complete && art.width) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.clip();
        // The ball sits at (640, 280), radius 185, in the 404 drawing.
        ctx.drawImage(art, 455, 95, 370, 370, p.x - r, p.y - r, r * 2, r * 2);
        ctx.restore();
      }
    }

    function words(text, x, y, font, colour, align) {
      ctx.font = font;
      ctx.fillStyle = colour;
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      threads.forEach(function (t, i) { thread(at(t[0]), at(t[1]), !tangled[i]); });
      balls.forEach(function (_, n) { if (n !== held) ball(at(n)); });
      if (held >= 0) ball(at(held), true);
      var small = '500 14px Jost, sans-serif';
      words('Tangle ' + level + (best ? '  ·  best ' + best : ''), 4, 18, small, DARK, 'left');
      words(moves + (moves === 1 ? ' move' : ' moves'), W - 4, 18, small, DARK, 'right');
      if (won) words('Untangled!', W / 2, 40, '28px Newsreader, serif', MAROON, 'center');
    }

    function point(event) {
      var rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function clamp(v) { return Math.max(0, Math.min(1, v)); }

    var from;
    canvas.addEventListener('pointerdown', function (event) {
      if (won || held >= 0) return;
      var p = point(event), near = R * 1.7;
      balls.forEach(function (_, n) {
        var q = at(n), d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < near) { near = d; held = n; }
      });
      if (held < 0) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      from = { x: balls[held].x, y: balls[held].y };
      draw();
    });

    canvas.addEventListener('pointermove', function (event) {
      if (held < 0) return;
      var p = point(event);
      balls[held] = { x: clamp((p.x - R - 6) / (W - 2 * R - 12)), y: clamp((p.y - TOP - R) / (H - TOP - 2 * R - 8)) };
      check();
      draw();
    });

    function drop() {
      if (held < 0) return;
      if (Math.hypot(balls[held].x - from.x, balls[held].y - from.y) > 0.01) moves++;
      held = -1;
      check();
      if (!crossings) {
        won = true;
        if (level > best) {
          best = level;
          try { localStorage.setItem(KEY, best); } catch (e) {}
        }
        draw();
        glide(tidy());
        return;
      }
      draw();
    }
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);
    next.addEventListener('click', function () { level++; deal(); });
    window.addEventListener('resize', size);

    box.hidden = false;
    size();
    deal();
  };
})();
