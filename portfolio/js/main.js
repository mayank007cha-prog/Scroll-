/* =====================================================================
   Mayank — portfolio interactions
   One requestAnimationFrame loop. Every module reads layout first and
   writes styles after, so a frame never forces a second layout pass.
   Wheel scrolling is eased (like the reference site), and every animated
   value is eased towards its scroll target with frame-rate-independent
   smoothing, so 60 Hz and 120 Hz screens feel the same.
   ===================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var motion = root.classList.contains('motion');

  var clamp = function (v, lo, hi) {
    lo = lo === undefined ? 0 : lo;
    hi = hi === undefined ? 1 : hi;
    return Math.min(hi, Math.max(lo, v));
  };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smoothstep = function (e0, e1, x) { var t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeIn = function (t) { return t * t * t; };
  var slice = function (list) { return Array.prototype.slice.call(list); };
  var RAD = Math.PI / 180;
  var TAU = Math.PI * 2;

  var vw = root.clientWidth;
  var vh = window.innerHeight;
  var dtScale = 1; // this frame's length in 60 Hz frames

  // Ease `cur` towards `target`. k is the share of the gap closed per 60 Hz frame.
  function approach(cur, target, k, eps) {
    var next = cur + (target - cur) * (1 - Math.pow(1 - k, dtScale));
    return Math.abs(next - target) < (eps || 0.001) ? target : next;
  }

  // 0 when a tall section's top reaches the top of the viewport,
  // 1 when its bottom reaches the bottom of the viewport.
  function stickyProgress(rect) {
    var span = rect.height - vh;
    return span > 0 ? clamp(-rect.top / span) : (rect.top <= 0 ? 1 : 0);
  }

  // Write a style only when it changes.
  function setStyle(el, prop, value) {
    var key = '_s_' + prop;
    if (el[key] !== value) { el.style[prop] = value; el[key] = value; }
  }
  function setVar(el, name, value) {
    var key = '_v_' + name;
    if (el[key] !== value) { el.style.setProperty(name, value); el[key] = value; }
  }
  function blurValue(px) { return px > 0.05 ? 'blur(' + px.toFixed(2) + 'px)' : 'none'; }

  var modules = [];
  // While the black hole runs, the page stands still: no module reads it,
  // and a resize waits until it is over
  var frozen = false, remeasure = false;
  // The modules' clock: it stops while the page is frozen (the black hole)
  var held = 0, heldAt = -1;
  function clock() { return (heldAt >= 0 ? heldAt : performance.now()) - held; }
  var anchors = {}; // id -> function returning a scroll position

  /* ---------------------------------------------------------------------
     Split text into words for the blur reveal (keeps <em> and friends)
     --------------------------------------------------------------------- */
  function splitWords(el) {
    var out = [];
    (function walk(node) {
      slice(node.childNodes).forEach(function (child) {
        if (child.nodeType === 1) { walk(child); return; }
        if (child.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          var span = document.createElement('span');
          span.className = 'w';
          span.textContent = part;
          frag.appendChild(span);
          out.push(span);
        });
        node.replaceChild(frag, child);
      });
    })(el);
    return out;
  }

  /* ---------------------------------------------------------------------
     Eased wheel scrolling (mouse and trackpad; touch stays native)
     --------------------------------------------------------------------- */
  var smooth = (function () {
    var enabled = motion && !window.matchMedia('(pointer: coarse)').matches;
    var target = window.scrollY;
    var current = target;
    var active = false;
    var maxScroll = function () { return root.scrollHeight - window.innerHeight; };

    if (enabled) {
      window.addEventListener('wheel', function (e) {
        if (e.ctrlKey || e.defaultPrevented) return;
        if (root.classList.contains('sheet-open')) return;   // the sheet scrolls itself
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault();
        var d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? vh : 1);
        if (!active) current = target = window.scrollY;
        target = clamp(target + d, 0, maxScroll());
        active = true;
      }, { passive: false });
      // Keys, the scrollbar and find-in-page scroll natively
      window.addEventListener('scroll', function () { if (!active) current = target = window.scrollY; }, { passive: true });
      window.addEventListener('keydown', function () { active = false; });
      window.addEventListener('pointerdown', function () { active = false; });
    }

    return {
      to: function (y) {
        y = clamp(y, 0, maxScroll());
        if (enabled) {
          if (!active) current = window.scrollY;
          target = y;
          active = true;
        } else {
          window.scrollTo({ top: y, behavior: motion ? 'smooth' : 'auto' });
        }
      },
      stop: function () { active = false; },
      tick: function () {
        if (!active) return;
        current = approach(current, target, 0.1, 0.5);
        window.scrollTo(0, current);
        if (current === target) active = false;
      }
    };
  })();

  // In-page links. Targets inside the pinned story map to a scroll position.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    if (!id) { e.preventDefault(); return; } // placeholder links
    if (id === 'main') return;
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    var y = anchors[id] ? anchors[id]() : el.getBoundingClientRect().top + window.scrollY;
    smooth.to(y);
  });

  /* ---------------------------------------------------------------------
     The header's glass band: on once the page has scrolled (style.css)
     --------------------------------------------------------------------- */
  (function () {
    var on = null;
    function check() {
      var s = window.scrollY > 8;
      if (s !== on) { on = s; root.classList.toggle('scrolled', s); }
    }
    window.addEventListener('scroll', check, { passive: true });
    check();
  })();

  /* ---------------------------------------------------------------------
     Small helpers for the story
     --------------------------------------------------------------------- */
  function seeded(seed) { // mulberry32: the same rope and particles on every visit
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function css(c, a) {
    return a === undefined
      ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
      : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')';
  }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  // Smooth minimum: like Math.min, but eases into the limit
  function smin(a, b, k) { var h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); }
  // 0 below 0, then a gentle start that settles into a straight line
  // Less of the space's dust in the middle of the screen, where the words
  // and the cards are: how much of a speck at x, y (px) on a w × h screen
  // still shows. q (0 to 1, its own) decides which go first: in the very
  // middle a fifth of them are left, and from about two thirds of the way
  // out to the edges all of them. As things move they fade, never pop.
  function thinOut(x, y, w, h, q) {
    var dx = (2 * x - w) / w, dy = (2 * y - h) / h;
    var keep = lerp(0.2, 1, smoothstep(0.2, 0.75, Math.sqrt(dx * dx + dy * dy)));
    return smoothstep(q - 0.08, q + 0.08, keep);
  }
  function thinQ(i) { return (i * 0.6180339887) % 1; }

  function ramp(d, r) { return d <= 0 ? 0 : d < r ? d * d / (2 * r) : d - r / 2; }
  // A smooth curve through rising points that never overshoots (Fritsch–Butland)
  function monotone(xs, ys) {
    var n = xs.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0] * 0.5;
    m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
      var j = 0;
      while (x > xs[j + 1]) j++;
      var h = xs[j + 1] - xs[j], t = (x - xs[j]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[j] + (t3 - 2 * t2 + t) * h * m[j] +
        (-2 * t3 + 3 * t2) * ys[j + 1] + (t3 - t2) * h * m[j + 1];
    };
  }

  /* ---------------------------------------------------------------------
     The cable's strings: the rope along the journey
     --------------------------------------------------------------------- */
  var CABLE = (function () {
    var rnd = seeded(23), list = [];
    for (var i = 0; i < 12; i++) {
      list.push({
        ph: TAU * i / 12 + (rnd() - 0.5) * 0.35,   // where it sits round the bundle
        rad: 0.55 + 0.45 * rnd(),                  // and how far out
        tier: i % 3,                               // which weight of line it is
        e: rnd()                                   // how far short of the head it ends
      });
    }
    return {
      list: list,
      // Three weights of line, faint and fine to firm, each drawn as one stroke
      TIERS: [{ lw: 0.75, a: 0.55 }, { lw: 0.95, a: 0.78 }, { lw: 1.2, a: 0.95 }],
      TWIST: TAU / 900,    // one slow turn every 900px
      TURN: 0.00035,       // and it keeps winding round, radians per ms
      STEP: 5              // samples on a fixed grid along the rope, so nothing shimmers
    };
  })();
  // The rope's colours: the site's pastels, a little lighter, one after
  // another along its length
  var PASTEL = [[161, 210, 180], [114, 210, 207], [130, 166, 229], [151, 126, 214], [222, 212, 152]];
  var WHITE = [255, 255, 255];
  // The sheet of small turning stones (createRock), drawn once when the
  // page is idle, and its blurred copy: shared by the space round the
  // words and the space in the black stretches further down
  var STONES = { sheet: null, sheetT: 0, soft: null, softT: 0 };
  function pastelAt(u) {
    var n = PASTEL.length;
    u = ((u % n) + n) % n;
    var i = Math.floor(u), f = u - i;
    f = f * f * (3 - 2 * f);
    return mix(mix(PASTEL[i], PASTEL[(i + 1) % n], f), WHITE, 0.22);
  }
  // The glow: two soft, wide strokes under the strings
  var GLOW = [{ w: 12, a: 0.065 }, { w: 4.5, a: 0.11 }];
  // The head, like a shooting star's: a bright core and a soft halo (in
  // rope radii), and a bright neck running back from it (px)
  var HEAD = { core: 1.5, halo: 7, neck: 90 };
  // Out of focus the cable is a soft band of light: three strokes, each
  // wider by this many times the blur, and this bright
  var DEFOCUS = [{ k: 0.4, a: 0.22 }, { k: 1, a: 0.14 }, { k: 2, a: 0.06 }];

  /* ---------------------------------------------------------------------
     The camera — one pinhole camera shared by the CSS 3D words and the
     canvases. World units are CSS px: x right, y down, z towards you.
     --------------------------------------------------------------------- */
  function createCamera() {
    var c = {
      F: 1400, W: 0, H: 0,
      cx: 0, cy: 0, cz: 0,          // position
      rx: 1, ry: 0, rz: 0,          // screen right
      ux: 0, uy: 1, uz: 0,          // screen down
      fx: 0, fy: 0, fz: -1          // looking along
    };
    // Look at (ax, ay, az) from distance d, turned by yaw and pitch, and
    // banked by roll (radians; roll may be left out)
    c.set = function (ax, ay, az, yaw, pitch, d, roll) {
      var cp = Math.cos(pitch);
      c.fx = Math.sin(yaw) * cp; c.fy = Math.sin(pitch); c.fz = -Math.cos(yaw) * cp;
      var n = Math.sqrt(c.fz * c.fz + c.fx * c.fx);
      c.rx = -c.fz / n; c.ry = 0; c.rz = c.fx / n;
      c.ux = c.ry * c.fz - c.rz * c.fy;
      c.uy = c.rz * c.fx - c.rx * c.fz;
      c.uz = c.rx * c.fy - c.ry * c.fx;
      if (roll) {
        var cr = Math.cos(roll), sr = Math.sin(roll);
        var rx = c.rx, ry = c.ry, rz = c.rz;
        c.rx = rx * cr + c.ux * sr; c.ry = ry * cr + c.uy * sr; c.rz = rz * cr + c.uz * sr;
        c.ux = c.ux * cr - rx * sr; c.uy = c.uy * cr - ry * sr; c.uz = c.uz * cr - rz * sr;
      }
      c.cx = ax - d * c.fx; c.cy = ay - d * c.fy; c.cz = az - d * c.fz;
    };
    // World point -> screen px. out.d is the depth (small or negative: behind you)
    c.project = function (x, y, z, out) {
      var qx = x - c.cx, qy = y - c.cy, qz = z - c.cz;
      var d = qx * c.fx + qy * c.fy + qz * c.fz;
      out.d = d;
      if (d <= 1) return d;
      var k = c.F / d;
      out.k = k;
      out.x = c.W / 2 + (qx * c.rx + qy * c.ry + qz * c.rz) * k;
      out.y = c.H / 2 + (qx * c.ux + qy * c.uy + qz * c.uz) * k;
      return d;
    };
    // The same view as a CSS matrix, for an element whose origin is the
    // centre of a box with `perspective: F`
    c.css = function () {
      var bx = -c.fx, by = -c.fy, bz = -c.fz;
      var tx = -(c.rx * c.cx + c.ry * c.cy + c.rz * c.cz);
      var ty = -(c.ux * c.cx + c.uy * c.cy + c.uz * c.cz);
      var tz = -(bx * c.cx + by * c.cy + bz * c.cz) + c.F;
      return 'matrix3d(' + [
        c.rx, c.ux, bx, 0,
        c.ry, c.uy, by, 0,
        c.rz, c.uz, bz, 0,
        tx, ty, tz, 1
      ].map(function (v) { return v.toFixed(5); }).join(',') + ')';
    };
    return c;
  }

  /* ---------------------------------------------------------------------
     The rope's route, by distance along it (s). It is one straight line
     down the cuboid's long axis (z): from far behind the words, through
     the cuboid's hollow middle and on along the journey, between its two
     rows of cards, and on out of the frame past the last one. It never
     bends: at the end the camera tilts, and the whole timeline with it.
     --------------------------------------------------------------------- */
  function createPath() {
    var P = {}, g = null;
    P.build = function (geo) { g = P.g = geo; };
    // Position, plus two directions across the rope (a, b)
    P.at = function (s, o) {
      o.x = 0; o.y = 0; o.z = g.Z0 + s;
      o.ax = 1; o.ay = 0; o.az = 0;
      o.bx = 0; o.by = 1; o.bz = 0;
      return o;
    };
    P.maxStep = function () { return 1e9; };
    P.sAtX = function (u) { return u - g.Z0; };   // journey position (world z) -> s
    P.xAt = function (s) { return g.Z0 + s; };    // ...and back
    return P;
  }

  /* ---------------------------------------------------------------------
     The rope — a bundle of thin strings drawn in 3D, loose and slowly
     twisting where it comes through the cuboid. Its strokes are batched by
     width and opacity, so a frame is a few dozen draw calls.
     Once past the words it draws in to a cable of fine strings wound
     loosely round each other and slowly turning. Each string is one
     unbroken line in one of three weights.
     The whole rope is one pastel gradient along its length, with a soft
     glow under it, and it fades out towards its tail when it is long.
     --------------------------------------------------------------------- */
  function createRope(cv) {
    var ctx = cv.getContext('2d');
    var N = 14;
    var rnd = seeded(11);
    var strands = [];
    for (var i = 0; i < N; i++) {
      strands.push({
        ang: TAU * i / N + (rnd() - 0.5) * 0.6,    // where it sits round the bundle
        rad: 0.35 + 0.65 * Math.sqrt(rnd()),        // and how far out
        f1: 0.003 + rnd() * 0.005, p1: rnd() * TAU, w1: 0.0003 + rnd() * 0.0005,
        f2: 0.0015 + rnd() * 0.003, p2: rnd() * TAU,
        lw: 0.75 + rnd() * 0.6,                     // line width, world px
        a: 0.5 + rnd() * 0.5,                       // opacity
        e: rnd()                                    // how far short of the head it ends
      });
    }
    var SOFT = [{ w: 2.5, a: 0.26 }, { w: 7, a: 0.11 }, { w: 15, a: 0.05 }];   // out of focus
    var TWIST = TAU / 1500;
    var NEAR = 24, CHUNK = 26, STEP = 7;

    var cable = CABLE.list, NC = cable.length, TIERS = CABLE.TIERS;
    var C_TWIST = CABLE.TWIST, C_TURN = CABLE.TURN, C_STEP = CABLE.STEP;

    var G = null, cam = null, path = null;
    var C = {}, pr = { x: 0, y: 0, d: 0, k: 1 };
    var B = {}, keys = [];
    var XS = new Float32Array(4100), YS = new Float32Array(4100);
    var cn = 0, cS = 0, cD = 0, cX = 0, cLen = 0;
    var blank = true;

    function configure(g, camera, p) {
      G = g; cam = camera; path = p;
      cv.width = Math.round(g.w * g.dpr);
      cv.height = Math.round(g.h * g.dpr);
      cv.style.width = g.w + 'px';
      cv.style.height = g.h + 'px';
      blank = true;
    }

    function clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
    }

    // How much of the rope at s is cable (0 through the words, 1 past tb)
    function cableAt(s, st) { return smoothstep(st.ta, st.tb, s); }

    // World position of string sd at s, projected into pr
    function point(sd, s, st) {
      path.at(s, C);
      var t = st.t;
      var lo = st.loose(s);
      var r = st.radius(s) * (1 + 0.2 * lo * Math.sin(s * 0.0033 + t * 0.0005));
      // The whole bundle rolls as it moves, so the twist travels along it
      var ang = sd.ang + s * TWIST + st.spin + lo * 0.35 * Math.sin(s * sd.f2 + sd.p2 + t * sd.w1);
      var rad = sd.rad * (1 + 0.15 * lo * Math.sin(s * sd.f1 + sd.p1 + t * sd.w1 * 1.3));
      var hz = st.roll > 0.001 ? 1 - smoothstep(0, st.headL, st.s1 - s) : 0;
      if (hz > 0) {
        ang += hz * st.roll * (s - st.s1) * st.kh;   // the end keeps rolling...
        rad *= 1 - 0.75 * hz * hz;                    // ...as the strings gather into the head
      }
      var ox = Math.cos(ang) * rad * r, oy = Math.sin(ang) * rad * r;
      cam.project(
        C.x + ox * C.ax + oy * C.bx,
        C.y + ox * C.ay + oy * C.by,
        C.z + ox * C.az + oy * C.bz, pr);
    }

    function softAt(sf, x) {
      return sf.k * clamp(Math.min(x - (sf.x0 - sf.f), sf.x1 + sf.f - x) / sf.f);
    }

    function bucket(lw, a) {
      var lq = Math.max(2, Math.round(lw * 8));
      var aq = Math.round(Math.min(1, a) * 24);
      if (aq <= 0) return null;
      var key = lq * 100 + aq;
      var b = B[key];
      if (!b) { b = B[key] = { p: new Path2D(), lw: lq / 8, a: aq / 24 }; keys.push(key); }
      return b;
    }
    function add(b) {
      if (!b) return;
      b.p.moveTo(XS[0], YS[0]);
      for (var i = 1; i < cn; i++) b.p.lineTo(XS[i], YS[i]);
    }

    // Style a run of points by its middle, and file it with its look-alikes
    function flush(sd, idx, st, s, d, x) {
      if (cn < 2) return;
      var dm = (cD + d) / 2;
      var k = G.F / dm;
      var lw = sd.lw * k;
      var al = sd.a * st.alpha * (1 - cableAt((cS + s) / 2, st)) * (1 - smoothstep(G.fog0, G.fog1, dm));
      if (lw < 0.45) { al *= lw / 0.45; lw = 0.45; }
      if (lw > 7) lw = 7;
      if (al < 0.01) return;
      var soft = st.soft ? softAt(st.soft, (cX + x) / 2) : 0;
      add(bucket(lw, al * (1 - 0.9 * soft)));
      if (soft > 0.01) {
        for (var q = 0; q < SOFT.length; q++) {
          if ((idx + q) % 2) continue;
          add(bucket(lw + SOFT[q].w * Math.min(k, 2), al * SOFT[q].a * soft));
        }
      }
    }

    function walk(sd, idx, a, b, st) {
      var s = a;
      var brk = st.breakAfter(a);
      var ld = 0, lx = 0;
      cn = 0;
      for (var guard = 0; guard < 8000; guard++) {
        point(sd, s, st);
        if (pr.d <= NEAR) {
          flush(sd, idx, st, s, ld, lx);
          cn = 0;
        } else {
          if (cn === 0) { cS = s; cD = pr.d; cX = pr.x; cLen = 0; }
          else cLen += Math.abs(pr.x - XS[cn - 1]) + Math.abs(pr.y - YS[cn - 1]);
          XS[cn] = pr.x; YS[cn] = pr.y; cn++;
          ld = pr.d; lx = pr.x;
          if (cn > 1 && (cLen >= CHUNK || s >= brk || cn >= 4096)) {
            flush(sd, idx, st, s, pr.d, pr.x);
            XS[0] = pr.x; YS[0] = pr.y; cn = 1;
            cS = s; cD = pr.d; cX = pr.x; cLen = 0;
          }
        }
        if (s >= brk) brk = st.breakAfter(s);
        if (s >= b) break;
        var dd = Math.max(pr.d, NEAR);
        var ds = clamp(STEP * dd / G.F, 1.2, 600);
        if (st.s1 - s < st.headL * 1.2) ds = Math.min(ds, 3 * dd / G.F + 0.5);
        ds = Math.min(ds, path.maxStep(s));
        var ns = Math.min(b, s + ds);
        if (ns > brk) ns = brk;
        s = ns;
      }
      flush(sd, idx, st, s, ld, lx);
      cn = 0;
    }

    // The stretch of rope between s0 and s1 near enough the screen to be worth drawing
    function visible(s0, s1) {
      var m = 160, sa = -1, sb = -1, s = s0, prev = s0, ds = 0;
      for (var guard = 0; guard < 4000; guard++) {
        path.at(s, C);
        cam.project(C.x, C.y, C.z, pr);
        if (pr.d > NEAR && pr.x > -m && pr.x < G.w + m && pr.y > -m && pr.y < G.h + m) {
          if (sa < 0) sa = prev;
          sb = s;
        }
        if (s >= s1) break;
        ds = Math.min(clamp(24 * Math.max(pr.d, NEAR) / G.F, 3, 900), path.maxStep(s));
        prev = s;
        s = Math.min(s1, s + ds);
      }
      return sa < 0 ? null : [sa, Math.min(s1, sb + ds + 1)];
    }

    // One gradient along the rope, laid across the screen the way the rope
    // runs: its colour by where it is along the rope, fading towards the
    // tail. The cable gets its own copy that fades in where it draws in.
    function strokeFor(st, range) {
      var n = 40, xs = [], ca = [], cb = [], last = -1e9;
      for (var i = 0; i <= n; i++) {
        var s = range[0] + (range[1] - range[0]) * i / n;
        path.at(s, C);
        cam.project(C.x, C.y, C.z, pr);
        if (pr.d <= NEAR || pr.x < last + 0.5) continue;   // where it doubles back on the screen it keeps the colour it had
        last = pr.x;
        var col = st.colourAt(s), a = st.alphaAt(s);
        xs.push(pr.x);
        ca.push(css(col, a));
        cb.push(css(col, a * cableAt(s, st)));
      }
      if (xs.length < 2) {
        var c0 = st.colourAt(range[1]), a0 = st.alphaAt(range[1]);
        return { all: css(c0, a0), cable: css(c0, a0 * cableAt(range[1], st)) };
      }
      var x0 = xs[0], x1 = xs[xs.length - 1];
      var g1 = ctx.createLinearGradient(x0, 0, x1, 0);
      var g2 = ctx.createLinearGradient(x0, 0, x1, 0);
      for (var j = 0; j < xs.length; j++) {
        var o = (xs[j] - x0) / (x1 - x0);
        g1.addColorStop(o, ca[j]);
        g2.addColorStop(o, cb[j]);
      }
      return { all: g1, cable: g2 };
    }

    // The glow: the rope's middle line, stroked wide and faint, grouped by
    // how thick the rope looks there
    function glow(st, range, stroke) {
      var bins = {}, order = [], prev = null, px = 0, py = 0, s = range[0];
      for (var guard = 0; guard < 4000; guard++) {
        path.at(s, C);
        cam.project(C.x, C.y, C.z, pr);
        if (pr.d > NEAR) {
          var rs = clamp(st.radius(s) * pr.k, 0.6, 14);
          var key = Math.round(Math.log(rs) * 4);
          var b = bins[key];
          if (!b) { b = bins[key] = { p: new Path2D(), r: Math.exp(key / 4) }; order.push(key); }
          if (prev === null) b.p.moveTo(pr.x, pr.y);
          else if (key !== prev) { b.p.moveTo(px, py); b.p.lineTo(pr.x, pr.y); }
          else b.p.lineTo(pr.x, pr.y);
          prev = key; px = pr.x; py = pr.y;
        } else prev = null;
        if (s >= range[1]) break;
        s = Math.min(range[1], s + Math.min(clamp(8 * Math.max(pr.d, NEAR) / G.F, 2, 400), path.maxStep(s)));
      }
      ctx.lineCap = order.length > 1 ? 'butt' : 'round';   // where one width meets the next, no doubled-up ends
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke;
      var bl = st.blur || 0, b = 5 * st.lwK * bl;
      for (var i = 0; i < order.length; i++) {
        var g = bins[order[i]];
        for (var q = 0; q < GLOW.length; q++) {
          ctx.globalAlpha = GLOW[q].a * st.alpha;
          ctx.lineWidth = 2 * g.r + GLOW[q].w * st.lwK * (1 + bl);
          ctx.stroke(g.p);
        }
        for (q = 0; bl > 0.01 && q < DEFOCUS.length; q++) {
          ctx.globalAlpha = DEFOCUS[q].a * bl * st.alpha;
          ctx.lineWidth = 2 * g.r + 2 * DEFOCUS[q].k * b;
          ctx.stroke(g.p);
        }
      }
    }

    // A cable string at s, projected into pr
    function cablePoint(c, s, st) {
      path.at(s, C);
      var r = st.radius(s) * c.rad;
      var ang = c.ph + s * C_TWIST + st.spin + st.t * C_TURN;
      var hz = st.roll > 0.001 ? 1 - smoothstep(0, st.headL, st.s1 - s) : 0;
      if (hz > 0) {                  // the strings gather into the head
        ang += 0.5 * hz * st.roll * (s - st.s1) * st.kh;
        r *= 1 - 0.75 * hz * hz;
      }
      var ox = Math.cos(ang) * r, oy = Math.sin(ang) * r;
      cam.project(C.x + ox * C.ax + oy * C.bx, C.y + ox * C.ay + oy * C.by, C.z + ox * C.az + oy * C.bz, pr);
    }

    function drawCable(st, stroke) {
      var sA = Math.max(st.s0, st.ta), sB = st.s1;
      if (sB - sA < 1) return;
      var range = visible(sA, sB);
      if (!range) return;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke;
      var lines = [new Path2D(), new Path2D(), new Path2D()];
      for (var i = 0; i < NC; i++) {
        var c = cable[i];
        var end = Math.min(range[1], sB - c.e * st.stagger);
        var s = range[0];
        if (end - s < 1) continue;
        var ln = lines[c.tier];
        var on = false;
        for (var guard = 0; guard < 6000; guard++) {
          cablePoint(c, s, st);
          if (pr.d > NEAR) {
            if (on) ln.lineTo(pr.x, pr.y); else ln.moveTo(pr.x, pr.y);
            on = true;
          } else on = false;
          if (s >= end) break;
          s = Math.min(end, (Math.floor(s / C_STEP + 1e-6) + 1) * C_STEP);
        }
      }
      var bl = st.blur || 0;   // out of focus, the strings melt into the glow
      for (var t = 0; t < 3; t++) {
        ctx.globalAlpha = TIERS[t].a * st.alpha * (1 - 0.85 * bl);
        ctx.lineWidth = TIERS[t].lw * st.lwK * (1 + 1.5 * bl);
        ctx.stroke(lines[t]);
      }
    }

    function draw(st) {
      if (!G) return;
      var range = st.alpha > 0.003 && st.s1 - st.s0 > 1 ? visible(st.s0, st.s1) : null;
      if (!range && !st.under) {
        if (!blank) { clear(); blank = true; }
        return;
      }
      clear();
      blank = false;
      ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      // Whatever else is drawn here, under the rope
      if (st.under) {
        st.under(ctx);
        ctx.globalAlpha = 1;
        ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      }
      if (!range) return;
      var stroke = strokeFor(st, range);
      glow(st, range, stroke.all);
      // The loose strings, as far as the cable takes over
      B = {}; keys = [];
      for (var i = 0; i < N; i++) {
        var sd = strands[i];
        var end = Math.min(range[1], st.tb, st.s1 - sd.e * st.stagger);
        var start = Math.max(range[0], st.s0);
        if (end - start > 0.5) walk(sd, i, start, end, st);
      }
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.all;
      for (var j = 0; j < keys.length; j++) {
        var b = B[keys[j]];
        ctx.globalAlpha = b.a;
        ctx.lineWidth = b.lw;
        ctx.stroke(b.p);
      }
      drawCable(st, stroke.cable);
      drawHead(st);
      ctx.globalAlpha = 1;
    }

    // The head: a bright neck along the last of the rope, then a soft halo
    // and a bright core where it ends, in its colour gone almost white
    var HQ = { x: 0, y: 0, d: 0, k: 1 };
    function drawHead(st) {
      var s1 = st.s1;
      path.at(s1, C);
      cam.project(C.x, C.y, C.z, HQ);
      if (HQ.d <= NEAR) return;
      var r = Math.max(1.2, st.radius(s1) * HQ.k);
      var R = HEAD.halo * r * Math.pow(st.lwK, 0.5);
      if (HQ.x < -R || HQ.x > G.w + R || HQ.y < -R || HQ.y > G.h + R) return;
      var a = st.alpha * st.alphaAt(s1) * (st.headA == null ? 1 : st.headA);
      if (a < 0.01) return;
      var col = mix(st.colourAt(s1), WHITE, 0.72);
      // The neck: back along the rope from the head, fading
      path.at(Math.max(st.s0, s1 - HEAD.neck * HQ.d / G.F), C);
      cam.project(C.x, C.y, C.z, pr);
      if (pr.d > NEAR) {
        var gn = ctx.createLinearGradient(pr.x, pr.y, HQ.x, HQ.y);
        gn.addColorStop(0, css(col, 0));
        gn.addColorStop(1, css(col, 0.85));
        ctx.globalAlpha = a;
        ctx.strokeStyle = gn;
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.3 * r;
        ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(HQ.x, HQ.y); ctx.stroke();
      }
      var g = ctx.createRadialGradient(HQ.x, HQ.y, 0, HQ.x, HQ.y, R);
      g.addColorStop(0, css(col, 0.5));
      g.addColorStop(0.18, css(col, 0.22));
      g.addColorStop(0.5, css(col, 0.06));
      g.addColorStop(1, css(col, 0));
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.fillRect(HQ.x - R, HQ.y - R, 2 * R, 2 * R);
      var c = HEAD.core * r;
      var g2 = ctx.createRadialGradient(HQ.x, HQ.y, 0, HQ.x, HQ.y, 2 * c);
      g2.addColorStop(0, 'rgba(255,255,255,1)');
      g2.addColorStop(0.45, css(col, 0.95));
      g2.addColorStop(1, css(col, 0));
      ctx.fillStyle = g2;
      ctx.fillRect(HQ.x - 2 * c, HQ.y - 2 * c, 4 * c, 4 * c);
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     The cards' colour — each card assembles from small square particles
     that fly in (from the top right above the rope, from the bottom left
     below it) as the rope reaches it, the cells nearest the rope landing
     first. Drawn through the camera, so the cards keep their perspective
     as its angle drifts.
     --------------------------------------------------------------------- */
  function createCells(cv) {
    var ctx = cv.getContext('2d');
    var G = null, cam = null;
    var list = [];
    var lastKey = '';
    var FLY_A = [0.28, 0.5, 0.78, 1];      // opacity in flight
    var FLY_W = [0.5, 0.3, 0.12, 0];       // share of white in flight: none by the time it lands
    var Q = { x: 0, y: 0, d: 0, k: 1 };

    function configure(g, camera) {
      G = g; cam = camera;
      cv.width = Math.round(g.w * g.dpr);
      cv.height = Math.round(g.h * g.dpr);
      cv.style.width = g.w + 'px';
      cv.style.height = g.h + 'px';
      lastKey = '';
      var rnd = seeded(7);
      G.full = g.J + g.Yk + g.L;
      list = g.panels.map(function (p) {
        var cols = Math.max(6, Math.round(p.w / g.cs));
        var rows = Math.max(6, Math.round(p.h / g.cs));
        var cw = p.w / cols, ch = p.h / rows;
        var n = cols * rows;
        var D = new Float32Array(n), OX = new Float32Array(n), OY = new Float32Array(n), SW = new Float32Array(n);
        for (var r = 0; r < rows; r++) {
          var dy = Math.abs(p.y + (r + 0.5) * ch) / p.h;   // how far from the rope, in card heights
          for (var c = 0; c < cols; c++) {
            var i = r * cols + c;
            D[i] = rnd() * g.J + dy * g.Yk;
            // Above the rope mostly from the top right, below it from the
            // bottom left. Short flights, so the particles stay near the card.
            var fromTop = p.up !== (rnd() < 0.12);
            var r1 = (0.05 + rnd() * 0.22) * g.w;
            var r2 = (0.08 + rnd() * 0.3) * g.h;
            OX[i] = fromTop ? r1 : -r1;
            OY[i] = fromTop ? -r2 : r2;
            SW[i] = (rnd() - 0.5) * 0.4;   // how far the path bows sideways
          }
        }
        return {
          z: p.x, y: p.y, w: p.w, h: p.h, cols: cols, rows: rows, cw: cw, ch: ch,
          D: D, OX: OX, OY: OY, SW: SW,
          fill: css(p.tone),
          fly: FLY_W.map(function (m) { return css(mix(p.tone, WHITE, m)); })
        };
      });
    }

    // A rectangle in the journey's plane (x = 0), as the camera sees it
    function quad(path, y0, y1, z0, z1) {
      cam.project(0, y0, z0, Q); path.moveTo(Q.x, Q.y);
      cam.project(0, y0, z1, Q); path.lineTo(Q.x, Q.y);
      cam.project(0, y1, z1, Q); path.lineTo(Q.x, Q.y);
      cam.project(0, y1, z0, Q); path.lineTo(Q.x, Q.y);
      path.closePath();
    }

    // st: inAt(z), key, off
    function draw(st) {
      if (!G) return;
      if (st.key === lastKey) return;   // nothing has moved
      lastKey = st.key;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (st.off) return;
      ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      var full = G.full, L = G.L, mx = 0.35 * G.w;

      for (var pi = 0; pi < list.length; pi++) {
        var P = list[pi];
        if (st.gone && st.gone[pi]) continue;                 // passed by
        // Skip cards well off the screen
        cam.project(0, P.y + P.h / 2, P.z, Q); var xa = Q.x, ka = Q.k;
        cam.project(0, P.y + P.h / 2, P.z + P.w, Q); var xb = Q.x;
        if (Math.max(xa, xb) < -mx || Math.min(xa, xb) > G.w + mx) continue;
        var pad = 0.6 / Math.max(0.2, Math.min(ka, Q.k));   // a hair of overlap, so no seams show
        var zl = P.z + P.cw / 2, zr = P.z + P.w - P.cw / 2;
        if (st.inAt(zl) <= 0) continue;                       // not started
        ctx.globalAlpha = 1;
        ctx.fillStyle = P.fill;
        if (st.inAt(zr) >= full) {                            // all in
          var q = new Path2D();
          quad(q, P.y - pad, P.y + P.h + pad, P.z - pad, P.z + P.w + pad);
          ctx.fill(q);
          continue;
        }
        var solid = new Path2D();
        var fly = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
        for (var c = 0; c < P.cols; c++) {
          var z0 = P.z + c * P.cw, zc = z0 + P.cw / 2;
          var bi = st.inAt(zc);
          if (bi <= 0) continue;
          if (bi >= full) { quad(solid, P.y - pad, P.y + P.h + pad, z0 - pad, z0 + P.cw + pad); continue; }
          var run = -1;                                       // landed cells in a row form one strip
          for (var r = 0; r < P.rows; r++) {
            var i = r * P.cols + c;
            var p = (bi - P.D[i]) / L;
            if (p >= 1) { if (run < 0) run = r; continue; }
            if (run >= 0) { quad(solid, P.y + run * P.ch - pad, P.y + r * P.ch + pad, z0 - pad, z0 + P.cw + pad); run = -1; }
            if (p <= 0) continue;
            var qp = (1 - p) * (1 - p), inv = qp * qp;   // eases right in: no slivers left round the last few
            var e = 1 - inv;
            var sw = Math.sin(Math.PI * e) * P.SW[i];
            cam.project(0,
              P.y + (r + 0.5) * P.ch + P.OY[i] * inv + P.OX[i] * sw,
              zc + P.OX[i] * inv - P.OY[i] * sw, Q);
            if (Q.d <= 1) continue;
            // Full size (and a hair over) well before it lands, so no gaps show round it
            var size = (P.cw + 2 * pad) * (0.16 + 0.84 * Math.min(1, e * e * 1.16)) * Q.k;
            fly[Math.min(3, (e * 4) | 0)].rect(Q.x - size / 2, Q.y - size / 2, size, size);
          }
          if (run >= 0) quad(solid, P.y + run * P.ch - pad, P.y + P.h + pad, z0 - pad, z0 + P.cw + pad);
        }
        ctx.fill(solid);
        for (var b = 0; b < 4; b++) {
          ctx.globalAlpha = FLY_A[b];
          ctx.fillStyle = P.fly[b];
          ctx.fill(fly[b]);
        }
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     Dust — small particles floating in the space behind the journey, at
     every depth, so the empty black between the cards has some life and
     the camera's drifting angle shows how deep the space is. Past the end
     there is more of it, where the camera flies on; those it passes close
     to thin out, and the meteoroid hides those behind it.
     --------------------------------------------------------------------- */
  function createDust(cv) {
    var ctx = cv.getContext('2d');
    var G = null, cam = null, pts = [], blank = true;
    var Q = { x: 0, y: 0, d: 0, k: 1 };
    var COLS = PASTEL.map(function (c) { return css(mix(c, WHITE, 0.3)); }).concat([css(WHITE)]);
    var LEVELS = 3;

    function configure(g, camera) {
      G = g; cam = camera;
      cv.width = Math.round(g.w * g.dpr);
      cv.height = Math.round(g.h * g.dpr);
      cv.style.width = g.w + 'px';
      cv.style.height = g.h + 'px';
      blank = true;
      var rnd = seeded(41);
      pts = [];
      [g, g.more].forEach(function (b) {
        if (!b) return;
        for (var i = 0; i < b.n; i++) {
          pts.push({
            x: 40 + Math.pow(rnd(), 1.6) * g.depth,    // behind the cards, more of them near
            y: lerp(b.y0, b.y1, rnd()),
            z: lerp(b.z0, b.z1, rnd()),
            s: 1.4 + Math.pow(rnd(), 2) * 4.6,         // size, world px: mostly small, a few larger
            c: (rnd() * COLS.length) | 0,
            a: 0.35 + 0.65 * rnd(),
            ph: rnd() * TAU,
            w: 0.00014 + rnd() * 0.00022,              // how quickly it drifts
            amp: 8 + rnd() * 22
          });
        }
      });
    }

    function clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
    }

    // st: on, alpha, t, and hide: a disc on screen (x, y, r) at depth d
    // that hides what is further away
    function draw(st) {
      if (!G) return;
      if (!st.on || st.alpha < 0.01) {
        if (!blank) { clear(); blank = true; }
        return;
      }
      clear();
      blank = false;
      ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      var paths = [];
      for (var j = 0; j < COLS.length * LEVELS; j++) paths.push(null);
      var t = st.t, hd = st.hide, near0 = 0.1 * G.F, near1 = 0.42 * G.F;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var y = p.y + Math.sin(t * p.w + p.ph) * p.amp;
        var z = p.z + Math.cos(t * p.w * 0.7 + p.ph) * p.amp * 0.7;
        cam.project(p.x, y, z, Q);
        if (Q.d <= near0 || Q.x < -8 || Q.x > G.w + 8 || Q.y < -8 || Q.y > G.h + 8) continue;
        if (hd && Q.d > hd.d && (Q.x - hd.x) * (Q.x - hd.x) + (Q.y - hd.y) * (Q.y - hd.y) < hd.r * hd.r) continue;
        var far = clamp((Q.d - G.F) / G.depth);
        var a = p.a * (0.65 + 0.35 * Math.sin(t * p.w * 3.1 + p.ph * 2)) * (1 - 0.6 * far) * smoothstep(near0, near1, Q.d);
        a *= thinOut(Q.x, Q.y, G.w, G.h, thinQ(i));
        if (a < 0.02) continue;
        var lv = Math.min(LEVELS - 1, (a * LEVELS) | 0);
        var sz = Math.min(7, Math.max(0.8, p.s * Q.k));
        var k = p.c * LEVELS + lv;
        (paths[k] || (paths[k] = new Path2D())).rect(Q.x - sz / 2, Q.y - sz / 2, sz, sz);
      }
      for (var m = 0; m < paths.length; m++) {
        if (!paths[m]) continue;
        ctx.globalAlpha = st.alpha * ((m % LEVELS) + 1) / LEVELS;
        ctx.fillStyle = COLS[(m / LEVELS) | 0];
        ctx.fill(paths[m]);
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     Space round the words — small stones, dust and out-of-focus motes
     floating round the name and tagline: some far behind the words, some
     between them and the camera, so as the camera moves you see how deep
     the space is. Drawn on the rope's canvas, under the rope (it is drawn
     every frame anyway, and behind the words): what is close to the camera
     is kept clear of the words, so it never needs to be in front of them.
     The stones come from a sheet drawn once (createRock): the ones up
     close sharp, the ones far back from a blurred copy of it, out of
     focus, as a lens focused near would see them.
     --------------------------------------------------------------------- */
  // Dust colours (the pastels, lighter, and white) and a soft round mote
  // of light in each, shared by both spaces
  var dustCache = null, glowCache = null;
  function dustColours() {
    return dustCache || (dustCache = PASTEL.map(function (c) { return css(mix(c, WHITE, 0.3)); }).concat([css(WHITE)]));
  }
  function glowSprites() {
    return glowCache || (glowCache = PASTEL.concat([WHITE]).map(function (c) {
      var s = document.createElement('canvas');
      s.width = s.height = 64;
      var g = s.getContext('2d'), m = mix(c, WHITE, 0.5);
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, css(m, 1));
      gr.addColorStop(0.5, css(m, 0.5));
      gr.addColorStop(1, css(m, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      return s;
    }));
  }
  // One frame of a turning stone from the sheet (or its blurred copy, src)
  // into ctx, side px square, centred on x, y; the next frame fades in
  // over it, so it turns smoothly
  function drawStone(ctx, src, x, y, side, a, shape, turn, ph, t) {
    var sh = STONES.sheet;
    var fr = ((t / turn + ph) % 1 + 1) % 1 * sh.frames;
    var f0 = fr | 0, f1 = (f0 + 1) % sh.frames, mixF = fr - f0;
    var cell = sh.cell * src.k, r0 = shape * sh.rows, dx = x - side / 2, dy = y - side / 2;
    ctx.globalAlpha = a;
    ctx.drawImage(src.canvas, (f0 % sh.cols) * cell, (r0 + ((f0 / sh.cols) | 0)) * cell, cell, cell, dx, dy, side, side);
    if (mixF > 0.02) {
      ctx.globalAlpha = a * mixF;
      ctx.drawImage(src.canvas, (f1 % sh.cols) * cell, (r0 + ((f1 / sh.cols) | 0)) * cell, cell, cell, dx, dy, side, side);
    }
  }

  function createSpace() {
    var G = null, cam = null, items = [];
    var sheet = null, soft = null, sheetT = 0, softT = 0;
    var Q = {};
    var COLS = dustColours(), GLOW = glowSprites();

    // The sheet of stones; the ones far back wait for a blurred copy,
    // made when the page is next idle
    function setSheet(sh, now) {
      sheet = STONES.sheet = sh;
      sheetT = STONES.sheetT = now;
      (window.requestIdleCallback || function (f) { return setTimeout(f, 200); })(function () { blurSheet(sh); });
    }
    function blurSheet(sh) {
      var c = document.createElement('canvas');
      var g = c.getContext('2d');
      if (g && 'filter' in g) {   // at half size: it is blurred anyway
        c.width = Math.ceil(sh.canvas.width / 2); c.height = Math.ceil(sh.canvas.height / 2);
        g.filter = 'blur(' + Math.max(2, Math.round(sh.cell * 0.03)) + 'px)';
        g.drawImage(sh.canvas, 0, 0, c.width, c.height);
        soft = { canvas: c, k: 1 / 2 };
      } else if (g) {   // no canvas filters: a smaller copy, scaled up, is soft too
        c.width = Math.ceil(sh.canvas.width / 3); c.height = Math.ceil(sh.canvas.height / 3);
        g.drawImage(sh.canvas, 0, 0, c.width, c.height);
        soft = { canvas: c, k: 1 / 3 };
      }
      softT = clock();
      STONES.soft = soft; STONES.softT = softT;
    }

    // g: w, h, F; list: the things to draw, already placed (story), far
    // ones first
    function configure(g, camera, list) {
      G = g; cam = camera;
      items = list.slice().sort(function (a, b) { return a.near - b.near; });
    }

    var dust = [], glows = [], rocks = [];
    // Into ctx (set to CSS px), with alpha (all) and nearA (what is close)
    function draw(ctx, st) {
      if (!G || st.alpha < 0.005) return;
      var t = st.t, F = G.F, rk = sheet ? smoothstep(0, 1200, t - sheetT) : 0;
      for (var L = 0, i = 0; L < 2; L++) {
        var layerA = L ? st.alpha * st.nearA : st.alpha;
        dust.length = glows.length = rocks.length = 0;
        for (; i < items.length && items[i].near === !!L; i++) {
          var p = items[i];
          if (layerA < 0.005) continue;
          var y = p.y + Math.sin(t * p.w + p.ph) * p.amp;
          var z = p.z + Math.cos(t * p.w * 0.7 + p.ph) * p.amp * 0.7;
          var x = p.x + Math.sin(t * p.w * 0.5 + 2 * p.ph) * p.amp * 0.4;
          cam.project(x, y, z, Q);
          if (Q.d < 0.08 * F) continue;
          var R = p.r * Q.k, ext = p.kind === 'rock' ? 1.75 * R : p.kind === 'glow' ? R : 2;
          if (Q.x < -ext || Q.x > G.w + ext || Q.y < -ext || Q.y > G.h + ext) continue;
          // Fading as it comes very close to the camera or grows too big;
          // dimmer the further back it is
          var a = p.a * layerA * smoothstep(0.08 * F, 0.22 * F, Q.d) * (1 - smoothstep(0.16, 0.3, R / Math.min(G.w, G.h)));
          a *= 1 - 0.55 * smoothstep(1.6 * F, 5 * F, Q.d);
          if (p.kind !== 'rock') a *= thinOut(Q.x, Q.y, G.w, G.h, thinQ(i));   // the dust and motes thin out in the middle
          if (a < 0.01) continue;
          if (p.kind === 'dust') {
            var sz = Math.min(5, Math.max(0.8, p.s * Q.k));
            dust.push(Q.x - sz / 2, Q.y - sz / 2, sz, a * (0.7 + 0.3 * Math.sin(t * p.w * 3.1 + 2 * p.ph)), p.c);
          } else if (p.kind === 'glow') glows.push(Q.x, Q.y, R, a, p.c);
          else if (rk > 0 && (L || soft)) rocks.push(Q.x, Q.y, R, a * rk * (L ? 1 : smoothstep(0, 1200, t - softT)), p.shape, p.turn, p.ph);
        }
        // Dust, a few fills at a time; then the motes; then the stones
        var paths = {}, j, k;
        for (j = 0; j < dust.length; j += 5) {
          k = dust[j + 4] * 4 + Math.min(3, (dust[j + 3] * 4) | 0);
          (paths[k] || (paths[k] = new Path2D())).rect(dust[j], dust[j + 1], dust[j + 2], dust[j + 2]);
        }
        for (k in paths) {
          ctx.globalAlpha = ((k % 4) + 1) / 4;
          ctx.fillStyle = COLS[(k / 4) | 0];
          ctx.fill(paths[k]);
        }
        for (j = 0; j < glows.length; j += 5) {
          ctx.globalAlpha = glows[j + 3];
          ctx.drawImage(GLOW[glows[j + 4]], glows[j] - glows[j + 2], glows[j + 1] - glows[j + 2], 2 * glows[j + 2], 2 * glows[j + 2]);
        }
        var src = L ? { canvas: sheet && sheet.canvas, k: 1 } : soft;
        for (j = 0; j < rocks.length; j += 7) {
          drawStone(ctx, src, rocks[j], rocks[j + 1], 3.5 * rocks[j + 2], rocks[j + 3], rocks[j + 4], rocks[j + 5], rocks[j + 6], t);
        }
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw, setSheet: setSheet };
  }

  /* ---------------------------------------------------------------------
     The meteoroid — a lump of stone far back in the space past the end of
     the journey, slowly turning. Built once, when the page is idle, as a
     sphere pushed out of round, with lumps, a fine rough surface and
     craters with raised rims; drawn with WebGL, with a warm light from the
     top left, a faint pastel rim from behind, and the site's grain. Its
     canvas is as big as the stone ever gets; the stone is drawn into it at
     about its size on screen, and only drawn again once it has turned or
     grown enough to see (it turns slowly), the screen scaling it between.
     Without WebGL there is simply no stone.
     --------------------------------------------------------------------- */
  function createRock(cv) {
    var gl = null;
    try {
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true });
    } catch (e) { gl = null; }
    if (!gl) return null;

    var ready = false, fine = 0, coarse = 0, prog = null, loc = {}, buf = null, ibuf = null;
    var size = 0, drawnAt = null, drawnK = 1, drawnT = 0;

    /* Gradient noise (improved Perlin), seeded, for the stone's shape */
    var rnd = seeded(91);
    var perm = new Uint8Array(512);
    (function () {
      var p = [], i, j, k, t;
      for (i = 0; i < 256; i++) p.push(i);
      for (j = 255; j > 0; j--) { k = (rnd() * (j + 1)) | 0; t = p[j]; p[j] = p[k]; p[k] = t; }
      for (i = 0; i < 512; i++) perm[i] = p[i & 255];
    })();
    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function grad(h, x, y, z) {
      h &= 15;
      var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    }
    function noise(x, y, z) {
      var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
      var u = fade(x), v = fade(y), w = fade(z);
      var A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z;
      var B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
      return lerp(
        lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
             lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
        lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
             lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w);
    }
    function fbm(x, y, z, oct) {
      var s = 0, a = 0.5;
      for (var i = 0; i < oct; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
      return s;
    }
    function smax(a, b, k) { return -smin(-a, -b, k); }

    // A sphere of triangles: an icosahedron, each face split in four, `levels` times
    function sphere(levels) {
      var g = (1 + Math.sqrt(5)) / 2;
      var V = [-1, g, 0, 1, g, 0, -1, -g, 0, 1, -g, 0, 0, -1, g, 0, 1, g, 0, -1, -g, 0, 1, -g, g, 0, -1, g, 0, 1, -g, 0, -1, -g, 0, 1];
      var F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
        3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
      var pos = [], i;
      for (i = 0; i < V.length; i += 3) {
        var l = Math.hypot(V[i], V[i + 1], V[i + 2]);
        pos.push(V[i] / l, V[i + 1] / l, V[i + 2] / l);
      }
      var coarse = F;
      for (var lv = 0; lv < levels; lv++) {
        var cache = {}, nf = [];
        coarse = F;
        var mid = function (a, b) {
          var key = a < b ? a * 100000 + b : b * 100000 + a;
          var m = cache[key];
          if (m !== undefined) return m;
          var x = pos[3 * a] + pos[3 * b], y = pos[3 * a + 1] + pos[3 * b + 1], z = pos[3 * a + 2] + pos[3 * b + 2];
          var l = Math.hypot(x, y, z);
          m = pos.length / 3;
          pos.push(x / l, y / l, z / l);
          cache[key] = m;
          return m;
        };
        for (i = 0; i < F.length; i += 3) {
          var a = F[i], b = F[i + 1], c = F[i + 2];
          var ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
          nf.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
        }
        F = nf;
      }
      // Each level keeps the points before it, so the level below indexes
      // the same points: a lighter mesh for when the stone is small
      return { pos: pos, idx: F, coarse: coarse };
    }

    // o: levels (how fine), rnd (for the craters), off (shifts the noise,
    // for another shape), stretch (x, y, z) and craters (how many)
    function geometry(o) {
      var sp = sphere(o.levels), pos = sp.pos, idx = sp.idx;
      var n = pos.length / 3, i, k, R = o.rnd, q = o.off, S = o.stretch;
      var craters = [];
      for (k = 0; k < o.craters; k++) {
        var cu = R() * 2 - 1, th = R() * TAU, cs = Math.sqrt(1 - cu * cu);
        craters.push({ x: cs * Math.cos(th), y: cs * Math.sin(th), z: cu, r: 0.09 + Math.pow(R(), 2) * 0.4, h: 0.22 + 0.16 * R() });
      }
      var P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Float32Array(n);
      for (i = 0; i < n; i++) {
        var x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
        var lump = 0.2 * fbm(x * 1.15 + 3.1 + q, y * 1.15, z * 1.15 - 1.7, 3);
        var pits = 0;
        for (k = 0; k < craters.length; k++) {
          var C = craters[k];
          var d = Math.hypot(x - C.x, y - C.y, z - C.z) / C.r;
          if (d > 1.7) continue;
          var bowl = smax(d * d - 1, -0.62, 0.35);             // the hollow, with a flat-ish floor
          var rim = 0.5 * Math.pow(Math.min(d - 1.45, 0), 2);  // and the ridge round it
          pits += smin(bowl, rim, 0.3) * C.h * C.r;
        }
        var rough = 0.05 * fbm(x * 4.6 + 11 + q, y * 4.6, z * 4.6, 4);
        var r = 1 + lump + pits + rough;
        P[3 * i] = x * r * S[0]; P[3 * i + 1] = y * r * S[1]; P[3 * i + 2] = z * r * S[2];   // longer than it is tall
        // How light the stone is there: patchy, darker in the hollows
        A[i] = clamp(0.86 + 0.55 * fbm(x * 2.1 - 4 + q, y * 2.1 + 1, z * 2.1, 3) + 1.6 * Math.min(pits, 0) + 1.8 * rough, 0.42, 1.2);
      }
      // Smooth normals, each face weighted by its size; outward whichever way the face winds
      for (i = 0; i < idx.length; i += 3) {
        var a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2];
        var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
        var vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * (P[a] + P[b] + P[c]) + ny * (P[a + 1] + P[b + 1] + P[c + 1]) + nz * (P[a + 2] + P[b + 2] + P[c + 2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
        for (var q = 0; q < 3; q++) {
          var j = 3 * idx[i + q];
          N[j] += nx; N[j + 1] += ny; N[j + 2] += nz;
        }
      }
      // A fine, rough grain of stone, worked into the light: the slope of a
      // little noise tips each point's surface this way and that
      function bump(x, y, z) {
        return 0.66 * noise(7 * x + q, 7 * y, 7 * z) + 0.34 * noise(17 * (0.8 * y + 0.6 * z) + 5.2, 17 * (-0.8 * x + 0.36 * y - 0.48 * z), 17 * (-0.6 * x - 0.48 * y + 0.64 * z));
      }
      var data = new Float32Array(n * 7), e = 0.01;
      for (i = 0; i < n; i++) {
        var px = P[3 * i], py = P[3 * i + 1], pz = P[3 * i + 2];
        var l = Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]) || 1;
        var nx = N[3 * i] / l, ny = N[3 * i + 1] / l, nz = N[3 * i + 2] / l;
        var b0 = bump(px, py, pz);
        var gx = (bump(px + e, py, pz) - b0) / e, gy = (bump(px, py + e, pz) - b0) / e, gz = (bump(px, py, pz + e) - b0) / e;
        var gn = gx * nx + gy * ny + gz * nz;
        gx -= gn * nx; gy -= gn * ny; gz -= gn * nz;
        nx -= 0.03 * gx; ny -= 0.03 * gy; nz -= 0.03 * gz;
        l = Math.hypot(nx, ny, nz) || 1;
        data.set([px, py, pz, nx / l, ny / l, nz / l, A[i] * (0.82 + 0.36 * clamp(0.5 + 0.7 * b0))], 7 * i);
      }
      return { data: data, idx: new Uint16Array(idx.concat(sp.coarse)), fine: idx.length, coarse: sp.coarse.length };
    }

    var VS =
      'attribute vec3 aP;attribute vec3 aN;attribute float aA;' +
      'uniform mat3 uR;uniform float uS;' +
      'varying vec3 vN;varying float vA;' +
      'void main(){vec3 p=uR*aP;vN=uR*aN;vA=aA;gl_Position=vec4(p.xy*uS,-p.z*0.25,1.0);}';
    var FS =
      'precision mediump float;' +
      'varying vec3 vN;varying float vA;' +
      'uniform vec3 uL;uniform vec3 uB;' +
      'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
      'void main(){' +
      'vec3 n=normalize(vN);' +
      'float key=max(dot(n,uL),0.0);key=key*(0.92+0.08*key);' +
      'float rim=pow(1.0-max(n.z,0.0),2.2)*max(dot(n,uB),0.0);' +
      'vec3 col=vec3(0.41,0.395,0.38)*vA*(vec3(1.0,0.96,0.9)*key*1.45+vec3(0.022,0.024,0.032)+vec3(0.05,0.04,0.03)*max(-n.y,0.0))' +
      '+vec3(0.58,0.6,0.98)*rim*0.55;' +
      'col+=(hash(gl_FragCoord.xy)-0.5)*0.035;' +   // the grain
      'gl_FragColor=vec4(max(col,0.0),1.0);}';

    function shader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    }

    function init() {
      if (gl.isContextLost()) return;
      var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return;
      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      var geo = geometry({ levels: 5, rnd: rnd, off: 0, stretch: [1.3, 0.9, 1.02], craters: 20 });
      fine = geo.fine; coarse = geo.coarse;
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.data, gl.STATIC_DRAW);
      ibuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
      gl.useProgram(prog);
      ['aP', 'aN', 'aA'].forEach(function (k) { loc[k] = gl.getAttribLocation(prog, k); });
      ['uR', 'uS', 'uL', 'uB'].forEach(function (k) { loc[k] = gl.getUniformLocation(prog, k); });
      gl.enableVertexAttribArray(loc.aP);
      gl.enableVertexAttribArray(loc.aN);
      gl.enableVertexAttribArray(loc.aA);
      bind(buf, ibuf);
      gl.uniform1f(loc.uS, 1 / 1.75);                       // radius 1 is 1/3.5 of the canvas
      var l = [-0.86, 0.42, 0.3], b = [0.8, 0.15, -0.58];
      var nl = Math.hypot(l[0], l[1], l[2]), nb = Math.hypot(b[0], b[1], b[2]);
      gl.uniform3f(loc.uL, l[0] / nl, l[1] / nl, l[2] / nl);   // the light, low from the top left, so the relief shows
      gl.uniform3f(loc.uB, b[0] / nb, b[1] / nb, b[2] / nb);   // the rim, from behind on the right
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, 0);
      ready = true;
      drawnAt = null;
      if (sprReq) idle(buildSprites);
    }

    function bind(b, ib) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.vertexAttribPointer(loc.aP, 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(loc.aN, 3, gl.FLOAT, false, 28, 12);
      gl.vertexAttribPointer(loc.aA, 1, gl.FLOAT, false, 28, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    }

    /* Small stones for the space round the words: a few more shapes, each
       drawn once turning through `frames` steps, all onto one sheet (a 2D
       canvas) that the page then copies from, frame by frame */
    var sprReq = null;
    var SHAPES = [
      { stretch: [1.25, 0.95, 1.05], craters: 9, axis: [0.3, 1, 0.2] },
      { stretch: [1.05, 1, 0.92], craters: 14, axis: [1, 0.45, 0.3] },
      { stretch: [1.45, 0.82, 0.95], craters: 7, axis: [0.2, 0.7, 1] }
    ];
    // A row of frames per step, each when the page is idle, so building
    // them never holds the page up; the big stone's canvas is lent for each
    // step and given back at once
    var sprOut = null, sprStep = 0, sprGeo = null, COLS = 8;
    function buildSprites() {
      var o = sprReq;
      if (!ready || !o || gl.isContextLost()) return;
      var cell = o.cell, frames = o.frames, rows = Math.ceil(frames / COLS);
      var sh = (sprStep / rows) | 0, row = sprStep % rows, S = SHAPES[sh];
      if (!sprOut) {
        sprOut = document.createElement('canvas');
        sprOut.width = COLS * cell; sprOut.height = rows * SHAPES.length * cell;
      }
      if (row === 0 || !sprGeo) {
        var geo = geometry({ levels: 4, rnd: seeded(301 + 23 * sh), off: 5.3 * (sh + 1), stretch: S.stretch, craters: S.craters });
        sprGeo = { b: gl.createBuffer(), ib: gl.createBuffer(), n: geo.fine };
        gl.bindBuffer(gl.ARRAY_BUFFER, sprGeo.b); gl.bufferData(gl.ARRAY_BUFFER, geo.data, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sprGeo.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
      }
      cv.width = COLS * cell; cv.height = cell;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      bind(sprGeo.b, sprGeo.ib);
      var tilt = mul(axisAngle(1, 0, 0, 0.5 + 0.4 * sh), axisAngle(0, 0, 1, 0.7 * sh - 0.3));
      for (var c = 0; c < COLS; c++) {
        var f = row * COLS + c;
        if (f >= frames) break;
        gl.viewport(c * cell, 0, cell, cell);
        var R = mul(axisAngle(S.axis[0], S.axis[1], S.axis[2], TAU * f / frames), tilt);
        gl.uniformMatrix3fv(loc.uR, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]);
        gl.drawElements(gl.TRIANGLES, sprGeo.n, gl.UNSIGNED_SHORT, 0);
      }
      sprOut.getContext('2d').drawImage(cv, 0, (sh * rows + row) * cell);
      if (row === rows - 1) { gl.deleteBuffer(sprGeo.b); gl.deleteBuffer(sprGeo.ib); sprGeo = null; }
      cv.width = cv.height = Math.max(1, size);   // back to the big stone's own canvas
      bind(buf, ibuf);
      drawnAt = null;
      if (++sprStep < rows * SHAPES.length) { idle(buildSprites); return; }
      sprReq = null;
      o.done({ canvas: sprOut, cols: COLS, rows: rows, cell: cell, frames: frames, shapes: SHAPES.length });
    }

    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; }, false);
    cv.addEventListener('webglcontextrestored', init, false);
    function idle(f) { (window.requestIdleCallback || function (g) { return setTimeout(g, 300); })(f); }
    idle(init);

    // Rotation about an axis, row by row
    function axisAngle(x, y, z, a) {
      var l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      var c = Math.cos(a), s = Math.sin(a), t = 1 - c;
      return [t * x * x + c, t * x * y - s * z, t * x * z + s * y,
              t * x * y + s * z, t * y * y + c, t * y * z - s * x,
              t * x * z - s * y, t * y * z + s * x, t * z * z + c];
    }
    function mul(a, b) {
      var o = [];
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o.push(a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c]);
      return o;
    }
    var TILT = mul(axisAngle(1, 0, 0, 0.42), axisAngle(0, 0, 1, -0.3));

    return {
      // Ask for the sheet of small stones: o.cell (px a frame), o.frames
      // (steps in a turn) and o.done(sheet), called once it is drawn
      sprites: function (o) {
        sprReq = o;
        if (ready) idle(buildSprites);
      },
      // The canvas: px CSS px square, at the screen's pixel ratio (within reason)
      size: function (px, dpr) {
        var dev = Math.min(1100, Math.round(px * Math.min(dpr, 1.5)));
        if (dev === size) return;
        size = dev;
        drawnAt = null;
        cv.width = cv.height = dev;
        cv.style.width = cv.style.height = px + 'px';
      },
      // Show it turned by `turn` (radians) at k of its largest size (px
      // across, at that size). Returns how much the screen should scale
      // what is drawn, or 0 if there is nothing to show yet.
      draw: function (turn, k, px, now) {
        if (!ready || !size) return 0;
        // Draw a touch bigger than needed and let the page shrink it, so a
        // small change of size draws nothing; the slow turn is drawn at most
        // every 50ms, and only once it has moved most of a pixel
        var fits = drawnAt !== null && k <= drawnK && k > drawnK * 0.86;
        if (fits && (Math.abs(turn - drawnAt) * k * px < 0.7 || now - drawnT < 50)) return k / drawnK;
        drawnAt = turn; drawnT = now;
        drawnK = Math.min(1, k * 1.08);
        var R = mul(axisAngle(0.25, 1, 0.18, turn), TILT);
        var side = Math.max(2, Math.round(size * drawnK));
        gl.viewport(((size - side) / 2) | 0, ((size - side) / 2) | 0, side, side);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        // WebGL wants it column by column
        gl.uniformMatrix3fv(loc.uR, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]);
        // Under about 75 device pixels across the radius, the finer mesh adds nothing you can see
        if (side < 200) gl.drawElements(gl.TRIANGLES, coarse, gl.UNSIGNED_SHORT, fine * 2);
        else gl.drawElements(gl.TRIANGLES, fine, gl.UNSIGNED_SHORT, 0);
        return k / drawnK;
      }
    };
  }

  /* ---------------------------------------------------------------------
     Water on the name. MAYANK is drawn on a canvas laid exactly over its
     words (.hero-ripple), through a thin sheet of water that is never quite
     still: a few unseen bobbers drift about inside it, each swelling and
     fading on its own, and now and then a drop falls somewhere, so rings
     come and go across the letters. The pointer stirs it more: it lands
     with a drop, bobs where it stays, and leaves a wake of drops as it
     moves. The rings bend the letters and catch the light as they pass.
     The water is a small grid (a cell every CELL px) worked out on the CPU,
     a step every 1/60 s; the canvas draws the name, copied with its grain,
     bent by the water's slope, with the light that sweeps across it as it
     lands. Without WebGL it does nothing and the words show as they are.
     --------------------------------------------------------------------- */
  function createWater(host, span) {
    var CELL = 4;          // px of the name a cell of water covers
    var C2 = 0.3;          // how fast the rings spread (squared, cells a step)
    var DAMP = 0.985;      // how long they last: kept each step
    var AMP = 10;          // px the letters bend at most
    var LIGHT = 0.6;       // how much light the rings catch
    var SIG = 2.4;         // cells across a drop, and across a bobber
    // On its own
    var DRIFT = 4;         // bobbers drifting about inside the name
    var DRIFT_BOB = 0.055; // how hard each bobs at its strongest, each step
    var RAIN = [0.25, 0.7];        // a drop now and then: how big
    var RAIN_GAP = [250, 800];     // ms between them
    // Under the pointer
    var LAND = 1.4;        // the drop as the pointer lands
    var BOB = 0.1;         // how hard it bobs where it stays, each step
    var FREQ = 2.4;        // rings a second while it stays (about 55px apart)
    var WAKE = 0.5;        // a drop every WAKE_PX of the way as it moves
    var WAKE_PX = 18;
    var cv = document.createElement('canvas');
    cv.className = 'hero-ripple';
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    var gl = null, failed = false, U = {}, texT = null, texW = null;
    var grain = new Image(), grainOk = false;
    grain.onload = function () { grainOk = true; dirty = true; ready(); };
    grain.src = getComputedStyle(document.documentElement).getPropertyValue('--grain-mint').trim()
      .replace(/^url\(\s*["']?/, '').replace(/["']?\s*\)$/, '');
    var w = 0, h = 0, bw = 0, bh = 0, pad = 0, k = 1, gw = 0, gh = 0, cell = CELL;
    var h0 = null, h1 = null, damp = null, bytes = null;
    var dirty = true, on = false, acc = 0, last = 0, fontOk = false;
    var was = false, px = 0, py = 0, bob = 0, phase = 0, trav = 0;
    var alive = 0, rainAt = 0, drift = [];

    function rnd(a, b) { return a + Math.random() * (b - a); }

    function fit() {
      var fs = parseFloat(getComputedStyle(span).fontSize) || 100;
      pad = Math.round(0.14 * fs + 10);
      bw = span.offsetWidth;
      bh = span.offsetHeight;
      w = bw + 2 * pad;
      h = bh + 2 * pad;
      cv.style.left = (span.offsetLeft - pad) + 'px';
      cv.style.top = (span.offsetTop - pad) + 'px';
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
      // As sharp as the words (up to 3 device px a px), within a budget
      k = Math.min(3, window.devicePixelRatio || 1);
      if (w * h * k * k > 4.2e6) k = Math.sqrt(4.2e6 / (w * h));
      cv.width = Math.round(w * k);
      cv.height = Math.round(h * k);
      gw = Math.ceil(w / CELL);
      gh = Math.ceil(h / CELL);
      cell = w / gw;
      h0 = new Float32Array(gw * gh);
      h1 = new Float32Array(gw * gh);
      bytes = new Uint8Array(gw * gh * 4);
      // Still water at the edges, so the rings fade out there rather than
      // bounce back
      damp = new Float32Array(gw * gh);
      for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) {
        var e = Math.min(x, y, gw - 1 - x, gh - 1 - y);
        damp[y * gw + x] = DAMP * (e < 4 ? 0.82 + 0.045 * e : 1);
      }
      drift = [];
      for (var n = 0; n < DRIFT; n++) drift.push(bobber({}, true));
      dirty = true;
      if (on) off();
      ready();
    }

    // A bobber: somewhere inside the words, swelling and fading over a few
    // seconds while it wanders towards a spot of its own, then gone and
    // up again elsewhere
    function bobber(o, first) {
      o.x = rnd(0.05, 0.95) * bw;
      o.y = rnd(0.2, 0.8) * bh;
      o.vx = o.vy = 0;
      o.life = rnd(3500, 7500);
      o.age = first ? rnd(0, o.life) : 0;
      o.f = rnd(1.8, 3);
      o.ph = rnd(0, 6.283);
      o.spd = rnd(25, 70) / 60;
      aim(o);
      return o;
    }
    function aim(o) { o.tx = rnd(0.05, 0.95) * bw; o.ty = rnd(0.2, 0.8) * bh; }

    // Get the canvas and the name on it ready while the page is idle
    var prep = 0;
    function ready() {
      if (prep || failed || !window.requestIdleCallback) return;
      prep = requestIdleCallback(function () {
        prep = 0;
        if (on || !w || !fonts()) return;
        if (!gl && !init()) { failed = true; gl = null; return; }
        if (dirty) paint();
      }, { timeout: 4000 });
    }

    // The canvas copies the words only once their font is in, or it would
    // show them in another
    function fonts() {
      if (!fontOk) {
        var cs = getComputedStyle(span);
        fontOk = !document.fonts || document.fonts.check(cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, 'MAYANK');
        if (fontOk) dirty = true;
      }
      return fontOk;
    }

    function init() {
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) return false;
      function sh(type, src) {
        var o = gl.createShader(type);
        gl.shaderSource(o, src);
        gl.compileShader(o);
        return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null;
      }
      var vs = sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main() { v = vec2(0.5 + 0.5 * p.x, 0.5 - 0.5 * p.y); gl_Position = vec4(p, 0.0, 1.0); }');
      var fsh = sh(gl.FRAGMENT_SHADER, [
        'precision highp float;',
        'uniform sampler2D uText, uWave;',
        'uniform vec2 uPx;',
        'uniform vec4 uBand;',
        'uniform float uAmp, uLight;',
        'varying vec2 v;',
        'void main() {',
        '  vec2 s = texture2D(uWave, v).rg * 2.0 - 1.0;',          // the water's slope
        '  vec2 q = v - s * uAmp * uPx;',
        '  vec4 c = texture2D(uText, q);',                          // the name, seen through it
        '  vec3 col = c.rgb;',
        // The light that sweeps across the words as they land, as the
        // copy of them with its band would show it (.hero-shine): a
        // gradient at 105deg in a box the band's width (uBand.z) and the
        // line's height (uBand.w), from uBand.xy
        '  if (uBand.z > 0.0) {',
        '    vec2 p = q / uPx - uBand.xy;',
        '    if (p.x > 0.0 && p.x < uBand.z) {',
        '      float t = dot(p - 0.5 * uBand.zw, vec2(0.96593, 0.25882)) / (0.96593 * uBand.z + 0.25882 * uBand.w) + 0.5;',
        '      float u = min(t, 1.0 - t);',
        '      float a = u <= 0.18 ? 0.0 : (u < 0.35 ? 0.4 * (u - 0.18) / 0.17 : (u < 0.45 ? 0.4 + 0.6 * (u - 0.35) / 0.1 : 1.0));',
        '      col = mix(col, vec3(c.a), a);',
        '    }',
        '  }',
        '  float l = dot(s, vec2(-0.55, -0.83));',                  // light from the top left
        '  col += c.a * (vec3(0.95, 1.0, 0.97) * max(l, 0.0) - vec3(0.12, 0.18, 0.15) * max(-l, 0.0)) * uLight;',
        '  gl_FragColor = vec4(clamp(col, 0.0, c.a), c.a);',
        '}'
      ].join('\n'));
      if (!vs || !fsh) return false;
      var pr = gl.createProgram();
      gl.attachShader(pr, vs);
      gl.attachShader(pr, fsh);
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var at = gl.getAttribLocation(pr, 'p');
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      ['uText', 'uWave', 'uPx', 'uBand', 'uAmp', 'uLight'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      function tex(unit) {
        var t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      }
      texT = tex(0);
      texW = tex(1);
      gl.uniform1i(U.uText, 0);
      gl.uniform1i(U.uWave, 1);
      return true;
    }

    // The name as the words show it: the same letters, size and place, in
    // the mint with its grain (tiles of 200px from the words' corner)
    function paint() {
      var t = document.createElement('canvas');
      t.width = cv.width;
      t.height = cv.height;
      var g = t.getContext('2d'), cs = getComputedStyle(span);
      var fs = parseFloat(cs.fontSize);
      var text = '';
      for (var n = span.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) text += n.nodeValue;
      text = text.trim().toUpperCase();
      g.setTransform(k, 0, 0, k, 0, 0);
      g.font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
      if ('letterSpacing' in g) g.letterSpacing = (parseFloat(cs.letterSpacing) || 0) + 'px';
      var m = g.measureText(text);
      var lh = parseFloat(cs.lineHeight);
      if (!(lh > 0)) lh = span.offsetHeight;
      var asc = m.fontBoundingBoxAscent || 0.9 * fs, dsc = m.fontBoundingBoxDescent || 0.25 * fs;
      // The words' colour and grain stop at their box, which cuts the
      // tops of the capitals a little; so here too
      g.beginPath();
      g.rect(pad, pad, bw, bh);
      g.clip();
      g.fillStyle = cs.color;
      g.fillText(text, pad, pad + (lh - asc - dsc) / 2 + asc);
      if (grainOk) {
        var gc = document.createElement('canvas');
        gc.width = gc.height = Math.round(200 * k);
        gc.getContext('2d').drawImage(grain, 0, 0, gc.width, gc.height);
        g.setTransform(1, 0, 0, 1, pad * k, pad * k);
        g.globalCompositeOperation = 'source-in';   // (still inside the clip)
        g.fillStyle = g.createPattern(gc, 'repeat');
        g.fillRect(-pad * k, -pad * k, t.width, t.height);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texT);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      dirty = false;
    }

    // Water pushed down at x, y (px across the words): still, a drop
    // landing (both steps); moving, a push (the last)
    function press(x0, y0, amt, still) {
      var cx = (x0 + pad) / cell - 0.5, cy = (y0 + pad) / cell - 0.5, r = Math.ceil(SIG * 2.6);
      for (var y = Math.max(1, Math.floor(cy - r)); y <= Math.min(gh - 2, Math.ceil(cy + r)); y++) {
        for (var x = Math.max(1, Math.floor(cx - r)); x <= Math.min(gw - 2, Math.ceil(cx + r)); x++) {
          var d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy), i = y * gw + x;
          var a = amt * Math.exp(-d2 / (2 * SIG * SIG));
          if (still) h0[i] -= a;
          h1[i] -= a;
        }
      }
    }

    function step() {
      for (var y = 1; y < gh - 1; y++) {
        for (var x = 1, i = y * gw + 1; x < gw - 1; x++, i++) {
          var c = h1[i];
          h0[i] = (2 * c - h0[i] + C2 * (h1[i - 1] + h1[i + 1] + h1[i - gw] + h1[i + gw] - 4 * c)) * damp[i];
        }
      }
      var sw = h0; h0 = h1; h1 = sw;
    }

    // One step of the water's own life: the bobbers drift and bob, and
    // now and then a drop falls
    function stir(now) {
      for (var n = 0; n < drift.length; n++) {
        var o = drift[n];
        o.age += 16.667;
        if (o.age >= o.life) { bobber(o, false); continue; }
        var dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy);
        if (d < 12) aim(o);
        else {
          o.vx += (dx / d * o.spd - o.vx) * 0.03;
          o.vy += (dy / d * o.spd - o.vy) * 0.03;
        }
        o.x += o.vx;
        o.y += o.vy;
        o.ph += 2 * Math.PI * o.f / 60;
        var env = Math.sin(Math.PI * o.age / o.life);
        press(o.x, o.y, DRIFT_BOB * alive * env * env * Math.sin(o.ph), false);
      }
      if (now >= rainAt) {
        if (rainAt) press(rnd(0.03, 0.97) * bw, rnd(0.12, 0.88) * bh, alive * rnd(RAIN[0], RAIN[1]), true);
        rainAt = now + rnd(RAIN_GAP[0], RAIN_GAP[1]);
      }
    }

    function show(band, bandW) {
      gl.viewport(0, 0, cv.width, cv.height);
      for (var y = 0; y < gh; y++) {
        for (var x = 0; x < gw; x++) {
          var i = y * gw + x, j = i * 4;
          var sx = x > 0 && x < gw - 1 ? 165 * (h1[i + 1] - h1[i - 1]) : 0;
          var sy = y > 0 && y < gh - 1 ? 165 * (h1[i + gw] - h1[i - gw]) : 0;
          bytes[j] = Math.max(0, Math.min(255, Math.round(128 + sx)));
          bytes[j + 1] = Math.max(0, Math.min(255, Math.round(128 + sy)));
          bytes[j + 2] = 128;
          bytes[j + 3] = 255;
        }
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texW);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      gl.uniform2f(U.uPx, 1 / w, 1 / h);
      gl.uniform4f(U.uBand, pad + band, pad, bandW, bh);
      gl.uniform1f(U.uAmp, AMP);
      gl.uniform1f(U.uLight, LIGHT);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function off() {
      on = false;
      cv.style.display = 'none';
      span.style.opacity = '';
      if (h0) { h0.fill(0); h1.fill(0); }
      alive = 0;
      bob = 0;
      was = false;
    }

    return {
      fit: fit,
      // Each frame: ok, while the name can be seen and the page isn't
      // frozen; over, x and y: the pointer on the name; band and bandW: the
      // light's band across the words (its left, px from where they start,
      // and its width; 0 when there is none)
      run: function (now, ok, over, x, y, band, bandW) {
        if (!ok || failed || !w || !fonts()) { if (on) off(); return; }
        if (!on) {
          if (!gl && !init()) { failed = true; gl = null; return; }
          if (dirty) paint();
          on = true;
          last = now;
          acc = 0;
          show(band, bandW);
          cv.style.display = 'block';
          span.style.opacity = '0';
        } else if (dirty) paint();
        if (over) {
          if (!was) { press(x, y, LAND, true); trav = 0; }
          else {
            trav += Math.hypot(x - px, y - py);
            if (trav > WAKE_PX) { press(x, y, WAKE, true); trav = 0; }
          }
          px = x; py = y;
        }
        was = over;
        acc += Math.min(100, now - last);
        last = now;
        for (var n = 0; acc >= 16.667 && n < 4; n++) {
          // The water comes alive over a couple of seconds once it is on;
          // under the pointer the bob comes up over about half a second
          // and eases away when it leaves
          alive += (1 - alive) * 0.012;
          bob += ((over ? 1 : 0) - bob) * 0.06;
          phase += 2 * Math.PI * FREQ / 60;
          if (bob > 0.01) press(px, py, BOB * bob * Math.sin(phase), false);
          stir(now);
          step();
          acc -= 16.667;
        }
        if (acc > 16.667) acc = 0;
        show(band, bandW);
      }
    };
  }

  /* ---------------------------------------------------------------------
     01–03 · Story — one camera, one shot
     A. The name turns to the tagline on the invisible cuboid (at rest
        the name stays; scrolling rolls it round to the tagline), in a
        field of stones and dust that floats both
        far behind them and close to the camera; the camera creeps in and
        swings a little round to the side, so the layers of it show.
     B. The rope comes in from the back left down the cuboid's hollow
        middle, behind the words; the camera eases back a little.
     C. The camera swings round until it faces the words square on, so
        the rope becomes a straight line across the screen.
     D. The camera moves on to where the journey starts while the rope's
        head waits; the words slide off to the left and fade.
     E. The rope runs on, a fine cable now, between two rows of cards:
        each card assembles from particles as the rope reaches it, above
        the rope, then below, then above again.
     F. The camera follows the rope through the journey, its angle
        drifting a little as it goes, with dust floating in the space
        behind the cards.
     G. Towards the last card the camera tilts, so the timeline runs down
        to the right, and the rope runs on out of the frame. The camera
        stops while the last card forms and for a moment to read it; a
        meteoroid hangs far back at the top right.
     H. Then the camera flies straight at the meteoroid, levelling as it
        goes: the stone grows, and the last card and the rope, as they
        were, slide away past the camera, the dust streaming by. The work
        scrolls in over this same shot (the stage stays pinned behind it),
        the camera still drifting in towards the meteoroid behind the title
        and cards.
     --------------------------------------------------------------------- */
  (function story() {
    var section = document.querySelector('[data-story]');
    if (!section || !motion) return;

    var stage = section.querySelector('[data-stage]');
    var view = section.querySelector('[data-view]');
    var hero = section.querySelector('[data-hero]');
    var cuboid = section.querySelector('[data-cuboid]');
    var front = section.querySelector('[data-face="front"]');
    var tagFace = section.querySelector('[data-face="bottom"]');
    var nameText = front.querySelector('[data-face-text]');
    var tagText = tagFace.querySelector('[data-face-text]');
    var nameSpan = nameText.querySelector('[data-fit]');
    var tagLines = slice(tagText.querySelectorAll('[data-fit]'));

    var role = front.querySelector('[data-role]');
    var faceTexts = [nameText, tagText, role];   // the role goes with the name

    // Two faces: the name (0) in front and the tagline (1) underneath.
    // Scrolling down turns the cuboid forwards a face: the name rolls up
    // and the tagline comes up from underneath into its place, so the
    // words go up with the scroll. At rest it stays on the name. Angles in
    // degrees.
    var NT = 1;   // turns the scroll takes the words through

    // A light runs across the words, left to right, as each face comes to
    // rest in front of you: a copy of each line over it (.hero-shine),
    // painted with a bright band, moved by --sx (px across the face's
    // words) from where each line starts (--ox)
    var lit = [nameText, tagText];
    lit.forEach(function (el) {
      slice(el.querySelectorAll('[data-fit]')).forEach(function (row) {
        var copy = document.createElement('span');
        copy.className = 'hero-shine';
        copy.setAttribute('aria-hidden', 'true');
        slice(row.childNodes).forEach(function (n) { copy.appendChild(n.cloneNode(true)); });
        row.appendChild(copy);
      });
    });
    var SH = { face: -2, t0: 0, dur: 1250, first: true, w: [0, 0], sw: [0, 0], ox: 0 };
    // The name is seen through water (createWater), which the pointer over
    // it stirs: where it is, in px across the words in their own flat
    // terms, whatever angle they are seen at
    var HV = { over: false, x: 0, y: 0 };
    var water = createWater(nameText, nameSpan);
    nameSpan.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      HV.over = true;
      HV.x = e.offsetX;
      HV.y = e.offsetY;
    });
    nameSpan.addEventListener('pointerleave', function () { HV.over = false; });

    var I = { a: 0, from: 0, to: 0, t0: 0, dur: 0, scroll: false, cur: 0 };
    // How far through its turn the scroll has taken turn j (0 the name to
    // the tagline) at t
    function turnQ(j, t) { return clamp((t - M.rot0 - j * M.fStep) / M.fTurn); }
    // How many faces the scroll has turned the words by at t: 0 to NT
    function faceSteps(t) {
      var g = 0;
      for (var j = 0; j < NT; j++) g += easeInOut(turnQ(j, t));
      return g;
    }
    // Back at the top the words turn back to the name, from wherever the
    // scroll left them, and stay there
    function turning(now) {
      if (I.scroll) {
        I.scroll = false;
        I.a = I.cur;
        if (Math.abs(I.a) > 0.5) { I.from = I.a; I.to = 0; I.t0 = now; I.dur = 600; }
        else { I.a = 0; I.dur = 0; }
      }
      if (I.dur > 0) {
        var u = clamp((now - I.t0) / I.dur);
        I.a = lerp(I.from, I.to, easeInOut(u));
        if (u >= 1) { I.a = 0; I.dur = 0; }
      }
      return I.a;
    }
    var plane = section.querySelector('[data-plane]');
    var world = section.querySelector('[data-world]');
    var journey = section.querySelector('[data-journey]');
    var panels = slice(section.querySelectorAll('[data-panel]'));
    var header = document.querySelector('.site-header');
    var cam = createCamera();
    var path = createPath();
    var rope = createRope(section.querySelector('[data-rope]'));
    var cellsCv = section.querySelector('[data-cells]'), dustCv = section.querySelector('[data-dust]');
    var cells = createCells(cellsCv);
    var dust = createDust(dustCv);
    var rockCv = section.querySelector('[data-rock]');
    var rock = rockCv ? createRock(rockCv) : null;
    var space = createSpace();
    var sheetAsked = false;
    var work = document.querySelector('[data-cases]');   // scrolls in over the last shot
    var SIDE = Math.PI / 2;          // camera yaw that faces the words square on
    var COLN = PASTEL.length + 1;    // dust colours: the pastels and white

    var W = 0, H = 0;
    var M = {};
    var inView = true;
    var ts = null, tsT = 0;          // scroll inside the section, eased
    var headS = null;                // scroll -> how far along the route the head is
    var prevHead = null, headVel = 0, spin = 0, roll = 0.4;
    var breaks = [];
    var Q = {}, C3 = {};
    var pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, d: 1, roll: 0 };
    var side = { x: 0, y: 0, z: 0, yaw: SIDE, pitch: 0, d: 1, roll: 0 };
    var ROCK = null;                 // the meteoroid: where it is in the world, and how big
    var leave = 1;                   // how much of the last shot is still on screen as it scrolls away
    var RQ = {};

    // Fit the words to the faces. The cuboid is as deep as a face is tall,
    // so each face arrives at the size the one before left at. On a phone
    // it is a cube: every face square, its words on more lines (each
    // .hero-seg on its own), as large as the square allows.
    function fitHero(mobile) {
      var faceW = cuboid.offsetWidth;
      nameText.style.fontSize = '100px';
      var nameSize = 100 * faceW * 0.92 / nameSpan.offsetWidth;
      nameText.style.fontSize = nameSize.toFixed(2) + 'px';
      tagText.style.fontSize = '100px';
      var widest = 0;
      tagLines.forEach(function (l) { widest = Math.max(widest, l.offsetWidth); });
      var tagSize = 100 * faceW * 0.9 / widest, ch;
      if (mobile) {
        ch = faceW;
        tagSize = Math.min(100 * faceW * 0.86 / widest, 100 * ch * 0.66 / tagText.offsetHeight);
      } else ch = Math.max(nameSize * 0.86, tagSize * 2.25);
      tagText.style.fontSize = tagSize.toFixed(2) + 'px';
      hero.style.setProperty('--ch', ch.toFixed(2) + 'px');
      // What he does, small, under the name at its right edge
      var o = offsetIn(nameSpan, front);
      role.style.fontSize = Math.max(10, 0.066 * nameSize).toFixed(2) + 'px';
      role.style.right = (faceW - o[0] - nameSpan.offsetWidth + 0.012 * nameSize).toFixed(1) + 'px';
      role.style.top = (o[1] + nameSpan.offsetHeight + 0.03 * nameSize).toFixed(1) + 'px';
      // The light's band is half as wide as the words it crosses
      lit.forEach(function (el, k) {
        var face = el.parentNode, at = offsetIn(el, face)[0];
        SH.w[k] = el.offsetWidth;
        SH.sw[k] = 0.5 * SH.w[k];
        el.style.setProperty('--sw', SH.sw[k].toFixed(1) + 'px');
        slice(el.querySelectorAll('[data-fit]')).forEach(function (row) {
          var ox = offsetIn(row, face)[0] - at;
          row.style.setProperty('--ox', ox.toFixed(1) + 'px');
          if (row === nameSpan) SH.ox = ox;
        });
      });
      water.fit();
      return { cw: faceW, ch: ch };
    }

    // How far the middle of a capital sits below the middle of its line
    // box (em), from the font's own measurements
    function capOffset() {
      var cs = getComputedStyle(tagText);
      var c = document.createElement('canvas').getContext('2d');
      if (!c) return 0;
      c.font = cs.fontWeight + ' 100px ' + cs.fontFamily;
      var m = c.measureText('H');
      if (!m.fontBoundingBoxAscent) return 0;
      return (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent - m.actualBoundingBoxAscent) / 200;
    }

    function offsetIn(el, anc) {
      var x = 0, y = 0;
      while (el && el !== anc) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
      return [x, y];
    }

    function toneOf(el) {
      var m = /#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(getComputedStyle(el).getPropertyValue('--tone'));
      return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [160, 160, 160];
    }

    function mkPose(x, y, z, yaw, pitch, d, roll) { return { x: x, y: y, z: z, yaw: yaw, pitch: pitch, d: d, roll: roll || 0 }; }

    // Aim the opening shot so the face you see sits in the middle
    function centreHero(cw, ch, yaw, pitch, F) {
      var ax = -ch / 2, ay = 0, az = 0;
      for (var it = 0; it < 16; it++) {
        cam.set(ax, ay, az, yaw, pitch, F);
        var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (var c = 0; c < 4; c++) {
          cam.project(-ch / 2, (c & 1 ? 1 : -1) * ch / 2, (c & 2 ? 1 : -1) * cw / 2, Q);
          x0 = Math.min(x0, Q.x); x1 = Math.max(x1, Q.x);
          y0 = Math.min(y0, Q.y); y1 = Math.max(y1, Q.y);
        }
        var dx = (x0 + x1) / 2 - W / 2, dy = (y0 + y1) / 2 - H / 2;
        ax += dx * cam.rx + dy * cam.ux;
        ay += dx * cam.ry + dy * cam.uy;
        az += dx * cam.rz + dy * cam.uz;
      }
      return { x: ax, y: ay, z: az };
    }

    // Where along the cuboid's axis the head is just off the left edge
    function entryZ(P0, margin) {
      var lo = path.g.Z0, hi = 0;
      cam.set(P0.x, P0.y, P0.z, P0.yaw, P0.pitch, P0.d, P0.roll);
      for (var it = 0; it < 40; it++) {
        var mid = (lo + hi) / 2;
        cam.project(0, 0, mid, Q);
        if (Q.d > 1 && Q.x > -margin) hi = mid; else lo = mid;
      }
      return lo;
    }

    // Scroll at which the head reaches s
    function scrollAtHead(s) {
      var lo = M.k0, hi = M.k3 + 60 * H;
      for (var it = 0; it < 50; it++) {
        var mid = (lo + hi) / 2;
        if (headS(mid) < s) lo = mid; else hi = mid;
      }
      return hi;
    }

    function breakAfter(s) {
      for (var i = 0; i < breaks.length; i++) if (breaks[i] > s + 1e-6) return breaks[i];
      return Infinity;
    }

    // The rope's colour at s: the pastels in turn along the journey, held
    // once it turns down
    function colourAt(s) { return pastelAt((Math.min(path.xAt(s), M.zRun) - M.palZ0) / M.palStep); }
    // ...and its opacity, d behind the head: full near it, fading towards
    // the tail once the rope is long enough to cross the screen
    function alphaFor(d) { return 1 - 0.66 * smoothstep(0.2 * W, 1.1 * W, d); }

    // Where the camera looks along the journey at scroll t, with the head at
    // z = hz. It waits until the head is `lead` right of the middle and
    // follows it round to square on; then it moves on by itself to the
    // journey's first edge (the head waits there), and follows the head
    // again once it is `leadJ` past that.
    function camZ(t, hz) {
      var c = ramp(hz - M.lead, 0.15 * W);
      if (t > M.k2) {
        c = lerp(M.c2, M.cam0, easeInOut(clamp((t - M.k2) / (M.k3 - M.k2)))) +
          ramp(hz - M.leadJ - M.cam0, 0.15 * W);
      }
      return c;
    }

    var sectionTop = function () { return section.getBoundingClientRect().top + window.scrollY; };
    anchors.top = function () { return 0; };
    anchors.journey = function () { return sectionTop() + M.jAt; };

    function measure() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      var mobile = W <= 760;
      M.dpr = Math.min(window.devicePixelRatio || 1, 2);
      var dims = fitHero(mobile);
      var cw = dims.cw, ch = dims.ch;
      var F = 1.25 * cw;               // the old cuboid's perspective
      M.F = F;
      cam.F = F; cam.W = W; cam.H = H;
      view.style.perspective = plane.style.perspective = F.toFixed(1) + 'px';
      M.cw = cw; M.ch = ch;

      /* The world: the cuboid's centre is the origin and its long axis runs
         along z. The rope runs down that axis, through the cuboid's hollow
         middle, and on along the journey, whose cards stand in the same
         plane (x = 0) in two rows, one above the rope and one below it,
         turn and turn about. Journey positions below are z. */
      M.xJ = cw / 2 + (mobile ? 0.16 : 0.12) * W;   // the first card starts clear of the words
      M.rHero = clamp(0.0062 * H, 4, 7);               // bundle radius through the cuboid
      M.rLine = mobile ? 2.3 : clamp(0.0034 * H, 2.6, 3.8);   // ...and the fine cable along the journey
      M.band = Math.round(2 * M.rLine + 4);            // the rope's lane between the rows
      M.CW = panels[0].offsetWidth;
      M.CH = panels[0].offsetHeight;
      panels.forEach(function (el, i) {
        el.style.left = (i * M.CW) + 'px';
        el.style.top = (i % 2 ? M.CH + M.band : 0) + 'px';
      });
      journey.style.width = (panels.length * M.CW) + 'px';
      journey.style.height = (2 * M.CH + M.band) + 'px';
      journey.style.setProperty('--rope-band', M.band + 'px');
      // The journey's top left corner sits at (0, -(CH + band/2), xJ) and
      // the element turns to face along x, so its width runs along z
      journey.style.transform = 'translate3d(0px,' + (-(M.CH + M.band / 2)) + 'px,' + M.xJ.toFixed(2) + 'px) rotateY(-90deg)';
      M.panelX = panels.map(function (p, i) { return M.xJ + i * M.CW; });
      M.x5 = M.xJ + panels.length * M.CW;
      M.R2 = clamp(0.13 * H, 70, 140);              // sets where the camera stops past the last card
      // As the rope cuts through the tagline its two lines open round it,
      // each moving this far from where it rests (em), so the rope runs
      // through the middle of a clear gap...
      var tagPx = parseFloat(tagText.style.fontSize);
      M.part = Math.max(0.5, 0.26 + 2.4 * M.rHero / tagPx);
      // ...slide well apart, the upper line to the left and the lower one to
      // the right (em; a share of the face), so as the camera moves on the
      // upper line leaves first...
      M.slide = (mobile ? 0.12 : 0.15) * cw / tagPx;
      // ...and settle a little smaller
      M.shrink = 0.18;
      // Capitals sit a touch off the middle of their line box: this puts
      // them back on it, so the gap is centred on the rope (em)
      M.capFix = capOffset();
      M.zRun = M.x5 + Math.max(0.32 * M.CW, M.R2 + 0.04 * W);   // the camera follows the head to here, a little past the last card
      path.build({ Z0: -6.5 * cw });
      breaks = M.panelX.concat([M.x5]).map(path.sAtX).sort(function (a, b) { return a - b; });
      // Its colours change once a card, and never match the card beside it
      M.palStep = M.CW;
      M.palZ0 = M.xJ - M.CW;

      // Particles: flight, scatter, and lag away from the rope
      var a = mobile ? 0.5 : 1;
      M.L = 0.34 * a * M.CW; M.J = 0.18 * a * M.CW; M.Yk = 0.14 * a * M.CW;
      M.full = M.L + M.J + M.Yk;
      M.ahead = 0.2 * M.full;          // particles start arriving just ahead of the head

      // Camera
      var yaw0 = 56 * RAD, pitch0 = (mobile ? 3 : 4) * RAD;
      var aim = centreHero(cw, ch, yaw0, pitch0, F);
      M.P0 = mkPose(aim.x, aim.y, aim.z, yaw0, pitch0, F);
      // The opening move, from this shot to square on, all in one: the
      // camera creeps in as the words turn, banking a little; then, as the
      // rope cuts through, it draws back and rises, banking the other way,
      // and swings round to settle square on (distances are world px,
      // angles radians)
      M.push = 0.06 * F;
      M.pull = (mobile ? 0.14 : 0.24) * F;
      M.crane = (mobile ? 1.5 : 2.5) * RAD;
      M.bank0 = -2.2 * RAD;
      M.bank1 = (mobile ? 2 : 3.2) * RAD;
      // ...and first swings a little further round to the side, so the
      // words show their depth and the space round them its layers
      M.orbit = (mobile ? -3 : -5) * RAD;
      // ...and each turn of the words as you scroll swings it a little,
      // one way and then the other, tips it and draws it in, so the space
      // round the words moves with them
      M.turnYaw = (mobile ? 2.4 : 4) * RAD;
      M.turnPitch = (mobile ? 1 : 1.8) * RAD;
      M.turnRoll = (mobile ? 1.2 : 1.8) * RAD;
      M.turnPush = 0.05 * F;
      side.d = F;                      // square on, the journey is drawn at 1:1
      M.lead = (mobile ? 0.62 : 0.38) * W;   // the head, right of the middle, as the words turn
      M.cam0 = M.xJ + W / 2;           // the first card's edge on the screen's edge
      // Along the journey the head runs at hp of the width (the camera's
      // ease lags 0.075W behind leadJ). A phone shows one card at a time,
      // so there the head runs just off the right edge and each card has
      // formed, words and all, by the time it is in the middle.
      var hp = mobile ? 1.12 : 0.84;
      M.leadJ = (hp - 0.5 - 0.075) * W;
      M.v = mobile ? 0.72 : 1;         // world px per px of scroll along the journey: slower on a phone, to read
      // The angle drifts a few degrees either way as the camera moves on
      M.swayYaw = (mobile ? 2.6 : 5) * RAD;
      M.swayPitch = (mobile ? 0.8 : 1.2) * RAD;   // little: the camera pans up and down to each card as well (below)
      M.swayP = 2.8 * M.CW;
      // ...and it pans gently up and down with the cards, towards the
      // middle of each in turn (panK of the way), so the one you are reading
      // sits near the middle of the screen, clear of the header. On a wide
      // screen it goes down to a lower card only as far as keeps the upper
      // row clear of the header (a phone shows one card at a time)
      var panK = mobile ? 0.5 : 0.55;
      M.panA = panK * (M.CH + M.band) / 2;
      M.panD = mobile ? M.panA : clamp(H / 2 - M.CH - M.band / 2 - (header ? header.offsetHeight : 0) - 24 - F * Math.tan(M.swayPitch), 0, M.panA);
      M.fly = null;                    // H: the flight to the meteoroid, set below
      // G: how far the camera tilts at the end of the journey
      M.tilt = -(mobile ? 13 : 10) * RAD;   // the right side down

      // Scroll map, in px of scroll inside the section
      // A: the faces, one a turn: each turn takes fTurn, and the next
      // starts fStep after it (the rest of the step, you read the face).
      // The name turns to the tagline straight away, and the tagline is
      // read while the camera creeps in, till rot1
      M.rot0 = 0.06 * H;
      M.fTurn = 0.42 * H; M.fStep = 0.66 * H;
      M.rot1 = M.rot0 + M.fStep + M.fTurn;
      M.k0 = M.rot1 - 0.06 * H;                  // B: the rope starts in
      M.k1 = M.k0 + 1.1 * H;                     // C: the camera swings round
      M.k2 = M.k1 + 1.1 * H;                     // D: square on
      var z1 = 0.45 * cw;
      var z2 = Math.min(Math.max(z1 + 0.1 * W, M.lead + 0.05 * W), M.xJ - 0.02 * W);
      M.c2 = ramp(z2 - M.lead, 0.15 * W);         // where the camera is then
      M.k3 = M.k2 + (mobile ? 1.1 : 1.2) * H;    // E: the camera reaches the journey's first edge
      var zA = M.xJ + 0.06 * W;                  // ...as the head starts on the first card
      var z0 = path.g.Z0;
      // F: along the journey the head (and the camera with it) all but stops
      // at each card once its words are in (on a phone, once it is also in
      // the middle of the screen), drifting on a little while you read it,
      // then moves on to the next. The last card has a stop of its own (G).
      var kt = [M.k0, M.k1, M.k2, M.k3];
      var kz = [entryZ(copyPose(poseAt(M.k0, 0)), 0.04 * W + 30), z1, z2, zA];
      var zRead = 0.85 * M.CW + 0.887 * M.full;   // the card's words are in, with the head this far past its left edge
      if (mobile) zRead = Math.max(zRead, 0.5 * M.CW + (hp - 0.5) * W);
      var dwell = (mobile ? 0.5 : 0.4) * H, drift = 0.05 * M.CW;
      for (var di = 0; di < panels.length - 1; di++) {
        var zd = M.panelX[di] + zRead;
        kt.push(kt[kt.length - 1] + (zd - drift - kz[kz.length - 1]) / M.v);
        kz.push(zd - drift);
        kt.push(kt[kt.length - 1] + dwell);
        kz.push(zd + drift);
      }
      kt.push(kt[kt.length - 1] + H);
      kz.push(kz[kz.length - 1] + M.v * H);
      headS = monotone(kt, kz.map(function (z) { return z - z0; }));
      M.jAt = scrollAtHead(path.sAtX(M.cam0 + M.leadJ));   // the Journey link: the first cards in view
      // The camera tilts from about a card before the last one to where it
      // stops
      M.tiltC1 = camZ(M.k3 + 1, M.zRun);
      M.tiltC0 = M.tiltC1 - 1.3 * M.CW;

      // G: the camera stops as the rope falls away past the last card,
      // with the card in view, and holds while the card forms and for a
      // pause to read it.
      M.headL = clamp(0.1 * W, 90, 170);
      M.stopR = 0.25 * W;                         // how gently the camera stops
      // When (in scroll) the camera has panned to each card: half way
      // through the head's stop at it; the last one as the head reaches it,
      // before the camera stops
      M.panT = M.panelX.map(function (x, i) {
        return i < panels.length - 1 ? (kt[4 + 2 * i] + kt[5 + 2 * i]) / 2
          : scrollAtHead(path.sAtX(Math.min(x + zRead, M.zRun - 0.1 * M.stopR)));
      });
      M.sRead = path.sAtX(M.x5 + 1.15 * M.full - M.ahead);   // the last card is in, words, grain and all
      M.z0 = Math.max(scrollAtHead(M.sRead), scrollAtHead(path.sAtX(M.zRun + M.stopR / 2))) + (mobile ? 0.5 : 0.42) * H;
      // H: then it flies on until zF. The work starts in from the bottom of
      // the screen at zW, near the end of the flight, and the stage stays
      // pinned behind it until it has gone by
      M.zF = M.z0 + (mobile ? 1.5 : 1.4) * H;
      M.zW = M.zF - 0.45 * H;
      var workH = 0;
      if (work) {
        work.style.marginTop = '';
        workH = work.offsetHeight;
        work.style.marginTop = (-workH) + 'px';
      }
      M.end = Math.max(M.zF + 0.1 * H, M.zW + workH);
      section.style.height = Math.round(M.end + H) + 'px';
      M.rockIn0 = scrollAtHead(path.sAtX(M.x5 - 0.6 * M.CW));   // the meteoroid fades in as the last card forms
      M.rockIn1 = M.z0 - 0.15 * H;
      // The rope runs on out of the frame meanwhile and keeps going: its
      // head stays past the right edge of the frame all through the flight
      // (sStop: past where the rope leaves the frame from the hold to the
      // end, as the camera flies on to the right), so it is never left
      // hanging on screen. The fade towards its tail is measured from where
      // it leaves the frame at the hold (sFade), so the stretch you see stays
      // as bright as it was.
      var hold = poseAt(M.z0 - 1, M.zRun);
      var sBase = path.sAtX(M.x5);
      function exitAt(p) {
        cam.set(p.x, p.y, p.z, p.yaw, p.pitch, p.d, p.roll);
        var lo = sBase, hi = sBase + 10 * W;
        for (var it = 0; it < 40; it++) {
          var mid = (lo + hi) / 2;
          path.at(mid, C3);
          cam.project(C3.x, C3.y, C3.z, Q);
          if (Q.d > 1 && Q.x < W && Q.y < H) lo = mid; else hi = mid;
        }
        return lo + 0.12 * W;
      }
      M.sFade = exitAt(hold);
      planFlight(mobile, copyPose(hold));
      M.sStop = M.sFade;
      for (var fq = 1; fq <= 16; fq++) M.sStop = Math.max(M.sStop, exitAt(poseAt(M.z0 + (M.end - M.z0) * fq / 16, M.zRun)));

      // The rope is as it was through the words, then draws into a fine,
      // tightly wound cable before the journey
      M.taper0 = path.sAtX(z2);
      M.taper1 = path.sAtX(Math.max(M.xJ + 0.04 * W, z2 + 0.12 * W));

      var dpr = M.dpr;
      rope.configure({
        w: W, h: H, dpr: dpr, F: F,
        fog0: 2.4 * F, fog1: 5.2 * F
      }, cam, path);
      cells.configure({
        w: W, h: H, dpr: dpr,
        cs: mobile ? 10 : clamp(M.CW / 40, 10, 15),
        L: M.L, J: M.J, Yk: M.Yk,
        panels: panels.map(function (p, i) {
          var up = i % 2 === 0;
          return { x: M.panelX[i], w: M.CW, y: up ? -(M.CH + M.band / 2) : M.band / 2, h: M.CH, up: up, tone: toneOf(p) };
        })
      }, cam);
      dust.configure({
        w: W, h: H, dpr: dpr, F: F,
        n: mobile ? 160 : 340,
        z0: M.xJ - 0.6 * W, z1: M.zRun + 1.3 * W,
        y0: -1.15 * H, y1: 2.1 * H,
        depth: 2.4 * F,
        // ...and more where the camera flies on at the end
        more: { n: mobile ? 100 : 230, z0: M.x5 - 0.3 * W, z1: M.zRun + 3 * W, y0: -2.4 * H, y1: 0.9 * H }
      }, cam);
      placeSpace(mobile, dpr);
      prevHead = null;
    }

    // The camera as it is at scroll t
    function viewAt(t) {
      var hx = path.xAt(Math.min(headS(t), M.sStop));
      var p = poseAt(t, hx - ramp(hx - (M.zRun - M.stopR / 2), M.stopR));
      cam.set(p.x, p.y, p.z, p.yaw, p.pitch, p.d, p.roll);
    }

    /* The space round the words. Each thing is placed by where it should
       be on the screen, and how far from the camera, in one of the shots
       of the opening move (the first shot, or square on); then kept only
       if all through the move it stays clear of the words (stones), and
       on its own side of them: behind (past the cuboid) or in front
       (between the camera and the words). */
    function placeSpace(mobile, dpr) {
      var rnd = seeded(77), F = M.F, list = [];
      var shots = [0, M.k2];
      var times = [];
      for (var i = 0; i <= 36; i++) times.push(lerp(0, M.k2 + 0.25 * H, i / 36));
      // Where the words are on the screen at each of those times
      var boxes = times.map(function (t) {
        viewAt(t);
        var b = [1e9, 1e9, -1e9, -1e9];
        for (var c = 0; c < 4; c++) {
          cam.project(-M.ch / 2, (c & 1 ? 0.5 : -0.5) * M.ch, (c & 2 ? 0.62 : -0.62) * M.cw, Q);
          if (Q.d <= 1) continue;
          b[0] = Math.min(b[0], Q.x); b[1] = Math.min(b[1], Q.y);
          b[2] = Math.max(b[2], Q.x); b[3] = Math.max(b[3], Q.y);
        }
        return b;
      });
      var rays = shots.map(function (t) {
        viewAt(t);
        return { cx: cam.cx, cy: cam.cy, cz: cam.cz, f: [cam.fx, cam.fy, cam.fz], r: [cam.rx, cam.ry, cam.rz], u: [cam.ux, cam.uy, cam.uz] };
      });
      // A point sx, sy on the screen, depth d along the view, in shot v
      function at(v, sx, sy, d) {
        var s = rays[v], a = (sx - W / 2) / F, b = (sy - H / 2) / F;
        return [s.cx + d * (s.f[0] + a * s.r[0] + b * s.u[0]), s.cy + d * (s.f[1] + a * s.r[1] + b * s.u[1]), s.cz + d * (s.f[2] + a * s.r[2] + b * s.u[2])];
      }
      // Clear of the words (a stone r across): all through the move for
      // what is in front; for what is behind, while you read them (it may
      // pass behind them on the way)
      var reading = times.map(function (t) { return t < M.rot1 + 0.1 * H || t > M.k2 - 0.25 * H; });   // both faces are read as they come round
      function clearOf(P, r, near) {
        for (var i = 0; i < times.length; i++) {
          if (!near && !reading[i]) continue;
          viewAt(times[i]);
          cam.project(P[0], P[1], P[2], Q);
          if (Q.d <= 0.08 * F) continue;
          var R = r * Q.k, b = boxes[i], m = 1.2 * R + 0.02 * W;
          if (Q.x > b[0] - m && Q.x < b[2] + m && Q.y > b[1] - m && Q.y < b[3] + m) return false;
          if (near && R > 0.16 * Math.min(W, H)) return false;   // too big, too close
          if (near && R > 6 && Q.y - 1.3 * R < 0.1 * H) return false;  // behind the M at the top
        }
        return true;
      }
      var behind = M.ch / 2 + 0.08 * F, before = -M.ch / 2 - 0.12 * F;
      // n things from make(i), i counting those kept (and moving on if
      // one is hard to place)
      function add(n, make, tries) {
        for (var k = 0, got = 0; got < n && k < tries; k++) {
          var o = make(got + ((k / 150) | 0));
          if (o) { list.push(o); got++; }
        }
      }
      function common(o) {
        o.ph = rnd() * TAU;
        o.w = 0.00012 + rnd() * 0.0002;
        return o;
      }
      var m = Math.min(W, H);
      // Spread over the frame: in turn above and below the words, at the
      // left, the middle and the right
      var ZONES = [0, 4, 2, 3, 1, 5];
      function spot(i) {
        var z = ZONES[i % 6], col = z % 3, row = (z / 3) | 0;
        return [lerp(-0.04, 1.04, (col + rnd()) / 3) * W, (row ? lerp(0.7, 1.03, rnd()) : lerp(-0.03, 0.3, rnd())) * H];
      }
      // ...and no more than a few stones in each third of the first shot
      // (as the camera swings round they would crowd to the right), none
      // under the M at the top
      function spare(P, r, caps, got) {
        viewAt(0);
        cam.project(P[0], P[1], P[2], Q);
        if (Q.d <= 0.08 * F || Q.x < 0 || Q.x > W || Q.y < 0 || Q.y > H) return true;
        if (Q.x > 0.55 * W && Q.y - r * Q.k < 0.11 * H) return false;
        var c = clamp((3 * Q.x / W) | 0, 0, 2);
        if (got[c] >= caps[c]) return false;
        got[c]++;
        return true;
      }
      var farIn = [0, 0, 0], nearIn = [0, 0, 0];
      // Stones far behind the words: mostly small, a few larger
      add(mobile ? 5 : 7, function (n) {
        var v = rnd() < 0.5 ? 0 : 1, d = lerp(1.7, 4.6, rnd()) * F;
        var big = rnd() < 0.3;
        var px = (big ? lerp(0.016, 0.028, rnd()) : lerp(0.004, 0.012, rnd())) * m * (mobile ? 1.4 : 1);
        var sp = spot(n), P = at(v, sp[0], sp[1], d);
        var r = px * d / F;
        if (P[0] < behind || !clearOf(P, r, false) || !spare(P, r, mobile ? [2, 2, 1] : [3, 2, 2], farIn)) return null;
        return common({ kind: 'rock', near: false, x: P[0], y: P[1], z: P[2], r: r, a: 0.92, shape: (rnd() * 3) | 0, turn: lerp(30000, 80000, rnd()), amp: 0.015 * F });
      }, 900);
      // ...and a few close to the camera, big and out of focus, never
      // over the words
      add(mobile ? 2 : 3, function (n) {
        var v = rnd() < 0.6 ? 0 : 1, d = lerp(0.3, 0.6, rnd()) * F;
        var px = lerp(0.03, 0.06, rnd()) * m * (mobile ? 1.3 : 1);
        var sp = spot(n), P = at(v, sp[0], sp[1], d);
        var r = px * d / F;
        if (P[0] > before || !clearOf(P, r, true) || !spare(P, r, [1, 1, 1], nearIn)) return null;
        return common({ kind: 'rock', near: true, x: P[0], y: P[1], z: P[2], r: r, a: 0.95, shape: (rnd() * 3) | 0, turn: lerp(22000, 50000, rnd()), amp: 0.01 * F });
      }, 900);
      // Dust far behind the words...
      add(mobile ? 90 : 180, function () {
        var v = rnd() < 0.5 ? 0 : 1, d = lerp(1.3, 5.5, Math.pow(rnd(), 1.3)) * F;
        var P = at(v, lerp(-0.1, 1.1, rnd()) * W, lerp(-0.1, 1.1, rnd()) * H, d);
        if (P[0] < behind) return null;
        return common({ kind: 'dust', near: false, x: P[0], y: P[1], z: P[2], r: 1, s: (1.4 + Math.pow(rnd(), 2) * 3.6) * d / F, c: (rnd() * COLN) | 0, a: 0.3 + 0.6 * rnd(), amp: 0.02 * F });
      }, 1200);
      // ...a little between the camera and the words, in focus...
      add(mobile ? 14 : 28, function () {
        var v = rnd() < 0.5 ? 0 : 1, d = lerp(0.55, 0.85, rnd()) * F;
        var P = at(v, lerp(0, 1, rnd()) * W, lerp(0, 1, rnd()) * H, d);
        if (P[0] > before || !clearOf(P, 0.004 * m * d / F, true)) return null;
        return common({ kind: 'dust', near: true, x: P[0], y: P[1], z: P[2], r: 1, s: (1.2 + rnd() * 1.6) * d / F, c: (rnd() * COLN) | 0, a: 0.35 + 0.5 * rnd(), amp: 0.012 * F });
      }, 600);
      // ...and motes right in front of the camera, soft and faint
      add(mobile ? 6 : 12, function () {
        var v = rnd() < 0.5 ? 0 : 1, d = lerp(0.18, 0.5, rnd()) * F;
        var P = at(v, lerp(-0.05, 1.05, rnd()) * W, lerp(-0.05, 1.05, rnd()) * H, d);
        if (P[0] > before) return null;
        var px = lerp(0.004, 0.022, Math.pow(rnd(), 1.5)) * m;
        if (!clearOf(P, px * d / F, true)) return null;
        return common({ kind: 'glow', near: true, x: P[0], y: P[1], z: P[2], r: px * d / F, c: (rnd() * COLN) | 0, a: lerp(0.08, 0.3, rnd()), amp: 0.01 * F });
      }, 600);
      // The stones' sheet: drawn once, a frame big enough for the largest
      if (rock && !sheetAsked) {
        sheetAsked = true;
        rock.sprites({
          cell: mobile ? 128 : 176, frames: 24,
          done: function (sh) { space.setSheet(sh, clock()); }
        });
      }
      space.configure({ w: W, h: H, F: F }, cam, list);
    }

    /* H: from the hold on the last card the camera flies straight at the
       meteoroid, far back at the top right. It moves along the line from
       where it is to the stone (so the stone stays put while it grows),
       turning a little as it goes so the stone comes a touch in from the
       corner, and levelling out of the tilt. The last card and the rope
       stay as they are and slide away past the camera; once the flight
       eases off the camera keeps drifting in along the same line while the
       work goes by. */
    var FLY_CLEAR = 0.4;   // on phones, how far right of the last card the camera flies by (a share of the width)
    function planFlight(mobile, hold) {
      var m = Math.min(W, H), F = M.F;
      // Where the stone is at the hold (a share of the screen) and how big
      // (radius, px); where it is once the camera has flown in; and how
      // much bigger it looks then, and at the very end
      var e0 = mobile ? [0.8, 0.13, 0.1 * m] : [0.85, 0.16, 0.068 * m];
      var e1 = mobile ? [0.68, 0.2] : [0.8, 0.24];
      var zoom = mobile ? 2.1 : 2.5, zoomEnd = mobile ? 2.6 : 3.3;
      cam.set(hold.x, hold.y, hold.z, hold.yaw, hold.pitch, hold.d, hold.roll);
      var C0 = [cam.cx, cam.cy, cam.cz];
      // On a phone the last card fills the screen at the hold. Set the stone
      // (and so the line the camera flies along) just past the card's right
      // edge, so the camera flies by on its right instead of into it
      if (mobile) {
        var li = panels.length - 1, lup = li % 2 === 0;
        var ly0 = lup ? -(M.CH + M.band / 2) : M.band / 2, xr = -1e9;
        for (var lc = 0; lc < 4; lc++) {
          cam.project(0, ly0 + (lc & 1 ? M.CH : 0), M.panelX[li] + (lc & 2 ? M.CW : 0), PB);
          if (PB.d > 1) xr = Math.max(xr, PB.x);
        }
        e0[0] = Math.max(e0[0], xr / W + FLY_CLEAR);
      }
      // The stone: on the sight line through e0, 2.1 F away
      var a = F, b = (e0[0] - 0.5) * W, c = (e0[1] - 0.5) * H, n = Math.hypot(a, b, c);
      var dir = [(a * cam.fx + b * cam.rx + c * cam.ux) / n, (a * cam.fy + b * cam.ry + c * cam.uy) / n, (a * cam.fz + b * cam.rz + c * cam.uz) / n];
      var D0 = 2.1 * F;
      var R = [C0[0] + D0 * dir[0], C0[1] + D0 * dir[1], C0[2] + D0 * dir[2]];
      var r = e0[2] * D0 * (a / n) / F;          // its radius in the world, to look e0[2] across at the hold
      var K = 1 - 1 / zoom;                      // share of the way to it by the end of the flight
      var xEnd = (M.end - M.z0) / (M.zF - M.z0);
      M.fly = {
        C0: C0, D: [R[0] - C0[0], R[1] - C0[1], R[2] - C0[2]],
        K: K, KD: (1 - 1 / zoomEnd) - K, drEnd: Math.max(1e-3, ramp(xEnd - 0.55, 0.6)),
        yaw0: hold.yaw, pitch0: hold.pitch, roll0: hold.roll, yaw1: hold.yaw, pitch1: hold.pitch
      };
      // Turn so the stone sits at e1, level (anywhere on the line sees it
      // the same way)
      var f = M.fly, tx = e1[0] * W, ty = e1[1] * H;
      for (var it = 0; it < 40; it++) {
        aim(C0, f.yaw1, f.pitch1, 0);
        cam.project(R[0], R[1], R[2], RQ);
        if (RQ.d <= 1) break;
        f.yaw1 += Math.atan((RQ.x - tx) / F) * 0.8;
        f.pitch1 += Math.atan((RQ.y - ty) / F) * 0.8;
      }
      ROCK = null;
      if (!rock) return;
      ROCK = { x: R[0], y: R[1], z: R[2], r: r };
      // Drawn at the largest it gets, at the very end
      var pe = poseAt(M.end, M.zRun);
      cam.set(pe.x, pe.y, pe.z, pe.yaw, pe.pitch, pe.d, pe.roll);
      cam.project(R[0], R[1], R[2], RQ);
      ROCK.big = r * RQ.k * 1.04;
      ROCK.px = Math.ceil(3.5 * ROCK.big);
      rock.size(ROCK.px, M.dpr);
    }

    // The camera at C, turned by yaw, pitch and roll
    function aim(C, yaw, pitch, roll) {
      var cp = Math.cos(pitch), F = M.F;
      cam.set(C[0] + F * Math.sin(yaw) * cp, C[1] + F * Math.sin(pitch), C[2] - F * Math.cos(yaw) * cp, yaw, pitch, F, roll);
    }

    // The camera at scroll t, with the head at z = hz along the journey
    function copyPose(p) { return mkPose(p.x, p.y, p.z, p.yaw, p.pitch, p.d, p.roll); }

    // The camera swings with each turn of the words
    function poseAt(t, hz) {
      if (t < M.k2) {
        // A to D: one unbroken move from the opening shot to square on.
        // Each part eases in and out on its own span and they overlap, so
        // the camera never stops between them.
        var uA = smoothstep(M.rot0, M.k0 + 0.4 * H, t);          // creeping in while the words turn
        var uS = clamp((t - M.k0) / (M.k2 - M.k0));                // the move round
        var e = easeInOut(uS), arc = Math.sin(Math.PI * uS);
        var P = M.P0, cz = e > 0 ? camZ(t, hz) : 0;
        pose.x = lerp(P.x, 0, e);
        pose.y = lerp(P.y, 0, e);
        pose.z = lerp(P.z, cz, e);
        pose.yaw = lerp(P.yaw, SIDE, e) + M.orbit * Math.sin(Math.PI * uA) * (1 - e);
        pose.pitch = lerp(P.pitch, 0, e) + M.crane * arc;
        pose.d = lerp(P.d - M.push * uA, M.F, e) + M.pull * arc;
        pose.roll = M.bank0 * Math.sin(Math.PI * uA) * (1 - e) + M.bank1 * arc * (1 - 0.5 * e);
        // A swing with each turn of the words
        var sw = 0, bob = 0;
        for (var j = 0; j < NT; j++) {
          var q = turnQ(j, t);
          if (q > 0 && q < 1) { var pq = Math.sin(Math.PI * q); sw += (j % 2 ? 1 : -1) * pq; bob += pq; }
        }
        if (bob > 0) {
          pose.yaw += M.turnYaw * sw * (1 - e);
          pose.pitch += M.turnPitch * bob * (1 - e);
          pose.roll += M.turnRoll * sw * (1 - e);
          pose.d -= M.turnPush * bob * (1 - e);
        }
        return pose;
      }
      if (M.fly && t > M.z0) return flyAt(t);
      var c = camZ(t, hz);
      // Along the journey the angle drifts as the camera moves on, so you
      // see the cards a little from one side, then the other
      var sw = smoothstep(M.k3 - 0.4 * H, M.k3 + 0.5 * H, t);
      var ph = TAU * (c - M.cam0) / M.swayP;
      side.x = 0; side.y = panY(t) * smoothstep(M.k2 + 0.3 * H, M.k3 + 0.2 * H, t); side.z = c;
      side.d = M.F;
      side.yaw = SIDE + M.swayYaw * sw * Math.sin(ph + 0.9);
      side.pitch = M.swayPitch * sw * Math.sin(0.62 * ph + 2.2);
      // Towards the end of the journey the camera tilts, so the whole
      // timeline runs down to the right, and the rope out of the frame
      side.roll = M.tilt * smoothstep(M.tiltC0, M.tiltC1, c);
      return side;
    }

    // Where the camera looks up or down along the journey at scroll t:
    // towards the card the head has stopped at (the upper cards are even,
    // the lower odd), and on towards the next one all the way from one stop
    // to the next, on a gentle curve, at the pace of the scroll, so it never
    // moves faster than it must
    function panY(t) {
      var at = M.panT, i = 0;
      while (i < at.length - 1 && t >= at[i + 1]) i++;
      var ya = i % 2 ? M.panD : -M.panA;
      if (i === at.length - 1 || t <= at[i]) return ya;
      var f = (t - at[i]) / (at[i + 1] - at[i]);
      return lerp(ya, i % 2 ? -M.panA : M.panD, 0.5 - 0.5 * Math.cos(Math.PI * f));
    }

    // H: the flight, straight at the meteoroid, and the slow drift on
    // along the same line that carries on from it (it gathers pace as the
    // flight slows, so the camera never stops); levelling as it goes
    function flyAt(t) {
      var f = M.fly, x = (t - M.z0) / (M.zF - M.z0);
      var u = easeInOut(clamp(x));
      var go = f.K * u + f.KD * ramp(x - 0.55, 0.6) / f.drEnd;
      var yaw = lerp(f.yaw0, f.yaw1, u), pitch = lerp(f.pitch0, f.pitch1, u), cp = Math.cos(pitch);
      side.x = f.C0[0] + go * f.D[0] + M.F * Math.sin(yaw) * cp;
      side.y = f.C0[1] + go * f.D[1] + M.F * Math.sin(pitch);
      side.z = f.C0[2] + go * f.D[2] - M.F * Math.cos(yaw) * cp;
      side.yaw = yaw; side.pitch = pitch; side.d = M.F;
      side.roll = f.roll0 * (1 - smoothstep(0.15, 0.85, u));
      return side;
    }

    // Which cards are out of the frame, or so close the camera is about
    // to pass them (as it flies on), and whether they all are
    var GONE = [], PB = {};
    function panelsGone() {
      var all = true;
      for (var i = 0; i < panels.length; i++) {
        var up = i % 2 === 0, y0 = up ? -(M.CH + M.band / 2) : M.band / 2, z0 = M.panelX[i];
        var x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9, near = false;
        for (var c = 0; c < 4; c++) {
          cam.project(0, y0 + (c & 1 ? M.CH : 0), z0 + (c & 2 ? M.CW : 0), PB);
          if (PB.d < 0.08 * M.F) { near = true; break; }
          x0 = Math.min(x0, PB.x); x1 = Math.max(x1, PB.x);
          ya = Math.min(ya, PB.y); yb = Math.max(yb, PB.y);
        }
        GONE[i] = near || x1 < 0 || x0 > W || yb < 0 || ya > H;
        if (!GONE[i]) all = false;
      }
      GONE.all = all;
      return GONE;
    }

    modules.push({
      measure: measure,
      read: function () {
        var r = section.getBoundingClientRect();
        inView = r.bottom > 0 && r.top < vh;
        tsT = clamp(-r.top, 0, M.end);
        leave = smoothstep(0.7 * vh, 0.99 * vh, r.bottom);   // 1 while pinned, 0 by the time the colour changes
      },
      write: function (now) {
        if (!inView) return;
        if (ts === null) ts = tsT;
        ts = approach(ts, tsT, 0.14, 0.05);
        var t = ts;

        /* Rope head */
        var hs = Math.min(headS(t), M.sStop);
        var headX = path.xAt(hs);      // how far along the journey (z) the head is, counting on past the turn
        var headZ = headX - ramp(headX - (M.zRun - M.stopR / 2), M.stopR);   // the camera follows it to the turn, and eases to a stop there
        if (prevHead === null) prevHead = hs;
        headVel = lerp(headVel, (hs - prevHead) / dtScale, 0.2);
        prevHead = hs;
        roll = approach(roll, 0.3 + Math.min(Math.abs(headVel) * 0.06, 0.7), 0.08);
        spin = (spin + 0.004 * dtScale + headVel * 0.0012 * dtScale) % TAU;

        /* Camera */
        var p = poseAt(t, headZ);
        cam.set(p.x, p.y, p.z, p.yaw, p.pitch, p.d, p.roll);

        /* The words. At rest, at the very top, the name. The scroll turns
           the cuboid, the words rolling up as you scroll down, to the
           tagline, which is held a while to read; scrolling back up turns
           it back, to the name at the top. Then the words slide off to the
           left as the camera follows the rope */
        var angle;
        if (t < 0.5) angle = turning(now);
        else {
          if (!I.scroll) { I.scroll = true; I.cur = I.a; }
          I.cur = approach(I.cur, 90 * faceSteps(t), 0.2, 0.01);
          angle = I.cur;
        }
        // How squarely each face looks at you: the name and the tagline
        var facing = [Math.cos(angle * RAD), Math.cos((angle - 90) * RAD)];
        var si = facing[1];
        // The tagline's lines leave one after the other: the upper first
        var away1 = smoothstep(M.k2 - 0.35 * H, M.k2 + 0.35 * H, t);
        var away2 = smoothstep(M.k2 + 0.05 * H, M.k2 + 0.8 * H, t);
        var shown = facing.map(function (f) { return smoothstep(0.12, 0.72, f); });
        var nameO = shown[0];
        var tagO = shown[1] * (1 - away2);
        var heroOn = nameO > 0.002 || tagO > 0.002;
        setStyle(hero, 'visibility', heroOn ? 'visible' : 'hidden');
        if (heroOn) {
          setStyle(hero, 'transform', cam.css());
          setVar(cuboid, '--rx', angle.toFixed(3) + 'deg');
          // Each face dims and blurs as it turns away
          faceTexts.forEach(function (el, k) {
            var o = shown[k < 2 ? k : 0];
            setStyle(el, 'opacity', o.toFixed(3));
            setStyle(el, 'filter', o > 0.002 ? blurValue((1 - facing[k < 2 ? k : 0]) * 7) : 'none');
          });
          // The light: once a face has come round to you (the first time a
          // moment after the page opens)
          var faceOn = -1;
          for (var fk = 0; fk < 2; fk++) if (facing[fk] > 0.996) faceOn = fk;
          if (faceOn !== SH.face) {
            SH.face = faceOn;
            SH.t0 = now + (SH.first ? 650 : 140);
            SH.first = false;
          }
          // The water on the name, while it can be seen, stirred by the
          // pointer over it while it faces you; it draws the light's sweep
          // across the name too, bent with the letters
          var near = facing[0] > 0.97;
          setStyle(nameSpan, 'pointerEvents', near ? 'auto' : 'none');
          if (!near) HV.over = false;
          var sp0 = SH.face === 0 ? (now - SH.t0) / SH.dur : -1;
          var band = sp0 > 0 && sp0 < 1 ? lerp(-0.5 * SH.sw[0], SH.w[0] + 0.5 * SH.sw[0], easeInOut(sp0)) - SH.ox - 0.5 * SH.sw[0] : 0;
          water.run(now, shown[0] > 0.002 && !frozen, HV.over, HV.x, HV.y, band, sp0 > 0 && sp0 < 1 ? SH.sw[0] : 0);
          lit.forEach(function (el, k) {
            var sp = k === SH.face ? (now - SH.t0) / SH.dur : -1;
            var sx = sp > 0 && sp < 1 ? lerp(-0.5 * SH.sw[k], SH.w[k] + 0.5 * SH.sw[k], easeInOut(sp)).toFixed(1) + 'px' : '-9999px';
            setVar(el, '--sx', sx);
          });
          // The two lines open to let the rope through, keeping pace with
          // its head as it crosses behind them, slide apart as if it had
          // sliced between them (the upper left, the lower right) and settle
          // a little smaller. The rope lies behind the words, so from where
          // the camera is it crosses them at a height of its own: the gap is
          // centred there (the sight line to the rope meets the face at mid)
          var cut = smoothstep(-0.75 * M.cw, 0.35 * M.cw, headX);
          var part = M.part * cut, slide = M.slide * easeOut(cut);
          var sc = 1 - M.shrink * smoothstep(0.25, 1, cut);
          var mid = cam.cx < -M.ch / 2 - 1 ? cam.cy * (M.ch / 2) / -cam.cx : 0;
          var y0 = (mid / parseFloat(tagText.style.fontSize) - M.capFix) * Math.max(0, si);   // from the start, so the rope never clips a line
          setStyle(tagLines[0], 'transform', 'translate(' + (-slide).toFixed(4) + 'em,' + (y0 - part).toFixed(4) + 'em) scale(' + sc.toFixed(4) + ')');
          setStyle(tagLines[1], 'transform', 'translate(' + slide.toFixed(4) + 'em,' + (y0 + part).toFixed(4) + 'em) scale(' + sc.toFixed(4) + ')');
          setStyle(tagLines[0], 'opacity', (1 - away1).toFixed(3));
          setStyle(tagLines[1], 'opacity', (1 - away2).toFixed(3));
        }

        /* Behind the words the rope goes out of focus */
        var soft = null;
        if (tagO > 0.01) {
          cam.project(-M.ch / 2, 0, -M.cw / 2, Q); var xa = Q.x;
          cam.project(-M.ch / 2, 0, M.cw / 2, Q); var xb = Q.x;
          var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
          soft = { x0: x0 + 0.03 * (x1 - x0), x1: x1 - 0.03 * (x1 - x0), f: 0.1 * (x1 - x0), k: tagO };
        }

        /* The journey: cards form where the rope's head reaches them. As
           the camera flies on, each card is dropped once it is out of the
           frame (or so close the camera is about to pass it), and once they
           all are, the rope goes too */
        var flying = t > M.z0, gone = flying ? panelsGone() : null;
        var flown = flying && gone.all;
        var formed = t > M.k2 && !flown;
        var inAt = function (x) { return headX + M.ahead - x; };
        setStyle(plane, 'visibility', formed ? 'visible' : 'hidden');
        if (formed) {
          setStyle(world, 'transform', cam.css());
          // The photo or drawing on the left comes in as its side lands,
          // the words on the right once theirs has
          panels.forEach(function (el, i) {
            setStyle(el, 'visibility', gone && gone[i] ? 'hidden' : '');
            setVar(el, '--q', clamp((inAt(M.panelX[i] + 0.35 * M.CW) - 0.85 * M.full) / (0.3 * M.full)).toFixed(3));
            setVar(el, '--qt', clamp((inAt(M.panelX[i] + 0.85 * M.CW) - 0.85 * M.full) / (0.3 * M.full)).toFixed(3));
            // ...and its grain once the last particle is in
            setVar(el, '--qf', clamp((inAt(M.panelX[i] + M.CW) - M.full) / (0.15 * M.full)).toFixed(3));
          });
        }
        var key = formed
          ? [cam.cx, cam.cy, cam.cz, cam.fx * 1e3, cam.fy * 1e3].map(function (v) { return v.toFixed(1); }).join('|') + '|' + hs.toFixed(1)
          : 'off';
        cells.draw({ off: !formed, inAt: inAt, key: key, gone: gone });
        // A canvas with nothing on it still costs the screen: hidden till used
        setStyle(cellsCv, 'visibility', formed ? 'visible' : 'hidden');

        /* The meteoroid, far back, slowly turning; the dust behind it hidden */
        var hide = null;
        if (rock && ROCK) {
          var ro = smoothstep(M.rockIn0, M.rockIn1, t);
          cam.project(ROCK.x, ROCK.y, ROCK.z, RQ);
          var rr = RQ.d > 1 ? ROCK.r * RQ.k : 0;
          var shown = ro > 0.005 && rr > 1 && RQ.x > -2 * rr && RQ.x < W + 2 * rr && RQ.y > -2 * rr && RQ.y < H + 2 * rr;
          var sk = shown ? rock.draw(now * 0.00013, rr / ROCK.big, 2 * ROCK.big, now) : 0;
          if (sk) {
            setStyle(rockCv, 'opacity', ro.toFixed(3));
            setStyle(rockCv, 'transform', 'translate3d(' + (RQ.x - ROCK.px / 2).toFixed(1) + 'px,' + (RQ.y - ROCK.px / 2).toFixed(1) + 'px,0) scale(' + sk.toFixed(4) + ')');
            hide = { x: RQ.x, y: RQ.y, r: 0.92 * rr, d: RQ.d };
          } else setStyle(rockCv, 'opacity', '0');
        }
        var dustA = smoothstep(M.k2, M.k3, t) * leave;
        dust.draw({ on: t > M.k2, alpha: dustA, t: now, hide: hide });
        setStyle(dustCv, 'visibility', t > M.k2 && dustA >= 0.01 ? 'visible' : 'hidden');
        // The space round the words, left behind as the camera moves on to
        // the journey (what is in front a little sooner), gone before the
        // first card forms (it is drawn with the rope, over the cards)
        var spA = 1 - smoothstep(M.k2 + 0.1 * H, M.k3 - 0.1 * H, t);
        var spN = 1 - smoothstep(M.k2, M.k3 - 0.3 * H, t);

        /* The rope. Past the last card it runs on out of the frame and
           stays there, as bright as it was, while the camera flies off */
        rope.draw({
          s0: 0, s1: hs,
          t: now, alpha: flown ? 0 : 1,
          blur: 0,
          radius: function (s) { return lerp(M.rHero, M.rLine, smoothstep(M.taper0, M.taper1, s)); },
          loose: function (s) { return 1 - smoothstep(M.taper0, M.taper1, s); },
          colourAt: colourAt,
          alphaAt: function (s) { return alphaFor(Math.min(hs, M.sFade) - s); },
          lwK: Math.pow(Math.max(1, M.F / p.d), 0.65),   // closer in, the strings look bolder
          soft: soft,
          ta: M.taper0, tb: M.taper1,
          roll: roll, spin: spin, headL: M.headL, kh: TAU / (M.headL * 2.6),
          stagger: clamp(0.006 * W, 4, 9),   // the strings all run nearly into the head
          breakAfter: breakAfter,
          under: spA > 0.005 ? function (ctx) { space.draw(ctx, { alpha: spA, nearA: spN, t: now }); } : null
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     04 · Case studies — the title and each card come in out of the space
     as they scroll in: from further back, tipped away a little, settling
     flat and full size
     --------------------------------------------------------------------- */
  (function cases() {
    if (!motion) return;
    var items = slice(document.querySelectorAll('[data-case]')).map(function (el) {
      return { el: el, card: el.querySelector('.case__card'), p: 0, cur: 0, on: false };
    });
    // The concepts' title comes in the same way as this one
    slice(document.querySelectorAll('.cases__title, .concepts__title')).forEach(function (title) {
      items.unshift({ el: title, card: title, p: 0, cur: 0, on: false, title: true });
    });

    modules.push({
      read: function () {
        items.forEach(function (it) {
          var r = it.el.getBoundingClientRect();   // the article never moves, its card does
          it.p = clamp((vh - r.top) / ((it.title ? 0.5 : 0.75) * vh));
          it.on = r.top < 1.3 * vh && r.bottom > -0.3 * vh;
        });
      },
      write: function () {
        items.forEach(function (it) {
          if (!it.on && it.cur === it.p) return;
          it.cur = approach(it.cur, it.p, 0.12);
          var e = easeOut(it.cur), q = 1 - e;
          if (it.title) {
            setStyle(it.card, 'opacity', smoothstep(0, 0.6, it.cur).toFixed(3));
            setStyle(it.card, 'transform', 'translate3d(0,' + (q * 0.06 * vh).toFixed(1) + 'px,0) scale(' + (0.9 + 0.1 * e).toFixed(4) + ')');
            return;
          }
          setStyle(it.card, 'opacity', e.toFixed(3));
          setStyle(it.card, 'transform', 'perspective(1400px) translate3d(0,' + (q * 0.12 * vh).toFixed(1) + 'px,' + (-q * 240).toFixed(1) + 'px) rotateX(' + (q * 9).toFixed(3) + 'deg)');
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     05 · Film reel — a drum of frames (and their captions), tilted left
     --------------------------------------------------------------------- */
  (function reel() {
    var section = document.querySelector('[data-reel]');
    if (!section || !motion) return;
    var drum = section.querySelector('[data-reel-drum]');
    var originals = slice(drum.children);
    var total = originals.length;

    // A second copy closes the loop; screen readers get the photos once.
    originals.forEach(function (li) {
      var copy = li.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      slice(copy.querySelectorAll('img')).forEach(function (img) { img.alt = ''; });
      drum.appendChild(copy);
    });

    var parts = slice(drum.children).map(function (row) {
      return { row: row, cap: row.querySelector('.reel__cap'), frame: row.querySelector('.frame') };
    });
    var step = 360 / parts.length;
    var R = 300, target = 0, angle = 0, inView = false;
    // The strip comes in as it rises into view, on the black, rolling up
    // into place
    var top = 1, shown = false;

    modules.push({
      measure: function () {
        var h = parts[0].row.offsetHeight;
        R = h / (2 * Math.tan(step / 2 * RAD));   // the frames meet edge to edge, so the strip runs on unbroken
        // On phones, push the drum back so the front frame keeps its true size
        var phone = root.clientWidth <= 760;
        drum.style.transform = phone ? 'translateZ(' + (-R).toFixed(1) + 'px)' : 'none';
        // Elsewhere its front is nearer you than the page, which makes the
        // captions look larger: scale their type back to the journey's sizes
        var P = parseFloat(getComputedStyle(section.querySelector('.reel__stage')).perspective) || 1700;
        section.style.setProperty('--reel-k', phone ? '1' : ((P - R) / P).toFixed(4));
        section.style.height = Math.round(vh + (total - 1) * 0.62 * vh + 0.45 * vh) + 'px';
      },
      read: function () {
        var r = section.getBoundingClientRect();
        inView = r.bottom > -0.2 * vh && r.top < 1.2 * vh;
        top = r.top / vh;
        var u = clamp((stickyProgress(r) - 0.1) / 0.82) * (total - 1);
        var f = Math.min(Math.floor(u), total - 2);
        target = step * (f + smoothstep(0.18, 0.82, u - f));
      },
      write: function () {
        var want = top < (shown ? 0.75 : 0.6);
        if (want !== shown) {
          shown = want;
          section.classList.toggle('is-in', shown);
          if (shown) angle = target - 1.4 * step;
        }
        if (!inView) return;
        angle = approach(angle, target, 0.12, 0.01);
        parts.forEach(function (pt, i) {
          var a = i * step - angle;
          a = ((a + 180) % 360 + 360) % 360 - 180;
          var cs = Math.cos(a * RAD);
          if (cs <= 0.03) { setStyle(pt.row, 'visibility', 'hidden'); return; }
          setStyle(pt.row, 'visibility', 'visible');
          setStyle(pt.row, 'transform', 'rotateX(' + (-a).toFixed(2) + 'deg) translateZ(' + R.toFixed(1) + 'px)');
          setStyle(pt.cap, 'opacity', Math.pow(cs, 7).toFixed(3));
          setStyle(pt.cap, 'filter', blurValue((1 - cs) * 14));
          setStyle(pt.frame, 'opacity', smoothstep(0.03, 0.45, cs).toFixed(3));
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     The page's colour — black, with the photos on it, then mint for the
     statement, then black again for the concepts. The whole screen eases
     from one to the other (a CSS transition, about a second), like the
     reference, instead of a gradient scrolling past. It turns mint in the
     empty stretch after the reel, once the reel has gone (the bottom of its
     section within 0.06 of a screen of the top), just as the statement's
     words come up, and black again half way through the empty stretch before the concepts
     (their margin, --join in style.css), as its middle passes the middle
     of the screen, so each section arrives on its own colour.
     --------------------------------------------------------------------- */
  (function backdrop() {
    var el = document.querySelector('[data-backdrop]'), root = document.documentElement;
    var from = document.querySelector('[data-reel]');
    var to = document.querySelector('[data-concepts]');
    if (!el || !from || !to || !motion) return;
    var mint = false, want = false, gapB = 0;
    modules.push({
      measure: function () {
        gapB = parseFloat(getComputedStyle(to).marginTop) || 0;
      },
      read: function () {
        want = from.getBoundingClientRect().bottom < 0.06 * vh && to.getBoundingClientRect().top - gapB / 2 > 0.5 * vh;
      },
      write: function () {
        if (want === mint) return;
        mint = want;
        el.classList.toggle('is-mint', mint);
        root.classList.toggle('on-mint', mint);   // the statement's ink follows it
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Space in the black stretches after the story — the same dust, soft
     motes and small turning stones as round the words, drifting at
     different depths, so the further back a thing is the slower it
     slides by as you scroll. One fixed canvas behind everything. It
     starts below the story, which has a space of its own, and fades out
     with the black whenever the page turns mint. The stones are the
     story's sheet: the far ones from its blurred copy, out of focus, the
     near ones sharp.
     --------------------------------------------------------------------- */
  (function spaceField() {
    var cv = document.querySelector('[data-space-field]');
    var story = document.querySelector('[data-story]');
    if (!cv || !motion) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var COLS = dustColours(), GLOW = glowSprites();
    var items = [], W = 0, H = 0, dpr = 1, P = 0, pad = 0;
    var scrollY = 0, top = 0, on = true, offAt = -1, clean = false;

    // The field repeats every P px of the screen's height, each thing at
    // its depth z (0 far back, 1 close)
    function place() {
      var rnd = seeded(29), mobile = W < 760, m = Math.min(W, H);
      items = [];
      function add(n, make) { for (var i = 0; i < n; i++) items.push(make(i, n)); }
      // Dust, most of it far back
      add(mobile ? 55 : 110, function () {
        var z = Math.pow(rnd(), 1.6);
        return { kind: 0, x: rnd(), y: rnd(), z: z, s: lerp(0.9, 2.4, z) * (0.8 + 0.5 * rnd()), c: (rnd() * COLS.length) | 0,
          a: (0.3 + 0.6 * rnd()) * lerp(0.55, 1, z), ph: rnd() * TAU, w: 0.0004 + rnd() * 0.0008 };
      });
      // A few soft motes of light, close
      add(mobile ? 3 : 6, function () {
        return { kind: 1, x: rnd(), y: rnd(), z: lerp(0.75, 1, rnd()), r: lerp(0.006, 0.02, Math.pow(rnd(), 1.5)) * m,
          c: (rnd() * COLS.length) | 0, a: lerp(0.06, 0.2, rnd()), ph: rnd() * TAU, w: 0.0002 + rnd() * 0.0003 };
      });
      // Stones: a few far back, small and out of focus, spread down the
      // field; one or two nearer and sharp
      add(mobile ? 3 : 4, function (i, n) {
        return { kind: 2, near: false, x: lerp(0.04, 0.96, rnd()), y: (i + lerp(0.15, 0.85, rnd())) / n, z: lerp(0.05, 0.4, rnd()),
          r: lerp(0.004, 0.011, rnd()) * m * (mobile ? 1.3 : 1), a: 0.9, shape: (rnd() * 3) | 0, turn: lerp(30000, 80000, rnd()), ph: rnd(), w: 0.0002 + rnd() * 0.0002 };
      });
      add(mobile ? 1 : 2, function (i, n) {
        return { kind: 2, near: true, x: i % 2 ? lerp(0.72, 0.95, rnd()) : lerp(0.05, 0.28, rnd()), y: (i + lerp(0.2, 0.8, rnd())) / n, z: lerp(0.7, 0.95, rnd()),
          r: lerp(0.012, 0.02, rnd()) * m, a: 0.95, shape: (rnd() * 3) | 0, turn: lerp(22000, 50000, rnd()), ph: rnd(), w: 0.0002 + rnd() * 0.0002 };
      });
      items.sort(function (a, b) { return a.z - b.z; });   // far ones first
    }

    function clear() {
      if (clean) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      clean = true;
    }

    modules.push({
      measure: function () {
        W = vw; H = vh;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        pad = 0.1 * H; P = H + 2 * pad;
        clean = true;
        place();
      },
      read: function () {
        scrollY = window.pageYOffset;
        top = story ? Math.max(0, story.getBoundingClientRect().bottom) : 0;
        on = !root.classList.contains('on-mint');
      },
      write: function (now) {
        // Hidden: under the story, or a moment after the page turned mint
        // (the canvas fades with it)
        if (on) offAt = -1;
        else if (offAt < 0) offAt = now;
        if (top >= H || (!on && now - offAt > 1200)) { clear(); return; }
        clean = false;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        var fadeTo = top + 0.2 * H, paths = {}, k;
        var sh = STONES.sheet, sheetA = sh ? smoothstep(0, 1200, now - STONES.sheetT) : 0;
        var softA = STONES.soft ? smoothstep(0, 1200, now - STONES.softT) : 0;
        var sharp = sh ? { canvas: sh.canvas, k: 1 } : null;
        for (var i = 0; i < items.length; i++) {
          var p = items[i], par = lerp(0.1, 0.55, p.z), amp = lerp(2, 9, p.z);
          var y = ((p.y * P - scrollY * par) % P + P) % P - pad + Math.sin(now * p.w + p.ph) * amp;
          var x = p.x * W + Math.cos(now * p.w * 0.7 + p.ph) * amp * 0.6;
          if (y < top - 40) continue;
          var a = p.a * smoothstep(top, fadeTo, y);
          if (p.kind < 2) a *= thinOut(x, y, W, H, thinQ(i));   // the dust and motes thin out in the middle
          if (a < 0.01) continue;
          if (p.kind === 0) {
            a *= 0.7 + 0.3 * Math.sin(now * p.w * 3.1 + 2 * p.ph);
            k = p.c * 4 + Math.min(3, (a * 4) | 0);
            (paths[k] || (paths[k] = new Path2D())).rect(x - p.s / 2, y - p.s / 2, p.s, p.s);
          } else if (p.kind === 1) {
            ctx.globalAlpha = a;
            ctx.drawImage(GLOW[p.c], x - p.r, y - p.r, 2 * p.r, 2 * p.r);
          } else if (p.near ? sheetA > 0 : softA > 0) {
            drawStone(ctx, p.near ? sharp : STONES.soft, x, y, 3.5 * p.r, a * (p.near ? sheetA : softA), p.shape, p.turn, p.ph, now);
          }
        }
        for (k in paths) {
          ctx.globalAlpha = ((k % 4) + 1) / 4;
          ctx.fillStyle = COLS[(k / 4) | 0];
          ctx.fill(paths[k]);
        }
        ctx.globalAlpha = 1;
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Blur-in text, word by word
     --------------------------------------------------------------------- */
  (function blurWords() {
    if (!motion) return;
    // Titles fill in over 0.45 of a screen of scrolling; data-blur-words="slow"
    // (the statement) from a little lower, so it fills as it rises to the
    // middle. The statement stops there (a sticky [data-pin], style.css), so
    // it is keyed to its section instead: where its top would be if it
    // went on rising. Its last words land PIN_IN of a screen after the stop
    var PIN_IN = 0.1;
    var items = slice(document.querySelectorAll('[data-blur-words]')).map(function (el) {
      var slow = el.getAttribute('data-blur-words') === 'slow';
      var pin = el.closest('[data-pin]');
      return { el: el, words: splitWords(el), p: 0, cur: 0, from: slow ? 0.95 : 0.9, span: slow ? 0.8 : 0.45,
        pin: pin, box: pin && pin.parentNode };
    });

    modules.push({
      read: function () {
        items.forEach(function (it) {
          var r = it.el.getBoundingClientRect();
          if (!it.pin) { it.p = clamp((vh * it.from - r.top) / (vh * it.span)); return; }
          var at = r.top - it.pin.getBoundingClientRect().top;   // its top in the pin
          var top = it.box.getBoundingClientRect().top + at;     // ... had it not stopped
          it.p = clamp((vh * it.from - top) / (vh * (it.from + PIN_IN) - at));
        });
      },
      write: function () {
        items.forEach(function (it) {
          var before = it.cur;
          it.cur = approach(it.cur, it.p, 0.1);
          if (before === it.cur && it._done) return;
          it._done = true;
          var n = it.words.length;
          it.words.forEach(function (w, i) {
            var wp = clamp((it.cur * (n + 1.2) - i) / 1.2);
            setStyle(w, 'opacity', (0.08 + 0.92 * wp).toFixed(3));
            setStyle(w, 'filter', blurValue((1 - wp) * 12));
          });
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     07 · Interaction concepts — one card at a time
     --------------------------------------------------------------------- */
  (function concepts() {
    var section = document.querySelector('[data-concepts]');
    if (!section || !motion) return;
    var track = section.querySelector('[data-concept-track]');
    var cards = slice(section.querySelectorAll('[data-concept]'));
    var stage = section.querySelector('.concepts__stage');
    var stacked = window.matchMedia('(max-width: 760px)');
    var n = cards.length;
    var stepW = 0, pos = 0, target = 0, active = true, inView = false, headH = 0;

    function reset() {
      section.style.height = '';
      [track].concat(cards).forEach(function (el) {
        el.style.transform = ''; el.style.opacity = '';
        el._s_transform = el._s_opacity = undefined;
      });
    }

    modules.push({
      measure: function () {
        active = !stacked.matches;
        if (!active) { reset(); return; }
        stepW = cards[1].offsetLeft - cards[0].offsetLeft;
        headH = stage.offsetTop;   // the title above the pinned cards
        section.style.height = Math.round(headH + vh + (n - 1) * 0.95 * vh + 0.35 * vh) + 'px';
      },
      read: function () {
        if (!active) return;
        var b = section.getBoundingClientRect();
        var r = { top: b.top + headH, height: b.height - headH };   // the part the cards are pinned in
        inView = b.bottom > 0 && r.top < vh;
        var u = clamp((stickyProgress(r) - 0.06) / 0.82) * (n - 1);
        var f = Math.min(Math.floor(u), n - 2);
        target = f + smoothstep(0.25, 0.75, u - f);
      },
      write: function () {
        if (!active || !inView) return;
        pos = approach(pos, target, 0.12);
        setStyle(track, 'transform', 'translate3d(' + (-pos * stepW).toFixed(1) + 'px,0,0)');
        cards.forEach(function (card, i) {
          var d = Math.min(Math.abs(i - pos), 1);
          setStyle(card, 'opacity', (1 - 0.7 * d).toFixed(3));
          setStyle(card, 'transform', 'scale(' + (1 - 0.05 * d).toFixed(4) + ')');
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     07 · Concepts on a phone — each card shows its phone and three lines
     of its words, and More (or a tap on the card) opens the whole of it in
     a sheet from the bottom, the phone, and the recording on it, carried
     up to sit above the sheet, the way a reel's caption opens. With or
     without motion: it is how the words are read there.
     --------------------------------------------------------------------- */
  (function conceptSheet() {
    var section = document.querySelector('[data-concepts]');
    if (!section) return;
    var cards = slice(section.querySelectorAll('[data-concept]'));
    var narrow = window.matchMedia('(max-width: 760px)');
    var DUR = motion ? 460 : 0;
    var EASE = 'cubic-bezier(.2, .7, .1, 1)';

    // The peek on each card: the title and the start of the words (cut at
    // three lines), and More
    cards.forEach(function (card, i) {
      var title = card.querySelector('.concept__title');
      var words = slice(card.querySelectorAll('.concept__list li')).map(function (li) { return li.textContent; }).join(' ');
      var peek = document.createElement('div');
      peek.className = 'concept__peek';
      var p = document.createElement('p');
      p.className = 'concept__excerpt';
      var b = document.createElement('strong');
      b.textContent = title.textContent;
      p.appendChild(b);
      p.appendChild(document.createTextNode(' ' + words));
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'concept__more';
      more.setAttribute('aria-haspopup', 'dialog');
      more.setAttribute('aria-label', 'More: ' + title.textContent);
      more.innerHTML = 'More <span aria-hidden="true">↑</span>';
      peek.appendChild(p);
      peek.appendChild(more);
      card.querySelector('.concept__media').insertAdjacentElement('afterend', peek);
      more.addEventListener('click', function () { open(i, more); });
      card.addEventListener('click', function (e) {
        if (narrow.matches && !e.target.closest('a, button')) open(i, more);
      });
    });
    section.classList.add('has-sheet');

    // The sheet, one for all the cards
    var sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="sheet__scrim" data-close></div>' +
      '<div class="sheet__stage"></div>' +
      '<div class="sheet__panel" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">' +
        '<div class="sheet__grip" aria-hidden="true"><span></span></div>' +
        '<button class="sheet__close" type="button" data-close aria-label="Close"><span aria-hidden="true"></span></button>' +
        '<div class="sheet__body"></div>' +
      '</div>';
    document.body.appendChild(sheet);
    var stage = sheet.querySelector('.sheet__stage'), panel = sheet.querySelector('.sheet__panel');
    var body = sheet.querySelector('.sheet__body'), closeBtn = sheet.querySelector('.sheet__close');
    var away = [document.querySelector('.site-header'), document.getElementById('main'), document.querySelector('.site-footer')];
    var cur = null, timer = 0;

    // Show el, laid out at rect b, at rect a instead
    function place(el, a, b) {
      el.style.transformOrigin = '0 0';
      el.style.transform = 'translate(' + (a.left - b.left).toFixed(1) + 'px,' + (a.top - b.top).toFixed(1) + 'px) scale(' + (a.width / b.width).toFixed(4) + ')';
    }

    function open(i, trigger) {
      if (cur || !narrow.matches) return;
      clearTimeout(timer);
      var card = cards[i], phone = card.querySelector('.phone');
      body.innerHTML = '';
      slice(card.querySelector('.concept__body').children).forEach(function (el) { body.appendChild(el.cloneNode(true)); });
      var title = body.querySelector('.concept__title');
      if (title) title.id = 'sheet-title';
      panel.style.setProperty('--tone', getComputedStyle(card).getPropertyValue('--tone'));
      // The phone goes up into the stage; a stand-in keeps its place
      var from = phone.getBoundingClientRect();
      var slot = document.createElement('div');
      slot.className = 'phone-slot';
      slot.style.width = from.width + 'px';
      slot.style.height = from.height + 'px';
      phone.parentNode.insertBefore(slot, phone);
      sheet.hidden = false;
      stage.appendChild(phone);
      body.scrollTop = 0;
      cur = { phone: phone, slot: slot, back: trigger };
      away.forEach(function (el) { if (el) el.inert = true; });
      root.classList.add('sheet-open');
      phone.style.transition = 'none';
      place(phone, from, phone.getBoundingClientRect());
      var video = phone.querySelector('video');
      if (video && video.paused) { video.muted = true; var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); }
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (!cur) return;
          sheet.classList.add('is-open');
          phone.style.transition = 'transform ' + DUR + 'ms ' + EASE;
          phone.style.transform = '';
        });
      });
      closeBtn.focus({ preventScroll: true });
    }

    function close(instant) {
      if (!cur) return;
      var c = cur;
      cur = null;
      panel.style.transition = '';
      panel.style.transform = '';
      sheet.classList.remove('is-open');
      root.classList.remove('sheet-open');
      away.forEach(function (el) { if (el) el.inert = false; });
      // The phone flies back down to its place on the card, then goes back
      c.phone.style.transition = 'transform ' + DUR + 'ms ' + EASE;
      place(c.phone, c.slot.getBoundingClientRect(), c.phone.getBoundingClientRect());
      function done() {
        c.phone.style.transition = c.phone.style.transform = c.phone.style.transformOrigin = '';
        c.slot.parentNode.replaceChild(c.phone, c.slot);
        if (!cur) sheet.hidden = true;
      }
      if (instant || !DUR) done(); else timer = setTimeout(done, DUR + 40);
      if (c.back && !instant) c.back.focus({ preventScroll: true });
    }

    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (cur && e.key === 'Escape') close();
      if (cur && e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }   // only Close to go to
    });
    narrow.addEventListener && narrow.addEventListener('change', function () { if (!narrow.matches) close(true); });

    // Pull the sheet down to close it: from its grip, or from anywhere on
    // it once its words are scrolled to the top
    var drag = null;
    panel.addEventListener('touchstart', function (e) {
      if (!cur || e.touches.length !== 1) return;
      var onGrip = !!e.target.closest('.sheet__grip');
      drag = { y: e.touches[0].clientY, t: performance.now(), dy: 0, on: false, ok: onGrip || body.scrollTop <= 0 };
    }, { passive: true });
    panel.addEventListener('touchmove', function (e) {
      if (!drag || !drag.ok) return;
      var dy = e.touches[0].clientY - drag.y;
      if (!drag.on && dy < 6) { if (dy < -6) drag.ok = false; return; }
      drag.on = true;
      e.preventDefault();
      drag.dy = Math.max(0, dy);
      panel.style.transition = 'none';
      panel.style.transform = 'translateY(' + drag.dy.toFixed(1) + 'px)';
    }, { passive: false });
    panel.addEventListener('touchend', function () {
      if (!drag) return;
      var d = drag;
      drag = null;
      if (!d.on) return;
      var v = d.dy / Math.max(1, performance.now() - d.t);
      if (d.dy > 0.22 * panel.offsetHeight || v > 0.6) close();
      else { panel.style.transition = ''; panel.style.transform = ''; }
    });
  })();

  /* ---------------------------------------------------------------------
     Footer — MAYANK rolls up into view, like the opening face
     --------------------------------------------------------------------- */
  (function footer() {
    var el = document.querySelector('[data-footer]');
    if (!el || !motion) return;
    var scene = el.querySelector('[data-footer-scene]');
    var name = el.querySelector('[data-footer-name]');
    var span = name.querySelector('[data-fit]');
    var p = 0, cur = 0;

    modules.push({
      measure: function () {
        name.style.fontSize = '100px';
        name.style.fontSize = (100 * scene.offsetWidth * 0.96 / span.offsetWidth).toFixed(2) + 'px';
        // Perspective makes the near end larger; re-centre what you see
        name.style.translate = 'none';
        name.style.setProperty('--rx', '0deg');
        var r = span.getBoundingClientRect();
        name.style.translate = ((root.clientWidth / 2) - (r.left + r.width / 2)).toFixed(1) + 'px 0';
      },
      read: function () {
        var r = el.getBoundingClientRect();
        p = clamp((vh - r.top) / (r.height * 0.85));
      },
      write: function () {
        cur = approach(cur, p, 0.1);
        var e = easeOut(cur);
        name.style.setProperty('--rx', ((1 - e) * -80).toFixed(2) + 'deg');
        setStyle(name, 'opacity', smoothstep(0, 0.5, cur).toFixed(3));
      }
    });
  })();

  /* ---------------------------------------------------------------------
     The cursor: a white drop in place of the pointer. At rest it is a
     round dot; as it moves it draws out behind into a teardrop, its head
     on the pointer and its tail catching up, and when it stops the tail
     runs back in and it settles round with a little wobble. It inverts
     what is under it (mix-blend-mode: difference), so it is white on the
     black and dark on white or mint, and swells a little over anything
     you can click. With a mouse only; it hides while the black hole runs
     and when the pointer leaves the window, and a touch brings back the
     system's own. The tail is a chain of points, each pulled after the
     one before by a spring, drawn as one shape of overlapping circles
     that narrow along it.
     --------------------------------------------------------------------- */
  (function cursor() {
    if (!motion || !window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var R = 8;             // px: the dot's radius
    var N = 9;             // points along it, the head first
    var STIFF = 0.3;       // how hard each point is pulled after the one before, a step
    var KEEP = 0.22;       // how much of its speed it keeps, a step (less: less wobble)
    var LINK = 0.6;        // the most a point trails the one before, in radii
    var TIP = 0.72;        // how much it narrows to the tail (1: to a point)
    var GROW = 1.8;        // its size over something you can click
    var SIZE = 160;        // px: the canvas it is drawn on, round the pointer
    var CLICK = 'a, button, [role="button"], summary, label, select, input, textarea';
    var cv = document.createElement('canvas');
    cv.className = 'cursor';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var g = cv.getContext('2d'), k = 1;
    function fit() {
      k = Math.min(2, window.devicePixelRatio || 1);
      cv.width = cv.height = Math.round(SIZE * k);
    }
    fit();
    window.addEventListener('resize', fit);
    var pts = [];
    for (var i = 0; i < N; i++) pts.push({ x: 0, y: 0, vx: 0, vy: 0 });
    var px = 0, py = 0, here = false, reset = true, vis = 0, grow = 1, growTo = 1, down = 1, acc = 0;

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') { here = false; root.classList.remove('has-cursor'); return; }
      // Only once it really moves: the browser also sends a move of its
      // own after a scroll, from wherever it last saw the mouse
      if (!here && !e.movementX && !e.movementY) return;
      px = e.clientX;
      py = e.clientY;
      if (!here) reset = true;
      here = true;
      root.classList.add('has-cursor');
    }, { passive: true });
    window.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') { here = false; root.classList.remove('has-cursor'); }
      else down = 0.8;
    }, { passive: true });
    window.addEventListener('pointerup', function () { down = 1; }, { passive: true });
    document.addEventListener('pointerover', function (e) {
      growTo = e.target.closest && e.target.closest(CLICK) ? GROW : 1;
    }, { passive: true });
    document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) here = false; });
    window.addEventListener('blur', function () { here = false; });

    function step(r) {
      var lim = LINK * r;
      for (var i = 1; i < N; i++) {
        var p = pts[i], q = pts[i - 1];
        p.vx = p.vx * KEEP + (q.x - p.x) * STIFF;
        p.vy = p.vy * KEEP + (q.y - p.y) * STIFF;
        p.x += p.vx;
        p.y += p.vy;
        var dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
        if (d > lim) { p.x = q.x + dx * lim / d; p.y = q.y + dy * lim / d; }
      }
    }

    // The drop: circles along a smooth line through the points, narrowing
    // from the head to the tail, filled as one shape
    function draw(r) {
      var c = SIZE / 2, hx = pts[0].x, hy = pts[0].y;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, SIZE, SIZE);
      g.beginPath();
      g.moveTo(c + r, c);
      g.arc(c, c, r, 0, 2 * Math.PI);
      for (var i = 0; i < N - 1; i++) {
        var a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(N - 1, i + 2)];
        var len = Math.hypot(d.x - b.x, d.y - b.y);
        if (len < 0.3) continue;
        var n = Math.ceil(len / 1.2);
        for (var j = 1; j <= n; j++) {
          var t = j / n, t2 = t * t, t3 = t2 * t;
          // Catmull-Rom between b and d
          var x = 0.5 * (2 * b.x + (d.x - a.x) * t + (2 * a.x - 5 * b.x + 4 * d.x - e.x) * t2 + (3 * b.x - a.x - 3 * d.x + e.x) * t3);
          var y = 0.5 * (2 * b.y + (d.y - a.y) * t + (2 * a.y - 5 * b.y + 4 * d.y - e.y) * t2 + (3 * b.y - a.y - 3 * d.y + e.y) * t3);
          var f = (i + t) / (N - 1);
          var rr = r * (1 - TIP * Math.pow(f, 1.6));
          var cx = c + x - hx, cy = c + y - hy;
          g.moveTo(cx + rr, cy);
          g.arc(cx, cy, rr, 0, 2 * Math.PI);
        }
      }
      g.fillStyle = '#fff';
      g.fill();
    }

    modules.push({
      live: true,
      write: function (now, dt) {
        var want = here && !frozen ? 1 : 0;
        vis = approach(vis, want, 0.25, 0.01);
        if (!vis && !want) { setStyle(cv, 'opacity', '0'); return; }
        if (reset) {
          pts.forEach(function (p) { p.x = px; p.y = py; p.vx = p.vy = 0; });
          reset = false;
          acc = 0;
        }
        grow = approach(grow, growTo * down, 0.25, 0.002);
        var r = R * grow;
        pts[0].x = px;
        pts[0].y = py;
        acc += Math.min(100, dt);
        for (var n = 0; acc >= 16.667 && n < 6; n++) { step(r); acc -= 16.667; }
        if (acc > 16.667) acc = 0;
        draw(r);
        setStyle(cv, 'opacity', vis.toFixed(3));
        setStyle(cv, 'transform', 'translate3d(' + (px - SIZE / 2).toFixed(1) + 'px,' + (py - SIZE / 2).toFixed(1) + 'px,0)');
      }
    });
  })();

  /* ---------------------------------------------------------------------
     The black hole. Shake the mouse anywhere and a small black hole opens
     right where the pointer is: a black disc in a fast-turning ring of
     white light. Everything on the screen is pulled into it as if it were
     paper or cloth. Each card, line of words, photo and drawing is copied,
     its look frozen, onto a sheet of small tiles; each sheet is a cloth
     that peels up off the page, the edge nearest the hole first,
     stretches towards it, flutters and swirls round it, and is swallowed.
     The page's colour and the space behind it (the backdrop and the
     canvases) go the same way, last, as one big sheet. When the screen is
     empty, black space and stars, the camera moves up to the hole, which
     comes to the middle of the screen as it grows, and a button appears:
     "Get into it". That shakes the screen and takes the camera down into
     the hole, and the page comes back out of the black just where it was.
     With a mouse only, and not with reduced motion. While it runs the
     page stands still: the other modules stop reading the page and their
     clocks stop (frozen), and the scroll is held. The hole, the space and
     the big sheet are WebGL; without it, a blurred white ring round a
     black disc, and the big sheet simply turns into the hole.
     --------------------------------------------------------------------- */
  (function blackHole() {
    if (!motion) return;
    var SVGNS = 'http://www.w3.org/2000/svg';
    var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
    var NOISE = [
      'float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
      'float n3(vec3 x) {',
      '  vec3 i = floor(x), f = fract(x);',
      '  f = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(mix(h3(i), h3(i + vec3(1.0, 0.0, 0.0)), f.x),',
      '                 mix(h3(i + vec3(0.0, 1.0, 0.0)), h3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),',
      '             mix(mix(h3(i + vec3(0.0, 0.0, 1.0)), h3(i + vec3(1.0, 0.0, 1.0)), f.x),',
      '                 mix(h3(i + vec3(0.0, 1.0, 1.0)), h3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);',
      '}',
      'float fbm(vec3 p) {',
      '  float s = 0.0, a = 0.5;',
      '  for (int i = 0; i < 3; i++) { s += a * n3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }',
      '  return s / 0.875;',
      '}'
    ].join('\n');

    /* The hole, over everything: a black disc, a thin white-hot ring, fine
       strands of light swirling round it (the inner ones faster) and two
       bright arcs sweeping round. All white: hot at the ring, a cooler
       silver white out in the swirl */
    var HOLE = PREC + [
      'uniform vec2 uC;',
      'uniform float uR, uT, uSpin, uGlow, uWarp, uAng, uSq;',
      NOISE,
      'void main() {',
      '  vec2 d = (gl_FragCoord.xy - uC) / uR;',
      '  float ca = cos(uAng), sa = sin(uAng);',
      '  d = vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y);',   // the camera rolls...
      '  d.y *= uSq;',                                            // ...and tips, as it dives
      '  float r = length(d), a = atan(d.y, d.x);',
      '  float rr = max(r - 1.0, 0.0), rs = max(r, 1.0);',
      '  float streak = 0.0, hair = 1.0, spark = 0.0;',
      '  if (r < 3.2) {',
      '    float p1 = a - uSpin * 0.8 + 0.85 * log(rs);',
      '    float p2 = a - uSpin * 1.35 + 0.6 * log(rs) + 1.3;',
      '    float n = fbm(vec3(cos(p1) * 1.5, sin(p1) * 1.5, rs * 11.0));',
      '    hair = n3(vec3(cos(p2) * 2.6, sin(p2) * 2.6, rs * 64.0));',
      '    streak = pow(smoothstep(0.38, 0.86, n), 1.6) * (0.25 + smoothstep(0.3, 0.9, hair));',
      '    spark = pow(n3(vec3(cos(p2) * 7.0, sin(p2) * 7.0, rs * 110.0)), 9.0) * smoothstep(3.0, 1.05, r);',
      '  }',
      '  float ring = exp(-pow((r - 1.03) / 0.02, 2.0));',
      '  float soft = exp(-pow((r - 1.05) / 0.09, 2.0));',
      '  float halo = exp(-rr * 2.6);',
      '  float arcs = 0.0;',
      '  for (int i = 0; i < 2; i++) {',
      '    float fi = float(i);',
      '    float ph = uSpin * (1.5 + 0.4 * fi) + fi * 3.1;',
      '    float da = mod(a - ph + 3.14159265, 6.2831853) - 3.14159265;',
      '    float ri = 1.1 + 0.12 * fi + 0.025 * da;',
      '    arcs += exp(-pow((r - ri) / 0.014, 2.0)) * smoothstep(-2.0, 0.4, da) * smoothstep(0.9, 0.3, da);',
      '  }',
      '  float I = (ring * 2.6 + soft * 0.75 + streak * exp(-rr * 2.9) * 2.2 + spark * 5.0 + halo * 0.14 + arcs * 1.3) * uGlow;',
      '  if (uWarp > 0.0) {',
      '    float rays = n3(vec3(cos(a) * 30.0, sin(a) * 30.0, r * 0.6 - uT * 6.0));',
      '    I += pow(rays, 5.0) * uWarp * 3.0 * smoothstep(1.0, 1.3, r);',
      '  }',
      '  float cool = clamp(0.5 * smoothstep(1.03, 2.2, r) + 0.2 * (1.0 - hair), 0.0, 0.7);',
      '  vec3 hue = mix(vec3(1.0, 0.99, 0.97), vec3(0.84, 0.88, 0.95), cool);',
      '  vec3 col = 1.0 - exp(-I * hue * 1.5);',
      '  float disc = smoothstep(1.0, 0.975, r);',
      '  col *= 1.0 - disc;',
      '  gl_FragColor = vec4(col, max(disc, max(col.r, max(col.g, col.b))));',
      '}'
    ].join('\n');

    /* The way back: the smoke you come out through. It blooms out of the
       middle of the black, still turning a little with the swirl you fell
       through, streams out past you and thins, clearing in the middle
       first. The black goes the same way, from the middle out */
    var SMOKE = PREC + [
      'uniform vec2 uC;',
      'uniform float uS, uT, uU, uBlack, uDen;',
      NOISE,
      'void main() {',
      '  vec2 p = (gl_FragCoord.xy - uC) / uS;',
      '  float r = length(p);',
      '  float g = 1.1 * (1.0 - pow(1.0 - uU, 3.0)) * exp(-1.2 * r) + 0.3 * uU;',
      '  float c = cos(g), s = sin(g);',
      '  vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x) / (1.0 + 2.0 * (1.0 - pow(1.0 - uU, 2.5)));',
      '  float w = fbm(vec3(q * 2.8, uT * 0.12));',
      '  float n = fbm(vec3(q * 4.6 + 1.4 * vec2(w, -w), uT * 0.18 + 3.0));',
      '  float m = n3(vec3(q * 11.0 + 2.0 * vec2(-w, w), uT * 0.35 + 7.0));',
      '  float den = 0.85 * n + 0.22 * m + 0.1 * (1.0 - smoothstep(0.0, 1.2, r)) - 0.05;',
      '  float thr = mix(0.2, 1.05, uU) + 0.24 * (1.0 - smoothstep(0.0, 0.85, r)) * smoothstep(0.08, 0.35, uU);',
      '  float rv = 1.8 * uU / 0.12;',
      '  float a = smoothstep(thr, thr + 0.35, den) * (1.0 - smoothstep(rv - 0.4, rv, r)) * uDen;',
      '  a *= 0.55 + 0.4 * smoothstep(0.45, 1.0, den);',
      '  vec3 col = mix(vec3(0.66, 0.7, 0.77), vec3(0.98, 0.98, 0.99), smoothstep(0.35, 1.0, den));',
      '  float bk = uBlack * (1.0 - smoothstep(0.0, 1.0, (uU - 0.03 - 0.12 * r) / 0.3));',
      '  gl_FragColor = vec4(col * a, a + bk * (1.0 - a));',
      '}'
    ].join('\n');

    /* The space, under everything: black, with stars at three depths that
       turn slowly round the hole and spread apart as the camera closes in
       on it, the nearer ones faster */
    var SPACE = PREC + [
      'uniform vec2 uC, uW;',
      'uniform float uZ, uT, uSpin, uPx;',
      'uniform vec3 uBase;',
      'void main() {',
      '  vec2 f = (gl_FragCoord.xy - uC) / uPx;',
      // A dark page's own colour and grain, so what is pulled off it shows
      // no edge; it goes to black as the camera moves in
      '  float gr = fract(sin(dot(floor(gl_FragCoord.xy / uPx), vec2(12.9898, 78.233))) * 43758.5453);',
      '  vec3 col = uBase * (0.86 + 0.28 * gr);',
      '  for (int L = 0; L < 3; L++) {',
      '    float fl = float(L);',
      '    float dep = L == 0 ? 0.16 : (L == 1 ? 0.42 : 1.0);',
      '    float z = 1.0 + (uZ - 1.0) * dep;',
      '    vec2 q = f / z;',
      '    float r = length(q), a = atan(q.y, q.x) - uSpin * (0.012 + 0.02 * dep) * 180.0 / max(r, 180.0);',
      '    q = vec2(cos(a), sin(a)) * r + uW + fl * vec2(311.0, 173.0);',
      '    float cs = 44.0 + 26.0 * fl;',
      '    vec2 cell = floor(q / cs);',
      '    float hs = fract(sin(dot(cell, vec2(127.1, 311.7)) + fl * 17.0) * 43758.5453);',
      '    if (hs > 0.8) {',
      '      vec2 o = vec2(fract(hs * 13.7), fract(hs * 7.3));',
      '      float dd = length(q - (cell + 0.15 + 0.7 * o) * cs) * z;',
      '      float sz = (0.55 + 0.9 * dep) * sqrt(min(z, 4.0));',
      '      float tw = 0.55 + 0.45 * sin(uT * (1.5 + 3.0 * o.x) + hs * 40.0);',
      '      col += vec3(0.82, 0.88, 0.94) * smoothstep(sz + 0.9, sz * 0.2, dd) * tw * (hs - 0.8) * 4.2 * (0.45 + 0.55 * dep);',
      '    }',
      '  }',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    /* The big sheet: the page's colour and canvases, as a textured mesh */
    var FILM_V = [
      'attribute vec2 p;',
      'attribute vec2 t;',
      'attribute float s;',
      'uniform vec2 uS;',
      'varying vec2 vT;',
      'varying float vS;',
      'void main() {',
      '  vT = t; vS = s;',
      '  gl_Position = vec4(p.x / uS.x * 2.0 - 1.0, 1.0 - p.y / uS.y * 2.0, 0.0, 1.0);',
      '}'
    ].join('\n');
    var FILM_F = PREC + [
      'uniform sampler2D uTex;',
      'varying vec2 vT;',
      'varying float vS;',
      'void main() {',
      '  vec4 c = texture2D(uTex, vT);',
      '  gl_FragColor = vec4(c.rgb * vS, c.a);',
      '}'
    ].join('\n');
    var TRI_V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';

    var state = 'idle', t0 = 0, last = 0, endAt = -1e4, born = performance.now();
    var el = null, cv = null, bg = null, cloth = null, samples = null, styleEl = null, tOpen = 0;
    var ring = null, disc = null, mist = null, haze = null, hazeF = '', glT = null, glB = null, UT = {}, US = {}, UB = {}, B = null, TP = null;
    var grainImg = null;
    var W = 0, H = 0, k = 1, Rf = 0, R0 = 0, F = 900, Dref = 800, Dmax = 1000;
    var p0 = { x: 0, y: 0 };                   // where it opened
    var base = [0, 0, 0], baseK = 0;             // the space's starting colour
    var hole = { x: 0, y: 0, r: 0 }, spin = 0, zoom = 1, feed = 0;
    var layers = [], lockY = 0, focusWas = null, away = [];
    var jobs = [], cap = null, sheets = [], film = null, tS = 0, swapped = false, glass = [];

    /* ---- WebGL ---- */
    function context(c) {
      var g = null;
      try { g = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); } catch (e) { g = null; }
      return g;
    }
    function program(g, vs, fs) {
      function sh(type, src) {
        var s = g.createShader(type);
        g.shaderSource(s, src);
        g.compileShader(s);
        return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null;
      }
      var v = sh(g.VERTEX_SHADER, vs), f = sh(g.FRAGMENT_SHADER, fs);
      if (!v || !f) return null;
      var pr = g.createProgram();
      g.attachShader(pr, v);
      g.attachShader(pr, f);
      g.linkProgram(pr);
      return g.getProgramParameter(pr, g.LINK_STATUS) ? pr : null;
    }
    function uniforms(g, pr, names, into) {
      names.forEach(function (n) { into[n] = g.getUniformLocation(pr, n); });
    }
    function initTop(c) {
      var g = context(c);
      if (!g) return null;
      var pr = program(g, TRI_V, HOLE), ps = program(g, TRI_V, SMOKE);
      if (!pr || !ps) return null;
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      uniforms(g, pr, ['uC', 'uR', 'uT', 'uSpin', 'uGlow', 'uWarp', 'uAng', 'uSq'], UT);
      uniforms(g, ps, ['uC', 'uS', 'uT', 'uU', 'uBlack', 'uDen'], US);
      TP = { hole: { pr: pr, at: g.getAttribLocation(pr, 'p') }, smoke: { pr: ps, at: g.getAttribLocation(ps, 'p') }, on: null };
      return g;
    }
    // Which of the two the top canvas draws with
    function topUse(which) {
      if (TP.on === which) return;
      var P = TP[which];
      glT.useProgram(P.pr);
      glT.enableVertexAttribArray(P.at);
      glT.vertexAttribPointer(P.at, 2, glT.FLOAT, false, 0, 0);
      TP.on = which;
    }
    function initBottom(c) {
      var g = context(c);
      if (!g) return null;
      var sp = program(g, TRI_V, SPACE), fp = program(g, FILM_V, FILM_F);
      if (!sp || !fp) return null;
      B = { sp: sp, fp: fp, tri: g.createBuffer(), vbuf: g.createBuffer(), ibuf: g.createBuffer(), tex: g.createTexture(), n: 0, verts: null };
      g.bindBuffer(g.ARRAY_BUFFER, B.tri);
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      B.spP = g.getAttribLocation(sp, 'p');
      B.fpP = g.getAttribLocation(fp, 'p');
      B.fpT = g.getAttribLocation(fp, 't');
      B.fpS = g.getAttribLocation(fp, 's');
      uniforms(g, sp, ['uC', 'uW', 'uZ', 'uT', 'uSpin', 'uPx', 'uBase'], UB);
      B.uS = g.getUniformLocation(fp, 'uS');
      B.uTex = g.getUniformLocation(fp, 'uTex');
      g.bindTexture(g.TEXTURE_2D, B.tex);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      return g;
    }

    function build() {
      if (el) return;
      el = document.createElement('div');
      el.className = 'bh';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'A black hole');
      el.setAttribute('aria-describedby', 'bh-note');
      el.tabIndex = -1;
      el.innerHTML = '<canvas class="bh__bg" aria-hidden="true"></canvas>' +
        '<div class="bh__cloth" aria-hidden="true"></div>' +
        '<div class="bh__samples" aria-hidden="true"></div>' +
        '<div class="bh__haze" aria-hidden="true"></div>' +
        '<canvas class="bh__cv" aria-hidden="true"></canvas>' +
        '<p class="bh__note" id="bh-note">It pulls the page in, takes you through and brings you back where you were, in about eight seconds. Escape skips ahead to the end.</p>';
      document.body.appendChild(el);
      bg = el.querySelector('.bh__bg');
      cloth = el.querySelector('.bh__cloth');
      samples = el.querySelector('.bh__samples');
      haze = el.querySelector('.bh__haze');
      cv = el.querySelector('.bh__cv');
      var note = el.querySelector('.bh__note');
      styleEl = document.createElement('style');
      document.head.appendChild(styleEl);
      glT = initTop(cv);
      glB = glT ? initBottom(bg) : null;
      if (!glB) {
        // Without WebGL: a ring and a disc, and the big sheet on a plain canvas
        if (glT) { glT = null; el.removeChild(cv); } else el.removeChild(cv);
        el.removeChild(bg);
        bg = document.createElement('canvas');
        bg.className = 'bh__bg';
        el.insertBefore(bg, cloth);
        cv = null;
        ring = document.createElement('div');
        ring.className = 'bh__ring';
        disc = document.createElement('div');
        disc.className = 'bh__disc';
        mist = document.createElement('div');
        mist.className = 'bh__mist';
        el.insertBefore(disc, note);
        el.insertBefore(ring, disc);
        el.insertBefore(mist, note);
      }
      away = [document.querySelector('.site-header'), document.getElementById('main'), document.querySelector('.site-footer')].filter(Boolean);
      // The grain worked into the mint, to paint the backdrop with
      var bd = document.querySelector('[data-backdrop]');
      var m = bd && /url\("?(data:[^")]+)"?\)/.exec(getComputedStyle(bd).backgroundImage);
      if (m) { grainImg = new Image(); grainImg.src = m[1]; }
    }

    /* Shaking: the pointer turning back on itself at least four times
       within 0.85 s along either axis, each stroke 34px or more and
       quicker than a third of a second */
    var runs = { x: { dir: 0, len: 0, t0: 0, flips: [] }, y: { dir: 0, len: 0, t0: 0, flips: [] } };
    var px = null, py = null, warm = false;
    function track(run, d, now) {
      if (!d) return false;
      var dir = d > 0 ? 1 : -1;
      if (dir === run.dir) { run.len += Math.abs(d); return false; }
      if (run.dir && run.len >= 34 && now - run.t0 < 340) run.flips.push(now);
      run.dir = dir; run.len = Math.abs(d); run.t0 = now;
      while (run.flips.length && now - run.flips[0] > 850) run.flips.shift();
      return run.flips.length >= 4;
    }
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || e.buttons || state !== 'idle') { px = null; return; }
      if (!warm) {
        // There is a mouse: set the hole up while the page is idle
        warm = true;
        (window.requestIdleCallback || function (f) { return setTimeout(f, 400); })(build);
      }
      var now = performance.now();
      if (px !== null) {
        var shook = track(runs.x, e.clientX - px, now) | track(runs.y, e.clientY - py, now);
        if (shook && now - endAt > 1500 && !document.hidden && !root.classList.contains('sheet-open')) {
          runs.x.flips.length = runs.y.flips.length = 0;
          open(e.clientX, e.clientY);
        }
      }
      px = e.clientX; py = e.clientY;
    }, { passive: true });

    /* While it runs nothing scrolls the page */
    function block(e) {
      if (state === 'idle') return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    window.addEventListener('wheel', block, { capture: true, passive: false });
    window.addEventListener('touchmove', block, { capture: true, passive: false });
    window.addEventListener('keydown', function (e) {
      if (state === 'idle') return;
      if (e.key === 'Escape') { e.preventDefault(); skip(); return; }
      if (e.key === 'Tab') { e.preventDefault(); el.focus({ preventScroll: true }); return; }
      if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) block(e);
    }, true);
    window.addEventListener('scroll', function () {
      if (state !== 'idle' && Math.abs(window.scrollY - lockY) > 1) window.scrollTo(0, lockY);
    }, { passive: true });

    /* ---- The page's layers: hidden while their copies are pulled in,
       then turned back in from the black at the end ---- */
    function grab() {
      layers = [document.querySelector('.site-header'), document.querySelector('[data-backdrop]'),
        document.querySelector('[data-space-field]'), document.getElementById('main'), document.querySelector('.site-footer')]
        .filter(Boolean).map(function (n) {
          var r = n.getBoundingClientRect();
          return { el: n, x: r.left, y: r.top };
        });
    }
    function turnIn(s, deg) {
      layers.forEach(function (L) {
        var st = L.el.style, lx = (W / 2 - L.x).toFixed(1), ly = (H / 2 - L.y).toFixed(1);
        st.visibility = '';
        st.transformOrigin = '0 0';
        st.transform = 'translate(' + lx + 'px,' + ly + 'px) rotate(' + deg.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ') translate(' + (-lx) + 'px,' + (-ly) + 'px)';
      });
    }
    function hideLayers() { layers.forEach(function (L) { L.el.style.visibility = 'hidden'; }); }
    function release() {
      layers.forEach(function (L) {
        var st = L.el.style;
        st.visibility = st.transform = st.transformOrigin = '';
      });
    }

    /* =====================================================================
       Taking the page apart. What is on screen is split into pieces: the
       blocks you see (a card, a line of words, a photo, a face of the
       cuboid), each copied with every style it has worked out, so the copy
       looks the same anywhere; and the canvases and the backdrop, painted
       together into one picture. The work is spread over a few frames
       while the hole opens.
       ===================================================================== */
    // Properties a child takes from its parent
    var INHERIT = /^(--|color|font|line-height|letter-spacing|word-spacing|text-(align|indent|transform|shadow|rendering|wrap|orientation|combine|underline|emphasis|justify|size|anchor|spacing|autospace)|white-space|visibility|cursor|direction|list-style|quotes|tab-size|hyphen|word-break|overflow-wrap|line-break|-webkit-text-(fill|stroke|security)|-webkit-(font|locale|hyphen|line-break|rtl|print|user-modify|ruby|writing|box-direction|border-(horizontal|vertical))|caret|fill|stroke|paint-order|marker|writing-mode|orientation|border-collapse|border-spacing|empty-cells|caption-side|image-|pointer-events|shape-rendering|color-|dominant-baseline|clip-rule|ruby|speak|math|accent-color|forced-color|print-color|dynamic-range|interpolate-size|-webkit-tap)/;
    // Left as they are, or set for the copy itself
    var SKIP = /^(transition|will-change|view-transition|anchor-name|position-anchor|content-visibility|interactivity)/;
    var ROOT = /^(position|left|top|right|bottom|inset|margin|transform|translate|rotate|scale|opacity|visibility|z-index|float|offset|pointer-events)$|^(inset|margin)-/;
    var defs = {}, pdef = null, rid = 0;

    function readAll(cs) {
      var o = {};
      for (var i = 0; i < cs.length; i++) o[cs[i]] = cs.getPropertyValue(cs[i]);
      return o;
    }
    function defaultsFor(n) {
      var key = (n.namespaceURI === SVGNS ? 's:' : '') + n.localName;
      if (defs[key]) return defs[key];
      var s = n.namespaceURI === SVGNS ? document.createElementNS(SVGNS, n.localName) : document.createElement(n.localName);
      samples.appendChild(s);
      defs[key] = readAll(getComputedStyle(s));
      samples.removeChild(s);
      return defs[key];
    }
    function pseudoDefaults() {
      if (pdef) return pdef;
      var s = document.createElement('div');
      s.className = 'bh__pd';
      samples.appendChild(s);
      pdef = readAll(getComputedStyle(s, '::before'));
      samples.removeChild(s);
      return pdef;
    }
    // The rule that makes a copy of n look as n does: whatever differs from
    // a plain element of its kind, or, for what is inherited, from its parent
    function declare(vals, parentVals, def, root) {
      var s = '';
      for (var p in vals) {
        if (SKIP.test(p) || (root && ROOT.test(p))) continue;
        var v = vals[p];
        if (INHERIT.test(p) ? (parentVals ? v === parentVals[p] : v === def[p]) : v === def[p]) continue;
        s += p + ':' + v + ';';
      }
      return s;
    }
    function copyOne(src, dst, parentVals, css, root, op, todo) {
      var cs = getComputedStyle(src), vals = readAll(cs);
      var cls = 'bhc' + (++rid);
      var body = declare(vals, parentVals, defaultsFor(src), root);
      if (root) {
        body += 'position:absolute;left:0;top:0;margin:0;transform:none;translate:none;rotate:none;scale:none;float:none;' +
          'z-index:auto;visibility:inherit;pointer-events:none;opacity:' + op.toFixed(3) + ';';
        if (vals.display === 'inline') body += 'display:inline-block;';
      }
      css.push('.' + cls + '{' + body + 'transition:none;will-change:auto}');
      ['::before', '::after'].forEach(function (ps) {
        var pc = getComputedStyle(src, ps), c = pc.getPropertyValue('content');
        if (!c || c === 'none' || c === 'normal') return;
        // Frosted glass (the header's band) can't frost a sheet of tiles: it
        // stays where it is, over everything, and clears as the pull starts
        var bf = pc.getPropertyValue('backdrop-filter') || pc.getPropertyValue('-webkit-backdrop-filter');
        if (bf && bf !== 'none') {
          if (root && cap) cap.glass.push({ r: src.getBoundingClientRect(), body: declare(readAll(pc), null, pseudoDefaults(), false), op: parseFloat(pc.opacity) });
          return;
        }
        // (content always: without it there is no pseudo-element at all)
        css.push('.' + cls + ps + '{content:' + c + ';' + declare(readAll(pc), vals, pseudoDefaults(), false) + 'transition:none}');
      });
      // A copy, not the thing: no ids, classes, inline styles or data
      for (var i = dst.attributes.length - 1; i >= 0; i--) {
        var a = dst.attributes[i].name;
        if (a === 'id' || a === 'class' || a === 'style' || a.indexOf('data-') === 0 || a === 'tabindex' || a === 'href') dst.removeAttribute(a);
      }
      dst.setAttribute('class', cls);
      var sk = src.children, dk = dst.children;
      for (var j = Math.min(sk.length, dk.length) - 1; j >= 0; j--) todo.push([sk[j], dk[j], vals]);
      return vals;
    }
    // A whole tree at once; prepare() below does it a few elements a step
    function copyNode(src, dst, parentVals, css, root, op) {
      var todo = [], v = copyOne(src, dst, parentVals, css, root, op, todo);
      while (todo.length) { var w = todo.pop(); copyOne(w[0], w[1], w[2], css, false, 1, todo); }
      return v;
    }

    function boxOf(cs) {
      return !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) || cs.backgroundImage !== 'none' ||
        cs.boxShadow !== 'none' || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') ||
        (parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== 'none');
    }
    function onScreen(r, pad) {
      return r.right > -pad && r.left < W + pad && r.bottom > -pad && r.top < H + pad && r.width > 0.5 && r.height > 0.5;
    }
    // Really seen: not just a sliver at the edge
    function seen(r) {
      var iw = Math.min(r.right, W) - Math.max(r.left, 0), ih = Math.min(r.bottom, H) - Math.max(r.top, 0);
      return iw >= 10 && ih >= 10 && iw * ih >= Math.min(0.06 * r.width * r.height, 6000);
    }
    function hasText(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) return true;
      return false;
    }
    // Walk the page: into anything big, in 3D, or holding a canvas; the
    // rest are the pieces. Pieces never nest
    function walk(n, op, out, mk) {
      var cs = getComputedStyle(n);
      if (cs.display === 'none') return;
      op *= parseFloat(cs.opacity);
      if (op < 0.02) return;
      if (n.localName === 'canvas' || n.localName === 'script' || n.localName === 'style' || n === el) return;
      var r = n.getBoundingClientRect(), kids = n.children;
      var deep = cs.transformStyle === 'preserve-3d', area = r.width * r.height;
      var into = cs.display === 'contents' || deep || (kids.length && !hasText(n) &&
        (area > 0.45 * W * H || area < 1 || n.querySelector('canvas')));
      if (into) {
        if (!deep && cs.display !== 'contents' && boxOf(cs) && onScreen(r, 0) && cs.visibility === 'visible') {
          out.push({ el: n, op: op, box: true, r: r, mk: mk });
        }
        var own = maskOf(cs, r);
        if (own) mk = (mk || []).concat([own]);
        for (var i = 0; i < kids.length; i++) walk(kids[i], op, out, mk);
        return;
      }
      if (cs.visibility !== 'visible' || !seen(r)) return;
      if (!/\S/.test(n.textContent) && !n.querySelector('img, svg, picture, video') && !boxOf(cs) &&
        !/^(img|svg|picture|video)$/.test(n.localName)) return;
      if (n.namespaceURI === SVGNS || /^(img|video|picture|svg|br|hr|input)$/.test(n.localName)) {
        // A piece holds four marks at its corners while it is measured, so it
        // has to be an element that can hold children
        out.push({ el: n, op: op, box: true, r: r, solid: true, mk: mk });
        return;
      }
      out.push({ el: n, op: op, cs: cs, mk: mk });
    }

    /* A container's mask (a straight gradient, like the reel's fade at top
       and bottom) is on the screen, not on its pieces: worked out here so
       each tile can carry its own share of it */
    function maskOf(cs, r) {
      var v = (cs.getPropertyValue('mask-image') || cs.getPropertyValue('-webkit-mask-image') || '').trim();
      var m = /^linear-gradient\((.*)\)$/.exec(v);
      if (!m) return null;
      var body = m[1], ang = 180, d = /^\s*(-?[\d.]+)deg\s*,/.exec(body), w = /^\s*to ([a-z ]+),/.exec(body);
      if (d) ang = parseFloat(d[1]);
      else if (w) {
        ang = { top: 0, right: 90, bottom: 180, left: 270 }[w[1].trim()];
        if (ang == null) return null;
      }
      var st = [], re = /rgba?\(([^)]*)\)(?:\s*(-?[\d.]+)%)?/g, g;
      while ((g = re.exec(body))) {
        var c = g[1].split(/[\s,\/]+/).filter(Boolean);
        st.push([g[2] == null ? null : parseFloat(g[2]) / 100, c.length > 3 ? parseFloat(c[3]) : 1]);
      }
      if (st.length < 2) return null;
      if (st[0][0] == null) st[0][0] = 0;
      if (st[st.length - 1][0] == null) st[st.length - 1][0] = 1;
      for (var i = 1; i < st.length - 1; i++) {
        if (st[i][0] != null) continue;
        var j = i;
        while (st[j][0] == null) j++;
        for (var q = i; q < j; q++) st[q][0] = st[i - 1][0] + (st[j][0] - st[i - 1][0]) * (q - i + 1) / (j - i + 1);
      }
      var a = ang * Math.PI / 180;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, dx: Math.sin(a), dy: -Math.cos(a),
        L: Math.abs(r.width * Math.sin(a)) + Math.abs(r.height * Math.cos(a)) || 1, s: st };
    }
    function maskAt(mk, x, y) {
      var A = 1;
      mk.forEach(function (M) {
        var t = ((x - M.x) * M.dx + (y - M.y) * M.dy) / M.L + 0.5, s = M.s, a = s[0][1];
        if (t >= s[s.length - 1][0]) a = s[s.length - 1][1];
        else for (var i = 1; i < s.length; i++) {
          if (t < s[i][0]) { a = t <= s[i - 1][0] ? s[i - 1][1] : lerp(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0])); break; }
        }
        A *= a;
      });
      return A;
    }
    // A tile's share: the mask's values at its corners, as a straight
    // gradient across it. Not as see-through tiles (where two overlap they
    // would show a line) but as the page's own colour laid over the tile,
    // which looks the same against that colour
    function tileFade(t, P, hm, x0, y0, bw, bh) {
      var at = function (x, y) { var p = mapH(hm, x / P.w, y / P.h); return maskAt(P.mk, p[0], p[1]); };
      var a0 = at(x0, y0), a1 = at(x0 + bw, y0), a2 = at(x0 + bw, y0 + bh), a3 = at(x0, y0 + bh);
      var ac = (a0 + a1 + a2 + a3) / 4, lo = Math.min(a0, a1, a2, a3), hi = Math.max(a0, a1, a2, a3);
      if (lo > 0.995) return;
      var c = 'rgba(' + cap.bk.join(',') + ',', f = document.createElement('div');
      f.className = 'bh__f';
      f.style.width = bw.toFixed(2) + 'px';
      f.style.height = bh.toFixed(2) + 'px';
      if (hi - lo < 0.01) { f.style.background = c + (1 - ac).toFixed(3) + ')'; t.appendChild(f); return; }
      var gx = ((a1 - a0) + (a2 - a3)) / (2 * bw), gy = ((a3 - a0) + (a2 - a1)) / (2 * bh);
      var th = Math.atan2(gx, -gy), gl = Math.hypot(gx, gy);
      var Lb = Math.abs(bw * Math.sin(th)) + Math.abs(bh * Math.cos(th));
      var s0 = ac - gl * Lb / 2, s1 = ac + gl * Lb / 2, k = s1 - s0, stops = [[0, s0]];
      [[0, (0 - s0) / k], [1, (1 - s0) / k]].forEach(function (b) { if (b[1] > 0 && b[1] < 1) stops.push([b[1], b[0]]); });
      stops.push([1, s1]);
      stops.sort(function (p, q) { return p[0] - q[0]; });
      f.style.background = 'linear-gradient(' + (th * 180 / Math.PI).toFixed(2) + 'deg,' + stops.map(function (p) {
        return c + (1 - clamp(p[1])).toFixed(3) + ') ' + (p[0] * 100).toFixed(2) + '%';
      }).join(',') + ')';
      t.appendChild(f);
    }

    /* Where each piece's corners are on screen: four marks put at its
       corners, wherever 3D transforms take them, read in one go */
    function corners(list) {
      var marks = [];
      list.forEach(function (P) {
        var n = P.el, cs = P.cs, st = n.style;
        var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
        var w = parseFloat(cs.width), h = parseFloat(cs.height);
        if (cs.boxSizing !== 'border-box') {
          w += (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) + bl + (parseFloat(cs.borderRightWidth) || 0);
          h += (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + bt + (parseFloat(cs.borderBottomWidth) || 0);
        }
        if (!(w > 0) || !(h > 0)) { w = n.offsetWidth; h = n.offsetHeight; }
        P.w = w; P.h = h;
        P.was = cs.position === 'static' ? [st.getPropertyValue('position'), st.getPropertyPriority('position')] : null;
        if (P.was) st.setProperty('position', 'relative', 'important');
        P.marks = [[-bl, -bt], [w - bl, -bt], [w - bl, h - bt], [-bl, h - bt]].map(function (c) {
          var m = document.createElement('span');
          m.style.cssText = 'position:absolute!important;left:' + c[0] + 'px!important;top:' + c[1] +
            'px!important;width:0!important;height:0!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;translate:none!important;display:block!important';
          n.appendChild(m);
          marks.push(m);
          return m;
        });
      });
      list.forEach(function (P) {
        P.q = P.marks.map(function (m) { var r = m.getBoundingClientRect(); return [r.left, r.top]; });
      });
      marks.forEach(function (m) { m.remove(); });
      list.forEach(function (P) {
        if (P.was) {
          if (P.was[0]) P.el.style.setProperty('position', P.was[0], P.was[1]);
          else P.el.style.removeProperty('position');
        }
        delete P.marks; delete P.was;
      });
    }
    function area4(q) {
      var a = 0;
      for (var i = 0; i < 4; i++) { var j = (i + 1) % 4; a += q[i][0] * q[j][1] - q[j][0] * q[i][1]; }
      return a / 2;
    }

    /* The canvases and the backdrop, painted into one picture, back to
       front. The journey cards' colour is on a canvas under their words:
       it goes with each card (its underlay) and is cut out of the picture */
    function paint(pieces) {
      var c = document.createElement('canvas');
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      var g = c.getContext('2d');
      var bd = document.querySelector('[data-backdrop]');
      var bcs = bd && getComputedStyle(bd);
      g.fillStyle = bcs && bcs.display !== 'none' ? bcs.backgroundColor : '#050505';
      g.fillRect(0, 0, c.width, c.height);
      if (bcs && bcs.display !== 'none' && grainImg && grainImg.complete && grainImg.naturalWidth && /grain|svg/.test(bcs.backgroundImage)) {
        g.save();
        g.globalCompositeOperation = 'overlay';
        g.scale(k, k);
        var gw = 200, gh = 200;
        for (var y = 0; y < H; y += gh) for (var x = 0; x < W; x += gw) g.drawImage(grainImg, x, y, gw, gh);
        g.restore();
      }
      // The page's colour, grain and all: behind a dark page the space
      // starts out that colour
      base = [0, 0, 0];
      cap.bk = [5, 5, 5];
      try {
        var sw = Math.min(96, c.width), shh = Math.min(96, c.height), px = g.getImageData(0, 0, sw, shh).data, sum = [0, 0, 0];
        for (var pi = 0; pi < px.length; pi += 4) { sum[0] += px[pi]; sum[1] += px[pi + 1]; sum[2] += px[pi + 2]; }
        var np = px.length / 4, avg = sum.map(function (v) { return v / np / 255; });
        cap.bk = avg.map(function (v) { return Math.round(v * 255); });
        if (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2] < 0.12) base = avg;
      } catch (e) { /* a tainted canvas: black it is */ }
      var cards = pieces.filter(function (P) { return P.el.hasAttribute('data-panel'); });
      ['[data-space-field]', '[data-rock]', '[data-dust]', '[data-cells]', '[data-rope]'].forEach(function (sel) {
        var n = document.querySelector(sel);
        if (!n || !n.width || !n.height) return;
        var cs = getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility !== 'visible') return;
        var op = parseFloat(cs.opacity);
        for (var a = n.parentElement; a && a !== document.body; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
        var r = n.getBoundingClientRect();
        if (op < 0.01 || !onScreen(r, 0)) return;
        var src = n;
        if (sel === '[data-cells]' && cards.length) {
          cards.forEach(function (P) { P.under = underlay(n, r, P); });
          src = document.createElement('canvas');
          src.width = n.width; src.height = n.height;
          var sg = src.getContext('2d');
          sg.drawImage(n, 0, 0);
          sg.globalCompositeOperation = 'destination-out';
          sg.setTransform(n.width / r.width, 0, 0, n.height / r.height, -r.left * n.width / r.width, -r.top * n.height / r.height);
          cards.forEach(function (P) {
            var q = grow(P.q, 1.5);
            sg.beginPath();
            sg.moveTo(q[0][0], q[0][1]);
            for (var i = 1; i < 4; i++) sg.lineTo(q[i][0], q[i][1]);
            sg.closePath();
            sg.fill();
          });
        }
        g.globalAlpha = op;
        g.drawImage(src, r.left * k, r.top * k, r.width * k, r.height * k);
        g.globalAlpha = 1;
      });
      return c;
    }
    function grow(q, d) {
      var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
      return q.map(function (p) {
        var dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1;
        return [p[0] + dx / l * d, p[1] + dy / l * d];
      });
    }
    // The cells canvas under a card, taken into the card's own flat space:
    // in two triangles, each mapped exactly at its corners
    function underlay(n, r, P) {
      var s = Math.min(1, 700 / Math.max(P.w, P.h));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(P.w * s));
      c.height = Math.max(1, Math.round(P.h * s));
      var g = c.getContext('2d'), q = P.q, w = c.width, h = c.height;
      [[[0, 0], [w, 0], [0, h], q[0], q[1], q[3]], [[w, 0], [w, h], [0, h], q[1], q[2], q[3]]].forEach(function (T) {
        // local = M (screen - origin): solve the affine taking the screen
        // triangle onto the local one
        var a = T[3], b = T[4], d = T[5], la = T[0], lb = T[1], ld = T[2];
        var sx1 = b[0] - a[0], sy1 = b[1] - a[1], sx2 = d[0] - a[0], sy2 = d[1] - a[1];
        var det = sx1 * sy2 - sx2 * sy1;
        if (Math.abs(det) < 1e-6) return;
        var lx1 = lb[0] - la[0], ly1 = lb[1] - la[1], lx2 = ld[0] - la[0], ly2 = ld[1] - la[1];
        // M * [sx1 sx2; sy1 sy2] = [lx1 lx2; ly1 ly2]
        var i11 = sy2 / det, i12 = -sx2 / det, i21 = -sy1 / det, i22 = sx1 / det;
        var m11 = lx1 * i11 + lx2 * i21, m12 = lx1 * i12 + lx2 * i22;
        var m21 = ly1 * i11 + ly2 * i21, m22 = ly1 * i12 + ly2 * i22;
        g.save();
        g.beginPath();
        g.moveTo(la[0], la[1]); g.lineTo(lb[0], lb[1]); g.lineTo(ld[0], ld[1]); g.closePath();
        g.clip();
        g.setTransform(m11, m21, m12, m22, la[0] - m11 * a[0] - m12 * a[1], la[1] - m21 * a[0] - m22 * a[1]);
        g.drawImage(n, r.left, r.top, r.width, r.height);
        g.restore();
      });
      return c;
    }

    /* The work, a few steps a frame */
    function plan() {
      var list = [];
      [document.getElementById('main'), document.querySelector('.site-footer'), document.querySelector('.site-header')]
        .forEach(function (n) { if (n) walk(n, 1, list); });
      var leaves = list.filter(function (P) { return !P.box; });
      corners(leaves);
      list.forEach(function (P) {
        if (!P.box) return;
        var r = P.r;
        P.q = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
        P.w = r.width; P.h = r.height;
      });
      // Faces turned away, or edge on, are not seen
      list = list.filter(function (P) {
        var a = area4(P.q);
        if (!(Math.abs(a) > 6) || Math.abs(a) < 0.12 * P.w * P.h * (P.box ? 0 : 1)) return false;
        return !(a < 0 && P.cs && P.cs.backfaceVisibility === 'hidden');
      });
      cap = { pieces: list, css: [], i: 0, glass: [] };
      list.forEach(function (P) { jobs.push(function () { prepare(P); }); });
      jobs.push(function () { cap.pic = paint(cap.pieces); });
      jobs.push(function () {
        styleEl.textContent = cap.css.join('\n');
        cap.css = null;
      });
      jobs.push(lay);
    }
    function prepare(P) {
      var n = P.el;
      if (P.solid) {
        // Something that can't hold the marks (a picture, a drawing): copied
        // as it is and set over its box on screen
        var s = n.cloneNode(true);
        copyNode(n, s, null, cap.css, true, 1);
        s.style.cssText = 'width:' + P.w + 'px;height:' + P.h + 'px;box-sizing:border-box';
        P.proto = s;
        return;
      }
      var c = P.box ? n.cloneNode(false) : n.cloneNode(true), todo = [];
      copyOne(n, c, null, cap.css, true, 1, todo);
      if (P.box) c.style.cssText = 'width:' + P.w + 'px;height:' + P.h + 'px;box-sizing:border-box;overflow:visible';
      P.proto = c;
      // The rest of its elements, a few milliseconds' worth a step
      if (todo.length) jobs.unshift(function more() {
        var until = performance.now() + 3;
        while (todo.length && performance.now() < until) { var w = todo.pop(); copyOne(w[0], w[1], w[2], cap.css, false, 1, todo); }
        if (todo.length) jobs.unshift(more);
      });
    }

    /* Each piece on its sheet of tiles: a tile is a window onto a copy of
       the piece, moved and bent with one 3D matrix to its four corners */
    function lay() {
      var total = 0;
      cap.pieces.forEach(function (P) { total += Math.abs(area4(P.q)); });
      var sp = clamp(Math.sqrt(total / 260), 46, 120);
      var frag = document.createDocumentFragment();
      sheets = [];
      // A piece a step, so laying them out never holds up a frame for long
      var steps = cap.pieces.map(function (P) { return function () { layPiece(P, sp, frag); }; });
      steps.push(function () { layEnd(frag); });
      jobs.unshift.apply(jobs, steps);
    }
    function layPiece(P, sp, frag) {
      var q = P.q;
      var sw = (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])) / 2;
      var sh = (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2;
      var nx = Math.round(clamp(sw / sp, 1, 16)), ny = Math.round(clamp(sh / sp, 1, 12));
      var hm = homography(q, 1, 1);
      var S = sheet(nx, ny, function (u, v) { return mapH(hm, u, v); }, P.box && !P.solid ? 0.55 : 1);
      S.tiles = [];
      var tw = P.w / nx, th = P.h / ny, into = frag;
      // A see-through piece is faded as a whole: faded tile by tile, the
      // strips where tiles overlap would show twice as strong
      if (P.op < 0.995) {
        into = document.createElement('div');
        into.className = 'bh__g';
        into.style.opacity = P.op.toFixed(3);
        frag.appendChild(into);
      }
      S.tw = tw; S.th = th;
      for (var j = 0; j < ny; j++) {
        for (var i = 0; i < nx; i++) {
          var t = document.createElement('div');
          t.className = 'bh__t';
          t.style.width = (tw + OV).toFixed(2) + 'px';
          t.style.height = (th + OV).toFixed(2) + 'px';
          var inner = document.createElement('div');
          inner.className = 'bh__i';
          inner.style.transform = 'translate(' + (-i * tw).toFixed(2) + 'px,' + (-j * th).toFixed(2) + 'px)';
          if (P.under) {
            var u = document.createElement('canvas');
            u.className = 'bh__u';
            var us = P.under.width / P.w;
            u.width = Math.max(1, Math.ceil((tw + OV) * us));
            u.height = Math.max(1, Math.ceil((th + OV) * us));
            u.style.width = (u.width / us).toFixed(2) + 'px';
            u.style.height = (u.height / us).toFixed(2) + 'px';
            u.style.transform = 'translate(' + (i * tw).toFixed(2) + 'px,' + (j * th).toFixed(2) + 'px)';
            u.getContext('2d').drawImage(P.under, -i * tw * us, -j * th * us);
            inner.appendChild(u);
          }
          inner.appendChild(P.proto.cloneNode(true));
          t.appendChild(inner);
          if (P.mk) tileFade(t, P, hm, i * tw, j * th, tw + OV, th + OV);
          into.appendChild(t);
          S.tiles.push({ el: t, i: i, j: j, on: true, m: '', b: -1 });
        }
      }
      sheets.push(S);
    }
    function layEnd(frag) {
      glass = cap.glass.map(function (G) {
        var cls = 'bhc' + (++rid), w = document.createElement('div'), g = document.createElement('div');
        styleEl.textContent += '\n.' + cls + '{' + G.body + 'z-index:auto;visibility:inherit;pointer-events:none;transition:none}';
        w.style.cssText = 'position:absolute;left:' + G.r.left + 'px;top:' + G.r.top + 'px;width:' + G.r.width + 'px;height:' + G.r.height + 'px';
        g.className = cls;
        w.appendChild(g);
        frag.appendChild(w);
        return { el: g, op: G.op };
      });
      cloth.appendChild(frag);
      // The page's colour and canvases: one big sheet
      film = sheet(Math.round(clamp(W / 38, 12, 60)), Math.round(clamp(H / 38, 8, 40)), function (u, v) { return [u * W, v * H]; }, 0.4);
      film.late = 0.22;
      film.whole = true;
      if (glB) {
        glB.bindTexture(glB.TEXTURE_2D, B.tex);
        glB.pixelStorei(glB.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        glB.texImage2D(glB.TEXTURE_2D, 0, glB.RGBA, glB.RGBA, glB.UNSIGNED_BYTE, cap.pic);
        meshFor(film);
      } else {
        bg.width = cap.pic.width; bg.height = cap.pic.height;
        bg.getContext('2d').drawImage(cap.pic, 0, 0);
      }
      cap.pic = null;
      // Let the copies' pictures decode before they show
      var imgs = slice(cloth.querySelectorAll('img'));
      cap.wait = Promise.all(imgs.slice(0, 40).map(function (im) { return im.decode ? im.decode().catch(function () {}) : null; }));
      cap.ready = false;
      cap.wait.then(function () { if (cap) cap.ready = true; });
      setTimeout(function () { if (cap) cap.ready = true; }, 400);
    }

    /* ---- Homographies: the unit square (or a w by h box) onto a quad ---- */
    function homography(q, w, h) {
      var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
      var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
      var dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
      var a, b, c, d, e, f, g, hh;
      if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
        a = x1 - x0; b = x2 - x1; c = x0; d = y1 - y0; e = y2 - y1; f = y0; g = 0; hh = 0;
      } else {
        var den = dx1 * dy2 - dx2 * dy1;
        if (Math.abs(den) < 1e-9) return null;
        g = (dx3 * dy2 - dx2 * dy3) / den;
        hh = (dx1 * dy3 - dx3 * dy1) / den;
        a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3; c = x0;
        d = y1 - y0 + g * y1; e = y3 - y0 + hh * y3; f = y0;
      }
      return [a / w, b / h, c, d / w, e / h, f, g / w, hh / h];
    }
    function flatFit(q, w, h) {
      var ax = (q[1][0] - q[0][0] + q[2][0] - q[3][0]) / 2, ay = (q[1][1] - q[0][1] + q[2][1] - q[3][1]) / 2;
      var bx = (q[3][0] - q[0][0] + q[2][0] - q[1][0]) / 2, by = (q[3][1] - q[0][1] + q[2][1] - q[1][1]) / 2;
      if (Math.abs(ax * by - ay * bx) < 0.04 * w * h) return null;
      var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4 - (ax + bx) / 2;
      var cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4 - (ay + by) / 2;
      return [ax / w, bx / h, cx, ay / w, by / h, cy, 0, 0];
    }
    function mapH(m, u, v) {
      var z = m[6] * u + m[7] * v + 1;
      return [(m[0] * u + m[1] * v + m[2]) / z, (m[3] * u + m[4] * v + m[5]) / z];
    }

    /* =====================================================================
       The cloth. A sheet is a grid of points joined by springs: along the
       rows and columns (they barely stretch), across the diagonals (they
       keep it from shearing) and two points apart (it resists bending a
       little). Each point is held to the page until the pull reaches it,
       the nearest first; it lifts a little towards you just before, then
       is drawn round and into the hole, fluttering, and sinks into its
       throat. Near the hole the springs give, and the sheet stretches
       out into it. A point that crosses into the disc is swallowed.
       ===================================================================== */
    function sheet(nx, ny, at, stiff) {
      var n = (nx + 1) * (ny + 1);
      var S = {
        nx: nx, ny: ny, n: n, stiff: stiff, late: 0,
        X: new Float32Array(n), Y: new Float32Array(n), Z: new Float32Array(n),
        VX: new Float32Array(n), VY: new Float32Array(n), VZ: new Float32Array(n),
        QX: new Float32Array(n), QY: new Float32Array(n), QZ: new Float32Array(n),
        RX: new Float32Array(n), RY: new Float32Array(n), TAU: new Float32Array(n),
        G: new Float32Array(n), DEAD: new Uint8Array(n), PH: new Float32Array(n),
        SX: new Float32Array(n), SY: new Float32Array(n), alive: n
      };
      var ca = [], cb = [], cl = [], ck = [];
      function link(a, b, kk) {
        ca.push(a); cb.push(b); ck.push(kk);
        cl.push(Math.hypot(S.RX[a] - S.RX[b], S.RY[a] - S.RY[b]));
      }
      for (var j = 0; j <= ny; j++) {
        for (var i = 0; i <= nx; i++) {
          var id = j * (nx + 1) + i, p = at(i / nx, j / ny);
          S.RX[id] = S.X[id] = S.SX[id] = p[0];
          S.RY[id] = S.Y[id] = S.SY[id] = p[1];
          S.PH[id] = i * 0.55 + j * 0.37;
        }
      }
      for (j = 0; j <= ny; j++) {
        for (i = 0; i <= nx; i++) {
          id = j * (nx + 1) + i;
          if (i < nx) link(id, id + 1, 1);
          if (j < ny) link(id, id + nx + 1, 1);
          if (i < nx && j < ny) { link(id, id + nx + 2, 0.65); link(id + 1, id + nx + 1, 0.65); }
          if (i < nx - 1) link(id, id + 2, 0.32);
          if (j < ny - 1) link(id, id + 2 * (nx + 1), 0.32);
        }
      }
      S.CA = new Uint16Array(ca); S.CB = new Uint16Array(cb);
      S.CL = new Float32Array(cl); S.CK = new Float32Array(ck);
      S.ph = Math.random() * 6.283;
      return S;
    }
    // When the pull reaches each point. A piece goes as one sheet: the
    // pieces nearest the hole first, the furthest about 1.2 s later, and
    // on each its near edge a little before its far one. The big sheet
    // drains from the hole outwards, a little after the pieces on it
    function schedule(S) {
      var i, d, near = 1e9;
      for (i = 0; i < S.n; i++) near = Math.min(near, Math.hypot(S.RX[i] - hole.x, S.RY[i] - hole.y));
      for (i = 0; i < S.n; i++) {
        d = Math.hypot(S.RX[i] - hole.x, S.RY[i] - hole.y);
        S.TAU[i] = S.whole ?
          0.06 + S.late + 1.05 * Math.pow(clamp(d / Dmax), 0.85) + 0.05 * Math.sin(S.ph + i * 0.9) :
          0.06 + 0.85 * Math.pow(clamp(near / Dmax), 0.85) + 0.3 * (d - near) / Dmax + 0.03 * Math.sin(S.ph + i * 0.9);
      }
    }

    var SUB = 2, ITER = 3;
    var OV = 2;     // each tile runs this far into the next, so no seam shows
    function stepSheet(S, t, dt) {
      var X = S.X, Y = S.Y, Z = S.Z, VX = S.VX, VY = S.VY, VZ = S.VZ, QX = S.QX, QY = S.QY, QZ = S.QZ;
      var hx = hole.x, hy = hole.y, R = hole.r, rmin = 0.6 * R, RZ = 5.5 * R, ZD = 2.4 * F;
      var kv = 1 - Math.exp(-2.6 * dt), absorb = 0.62 * R;
      for (var i = 0; i < S.n; i++) {
        if (S.DEAD[i]) { QX[i] = X[i]; QY[i] = Y[i]; QZ[i] = Z[i]; S.G[i] = 0; continue; }
        var u = (t - S.TAU[i]) / 0.42, g = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
        S.G[i] = g;
        var dx = X[i] - hx, dy = Y[i] - hy, r = Math.sqrt(dx * dx + dy * dy) + 1e-3;
        if (g <= 0) {
          // Still on the page: it leans and lifts towards you as the pull nears
          var pre = smoothstep(-0.45, 0, t - S.TAU[i]);
          var rx = S.RX[i] - hx, ry = S.RY[i] - hy, rl = Math.sqrt(rx * rx + ry * ry) + 1e-3;
          QX[i] = S.RX[i] - rx / rl * 7 * pre;
          QY[i] = S.RY[i] - ry / rl * 7 * pre;
          QZ[i] = -28 * pre * (0.6 + 0.4 * Math.sin(S.ph + S.PH[i] + t * 9));
          VX[i] = VY[i] = VZ[i] = 0;
          continue;
        }
        var rc = Math.max(r, rmin);
        // Drawn in and round: the pull grows faster than the swirl close
        // in, so nothing circles for ever
        // (and a point that has been falling a while is hurried along)
        var late = 1 + 1.5 * smoothstep(1.6, 3, t - S.TAU[i]);
        var vr = -0.44 * late * Dref * (Math.pow(Dref / rc, 0.72) + 0.22);
        var vt = -0.16 * Dref * Math.pow(Dref / rc, 0.5);
        var tx = dx / r * vr - dy / r * vt, ty = dy / r * vr + dx / r * vt;
        var sp = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i]);
        // Flutter: a wave running across the sheet, stronger as it speeds up
        var fl = Math.min(1, sp / 520), w = S.ph + S.PH[i] * 1.6 - t * 11;
        var kg = kv * g;
        VX[i] += (tx - VX[i]) * kg + Math.cos(w * 0.7) * 90 * fl * dt;
        VY[i] += (ty - VY[i]) * kg + Math.sin(w * 0.9) * 90 * fl * dt;
        var zt = r < RZ ? ZD * Math.pow(1 - r / RZ, 2) : 0;
        zt += Math.sin(w) * 34 * fl * (1 - zt / ZD) - 28 * (1 - g);
        VZ[i] += ((zt - Z[i]) * 160 - VZ[i] * 22) * dt;
        QX[i] = X[i] + VX[i] * dt;
        QY[i] = Y[i] + VY[i] * dt;
        QZ[i] = Z[i] + VZ[i] * dt;
      }
      // The springs: a point held to the page doesn't move; a swallowed one
      // holds where it went in
      var CA = S.CA, CB = S.CB, CL = S.CL, CK = S.CK, G = S.G, m = CA.length;
      for (var it = 0; it < ITER; it++) {
        for (var c = 0; c < m; c++) {
          var a = CA[c], b = CB[c], wa = G[a], wb = G[b], ws = wa + wb;
          if (ws <= 0) continue;
          // A swallowed point still drags its neighbours in, but never
          // pushes them back out
          var held = S.DEAD[a] || S.DEAD[b];
          var ex = QX[b] - QX[a], ey = QY[b] - QY[a], ez = QZ[b] - QZ[a];
          var L = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-4, L0 = CL[c];
          var mx = (QX[a] + QX[b]) / 2 - hx, my = (QY[a] + QY[b]) / 2 - hy;
          // Paper gives a little, and only at the very lip of the hole
          var give = 1 - smoothstep(1.0 * R, 5 * R, Math.sqrt(mx * mx + my * my));
          var hi = L0 * (1.03 + 1.5 * give), lo = L0 * 0.55;
          var tgt = L > hi ? hi : L < lo && !held ? lo : L;
          if (tgt === L) continue;
          var corr = (L - tgt) / L * CK[c] * S.stiff / ws;
          QX[a] += ex * corr * wa; QY[a] += ey * corr * wa; QZ[a] += ez * corr * wa;
          QX[b] -= ex * corr * wb; QY[b] -= ey * corr * wb; QZ[b] -= ez * corr * wb;
        }
      }
      var gone = 0;
      for (i = 0; i < S.n; i++) {
        if (S.DEAD[i]) continue;
        if (G[i] > 0) {
          VX[i] = (QX[i] - X[i]) / dt; VY[i] = (QY[i] - Y[i]) / dt; VZ[i] = (QZ[i] - Z[i]) / dt;
          var lim = 2600, vs = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i]);
          if (vs > lim) { VX[i] *= lim / vs; VY[i] *= lim / vs; }
        }
        X[i] = QX[i]; Y[i] = QY[i]; Z[i] = QZ[i];
        var ddx = X[i] - hx, ddy = Y[i] - hy, f = F / (F + Math.max(Z[i], -0.5 * F)), rr2 = ddx * ddx + ddy * ddy;
        if (G[i] > 0 && (rr2 * f * f < absorb * absorb || rr2 < 0.64 * R * R)) {
          // Into the disc: it stays where it went in, under the black
          S.DEAD[i] = 1;
          S.alive--; gone++;
        }
      }
      return gone;
    }
    // Where each point is seen: the camera looks down the hole's throat
    function project(S) {
      var hx = hole.x, hy = hole.y;
      for (var i = 0; i < S.n; i++) {
        var f = F / (F + Math.max(S.Z[i], -0.5 * F));
        S.SX[i] = hx + (S.X[i] - hx) * f;
        S.SY[i] = hy + (S.Y[i] - hy) * f;
      }
    }

    /* Each tile to its four points, shaded by which way it faces */
    function drawSheet(S) {
      var nx = S.nx, X = S.SX, Y = S.SY, tw = S.tw, th = S.th, R2 = Math.pow(hole.r * 0.97, 2);
      for (var k2 = 0; k2 < S.tiles.length; k2++) {
        var T = S.tiles[k2], a = T.j * (nx + 1) + T.i, b = a + 1, c = a + nx + 2, d = a + nx + 1;
        var inside = S.DEAD[a] && S.DEAD[b] && S.DEAD[c] && S.DEAD[d];
        if (!inside) {
          inside = true;
          [a, b, c, d].forEach(function (p) {
            var ex = X[p] - hole.x, ey = Y[p] - hole.y;
            if (ex * ex + ey * ey > R2) inside = false;
          });
        }
        if (inside) {
          if (T.on) { T.el.style.visibility = 'hidden'; T.on = false; }
          continue;
        }
        var q = [[X[a], Y[a]], [X[b], Y[b]], [X[c], Y[c]], [X[d], Y[d]]];
        var h = convex(q) && homography(q, tw, th), ow = tw + OV, oh = th + OV;
        // Folded over, or pulled almost to a triangle (its far edge would be
        // thrown across the screen): drawn flat, the nearest parallelogram,
        // so the sheet stays whole; only one folded to a line goes from sight
        if (!h || Math.min(1 + h[6] * ow, 1 + h[7] * oh, 1 + h[6] * ow + h[7] * oh) < 0.3) h = flatFit(q, tw, th);
        if (!h) {
          if (T.on) { T.el.style.visibility = 'hidden'; T.on = false; }
          continue;
        }
        var m = 'matrix3d(' + h[0].toFixed(5) + ',' + h[3].toFixed(5) + ',0,' + h[6].toFixed(7) + ',' +
          h[1].toFixed(5) + ',' + h[4].toFixed(5) + ',0,' + h[7].toFixed(7) + ',0,0,1,0,' +
          h[2].toFixed(2) + ',' + h[5].toFixed(2) + ',0,1)';
        if (m !== T.m) { T.el.style.transform = m; T.m = m; }
        if (!T.on) { T.el.style.visibility = ''; T.on = true; }
        // Light: from the way the tile faces, and darker down the throat
        var ux = S.X[b] - S.X[a], uy = S.Y[b] - S.Y[a], uz = S.Z[b] - S.Z[a];
        var vx = S.X[d] - S.X[a], vy = S.Y[d] - S.Y[a], vz = S.Z[d] - S.Z[a];
        var nxx = uy * vz - uz * vy, nyy = uz * vx - ux * vz, nzz = ux * vy - uy * vx;
        var nl = Math.sqrt(nxx * nxx + nyy * nyy + nzz * nzz) + 1e-6;
        var face = Math.abs(nzz) / nl, za = (S.Z[a] + S.Z[c]) / 2;
        var lit = (0.72 + 0.28 * face) * Math.min(1.04, Math.pow(F / (F + Math.max(za, 0)), 0.6));
        lit = Math.round(clamp(lit, 0.3, 1.1) * 60) / 60;
        if (lit !== T.b) { T.el.style.filter = lit === 1 ? '' : 'brightness(' + lit + ')'; T.b = lit; }
      }
    }
    function convex(q) {
      var s = 0;
      for (var i = 0; i < 4; i++) {
        var a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
        var cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
        if (Math.abs(cr) < 1e-3) continue;
        var sg = cr > 0 ? 1 : -1;
        if (!s) s = sg; else if (sg !== s) return false;
      }
      return s !== 0;
    }

    /* The big sheet as a mesh in WebGL */
    function meshFor(S) {
      var nx = S.nx, ny = S.ny, idx = [];
      for (var j = 0; j < ny; j++) {
        for (var i = 0; i < nx; i++) {
          var a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1;
          idx.push(a, b, d, b, c, d);
        }
      }
      B.n = idx.length;
      B.verts = new Float32Array(S.n * 5);
      for (var p = 0; p < S.n; p++) {
        B.verts[p * 5 + 2] = S.RX[p] / W;
        B.verts[p * 5 + 3] = S.RY[p] / H;
      }
      glB.bindBuffer(glB.ELEMENT_ARRAY_BUFFER, B.ibuf);
      glB.bufferData(glB.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), glB.STATIC_DRAW);
      glB.bindBuffer(glB.ARRAY_BUFFER, B.vbuf);
      glB.bufferData(glB.ARRAY_BUFFER, B.verts, glB.DYNAMIC_DRAW);
    }
    function drawBottom(t, showFilm) {
      var g = glB;
      g.viewport(0, 0, bg.width, bg.height);
      g.disable(g.BLEND);
      g.useProgram(B.sp);
      g.bindBuffer(g.ARRAY_BUFFER, B.tri);
      g.enableVertexAttribArray(B.spP);
      g.vertexAttribPointer(B.spP, 2, g.FLOAT, false, 0, 0);
      g.uniform2f(UB.uC, hole.x * k, (H - hole.y) * k);
      g.uniform2f(UB.uW, p0.x, H - p0.y);
      g.uniform1f(UB.uZ, zoom);
      g.uniform1f(UB.uT, t % 1000);
      g.uniform1f(UB.uSpin, spin % 6283.1853);
      g.uniform1f(UB.uPx, k);
      g.uniform3f(UB.uBase, base[0] * baseK, base[1] * baseK, base[2] * baseK);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.disableVertexAttribArray(B.spP);
      if (!showFilm || !film || !film.alive) return;
      var S = film, V = B.verts;
      for (var p = 0; p < S.n; p++) {
        V[p * 5] = S.SX[p];
        V[p * 5 + 1] = S.SY[p];
        var z = S.Z[p];
        V[p * 5 + 4] = clamp(Math.pow(F / (F + Math.max(z, 0)), 0.7) + Math.max(0, -z) / 500, 0.15, 1.1);
      }
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      g.useProgram(B.fp);
      g.bindBuffer(g.ARRAY_BUFFER, B.vbuf);
      g.bufferSubData(g.ARRAY_BUFFER, 0, V);
      g.enableVertexAttribArray(B.fpP);
      g.enableVertexAttribArray(B.fpT);
      g.enableVertexAttribArray(B.fpS);
      g.vertexAttribPointer(B.fpP, 2, g.FLOAT, false, 20, 0);
      g.vertexAttribPointer(B.fpT, 2, g.FLOAT, false, 20, 8);
      g.vertexAttribPointer(B.fpS, 1, g.FLOAT, false, 20, 16);
      g.uniform2f(B.uS, W, H);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, B.tex);
      g.uniform1i(B.uTex, 0);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, B.ibuf);
      g.drawElements(g.TRIANGLES, B.n, g.UNSIGNED_SHORT, 0);
      g.disableVertexAttribArray(B.fpP);
      g.disableVertexAttribArray(B.fpT);
      g.disableVertexAttribArray(B.fpS);
    }
    // Without WebGL the big sheet simply turns into the hole
    function drawFlat(t) {
      if (!film) return;
      var u = clamp((t - 0.25) / 2.4), s = 1 - u * u * u;
      bg.style.transformOrigin = hole.x.toFixed(1) + 'px ' + hole.y.toFixed(1) + 'px';
      bg.style.transform = 'rotate(' + (300 * u * u).toFixed(2) + 'deg) scale(' + Math.max(s, 0.001).toFixed(4) + ')';
      if (u >= 1) film.alive = 0;
    }

    function drawTop(t, glow, warp, ang, sq, sx, sy) {
      var R = Math.max(hole.r, 1);
      if (glT) {
        topUse('hole');
        glT.viewport(0, 0, cv.width, cv.height);
        glT.uniform2f(UT.uC, (hole.x + sx) * k, (H - hole.y - sy) * k);
        glT.uniform1f(UT.uR, R * k);
        glT.uniform1f(UT.uT, t % 1000);
        glT.uniform1f(UT.uSpin, spin % 6283.1853);
        glT.uniform1f(UT.uGlow, glow);
        glT.uniform1f(UT.uWarp, warp);
        glT.uniform1f(UT.uAng, ang);
        glT.uniform1f(UT.uSq, sq);
        glT.drawArrays(glT.TRIANGLES, 0, 3);
        return;
      }
      var x = hole.x + sx, y = hole.y + sy;
      ring.style.transform = 'translate(' + (x - 1.9 * R).toFixed(1) + 'px,' + (y - 1.9 * R).toFixed(1) + 'px) rotate(' + (spin % 6.2832).toFixed(3) + 'rad)';
      ring.style.width = ring.style.height = (3.8 * R).toFixed(1) + 'px';
      ring.style.opacity = Math.min(1, glow).toFixed(3);
      disc.style.transform = 'translate(' + (x - R).toFixed(1) + 'px,' + (y - R).toFixed(1) + 'px)';
      disc.style.width = disc.style.height = (2 * R).toFixed(1) + 'px';
    }

    function drawOut(t, u, black, den) {
      if (glT) {
        topUse('smoke');
        glT.viewport(0, 0, cv.width, cv.height);
        glT.uniform2f(US.uC, W / 2 * k, H / 2 * k);
        glT.uniform1f(US.uS, Math.min(W, H) * k);
        glT.uniform1f(US.uT, t % 1000);
        glT.uniform1f(US.uU, u);
        glT.uniform1f(US.uBlack, black);
        glT.uniform1f(US.uDen, den);
        glT.drawArrays(glT.TRIANGLES, 0, 3);
        return;
      }
      // Without WebGL: the black thins, and a cloud of white grows and clears
      var R = Math.max(W, H) * 2;
      ring.style.opacity = '0';
      disc.style.transform = 'translate(' + (W / 2 - R).toFixed(1) + 'px,' + (H / 2 - R).toFixed(1) + 'px)';
      disc.style.width = disc.style.height = (2 * R).toFixed(1) + 'px';
      disc.style.opacity = (1 - smoothstep(0.03, 0.4, u)).toFixed(3);
      mist.style.opacity = (0.85 * smoothstep(0, 0.1, u) * (1 - smoothstep(0.1, 0.95, u))).toFixed(3);
      mist.style.transform = 'scale(' + (0.7 + 1.1 * u).toFixed(3) + ')';
    }

    function open(x, y) {
      build();
      W = root.clientWidth;
      H = window.innerHeight;
      k = Math.min(window.devicePixelRatio || 1, 1) * (W * H > 1.6e6 ? 0.7 : 0.85);
      [cv, bg].forEach(function (c) {
        if (!c) return;
        c.width = Math.round(W * k);
        c.height = Math.round(H * k);
      });
      Rf = 0.25 * Math.min(W, H);
      R0 = 0.25 * Rf;
      F = 1.1 * Math.max(W, H);
      smooth.stop();
      lockY = window.scrollY;
      focusWas = document.activeElement;
      frozen = true;
      grab();
      p0.x = clamp(x, 0.1 * W, 0.9 * W);
      p0.y = clamp(y, 0.14 * H, 0.86 * H);
      hole.x = p0.x; hole.y = p0.y; hole.r = 0;
      Dmax = Math.max(Math.hypot(p0.x, p0.y), Math.hypot(W - p0.x, p0.y), Math.hypot(p0.x, H - p0.y), Math.hypot(W - p0.x, H - p0.y));
      Dref = 0.5 * Math.hypot(W, H);
      spin = 0; zoom = 1; feed = 0;
      swapped = false;
      state = 'open';
      t0 = last = tOpen = performance.now();
      away.forEach(function (n) { n.inert = true; });
      el.classList.remove('is-swapped', 'is-space', 'is-out');
      el.classList.add('is-on');
      el.focus({ preventScroll: true });
      cloth.innerHTML = '';
      jobs = [plan];
      sheets = []; film = null; cap = null;
    }
    function swap(now) {
      // The copies take the page's place, in the same frame
      hideLayers();
      // Under it all, the page's own colour if it is dark (else black), so
      // nothing of the page can show through
      el.style.setProperty('--bh-base', base[0] || base[1] || base[2] ? 'rgb(' + cap.bk.join(',') + ')' : '#000');
      el.classList.add('is-swapped');
      sheets.forEach(schedule);
      schedule(film);
      swapped = true;
      tS = now;
      state = 'suck';
    }
    function clear() {
      cloth.innerHTML = '';
      glass = [];
      styleEl.textContent = '';
      sheets = []; film = null; cap = null; jobs = [];
      el.classList.remove('is-swapped');
      if (!glB) bg.style.transform = '';
    }
    // Out of the black and through the smoke, back to the page
    function startOut(now) {
      state = 'out';
      t0 = now;
      el.classList.remove('is-swapped', 'is-space');
      el.classList.add('is-out');
    }
    // Escape: straight to the way back (or, before anything has gone, away)
    function skip() {
      var now = performance.now();
      if (state === 'open') { finish(now); return; }
      if (state !== 'suck' && state !== 'fall') return;
      cloth.innerHTML = '';
      glass = [];
      feed = 0;
      startOut(now);
    }
    function finish(now) {
      release();
      clear();
      state = 'idle';
      endAt = now;
      frozen = false;
      el.classList.remove('is-on', 'is-out');
      if (haze) { haze.style.webkitBackdropFilter = haze.style.backdropFilter = ''; hazeF = ''; }
      if (disc) { disc.style.opacity = ''; ring.style.opacity = ''; mist.style.opacity = ''; }
      away.forEach(function (n) { n.inert = false; });
      if (focusWas && focusWas !== document.body && focusWas.focus) focusWas.focus({ preventScroll: true });
      if (remeasure) { remeasure = false; measureAll(); }
    }

    modules.push({
      live: true,
      write: function (now) {
        if (state === 'idle') return;
        var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        var t = (now - t0) / 1000, tt = (now - born) / 1000, ta = (now - tOpen) / 1000;
        var glow = 1, warp = 0, omega = 3.4, ang = 0, sq = 1, sx = 0, sy = 0, u, film0 = false;
        if (state === 'open' || state === 'suck') {
          // It opens small, right where you shook, and stays there
          hole.r = R0 * (easeOut(clamp(t / 0.55)) * (1 + 0.04 * Math.sin(ta * 3.1)));
          glow = smoothstep(0, 0.3, t) * (1 + 0.35 * (1 - smoothstep(0.1, 0.8, t))) + 0.55 * feed;
          omega = 3.4 + 2.6 * (1 - smoothstep(0, 1.2, t)) + 2.2 * feed;
        }
        if (state === 'open') {
          // Take the page apart while it opens, a few steps a frame
          var until = performance.now() + 7;
          while (jobs.length && performance.now() < until) jobs.shift()();
          if (!jobs.length && cap && cap.ready && t > 0.32) swap(now);
        }
        baseK = state === 'suck' ? 1 : 0;
        if (state === 'suck') {
          var ts = (now - tS) / 1000, h = dt / SUB, gone = 0;
          for (var s = 0; s < SUB; s++) {
            sheets.forEach(function (S) { if (S.alive) gone += stepSheet(S, ts, h); });
            if (film && film.alive && glB) gone += stepSheet(film, ts, h);
          }
          feed += (Math.min(1, gone / 40) - feed) * Math.min(1, dt * 4);
          glass.forEach(function (G) { G.el.style.opacity = (G.op * (1 - smoothstep(0.05, 0.6, ts))).toFixed(3); });
          sheets.forEach(function (S) { project(S); drawSheet(S); });
          if (film) { if (glB) project(film); else drawFlat(ts); }
          film0 = true;
          var left = (film && film.alive ? 1 : 0);
          sheets.forEach(function (S) { if (S.alive) left++; });
          if (!left || ts > 6.5) {
            state = 'fall';
            t0 = now;
            t = 0;
            cloth.innerHTML = '';
            glass = [];
            el.classList.remove('is-swapped');
            el.classList.add('is-space');
          }
        }
        if (state === 'fall') {
          // Then the camera moves up to it and on into it, without a stop:
          // the hole comes to the middle as it grows, the swirl speeds up,
          // and the view rolls with it, tips and drops in, shaking
          var TA = 1.9, TB = 1.7, Lg = Math.log(Rf / R0), v0 = Lg / TA, L, x = clamp(t / TA);
          u = clamp((t - TA) / TB);
          L = t < TA ? Lg * x * x * (2 - x) : Lg + v0 * (t - TA) + Math.max(0, 5.4 - v0 * TB) * u * u * u;
          var e = easeInOut(x);
          baseK = 1 - smoothstep(0, 0.6, x);
          hole.x = lerp(p0.x, W / 2, e);
          hole.y = lerp(p0.y, H / 2, e);
          hole.r = R0 * Math.exp(L) * (1 + 0.04 * Math.sin(ta * 3.1) * (1 - smoothstep(0, 1, t)));
          zoom = Math.exp(0.57 * L);
          feed *= Math.exp(-dt * 2);
          glow = 1 + 0.55 * feed;
          omega = 3.4 + 2.2 * feed + 1.6 * smoothstep(0, TA, t) + 8 * u * u * u;
          var wr = clamp((t - TA + 0.6) / (TB + 0.6));
          ang = 0.8 * wr * wr;
          warp = smoothstep(0.05, 0.7, u) * (1 - smoothstep(0.85, 1, u));
          sq = 1 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.15));
          var A = 12 * Math.sin(Math.PI * clamp(Math.max(0, t - TA) / 1.4)) * (1 - 0.5 * u);
          sx = A * (Math.sin(t * 37) + 0.6 * Math.sin(t * 23.3 + 1)) / 1.6;
          sy = A * (Math.sin(t * 31 + 2) + 0.6 * Math.sin(t * 19.1)) / 1.6;
          // Out the other side as soon as the black fills the screen
          if (u >= 1 || hole.r * 0.97 / sq > 0.5 * Math.hypot(W, H) + 30) { startOut(now); t = 0; }
        }
        if (state === 'out') {
          // ...and you come out through soft white smoke into the page, which
          // sharpens as it settles back just where you were
          u = clamp(t / 2.4);
          var eo = easeOut(clamp(u / 0.8));
          turnIn(0.9 + 0.1 * eo, -6 * (1 - eo));
          var bl = 18 * (1 - smoothstep(0.08, 0.92, u)), bf = bl > 0.25 ? 'blur(' + bl.toFixed(1) + 'px)' : 'none';
          if (bf !== hazeF) { haze.style.webkitBackdropFilter = haze.style.backdropFilter = bf; hazeF = bf; }
          if (u >= 1) { finish(now); return; }
          spin += omega * dt;
          drawOut(tt, u, 1, 1 - smoothstep(0.85, 1, u));
          return;
        }
        spin += omega * dt;
        if (glB && (swapped || state !== 'open')) drawBottom(tt, film0);
        drawTop(tt, glow, warp, ang, sq, sx, sy);
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Loop
     --------------------------------------------------------------------- */
  if (!motion) {
    // Reduced motion: hold the SVG drawing loops still (CSS covers the rest)
    slice(document.querySelectorAll('svg')).forEach(function (svg) {
      if (svg.pauseAnimations) svg.pauseAnimations();
    });
    return;
  }

  function measureAll() {
    vw = root.clientWidth;
    vh = window.innerHeight;
    modules.forEach(function (m) { if (m.measure) m.measure(); });
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(64, Math.max(1, now - last));
    last = now;
    dtScale = dt / 16.667;
    if (frozen && heldAt < 0) heldAt = now;
    if (!frozen && heldAt >= 0) { held += now - heldAt; heldAt = -1; }
    var mt = (heldAt >= 0 ? heldAt : now) - held;
    smooth.tick();
    if (!frozen) for (var i = 0; i < modules.length; i++) if (modules[i].read) modules[i].read();
    for (var j = 0; j < modules.length; j++) if (modules[j].write) modules[j].write(modules[j].live ? now : mt, dt);
    requestAnimationFrame(frame);
  }

  // Phones resize as the address bar slides; only re-measure on real changes.
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (frozen) { remeasure = true; return; }
      var w = root.clientWidth;
      var h = window.innerHeight;
      if (w !== vw || Math.abs(h - vh) > vh * 0.2) measureAll();
    }, 140);
  });

  measureAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
  window.addEventListener('load', measureAll);
  requestAnimationFrame(frame);
})();
