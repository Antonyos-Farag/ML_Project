// Interactive Surge Lab — Simulator, Live Graphs & KaTeX Math
const demandEl = document.getElementById('demand');
const supplyEl = document.getElementById('supply');
const tempEl = document.getElementById('temp');
const daySelect = document.getElementById('daySelect');
const rainBtns = document.querySelectorAll('#rainBtns button');

let rainVal = 0;

rainBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    rainBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    rainVal = Number(btn.dataset.rain);
    updateAll();
  });
});

// Illustrative model approximations grounded in the 6 engineered features
function predictModels(d, s, tempC, rain, dayOfWeek) {
  const r = d / s;
  const logD = Math.log1p(d);
  const logS = Math.log1p(s);
  const isWeekend = dayOfWeek >= 5 ? 1 : 0;

  // 1. Linear Regression: weighted sum + clip(1.0)
  const rawLin = 0.72 + 0.38 * r + 0.09 * rain - 0.002 * tempC + 0.04 * logD - 0.03 * logS + 0.05 * isWeekend;
  const lin = Math.max(1.0, rawLin);

  // 2. Decision Tree (max_depth=8, min_samples_leaf=20): piecewise step function
  let tree = 1.0;
  if (r >= 1.55) tree = 1.58 + 0.08 * rain;
  else if (r >= 1.30) tree = 1.36 + 0.06 * rain;
  else if (r >= 1.05) tree = 1.18 + 0.05 * rain;
  else if (r >= 0.85) tree = 1.05 + 0.03 * rain;
  else tree = 1.00;
  if (isWeekend && r > 1.0) tree += 0.04;

  // 3. SVR (RBF kernel): smooth nonlinear S-curve
  const z = 2.6 * (r - 1.15) + 0.25 * rain + 0.12 * isWeekend - 0.005 * (tempC - 15);
  const svr = Math.max(1.0, 1.0 + 0.75 / (1 + Math.exp(-z)));

  return { lin, tree, svr, r, logD, logS, isWeekend };
}

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, w: rect.width, h: rect.height };
}

