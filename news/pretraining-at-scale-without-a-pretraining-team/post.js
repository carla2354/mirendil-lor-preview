// ── Fig. 1: horizontal bar chart (SVG), redrawn on resize ─────────
(function () {
  'use strict';

  var MODELS = [
    { id: 'mirendil_large', name: 'Mirendil-Base-Large', ours: true },
    { id: 'mirendil_xl', name: 'Mirendil-Base-XL', ours: true },
    { id: 'kimi', name: 'Kimi-K3' },
    { id: 'mirendil', name: 'Mirendil-Base', ours: true },
    { id: 'nemotron', name: 'Nemotron-550B-Base' },
    { id: 'glm', name: 'GLM-5.3' },
    { id: 'deepseek', name: 'DeepSeek-V4-Pro-Base' },
    { id: 'inkling', name: 'Inkling' }
  ];

  var FIGURES = {
    fig1: {
      unit: 'bits per byte',
      max: 0.32,
      panels: [
        {
          title: '',
          decimals: 4,
          suffix: '',
          values: {
            mirendil_large: 0.2177,
            mirendil_xl: 0.2181,
            kimi: 0.2387,
            mirendil: 0.2803,
            nemotron: 0.2918,
            glm: 0.2926,
            deepseek: 0.3013,
            inkling: 0.3467
          },
          notes: {}
        }
      ],
      partial: { mirendil_large: '80% trained', mirendil_xl: '19% trained' }
    }
  };

  var NS = 'http://www.w3.org/2000/svg';
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, attrs, s) { var t = el('text', attrs, parent); t.textContent = s; return t; }
  // Painted width of an SVG <text>, in viewBox units. getComputedTextLength() ignores
  // letter-spacing in WebKit, so measure the laid-out box and scale it back instead.
  function textWidth(t, svg, vbWidth) {
    var sr = svg.getBoundingClientRect();
    if (!sr.width) return t.getComputedTextLength();
    return t.getBoundingClientRect().width * (vbWidth / sr.width);
  }
  function fmt(panel, v) { return Number(v).toFixed(panel.decimals) + (panel.suffix || ''); }
  function barPath(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w, h / 2));
    return 'M' + x + ',' + y + ' H' + (x + w - r) + ' A' + r + ',' + r + ' 0 0 1 ' + (x + w) + ',' + (y + r) +
      ' V' + (y + h - r) + ' A' + r + ',' + r + ' 0 0 1 ' + (x + w - r) + ',' + (y + h) + ' H' + x + ' Z';
  }

  function showTip(plot, x, y, value, name, note) {
    var tip = $('tip');
    if (!tip) return;
    tip.textContent = '';
    [['tip__value', value], ['tip__name', name], ['tip__note', note]].forEach(function (p) {
      if (!p[1]) return;
      var s = document.createElement('span'); s.className = p[0]; s.textContent = p[1]; tip.appendChild(s);
    });
    var r = plot.getBoundingClientRect();
    tip.classList.add('is-on');
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = window.scrollX + r.left + x + 14;
    if (left + tw > window.scrollX + document.documentElement.clientWidth - 8) left = window.scrollX + r.left + x - tw - 14;
    tip.style.left = left + 'px';
    tip.style.top = (window.scrollY + r.top + y - th / 2) + 'px';
  }
  function hideTip() { var t = $('tip'); if (t) t.classList.remove('is-on'); }

  function drawChart(plot) {
    var F = FIGURES[plot.getAttribute('data-chart')];
    if (!F) return;
    var models = MODELS, width = Math.max(280, Math.round(plot.clientWidth));
    var n = F.panels.length, stacked = n > 1 && width < 600;
    var rowH = 36, barH = 20, valueW = 62, gap = 28, fs = width < 480 ? 12 : 13;
    var headH = n > 1 ? 26 : 0;
    var blocks = stacked ? F.panels.map(function (p) { return [p]; }) : [F.panels];
    var blockH = headH + models.length * rowH;
    var height = blocks.length * blockH + (blocks.length - 1) * 24;
    var max = F.max || 0;
    F.panels.forEach(function (p) { for (var k in p.values) if (p.values[k] != null) max = Math.max(max, p.values[k] * 1.04); });

    var fig = plot.closest('figure');
    var subEl = fig && fig.querySelector('.fig__sub');
    plot.textContent = '';
    var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height, role: 'group', 'aria-label': subEl ? subEl.textContent : 'Chart' }, plot);

    // Hatched fill for models still in training, so they read as unfinished at a glance.
    var hatchId = 'hatch-' + plot.getAttribute('data-chart');
    if (F.partial) {
      var defs = el('defs', {}, svg);
      var pat = el('pattern', { id: hatchId, width: 8, height: 8, patternUnits: 'userSpaceOnUse' }, defs);
      el('rect', { width: 8, height: 8, style: 'fill:var(--bar-ours)' }, pat);
      // Unrotated tile so every line lands on the pixel grid the same way and renders in one even tone.
      el('path', { d: 'M0,8 L8,0 M-1,1 L1,-1 M7,9 L9,7', style: 'stroke:var(--hatch);stroke-width:1;fill:none' }, pat);
    }
    var longest = 0;
    models.forEach(function (m) {
      var t = txt(svg, { x: 0, y: -100, style: 'font-family:var(--sans);font-size:' + fs + 'px;font-weight:' + (m.ours ? 500 : 300) }, m.name);
      longest = Math.max(longest, t.getComputedTextLength()); svg.removeChild(t);
    });
    var labelW = Math.ceil(longest) + 18;

    blocks.forEach(function (panels, b) {
      var y0 = b * (blockH + 24);
      var colW = (width - labelW - gap * (panels.length - 1)) / panels.length;
      var subs = {};
      models.forEach(function (m, i) {
        var part = F.partial && F.partial[m.id], cy = y0 + headH + i * rowH + barH / 2;
        var nameT = txt(svg, { x: labelW - 14, y: part ? cy - 1.5 : cy + 4.5, 'text-anchor': 'end',
          style: 'font-family:var(--sans);font-size:' + fs + 'px;font-weight:' + (m.ours ? 500 : 300) + ';fill:' + (m.ours ? 'var(--ink)' : 'var(--muted-2)') }, m.name);
        // Fallback tag under the name; replaced by a badge next to the value when that fits.
        if (part) subs[m.id] = { name: nameT, sub: txt(svg, { x: labelW - 14, y: cy + 12, 'text-anchor': 'end', style: 'font-family:var(--mono);font-size:10px;font-weight:500;letter-spacing:.6px;fill:var(--ink-soft)' }, part.toUpperCase()), y: cy + 4.5 };
      });
      panels.forEach(function (p, c) {
        var x0 = labelW + c * (colW + gap), span = colW - valueW;
        if (p.title) txt(svg, { x: x0, y: y0 + 12, style: 'font-family:var(--mono);font-size:11px;letter-spacing:1px;fill:var(--muted-2)' }, p.title.toUpperCase());
        el('line', { x1: x0 + 0.5, x2: x0 + 0.5, y1: y0 + headH - 4, y2: y0 + headH + models.length * rowH - (rowH - barH) + 4, style: 'stroke:var(--muted);stroke-width:1' }, svg);
        models.forEach(function (m, i) {
          var part = F.partial && F.partial[m.id];
          var y = y0 + headH + i * rowH, v = p.values[m.id], note = (p.notes && p.notes[m.id]) || part;
          var g = el('g', { 'class': 'row', tabindex: 0 }, svg);
          el('rect', { 'class': 'row-hit', x: x0 - 4, y: y - (rowH - barH) / 2, width: colW + 4, height: rowH, rx: 4 }, g);
          var label;
          if (v == null) {
            label = 'Pending';
            txt(g, { x: x0 + 8, y: y + barH / 2 + 4, style: 'font-family:var(--mono);font-size:11px;letter-spacing:.6px;fill:var(--muted)' }, 'PENDING');
          } else {
            var w = Math.max(2, v / max * span);
            el('path', { 'class': 'bar', d: barPath(x0 + 1, y, w, barH, 4), style: part ? 'fill:url(#' + hatchId + ');stroke:var(--bar-ours);stroke-width:1' : 'fill:' + (m.ours ? 'var(--bar-ours)' : 'var(--bar-other)') }, g);
            label = fmt(p, v) + (p.notes && p.notes[m.id] ? ' †' : '');
            var valT = txt(g, { x: x0 + 1 + w + 8, y: y + barH / 2 + 4.5, style: 'font-family:var(--mono);font-size:12px;font-variant-numeric:tabular-nums;font-weight:' + (m.ours ? 500 : 400) + ';fill:' + (m.ours ? 'var(--ink)' : 'var(--ink-soft)') }, label);
            if (part) {
              // Badge right after the value, where readers compare numbers.
              var BADGE_LS = 0.6, BADGE_PAD = 9;
              var bx = x0 + 1 + w + 8 + textWidth(valT, svg, width) + 10;
              var bt = txt(g, { x: bx + BADGE_PAD, y: y + barH / 2 + 3.8, style: 'font-family:var(--mono);font-size:10.5px;font-weight:500;letter-spacing:' + BADGE_LS + 'px;fill:var(--ink)' }, part.toUpperCase());
              // Painted width minus the trailing letter-space, so the ink sits centred in the pill.
              var bw = textWidth(bt, svg, width) - BADGE_LS + BADGE_PAD * 2;
              if (bx + bw <= width - 1) {
                var br = el('rect', { x: bx, y: y + 1, width: bw, height: barH - 2, rx: (barH - 2) / 2, style: 'fill:var(--bg);stroke:var(--ink-soft);stroke-width:1' });
                g.insertBefore(br, bt);
                var s = subs[m.id];
                if (s) { s.sub.remove(); s.name.setAttribute('y', s.y); delete subs[m.id]; }
              } else bt.remove();
            }
          }
          var tipValue = v == null ? 'Pending' : fmt(p, v) + (F.unit === 'bits per byte' ? ' bits per byte' : '');
          var tipName = m.name + (p.title ? ' · ' + p.title : '');
          g.setAttribute('aria-label', tipName + ': ' + label);
          g.addEventListener('pointermove', function (e) { var r = plot.getBoundingClientRect(); showTip(plot, e.clientX - r.left, e.clientY - r.top, tipValue, tipName, note); });
          g.addEventListener('pointerleave', hideTip);
          g.addEventListener('focus', function () { var r = plot.getBoundingClientRect(), s = width / r.width; showTip(plot, (x0 + span) / s, (y + barH / 2) / s, tipValue, tipName, note); });
          g.addEventListener('blur', hideTip);
        });
      });
    });
  }

  var lastW = new WeakMap();
  function drawCharts() {
    var plots = document.querySelectorAll('[data-chart]');
    plots.forEach(drawChart);
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function (entries) {
        entries.forEach(function (en) {
          var w = Math.round(en.contentRect.width);
          if (lastW.get(en.target) !== w) { lastW.set(en.target, w); drawChart(en.target); }
        });
      });
      plots.forEach(function (p) { ro.observe(p); });
    }
  }

  // Fonts affect label widths; redraw once they are in.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', drawCharts);
  else drawCharts();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { document.querySelectorAll('[data-chart]').forEach(drawChart); });
})();
