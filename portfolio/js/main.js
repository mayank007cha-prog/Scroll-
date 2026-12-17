/* =====================================================================
   Mayank — portfolio interactions
   One requestAnimationFrame loop. Every module reads layout first and
   writes styles after, so scrolling never forces a second layout pass.
   Animated values are eased towards their scroll target (lerp) to give
   the page some weight without hijacking native scrolling.
   ===================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var clamp = function (v, lo, hi) { return Math.min(hi === undefined ? 1 : hi, Math.max(lo || 0, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var smoothstep = function (e0, e1, x) { var t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  var RAD = Math.PI / 180;

  var vw = window.innerWidth;
  var vh = window.innerHeight;
  var scrollY = window.scrollY;
  var lastScrollY = scrollY;
  var velocity = 0;

  // 0 when a tall section's top reaches the top of the viewport,
  // 1 when its bottom reaches the bottom of the viewport.
  function stickyProgress(rect) {
    var span = rect.height - vh;
    return span > 0 ? clamp(-rect.top / span) : (rect.top <= 0 ? 1 : 0);
  }

  // Ease `current` towards `target`; snaps when close or when motion is reduced.
  function approach(current, target, k) {
    if (reduceMotion) return target;
    var next = lerp(current, target, k);
    return Math.abs(next - target) < 0.001 ? target : next;
  }

  function setFilter(el, blur) {
    var value = blur > 0.05 ? 'blur(' + blur.toFixed(2) + 'px)' : 'none';
    if (el._blur !== value) { el.style.filter = value; el._blur = value; }
  }

  var modules = [];

  /* ---------------------------------------------------------------------
     Split headings into words for the blur reveal
     --------------------------------------------------------------------- */
  function splitWords(el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    return words.map(function (word, i) {
      var span = document.createElement('span');
      span.className = 'w';
      span.textContent = word;
      el.appendChild(span);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return span;
    });
  }

  /* ---------------------------------------------------------------------
     01 · Hero — the invisible cuboid
     --------------------------------------------------------------------- */
  (function hero() {
    var section = document.querySelector('[data-hero]');
    if (!section) return;
    var scene = section.querySelector('[data-scene]');
    var cuboid = section.querySelector('[data-cuboid]');
    var front = section.querySelector('[data-face="front"]');
    var bottom = section.querySelector('[data-face="bottom"]');
    var cue = section.querySelector('.hero__cue');
    var nameSpan = front.querySelector('[data-fit]');
    var lines = bottom.querySelectorAll('[data-fit]');

    var angle = 0;
    var target = 0;
    var progress = 0;

    // Size both faces so their text fills the face width, then make the
    // cuboid's depth equal to its face height so the second face arrives
    // at exactly the size the first one left at.
    function fit() {
      if (reduceMotion) return;
      var faceW = cuboid.offsetWidth;

      front.style.fontSize = '100px';
      var nameW = nameSpan.offsetWidth;
      var nameSize = 100 * faceW / nameW;
      front.style.fontSize = nameSize + 'px';

      bottom.style.fontSize = '100px';
      var widest = 0;
      lines.forEach(function (l) { widest = Math.max(widest, l.offsetWidth); });
      var tagSize = 100 * faceW / widest;
      bottom.style.fontSize = tagSize + 'px';

      var faceH = Math.max(nameSize * 0.86, tagSize * 2.2);
      scene.style.setProperty('--ch', faceH + 'px');

      // The near (right) side of the turned cuboid projects larger than the
      // far side, which pushes the composition right. Re-centre it.
      scene.style.transform = 'none';
      cuboid.style.setProperty('--rx', '0deg');
      var r = front.getBoundingClientRect();
      var shift = (vw / 2) - (r.left + r.width / 2);
      scene.style.transform = 'translateX(' + shift.toFixed(1) + 'px)';
      cuboid.style.setProperty('--rx', angle.toFixed(3) + 'deg');
    }

    modules.push({
      measure: fit,
      read: function () {
        progress = stickyProgress(section.getBoundingClientRect());
        // hold → turn → hold
        target = 90 * easeInOut(clamp((progress - 0.1) / 0.62));
      },
      write: function () {
        if (reduceMotion) return;
        angle = approach(angle, target, 0.12);
        cuboid.style.setProperty('--rx', angle.toFixed(3) + 'deg');

        var c = Math.cos(angle * RAD);
        var s = Math.sin(angle * RAD);
        // The face turning away dims and softens; the one arriving sharpens.
        front.style.opacity = smoothstep(0.12, 0.72, c).toFixed(3);
        bottom.style.opacity = smoothstep(0.12, 0.72, s).toFixed(3);
        setFilter(front, (1 - c) * 7);
        setFilter(bottom, (1 - s) * 7);

        if (cue) cue.style.opacity = (0.6 * (1 - clamp(progress / 0.06))).toFixed(3);
      }
    });
  })();

  /* ---------------------------------------------------------------------
     02 · Intro — sticker rises in, shards drift
     --------------------------------------------------------------------- */
  (function intro() {
    var section = document.querySelector('[data-intro]');
    if (!section || reduceMotion) return;
    var photo = section.querySelector('[data-intro-photo]');
    var shards = Array.prototype.slice.call(section.querySelectorAll('.intro__shard'));
    var p = 0, cur = 0;

    modules.push({
      read: function () {
        var r = section.getBoundingClientRect();
        // 0 as the section's top enters at the bottom, 1 when it reaches the top
        p = clamp(1 - r.top / vh, 0, 1.6);
      },
      write: function () {
        cur = approach(cur, p, 0.14);
        var rise = 1 - clamp(cur);
        photo.style.transform = 'translate3d(0,' + (rise * 22).toFixed(2) + '%,0)';
        shards.forEach(function (el) {
          var s = parseFloat(el.style.getPropertyValue('--s')) || 1;
          el.style.transform = 'translate3d(' + ((cur - 1) * s * 140).toFixed(1) + 'px,0,0)';
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Blur-in headings (word by word)
     --------------------------------------------------------------------- */
  (function blurWords() {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-blur-words]'));
    if (reduceMotion) return;

    var items = els.map(function (el) {
      return {
        el: el,
        sticky: el.getAttribute('data-blur-words') === 'sticky',
        section: el.closest('section'),
        words: splitWords(el),
        p: 0,
        cur: 0
      };
    });

    modules.push({
      read: function () {
        items.forEach(function (it) {
          if (it.sticky) {
            it.p = clamp((stickyProgress(it.section.getBoundingClientRect()) - 0.05) / 0.6);
          } else {
            var r = it.el.getBoundingClientRect();
            it.p = clamp((vh * 0.92 - r.top) / (vh * 0.42));
          }
        });
      },
      write: function () {
        items.forEach(function (it) {
          it.cur = approach(it.cur, it.p, 0.1);
          var n = it.words.length;
          it.words.forEach(function (w, i) {
            var wp = clamp((it.cur * (n + 1.2) - i) / 1.2);
            w.style.opacity = (0.06 + 0.94 * wp).toFixed(3);
            setFilter(w, (1 - wp) * 14);
          });
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     03 · Disciplines drum — a cylinder of words turned by scroll
     --------------------------------------------------------------------- */
  (function drum() {
    var section = document.querySelector('[data-drum]');
    if (!section) return;
    var wheel = section.querySelector('[data-wheel]');
    var originals = Array.prototype.slice.call(wheel.children);

    // A second copy closes the loop; screen readers get the list once.
    originals.forEach(function (li) {
      var copy = li.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      wheel.appendChild(copy);
    });
    if (reduceMotion) return;

    var items = Array.prototype.slice.call(wheel.children);
    var n = items.length;
    var step = 360 / n;
    var radius = 300;
    var target = 0, angle = 0;

    modules.push({
      measure: function () {
        var fs = parseFloat(getComputedStyle(items[0]).fontSize);
        radius = (fs * 1.28) / (step * RAD);
      },
      read: function () {
        target = stickyProgress(section.getBoundingClientRect()) * 300 - 20;
      },
      write: function () {
        angle = approach(angle, target, 0.1);
        items.forEach(function (li, i) {
          var a = i * step - angle;
          a = ((a + 180) % 360 + 360) % 360 - 180; // wrap to [-180, 180)
          var c = Math.cos(a * RAD);
          li.style.transform = 'rotateX(' + (-a).toFixed(2) + 'deg) translateZ(' + radius.toFixed(1) + 'px)';
          if (c <= 0.02) {
            li.style.opacity = '0';
            return;
          }
          li.style.opacity = Math.pow(c, 2.2).toFixed(3);
          setFilter(li, (1 - c) * 6);
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     05 · Approach — sticky shards drift, stacked cards recede
     --------------------------------------------------------------------- */
  (function approachSection() {
    var section = document.querySelector('[data-approach]');
    if (!section || reduceMotion) return;
    var shards = Array.prototype.slice.call(section.querySelectorAll('.approach__shard'));
    var cards = Array.prototype.slice.call(section.querySelectorAll('.card'));
    var p = 0, cur = 0;
    var cardTops = [];
    var covered = cards.map(function () { return 0; });

    modules.push({
      read: function () {
        var r = section.getBoundingClientRect();
        p = clamp(-r.top / (r.height - vh * 0.5), -0.2, 1.2);
        cardTops = cards.map(function (c) { return c.getBoundingClientRect().top; });
        var stickTop = vh * 0.3; // matches .card { top: calc(30vh + i * 46px) }
        cards.forEach(function (card, i) {
          var amount = 0;
          for (var j = i + 1; j < cards.length; j++) {
            var stuckAt = stickTop + j * 46;
            // how far card j has travelled over card i (0 → 1)
            amount += clamp(1 - (cardTops[j] - stuckAt) / (vh * 0.35));
          }
          covered[i] = amount;
        });
      },
      write: function () {
        cur = approach(cur, p, 0.1);
        shards.forEach(function (el) {
          var s = parseFloat(el.style.getPropertyValue('--s')) || 1;
          var r = el.style.getPropertyValue('--r') || '0deg';
          el.style.transform = 'translate3d(0,' + ((0.4 - cur) * s * 60).toFixed(2) + 'vh,0) rotate(' + r + ')';
        });
        cards.forEach(function (card, i) {
          var k = covered[i];
          card.style.transform = 'scale(' + (1 - k * 0.035).toFixed(4) + ')';
          setFilter(card, k * 2.5);
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     07 · Selected work — vertical scroll drives a horizontal track
     --------------------------------------------------------------------- */
  (function work() {
    var section = document.querySelector('[data-work]');
    if (!section || reduceMotion) return;
    var track = section.querySelector('[data-track]');
    var cards = Array.prototype.slice.call(track.children);
    var overflow = 0, p = 0, x = 0;
    var centers = [];

    modules.push({
      measure: function () {
        track.style.transform = 'none';
        overflow = Math.max(0, track.scrollWidth - vw);
        section.style.height = (vh + overflow * 1.1 + vh * 0.35) + 'px';
        centers = cards.map(function (card) { return card.offsetLeft + card.offsetWidth / 2; });
      },
      read: function () {
        p = stickyProgress(section.getBoundingClientRect());
      },
      write: function () {
        x = approach(x, clamp((p - 0.08) / 0.84) * overflow, 0.12);
        track.style.transform = 'translate3d(' + (-x).toFixed(1) + 'px,0,0)';
        cards.forEach(function (card, i) {
          var d = clamp(Math.abs(centers[i] - x - vw / 2) / (vw * 0.6));
          card.style.transform = 'scale(' + (1 - d * 0.08).toFixed(4) + ')';
          card.style.opacity = (1 - d * 0.55).toFixed(3);
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     08 · Quotes — sharp at the centre of the viewport, soft at the edges
     --------------------------------------------------------------------- */
  (function quotes() {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-quote]'));
    if (!els.length || reduceMotion) return;
    var ds = els.map(function () { return 1; });

    modules.push({
      read: function () {
        els.forEach(function (el, i) {
          var r = el.getBoundingClientRect();
          ds[i] = Math.abs(r.top + r.height / 2 - vh / 2) / (vh / 2);
        });
      },
      write: function () {
        els.forEach(function (el, i) {
          var k = smoothstep(0.45, 1.05, ds[i]);
          el.style.opacity = (1 - k * 0.85).toFixed(3);
          setFilter(el, k * 8);
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     09 · Tools ring — spins on its own, scrolling gives it a push
     --------------------------------------------------------------------- */
  (function ring() {
    var el = document.querySelector('[data-ring]');
    if (!el || reduceMotion) return;
    var tiles = Array.prototype.slice.call(el.children);
    var step = 360 / tiles.length;
    var radius = 0;
    var angle = 0;
    var spin = 0;
    var last = performance.now();
    var visible = true;

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }).observe(el);
    }

    modules.push({
      measure: function () {
        var w = el.offsetWidth;
        radius = (w / 2) / Math.tan((step / 2) * RAD) + 18;
        tiles.forEach(function (t, i) {
          t.style.transform = 'rotateY(' + (i * step) + 'deg) translateZ(' + radius.toFixed(1) + 'px)';
        });
      },
      read: function () {},
      write: function (now) {
        var dt = Math.min(64, now - last);
        last = now;
        if (!visible) return;
        spin = lerp(spin, velocity * 0.25, 0.08);
        angle -= dt * 0.012 + spin;
        el.style.transform = 'translateZ(' + (-radius).toFixed(1) + 'px) rotateX(-6deg) rotateY(' + angle.toFixed(2) + 'deg)';
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Header — switch colour to match the section underneath it
     --------------------------------------------------------------------- */
  (function header() {
    var el = document.querySelector('[data-header]');
    if (!el) return;
    var themed = Array.prototype.slice.call(document.querySelectorAll('[data-theme]'));
    var theme = 'dark';

    modules.push({
      read: function () {
        var y = 34;
        for (var i = 0; i < themed.length; i++) {
          var r = themed[i].getBoundingClientRect();
          if (r.top <= y && r.bottom > y) { theme = themed[i].getAttribute('data-theme'); break; }
        }
      },
      write: function () {
        if (el.getAttribute('data-on') !== theme) el.setAttribute('data-on', theme);
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Footer year
     --------------------------------------------------------------------- */
  var year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------------------------------------------------------------------
     Loop
     --------------------------------------------------------------------- */
  function measureAll() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    modules.forEach(function (m) { if (m.measure) m.measure(); });
  }

  function frame(now) {
    scrollY = window.scrollY;
    velocity = scrollY - lastScrollY;
    lastScrollY = scrollY;
    modules.forEach(function (m) { m.read(); });
    modules.forEach(function (m) { m.write(now); });
    requestAnimationFrame(frame);
  }

  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measureAll, 120);
  });

  measureAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
  window.addEventListener('load', measureAll);
  requestAnimationFrame(frame);
})();
