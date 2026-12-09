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

  /* ---------- No orphans ----------
     Ties the last two words of every text block together with a
     non-breaking space, so a single word never sits alone on the last
     line. If that would push a block wider than its box, it is undone. */
  var orphanSkip = ".names-list, .marquee, .yt-songs, .site-nav, .presets, .hero-title, script, style, button, input, textarea, select";
  var blockDisp = /^(block|list-item|flex|grid|table|table-cell|flow-root)$/;
  var tied = [];
  Array.prototype.forEach.call(document.querySelectorAll("main *, footer *"), function (el) {
    if (el.closest(orphanSkip)) return;
    var cs = getComputedStyle(el);
    if (!blockDisp.test(cs.display) || cs.whiteSpace === "nowrap") return;
    var kids = el.children;
    for (var k = 0; k < kids.length; k++) {
      var d = getComputedStyle(kids[k]).display;
      if (d !== "inline" && d !== "inline-block" && d !== "none" && kids[k].tagName !== "BR") return;
    }
    // a two-word block (like a name) is allowed to stack one word per line
    if (el.textContent.trim().split(/\s+/).length < 3) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    var seenWord = false;
    for (var i = nodes.length - 1; i >= 0; i--) {
      var t = nodes[i].nodeValue, j = t.length - 1;
      if (!seenWord) { while (j >= 0 && /\s/.test(t[j])) j--; }
      while (j >= 0 && !/\s/.test(t[j])) { seenWord = true; j--; }
      if (j >= 0 && seenWord) {
        if (!/\S/.test(t.slice(0, j)) && i === 0) return;   // only one word in the block
        nodes[i].nodeValue = t.slice(0, j) + " " + t.slice(j + 1);
        tied.push({ el: el, node: nodes[i], at: j, was: t[j] });
        return;
      }
    }
  });
  function untieOverflow() {
    tied.forEach(function (r) {
      var over = function () { return r.el.scrollWidth > r.el.clientWidth + 1; };
      // a big headline can step its type down a little to keep the last two words together
      if (over() && /^H[1-4]$/.test(r.el.tagName)) {
        for (var step = 1; step <= 5 && over(); step++) r.el.style.setProperty("--fit", 1 - step * 0.04);
        if (over()) r.el.style.removeProperty("--fit");
      }
      if (over()) {
        var t = r.node.nodeValue;
        r.node.nodeValue = t.slice(0, r.at) + r.was + t.slice(r.at + 1);
      }
    });
  }
  untieOverflow();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(untieOverflow);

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
          el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + (el.getAttribute("data-suffix") || "");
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
    var openReel = function () {
      if (dialog.open) return;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      reel.play().catch(function () {});  // browsers may wait for a tap before playing with sound
    };
    document.querySelectorAll("[data-open-reel]").forEach(function (btn) {
      btn.addEventListener("click", openReel);
    });
    // shareable link: longbeachmusicmuseum.org/#reel opens the site with the reel up
    if (location.hash === "#reel") openReel();
    window.addEventListener("hashchange", function () { if (location.hash === "#reel") openReel(); });
    var closeReel = function () { reel.pause(); if (dialog.open) dialog.close(); };
    dialog.querySelector("[data-close-reel]").addEventListener("click", closeReel);
    dialog.addEventListener("click", function (e) { if (e.target === dialog) closeReel(); });
    dialog.addEventListener("close", function () {
      reel.pause();
      if (location.hash === "#reel") history.replaceState(null, "", location.pathname + location.search);
    });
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
    var isPoster = m.classList.contains("poster-row");
    Array.prototype.slice.call(track.children).forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      var img = clone.querySelector("img");
      if (img) img.alt = "";
      track.appendChild(clone);
    });
    if (isPoster) return;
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
     A twisted ribbon, rebuilt from the sizzle reel. It starts flat
     like water on the left and swells into sound. In the hero it is
     rendered as polished glass with gradient color.
     Scrolling pumps energy into every wave on the page.
     ========================================================= */
  var RED = [177, 39, 52], RED_HI = [232, 72, 88];
  var BLUE = [26, 66, 216], BLUE_HI = [110, 140, 255];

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
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  var PRESETS = {
    hero:    { cy: 0.5,  amp: 0.34, width: 0.10,  cycles: 6,   twists: 3.2, speed: 1.4, env: "rise", glass: true },
    divider: { cy: 0.5,  amp: 0.34, width: 0.10,  cycles: 5.5, twists: 2.6, speed: 1.1, env: "bell" },
    mini:    { cy: 0.5,  amp: 0.30, width: 0.10,  cycles: 3.2, twists: 1.8, speed: 1.6, env: "bell" },
    support: { cy: 0.55, amp: 0.22, width: 0.05,  cycles: 4,   twists: 2,   speed: 0.7, env: "flat" }
  };

  // Every wave enters and exits as a flat line, then swells into sound in the middle.
  function envelope(kind, u) {
    var inn = kind === "rise" ? 0.34 : 0.3, out = kind === "rise" ? 0.26 : 0.3;
    var a = smooth(clamp01((u - 0.04) / inn));
    var b = smooth(clamp01((0.96 - u) / out));
    var e = a * b;
    return kind === "flat" ? Math.sqrt(e) : e;
  }

  /* ---------- Sound level ----------
     With LBMM Radio playing, the waves follow the real audio through an analyser.
     Otherwise a simulated beat drives them so they always feel like sound. */
  var audioLevel = { level: 0, smooth: 0.4, bands: [0, 0, 0, 0], analyser: null, data: null, live: false };
  audioLevel.update = function (t) {
    var b = this.bands;
    if (this.live && this.analyser) {
      this.analyser.getByteFrequencyData(this.data);
      var n = this.data.length, edges = [0, 0.04, 0.12, 0.3, 0.6], sum = 0;
      for (var k = 0; k < 4; k++) {
        var s = 0, i0 = Math.floor(edges[k] * n), i1 = Math.max(i0 + 1, Math.floor(edges[k + 1] * n));
        for (var i = i0; i < i1; i++) s += this.data[i];
        var v = s / ((i1 - i0) * 255);
        b[k] += (Math.min(1, v * 1.5) - b[k]) * 0.35;
        sum += b[k];
      }
      this.level = sum / 4;
    } else {
      var beat = Math.exp(-((t % 0.5) / 0.11));            // kick at 120 bpm
      var off = Math.exp(-(((t + 0.25) % 0.5) / 0.08)) * 0.5; // offbeat hat
      var drift = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.91 + 1);
      var tgt = [0.35 + 0.55 * beat, 0.3 + 0.35 * drift + 0.2 * beat, 0.25 + 0.45 * off + 0.2 * drift, 0.2 + 0.5 * off];
      for (var m = 0; m < 4; m++) b[m] += (tgt[m] - b[m]) * 0.3;
      this.level = (b[0] + b[1] + b[2] + b[3]) / 4;
    }
    // follow the bass and overall level gently so the wave swells, not jitters
    var target = 0.6 * b[0] + 0.4 * this.level;
    this.smooth += (target - this.smooth) * (this.live ? 0.12 : 0.06);
  };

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
    this.w = Math.max(1, this.c.offsetWidth); this.h = Math.max(1, this.c.offsetHeight);
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.p.glass) {
      var ctx = this.ctx;
      // front face: hot red into magenta into blue
      this.gFront = ctx.createLinearGradient(0, 0, this.w, 0);
      this.gFront.addColorStop(0, "#ff5a6e");
      this.gFront.addColorStop(0.35, "#e0303f");
      this.gFront.addColorStop(0.62, "#b43fd0");
      this.gFront.addColorStop(1, "#5b7cff");
      // back face: deep royal blue into cyan
      this.gBack = ctx.createLinearGradient(0, 0, this.w, 0);
      this.gBack.addColorStop(0, "#1a42d8");
      this.gBack.addColorStop(0.5, "#3c8cff");
      this.gBack.addColorStop(1, "#1530a8");
    }
  };

  Wave.prototype.ribbon = function (t, boost) {
    var ctx = this.ctx, w = this.w, h = this.h, p = this.p;
    var n = Math.max(60, Math.round(w / 4));
    var amp = h * p.amp * (1 + boost * 0.6);
    var half = h * p.width;
    var k = (p.cycles * Math.PI * 2) / w;
    var tw = (p.twists * Math.PI * 2) / w;
    var ph = t * p.speed + this.seed;
    var tops = [], bots = [], xs = [], faces = [], glints = [];

    for (var i = 0; i <= n; i++) {
      var x = (i / n) * w, u = x / w;
      var env = envelope(p.env, u);
      var cy = h * p.cy + amp * env * this.sound(x, u, k, ph, t);
      var theta = tw * x - t * p.speed * 0.8;
      var cs = Math.cos(theta);
      var hw = half * (0.06 + 0.94 * env) * cs;
      xs.push(x); tops.push(cy - hw); bots.push(cy + hw);
      faces.push(cs >= 0); glints.push(Math.pow(Math.abs(Math.sin(theta)), 3));
    }

    for (var j = 1; j <= n; j++) {
      var face = faces[j], glint = glints[j];
      var shade = Math.abs(bots[j] - tops[j]) / (half * 2);
      if (p.glass) {
        // translucent tinted glass body
        ctx.globalAlpha = 0.5 + 0.38 * shade;
        ctx.fillStyle = face ? this.gFront : this.gBack;
      } else if (this.mode === "support") {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = face ? mix([255, 220, 220], [255, 255, 255], glint) : mix([11, 20, 48], [40, 60, 140], glint);
      } else {
        ctx.globalAlpha = Math.min(1, 0.6 + shade);
        ctx.fillStyle = face ? mix(RED, RED_HI, glint * 0.8) : mix(BLUE, BLUE_HI, glint * 0.8);
      }
      quad(ctx, xs[j - 1], tops[j - 1], bots[j - 1], xs[j], tops[j], bots[j]);

      if (p.glass) {
        // specular sheen hugging the leading edge
        ctx.globalAlpha = 0.12 + 0.6 * glint;
        ctx.fillStyle = "#ffffff";
        var s0 = tops[j - 1] + (bots[j - 1] - tops[j - 1]) * 0.22;
        var s1 = tops[j] + (bots[j] - tops[j]) * 0.22;
        quad(ctx, xs[j - 1], tops[j - 1], s0, xs[j], tops[j], s1);
      }
    }
    ctx.globalAlpha = 1;

    if (p.glass) {
      // glowing rim light on both edges
      ctx.save();
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(140, 160, 255, .9)";
      ctx.shadowBlur = 16;
      ctx.strokeStyle = "rgba(255,255,255,.75)";
      ctx.lineWidth = 1.4;
      strokeLine(ctx, xs, tops);
      ctx.shadowColor = "rgba(255, 80, 110, .7)";
      ctx.strokeStyle = "rgba(255,255,255,.35)";
      ctx.lineWidth = 1;
      strokeLine(ctx, xs, bots);
      ctx.restore();
    }
  };

  // Displacement at x: one smooth carrier wave. Its height breathes with the music
  // (the real bass when the radio plays, a soft beat otherwise), never jagged.
  Wave.prototype.sound = function (x, u, k, ph, t) {
    var pulse = 0.82 + 0.18 * Math.sin(t * 2.1 + u * 7 + this.seed) * Math.sin(t * 0.7 + u * 3);
    return (0.62 + 0.55 * audioLevel.smooth) * pulse * Math.sin(k * x - ph);
  };

  function quad(ctx, x0, a0, b0, x1, a1, b1) {
    ctx.beginPath();
    ctx.moveTo(x0, a0);
    ctx.lineTo(x1 + 0.6, a1);
    ctx.lineTo(x1 + 0.6, b1);
    ctx.lineTo(x0, b0);
    ctx.closePath();
    ctx.fill();
  }
  function strokeLine(ctx, xs, ys) {
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (var i = 1; i < xs.length; i++) ctx.lineTo(xs[i], ys[i]);
    ctx.stroke();
  }

  // Ghost echo lines behind the ribbon (like the reel's motion trail)
  Wave.prototype.echoes = function (t, boost, color, count) {
    var ctx = this.ctx, w = this.w, h = this.h, p = this.p;
    var k = (p.cycles * Math.PI * 2) / w, amp = h * p.amp * (1 + boost * 0.6);
    for (var j = 1; j <= count; j++) {
      ctx.beginPath();
      for (var x = 0; x <= w; x += 6) {
        var u = x / w, env = envelope(p.env, u);
        var y = h * p.cy + amp * env * (1 - j * 0.18) * this.sound(x, u, k, (t - j * 0.12) * p.speed + this.seed, t - j * 0.12);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.22 / j;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  Wave.prototype.draw = function (t) {
    this.ctx.clearRect(0, 0, this.w, this.h);
    if (this.mode === "hero") this.echoes(t, energy, "#9fb2ff", 3);
    if (this.mode === "support") this.echoes(t, energy, "#ffffff", 4);
    this.ribbon(t, energy);
  };

  var waves = Array.prototype.slice.call(document.querySelectorAll("canvas.soundwave")).map(function (c) { return new Wave(c); });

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

  /* =========================================================
     HERO NAMES STREAM
     One row of names slides out from behind the hero logo and
     drifts toward the right edge, at full color through the middle.
     ========================================================= */
  var namesCol = document.querySelector(".names-col");
  var names = null;
  if (namesCol) {
    var list = namesCol.querySelector(".names-list");
    // two-word-or-longer names go on two balanced lines
    Array.prototype.slice.call(list.children).forEach(function (li) {
      var words = li.textContent.trim().split(/\s+/);
      if (words.length < 2) return;
      var best = 1, bestLen = Infinity;
      for (var s = 1; s < words.length; s++) {
        // keep name particles with what follows: "Zack / de la Rocha", never "Zack de / la Rocha"
        if (/^(de|del|la|le|da|di|van|von|der)$/i.test(words[s - 1]) || /^[a-z]/.test(words[s])) continue;
        var len = Math.max(words.slice(0, s).join(" ").length, words.slice(s).join(" ").length);
        if (len < bestLen) { bestLen = len; best = s; }
      }
      // never leave a lone initial like the "G" in Warren G on its own line
      if (words.slice(0, best).join(" ").length < 3 || words.slice(best).join(" ").length < 3) return;
      li.setAttribute("aria-label", words.join(" "));
      li.innerHTML = "";
      [words.slice(0, best).join(" "), words.slice(best).join(" ")].forEach(function (txt) {
        var sp = document.createElement("span");
        sp.className = "nl"; sp.setAttribute("aria-hidden", "true"); sp.textContent = txt;
        li.appendChild(sp);
      });
    });
    Array.prototype.slice.call(list.children).forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      list.appendChild(c);
    });
    names = {
      col: namesCol, list: list, items: Array.prototype.slice.call(list.children),
      logo: document.querySelector(".hero-logo"), hero: document.querySelector(".hero"),
      offset: 0, lefts: [], widths: [], loop: 1, w: 1
    };
    names.measure = function () {
      var hr = this.hero.getBoundingClientRect(), lr = this.logo.getBoundingClientRect();
      if (window.innerWidth < 900) {
        // phones: full-width row just under the menu bar
        var hh = header ? header.offsetHeight : 68;
        this.col.style.left = "0px";
        this.col.style.top = (hh + 6) + "px";
        this.col.style.setProperty("--fade-in", "24px");
      } else {
        // desktop: on the logo's middle line, starting a clear gap after the logo
        this.col.style.left = (lr.right - hr.left + Math.max(24, lr.width * 0.22)) + "px";
        this.col.style.top = (lr.top - hr.top + lr.height / 2 - this.col.offsetHeight / 2) + "px";
        this.col.style.setProperty("--fade-in", "60px");
      }
      this.colLeft = this.col.getBoundingClientRect().left;
      this.w = this.col.offsetWidth || 1;
      // names are at full strength across the middle of the row, then fade out
      this.mid = this.colLeft + this.w / 2;
      this.hold = this.w * (window.innerWidth < 900 ? 0.16 : 0.14);
      this.lefts = this.items.map(function (li) { return li.offsetLeft; });
      this.widths = this.items.map(function (li) { return li.offsetWidth; });
      this.loop = this.list.scrollWidth / 2 || 1;
    };
    names.measure();
    // the row moves whenever it is on screen, whatever the soundwave is doing
    names.visible = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        names.visible = entries[entries.length - 1].isIntersecting;
      }).observe(namesCol);
    }
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () { names.measure(); }).observe(document.querySelector(".hero-inner"));
    }
    names.update = function (dt) {
      this.offset = (this.offset + dt * (24 + energy * 140)) % this.loop;
      var x = this.offset - this.loop;   // moves left to right
      this.list.style.transform = "translate3d(" + x.toFixed(1) + "px,0,0)";
      var vw = window.innerWidth, reach = this.w * (vw < 900 ? 0.24 : 0.2);
      for (var i = 0; i < this.items.length; i++) {
        // full color at the middle of the screen, ghosted toward either side
        var cx = this.colLeft + this.lefts[i] + x + this.widths[i] / 2;
        var pop = 1 - smooth(clamp01((Math.abs(cx - this.mid) - this.hold) / reach));
        var el = this.items[i];
        var q = Math.round(pop * 100) / 100;
        if (el._p !== q) { el.style.setProperty("--p", q); el._p = q; }
      }
    };
  }

  /* =========================================================
     STACKED 3D PANELS + SLIDING TYPE
     Each panel sticks when its bottom reaches the viewport bottom,
     then the next one slides over it while it tips back and dims.
     ========================================================= */
  var panels = Array.prototype.slice.call(document.querySelectorAll(".panel"));
  var parallax = Array.prototype.slice.call(document.querySelectorAll("main .display, main .mega, .mission-logo"))
    .filter(function (el) { return !el.hasAttribute("data-no-parallax"); });
  parallax.forEach(function (el, i) {
    el.setAttribute("data-parallax", "");
    var sib = el.nextElementSibling;
    if (sib && sib.classList.contains("subhead")) { el._sub = sib; sib.setAttribute("data-parallax", ""); }
    el._speed = el.classList.contains("mission-logo") ? -0.12 : (i % 2 ? 0.1 : 0.16);
  });

  // Phones hide part of the viewport behind browser toolbars, so panels stick against
  // the smallest visible height (100svh). That way the bottom of every panel is seen
  // before the next one slides over it.
  var svhProbe = document.createElement("div");
  svhProbe.style.cssText = "position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
  document.body.appendChild(svhProbe);
  function visibleHeight() { return Math.min(window.innerHeight, svhProbe.offsetHeight || window.innerHeight); }

  var contactPanel = document.getElementById("contact");
  var footerEl = document.querySelector(".site-footer");
  function layoutPanels() {
    var vh = visibleHeight();
    // Contact parks at the top: it is tall enough that it fills the screen above the footer
    if (contactPanel && footerEl) {
      contactPanel.style.minHeight = "";
      var need = vh - footerEl.offsetHeight;
      if (contactPanel.offsetHeight < need) contactPanel.style.minHeight = need + "px";
    }
    panels.forEach(function (pnl, i) {
      pnl.style.zIndex = String(i + 1);
      pnl.style.setProperty("--stick", Math.min(0, vh - pnl.offsetHeight) + "px");
    });
  }
  if ("ResizeObserver" in window) {
    var roTimer;
    var ro = new ResizeObserver(function () { clearTimeout(roTimer); roTimer = setTimeout(layoutPanels, 60); });
    panels.forEach(function (pnl) { ro.observe(pnl); });
  }

  var missionPanel = document.getElementById("mission");
  function updatePanels() {
    var vh = visibleHeight();
    if (missionPanel) {
      var mt = missionPanel.getBoundingClientRect().top;
      var fade = Math.round(clamp01(mt / (vh * 0.6)) * Math.min(160, vh * 0.18));
      if (missionPanel._f !== fade) { missionPanel.style.setProperty("--fade", fade + "px"); missionPanel._f = fade; }
    }
    for (var i = 0; i < panels.length - 1; i++) {
      var next = panels[i + 1];
      if (next.hidden) next = panels[i + 2] || next;
      var top = next.getBoundingClientRect().top;
      var p = clamp01((vh - top) / vh);
      if (panels[i]._p !== p) { panels[i].style.setProperty("--p", p.toFixed(3)); panels[i]._p = p; }
    }
    for (var j = 0; j < parallax.length; j++) {
      var el = parallax[j], r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      var off = (r.top + r.height / 2 - vh / 2) * el._speed;
      el.style.translate = "0 " + off.toFixed(1) + "px";
      if (el._sub) el._sub.style.translate = el.style.translate;
    }
  }

  /* ---------- Main loop ---------- */
  /* =========================================================
     POSTER ROWS
     Keep rolling on their own. Drag either way to scrub them;
     let go and they glide back to their own pace. Press and hold
     a poster to see it big.
     ========================================================= */
  var posterRows = [];
  var zoom = document.createElement("div");
  zoom.className = "poster-zoom";
  zoom.setAttribute("aria-hidden", "true");
  zoom.appendChild(document.createElement("img"));
  document.body.appendChild(zoom);
  var zoomTimer = null;
  function showZoom(img) {
    var z = zoom.firstChild, r = img.getBoundingClientRect();
    z.src = img.currentSrc || img.src;
    // 180% of the poster, or as big as the screen allows on phones
    var maxW = window.innerWidth * 0.94, maxH = window.innerHeight * 0.88;
    var s = Math.min(1.8, maxW / r.width, maxH / r.height);
    if (window.innerWidth < 760) s = Math.min(maxW / r.width, maxH / r.height);
    z.style.width = Math.round(r.width * s) + "px";
    zoom.classList.add("on");
  }
  function hideZoom() { clearTimeout(zoomTimer); zoomTimer = null; zoom.classList.remove("on"); }

  document.querySelectorAll(".poster-row").forEach(function (row) {
    var track = row.querySelector(".marquee-track");
    var dir = row.classList.contains("poster-row-rev") ? 1 : -1;
    var base = (+row.getAttribute("data-speed") || 30) * dir;
    var st = { x: 0, v: base, loop: 1, drag: false, lastX: 0, lastT: 0, startX: 0, startY: 0, moved: false, id: null };
    var measure = function () { st.loop = track.scrollWidth / 2 || 1; };
    measure();
    window.addEventListener("load", measure);
    window.addEventListener("resize", measure);
    var wrap = function () { st.x = ((st.x % st.loop) - st.loop) % st.loop; };
    var apply = function () { wrap(); track.style.transform = "translate3d(" + st.x.toFixed(1) + "px,0,0)"; };
    st.x = dir > 0 ? -st.loop : 0;
    apply();

    row.addEventListener("pointerdown", function (e) {
      if (e.button > 0) return;
      st.drag = true; st.moved = false; st.id = e.pointerId;
      st.startX = st.lastX = e.clientX; st.startY = e.clientY; st.lastT = performance.now();
      st.v = 0;
      var hit = document.elementsFromPoint(e.clientX, e.clientY).find(function (el) { return el.tagName === "LI" && track.contains(el); });
      var img = hit && hit.querySelector("img");
      if (img) zoomTimer = setTimeout(function () { if (!st.moved) showZoom(img); }, 170);
    });
    row.addEventListener("pointermove", function (e) {
      if (!st.drag || e.pointerId !== st.id) return;
      var dx = e.clientX - st.lastX, now = performance.now();
      if (!st.moved) {
        if (Math.abs(e.clientX - st.startX) > 6 && Math.abs(e.clientX - st.startX) > Math.abs(e.clientY - st.startY)) {
          st.moved = true; hideZoom(); row.classList.add("dragging");
          try { row.setPointerCapture(e.pointerId); } catch (err) {}
        } else if (Math.abs(e.clientY - st.startY) > 10) {
          // vertical swipe: let the page scroll
          st.drag = false; hideZoom(); st.v = base; return;
        } else return;
      }
      st.x += dx;
      var dtm = Math.max(1, now - st.lastT);
      st.v = st.v * 0.6 + (dx / Math.max(12, dtm) * 1000) * 0.4;
      st.v = Math.max(-2400, Math.min(2400, st.v));
      st.lastX = e.clientX; st.lastT = now;
      apply();
      e.preventDefault();
    });
    var end = function (e) {
      if (!st.drag && !zoom.classList.contains("on")) return;
      if (st.drag && !st.moved) st.v = base;
      st.drag = false; row.classList.remove("dragging"); hideZoom();
    };
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
    row.addEventListener("lostpointercapture", end);
    window.addEventListener("pointerup", end);
    row.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    posterRows.push({
      step: function (dt) {
        if (st.drag) return;
        var target = reduceMotion.matches ? 0 : base;
        // glide from fling speed back to its own pace and direction
        st.v += (target - st.v) * Math.min(1, dt * 1.6);
        st.x += st.v * dt;
        apply();
      }
    });
  });

  /* =========================================================
     LBMM RADIO + TUNER
     Three presets. KJazz and KLBP are live audio streams the waves can
     read. LBMM plays a YouTube playlist in a small visible window
     (YouTube requires the player to be visible).
     ========================================================= */
  // Paste the LBMM YouTube playlist ID here (the part after "list=" in its URL).
  // Edit the playlist on YouTube, not here: the player always plays its current saved order.
  var LBMM_PLAYLIST_ID = "PLXQeJm9ZPN7A";
  // KLBM, the museum's second station (not live yet): paste its playlist ID here and
  // its preset button appears. Also add the ID to CHANNELS in tools/refresh-songs.py
  // and run it, so its Songs list fills in.
  var KLBM_PLAYLIST_ID = "";
  var STATIONS = {
    kkjz: { name: "KJazz 88.1", short: "KJazz", needle: 6.5, site: "https://kkjz.org",
            stream: "https://streaming.live365.com/a49833" },
    klbp: { name: "KLBP 99.1 Long Beach Public Radio", short: "KLBP", needle: 56, site: "https://www.klbp.org",
            stream: "https://ice5.securenetsystems.net/KLBP" },
    lbmm: { name: "LBMM Radio: Long Beach artists", short: "LBMM", needle: 93, site: "",
            youtube: LBMM_PLAYLIST_ID },
    klbm: { name: "KLBM: the museum's second station", short: "KLBM", needle: 97, site: "",
            youtube: KLBM_PLAYLIST_ID }
  };
  if (!KLBM_PLAYLIST_ID) delete STATIONS.klbm;
  else STATIONS.lbmm.needle = 85;

  var radioWrap = document.querySelector("[data-radio]");
  var radio = document.querySelector(".radio-audio");
  if (radioWrap && radio) {
    var playBtn = radioWrap.querySelector("[data-radio-play]");
    var label = playBtn.querySelector(".radio-label");
    var moreBtn = radioWrap.querySelector(".radio-more");
    var tuner = document.getElementById("tuner");
    document.body.appendChild(tuner); // keep it out of the header so it can sit fixed on screen
    var needle = tuner.querySelector(".dial-needle");
    var presets = Array.prototype.slice.call(tuner.querySelectorAll("[data-station]")).filter(function (b) {
      var on = !!STATIONS[b.getAttribute("data-station")];
      b.hidden = !on;
      return on;
    });
    var tPlay = tuner.querySelector(".tuner-play");
    var nowEl = tuner.querySelector(".tuner-now");
    var linkEl = tuner.querySelector(".tuner-link");
    var dock = document.querySelector(".yt-dock");
    var dockFrame = dock && dock.querySelector(".yt-dock-frame");
    var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
    var mini = document.querySelector(".yt-mini");
    var dockNows = all(".yt-dock-now");
    var dockBtns = all(".yt-dock-btns button");
    var dockToggles = all(".yt-dock-toggle");
    var setNow = function (txt) { dockNows.forEach(function (n) { n.textContent = txt; }); };
    var dockName = dock && dock.querySelector(".yt-dock-name");
    var songsBtn = dock && dock.querySelector(".yt-songs-toggle");
    var songsList = dock && dock.querySelector(".yt-songs");
    var isYT = function () { return !!(STATIONS[current] && STATIONS[current].youtube); };

    // Remember where the listener left off on each channel; first visit starts somewhere random.
    var YT_KEY = "lbmm-yt-spot";
    var ytList = "";
    var spotKey = function (list) { return list === LBMM_PLAYLIST_ID ? YT_KEY : YT_KEY + ":" + list; };
    var readSpot = function (list) { try { return JSON.parse(localStorage.getItem(spotKey(list)) || "null"); } catch (err) { return null; } };
    var saveSpot = function () {
      if (!ytReady || !ytPlayer || !ytPlayer.getPlaylistIndex || !ytList) return;
      try {
        var i = ytPlayer.getPlaylistIndex(), t = ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0;
        var pl = ytPlayer.getPlaylist ? ytPlayer.getPlaylist() : null;
        if (i >= 0) localStorage.setItem(spotKey(ytList), JSON.stringify({ i: i, t: Math.floor(t || 0), n: pl ? pl.length : 0 }));
      } catch (err) {}
    };
    setInterval(function () { if (ytPlayer && isYT() && playing) saveSpot(); }, 5000);
    window.addEventListener("pagehide", saveSpot);

    // The slim bar shows while LBMM plays and the footer player is off screen.
    var dockInView = false;
    var updateMini = function () { if (mini) mini.hidden = !(isYT() && playing && !dockInView); };
    if (dock && "IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { dockInView = en[0].isIntersecting; updateMini(); }, { threshold: 0.35 }).observe(dock);
    }

    /* LBMM playlist via the YouTube IFrame Player API (loaded only when LBMM is picked).
       Plays in saved order from track 1, shows the current title, skips any video that won't embed. */
    var ytPlayer = null, ytReady = false, ytSession = 0, ytQueue = null;
    var loadYT = function (cb) {
      if (window.YT && window.YT.Player) return cb();
      if (!ytQueue) {
        ytQueue = [];
        var prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () {
          if (prevReady) prevReady();
          var q = ytQueue; ytQueue = [];
          q.forEach(function (f) { f(); });
        };
        var s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(s);
      }
      ytQueue.push(cb);
    };
    var setDockBtns = function (on) { dockBtns.forEach(function (b) { b.disabled = !on; }); };
    var setToggle = function (isPlaying) {
      dockToggles.forEach(function (b) {
        b.textContent = isPlaying ? "❚❚" : "▶";
        b.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
      });
    };
    var showTitle = function () {
      var d = ytPlayer && ytPlayer.getVideoData ? ytPlayer.getVideoData() : null;
      if (!d || !d.title) return;
      setNow(d.title);
      if (isYT() && playing) nowEl.textContent = "Now playing: " + d.title;
      markSong(d.video_id);
    };

    /* Songs list: follows the live YouTube playlist, in its order, repeats included.
       The player reports the playlist's video IDs; names come from js/songs.js, or for
       songs added since, from YouTube's public title lookup (saved in this browser).
       The Refresh button re-reads the playlist from YouTube without stopping the music. */
    var pendingSong = null;
    /* Each song has an on/off switch, saved in this browser per playlist.
       Songs switched off are skipped. Picking a song from the list plays it and switches it back on. */
    var OFF_KEY = "lbmm-songs-off:", IDS_KEY = "lbmm-playlist:", TITLE_KEY = "lbmm-song-titles";
    var offSongs = {}, songCount = 0, skipDir = 1, chosenVid = null, skipping = null;
    var listIds = [];            // video IDs as the Songs list shows them
    var readOff = function (list) {
      offSongs = {};
      try { (JSON.parse(localStorage.getItem(OFF_KEY + list) || "[]")).forEach(function (id) { offSongs[id] = true; }); } catch (err) {}
    };
    var saveOff = function () {
      try { localStorage.setItem(OFF_KEY + ytList, JSON.stringify(Object.keys(offSongs))); } catch (err) {}
    };
    var isOff = function (vid) { return !!(vid && offSongs[vid]); };
    var allOff = function () {
      if (!listIds.length) return false;
      for (var k = 0; k < listIds.length; k++) if (!offSongs[listIds[k]]) return false;
      return true;
    };
    var setSwitch = function (id, on) {
      if (on) delete offSongs[id]; else offSongs[id] = true;
      saveOff();
      if (!songsList) return;
      Array.prototype.forEach.call(songsList.querySelectorAll('li[data-id="' + id + '"]'), function (row) {
        row.classList.toggle("is-off", !on);
        row.querySelector(".song-switch").setAttribute("aria-checked", String(on));
      });
    };
    // when a switched-off song comes up, move on in the direction the listener was going
    var skipIfOff = function () {
      if (!ytReady || allOff()) return;
      var d = ytPlayer.getVideoData ? ytPlayer.getVideoData() : null;
      var vid = d && d.video_id;
      if (!vid || vid === chosenVid || !isOff(vid) || skipping === vid) return;
      skipping = vid;
      if (skipDir < 0) ytPlayer.previousVideo(); else ytPlayer.nextVideo();
    };
    var markSong = function (vid) {
      if (!songsList) return;
      var at = ytReady && ytPlayer.getPlaylistIndex ? ytPlayer.getPlaylistIndex() : -1;
      var rows = songsList.querySelectorAll(".song-play"), hit = null;
      // the same song can be on the list twice: prefer the row at the player's position
      if (rows[at] && rows[at].getAttribute("data-id") === vid) hit = rows[at];
      Array.prototype.forEach.call(rows, function (b) { if (!hit && b.getAttribute("data-id") === vid) hit = b; });
      Array.prototype.forEach.call(rows, function (b) { b.setAttribute("aria-current", String(b === hit)); });
      if (hit && !songsList.hidden) {
        var top = hit.offsetTop - songsList.offsetTop, h = songsList.clientHeight;
        if (top < songsList.scrollTop || top > songsList.scrollTop + h - hit.offsetHeight) songsList.scrollTop = top - h / 3;
      }
    };
    var sameIds = function (a, b) { return !!a && !!b && a.length === b.length && a.join() === b.join(); };
    var playSong = function (vid, idx) {
      if (vid) { chosenVid = vid; if (offSongs[vid]) setSwitch(vid, true); }
      skipDir = 1;
      if (!ytReady) { pendingSong = { id: vid, i: idx }; return; }
      var pl = ytPlayer.getPlaylist ? ytPlayer.getPlaylist() : null;
      if (!vid || (pl && pl[idx] === vid)) return ytPlayer.playVideoAt(idx);
      if (pl && sameIds(pl, listIds)) return ytPlayer.playVideoAt(pl.indexOf(vid));
      // the playlist changed on YouTube since the player loaded it: reload it at this song
      ytPlayer.loadPlaylist({ listType: "playlist", list: ytList, index: idx });
      setTimeout(function () { try { ytPlayer.setLoop(true); } catch (err) {} }, 1500);
    };

    // Song names: songs.js first, then titles looked up from YouTube and saved here
    var songMeta = {};
    Object.keys(window.LBMM_SONGS || {}).forEach(function (l) {
      window.LBMM_SONGS[l].forEach(function (sg) { songMeta[sg.id] = { a: sg.a, t: sg.t }; });
    });
    var titleCache = {};
    try { titleCache = JSON.parse(localStorage.getItem(TITLE_KEY) || "{}") || {}; } catch (err) {}
    var ALIASES = window.LBMM_ARTIST_ALIASES || {};
    var NOISE = /\s*[\(\[][^\)\]]*(official|video|audio|lyric|visuali[sz]er|remaster|hd|4k|hq|explicit|clean|version|edit|mv|music video|from|live at|performance|feat\.?[^\)\]]*remix)[^\)\]]*[\)\]]/ig;
    var tidyTitle = function (raw, channel) {   // same rules as tools/refresh-songs.py
      var t = (raw || "").trim();
      for (var k = 0; k < 3; k++) t = t.replace(NOISE, "").trim();
      t = t.replace(/\s*\|\s*.*$/, "").replace(/\s{2,}/g, " ").replace(/^[\s\-–—·]+|[\s\-–—·]+$/g, "");
      var artist = "", song = t, m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
      if (m) { artist = m[1].trim(); song = m[2].trim(); }
      else artist = (channel || "").replace(/\s*-\s*Topic$|VEVO$|\s*Official$/i, "").trim();
      song = song.replace(/^[\s"“”]+|[\s"“”]+$/g, "").replace(/\s+([?!.,])/g, "$1")
        .replace(/\.(wmv|mp4|avi|mov)$/i, "").replace(/\s*\(\d{4}\)$/, "");
      artist = ALIASES[artist.toLowerCase()] || artist;
      return { a: artist, t: song };
    };
    var metaFor = function (vid) { return songMeta[vid] || titleCache[vid] || null; };
    var lookups = [], lookupBusy = 0, looked = {};
    var lookUp = function (vid) {
      if (looked[vid]) return;
      looked[vid] = true;
      lookups.push(vid);
      pumpLookups();
    };
    var pumpLookups = function () {
      while (lookupBusy < 4 && lookups.length) {
        (function (vid) {
          lookupBusy++;
          fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + vid))
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) {
              var m = j && j.title ? tidyTitle(j.title, j.author_name) : { a: "", t: "Video unavailable", gone: true };
              if (!m.gone) {
                titleCache[vid] = m;
                try { localStorage.setItem(TITLE_KEY, JSON.stringify(titleCache)); } catch (err) {}
              }
              fillRows(vid, m);
            })
            .catch(function () { looked[vid] = false; })
            .then(function () { lookupBusy--; pumpLookups(); });
        })(lookups.shift());
      }
    };
    var fillRows = function (vid, m) {
      if (!songsList) return;
      Array.prototype.forEach.call(songsList.querySelectorAll('li[data-id="' + vid + '"]'), function (li) {
        var span = li.querySelector(".song-play span");
        span.innerHTML = "";
        var t = document.createElement("b"); t.textContent = m.t; span.appendChild(t);
        if (m.a) { span.appendChild(document.createTextNode(" ")); var a = document.createElement("small"); a.textContent = m.a; span.appendChild(a); }
        li.querySelector(".song-switch").setAttribute("aria-label", "Play " + m.t + (m.a ? " by " + m.a : ""));
        li.classList.toggle("is-gone", !!m.gone);
      });
    };

    var savedIds = function (list) {
      try { var v = JSON.parse(localStorage.getItem(IDS_KEY + list) || "null"); if (v && v.length) return v; } catch (err) {}
      return ((window.LBMM_SONGS && window.LBMM_SONGS[list]) || []).map(function (sg) { return sg.id; });
    };
    var songsStatus = null;
    var buildSongs = function (list, ids) {
      if (!songsList) return;
      var fresh = !!ids;
      ids = ids || savedIds(list);
      if (fresh) { try { localStorage.setItem(IDS_KEY + list, JSON.stringify(ids)); } catch (err) {} }
      songsBtn.hidden = !ids.length;
      if (!ids.length) songsList.hidden = true;
      if (songsList.getAttribute("data-list") === list && sameIds(ids, listIds)) return;
      var keepScroll = songsList.scrollTop;
      songsList.setAttribute("data-list", list);
      songsList.innerHTML = "";
      listIds = ids.slice();
      readOff(list);
      songCount = ids.length;
      var tools = document.createElement("li");
      tools.className = "yt-songs-tools";
      songsStatus = document.createElement("span");
      songsStatus.textContent = ids.length + " songs. Switch one off to skip it.";
      var allOn = document.createElement("button");
      allOn.type = "button"; allOn.className = "song-all-on"; allOn.textContent = "All on";
      allOn.addEventListener("click", function () { listIds.forEach(function (id) { if (offSongs[id]) setSwitch(id, true); }); });
      tools.appendChild(songsStatus); tools.appendChild(allOn);
      songsList.appendChild(tools);
      ids.forEach(function (vid, i) {
        var li = document.createElement("li");
        li.setAttribute("data-id", vid);
        var b = document.createElement("button");
        b.type = "button";
        b.className = "song-play";
        b.setAttribute("data-id", vid);
        b.appendChild(document.createElement("span"));
        b.addEventListener("click", function () { playSong(vid, i); });
        var sw = document.createElement("button");
        sw.type = "button";
        sw.className = "song-switch";
        sw.setAttribute("role", "switch");
        sw.addEventListener("click", function () {
          var on = !!offSongs[vid];
          setSwitch(vid, on);
          // switching off the song that's playing moves on to the next one
          if (!on && ytReady && (ytPlayer.getVideoData() || {}).video_id === vid) { chosenVid = null; skipDir = 1; skipIfOff(); }
        });
        li.appendChild(b);
        li.appendChild(sw);
        songsList.appendChild(li);
        li.classList.toggle("is-off", !!offSongs[vid]);
        sw.setAttribute("aria-checked", String(!offSongs[vid]));
        var m = metaFor(vid);
        fillRows(vid, m || { a: "", t: "Loading title…" });
        if (!m) lookUp(vid);
      });
      songsList.scrollTop = keepScroll;
      if (ytReady) { var d = ytPlayer.getVideoData && ytPlayer.getVideoData(); if (d) markSong(d.video_id); }
    };

    // Read a playlist's current video IDs from YouTube with a hidden, silent player
    var readPlaylist = function (list, done) {
      loadYT(function () {
        var box = document.createElement("div");
        box.style.cssText = "position:fixed;left:-9999px;top:0;width:200px;height:120px;pointer-events:none";
        box.setAttribute("aria-hidden", "true");
        var mount = document.createElement("div");
        box.appendChild(mount);
        document.body.appendChild(box);
        var finished = false, tries = 0, probe;
        var finish = function (ids) {
          if (finished) return;
          finished = true;
          try { probe.destroy(); } catch (err) {}
          box.remove();
          done(ids && ids.length ? ids : null);
        };
        probe = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com", width: 200, height: 120,
          playerVars: { listType: "playlist", list: list, autoplay: 0, mute: 1 },
          events: {
            onReady: function (e) {
              (function poll() {
                var pl = e.target.getPlaylist ? e.target.getPlaylist() : null;
                if (pl && pl.length) return finish(pl);
                if (++tries > 30) return finish(null);
                setTimeout(poll, 300);
              })();
            },
            onError: function () { if (++tries > 30) finish(null); }
          }
        });
        setTimeout(function () { finish(null); }, 15000);
      });
    };
    var refreshBtns = all(".yt-refresh");
    var refreshSongs = function () {
      var list = ytList || (STATIONS[current] && STATIONS[current].youtube) || LBMM_PLAYLIST_ID;
      refreshBtns.forEach(function (b) { b.disabled = true; b.classList.add("is-busy"); });
      if (songsStatus) songsStatus.textContent = "Checking YouTube for changes…";
      readPlaylist(list, function (ids) {
        refreshBtns.forEach(function (b) { b.disabled = false; b.classList.remove("is-busy"); });
        if (!ids) { if (songsStatus) songsStatus.textContent = "Couldn't reach YouTube. Try again in a moment."; return; }
        var before = listIds.length;
        songsList.removeAttribute("data-list");
        buildSongs(list, ids);
        if (songsStatus) {
          var diff = ids.length - before;
          songsStatus.textContent = "Up to date: " + ids.length + " songs" +
            (diff > 0 ? " (" + diff + " new)" : diff < 0 ? " (" + (-diff) + " fewer)" : "") + ".";
        }
        if (songsList.hidden) songsBtn.click();
      });
    };
    refreshBtns.forEach(function (b) { b.addEventListener("click", refreshSongs); });
    // "From the top": play the playlist from its first track
    all(".yt-top").forEach(function (b) {
      b.addEventListener("click", function () {
        chosenVid = null; skipDir = 1;
        if (ytReady) ytPlayer.playVideoAt(0);
        else pendingSong = { id: null, i: 0 };
      });
    });
    if (songsBtn) songsBtn.addEventListener("click", function () {
      var open = songsList.hidden;
      songsList.hidden = !open;
      songsBtn.setAttribute("aria-expanded", String(open));
      if (open && ytReady) { var d = ytPlayer.getVideoData && ytPlayer.getVideoData(); if (d) markSong(d.video_id); }
      layoutPanels();
    });
    var startYT = function (list) {
      var mount = document.createElement("div");
      dockFrame.appendChild(mount);
      setNow("Loading the playlist…");
      setDockBtns(false); setToggle(true);
      var session = ytSession;
      ytList = list;
      buildSongs(list);
      if (dockName) dockName.textContent = STATIONS[current].name;
      var spot = readSpot(list);
      // resume the saved spot, or pick a random track when we know the playlist size
      var startAt = spot ? spot.i + 1 : 0;  // the embed's index setting counts from 1
      var startSec = spot ? spot.t : 0;
      loadYT(function () {
        if (session !== ytSession) return; // stopped or switched before the API arrived
        ytPlayer = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com",
          width: "100%", height: "100%",
          playerVars: { listType: "playlist", list: list, index: startAt || 0, start: startSec || 0, autoplay: 1, rel: 0, playsinline: 1 },
          events: {
            onReady: function (e) {
              if (session !== ytSession) return;
              ytReady = true;
              try { e.target.getIframe().title = "LBMM Radio playlist"; } catch (err) {}
              setDockBtns(true); setToggle(false);
              setNow("Press play");
              try { e.target.setLoop(true); } catch (err) {}  // radio keeps going past the last song
              var pl = e.target.getPlaylist ? e.target.getPlaylist() : null;
              if (pl && pl.length) buildSongs(list, pl);   // show the playlist as YouTube has it now
              if (pendingSong) {
                var ps = pendingSong; pendingSong = null;
                playSong(ps.id, ps.i);
              } else if (!spot && pl && pl.length > 1) {
                // first visit: random start, among the songs that are switched on
                var onIdx = [];
                pl.forEach(function (v, k) { if (!isOff(v)) onIdx.push(k); });
                if (!onIdx.length) onIdx = pl.map(function (v, k) { return k; });
                e.target.playVideoAt(onIdx[Math.floor(Math.random() * onIdx.length)]);
              } else {
                e.target.playVideo();
              }
            },
            onStateChange: function (e) {
              if (session !== ytSession) return;
              setToggle(e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING);
              showTitle();
              if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING || e.data === -1) {
                var cur = (e.target.getVideoData() || {}).video_id;
                if (cur && cur !== chosenVid && !isOff(cur)) { skipping = null; skipDir = 1; }
                if (cur !== chosenVid && chosenVid && e.data === YT.PlayerState.PLAYING) chosenVid = null;
                skipIfOff();
              }
              if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.PAUSED) saveSpot();
            },
            onError: function () {
              // 2, 5, 100, 101, 150, 153: move on to the next track
              if (session === ytSession && ytPlayer) ytPlayer.nextVideo();
            }
          }
        });
      });
    };
    var stopYT = function () {
      saveSpot();
      ytSession++;
      if (ytPlayer) { try { ytPlayer.destroy(); } catch (err) {} }
      ytPlayer = null; ytReady = false; ytList = "";
    };
    all(".yt-dock-prev").forEach(function (b) { b.addEventListener("click", function () { if (ytReady) { chosenVid = null; skipping = null; skipDir = -1; ytPlayer.previousVideo(); } }); });
    all(".yt-dock-next").forEach(function (b) { b.addEventListener("click", function () { if (ytReady) { chosenVid = null; skipping = null; skipDir = 1; ytPlayer.nextVideo(); } }); });
    dockToggles.forEach(function (b) {
      b.addEventListener("click", function () {
        if (!ytReady) return;
        if (ytPlayer.getPlayerState() === YT.PlayerState.PLAYING) ytPlayer.pauseVideo(); else ytPlayer.playVideo();
      });
    });

    var current = "kkjz", playing = false;
    try { var saved = localStorage.getItem("lbmm-station"); if (STATIONS[saved]) current = saved; } catch (err) {}

    var ac = null;
    var ensureAudio = function () {
      if (ac) { if (ac.state === "suspended") ac.resume(); return; }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ac = new AC();
        var src = ac.createMediaElementSource(radio);
        var an = ac.createAnalyser();
        an.fftSize = 512; an.smoothingTimeConstant = 0.6;
        src.connect(an); an.connect(ac.destination);
        audioLevel.analyser = an; audioLevel.data = new Uint8Array(an.frequencyBinCount);
      } catch (err) { ac = null; }
    };
    // a short burst of radio static between stations
    var crackle = function () {
      if (!ac || reduceMotion.matches) return;
      try {
        var len = Math.floor(ac.sampleRate * 0.45), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.35);
        var n = ac.createBufferSource(); n.buffer = buf;
        var f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2200; f.Q.value = 0.6;
        var g = ac.createGain(); g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.16, ac.currentTime + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.45);
        n.connect(f); f.connect(g); g.connect(ac.destination); n.start();
      } catch (err) {}
    };

    var render = function () {
      var st = STATIONS[current];
      needle.style.setProperty("--needle", st.needle + "%");
      presets.forEach(function (b) { b.setAttribute("aria-checked", String(b.getAttribute("data-station") === current)); });
      radioWrap.classList.toggle("on", playing);
      playBtn.setAttribute("aria-pressed", String(playing));
      tPlay.setAttribute("aria-pressed", String(playing));
      tPlay.setAttribute("aria-label", playing ? "Stop" : "Play");
      label.textContent = playing ? st.short : "LBMM Radio";
      playBtn.setAttribute("aria-label", (playing ? "Stop " : "Play ") + st.name);
      if (st.youtube) nowEl.textContent = playing ? "Now playing in the video window" : "Long Beach artists, on video";
      else nowEl.textContent = (playing ? "Now playing: " : "") + st.name;
      linkEl.hidden = !st.site;
      if (st.site) linkEl.href = st.site;
      audioLevel.live = playing && !!audioLevel.analyser && !!st.stream;
    };

    var stopAll = function () {
      radio.pause(); radio.removeAttribute("src"); radio.load();
      if (dock) { stopYT(); dock.hidden = true; dockFrame.innerHTML = ""; }
      playing = false; playBtn.classList.remove("loading");
      updateMini(); layoutPanels();
    };
    var play = function () {
      var st = STATIONS[current];
      stopAll();
      if (st.stream) {
        ensureAudio();
        radio.src = st.stream;   // fresh load so a live stream starts at "now"
        playBtn.classList.add("loading");
        var p = radio.play();
        playing = true;
        if (p && p.catch) p.catch(function () { playing = false; playBtn.classList.remove("loading"); render(); });
      } else if (st.youtube && dock) {
        dock.hidden = false;
        playing = true;
        startYT(st.youtube);
        updateMini(); layoutPanels();
      }
      render();
    };
    var tune = function (id) {
      if (id === current && playing) return;
      // picking a preset tunes in and starts it, with a little static in between
      current = id;
      try { localStorage.setItem("lbmm-station", id); } catch (err) {}
      ensureAudio(); crackle();
      stopAll(); render();
      setTimeout(play, 380);
    };

    playBtn.addEventListener("click", function () { if (playing) { stopAll(); render(); } else play(); });
    tPlay.addEventListener("click", function () { if (playing) { stopAll(); render(); } else play(); });
    presets.forEach(function (b) { b.addEventListener("click", function () { tune(b.getAttribute("data-station")); }); });

    var openTuner = function (open) {
      tuner.hidden = !open;
      moreBtn.setAttribute("aria-expanded", String(open));
      if (open) (tuner.querySelector('[aria-checked="true"]') || presets[0]).focus();
    };
    moreBtn.addEventListener("click", function (e) { e.stopPropagation(); openTuner(tuner.hidden); });
    tuner.querySelector(".tuner-close").addEventListener("click", function () { openTuner(false); moreBtn.focus(); });
    document.addEventListener("click", function (e) {
      if (!tuner.hidden && !tuner.contains(e.target) && !radioWrap.contains(e.target)) openTuner(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !tuner.hidden) { openTuner(false); moreBtn.focus(); }
    });
    // arrow keys move between presets like a radio group
    tuner.querySelector(".presets").addEventListener("keydown", function (e) {
      var i = presets.indexOf(document.activeElement);
      if (i < 0 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault();
      var nx = presets[(i + (e.key === "ArrowRight" ? 1 : presets.length - 1)) % presets.length];
      nx.focus(); nx.click();
    });
    all(".yt-dock-stop").forEach(function (b) { b.addEventListener("click", function () { stopAll(); render(); }); });

    radio.addEventListener("playing", function () { playBtn.classList.remove("loading"); });
    radio.addEventListener("error", function () {
      if (!radio.getAttribute("src")) return;
      playing = false; playBtn.classList.remove("loading");
      render(); nowEl.textContent = STATIONS[current].short + " is not answering right now. Try another station.";
    });
    render();
  }

  function drawStatic() {
    waves.forEach(function (wv) { wv.draw(2.2); });
    if (names) names.update(0);
  }

  var rafId = null, t0 = performance.now(), last = t0;
  function loop(now) {
    var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    energy *= 0.94;
    audioLevel.update(t);
    posterRows.forEach(function (r) { r.step(dt); });
    for (var i = 0; i < waves.length; i++) if (waves[i].visible) waves[i].draw(t);
    if (names && names.visible) names.update(dt);
    updatePanels();
    rafId = requestAnimationFrame(loop);
  }
  function start() {
    if (reduceMotion.matches) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      panels.forEach(function (pnl) { pnl.style.removeProperty("--p"); });
      drawStatic();
    } else if (!rafId) {
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  layoutPanels();
  start();
  window.addEventListener("load", function () { layoutPanels(); if (names) names.measure(); });
  if (names && names.logo && !names.logo.complete) names.logo.addEventListener("load", function () { names.measure(); });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { layoutPanels(); if (names) names.measure(); if (reduceMotion.matches) drawStatic(); });
  }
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
      layoutPanels();
      if (names) names.measure();
      if (reduceMotion.matches) drawStatic();
    }, 120);
  });
})();
