// Compact controls, with native controls retained as a no-JavaScript fallback.
(function () {
  document.querySelectorAll(".lor-demo__video").forEach(function (clip) {
    var player = document.createElement("div");
    player.className = "lor-player";
    clip.parentNode.insertBefore(player, clip);
    player.appendChild(clip);
    var controls = document.createElement("div");
    controls.className = "lor-player__controls";
    controls.innerHTML = '<button type="button" class="lor-player__toggle" aria-label="Play video"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" fill="currentColor"/></svg></button><input class="lor-player__seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Video progress"><button type="button" class="lor-player__expand" aria-label="Enter fullscreen"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2H2v4m8-4h4v4M2 10v4h4m8-4v4h-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    player.appendChild(controls);
    clip.controls = false;
    var toggle = controls.querySelector(".lor-player__toggle");
    var seek = controls.querySelector("input");
    var expand = controls.querySelector(".lor-player__expand");
    function update() {
      toggle.setAttribute("aria-label", clip.paused ? "Play video" : "Pause video");
      toggle.innerHTML = clip.paused
        ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" fill="currentColor"/></svg>'
        : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2.5"/></svg>';
    }
    toggle.addEventListener("click", function () {
      if (clip.paused) { var p = clip.play(); if (p && p.catch) p.catch(function () {}); }
      else clip.pause();
    });
    clip.addEventListener("play", update);
    clip.addEventListener("pause", update);
    clip.addEventListener("timeupdate", function () {
      seek.value = clip.duration ? clip.currentTime / clip.duration * 100 : 0;
    });
    seek.addEventListener("input", function () {
      if (Number.isFinite(clip.duration)) clip.currentTime = seek.value / 100 * clip.duration;
    });
    expand.addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (player.requestFullscreen) player.requestFullscreen().catch(function () {});
      else if (clip.webkitEnterFullscreen) clip.webkitEnterFullscreen();
    });
    document.addEventListener("fullscreenchange", function () {
      expand.setAttribute("aria-label", document.fullscreenElement === player ? "Exit fullscreen" : "Enter fullscreen");
    });
    update();
  });
})();

// Each recording plays only while visible; explicit user pauses are respected.
(function () {
  var clips = document.querySelectorAll(".lor-demo__video");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  clips.forEach(function (clip) {
    var visible = false;
    var userPaused = false;
    clip.addEventListener("pause", function () {
      if (visible && !clip.ended) userPaused = true;
    });
    clip.addEventListener("play", function () { userPaused = false; });
    if (!("IntersectionObserver" in window)) return;
    var observer = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !userPaused && !reducedMotion.matches) {
        var playback = clip.play();
        if (playback && playback.catch) playback.catch(function () {});
      } else if (!visible) {
        clip.pause();
      }
    }, { threshold: 0.25 });
    observer.observe(clip);
  });
})();

// Scene keeps its natural height. When it reaches the viewport center the
// page scroll is frozen (overflow hidden, no position correction loops), and
// each swipe moves one pair. Past the last pair (or before the first, going
// up) the freeze lifts and the page scrolls on.
(function () {
  var story = document.querySelector(".lor-story");
  if (!story) return;
  var root = document.documentElement;
  var stage = story.querySelector(".lor-story__stage");
  var steps = Array.from(story.querySelectorAll(".lor-story__step"));
  var visuals = Array.from(story.querySelectorAll(".lor-story__visual"));
  var stacked = window.matchMedia("(max-width: 860px)");
  var last = steps.length - 1;
  var active = 0, held = false, rearmed = true, lastY = scrollY;
  var acc = 0, quietUntil = 0, dwellUntil = 0, locked = false, touchY = null;

  var tabs = Array.from(story.querySelectorAll(".lor-story__tab"));
  var dots = Array.from(story.querySelectorAll(".lor-story__dots i"));
  function render() {
    tabs.forEach(function (t, i) {
      t.classList.toggle("is-active", i === active);
      t.setAttribute("aria-selected", i === active ? "true" : "false");
    });
    dots.forEach(function (d, i) { d.classList.toggle("is-active", i === active); });
    [steps, visuals].forEach(function (items) {
      items.forEach(function (item, i) {
        var hidden = !stacked.matches && i !== active;
        item.classList.toggle("is-active", !hidden);
        item.inert = hidden;
        item.setAttribute("aria-hidden", hidden ? "true" : "false");
      });
    });
  }
  function centerY() {
    var r = stage.getBoundingClientRect();
    return Math.round(scrollY + r.top + r.height / 2 - innerHeight / 2);
  }
  function hold(c) {
    held = true; rearmed = false; acc = 0;
    window.scrollTo({ top: c, behavior: "instant" });
    root.classList.add("lor-hold");
    locked = true; dwellUntil = Date.now() + 300; quietUntil = 0;
  }
  function release() {
    held = false;
    root.classList.remove("lor-hold");
  }
  // Only wheel, touch and keyboard scrolling may be held. Dragging the
  // scrollbar (or jumping via links) passes straight through, so it can
  // never get stuck on this section in either direction.
  var lastInputAt = 0;
  function noteInput() { lastInputAt = Date.now(); }
  window.addEventListener("wheel", noteInput, { passive: true, capture: true });
  window.addEventListener("touchmove", noteInput, { passive: true, capture: true });
  window.addEventListener("keydown", noteInput, { capture: true });

  // Native scrolling until the scene's center crosses the viewport center.
  window.addEventListener("scroll", function () {
    var y = scrollY, dir = y - lastY;
    lastY = y;
    if (stacked.matches || held) return;
    var c = centerY();
    if (Date.now() - lastInputAt > 250) {
      // Scrollbar drag: no hold; show the pair that matches the position.
      var pass = y < c ? 0 : last;
      if (pass !== active) { active = pass; render(); }
      rearmed = Math.abs(y - c) > 60;
      return;
    }
    if (!rearmed) { if (Math.abs(y - c) > 60) rearmed = true; return; }
    if (dir > 0 && active < last && y >= c && y - dir < c) hold(c);
    else if (dir < 0 && active > 0 && y <= c && y - dir > c) hold(c);
    else if (Math.abs(y - c) > innerHeight) {
      // Far away (scrollbar, keyboard, anchors): show the matching end pair.
      var next = y < c ? 0 : last;
      if (next !== active) { active = next; render(); }
    }
  }, { passive: true });

  // While held, one gesture (a swipe and its momentum) moves one pair.
  function input(delta) {
    if (!held || !delta) return;
    var now = Date.now();
    // After a change, ignore the rest of that gesture (momentum) and give the
    // pair a minimum time on screen.
    if (locked) {
      // Continuous scrolling keeps advancing; each pair just gets a short dwell.
      if (now < dwellUntil) return;
      locked = false; acc = 0;
    }
    var flow = story.querySelector(".lor-flow");
    if (active === 0 && delta > 0 && flow && flow.dataset.done === "false") return;
    acc += delta;
    if (Math.abs(acc) < 40) return;
    var dir = acc > 0 ? 1 : -1;
    acc = 0;
    if ((dir > 0 && active === last) || (dir < 0 && active === 0)) { release(); return; }
    active += dir;
    render();
    locked = true; dwellUntil = now + 450;
  }
  window.addEventListener("wheel", function (e) {
    if (!held) return;
    e.preventDefault();
    input(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
  }, { passive: false });
  window.addEventListener("touchstart", function (e) { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (!held || touchY === null) return;
    e.preventDefault();
    var y = e.touches[0].clientY;
    input((touchY - y) * 2);
    touchY = y;
  }, { passive: false });
  window.addEventListener("keydown", function (e) {
    if (!held) return;
    var keys = { ArrowDown: 60, PageDown: 60, " ": 60, ArrowUp: -60, PageUp: -60 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    quietUntil = 0;
    if (Date.now() >= dwellUntil) locked = false;
    input(e.shiftKey && e.key === " " ? -60 : keys[e.key]);
  });
  window.addEventListener("resize", function () { if (stacked.matches) release(); render(); });
  // Tabs jump straight to a pair.
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      active = +t.dataset.go; acc = 0; locked = true; dwellUntil = Date.now() + 450;
      render();
    });
  });
  render();
})();

