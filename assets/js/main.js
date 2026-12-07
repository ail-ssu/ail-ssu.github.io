/* ==========================================================================
   Adaptive Intelligence Lab - site behaviour
   No dependencies, no build step.

   Each numbered section is wrapped in its own try/catch. A failure in one
   feature must never take down another - in particular, section 4 turns the
   scroll-reveal on, and if it never ran the whole site would render blank.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var themeQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function guard(name, fn) {
    try { fn(); }
    catch (e) { if (window.console) console.error("[ail] " + name + " failed:", e); }
  }

  /* ------------------------------------------------------------ 1. THEME */
  /* The blocking snippet in <head> has already set data-theme, so there is no
     flash. This only wires the toggle and keeps the single <meta name="theme-color">
     in sync, so the browser chrome follows a manual override. */
  guard("theme", function () {
    function currentTheme() {
      var attr = root.getAttribute("data-theme");
      if (attr === "dark" || attr === "light") return attr;
      // The attribute is absent only if the boot script threw (localStorage
      // blocked). Fall back to the OS, or we would stamp "light" onto a dark
      // machine and flash after first paint.
      return themeQuery.matches ? "dark" : "light";
    }
    function hasStoredChoice() {
      try {
        var v = localStorage.getItem("theme");
        return v === "dark" || v === "light";
      } catch (e) { return false; }
    }

    function applyTheme(theme, persist) {
      root.setAttribute("data-theme", theme);
      // Persist ONLY on an explicit click. Writing on load would freeze the
      // visitor's current OS preference forever, so a later OS switch to dark
      // would never reach them.
      if (persist) {
        try { localStorage.setItem("theme", theme); } catch (e) { /* private mode */ }
      }
      var toggles = document.querySelectorAll("[data-theme-toggle]");
      for (var i = 0; i < toggles.length; i++) {
        // the page supplies its own wording, so the Korean label is not
        // overwritten with English the moment the script runs
        toggles[i].setAttribute("aria-label",
          toggles[i].getAttribute(theme === "dark" ? "data-to-light" : "data-to-dark") ||
          (theme === "dark" ? "Switch to light theme" : "Switch to dark theme"));
        // Drives the sun/moon icon swap from CSS. aria-pressed is deliberately
        // not used: it would contradict the label the screen reader just read.
        toggles[i].setAttribute("data-theme-state", theme);
      }
      // The media-qualified meta exists for the no-JS case; once JS is driving
      // the theme it would override our value, so drop it.
      var mq = document.querySelector('meta[name="theme-color"][media]');
      if (mq && mq.parentNode) mq.parentNode.removeChild(mq);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme === "dark" ? "#0e1e29" : "#ffffff");
      window.dispatchEvent(new CustomEvent("ail:themechange"));
    }

    applyTheme(currentTheme(), false);

    var toggles = document.querySelectorAll("[data-theme-toggle]");
    for (var j = 0; j < toggles.length; j++) {
      toggles[j].addEventListener("click", function () {
        applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
      });
    }

    // Follow the OS while the visitor has not made a choice of their own.
    var onSystemChange = function (e) {
      if (!hasStoredChoice()) applyTheme(e.matches ? "dark" : "light", false);
    };
    if (themeQuery.addEventListener) themeQuery.addEventListener("change", onSystemChange);
    else if (themeQuery.addListener) themeQuery.addListener(onSystemChange);
  });

  /* ---------------------------------------------------- 2. STICKY HEADER */
  guard("header", function () {
    var header = document.querySelector(".site-header");
    if (!header) return;
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  });

  /* --------------------------------------------------- 3. MOBILE DRAWER */
  guard("drawer", function () {
    var drawer = document.getElementById("drawer");
    var scrim = document.getElementById("drawer-scrim");
    var openBtn = document.querySelector("[data-drawer-open]");
    var closeBtn = document.querySelector("[data-drawer-close]");
    if (!drawer || !scrim || !openBtn) return;
    var lastFocused = null;

    function setDrawer(open) {
      drawer.classList.toggle("is-open", open);
      scrim.classList.toggle("is-open", open);
      // `inert` removes the links from BOTH the tab order and the a11y tree.
      // aria-hidden alone left seven focusable controls tabbable but hidden.
      if ("inert" in HTMLElement.prototype) {
        drawer.inert = !open;
      } else {
        drawer.setAttribute("aria-hidden", String(!open));
      }
      openBtn.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
      if (open) {
        lastFocused = document.activeElement;
        var first = drawer.querySelector("a[href], button:not([disabled])");
        if (first) first.focus();
      } else if (lastFocused && lastFocused.focus) {
        lastFocused.focus();
        lastFocused = null;
      }
    }
    setDrawer(false);

    openBtn.addEventListener("click", function () { setDrawer(true); });
    if (closeBtn) closeBtn.addEventListener("click", function () { setDrawer(false); });
    scrim.addEventListener("click", function () { setDrawer(false); });

    document.addEventListener("keydown", function (e) {
      if (!drawer.classList.contains("is-open")) return;
      if (e.key === "Escape") { setDrawer(false); return; }
      if (e.key !== "Tab") return;
      var items = drawer.querySelectorAll("a[href], button:not([disabled])");
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // A resize past the desktop breakpoint must not leave the body locked.
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1024 && drawer.classList.contains("is-open")) setDrawer(false);
    });
  });

  /* --------------------------------------------------- 4. SCROLL REVEAL */
  guard("reveal", function () {
    var revealables = document.querySelectorAll(".reveal");
    if (!revealables.length) return;

    function showAll() {
      for (var i = 0; i < revealables.length; i++) revealables[i].classList.add("is-in");
    }
    /* The boot script in <head> hides .reveal under html.reveal-on and takes
       that class away after three seconds unless window.__ailReveal is set.
       If the class is already gone, this script arrived late (or the boot
       script never ran): the content is visible, so leave it that way. */
    if (!root.classList.contains("reveal-on")) { showAll(); return; }
    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      showAll(); window.__ailReveal = true; return;
    }

    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        entries[i].target.classList.add("is-in");
        io.unobserve(entries[i].target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });

    var groups = document.querySelectorAll("[data-reveal-group]");
    for (var g = 0; g < groups.length; g++) {
      var step = parseInt(groups[g].getAttribute("data-reveal-group"), 10) || 60;
      var kids = groups[g].querySelectorAll(":scope > .reveal");
      for (var k = 0; k < kids.length; k++) {
        kids[k].style.transitionDelay = Math.min(k * step, 400) + "ms";
      }
    }
    for (var r = 0; r < revealables.length; r++) io.observe(revealables[r]);
    window.__ailReveal = true;      // only now: a throw above leaves the failsafe armed

    // If the visitor turns reduced-motion on mid-session, stop animating.
    var onRM = function () { if (reduceMotion.matches) { io.disconnect(); showAll(); } };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onRM);
  });

  /* ------------------------------------------ 5b. RE-LAND DEEP LINKS
     A fragment load scrolls against the pre-webfont layout, then the page
     reflows underneath the in-flight smooth scroll and the heading ends up
     under the sticky header. Re-run it once the fonts have settled. */
  guard("deeplink", function () {
    if (!window.location.hash || !document.fonts || !document.fonts.ready) return;
    document.fonts.ready.then(function () {
      var target = document.getElementById(window.location.hash.slice(1));
      if (target && target.offsetParent !== null) target.scrollIntoView({ behavior: "auto" });
    });
  });

  /* ------------------------------------------------ 5c. DEEP LINKS INTO <details>
     A fragment that points inside a closed <details> has to arrive with it
     open, and browsers do not agree on whether they expand one for a
     fragment, so this does it explicitly. (The research threads used to be
     <details>; the folded panel on the PI's profile still is.)
  ---------------------------------------------------------------------- */
  guard("threads", function () {
    function openFromHash() {
      var id = (location.hash || "").slice(1);
      if (!id) return;
      var el = document.getElementById(id);
      if (!el) return;
      var d = el.closest ? el.closest("details") : null;
      if (d && !d.open) d.open = true;
      // the anchor may be inside a thread that was closed a moment ago, so
      // scroll again now that the box has its real height
      if (d) el.scrollIntoView();
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
  });

  /* -------------------------------------------------- 5e. TOPIC FILTER
     Publications filtered by topic, OR across the selected tags.

     Filtering hides whole <li>s, so a year heading can be left standing over
     nothing - each year section is hidden too once none of its entries
     survive. The state lives in ?topic= so a filtered view can be linked.
  ---------------------------------------------------------------------- */
  guard("pubfilter", function () {
    var bar = document.querySelector("[data-pub-filter]");
    if (!bar) return;
    var btns = [].slice.call(bar.querySelectorAll("[data-filter]"));
    var clear = bar.querySelector("[data-filter-clear]");
    var status = document.querySelector("[data-filter-status]");
    var items = [].slice.call(document.querySelectorAll("[data-tags]"));
    if (!btns.length || !items.length) return;

    var on = {};

    function apply(push) {
      var picked = [], k;
      for (k in on) { if (on[k]) picked.push(k); }
      var any = picked.length > 0;
      var shown = 0;

      for (var i = 0; i < items.length; i++) {
        var tags = (items[i].getAttribute("data-tags") || "").split(/\s+/);
        var hit = !any;
        for (var j = 0; j < picked.length && !hit; j++) {
          if (tags.indexOf(picked[j]) !== -1) hit = true;
        }
        items[i].hidden = !hit;
        if (hit) shown++;
      }

      // a year heading with nothing under it reads as a loading bug
      var secs = document.querySelectorAll(".pub-groups > section");
      for (var sdx = 0; sdx < secs.length; sdx++) {
        var live = secs[sdx].querySelectorAll("[data-tags]:not([hidden])").length;
        var total = secs[sdx].querySelectorAll("[data-tags]").length;
        secs[sdx].hidden = total > 0 && live === 0;
        // "3 papers" over one visible entry reads as a bug
        var cnt = secs[sdx].querySelector(".count");
        if (cnt) {
          if (!cnt.hasAttribute("data-all")) cnt.setAttribute("data-all", cnt.textContent);
          cnt.textContent = any ? live + " papers" : cnt.getAttribute("data-all");
          cnt.hidden = any && live < 2;
        }
      }
      // ...and so does a whole section ("Journal articles") with no years left
      var blocks = document.querySelectorAll(".section .container > .pub-groups");
      for (var bdx = 0; bdx < blocks.length; bdx++) {
        var g = blocks[bdx];
        var alive = g.querySelectorAll("[data-tags]:not([hidden])").length;
        var owns = g.querySelectorAll("[data-tags]").length;
        var head = g.previousElementSibling;
        var dead = owns > 0 && alive === 0;
        g.hidden = dead;
        if (head && head.classList.contains("section-title")) head.hidden = dead;
      }

      for (var b = 0; b < btns.length; b++) {
        btns[b].setAttribute("aria-pressed", on[btns[b].getAttribute("data-filter")] ? "true" : "false");
      }
      if (clear) clear.hidden = !any;
      if (status) {
        status.textContent = any
          ? shown + " of " + items.length + " entries match the selected topics."
          : "Showing all " + items.length + " entries.";
      }

      if (push && window.history && history.replaceState) {
        var q = picked.length ? "?topic=" + picked.join(",") : location.pathname;
        history.replaceState(null, "", picked.length ? q : location.pathname);
      }
    }

    for (var b2 = 0; b2 < btns.length; b2++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var t = btn.getAttribute("data-filter");
          on[t] = !on[t];
          apply(true);
        });
      })(btns[b2]);
    }
    if (clear) {
      clear.addEventListener("click", function () {
        on = {};
        apply(true);
        btns[0].focus();
      });
    }

    // a chip on a paper is a shortcut to that topic
    var chips = document.querySelectorAll(".pub-tag[data-tag]");
    for (var c = 0; c < chips.length; c++) {
      (function (chip) {
        chip.addEventListener("click", function () {
          on = {};
          on[chip.getAttribute("data-tag")] = true;
          apply(true);
          bar.scrollIntoView({ block: "center", behavior: reduceMotion.matches ? "auto" : "smooth" });
        });
      })(chips[c]);
    }

    var q0 = /[?&]topic=([^&]+)/.exec(location.search);
    if (q0) {
      // Only topics that exist: ?topic=bogus used to hide every paper, and a
      // malformed escape threw before the filter was wired up at all.
      var known = {}, want = [];
      for (var kb = 0; kb < btns.length; kb++) known[btns[kb].getAttribute("data-filter")] = true;
      try { want = decodeURIComponent(q0[1]).split(","); } catch (err) { want = []; }
      for (var w = 0; w < want.length; w++) { if (known[want[w]]) on[want[w]] = true; }
    }
    apply(false);
  });

  /* ----------------------------------------------------- 6. HERO MEDIA
     A small carousel: the lab's key visual first, lab photographs after it.

     With more than one slide it cross-fades by itself (data-autoplay, in ms)
     - slowly, and it gets out of the way: it holds while the pointer or the
     keyboard focus is on it, stops for good the moment the visitor steers it
     (button, dot, arrow key or swipe), and never starts for a visitor who
     asked for reduced motion. With one slide there is nothing to advance and
     no controls are built.

     The controls are BUILT HERE rather than written in the markup, so that
     with scripting off the markup degrades to one picture and an empty bar
     that `:empty` collapses, instead of dead buttons.
  ---------------------------------------------------------------------- */
  guard("carousel", function () {
    var box = document.querySelector("[data-carousel]");
    if (!box) return;
    var slides = [].slice.call(box.querySelectorAll("[data-slide]"));
    if (!slides.length) return;
    var ui = box.querySelector("[data-carousel-ui]");
    var live = box.querySelector("[data-carousel-live]");
    var frame = box.querySelector("[data-carousel-frame]");
    var n = slides.length;
    var at = 0;
    var dots = [];
    var dragged = false;

    var link = box.querySelector("[data-hero-link]");
    if (link) {
      link.addEventListener("click", function (e) {
        if (dragged) { e.preventDefault(); dragged = false; }
      });
    }

    function label(i) { return "Image " + (i + 1) + " of " + n; }

    for (var k = 0; k < n; k++) {
      slides[k].setAttribute("role", "group");
      slides[k].setAttribute("aria-roledescription", "slide");
      slides[k].setAttribute("aria-label", label(k));
    }

    function show(i, moveFocus, quiet) {
      at = (i % n + n) % n;
      for (var s = 0; s < n; s++) {
        var on = s === at;
        slides[s].classList.toggle("is-current", on);
        // Opacity alone would leave every hidden slide's alt text in the
        // accessibility tree and any link inside it in the tab order.
        slides[s].setAttribute("aria-hidden", on ? "false" : "true");
        if ("inert" in slides[s]) slides[s].inert = !on;
      }
      for (var d = 0; d < dots.length; d++) {
        dots[d].setAttribute("aria-current", d === at ? "true" : "false");
      }
      // an automatic advance is not announced: a live region that speaks
      // every six seconds is noise
      if (live && !quiet) live.textContent = label(at);
      if (moveFocus && dots[at]) dots[at].focus();
    }

    /* ---- autoplay ---- */
    var every = parseInt(box.getAttribute("data-autoplay"), 10) || 0;
    var timer = null, holds = 0, steered = false;
    function play() {
      if (timer || steered || holds > 0 || n < 2 || !every) return;
      if (reduceMotion.matches || document.hidden) return;
      timer = setInterval(function () { show(at + 1, false, true); }, every);
    }
    function pause() { clearInterval(timer); timer = null; }
    function steer() { steered = true; pause(); }      // the visitor took over

    if (n > 1 && ui) {
      var svg = function (d) {
        return '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
               '<path d="' + d + '"/></svg>';
      };
      var arrow = function (dir, path, text) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "hero-arrow";
        b.setAttribute("aria-label", text);
        b.innerHTML = svg(path);
        b.addEventListener("click", function () { steer(); show(at + dir); });
        return b;
      };
      var prev = arrow(-1, "M7.5 2 3.5 6l4 4", "Previous image");
      var wrap = document.createElement("div");
      wrap.className = "hero-dots";
      for (var j = 0; j < n; j++) {
        (function (idx) {
          var dot = document.createElement("button");
          dot.type = "button";
          dot.className = "hero-dot";
          dot.setAttribute("aria-label", label(idx));
          dot.addEventListener("click", function () { steer(); show(idx); });
          wrap.appendChild(dot);
          dots.push(dot);
        })(j);
      }
      var next = arrow(1, "M4.5 2 8.5 6l-4 4", "Next image");
      ui.appendChild(prev); ui.appendChild(wrap); ui.appendChild(next);

      // Arrow keys, but only while the focus is actually inside the
      // carousel - binding them to the document would steal them from the
      // rest of the page.
      box.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") { e.preventDefault(); steer(); show(at - 1, true); }
        else if (e.key === "ArrowRight") { e.preventDefault(); steer(); show(at + 1, true); }
      });

      // Drag / swipe. Pointer events cover mouse and touch alike; the frame
      // sets `touch-action: pan-y` so a vertical swipe still scrolls.
      if (frame && window.PointerEvent) {
        var x0 = null, held = false;
        frame.addEventListener("pointerdown", function (e) {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          x0 = e.clientX;
          held = false;
          // A new gesture starts clean. Without this the flag set by a swipe
          // (which produces no click on touch) lingered and cancelled the
          // visitor's NEXT tap on the picture.
          dragged = false;
        });
        /* Capture only once the pointer has actually travelled, never on
           pointerdown. While a pointer is captured the click is dispatched at
           the CAPTURE TARGET, so capturing up front sent every plain click to
           the frame and the gallery link underneath never saw one. Deferring
           it keeps the drag working - a drag is the only time the pointer can
           leave the frame before release - without eating the click. */
        frame.addEventListener("pointermove", function (e) {
          if (x0 === null || held) return;
          if (Math.abs(e.clientX - x0) > 6) {
            held = true;
            if (frame.setPointerCapture) {
              try { frame.setPointerCapture(e.pointerId); } catch (err) {}
            }
          }
        });
        frame.addEventListener("pointerup", function (e) {
          if (x0 === null) return;
          var dx = e.clientX - x0;
          x0 = null;
          // A drag across the picture is a swipe, not a click on the gallery
          // link underneath it. Anything past a few pixels suppresses the
          // navigation that would otherwise fire on pointerup.
          dragged = Math.abs(dx) > 6;
          if (Math.abs(dx) > 40) { steer(); show(at + (dx < 0 ? 1 : -1)); }
        });
        frame.addEventListener("pointercancel", function () { x0 = null; held = false; });
      }
    }

    show(0, false, true);

    if (n > 1 && every) {
      var hold = function () { holds++; pause(); };
      var release = function () { holds = Math.max(0, holds - 1); play(); };
      box.addEventListener("mouseenter", hold);
      box.addEventListener("mouseleave", release);
      box.addEventListener("focusin", hold);
      box.addEventListener("focusout", release);
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) pause(); else play();
      });
      var onRMc = function () { if (reduceMotion.matches) pause(); else play(); };
      if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onRMc);
      play();
    }
  });

  /* -------------------------------------------------------- 7. TEASERS
     The picture beside each paper. Two kinds, one slot:

       frames   1-4 images that cross-fade (markup: several .teaser-frame)
       compare  two images, or one side-by-side video, behind a divider the
                visitor drags (markup: data-compare, .cmp-a = left, .cmp-b =
                right, optional data-video whose LEFT half is a, RIGHT half b)

     Only one teaser moves at a time - the one under the pointer, otherwise
     the one nearest the middle of the window - and none of them move for a
     visitor who asked for reduced motion. Every teaser has an enlarge button
     (bottom right) that opens it in a lightbox, where the frames are stepped
     by hand; the picture itself is not a click target.

     The markup is complete without this: frame 1 shows, a compare rests at
     50/50. Everything below is added by script so nothing dead ships.
  ---------------------------------------------------------------------- */
  guard("teasers", function () {
    var nodes = [].slice.call(document.querySelectorAll("[data-teaser]"));
    if (!nodes.length) return;

    var FADE = 450, FIRST = 700, HOLD = 2100;
    var list = [], active = null, hovered = null, lightboxOpen = false;
    var paused = false;
    try { paused = localStorage.getItem("figures") === "paused"; } catch (e) { /* private mode */ }

    function icon(d, box) {
      return '<svg viewBox="0 0 ' + (box || 24) + " " + (box || 24) +
             '" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
    }

    /* ---------- frames ---------- */
    function showFrame(t, i) {
      var n = t.frames.length;
      i = (i % n + n) % n;
      var prev = t.frames[t.at], next = t.frames[i];
      for (var k = 0; k < n; k++) t.frames[k].classList.remove("is-prev");
      if (prev !== next) {
        prev.classList.remove("is-current");
        prev.classList.add("is-prev");
        clearTimeout(t.prevTimer);
        t.prevTimer = setTimeout(function () { prev.classList.remove("is-prev"); }, FADE + 60);
      }
      next.classList.add("is-current");
      for (var a = 0; a < n; a++) t.frames[a].setAttribute("aria-hidden", a === i ? "false" : "true");
      for (var p = 0; p < t.pips.length; p++) t.pips[p].classList.toggle("is-on", p === i);
      t.at = i;
      if (t.onchange) t.onchange(i);
    }
    /* Only frame 1 of each teaser is in the markup as a real image; the rest
       carry data-src / data-srcset and are fetched the first time the teaser
       becomes the active one (or is opened large). Nine papers used to cost
       twenty-eight full-size frames before anyone had scrolled. */
    function hydrate(el, big) {
      var imgs = el.querySelectorAll("img.teaser-frame");
      for (var i = 0; i < imgs.length; i++) {
        var im = imgs[i];
        if (big) {
          im.removeAttribute("loading");
          im.setAttribute("sizes", "(min-width: 60rem) 60rem, 100vw");
        }
        var ss = im.getAttribute("data-srcset"), src = im.getAttribute("data-src");
        if (ss) { im.setAttribute("srcset", ss); im.removeAttribute("data-srcset"); }
        if (src) { im.setAttribute("src", src); im.removeAttribute("data-src"); }
      }
    }
    function playFrames(t) {
      if (t.timer || t.manual || t.frames.length < 2 || reduceMotion.matches) return;
      if (!t.hydrated) { hydrate(t.el, false); t.hydrated = true; }
      var tick = function () {
        // never fade to a frame that has not arrived yet: hold and look again
        var next = t.frames[(t.at + 1) % t.frames.length];
        if (!next.complete || !next.naturalWidth) { t.timer = setTimeout(tick, 250); return; }
        showFrame(t, t.at + 1);
        t.timer = setTimeout(tick, HOLD);
      };
      t.timer = setTimeout(tick, FIRST);
    }
    function stopFrames(t, rewind) {
      clearTimeout(t.timer); t.timer = null;
      if (rewind && t.at !== 0) showFrame(t, 0);
    }

    /* ---------- compare ---------- */
    function setPos(t, p) {
      p = Math.max(0, Math.min(100, p));
      t.pos = p;
      t.el.style.setProperty("--pos", p + "%");
      if (t.range) { t.range.value = String(Math.round(p)); }
      drawVideo(t);
    }
    function sizeCanvas(t) {
      if (!t.canvas) return;
      var r = t.el.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (t.canvas.width !== w || t.canvas.height !== h) { t.canvas.width = w; t.canvas.height = h; }
    }
    function drawVideo(t) {
      if (!t.live) return;
      var v = t.video, c = t.canvas, ctx = t.ctx;
      var vw = v.videoWidth / 2, vh = v.videoHeight;
      if (!vw || !vh) return;
      var cw = c.width, ch = c.height;
      var x = Math.round(cw * t.pos / 100);
      // right-hand stream everywhere, then the left-hand stream over [0, x)
      ctx.drawImage(v, vw, 0, vw, vh, 0, 0, cw, ch);
      if (x > 0) ctx.drawImage(v, 0, 0, vw * x / cw, vh, 0, 0, x, ch);
    }
    function startVideo(t) {
      if (!t.src || reduceMotion.matches) return;
      if (!t.video) {
        var v = document.createElement("video");
        v.muted = true; v.loop = true; v.playsInline = true;
        v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
        v.preload = "auto"; v.src = t.src;
        // Kept in the tree but out of sight: some browsers stop decoding a
        // detached or display:none video, and the canvas would freeze.
        v.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;pointer-events:none";
        v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
        var c = document.createElement("canvas");
        c.className = "cmp-canvas";
        c.setAttribute("aria-hidden", "true");
        t.el.appendChild(v); t.el.insertBefore(c, t.range);
        t.video = v; t.canvas = c; t.ctx = c.getContext("2d");
        var loop = function () {
          if (!t.playing) return;
          drawVideo(t);
          if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop);
          else window.requestAnimationFrame(loop);
        };
        v.addEventListener("playing", function () {
          sizeCanvas(t);
          t.live = true; t.playing = true;
          c.classList.add("is-live");
          loop();
        });
        v.addEventListener("pause", function () { t.playing = false; });
        v.addEventListener("error", function () { t.src = null; });
      }
      var pr = t.video.play();
      if (pr && pr.catch) pr.catch(function () { /* autoplay refused: the stills stay */ });
    }
    function stopVideo(t) { if (t.video) t.video.pause(); }

    /* ---------- one teaser ---------- */
    function setup(el, big) {
      var t = {
        el: el, big: !!big, at: 0, pips: [], timer: null, pos: 50,
        compare: el.hasAttribute("data-compare"),
        frames: [].slice.call(el.querySelectorAll(".teaser-frame")),
        src: el.getAttribute("data-video"),
        title: el.getAttribute("data-title") || ""
      };
      if (!t.frames.length) return null;

      if (t.compare) {
        el.classList.add("teaser--compare");
        var range = document.createElement("input");
        range.type = "range"; range.min = "0"; range.max = "100"; range.step = "1"; range.value = "50";
        range.className = "cmp-range";
        range.setAttribute("aria-label", el.getAttribute("data-compare-label") ||
          "Position of the divider between the two results");
        var handle = document.createElement("span");
        handle.className = "cmp-handle"; handle.setAttribute("aria-hidden", "true");
        el.appendChild(range); el.appendChild(handle);
        t.range = range;
        range.addEventListener("input", function () { setPos(t, parseFloat(range.value)); });

        if (window.PointerEvent) {
          var dragging = false;
          var move = function (e) {
            var r = el.getBoundingClientRect();
            setPos(t, (e.clientX - r.left) / r.width * 100);
          };
          var px = 0, py = 0, armed = false;
          var grab = function (e) {
            dragging = true;
            try { el.setPointerCapture(e.pointerId); } catch (err) {}
            move(e);
          };
          el.addEventListener("pointerdown", function (e) {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            if (e.target.closest && e.target.closest(".teaser-zoom")) return;
            px = e.clientX; py = e.clientY; armed = true;
            // A mouse press is unambiguous. A finger may be starting a page
            // scroll, so it has to travel sideways first.
            if (e.pointerType === "mouse") grab(e);
          });
          el.addEventListener("pointermove", function (e) {
            if (dragging) { move(e); return; }
            if (!armed) return;
            var dx = Math.abs(e.clientX - px), dy = Math.abs(e.clientY - py);
            if (dx > 6 && dx > dy) grab(e);
            else if (dy > 10) armed = false;          // it is a scroll: stand down
          });
          var end = function () { dragging = false; armed = false; };
          el.addEventListener("pointerup", end);
          el.addEventListener("pointercancel", end);
        }
        setPos(t, 50);
      } else {
        for (var k = 0; k < t.frames.length; k++) {
          t.frames[k].classList.toggle("is-current", k === 0);
          t.frames[k].setAttribute("aria-hidden", k === 0 ? "false" : "true");
        }
        if (t.frames.length > 1 && !big) {
          var pips = document.createElement("span");
          pips.className = "teaser-pips"; pips.setAttribute("aria-hidden", "true");
          for (var j = 0; j < t.frames.length; j++) {
            var pip = document.createElement("span");
            pip.className = "teaser-pip" + (j === 0 ? " is-on" : "");
            pips.appendChild(pip); t.pips.push(pip);
          }
          el.appendChild(pips);
        }
      }
      return t;
    }
    function activate(t) {
      if (!t.compare) { playFrames(t); return; }
      // scrolling past is not a request for 1.7 MB of video
      clearTimeout(t.dwell);
      t.dwell = setTimeout(function () { startVideo(t); }, t.big ? 0 : 600);
    }
    function deactivate(t) {
      if (t.compare) { clearTimeout(t.dwell); stopVideo(t); } else { t.manual = false; stopFrames(t, true); }
    }

    /* ---------- which one moves ---------- */
    function setActive(t) {
      if (lightboxOpen) t = null;
      if (active === t) return;
      if (active) deactivate(active);
      active = t;
      if (t) activate(t);
    }
    function pick() {
      if (paused || document.hidden) { setActive(null); return; }
      if (hovered) { setActive(hovered); return; }
      var best = null, bestD = Infinity, vh = window.innerHeight, mid = vh / 2;
      for (var i = 0; i < list.length; i++) {
        var r = list[i].el.getBoundingClientRect();
        if (!r.height || r.bottom <= 0 || r.top >= vh) continue;
        var vis = (Math.min(r.bottom, vh) - Math.max(r.top, 0)) / r.height;
        if (vis < 0.8) continue;
        var d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestD) { bestD = d; best = list[i]; }
      }
      setActive(best);
    }
    var queued = false;
    function schedule() {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(function () { queued = false; pick(); });
    }

    /* ---------- lightbox ---------- */
    var dlg = null, stage, capEl, titleEl, navEl, countEl, bigT = null, openedAt = 0;
    function buildLightbox() {
      dlg = document.createElement("dialog");
      dlg.className = "lightbox";
      dlg.setAttribute("aria-label", "Figure viewer");
      dlg.innerHTML =
        '<div class="lightbox-inner"><div class="lightbox-panel">' +
          '<div class="lightbox-head"><p class="lightbox-title"></p>' +
            '<button class="lightbox-close" type="button" aria-label="Close">' +
              icon("M18 6 6 18M6 6l12 12") + "</button></div>" +
          '<div class="lightbox-stage"></div>' +
          '<div class="lightbox-foot"><p class="lightbox-cap" aria-live="polite"></p>' +
            '<div class="lightbox-nav">' +
              '<button class="lightbox-step" type="button" data-step="-1" aria-label="Previous frame">' +
                icon("M7.5 2 3.5 6l4 4", 12) + "</button>" +
              '<span class="lightbox-count"></span>' +
              '<button class="lightbox-step" type="button" data-step="1" aria-label="Next frame">' +
                icon("M4.5 2 8.5 6l-4 4", 12) + "</button>" +
            "</div></div>" +
        "</div></div>";
      document.body.appendChild(dlg);
      stage = dlg.querySelector(".lightbox-stage");
      capEl = dlg.querySelector(".lightbox-cap");
      titleEl = dlg.querySelector(".lightbox-title");
      navEl = dlg.querySelector(".lightbox-nav");
      countEl = dlg.querySelector(".lightbox-count");

      dlg.querySelector(".lightbox-close").addEventListener("click", function () { dlg.close(); });
      // a click on the dimmed area, but not one that started on the picture
      dlg.querySelector(".lightbox-inner").addEventListener("click", function (e) {
        if (e.target === e.currentTarget && Date.now() - openedAt > 450) dlg.close();
      });
      var steps = dlg.querySelectorAll("[data-step]");
      for (var i = 0; i < steps.length; i++) {
        (function (b) {
          b.addEventListener("click", function () {
            if (bigT && !bigT.compare) showFrame(bigT, bigT.at + parseInt(b.getAttribute("data-step"), 10));
          });
        })(steps[i]);
      }
      dlg.addEventListener("keydown", function (e) {
        if (!bigT || bigT.compare) return;
        if (e.key === "ArrowLeft") { e.preventDefault(); showFrame(bigT, bigT.at - 1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); showFrame(bigT, bigT.at + 1); }
      });
      dlg.addEventListener("close", function () {
        if (bigT) { deactivate(bigT); if (bigT.video) { bigT.video.removeAttribute("src"); bigT.video.load(); } }
        bigT = null;
        stage.innerHTML = "";
        root.style.overflow = "";
        lightboxOpen = false;
        schedule();
      });
    }
    function openLightbox(t) {
      if (!window.HTMLDialogElement) {             // very old browser: just open the picture
        window.open(t.frames[t.at].currentSrc || t.frames[t.at].src, "_blank", "noopener");
        return;
      }
      if (!dlg) buildLightbox();
      var el = document.createElement("div");
      el.className = "teaser";
      var attrs = ["data-compare", "data-video", "data-title", "data-caption", "data-compare-label"];
      for (var a = 0; a < attrs.length; a++) {
        if (t.el.hasAttribute(attrs[a])) el.setAttribute(attrs[a], t.el.getAttribute(attrs[a]));
      }
      el.innerHTML = t.html;
      hydrate(el, true);                         // every frame, at the large size
      stage.innerHTML = "";
      stage.appendChild(el);
      bigT = setup(el, true);
      titleEl.textContent = t.title;

      var n = bigT.frames.length;
      var cap = function (i) {
        var f = bigT.frames[i];
        capEl.textContent = bigT.compare
          ? (t.el.getAttribute("data-caption") || "")
          : (f.getAttribute("data-caption") || f.getAttribute("alt") || "");
        countEl.textContent = (i + 1) + " / " + n;
      };
      navEl.hidden = bigT.compare || n < 2;
      bigT.onchange = cap;
      cap(0);
      if (!bigT.compare && t.at) showFrame(bigT, t.at);

      lightboxOpen = true;
      openedAt = Date.now();
      setActive(null);
      root.style.overflow = "hidden";
      dlg.showModal();
      if (bigT.compare) activate(bigT);
    }

    /* ---------- wire up the page ---------- */
    for (var i = 0; i < nodes.length; i++) {
      (function (el) {
        var html = el.innerHTML;                 // pristine, for the lightbox copy
        var t = setup(el, false);
        if (!t) return;
        t.html = html;
        list.push(t);

        var zoom = document.createElement("button");
        zoom.type = "button"; zoom.className = "teaser-zoom";
        zoom.setAttribute("aria-label", "Enlarge the figure" + (t.title ? ": " + t.title : ""));
        zoom.innerHTML = icon("M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7");
        zoom.addEventListener("click", function (e) { e.stopPropagation(); openLightbox(t); });
        el.appendChild(zoom);

        /* Previous / next, for stepping by hand: small, translucent, and only
           there while the pointer is over the picture (always, faintly, on a
           touch screen). Stepping takes the teaser out of autoplay until the
           pointer leaves. They are a pointer convenience, so they stay out of
           the tab order - the keyboard path is the enlarge button, where the
           arrow keys step the frames. */
        if (!t.compare && t.frames.length > 1) {
          var nav = function (dir, path, cls) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "teaser-nav " + cls;
            b.tabIndex = -1; b.setAttribute("aria-hidden", "true");
            b.innerHTML = icon(path, 12);
            b.addEventListener("click", function (e) {
              e.stopPropagation();                       // not a request to enlarge
              if (!t.hydrated) { hydrate(t.el, false); t.hydrated = true; }
              t.manual = true;
              stopFrames(t, false);
              showFrame(t, t.at + dir);
            });
            el.appendChild(b);
          };
          nav(-1, "M7.5 2 3.5 6l4 4", "teaser-nav--prev");
          nav(1, "M4.5 2 8.5 6l-4 4", "teaser-nav--next");
        }

        var row = el.closest ? (el.closest("li") || el) : el;
        row.addEventListener("mouseenter", function () { hovered = t; schedule(); });
        row.addEventListener("mouseleave", function () { if (hovered === t) hovered = null; schedule(); });
      })(nodes[i]);
    }

    /* Anything that moves by itself for more than five seconds needs a way to
       stop it. One switch for the whole page, beside the topic filter, and it
       is remembered. It is built here, so it exists only when something on
       the page can actually move. */
    var bar = document.querySelector("[data-pub-filter]");
    var moving = false;
    for (var m = 0; m < list.length; m++) {
      if (list[m].compare ? !!list[m].src : list[m].frames.length > 1) moving = true;
    }
    if (bar && moving && !reduceMotion.matches) {
      var sw = document.createElement("button");
      sw.type = "button"; sw.className = "pub-motion";
      var paint = function () {
        sw.innerHTML = paused
          ? '<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M2 1l7 4-7 4z"/></svg>Play figures'
          : '<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M2 1h2v8H2zM6 1h2v8H6z"/></svg>Pause figures';
      };
      sw.addEventListener("click", function () {
        paused = !paused;
        try { localStorage.setItem("figures", paused ? "paused" : "playing"); } catch (e) {}
        paint(); schedule();
      });
      paint();
      bar.appendChild(sw);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", function () {
      for (var k = 0; k < list.length; k++) { sizeCanvas(list[k]); drawVideo(list[k]); }
      if (bigT) { sizeCanvas(bigT); drawVideo(bigT); }
      schedule();
    });
    document.addEventListener("visibilitychange", schedule);
    var onRM = function () { if (reduceMotion.matches) { setActive(null); } else schedule(); };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onRM);
    schedule();
  });

  /* ------------------------------------------------- 7b. PROJECT THUMBNAIL
     The research project's thumbnail builds itself up - real, sim, real, then
     the loop - when it scrolls into view, and again when the card is hovered
     or focused. The animation itself is CSS inside the SVG, switched on by
     .is-playing; this only decides WHEN. It runs once per trigger and is over
     in under five seconds, so it needs no pause control. Without this script,
     or with reduced motion, the thumbnail is simply the finished picture.
  ---------------------------------------------------------------------- */
  guard("thumbplay", function () {
    var thumbs = [].slice.call(document.querySelectorAll(".project-thumb"));
    if (!thumbs.length || reduceMotion.matches) return;

    function play(el) {
      el.classList.remove("is-playing");
      void el.getBoundingClientRect();           // restart: the class has to be seen to go
      el.classList.add("is-playing");
      el._played = Date.now();
    }
    for (var i = 0; i < thumbs.length; i++) {
      (function (el) {
        var card = el.closest ? (el.closest(".project") || el) : el;
        var again = function () { if (Date.now() - (el._played || 0) > 5200) play(el); };
        card.addEventListener("mouseenter", again);
        card.addEventListener("focusin", again);
      })(thumbs[i]);
    }
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) play(entries[k].target);
        else entries[k].target.classList.remove("is-playing");     // so it plays again next time
      }
    }, { threshold: 0.45 });
    for (var n = 0; n < thumbs.length; n++) io.observe(thumbs[n]);
  });

  /* ------------------------------------------------- 8. PANNING FIGURES
     Below its floor width a schematic pans sideways inside .fig-scroll. A
     box that scrolls has to be reachable from the keyboard; a box that does
     not scroll must not be a tab stop that does nothing. So the tab stop
     follows whether the box can actually pan, and is re-checked on resize.
  ---------------------------------------------------------------------- */
  guard("figscroll", function () {
    var boxes = [].slice.call(document.querySelectorAll(".fig-scroll"));
    if (!boxes.length) return;
    // data-pan says which edges still hide something, and CSS fades those
    // edges - the only hint a phone gives that the drawing continues.
    function edges(b) {
      var max = b.scrollWidth - b.clientWidth;
      if (max <= 1) { b.removeAttribute("data-pan"); return; }
      var x = b.scrollLeft;
      b.setAttribute("data-pan", x <= 1 ? "start" : (x >= max - 1 ? "end" : "middle"));
    }
    function sync() {
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        if (b.scrollWidth > b.clientWidth + 1) {
          b.setAttribute("tabindex", "0");
          b.setAttribute("role", "group");
          b.setAttribute("aria-label", "Figure, scrolls sideways");
        } else {
          b.removeAttribute("tabindex");
          b.removeAttribute("role");
          b.removeAttribute("aria-label");
        }
        edges(b);
      }
    }
    sync();
    for (var k = 0; k < boxes.length; k++) {
      (function (b) { b.addEventListener("scroll", function () { edges(b); }, { passive: true }); })(boxes[k]);
    }
    window.addEventListener("resize", sync);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
  });

  /* ------------------------------------------------- 9. NEWS ROW
     On a screen too narrow for four tiles the home page's news row scrolls
     sideways. Its scrollbar is replaced by previous / next buttons over the
     ends of the row - each shown only while there is something that way -
     and the hidden end fades (CSS). Swiping still works.
  ---------------------------------------------------------------------- */
  // a pause chosen on the publications page holds every looping picture
  try { if (localStorage.getItem("figures") === "paused") root.classList.add("motion-paused"); } catch (e) {}

  /* News thumbnails with a second picture (a lab photograph behind a logo):
     the picture fades in when the pointer arrives, the two take turns while
     it stays (the publication teasers' rhythm), and the logo fades back when
     it leaves. A touch screen has no pointer to wait for, so there they take
     turns while the item is in view. Reduced motion, or a pause chosen on the
     publications page: the photograph shows under the pointer, without the
     turns. */
  guard("newsswap", function () {
    var thumbs = [].slice.call(document.querySelectorAll(".news-thumb--swap"));
    if (!thumbs.length) return;
    var still = reduceMotion.matches || root.classList.contains("motion-paused");
    var pointer = window.matchMedia("(hover: hover)").matches;
    thumbs.forEach(function (t) {
      var timer = null;
      function start(now) {
        if (now) t.classList.add("is-alt");
        if (!still && !timer) timer = setInterval(function () { t.classList.toggle("is-alt"); }, 2400);
      }
      function stop() { clearInterval(timer); timer = null; t.classList.remove("is-alt"); }
      if (pointer) {
        var card = t.closest ? (t.closest(".news-card") || t) : t;
        card.addEventListener("mouseenter", function () { start(true); });
        card.addEventListener("mouseleave", stop);
        t.addEventListener("focus", function () { start(true); });
        t.addEventListener("blur", stop);
      } else if (!still && "IntersectionObserver" in window) {
        new IntersectionObserver(function (es) {
          for (var i = 0; i < es.length; i++) { if (es[i].isIntersecting) start(false); else stop(); }
        }, { threshold: 0.6 }).observe(t);
      }
    });
  });

  guard("newsrow", function () {
    var row = document.querySelector(".news-tiles");
    if (!row) return;
    var rail = document.createElement("div");
    rail.className = "news-rail";
    row.parentNode.insertBefore(rail, row);
    rail.appendChild(row);
    row.classList.add("is-stepped");

    function step(dir) {
      var tile = row.querySelector("li");
      var gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      var by = tile ? tile.getBoundingClientRect().width + gap : row.clientWidth * 0.8;
      row.scrollBy({ left: dir * by, behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
    function button(dir, path, label) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "news-step news-step--" + (dir < 0 ? "prev" : "next");
      b.setAttribute("aria-label", label);
      b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="' + path + '"/></svg>';
      b.hidden = true;
      b.addEventListener("click", function () { step(dir); });
      rail.appendChild(b);
      return b;
    }
    var prev = button(-1, "M7.5 2 3.5 6l4 4", "Earlier news");
    var next = button(1, "M4.5 2 8.5 6l-4 4", "More news");

    function update() {
      var max = row.scrollWidth - row.clientWidth;
      var x = row.scrollLeft;
      prev.hidden = !(max > 2 && x > 2);
      next.hidden = !(max > 2 && x < max - 2);
      rail.classList.toggle("more-left", !prev.hidden);
      rail.classList.toggle("more-right", !next.hidden);
      // centre the buttons on the thumbnails, wherever the type puts them
      var th = row.querySelector(".news-thumb");
      if (th) {
        var r = th.getBoundingClientRect(), base = rail.getBoundingClientRect();
        rail.style.setProperty("--step-y", Math.round(r.top - base.top + r.height / 2) + "px");
      }
    }
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("load", update);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
    update();
  });

  /* ------------------------------------------------- 10. GALLERY
     A gallery card is a link to its cover photograph, so it works with no
     script at all. Here the click opens a viewer instead: every photograph
     of that event (the list is in data-gallery), stepped with the buttons,
     the arrow keys or a swipe. It reuses the .lightbox styles of the
     publication figures, with one <img> in the stage.
  ---------------------------------------------------------------------- */
  guard("gallery", function () {
    var links = [].slice.call(document.querySelectorAll("[data-gallery]"));
    if (!links.length || !window.HTMLDialogElement) return;
    var dlg = null, img, titleEl, capEl, countEl, navEl;
    var set = [], at = 0, opener = null, openedAt = 0, note = "";

    function icon(d, box) {
      return '<svg viewBox="0 0 ' + (box || 24) + " " + (box || 24) +
             '" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
    }
    // the 960 px copy when the photo will show that small (a phone, a tall portrait), else 1600 px;
    // the width is the panel's, as the stylesheet sets it (.lightbox--photo .lightbox-panel)
    function load(el, ph) {
      if (ph.s960) {
        var w = Math.min(68 * 16, window.innerWidth - 32, (window.innerHeight - 12 * 16) * ph.w / ph.h);
        el.sizes = Math.max(1, Math.round(w)) + "px";
        el.srcset = ph.s960 + " 960w, " + ph.src + " 1600w";
      }
      el.src = ph.src;
    }
    function show(i) {
      at = (i + set.length) % set.length;
      var ph = set[at];
      img.removeAttribute("srcset");             // drop the old picture at once, not when the new one lands
      img.removeAttribute("src");
      img.width = ph.w; img.height = ph.h;
      dlg.style.setProperty("--ar", (ph.w / ph.h).toFixed(4));   // the panel takes the photo's width
      img.alt = ph.alt || "";
      load(img, ph);
      capEl.textContent = ph.cap || note;        // a photo's own caption, else the event's note
      countEl.textContent = (at + 1) + " / " + set.length;
      if (set.length > 1) load(new Image(), set[(at + 1) % set.length]);
    }
    function build() {
      dlg = document.createElement("dialog");
      dlg.className = "lightbox lightbox--photo";
      dlg.setAttribute("aria-label", "Photo viewer");
      dlg.innerHTML =
        '<div class="lightbox-inner"><div class="lightbox-panel">' +
          '<div class="lightbox-head"><p class="lightbox-title"></p>' +
            '<button class="lightbox-close" type="button" aria-label="Close">' +
              icon("M18 6 6 18M6 6l12 12") + "</button></div>" +
          '<div class="lightbox-stage"><img class="lightbox-photo" alt="" decoding="async"></div>' +
          '<div class="lightbox-foot"><p class="lightbox-cap" aria-live="polite"></p>' +
            '<div class="lightbox-nav">' +
              '<button class="lightbox-step" type="button" data-step="-1" aria-label="Previous photo">' +
                icon("M7.5 2 3.5 6l4 4", 12) + "</button>" +
              '<span class="lightbox-count"></span>' +
              '<button class="lightbox-step" type="button" data-step="1" aria-label="Next photo">' +
                icon("M4.5 2 8.5 6l-4 4", 12) + "</button>" +
            "</div></div>" +
        "</div></div>";
      document.body.appendChild(dlg);
      img = dlg.querySelector(".lightbox-photo");
      titleEl = dlg.querySelector(".lightbox-title");
      capEl = dlg.querySelector(".lightbox-cap");
      countEl = dlg.querySelector(".lightbox-count");
      navEl = dlg.querySelector(".lightbox-nav");

      dlg.querySelector(".lightbox-close").addEventListener("click", function () { dlg.close(); });
      dlg.querySelector(".lightbox-inner").addEventListener("click", function (e) {
        if (e.target === e.currentTarget && Date.now() - openedAt > 450) dlg.close();
      });
      var steps = dlg.querySelectorAll("[data-step]");
      for (var i = 0; i < steps.length; i++) {
        (function (b) {
          b.addEventListener("click", function () { show(at + parseInt(b.getAttribute("data-step"), 10)); });
        })(steps[i]);
      }
      dlg.addEventListener("keydown", function (e) {
        if (set.length < 2) return;
        if (e.key === "ArrowLeft") { e.preventDefault(); show(at - 1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); show(at + 1); }
      });
      // a sideways swipe on the picture steps; a vertical one is left to the page
      var stage = dlg.querySelector(".lightbox-stage"), x0 = null, y0 = 0;
      stage.addEventListener("pointerdown", function (e) { x0 = e.clientX; y0 = e.clientY; });
      stage.addEventListener("pointerup", function (e) {
        if (x0 === null || set.length < 2) { x0 = null; return; }
        var dx = e.clientX - x0, dy = e.clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) show(at + (dx < 0 ? 1 : -1));
      });
      stage.addEventListener("pointercancel", function () { x0 = null; });
      dlg.addEventListener("close", function () {
        root.style.overflow = "";
        img.removeAttribute("src");
        if (opener && opener.focus) opener.focus();
        opener = null;
      });
    }
    for (var k = 0; k < links.length; k++) {
      (function (a) {
        a.addEventListener("click", function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;   // a new tab stays a new tab
          var list;
          try { list = JSON.parse(a.getAttribute("data-gallery")); } catch (err) { return; }
          if (!list || !list.length) return;
          e.preventDefault();
          if (!dlg) build();
          set = list; opener = a;
          note = a.getAttribute("data-note") || "";
          titleEl.textContent = a.getAttribute("data-title") || (a.firstChild ? a.firstChild.textContent : a.textContent);
          var date = a.getAttribute("data-date");
          if (date) { var s = document.createElement("small"); s.textContent = date; titleEl.appendChild(s); }
          navEl.hidden = set.length < 2;
          show(0);
          openedAt = Date.now();
          root.style.overflow = "hidden";
          dlg.showModal();
        });
      })(links[k]);
    }
  });

  /* ------------------------------------------------- 11. VISITOR MAP (easter egg)
     A faint globe in the footer's copyright line opens a MapMyVisitors world
     map. The widget script loads on every page, after the page has finished
     loading, because loading it is what counts the visit; the map itself stays
     folded away until someone presses the globe.
     KEY is the d=... value from the widget code mapmyvisitors.com gives the
     account. While it is empty the globe stays hidden and nothing loads. */
  guard("visitors", function () {
    var KEY = "meJb9_lTK2aChHpTHrAO2LENwxxxt0TpWexCf0on7uY";
    var W = 650;                                   // the widget's own width, in px
    var COLOURS = "cl=245a76&co=002331&cmo=5ec1c3&cmn=ffffff&ct=c9d6dd";   // land, sea, older dots, new dots, text
    var STATS = "https://mapmyvisitors.com/web/1c9xx";   // the account's public statistics page
    var btn = document.querySelector("[data-visitors-toggle]");
    var panel = document.getElementById("visitors");
    if (!KEY || !btn || !panel) return;
    var frame = panel.querySelector(".visitors-map");
    var slot = panel.querySelector(".visitors-map-scale");
    btn.hidden = false;

    function load() {
      if (document.getElementById("mapmyvisitors")) return;
      var s = document.createElement("script");
      s.id = "mapmyvisitors";                      // the widget looks itself up by this id
      s.async = true;
      s.src = "https://mapmyvisitors.com/map.js?w=" + W + "&t=t&d=" + encodeURIComponent(KEY) + "&" + COLOURS;
      slot.appendChild(s);                         // and draws the map right after the tag
    }
    function later() { setTimeout(load, 1000); }
    if (document.readyState === "complete") later(); else window.addEventListener("load", later);

    // The widget wraps the map in a link to mapmyvisitors.com's front page; point it
    // at the statistics page instead, in a new tab. Done again at click time (capture
    // runs before the link follows its href) in case the widget rewrites it.
    function retarget() {
      var a = slot.querySelector("#mapmyvisitors-widget");
      if (!a) return;
      a.href = STATS; a.target = "_blank"; a.rel = "noopener noreferrer";
    }
    frame.addEventListener("click", retarget, true);

    function fit() {
      retarget();
      var s = Math.min(1, frame.clientWidth / W);
      slot.style.transform = s < 1 ? "scale(" + s + ")" : "";
      var h = slot.offsetHeight;
      frame.style.height = h > 40 ? Math.round(h * s) + "px" : "";   // until the map arrives, CSS keeps its 2.04 shape
      frame.style.aspectRatio = h > 40 ? "auto" : "";
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(slot);
    window.addEventListener("resize", fit);

    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      panel.classList.toggle("is-open", open);
      if (!open) return;
      load();                                      // in case someone is quicker than the load event
      fit();
      var done = false;
      function reveal() {
        if (done) return; done = true;
        // the panel is the last thing on the page: scroll to the end, footer padding included
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduceMotion.matches ? "auto" : "smooth" });
      }
      panel.addEventListener("transitionend", reveal, { once: true });
      setTimeout(reveal, reduceMotion.matches ? 0 : 600);
    });
  });
})();
