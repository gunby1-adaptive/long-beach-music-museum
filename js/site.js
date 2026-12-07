/* Long Beach Music Museum: site script (vanilla JS, no dependencies) */
(function () {
  "use strict";

  // Flip to true once Paul confirms the Queen Mary event details.
  var EVENT_LIVE = false;

  var doc = document.documentElement;
  doc.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Events (on hold) ---------- */
  if (EVENT_LIVE) {
    ["event-banner", "events"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = false;
    });
    var navEvent = document.querySelector(".nav-event");
    if (navEvent) navEvent.hidden = false;
  }

  /* ---------- Header + mobile nav ---------- */
  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");

  function onScrollHeader() {
    header.classList.toggle("scrolled", window.scrollY > 40);
  }
  onScrollHeader();

  function setNav(open) {
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
    document.body.classList.toggle("nav-open", open);
  }
  toggle.addEventListener("click", function () {
    setNav(toggle.getAttribute("aria-expanded") !== "true");
  });
  nav.addEventListener("click", function (e) {
    if (e.target.closest("a")) setNav(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("open")) { setNav(false); toggle.focus(); }
  });

  // Highlight the nav link for the section in view
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".site-nav ul a"));
  if ("IntersectionObserver" in window) {
    var sectionObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) {
          a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) {
      var target = document.querySelector(a.getAttribute("href"));
      if (target) sectionObs.observe(target);
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObs.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el, i) {
      // light stagger for siblings
      el.style.transitionDelay = ((i % 4) * 0.06) + "s";
      revealObs.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Count-up stats ---------- */
  var counters = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target, end = +el.getAttribute("data-count"), start = performance.now();
        countObs.unobserve(el);
        (function step(now) {
          var p = Math.min(1, (now - start) / 1400);
          el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step);
        })(start);
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { el.textContent = "0"; countObs.observe(el); });
  }

  /* ---------- Hero video ---------- */
  var heroVideo = document.querySelector(".hero-video");
  if (heroVideo) {
    var applyMotionPref = function () {
      if (reduceMotion.matches) { heroVideo.pause(); heroVideo.removeAttribute("autoplay"); }
      else { var p = heroVideo.play(); if (p && p.catch) p.catch(function () {}); }
    };
    applyMotionPref();
    reduceMotion.addEventListener && reduceMotion.addEventListener("change", applyMotionPref);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (reduceMotion.matches) return;
        entries[0].isIntersecting ? heroVideo.play().catch(function () {}) : heroVideo.pause();
      }).observe(heroVideo);
    }
  }

  /* ---------- Reel modal ---------- */
  var dialog = document.getElementById("reel-dialog");
  if (dialog) {
    var reel = dialog.querySelector("video");
    document.querySelectorAll("[data-open-reel]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
        reel.play().catch(function () {});
      });
    });
    var closeReel = function () { reel.pause(); if (dialog.open) dialog.close(); };
    dialog.querySelector("[data-close-reel]").addEventListener("click", closeReel);
    dialog.addEventListener("click", function (e) { if (e.target === dialog) closeReel(); });
    dialog.addEventListener("close", function () { reel.pause(); });
  }

  /* ---------- Artist slider ---------- */
  var slider = document.querySelector(".slider");
  if (slider) {
    var prev = document.querySelector('[data-slide="prev"]');
    var next = document.querySelector('[data-slide="next"]');
    var step = function () {
      var card = slider.querySelector(".artist-card");
      return card ? card.getBoundingClientRect().width + 20 : 320;
    };
    var updateButtons = function () {
      prev.disabled = slider.scrollLeft < 8;
      next.disabled = slider.scrollLeft + slider.clientWidth > slider.scrollWidth - 8;
    };
    prev.addEventListener("click", function () { slider.scrollBy({ left: -step(), behavior: "smooth" }); });
    next.addEventListener("click", function () { slider.scrollBy({ left: step(), behavior: "smooth" }); });
    slider.addEventListener("scroll", updateButtons, { passive: true });
    window.addEventListener("resize", updateButtons);
    updateButtons();

    slider.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); next.click(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); prev.click(); }
    });

    // Mouse drag (touch already scrolls natively)
    var dragging = false, startX = 0, startScroll = 0, moved = 0;
    slider.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse") return;
      dragging = true; moved = 0; startX = e.clientX; startScroll = slider.scrollLeft;
      slider.classList.add("dragging");
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      moved = e.clientX - startX;
      slider.scrollLeft = startScroll - moved;
    });
    window.addEventListener("pointerup", function () {
      if (!dragging) return;
      dragging = false;
      slider.classList.remove("dragging");
      // snap to nearest card after a drag
      var s = step();
      slider.scrollTo({ left: Math.round(slider.scrollLeft / s) * s, behavior: "smooth" });
    });
  }

  /* ---------- Photo marquee: duplicate for a seamless loop ---------- */
  document.querySelectorAll(".marquee").forEach(function (m) {
    var track = m.querySelector(".marquee-track");
    Array.prototype.slice.call(track.children).forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      var img = clone.querySelector("img");
      if (img) img.alt = "";
      track.appendChild(clone);
    });
    var speed = +m.getAttribute("data-speed") || 40; // px per second
    var setDur = function () { track.style.setProperty("--dur", (track.scrollWidth / 2 / speed) + "s"); };
    setDur();
    window.addEventListener("load", setDur);
  });

  /* ---------- Footer year ---------- */
  var yr = document.querySelector("[data-year]");
  if (yr) yr.textContent = new Date().getFullYear();

  /* =========================================================
     SOUNDWAVE
     A twisted red/blue ribbon, rebuilt from the sizzle reel.
     It starts flat like water on the left and swells into sound.
     Scrolling pumps energy into every wave on the page.
     ========================================================= */
  var RED = [177, 39, 52], RED_HI = [232, 72, 88];
  var BLUE = [26, 66, 216], BLUE_HI = [110, 140, 255];
  var ARTISTS = ["WAR", "Snoop Dogg", "Warren G", "Nate Dogg", "Sublime", "Nitty Gritty Dirt Band", "Thelma Houston", "Jenni Rivera", "and many more"];

  var energy = 0, lastY = window.scrollY;
  window.addEventListener("scroll", function () {
    onScrollHeader();
    var y = window.scrollY;
    energy = Math.min(1, energy + Math.abs(y - lastY) / 900);
    lastY = y;
  }, { passive: true });

  function mix(a, b, t) {
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")";
  }
  function smooth(u) { return u * u * (3 - 2 * u); }

  var PRESETS = {
    hero:    { cy: 0.38, amp: 0.30, width: 0.075, cycles: 6.5, twists: 3.2, speed: 1.5, env: "rise" },
    divider: { cy: 0.5,  amp: 0.34, width: 0.10,  cycles: 5.5, twists: 2.6, speed: 1.1, env: "bell" },
    mini:    { cy: 0.5,  amp: 0.30, width: 0.10,  cycles: 3.2, twists: 1.8, speed: 1.6, env: "bell" },
    support: { cy: 0.55, amp: 0.22, width: 0.05,  cycles: 4,   twists: 2,   speed: 0.7, env: "flat" }
  };

  function envelope(kind, u) {
    if (kind === "rise") return 0.06 + 0.94 * smooth(Math.min(1, u * 1.35));
    if (kind === "bell") return Math.pow(Math.sin(Math.PI * u), 1.4);
    return 0.6 + 0.4 * Math.sin(Math.PI * u);
  }

  function Wave(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext("2d");
    this.mode = canvas.getAttribute("data-mode") || "divider";
    this.p = PRESETS[this.mode];
    this.visible = false;
    this.seed = Math.random() * 100;
    this.resize();
  }
  Wave.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = this.c.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mode === "hero") this.layoutText();
  };
  Wave.prototype.layoutText = function () {
    var size = Math.max(16, Math.min(34, this.w / 42));
    this.font = "400 " + size + "px " + getComputedStyle(doc).getPropertyValue("--font-display");
    this.ctx.font = this.font;
    var parts = [];
    ARTISTS.forEach(function (name) { parts.push({ t: name.toUpperCase(), accent: false }); parts.push({ t: "  ✦  ", accent: true }); });
    var chars = [], x = 0, ctx = this.ctx;
    parts.forEach(function (p) {
      for (var i = 0; i < p.t.length; i++) {
        var ch = p.t[i], cw = ctx.measureText(ch).width;
        chars.push({ ch: ch, x: x, w: cw, accent: p.accent });
        x += cw + size * 0.04;
      }
    });
    this.chars = chars; this.textLen = x; this.fontSize = size;
  };

  Wave.prototype.ribbon = function (t, boost) {
    var ctx = this.ctx, w = this.w, h = this.h, p = this.p;
    var n = Math.max(60, Math.round(w / 4));
    var amp = h * p.amp * (1 + boost * 0.6);
    var half = h * p.width;
    var k = (p.cycles * Math.PI * 2) / w;
    var tw = (p.twists * Math.PI * 2) / w;
    var ph = t * p.speed + this.seed;
    var prevTop, prevBot, prevX;

    for (var i = 0; i <= n; i++) {
      var x = (i / n) * w, u = x / w;
      var env = envelope(p.env, u);
      // a little "audio" life in the amplitude
      var pulse = 0.78 + 0.22 * Math.sin(t * 2.1 + u * 7 + this.seed) * Math.sin(t * 0.7 + u * 3);
      var cy = h * p.cy + amp * env * pulse * Math.sin(k * x - ph);
      var theta = tw * x - t * p.speed * 0.8;
      var cs = Math.cos(theta);
      var hw = half * (0.35 + 0.65 * env) * cs;
      var top = cy - hw, bot = cy + hw;
      if (i > 0) {
        var face = cs >= 0;
        var glint = Math.pow(Math.abs(Math.sin(theta)), 3);
        var shade = 0.25 + 0.75 * Math.abs(cs);
        if (this.mode === "support") {
          // On the red Support block: white front, navy back
          ctx.fillStyle = face ? mix([255, 220, 220], [255, 255, 255], glint) : mix([11, 20, 48], [40, 60, 140], glint);
        } else {
          ctx.fillStyle = face ? mix(RED, RED_HI, glint * 0.8) : mix(BLUE, BLUE_HI, glint * 0.8);
        }
        ctx.globalAlpha = (this.mode === "support" ? 0.9 : 1) * Math.min(1, 0.35 + shade);
        ctx.beginPath();
        ctx.moveTo(prevX, prevTop);
        ctx.lineTo(x + 0.6, top);
        ctx.lineTo(x + 0.6, bot);
        ctx.lineTo(prevX, prevBot);
        ctx.closePath();
        ctx.fill();
      }
      prevX = x; prevTop = top; prevBot = bot;
    }
    ctx.globalAlpha = 1;
  };

  // Ghost echo lines behind the ribbon (like the reel's motion trail)
  Wave.prototype.echoes = function (t, boost, color, count) {
    var ctx = this.ctx, w = this.w, h = this.h, p = this.p;
    var k = (p.cycles * Math.PI * 2) / w, amp = h * p.amp * (1 + boost * 0.6);
    for (var j = 1; j <= count; j++) {
      ctx.beginPath();
      for (var x = 0; x <= w; x += 6) {
        var u = x / w, env = envelope(p.env, u);
        var y = h * p.cy + amp * env * (1 - j * 0.18) * Math.sin(k * x - (t - j * 0.12) * p.speed - this.seed);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.22 / j;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  Wave.prototype.names = function (t) {
    if (!this.chars) return;
    var ctx = this.ctx, w = this.w, h = this.h;
    var base = h * 0.8, amp = h * 0.07, k = (2.2 * Math.PI * 2) / w;
    var offset = (t * 60) % this.textLen;
    ctx.font = this.font;
    ctx.textBaseline = "middle";
    var reps = Math.ceil((w + 200) / this.textLen) + 1;
    for (var r = 0; r < reps; r++) {
      for (var i = 0; i < this.chars.length; i++) {
        var c = this.chars[i];
        var x = c.x + r * this.textLen - offset;
        if (x < -60 || x > w + 60) continue;
        var u = Math.max(0, Math.min(1, x / w));
        var env = envelope("rise", u);
        var phase = k * x - t * 1.2;
        var y = base + amp * env * Math.sin(phase);
        var slope = amp * env * k * Math.cos(phase);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan(slope));
        ctx.fillStyle = c.accent ? "#e7b53c" : "rgba(255,255,255," + (0.55 + 0.45 * env) + ")";
        ctx.fillText(c.ch, 0, 0);
        ctx.restore();
      }
    }
  };

  Wave.prototype.draw = function (t) {
    var ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    var boost = energy;
    if (this.mode === "hero") {
      this.echoes(t, boost, "#ffffff", 3);
      this.ribbon(t, boost);
      this.names(t);
    } else if (this.mode === "support") {
      this.echoes(t, boost, "#ffffff", 4);
      this.ribbon(t, boost);
    } else {
      this.ribbon(t, boost);
    }
  };

  var waves = Array.prototype.slice.call(document.querySelectorAll("canvas.soundwave")).map(function (c) { return new Wave(c); });

  // Re-measure the artist names once Anton has loaded
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      waves.forEach(function (wv) { if (wv.mode === "hero") wv.layoutText(); });
      if (reduceMotion.matches) drawStatic();
    });
  }

  if ("IntersectionObserver" in window) {
    var waveObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var wv = waves.find(function (x) { return x.c === entry.target; });
        if (wv) wv.visible = entry.isIntersecting;
      });
    }, { rootMargin: "100px" });
    waves.forEach(function (wv) { waveObs.observe(wv.c); });
  } else {
    waves.forEach(function (wv) { wv.visible = true; });
  }

  function drawStatic() {
    waves.forEach(function (wv) { wv.draw(2.2); });
  }

  var rafId = null, t0 = performance.now();
  function loop(now) {
    var t = (now - t0) / 1000;
    energy *= 0.94;
    for (var i = 0; i < waves.length; i++) if (waves[i].visible) waves[i].draw(t);
    rafId = requestAnimationFrame(loop);
  }
  function start() {
    if (reduceMotion.matches) { if (rafId) cancelAnimationFrame(rafId); rafId = null; drawStatic(); }
    else if (!rafId) rafId = requestAnimationFrame(loop);
  }
  start();
  reduceMotion.addEventListener && reduceMotion.addEventListener("change", start);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && rafId) { cancelAnimationFrame(rafId); rafId = null; }
    else if (!document.hidden) start();
  });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      waves.forEach(function (wv) { wv.resize(); });
      if (reduceMotion.matches) drawStatic();
    }, 120);
  });
})();
