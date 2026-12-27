/* The hidden game on the 404 page: a ball of yarn rolls along its own thread
   and jumps what is in the way. Loaded by sections/main-404 only once the ball
   has been tapped three times. */
(function () {
  var H = 260, GROUND = 214, BALL_X = 96, R = 28;
  var GRAVITY = 2200, JUMP = 700, KEY = 'jvli:yarn-best';
  var MAROON = '#6b1f22', DARK = '#451517', GOLD = '#b8893f', CREAM = '#f3e9d6';

  window.JvliYarnGame = function (box) {
    var canvas = box.querySelector('canvas');
    var again = box.querySelector('[data-yarn-again]');
    var ctx = canvas.getContext('2d');
    var art = new Image(), strand = new Image();
    art.src = box.getAttribute('data-art');
    strand.src = box.getAttribute('data-strand');

    var width = 640, scale = 1, state, last = 0, best = 0;
    try { best = Number(localStorage.getItem(KEY)) || 0; } catch (e) {}

    function size() {
      var shown = canvas.parentNode.clientWidth;
      // Narrow screens see the same stretch of road, only smaller.
      width = Math.max(480, shown);
      scale = shown / width;
      var dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(shown * dpr);
      canvas.height = Math.round(H * scale * dpr);
      canvas.style.height = H * scale + 'px';
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    }

    function reset() {
      state = { started: false, over: false, overAt: 0, run: 0, speed: 380, y: 0, vy: 0, things: [], next: width + 120 };
      again.hidden = true;
    }

    function metres() { return Math.floor(state.run / 50); }

    function jump() {
      if (state.over) {
        if (performance.now() - state.overAt > 500) { reset(); state.started = true; }
        return;
      }
      state.started = true;
      if (state.y === 0) state.vy = JUMP;
    }

    var KINDS = {
      spool: { w: 30, h: 40 },
      cushion: { w: 44, h: 30 },
      scissors: { w: 34, h: 50 },
      // A kitten's paw from above: stay on the ground and roll under it.
      paw: { w: 36, h: GROUND - 2 * R - 16, high: true }
    };

    function add() {
      var names = ['spool', 'cushion', 'scissors'];
      function any() { return names[Math.floor(Math.random() * names.length)]; }
      function put(name, x) {
        var kind = KINDS[name];
        state.things.push({ name: name, x: x, w: kind.w, h: kind.h, top: kind.high ? 0 : GROUND - kind.h });
        return kind.w;
      }
      var name = metres() > 50 && Math.random() < 0.22 ? 'paw' : any();
      var wide = put(name, width + 20);
      // Now and then two sit together, to be cleared in one jump.
      var extra = 0;
      if (name !== 'paw' && metres() > 60 && Math.random() < 0.25) extra = wide + put(any(), width + 20 + wide) - 30;
      // Some gaps are tight and some long, so the rhythm can't be learnt. The
      // shortest still leaves room to land and jump again.
      var roll = Math.random();
      var seconds = roll < 0.4 ? 0.68 + Math.random() * 0.18 : roll < 0.8 ? 0.9 + Math.random() * 0.4 : 1.4 + Math.random() * 0.6;
      state.next = state.speed * seconds + 40 + extra;
    }

    function hits(t) {
      var cx = BALL_X, cy = GROUND - R - state.y, r = R * 0.8;
      var x = Math.max(t.x + 4, Math.min(cx, t.x + t.w - 4));
      var y = Math.max(t.top, Math.min(cy, t.top + t.h));
      return Math.hypot(cx - x, cy - y) < r;
    }

    function step(dt) {
      if (!state.started || state.over) return;
      state.speed = Math.min(780, state.speed + 12 * dt);
      var move = state.speed * dt;
      state.run += move;
      if (state.y > 0 || state.vy > 0) {
        state.vy -= GRAVITY * dt;
        state.y = Math.max(0, state.y + state.vy * dt);
        if (state.y === 0) state.vy = 0;
      }
      state.next -= move;
      if (state.next <= 0) add();
      state.things.forEach(function (t) { t.x -= move; });
      state.things = state.things.filter(function (t) { return t.x + t.w > -10; });
      if (state.things.some(hits)) {
        state.over = true;
        state.overAt = performance.now();
        if (metres() > best) {
          best = metres();
          try { localStorage.setItem(KEY, best); } catch (e) {}
        }
        again.hidden = false;
      }
    }

    function line(points, colour, thickness) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = thickness;
      ctx.beginPath();
      points.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
      ctx.stroke();
    }

    function oval(x, y, rx, ry, colour) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    var DRAW = {
      spool: function (t) {
        ctx.fillStyle = '#4b4a2e';
        ctx.fillRect(t.x + 5, t.top + 6, t.w - 10, t.h - 12);
        for (var y = t.top + 10; y < t.top + t.h - 8; y += 5) line([[t.x + 5, y + 3], [t.x + t.w - 5, y]], '#77754c', 1.5);
        ctx.fillStyle = '#b08458';
        ctx.fillRect(t.x, t.top, t.w, 7);
        ctx.fillRect(t.x, t.top + t.h - 7, t.w, 7);
      },
      cushion: function (t) {
        var cx = t.x + t.w / 2;
        [[-13, -3], [-2, -13], [11, -6]].forEach(function (p) {
          line([[cx + p[0] * 0.5, t.top + 14], [cx + p[0], t.top + p[1] + 6]], '#7d7a72', 1.5);
          oval(cx + p[0], t.top + p[1] + 6, 3.5, 3.5, GOLD);
        });
        ctx.fillStyle = '#a4434a';
        ctx.beginPath();
        ctx.ellipse(cx, GROUND, t.w / 2, t.h - 6, 0, Math.PI, 0);
        ctx.fill();
        line([[cx, GROUND - t.h + 7], [cx - 9, GROUND - 2]], DARK, 1.2);
        line([[cx, GROUND - t.h + 7], [cx + 9, GROUND - 2]], DARK, 1.2);
      },
      scissors: function (t) {
        // Stood point-up, handles on the thread.
        line([[t.x + 8, t.top], [t.x + t.w - 9, t.top + 36]], '#8d8a84', 5);
        line([[t.x + t.w - 8, t.top], [t.x + 9, t.top + 36]], '#aaa69f', 5);
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 4;
        [t.x + 8, t.x + t.w - 8].forEach(function (x) {
          ctx.beginPath();
          ctx.arc(x, t.top + 42, 7, 0, Math.PI * 2);
          ctx.stroke();
        });
        oval(t.x + t.w / 2, t.top + 24, 2.5, 2.5, DARK);
      },
      paw: function (t) {
        var cx = t.x + t.w / 2, end = t.top + t.h;
        ctx.fillStyle = '#c98f55';
        ctx.fillRect(t.x + 6, 0, t.w - 12, end - 16);
        for (var y = 14; y < end - 30; y += 24) line([[t.x + 7, y], [t.x + t.w - 7, y + 6]], '#a86f3c', 5);
        oval(cx, end - 15, t.w / 2, 15, '#d9a56d');
        [-11, 0, 11].forEach(function (dx) { oval(cx + dx, end - 6, 4, 4.5, '#efc9a0'); });
      }
    };

    function thread() {
      if (!strand.complete || !strand.width) { line([[0, GROUND + 3], [width, GROUND + 3]], MAROON, 5); return; }
      var h = strand.height * 0.6, w = strand.width * 0.6;
      for (var x = -(state.run % w); x < width; x += w) ctx.drawImage(strand, x, GROUND - h / 2 + 3, w + 0.5, h);
    }

    function ball() {
      ctx.save();
      ctx.translate(BALL_X, GROUND - R - state.y);
      ctx.rotate(state.run / R);
      if (art.complete && art.width) {
        // The ball sits at (640, 280), radius 185, in the 404 drawing.
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(art, 455, 95, 370, 370, -R, -R, R * 2, R * 2);
      } else {
        oval(0, 0, R, R, MAROON);
      }
      ctx.restore();
    }

    function words(text, y, font, colour, x, align) {
      ctx.font = font;
      ctx.fillStyle = colour;
      ctx.textAlign = align || 'center';
      ctx.fillText(text, x === undefined ? width / 2 : x, y);
    }

    function draw() {
      ctx.clearRect(0, 0, width, H);
      ctx.lineCap = 'round';
      thread();
      state.things.forEach(function (t) { DRAW[t.name](t); });
      ball();
      words(metres() + ' m' + (best ? '    best ' + best + ' m' : ''), 24, '500 16px Jost, sans-serif', DARK, width - 8, 'right');
      if (!state.started) words('Tap or press space to jump', 90, '24px Newsreader, serif', MAROON);
      if (state.over) {
        words('Your thread got tangled', 80, '30px Newsreader, serif', MAROON);
        words(metres() + ' m unrolled', 108, '500 16px Jost, sans-serif', DARK);
      }
    }

    function frame(now) {
      if (!box.isConnected) return;
      step(Math.min(0.033, (now - last) / 1000 || 0));
      last = now;
      draw();
      requestAnimationFrame(frame);
    }

    document.addEventListener('keydown', function (event) {
      if (event.code !== 'Space' && event.code !== 'ArrowUp') return;
      // Space on a link, button or field elsewhere keeps its usual meaning.
      var on = event.target;
      if (on !== canvas && on.closest && on.closest('a, button, input, select, textarea')) return;
      event.preventDefault();
      if (!event.repeat) jump();
    });
    canvas.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      canvas.focus({ preventScroll: true });
      jump();
    });
    again.addEventListener('click', function () {
      reset();
      state.started = true;
      canvas.focus({ preventScroll: true });
    });
    window.addEventListener('resize', size);

    box.hidden = false;
    size();
    reset();
    canvas.focus({ preventScroll: true });
    requestAnimationFrame(frame);
  };
})();
