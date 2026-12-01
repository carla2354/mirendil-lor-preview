// ── Introducing Fern: hero fern, model-card art, and data-driven figures ─────
// Data lives in the #fern-data JSON block in index.html. Figures: context (line
// chart, log x), RULER heatmap, benchmark comparison table; budget and RL small
// multiples are present but "hidden" in the data until they have numbers.
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('fern-data').textContent);
  // One version number drives every "Fern x.y" label on the page. "{next}" is the version after it.
  var VER = D.release.version, NEXT = (function (v) { var p = v.split('.'); p[p.length - 1] = String(+p[p.length - 1] + 1); return p.join('.'); })(VER);
  function V(s) { return String(s).replace(/\{v\}/g, VER).replace(/\{next\}/g, NEXT); }
  D.compare.models.forEach(function (m) { m.name = V(m.name); });
  D.ctx.series.forEach(function (s) { s.name = V(s.name); });
  document.querySelectorAll('[data-version]').forEach(function (n) { n.textContent = VER; });
  // A figure with "hidden": true is left off the page; the others are numbered in page order.
  var figN = 0;
  ['ctx', 'heat', 'budget', 'rl', 'compare'].forEach(function (k) { if (!D[k].hidden) D[k].num = 'Fig. ' + (++figN); });
  var NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // Text in [brackets] renders as a placeholder highlight, as in the post drafts.
  function inline(s) { return esc(s).replace(/\[[^\]]*\]/g, function (m) { return '<span class="tk">' + m + '</span>'; }); }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, attrs, s) { var t = el('text', attrs, parent); t.textContent = s; return t; }
  function ph(F, s) { return F.placeholder ? '[' + s + ']' : s; }

  // ---------- Tooltip ----------
  var tip = $('tip');
  function showTip(clientX, clientY, title, rows) {
    tip.textContent = '';
    var h = document.createElement('span'); h.className = 'tip__title'; h.textContent = title; tip.appendChild(h);
    rows.forEach(function (r) {
      var row = document.createElement('span'); row.className = 'tip__row';
      var n = document.createElement('span'); n.textContent = r[0];
      var v = document.createElement('b'); v.textContent = r[1];
      row.appendChild(n); row.appendChild(v); tip.appendChild(row);
    });
    tip.classList.add('is-on');
    var tw = tip.offsetWidth, th = tip.offsetHeight, vw = document.documentElement.clientWidth;
    var left = clientX + 14;
    if (left + tw > vw - 8) left = clientX - tw - 14;
    left = Math.max(8, left);
    tip.style.left = (window.scrollX + left) + 'px';
    tip.style.top = (window.scrollY + clientY - th - 12) + 'px';
  }
  function hideTip() { tip.classList.remove('is-on'); }

  // ---------- Figure shell ----------
  function figHead(F, extra) {
    return '<div class="fig__head"><span class="fig__num">' + esc(F.num) + '</span><p class="fig__title">' + inline(F.title) + '</p>' +
      (F.placeholder ? '<span class="chip">Placeholder data</span>' : '') + '</div>' +
      '<p class="fig__sub">' + inline(F.sub).replace('¹', '<sup class="fn"><a href="#fn1">1</a></sup>') + '</p>' + (extra || '');
  }
  function dataTable(head, rows) {
    var h = '<details class="fig__data"><summary>Data</summary><div class="data-scroll"><table class="data-table"><thead><tr>';
    head.forEach(function (c) { h += '<th>' + esc(c) + '</th>'; });
    h += '</tr></thead><tbody>';
    rows.forEach(function (r) { h += '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; });
    return h + '</tbody></table></div></details>';
  }

  // ---------- Line chart (one y-axis, optional log x) ----------
  function niceTicks(min, max, n) {
    var span = max - min, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var out = [];
    for (var v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(6)));
    return out;
  }

  function lineChart(host, C, hostW) {
    var W = Math.max(240, Math.round(hostW || host.getBoundingClientRect().width)), H = C.height;
    host.textContent = '';
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': C.label }, host);
    var yTicks = C.y.ticks;
    var yw = 0;
    yTicks.forEach(function (t) { var n = txt(svg, { x: 0, y: -40, 'class': 'ax' }, C.y.fmt(t)); yw = Math.max(yw, n.getComputedTextLength()); svg.removeChild(n); });
    var m = { l: Math.ceil(yw) + 10, r: C.right, t: C.top || 10, b: C.xTitle ? 44 : 26 };
    var pw = W - m.l - m.r, phh = H - m.t - m.b;
    function X(v) {
      if (C.x.log) return m.l + (Math.log2(v) - Math.log2(C.x.min)) / (Math.log2(C.x.max) - Math.log2(C.x.min)) * pw;
      return m.l + (v - C.x.min) / (C.x.max - C.x.min) * pw;
    }
    function Y(v) {
      if (C.y.log) return m.t + (1 - (Math.log(v) - Math.log(C.y.min)) / (Math.log(C.y.max) - Math.log(C.y.min))) * phh;
      return m.t + (1 - (v - C.y.min) / (C.y.max - C.y.min)) * phh;
    }

    yTicks.forEach(function (t) {
      var y = Math.round(Y(t)) + 0.5;
      if (Math.abs(t - C.y.min) > 1e-9) el('line', { x1: m.l, x2: m.l + pw, y1: y, y2: y, 'class': 'gridline' }, svg);
      txt(svg, { x: m.l - 8, y: y + 4, 'text-anchor': 'end', 'class': 'ax' }, C.y.fmt(t));
    });
    var by = Math.round(Y(C.y.min)) + 0.5;
    el('line', { x1: m.l, x2: m.l + pw, y1: by, y2: by, 'class': 'axisline' }, svg);
    C.x.ticks.forEach(function (t, i) {
      var last = i === C.x.ticks.length - 1;
      txt(svg, { x: X(t), y: m.t + phh + 18, 'text-anchor': last && m.r < 24 ? 'end' : (i === 0 ? 'start' : 'middle'), 'class': 'ax' }, C.x.fmt(t));
    });
    if (C.xTitle) txt(svg, { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle', 'class': 'ax-title' }, C.xTitle);

    if (C.ref) {
      var rx = Math.round(X(C.ref.x)) + 0.5;
      el('line', { x1: rx, x2: rx, y1: m.t, y2: m.t + phh, 'class': 'refline' }, svg);
      var rl = txt(svg, { x: rx - 6, y: m.t + 10, 'text-anchor': 'end', 'class': 'ref-label' }, C.ref.label);
      if (rl.getComputedTextLength() > rx - m.l - 12) { rl.setAttribute('x', rx + 6); rl.setAttribute('text-anchor', 'start'); }
    }

    var xs = C.xs;
    // Lines and markers are clipped to the plot rect, so a series that runs past the y range is cut at the axis
    // instead of being drawn over the legend. The clip is padded sideways by a marker radius so the first and last
    // markers, which sit at the edges of the x range, are drawn whole.
    var clipId = 'cp' + Math.random().toString(36).slice(2, 8), cpad = 7;
    el('rect', { x: m.l - cpad, y: m.t, width: pw + 2 * cpad, height: phh }, el('clipPath', { id: clipId }, svg));
    var plot = el('g', { 'clip-path': 'url(#' + clipId + ')' }, svg);
    C.series.forEach(function (s) {
      var d = '', pen = false, pts = [];
      s.values.forEach(function (v, i) {
        if (v == null) { pen = false; return; }
        var p = [X(xs[i]), Y(v)]; pts.push(p);
        d += (pen ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); pen = true;
      });
      if (s.area && pts.length) {
        var a = d + 'L' + pts[pts.length - 1][0].toFixed(1) + ',' + (m.t + phh) + 'L' + pts[0][0].toFixed(1) + ',' + (m.t + phh) + 'Z';
        el('path', { d: a, style: 'fill:' + s.color + ';fill-opacity:var(--area-op, .08);stroke:none' }, plot);
      }
      el('path', { d: d, 'class': 'line' + (C.placeholder ? ' is-ph' : ''), style: 'stroke:' + s.color + (s.width ? ';stroke-width:' + s.width : '') + (s.dash ? ';stroke-dasharray:' + s.dash : '') }, plot);
      if (s.markers) s.values.forEach(function (v, i) {
        if (v == null) return;
        var hollow = s.half && s.half[i];
        el('circle', { cx: X(xs[i]), cy: Y(v), r: s.ours ? 4.5 : 4, style: hollow ? 'fill:var(--bg);stroke:' + s.color + ';stroke-width:1.75' : 'fill:' + s.color + ';stroke:var(--bg);stroke-width:1.5;paint-order:stroke' }, plot);
      });
      s._pts = pts;
    });
    // Selective direct labels: series endpoints (and the start point where asked).
    C.series.forEach(function (s) {
      var pts = s._pts; if (!pts.length || s.label === false) return;
      var lastI = -1; s.values.forEach(function (v, i) { if (v != null) lastI = i; });
      var e = pts[pts.length - 1];
      if (!s.markers) el('circle', { cx: e[0], cy: e[1], r: 4, style: 'fill:' + (s.dotColor || s.color) + ';stroke:var(--bg);stroke-width:2;paint-order:stroke' }, svg);
      // 'right': beside the endpoint; 'above-right': up and to the right, clear of a line that continues below.
      var aboveRight = s.labelPos === 'above-right';
      var lx = e[0] + (aboveRight ? 7 : 9), ly = aboveRight ? e[1] - 8 : e[1] + 4;
      // A series with a note shows only that note beside its endpoint, in place of its name and last value.
      if (s.note) { txt(svg, { x: lx, y: ly, 'class': 'e-label', style: 'fill:var(--ink);font-weight:700' }, s.note); return; }
      txt(svg, { x: lx, y: ly, 'class': 'v-label' }, ph(C, C.y.vfmt(s.values[lastI])));
      if (C.names) txt(svg, { x: lx, y: ly - 15, 'class': 'n-label' }, s.name);
      if (C.startLabel) {
        var b = pts[0];
        el('circle', { cx: b[0], cy: b[1], r: 3, style: 'fill:var(--bg);stroke:' + s.color + ';stroke-width:2' }, svg);
        txt(svg, { x: b[0] + 8, y: b[1] + 16, 'class': 'v-label', style: 'font-weight:400;fill:var(--ink-2)' }, ph(C, C.y.vfmt(s.values[0])));
      }
    });
    // Short annotations beside the last point of any series that carries endText. Labels are sorted by height and
    // nudged apart so none overlap, and kept inside the plot's vertical range.
    (function () {
      var items = [];
      C.series.forEach(function (s) { if (s.endText && s._pts.length) { var e = s._pts[s._pts.length - 1]; items.push({ s: s, x: e[0], y: e[1] + 4 }); } });
      if (!items.length) return;
      var GAP = 11, top = m.t + 9, bottom = m.t + phh - 1;
      // Top to bottom: the highest label stays at its endpoint, and any label that would overlap the one above it
      // is moved down to sit just under it. Labels keep the same order as the lines they belong to.
      items.sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (o, i) { if (i && o.y < items[i - 1].y + GAP) o.y = items[i - 1].y + GAP; });
      // A run of labels that had to be stacked is then slid up as a block until it meets the label above it (or
      // the top of the plot), so the stack starts right under its neighbour instead of trailing below the lines.
      for (var a = 0; a < items.length;) {
        var z = a; while (z + 1 < items.length && items[z + 1].y - items[z].y <= GAP + 0.01) z++;
        if (z > a) { var lim = a ? items[a - 1].y + GAP + 5 : top, up = items[a].y - lim; if (up > 0) for (var k = a; k <= z; k++) items[k].y -= up; }
        a = z + 1;
      }
      for (var i = items.length - 1; i >= 0; i--) { if (items[i].y > bottom) items[i].y = bottom; if (i < items.length - 1 && items[i].y > items[i + 1].y - GAP) items[i].y = items[i + 1].y - GAP; }
      items.forEach(function (o, i) { if (o.y < top) o.y = top; if (i && o.y < items[i - 1].y + GAP) o.y = items[i - 1].y + GAP; });
      // A series can ask for a final hand nudge (endDy, in px) once the automatic layout is settled.
      items.forEach(function (o) { txt(svg, { x: o.x + 9, y: o.y + (o.s.endDy || 0), 'class': 'e-label', style: 'fill:' + o.s.color }, o.s.endText); });
    })();

    // Hover layer: crosshair, focus dots and a tooltip; arrow keys step through points.
    var xh = el('line', { x1: 0, x2: 0, y1: m.t, y2: m.t + phh, 'class': 'xhair', visibility: 'hidden' }, svg);
    var dots = C.series.map(function (s) { return el('circle', { r: 4.5, visibility: 'hidden', style: 'fill:' + s.color + ';stroke:var(--bg);stroke-width:2;paint-order:stroke' }, plot); });
    var hit = el('rect', { x: m.l, y: m.t, width: pw, height: phh, 'class': 'hit', tabindex: 0, 'aria-label': C.label + '. Use arrow keys to read values.' }, svg);
    var cur = xs.length - 1;
    function show(i, cx, cy) {
      cur = i;
      var x = X(xs[i]);
      xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.setAttribute('visibility', 'visible');
      var rows = [];
      C.series.forEach(function (s, k) {
        var v = s.values[i];
        if (v == null) { dots[k].setAttribute('visibility', 'hidden'); return; }
        dots[k].setAttribute('cx', x); dots[k].setAttribute('cy', Y(v)); dots[k].setAttribute('visibility', 'visible');
        rows.push([s.name + (s.half && s.half[i] ? ' (first half)' : ''), ph(C, C.y.vfmt(v)), v]);
      });
      if (C.sortTip) rows.sort(function (a, b) { return a[2] - b[2]; });
      var r = svg.getBoundingClientRect(), sc = r.width / W;
      showTip(cx != null ? cx : r.left + x * sc, cy != null ? cy : r.top + m.t * sc + 24, C.x.tipFmt(xs[i]), rows);
    }
    function clear() { xh.setAttribute('visibility', 'hidden'); dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); }); hideTip(); }
    function nearest(clientX) {
      var r = svg.getBoundingClientRect(), x = (clientX - r.left) * (W / r.width), best = 0, bd = Infinity;
      xs.forEach(function (v, i) { var dd = Math.abs(X(v) - x); if (dd < bd) { bd = dd; best = i; } });
      return best;
    }
    hit.addEventListener('pointermove', function (e) { show(nearest(e.clientX), e.clientX, e.clientY); });
    hit.addEventListener('pointerleave', clear);
    hit.addEventListener('focus', function () { show(cur); });
    hit.addEventListener('blur', clear);
    hit.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(Math.min(xs.length - 1, cur + 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, cur - 1)); }
    });
  }

  // Re-render a chart when its container changes width.
  // Re-render a chart when its container changes width. The first draw is immediate; later ones wait until
  // the resize has settled (the SVG scales with CSS in between), so a window drag never rebuilds per frame.
  function responsive(host, render) {
    var w = Math.round(host.getBoundingClientRect().width), timer = 0;
    if (w) render(w);
    if (!window.ResizeObserver) return;
    new ResizeObserver(function (entries) {
      var nw = Math.round(entries[entries.length - 1].contentRect.width);
      if (!nw || nw === w) return;
      clearTimeout(timer);
      timer = setTimeout(function () { w = nw; render(nw); }, 150);
    }).observe(host);
  }

  // ---------- Fig. 1: compute budget ----------
  function renderBudget() {
    var F = D.budget, fig = $('fig-budget');
    if (!fig) return;
    if (F.hidden) { fig.hidden = true; fig.innerHTML = ''; return; }
    var tones = { pre: 'var(--seg-1)', ctx: 'var(--seg-2)', rl: 'var(--seg-3)' };
    var bar = '<div class="budget" role="img" aria-label="' + esc(F.segments.map(function (s) { return s.name + ' ' + s.value + '%'; }).join(', ')) + '">';
    F.segments.forEach(function (s) {
      bar += '<span class="budget__seg" data-seg="' + esc(s.id) + '" tabindex="0" style="flex:' + s.value + ' 1 0;background:' + tones[s.id] + '"></span>';
    });
    bar += '</div><ul class="budget-key">';
    F.segments.forEach(function (s) {
      bar += '<li' + (s.ours ? ' class="is-ours"' : '') + '><span class="key" style="background:' + tones[s.id] + '"></span>' +
        '<span class="budget-key__name">' + inline(s.name) + '</span>' +
        '<span class="budget-key__val">' + inline(ph(F, s.value.toFixed(1) + '%')) + ' · ' + inline(s.detail) + '</span></li>';
    });
    bar += '</ul>';
    fig.innerHTML = figHead(F) + bar + dataTable(['Stage', 'Share of compute', 'Detail'], F.segments.map(function (s) { return [s.name, ph(F, s.value.toFixed(1) + '%'), s.detail]; }));
    fig.querySelectorAll('.budget__seg').forEach(function (n) {
      var s = F.segments.filter(function (x) { return x.id === n.getAttribute('data-seg'); })[0];
      function on(e) { var r = n.getBoundingClientRect(); showTip(e && e.clientX != null ? e.clientX : r.left + r.width / 2, e && e.clientY != null ? e.clientY : r.top, s.name, [['Share', ph(F, s.value.toFixed(1) + '%')], ['Compute', s.detail]]); }
      n.addEventListener('pointermove', on); n.addEventListener('pointerleave', hideTip);
      n.addEventListener('focus', function () { on(); }); n.addEventListener('blur', hideTip);
    });
  }

  // ---------- Fig. 2: RL small multiples, one shared y-scale ----------
  function renderRL() {
    var F = D.rl, fig = $('fig-rl');
    if (!fig) return;
    if (F.hidden) { fig.hidden = true; fig.innerHTML = ''; return; }
    var hi = 0; F.panels.forEach(function (p) { p.values.forEach(function (v) { if (v != null) hi = Math.max(hi, v); }); });
    var yMax = Math.min(100, Math.ceil(hi / 10) * 10 + 10), xMax = F.x[F.x.length - 1];
    var h = figHead(F) + '<div class="sm">';
    F.panels.forEach(function (p, i) { h += '<div class="sm__panel"><p class="sm__title">' + inline(p.name) + '</p><div class="fig__plot" data-panel="' + i + '"></div></div>'; });
    h += '</div><p class="fig__note">Open circles mark the start of RL; filled dots mark Fern ' + esc(D.release.version) + '.</p>';
    h += dataTable(['RL compute'].concat(F.panels.map(function (p) { return p.name; })), F.x.map(function (x, i) {
      return [x.toFixed(2) + '%'].concat(F.panels.map(function (p) { return p.values[i] == null ? 'pending' : ph(F, p.values[i].toFixed(1)); }));
    }));
    fig.innerHTML = h;
    fig.querySelectorAll('[data-panel]').forEach(function (host) {
      var p = F.panels[+host.getAttribute('data-panel')];
      responsive(host, function (w) {
        lineChart(host, {
          label: p.name + ' pass rate during RL', height: 190, right: 58, top: 12, placeholder: F.placeholder, startLabel: true,
          xs: F.x, x: { min: 0, max: xMax, ticks: niceTicks(0, xMax, 4), fmt: function (v) { return v + '%'; }, tipFmt: function (v) { return 'RL compute ' + v.toFixed(2) + '% of pretraining'; } },
          y: { min: 0, max: yMax, ticks: niceTicks(0, yMax, 4), fmt: function (v) { return String(v); }, vfmt: function (v) { return v.toFixed(1); } },
          series: [{ name: p.name.replace(/[\[\]]/g, ''), values: p.values, color: 'var(--accent)', area: true }]
        }, w);
      });
    });
  }

  // ---------- Fig. 3: comparison table ----------
  // Wide screens get the full table. When it would not fit (it never scrolls sideways), each benchmark becomes a
  // short list of bars instead, so every score is still on the page.
  function compareGroups(F) {
    return F.models.map(function (m, i) { return i > 0 && (m.group || '') !== (F.models[i - 1].group || ''); });
  }
  function rowBest(F, r) {
    var best = null;
    if (!r.meta) F.models.forEach(function (m) { var v = r.values[m.id]; if (typeof v === 'number' && (best == null || v > best)) best = v; });
    return best;
  }
  function fmtScore(r, v) { return esc(Number(v).toFixed(r.decimals == null ? 1 : r.decimals) + (r.suffix || '')); }
  // Where a score comes from: rows carry "src": { modelId: sourceKey or { s: sourceKey, n: note } }, keyed into F.sources.
  function srcOf(F, r, m) {
    var x = r.src && r.src[m.id]; if (!x) return null;
    if (typeof x === 'string') x = { s: x };
    var S = F.sources && F.sources[x.s];
    return S ? { key: x.s, name: S.name, url: S.url, note: x.n } : null;
  }
  function srcAttrs(F, r, ri, m) { return srcOf(F, r, m) ? ' data-ri="' + ri + '" data-mi="' + esc(m.id) + '" tabindex="0"' : ''; }
  function compareTable(F) {
    // Models carry an optional "group"; each run of same-group models gets one header above it, and a thin rule
    // marks where a new group starts.
    var starts = compareGroups(F);
    var h = '<div class="vt-wrap"><table class="vt">';
    if (F.models.some(function (m) { return m.group; })) {
      h += '<thead><tr class="vt-groups"><th aria-hidden="true"></th>';
      for (var gi = 0; gi < F.models.length;) {
        var gj = gi; while (gj + 1 < F.models.length && !starts[gj + 1]) gj++;
        var g = F.models[gi].group;
        h += '<th scope="colgroup" colspan="' + (gj - gi + 1) + '" class="' + (g ? 'g' : 'g g--empty') + (starts[gi] ? ' g-start' : '') + (F.models[gi].ours ? ' is-ours' : '') + '">' + (g ? '<span>' + esc(g) + '</span>' : '') + '</th>';
        gi = gj + 1;
      }
      h += '</tr><tr>';
    } else h += '<thead><tr>';
    h += '<th scope="col">Benchmark</th>';
    F.models.forEach(function (m, i) { var c = (m.ours ? 'is-ours' : '') + (starts[i] ? ' g-start' : ''); h += '<th scope="col"' + (c.trim() ? ' class="' + c.trim() + '"' : '') + '><span class="mn">' + esc(m.name) + '</span></th>'; });
    h += '</tr></thead><tbody>';
    F.rows.forEach(function (r, ri) {
      var best = rowBest(F, r);
      var others = F.models.filter(function (m) { return !m.ours; });
      var allPending = others.every(function (m) { return r.values[m.id] == null; });
      h += '<tr' + (r.meta ? ' class="is-meta"' : '') + '><th scope="row">' + (r.short ? '<span class="bn-full">' + inline(r.name) + '</span><span class="bn-short">' + inline(r.short) + '</span>' : inline(r.name)) + '</th>';
      F.models.forEach(function (m, i) {
        var v = r.values[m.id], c = [];
        if (m.ours) c.push('is-ours');
        if (starts[i]) c.push('g-start');
        if (typeof v === 'number' && v === best) c.push('is-best');
        var sa = typeof v === 'number' ? srcAttrs(F, r, ri, m) : '';
        if (sa) c.push('has-src');
        // A row with no results yet for any other model gets one "pending" across those columns, not one per cell.
        if (!m.ours && allPending) {
          if (m === others[0]) h += '<td colspan="' + others.length + '" class="vt-pending' + (starts[i] ? ' g-start' : '') + '"><span class="pending">pending</span></td>';
          return;
        }
        // null = result still to come; "nr" = not reported by the model's developer.
        var cell = v == null ? '<span class="pending">pending</span>' : v === 'nr' ? '<span class="nr" title="Not reported">—</span>' : fmtScore(r, v);
        h += '<td' + (c.length ? ' class="' + c.join(' ') + '"' : '') + sa + '>' + cell + '</td>';
      });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function renderCompare() {
    var F = D.compare, fig = $('fig-compare');
    if (!fig) return;
    fig.innerHTML = figHead(F) + '<div class="vt-host"></div>';
    var host = fig.querySelector('.vt-host');
    function wire() {
      host.querySelectorAll('[data-ri]').forEach(function (n) {
        var r = F.rows[+n.getAttribute('data-ri')], m = F.models.filter(function (x) { return x.id === n.getAttribute('data-mi'); })[0];
        var s = srcOf(F, r, m), v = r.values[m.id];
        var rowsTip = [['Score', fmtScore(r, v).replace(/&amp;/g, '&')], ['Source', s.name]].concat(s.note ? [['Setting', s.note]] : []);
        function on(e) { var b = n.getBoundingClientRect(); showTip(e && e.clientX != null ? e.clientX : b.left + b.width / 2, e && e.clientY != null ? e.clientY : b.top, m.name + ' · ' + r.name, rowsTip); }
        n.setAttribute('aria-label', m.name + ', ' + r.name + ': ' + fmtScore(r, v) + '. Source: ' + s.name);
        n.addEventListener('pointermove', on); n.addEventListener('pointerleave', hideTip);
        n.addEventListener('focus', function () { on(); }); n.addEventListener('blur', hideTip);
      });
    }
    host.innerHTML = compareTable(F);
    var w = host.querySelector('.vt-wrap');
    // The table stays a table at every width: when it is wider than the page it scrolls sideways, and a fade on
    // the right edge shows there are more models to see. Built once; only the fade is re-checked on resize.
    function edge() { host.classList.toggle('is-more', w.scrollLeft + w.clientWidth < w.scrollWidth - 1); }
    w.addEventListener('scroll', edge, { passive: true }); requestAnimationFrame(edge);
    if (window.ResizeObserver) { var et = 0; new ResizeObserver(function () { clearTimeout(et); et = setTimeout(edge, 150); }).observe(w); }
    wire();
  }

  // ---------- Fig. 4: bits per byte by context position (log x) ----------
  function kfmt(v) { return v >= 1048576 ? (v / 1048576) + 'M' : (v / 1024) + 'K'; }
  // Byte counts that are not round powers of two: 30K, 960K, 1.8M, 15.9M.
  function bfmt(v) { return v >= 1048576 ? Number((v / 1048576).toPrecision(v >= 10485760 ? 3 : 2)) + 'M' : Math.round(v / 1024) + 'K'; }
  function renderCtx() {
    var F = D.ctx, fig = $('fig-ctx');
    if (!fig) return;
    // Hidden with it: the bits-per-byte footnote, which only this figure cites.
    if (F.hidden) { fig.hidden = true; fig.innerHTML = ''; if ($('notes')) $('notes').hidden = true; return; }
    // Fern in ink; the other models take categorical slots in a fixed order, so a model keeps its color.
    var slot = { kimi: 'var(--c1)', glm: 'var(--c2)', deepseek: 'var(--c3)', nemotron: 'var(--c4)', beam: 'var(--c5)', muse: 'var(--c6)', inkling: 'var(--c7)' };
    function color(s) { return s.ours ? 'var(--ink)' : (slot[s.id] || 'var(--muted-2)'); }
    var anyHalf = F.series.some(function (s) { return s.half && s.half.some(Boolean); });
    var legend = '<ul class="fig__legend">' + F.series.map(function (s) {
      return '<li' + (s.ours ? ' class="is-ours"' : '') + '><span class="key" style="background:' + color(s) + '"></span>' + esc(s.legend || s.name) + '</li>';
    }).join('') + (anyHalf ? '<li><span class="key" style="background:var(--bg);box-shadow:inset 0 0 0 1.75px var(--muted-2)"></span>First half of stream</li>' : '') +
      (F.series.some(function (s) { return s.post; }) ? '<li><span class="key key--dash" aria-hidden="true"></span>Post-trained</li>' : '') + '</ul>';
    var all = []; F.series.forEach(function (s) { s.values.forEach(function (v) { if (v != null) all.push(v); }); });
    var lo = Number((Math.floor(Math.min.apply(null, all) / 0.02) * 0.02).toFixed(2)), hi = Number((Math.ceil(Math.max.apply(null, all) / 0.02) * 0.02).toFixed(2));
    fig.innerHTML = figHead(F, legend) + '<div class="fig__plot" id="ctx-plot"></div>' +
      (F.note ? '<p class="fig__note">' + inline(F.note) + '</p>' : '') +
      dataTable(['Window (bytes)'].concat(F.series.map(function (s) { return s.name; })), F.positions.map(function (p, i) {
        return [kfmt(F.windows ? F.windows[i] : p)].concat(F.series.map(function (s) { return s.values[i] == null ? '—' : ph(F, s.values[i].toFixed(3)) + (s.half && s.half[i] ? ' ○' : ''); }));
      }));
    var host = $('ctx-plot');
    // The plot starts at the 64K window; the 32K row is still in the data table below.
    var X0 = 1;
    // Draw the other models first so Fern's line sits on top.
    // On narrow screens the end labels drop the word "tokens" and the right margin shrinks, so the lines keep their width.
    function buildSeries(narrow) {
      return F.series.filter(function (s) { return !s.ours; }).concat(F.series.filter(function (s) { return s.ours; })).map(function (s) {
        // Non-Fern lines end with their token count at the 3.5 MiB window, rounded up to the nearest thousand.
        return { name: s.name, values: s.values.slice(X0), half: s.half && s.half.slice(X0), color: color(s), ours: !!s.ours, dash: s.post ? '5 4' : null, markers: true, width: s.ours ? 2.75 : 1.75, label: !!s.ours, labelPos: 'right',
          endText: !s.ours && s.tokens ? Math.ceil(s.tokens / 1000) + 'K' + (narrow ? '' : ' tokens') : null, endDy: s.labelDy || 0,
          note: s.tokensLabel ? (narrow ? s.tokensLabel.replace(' tokens', '') : s.tokensLabel) : null };
      });
    }
    responsive(host, function (w) {
      var narrow = w < 480;
      var series = buildSeries(narrow);
      lineChart(host, {
        label: 'Bits per byte by context length for Fern and seven other models', height: narrow ? 340 : 396, right: narrow ? 46 : 96, // room for the end labels
        top: 12, placeholder: F.placeholder, names: true, sortTip: true,
        xTitle: 'Mean context (bytes, log scale)',
        xs: F.positions.slice(X0),
        // Ticks at powers of two; the points sit at each window's mean context, just left of the nominal window size.
        // A quarter-octave of headroom past the 16M tick, so the last marker is not cut by the plot's clip edge.
        x: { log: true, min: F.positions[X0] * 0.96, max: Math.max(16777216, F.positions[F.positions.length - 1]) * 1.25, ticks: [65536, 131072, 262144, 524288, 1048576, 2097152, 4194304, 8388608, 16777216].filter(function (p, i) { return i % (narrow ? 3 : 1) === 0; }), fmt: kfmt,
          tipFmt: function (v) { var i = F.positions.indexOf(v); return (i >= 0 && F.windows ? kfmt(F.windows[i]) + ' window, ' : '') + bfmt(v) + ' mean context · bits per byte'; } },
        // Log y: the curves run closer to straight, and the models bunched at the bottom separate.
        y: { log: true, min: 0.135, max: 0.265, ticks: [0.14, 0.16, 0.18, 0.20, 0.22, 0.24, 0.26], fmt: function (v) { return v.toFixed(2); }, vfmt: function (v) { return v.toFixed(3); } },
        series: series
      }, w);
    });
  }

  // ---------- Fig. 5: retrieval heatmap (sequential, one hue) ----------
  function step(v) { return v == null ? -1 : Math.max(0, Math.min(5, Math.floor((v - 50) / (50 / 6)))); }
  // Prompt sizes in decimal units (1 KB = 1,000 bytes): KB below 1 MB, one decimal below 10 MB, whole MB above.
  function mbN(b) { var m = b / 1e6; return m < 10 ? m.toFixed(1) : String(Math.round(m)); }
  function byteFmt(b) { return b < 1e6 ? Math.round(b / 1e3) + ' KB' : (b / 1e6).toFixed(1) + ' MB'; }
  function byteRange(lo, hi) { return hi < 1e6 ? Math.round(lo / 1e3) + '–' + Math.round(hi / 1e3) + ' KB' : mbN(lo) + '–' + mbN(hi) + ' MB'; }
  function renderHeat() {
    var F = D.heat, fig = $('fig-heat');
    if (!fig) return;
    var h = '<div class="heat-scroll"><div class="heat' + (F.placeholder ? ' is-ph' : '') + '" style="--cols:' + F.lengths.length + '" role="table" aria-label="' + esc(F.title) + '">';
    h += '<div role="row" style="display:contents"><span class="heat__col" role="columnheader"></span>';
    F.lengths.forEach(function (l, ci) {
      var bs = F.rows.map(function (r) { return r.bytes && r.bytes[ci]; }).filter(function (b) { return b != null; });
      h += '<span class="heat__col" role="columnheader">' + esc(l) + (bs.length ? '<span class="heat__bytes">' + esc(byteRange(Math.min.apply(null, bs), Math.max.apply(null, bs))) + '</span>' : '') + '</span>';
    });
    h += '</div>';
    F.rows.forEach(function (r, ri) {
      h += '<div role="row" style="display:contents"><span class="heat__row" role="rowheader">' + inline(r.name) + '</span>';
      r.values.forEach(function (v, ci) {
        var s = step(v);
        var style = s < 0 ? 'background:var(--fill);color:var(--muted-2)' : 'background:var(--h' + s + ');color:var(--ht' + s + ')';
        h += '<span class="heat__cell" role="cell" tabindex="0" data-r="' + ri + '" data-c="' + ci + '" style="' + style + '">' + (v == null ? '—' : esc(ph(F, String(v)))) + '</span>';
      });
      h += '</div>';
    });
    h += '</div></div><div class="heat-key"><span>≤50</span><span class="heat-key__ramp">';
    for (var i = 0; i < 6; i++) h += '<span style="background:var(--h' + i + ')"></span>';
    h += '</span><span>100%</span></div>' + (F.note ? '<p class="fig__note">' + inline(F.note) + '</p>' : '');
    fig.innerHTML = figHead(F) + h;
    fig.querySelectorAll('.heat__cell').forEach(function (c) {
      var r = F.rows[+c.dataset.r], l = F.lengths[+c.dataset.c], v = r.values[+c.dataset.c];
      function on(e) { var b = c.getBoundingClientRect(); showTip(e && e.clientX != null ? e.clientX : b.left + b.width / 2, e && e.clientY != null ? e.clientY : b.top, r.name.replace(/[\[\]]/g, '') + ' · ' + l, [[r.metric || 'Accuracy', v == null ? 'pending' : ph(F, v + '%')]].concat(r.bytes && r.bytes[+c.dataset.c] != null ? [['Mean prompt', byteFmt(r.bytes[+c.dataset.c])]] : []).concat(F.n ? [['Examples', String(F.n[+c.dataset.c])]] : [])); }
      c.addEventListener('pointermove', on); c.addEventListener('pointerleave', hideTip);
      c.addEventListener('focus', function () { on(); }); c.addEventListener('blur', hideTip);
    });
  }

  // Canvas ink (--fern), read once per theme. Resolving styles from inside a resize or
  // ResizeObserver callback can leave Safari with stale breakpoint styles elsewhere on the page.
  var inkCache = {};
  function themeVar(name, fallback) {
    var theme = document.documentElement.getAttribute('data-theme') || 'light', key = theme + name;
    if (!inkCache[key]) inkCache[key] = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    return inkCache[key];
  }
  function inkColor() { return themeVar('--fern', '#1f1f1d'); }
  // The card fern is drawn in a mid-grey, not the near-black/near-white of the hero, to match the tone of the tree drawings.
  function plantColor() { return themeVar('--plant', '#6b6b6b'); }

  // ---------- Hero: a Barnsley fern, drawn from points ----------
  var fernJob = 0;
  function drawFern() {
    var cv = $('fern-art'); if (!cv) return;
    var job = ++fernJob;
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = 238, hgt = 298; // matches .fern-hero__art
    cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr);
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, hgt);
    ctx.fillStyle = inkColor();
    var seed = 7; function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    var ang = 0.13, ca = Math.cos(ang), sa = Math.sin(ang);
    // Generate the rotated points first, then fit their actual bounds inside the canvas so no frond is clipped.
    // Point count scales with canvas area so the texture stays the same at any size (76K points at 280 × 350).
    var total = Math.max(30000, Math.round(76000 * w * hgt / (280 * 350))), per = reduceMotion ? total : 1600, done = 0, x = 0, y = 0, dot = 1.05;
    var P = new Float32Array(total * 2), minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    // Barnsley's fern, sampled from the outside in so the main frond can end properly. (x, y) runs the usual chaos
    // game and is always a fresh point of the full fern; each drawn point then picks how many levels up the main stem
    // it sits (k) and which piece of that level it lands in. The stem stops after MAX_LEVEL leaf pairs and ends in
    // a terminal leaflet: an upright copy built exactly like the side leaflets, so it has the same size and texture.
    // Above level CURL_FROM the stem bends less, so the top closes upright instead of hooking into a curl.
    // A second, right-leaning leaflet just below the tip fills the gap between it and the last right-hand leaflet.
    var MAX_LEVEL = 12, CURL_FROM = 6, TIP_S = 0.33, TIP_SY = 1.1, TIP_TILT = 0.2, n = 0;
    var SIDE_S = 0.3, SIDE_TILT = -0.35, SIDE_BASE = 1.4;
    var tc = Math.cos(TIP_TILT), ts = Math.sin(TIP_TILT), sc2 = Math.cos(SIDE_TILT), ss2 = Math.sin(SIDE_TILT);
    function chaos() {
      var r = rnd(), nx, ny;
      if (r < 0.01) { nx = 0; ny = 0.16 * y; }
      else if (r < 0.86) { nx = 0.85 * x + 0.04 * y; ny = -0.04 * x + 0.85 * y + 1.6; }
      else if (r < 0.93) { nx = 0.2 * x - 0.26 * y; ny = 0.23 * x + 0.22 * y + 1.6; }
      else { nx = -0.15 * x + 0.28 * y; ny = 0.26 * x + 0.24 * y + 0.44; }
      x = nx; y = ny;
    }
    for (var i = 0; i < 30; i++) chaos();
    for (i = 0; n < total && i < total * 20; i++) {
      chaos();
      var k = 0, m = -1, r;
      for (;;) {
        r = rnd();
        if (r < 0.85) { if (k < MAX_LEVEL) { k++; continue; } var r2 = rnd(); m = r2 < 0.07 / 0.85 ? 3 : (r2 < 0.13 / 0.85 ? 4 : -1); break; }
        m = r < 0.86 ? 0 : (r < 0.93 ? 1 : 2); break;
      }
      if (m < 0) continue;
      var px, py;
      if (m === 0) { px = 0; py = 0.16 * y; }
      else if (m === 1) { px = 0.2 * x - 0.26 * y; py = 0.23 * x + 0.22 * y + 1.6; }
      else if (m === 2) { px = -0.15 * x + 0.28 * y; py = 0.26 * x + 0.24 * y + 0.44; }
      else if (m === 3) { var tx = TIP_S * x, ty = TIP_S * TIP_SY * y; px = tx * tc - ty * ts; py = tx * ts + ty * tc + 1.6; }
      else { var ux = SIDE_S * x, uy = SIDE_S * TIP_SY * y; px = ux * sc2 - uy * ss2; py = ux * ss2 + uy * sc2 + SIDE_BASE; }
      for (var j = 0; j < k; j++) {
        var b = k - j > CURL_FROM ? 0.02 : 0.04, t2 = 0.85 * px + b * py;
        py = -b * px + 0.85 * py + 1.6; px = t2;
      }
      var rx = px * ca - py * sa, ry = px * sa + py * ca, q = n * 2; n++;
      P[q] = rx; P[q + 1] = ry;
      if (rx < minX) minX = rx; if (rx > maxX) maxX = rx; if (ry < minY) minY = ry; if (ry > maxY) maxY = ry;
    }
    total = n;
    var pad = 4, S = Math.min((w - 2 * pad - dot) / (maxX - minX), (hgt - 2 * pad - dot) / (maxY - minY));
    var ox = w / 2 - (minX + maxX) / 2 * S, oy = hgt / 2 + (minY + maxY) / 2 * S;
    ctx.globalAlpha = 0.62;
    function batch() {
      if (job !== fernJob) return;
      var end = Math.min(total, done + per);
      for (; done < end; done++) ctx.fillRect(ox + P[done * 2] * S, oy - P[done * 2 + 1] * S, dot, dot);
      if (done < total) requestAnimationFrame(batch);
    }
    batch();
  }

  // ---------- Card art: fern, then hazel, then oak (working shapes; names not final) ----------
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // The hero fern's shape as a list of points (see drawFern for how the sampling works).
  function heroFernPoints(total, rnd) {
    var ang = 0.13, ca = Math.cos(ang), sa = Math.sin(ang), x = 0, y = 0, out = [];
    var MAX_LEVEL = 12, CURL_FROM = 6, TIP_S = 0.33, TIP_SY = 1.1, TIP_TILT = 0.2, SIDE_S = 0.3, SIDE_TILT = -0.35, SIDE_BASE = 1.4;
    var tc = Math.cos(TIP_TILT), ts = Math.sin(TIP_TILT), sc2 = Math.cos(SIDE_TILT), ss2 = Math.sin(SIDE_TILT);
    function chaos() {
      var r = rnd(), nx, ny;
      if (r < 0.01) { nx = 0; ny = 0.16 * y; }
      else if (r < 0.86) { nx = 0.85 * x + 0.04 * y; ny = -0.04 * x + 0.85 * y + 1.6; }
      else if (r < 0.93) { nx = 0.2 * x - 0.26 * y; ny = 0.23 * x + 0.22 * y + 1.6; }
      else { nx = -0.15 * x + 0.28 * y; ny = 0.26 * x + 0.24 * y + 0.44; }
      x = nx; y = ny;
    }
    for (var i = 0; i < 30; i++) chaos();
    for (i = 0; out.length < total && i < total * 20; i++) {
      chaos();
      var k = 0, m = -1, r;
      for (;;) {
        r = rnd();
        if (r < 0.85) { if (k < MAX_LEVEL) { k++; continue; } var r2 = rnd(); m = r2 < 0.07 / 0.85 ? 3 : (r2 < 0.13 / 0.85 ? 4 : -1); break; }
        m = r < 0.86 ? 0 : (r < 0.93 ? 1 : 2); break;
      }
      if (m < 0) continue;
      var px, py;
      if (m === 0) { px = 0; py = 0.16 * y; }
      else if (m === 1) { px = 0.2 * x - 0.26 * y; py = 0.23 * x + 0.22 * y + 1.6; }
      else if (m === 2) { px = -0.15 * x + 0.28 * y; py = 0.26 * x + 0.24 * y + 0.44; }
      else if (m === 3) { var tx = TIP_S * x, ty = TIP_S * TIP_SY * y; px = tx * tc - ty * ts; py = tx * ts + ty * tc + 1.6; }
      else { var ux = SIDE_S * x, uy = SIDE_S * TIP_SY * y; px = ux * sc2 - uy * ss2; py = ux * ss2 + uy * sc2 + SIDE_BASE; }
      for (var j = 0; j < k; j++) { var b = k - j > CURL_FROM ? 0.02 : 0.04, t2 = 0.85 * px + b * py; py = -b * px + 0.85 * py + 1.6; px = t2; }
      out.push([px * ca - py * sa, px * sa + py * ca]);
    }
    return out;
  }
  function plantPoints(kind) {
    var R = rng(kind === 'fern' ? 11 : kind === 'mid' ? 23 : 37), P = [];
    var Th = rng(53);
    function gauss() { return (R() + R() + R() - 1.5) / 1.5; }
    function seg(x1, y1, x2, y2, w, density, keep) {
      var len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(3, Math.round(len * density));
      for (var i = 0; i < n; i++) { var t = R(), j = (R() - 0.5) * w; if (!keep || Th() < keep) P.push([x1 + (x2 - x1) * t + j, y1 + (y2 - y1) * t]); }
    }
    if (kind === 'fern') {
      // The same fern as the hero: same capped stem, terminal and side tip leaflets, straightened top and 0.13 rad tilt.
      return heroFernPoints(2300, R); // fewer points at the smaller size, so the stipple matches the hero
    } else {
      // Recursive branch: a segment of stippled bark, then forks; leaves gather at the twigs.
      var branch = function (x, y, ang, len, w, depth, o) {
        var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        seg(x, y, x2, y2, w, 380, depth <= 2 ? o.twigKeep : 0); // o.twigKeep thins the fine twigs where they crowd together
        // o.keep thins the leaf dots with its own random stream (Th), so the branching itself is unchanged.
        if (depth <= 1) for (var k = 0; k < (depth === 0 ? o.leaf : 3); k++) { var lp = [x2 + gauss() * o.spreadLeaf, y2 + gauss() * o.spreadLeaf * 0.8]; if (!o.keep || Th() < o.keep) P.push(lp); }
        if (depth === 0) return;
        var sp = o.spread * (0.75 + R() * 0.5), lift = (Math.PI / 2 - ang) * o.lift;
        branch(x2, y2, ang + sp * (0.6 + R() * 0.6) + lift, len * (o.ratio + R() * 0.08), w * 0.64, depth - 1, o);
        branch(x2, y2, ang - sp * (0.6 + R() * 0.6) + lift, len * (o.ratio + R() * 0.08), w * 0.64, depth - 1, o);
        if (depth > 2 && R() < o.third) branch(x2, y2, ang + lift + (R() - 0.5) * 0.3, len * 0.62, w * 0.58, depth - 2, o);
      };
      if (kind === 'mid') {
        // Hazel: a multi-stemmed shrub-tree. Several slim stems rise from one stool and open into a rounded, vase-like crown.
        var stems = 7, hz = { spread: 0.34, ratio: 0.7, lift: 0.3, third: 0.3, leaf: 12, spreadLeaf: 0.075, keep: 0.28, twigKeep: 0.36 }; // the crown is crowded where stems meet, so thin its leaf and twig dots
        for (var i = 0; i < stems; i++) {
          // Centre stems grow tallest and outer ones lean out and stay shorter, so the top closes into a dome.
          var f = i / (stems - 1) - 0.5;
          branch(f * 0.06, 0, Math.PI / 2 - f * 0.9 + (R() - 0.5) * 0.1, 0.36 - Math.abs(f) * 0.16 + R() * 0.04, 0.012, 5, hz);
        }
      } else {
        // Oak: a short, thick trunk; heavy limbs that reach out almost sideways; a broad crown, wider than it is tall.
        seg(0, 0, 0, 0.26, 0.075, 900);
        var oak = { spread: 0.48, ratio: 0.7, lift: 0.08, third: 0.35, leaf: 9, spreadLeaf: 0.06 };
        [[-1.05, 0.34], [-0.45, 0.36], [0.05, 0.3], [0.5, 0.36], [1.1, 0.34]].forEach(function (l) {
          branch((R() - 0.5) * 0.03, 0.24 + R() * 0.03, Math.PI / 2 + l[0] + (R() - 0.5) * 0.1, l[1], 0.04, 6, oak);
        });
      }
      // A grounded base, drawn after the crown with its own random stream so the crown keeps its shape.
      plantBase(kind, P);
    }
    return P;
  }
  // Under the two trees: a flared foot where the stems or trunk meet the soil, a few surface roots, and a loose
  // scatter of soil and grass that is densest at the foot and fades out to either side, so nothing ends on a hard line.
  function plantBase(kind, P) {
    var B = rng(kind === 'mid' ? 91 : 97);
    function g() { return (B() + B() + B() - 1.5) / 1.5; }
    function line(x1, y1, x2, y2, w, n) { for (var i = 0; i < n; i++) { var t = B(); P.push([x1 + (x2 - x1) * t + (B() - 0.5) * w * (1 - t * 0.7), y1 + (y2 - y1) * t + (B() - 0.5) * w * 0.4]); } }
    var oak = kind !== 'mid';
    // Sizes in plant units (the oak is about 1.3 units tall, the hazel about 0.75).
    var footW = oak ? 0.08 : 0.035, footH = oak ? 0.07 : 0.022, soilW = oak ? 0.62 : 0.2, soilH = oak ? 0.085 : 0.028; // the hazel's base is kept subtle
    // Flared foot: wide at the soil, narrowing into the trunk or stems; sparse enough to keep the stipple texture.
    for (var i = 0; i < (oak ? 260 : 60); i++) { var t = B() * B(), hgt = t * footH; P.push([(B() - 0.5) * footW * (2.4 - 1.6 * (hgt / footH)), hgt]); }
    // Surface roots: arcs that leave the foot, run outwards and sink into the soil.
    var roots = oak ? [-1, -0.6, -0.25, 0.3, 0.65, 1] : [-1, 1];
    roots.forEach(function (d) {
      var len = (oak ? 0.2 : 0.06) * (0.7 + B() * 0.6), ex = d * len;
      line(d * footW * 0.4, footH * 0.3, ex, -soilH * (0.25 + B() * 0.3), oak ? 0.014 : 0.006, oak ? 110 : 22);
    });
    // Soil: a loose band under the plant, densest at the foot and thinning out to the sides, with no hard edge.
    for (i = 0; i < (oak ? 1100 : 220); i++) {
      var sx = g() * soilW, fade = Math.max(0, 1 - Math.abs(sx) / soilW);
      if (B() > fade * fade) continue;
      P.push([sx, -Math.pow(B(), 1.6) * soilH * (0.35 + 0.65 * fade)]);
    }
    // Grass blades and seedlings poking up around the foot.
    for (i = 0; i < (oak ? 12 : 3); i++) {
      var bx = g() * soilW * 0.8, bh = (oak ? 0.02 : 0.014) + B() * (oak ? 0.035 : 0.022), lean = (B() - 0.5) * bh * 1.2;
      for (var k = 0; k < (oak ? 12 : 8); k++) { var u = B(); P.push([bx + lean * u * u, -soilH * 0.1 + bh * u]); } // one-dot-wide blade that bends as it rises
    }
  }
  // Only the fern is drawn here now; the two trees are images (.card__art--img). Heights in px on a shared ground line
  // (128px area): fern < broadleaf < giant. Kept close (about 1 : 1.2 : 1.45) so the larger models read as bigger plants
  // without dwarfing Fern.
  var PLANT_H = { fern: 58, mid: 88, frontier: 104 };
  var plantCache = {};
  function drawPlant(cv) {
    var kind = cv.getAttribute('data-tree'), w = Math.round(cv.getBoundingClientRect().width) || 200, h = 128; // matches .card__art
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    var P = plantCache[kind] || (plantCache[kind] = plantPoints(kind));
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    P.forEach(function (p) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; });
    var target = Math.min(PLANT_H[kind], h - 4), S = target / (maxY - minY);
    var ox = w / 2 - (minX + maxX) / 2 * S, oy = h - 2 + minY * S; // centred, like the tree images
    ctx.fillStyle = kind === 'fern' ? plantColor() : inkColor();
    ctx.globalAlpha = 0.6;
    P.forEach(function (p) { ctx.fillRect(ox + p[0] * S, oy - p[1] * S, 1, 1); });
  }
  function drawPlants() { document.querySelectorAll('canvas.card__art').forEach(drawPlant); }

  // ---------- Theme ----------
  // /script.js owns the Mode toggle (html[data-theme]); redraw the canvases when it changes.
  new MutationObserver(function () { drawFern(); drawPlants(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function boot() {
    renderBudget(); renderRL(); renderCompare(); renderCtx(); renderHeat();
    drawFern();
    // The card canvas spans the card, so it is redrawn (and the fern re-centred) when the card changes width.
    document.querySelectorAll('canvas.card__art').forEach(function (cv) { responsive(cv, function () { drawPlant(cv); }); });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot, boot); else boot();
})();