function drawSurgeCurve(d, s, tempC, rain, dayOfWeek) {
  const canvas = document.getElementById('surgeCurveCanvas');
  if (!canvas) return;
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);

  const pad = { l: 42, r: 16, t: 16, b: 30 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const rMin = 0.1, rMax = 2.2;
  const yMin = 0.95, yMax = 2.0;
  const toX = r => pad.l + ((r - rMin) / (rMax - rMin)) * pw;
  const toY = y => pad.t + ph - ((y - yMin) / (yMax - yMin)) * ph;

  // Shaded training range [0.2, 1.86]
  ctx.fillStyle = 'rgba(229, 179, 101, 0.08)';
  ctx.fillRect(toX(0.2), pad.t, toX(1.86) - toX(0.2), ph);

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  [1.0, 1.25, 1.5, 1.75].forEach(yv => {
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(yv));
    ctx.lineTo(w - pad.r, toY(yv));
    ctx.stroke();
    ctx.fillStyle = '#8fa098';
    ctx.font = '10px DM Sans, sans-serif';
    ctx.fillText(yv.toFixed(2) + 'x', 4, toY(yv) + 3);
  });

  // X-axis labels
  [0.2, 0.6, 1.0, 1.4, 1.86, 2.2].forEach(rv => {
    ctx.fillStyle = '#8fa098';
    ctx.font = '10px DM Sans, sans-serif';
    ctx.fillText(rv.toFixed(1), toX(rv) - 8, h - 8);
  });

  const steps = 90;
  const plotLine = (fn, color, width = 2.2) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const r = rMin + (i / steps) * (rMax - rMin);
      const y = Math.min(yMax, fn(r));
      const px = toX(r), py = toY(y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  plotLine(r => predictModels(r * s, s, tempC, rain, dayOfWeek).lin, '#e5b365', 2);
  plotLine(r => predictModels(r * s, s, tempC, rain, dayOfWeek).tree, '#7ec4a0', 2);
  plotLine(r => predictModels(r * s, s, tempC, rain, dayOfWeek).svr, '#ffffff', 2.5);

  // Current ratio marker
  const curR = Math.min(rMax, Math.max(rMin, d / s));
  ctx.strokeStyle = 'rgba(237, 189, 118, 0.65)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(toX(curR), pad.t);
  ctx.lineTo(toX(curR), pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawLogCurve() {
  const canvas = document.getElementById('logCurveCanvas');
  if (!canvas) return;
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);

  const pad = { l: 38, r: 16, t: 16, b: 28 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const toX = x => pad.l + (x / 300) * pw;
  const toY = y => pad.t + ph - (y / 6) * ph;

  ctx.strokeStyle = '#d5dcd2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + ph);
  ctx.lineTo(w - pad.r, pad.t + ph);
  ctx.stroke();

  ctx.strokeStyle = '#26423d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= 300; x += 3) {
    const px = toX(x), py = toY(Math.log1p(x));
    if (x === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = '#5d6b65';
  ctx.font = '11px DM Sans, sans-serif';
  ctx.fillText('ln(1 + x)', pad.l + 10, pad.t + 16);
  ctx.fillText('0', pad.l - 12, pad.t + ph + 4);
  ctx.fillText('300', w - pad.r - 20, pad.t + ph + 16);
}

function updateAll() {
  const d = +demandEl.value;
  const s = +supplyEl.value;
  const t = +tempEl.value;
  const day = +daySelect.value;

  const res = predictModels(d, s, t, rainVal, day);

  document.getElementById('demandOut').value = d;
  document.getElementById('supplyOut').value = s;
  document.getElementById('tempOut').value = t + ' °C';
  document.getElementById('ratio').textContent = res.r.toFixed(2);
  document.getElementById('dval').textContent = d;
  document.getElementById('sval').textContent = s;
  document.getElementById('dbar').style.width = (d / 300 * 100) + '%';
  document.getElementById('sbar').style.width = (s / 200 * 100) + '%';

  document.getElementById('featureReadout').textContent =
    `x = [r=${res.r.toFixed(2)}, rain=${rainVal}, T=${t}°C, ln(1+D)=${res.logD.toFixed(2)}, ln(1+S)=${res.logS.toFixed(2)}, weekend=${res.isWeekend}]`;

  document.getElementById('predLin').textContent = res.lin.toFixed(2) + '×';
  document.getElementById('predTree').textContent = res.tree.toFixed(2) + '×';
  document.getElementById('predSvr').textContent = res.svr.toFixed(2) + '×';

  document.getElementById('interpret').textContent =
    res.r > 1 ? `More requests than drivers (${res.r.toFixed(2)}×).` :
    res.r < 1 ? `More drivers than requests (${res.r.toFixed(2)}×).` :
    'Requests and available drivers are balanced (1.00×).';

  document.getElementById('warning').textContent =
    (res.r > 1.86 || res.r < 0.2 || s < 5)
      ? '⚠ Outside training range (ratio 0.2–1.86, drivers ≥ 5) — app.py flags this as extrapolation.'
      : '';

  drawSurgeCurve(d, s, t, rainVal, day);
}

// Model Tabs & Geometry Canvas
const modelData = {
  linear: {
    tag: 'THE INTERPRETABLE BASELINE',
    title: 'Linear Regression',
    text: 'A weighted sum of the six features. Each coefficient βⱼ describes how the predicted surge changes per unit increase in feature xⱼ, holding all others fixed.',
    formula: '$$\\hat{y} = \\beta_0 + \\sum_{j=1}^{6} \\beta_j x_j$$',
    objective: '$$\\min_{\\beta} \\sum_{i=1}^{n} (y_i - \\hat{y}_i)^2 \\quad \\text{(Ordinary Least Squares)}$$',
    detail: 'Fitted in linear_regression.py. Simple, fast, and transparent, but cannot bend to capture nonlinear saturation.',
    type: 'linear'
  },
  tree: {
    tag: 'THE RULE-BASED MODEL',
    title: 'Decision Tree Regressor',
    text: 'Recursively partitions the 6D feature space using axis-aligned thresholds. Each leaf outputs the mean target value of its training samples.',
    formula: '$$\\hat{y}(\\mathbf{x}) = \\frac{1}{|L(\\mathbf{x})|} \\sum_{i \\in L(\\mathbf{x})} y_i$$',
    objective: '$$\\text{Hyperparameters: } \\texttt{max\\_depth}=8,\\; \\texttt{min\\_samples\\_leaf}=20$$',
    detail: 'Fitted in decision_tree.py. Depth and leaf-size constraints prevent overfitting to noise.',
    type: 'tree'
  },
  svr: {
    tag: 'THE NONLINEAR KERNEL MODEL',
    title: 'Support Vector Regression (RBF)',
    text: 'Standardizes features first, then maps them into a high-dimensional space via an RBF kernel—fitting a smooth curve that ignores errors inside an ε-tube.',
    formula: '$$K(\\mathbf{x}, \\mathbf{x}\') = \\exp\\!\\left(-\\gamma \\|\\mathbf{x} - \\mathbf{x}\'\\|^2\\right)$$',
    objective: '$$\\text{Pipeline: } \\texttt{StandardScaler} \\to \\texttt{SVR}(C=1,\\; \\varepsilon=0.02,\\; \\gamma=\\text{scale})$$',
    detail: 'Fitted in svr.py with a chronological validation grid over C ∈ {0.5, 1, 5} and ε ∈ {0.01, 0.02, 0.05}.',
    type: 'svr'
  }
};

function drawModelGraph(type) {
  const canvas = document.getElementById('modelGraphCanvas');
  if (!canvas) return;
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);

  const pad = 32;
  ctx.strokeStyle = '#c5ccc0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(pad, 16);
  ctx.lineTo(pad, h - pad);
  ctx.lineTo(w - 16, h - pad);
  ctx.stroke();

  if (type === 'linear') {
    ctx.strokeStyle = '#ca9546';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pad + 12, h - pad - 20);
    ctx.lineTo(w - 24, 28);
    ctx.stroke();

    const pts = [[60, 175], [105, 165], [150, 125], [200, 128], [255, 82], [310, 72]];
    ctx.fillStyle = '#26423d';
    pts.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc((x / 360) * w, (y / 220) * h, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (type === 'tree') {
    ctx.strokeStyle = '#26423d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const steps = [[0.08, 0.82], [0.32, 0.82], [0.32, 0.62], [0.55, 0.62], [0.55, 0.38], [0.78, 0.38], [0.78, 0.20], [0.94, 0.20]];
    steps.forEach(([xr, yr], i) => {
      const px = pad + xr * (w - pad - 20);
      const py = 16 + yr * (h - pad - 20);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  } else {
    // SVR curve + epsilon tube
    const drawCurve = (offset, color, dash = []) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = offset === 0 ? 3.5 : 1.5;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const px = pad + 10 + t * (w - pad - 30);
        const py = (h - pad - 20) - (1 / (1 + Math.exp(-6 * (t - 0.5)))) * (h - pad - 50) + offset;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    drawCurve(-16, '#9cb0a5', [5, 5]);
    drawCurve(16, '#9cb0a5', [5, 5]);
    drawCurve(0, '#ca9546');
  }
}

function renderMath() {
  if (typeof renderMathInElement === 'function') {
    renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
}

document.querySelectorAll('[data-model]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-model]').forEach(b => b.setAttribute('aria-selected', String(b === btn)));
    const m = modelData[btn.dataset.model];
    document.getElementById('modelTag').textContent = m.tag;
    document.getElementById('modelTitle').textContent = m.title;
    document.getElementById('modelText').textContent = m.text;
    document.getElementById('modelFormula').innerHTML = m.formula;
    document.getElementById('modelObjective').innerHTML = m.objective;
    document.getElementById('modelDetail').textContent = m.detail;
    drawModelGraph(m.type);
    renderMath();
  });
});

[demandEl, supplyEl, tempEl, daySelect].forEach(el => el.addEventListener('input', updateAll));

// Preset scenario buttons
document.querySelectorAll('#presets button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#presets button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    demandEl.value = btn.dataset.d;
    supplyEl.value = btn.dataset.s;
    tempEl.value = btn.dataset.t;
    daySelect.value = btn.dataset.day;
    rainVal = Number(btn.dataset.r);
    rainBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.rain) === rainVal));
    updateAll();
  });
});

// Dark / Light theme toggle
const themeBtn = document.getElementById('themeToggle');
const savedTheme = localStorage.getItem('surge_theme');
if (savedTheme === 'dark') document.documentElement.dataset.theme = 'dark';
themeBtn?.addEventListener('click', () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'light' : 'dark';
  localStorage.setItem('surge_theme', isDark ? 'light' : 'dark');
});

window.addEventListener('load', () => {
  const m = modelData.linear;
  document.getElementById('modelFormula').innerHTML = m.formula;
  document.getElementById('modelObjective').innerHTML = m.objective;
  updateAll();
  drawLogCurve();
  drawModelGraph('linear');
  renderMath();
});

window.addEventListener('resize', () => {
  updateAll();
  drawLogCurve();
  const activeTab = document.querySelector('[data-model][aria-selected="true"]');
  if (activeTab) drawModelGraph(activeTab.dataset.model);
});