// Start the arrow reveal when the diagram enters the viewport; reset when it leaves.
(function () {
  var flow = document.querySelector(".lor-flow");
  if (!flow) return;
  if (!("IntersectionObserver" in window)) { flow.classList.add("is-in"); return; }
  var msgs = flow.querySelectorAll(".lor-flow__msg");
  var lastMsg = msgs[msgs.length - 1];
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  flow.dataset.done = reduced.matches ? "true" : "false";
  // The reveal restarts whenever the first pair is shown again.
  lastMsg.addEventListener("animationstart", function () { flow.dataset.done = "false"; });
  lastMsg.addEventListener("animationend", function () { flow.dataset.done = "true"; });
  new IntersectionObserver(function (entries) {
    flow.classList.toggle("is-in", entries[0].isIntersecting);
    if (!entries[0].isIntersecting && !reduced.matches) flow.dataset.done = "false";
  }, { threshold: 0.5 }).observe(flow);
})();

// On narrow screens, shrink the diagram as a whole (keeping its proportions)
// instead of squeezing its columns until labels and arrows collide.
(function () {
  var flow = document.querySelector(".lor-flow");
  if (!flow) return;
  var DESIGN = 520;
  function fit() {
    flow.style.width = flow.style.transform = flow.style.marginBottom = "";
    var avail = flow.parentElement.clientWidth;
    if (!avail || avail >= DESIGN) return;
    var scale = avail / DESIGN;
    flow.style.width = DESIGN + "px";
    flow.style.transformOrigin = "top left";
    flow.style.transform = "scale(" + scale + ")";
    flow.style.marginBottom = Math.round(flow.offsetHeight * (scale - 1)) + "px";
  }
  window.addEventListener("resize", fit);
  window.addEventListener("load", fit);
  fit();
})();

// Model picker: filter the snapshot list as you type.
(function () {
  var picker = document.querySelector(".lor-picker");
  if (!picker) return;
  var input = picker.querySelector(".lor-picker__input");
  var rows = Array.prototype.slice.call(picker.querySelectorAll(".lor-picker__row"));
  var empty = picker.querySelector(".lor-picker__empty");
  var divider = picker.querySelector(".lor-picker__divider");
  function filter() {
    var q = (input.value || "").trim().toLowerCase();
    var shown = 0;
    rows.forEach(function (row) {
      var hay = row.getAttribute("data-search") || "";
      var on = !q || hay.indexOf(q) !== -1;
      row.hidden = !on;
      if (on) shown++;
    });
    if (empty) empty.hidden = shown !== 0;
    // The divider separates the important models from the rest; show it only
    // when both sides have a visible row.
    if (divider) {
      var above = false, below = false, past = false;
      Array.prototype.forEach.call(divider.parentNode.children, function (el) {
        if (el === divider) { past = true; return; }
        if (!el.classList.contains("lor-picker__row") || el.hidden) return;
        if (past) below = true; else above = true;
      });
      divider.hidden = !(above && below);
    }
  }
  input.addEventListener("input", filter);
  filter();
})();
