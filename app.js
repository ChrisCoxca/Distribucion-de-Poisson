/* =============================================
   Torre de Control — Poisson Dashboard
   app.js
   ============================================= */

/* --------------------------------------------------
   1. UTILIDADES MATEMÁTICAS
   -------------------------------------------------- */

/**
 * Logaritmo de factorial usando cache para eficiencia.
 * Permite calcular Poisson con μ muy grandes sin overflow.
 */
const logFact = (function () {
  const cache = [0]; // log(0!) = 0
  return function (n) {
    if (cache[n] !== undefined) return cache[n];
    for (let i = cache.length; i <= n; i++) {
      cache[i] = cache[i - 1] + Math.log(i);
    }
    return cache[n];
  };
})();

/**
 * P(X = k) para una distribución Poisson con media μ.
 * Usa el espacio logarítmico para evitar underflow/overflow.
 * @param {number} mu  - Media (λ·t)
 * @param {number} k   - Valor exacto de X
 * @returns {number}
 */
function poisson(mu, k) {
  if (k < 0 || mu <= 0) return 0;
  return Math.exp(-mu + k * Math.log(mu) - logFact(k));
}

/**
 * F(k) = P(X ≤ k) — CDF acumulada hasta k inclusive.
 * @param {number} mu
 * @param {number} k
 * @returns {number}
 */
function poissonCDF(mu, k) {
  let sum = 0;
  for (let i = 0; i <= k; i++) {
    sum += poisson(mu, i);
  }
  return Math.min(sum, 1);
}

/* --------------------------------------------------
   2. ESTADO GLOBAL
   -------------------------------------------------- */
let lambda = 6;
let t = 1;
let chart = null;

/* --------------------------------------------------
   3. GRÁFICA DE DISTRIBUCIÓN (Chart.js)
   -------------------------------------------------- */

/**
 * Construye o reconstruye la gráfica de barras de la distribución
 * de Poisson para el μ actual, resaltando P(X ≥ 4).
 * @param {number} mu
 */
function buildChart(mu) {
  const maxX = Math.max(Math.ceil(mu * 2.5), 15);
  const labels = [];
  const exactData = [];
  const highlightData = [];

  for (let x = 0; x <= maxX; x++) {
    labels.push(x);
    const p = poisson(mu, x);
    exactData.push(p);
    highlightData.push(x >= 4 ? p : 0);
  }

  const ctx = document.getElementById('pChart').getContext('2d');

  if (chart) {
    chart.destroy();
  }

  chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'P(X=x)',
          data: exactData,
          backgroundColor: 'rgba(0, 180, 255, 0.35)',
          borderColor: 'rgba(0, 180, 255, 0.8)',
          borderWidth: 1,
          borderRadius: 2,
        },
        {
          label: 'P(X≥4)',
          data: highlightData,
          backgroundColor: 'rgba(0, 255, 136, 0.4)',
          borderColor: 'rgba(0, 255, 136, 0.9)',
          borderWidth: 1,
          borderRadius: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 350 },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              return ' ' + ctx.dataset.label + ': ' + ctx.parsed.y.toFixed(5);
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: '#4a7a9b',
            font: { size: 10 },
            maxTicksLimit: 18,
            autoSkip: true,
          },
          grid: { color: 'rgba(0, 180, 255, 0.05)' },
          border: { color: 'rgba(0, 180, 255, 0.2)' },
        },
        y: {
          ticks: {
            color: '#4a7a9b',
            font: { size: 10 },
            callback: (v) => v.toFixed(3),
          },
          grid: { color: 'rgba(0, 180, 255, 0.08)' },
          border: { color: 'rgba(0, 180, 255, 0.2)' },
        },
      },
    },
  });
}

/* --------------------------------------------------
   4. ACTUALIZACIÓN DE MÉTRICAS Y DETALLE
   -------------------------------------------------- */

/**
 * Recalcula todas las probabilidades y actualiza el DOM.
 */
function update() {
  const mu1 = lambda * 1;   // μ para t = 1 hora
  const mu8 = lambda * 8;   // μ para t = 8 horas (día laboral)
  const muT = lambda * t;   // μ para el t del slider

  /* Preguntas del problema */
  const p1 = poisson(mu1, 4);             // P(X=4), t=1
  const p2 = 1 - poissonCDF(mu1, 3);      // P(X≥4), t=1
  const p3 = 1 - poissonCDF(mu8, 50);     // P(X≥51), t=8

  /* Tarjetas de métricas */
  document.getElementById('m1').textContent = p1.toFixed(5);
  document.getElementById('m2').textContent = p2.toFixed(5);
  document.getElementById('m3').textContent = p3.toFixed(5);

  document.getElementById('m1s').textContent = 'μ = ' + mu1.toFixed(1);
  document.getElementById('m2s').textContent = '1 − P(X≤3), μ = ' + mu1.toFixed(1);
  document.getElementById('m3s').textContent = 'μ = ' + mu8.toFixed(1);

  /* Píldora de μ actual */
  document.getElementById('mu-val').textContent = muT.toFixed(1);

  /* Gráfica */
  buildChart(muT);

  /* Tabla de detalle */
  const rows = [
    ['P(X=4), t=1h, μ=' + mu1.toFixed(1), p1.toFixed(6)],
    ['P(X≥4), t=1h, μ=' + mu1.toFixed(1), p2.toFixed(6)],
    ['P(X≤3), t=1h (complemento)', poissonCDF(mu1, 3).toFixed(6)],
    ['P(X≥51), t=8h, μ=' + mu8.toFixed(1), p3.toFixed(6)],
    ['P(X=μ≈' + Math.round(muT) + '), t=' + t + 'h', poisson(muT, Math.round(muT)).toFixed(6)],
  ];

  document.getElementById('detail-rows').innerHTML = rows
    .map(
      ([q, a]) =>
        `<div class="prob-row">
          <span class="prob-q">${q}</span>
          <span class="prob-ans">${a}</span>
        </div>`
    )
    .join('');

  /* Actualiza aviones en el radar */
  spawnPlanes(Math.min(lambda, 12));
}

/* --------------------------------------------------
   5. RADAR ANIMADO
   -------------------------------------------------- */
const rdrCanvas = document.getElementById('rdrCanvas');
let planes = [];
let sweepAngle = 0;
let rafId = null;

/**
 * Ajusta la resolución del canvas al DPR del dispositivo.
 */
function initRadar() {
  const dpr = window.devicePixelRatio || 1;
  const sz = rdrCanvas.offsetWidth || 220;
  rdrCanvas.width = sz * dpr;
  rdrCanvas.height = sz * dpr;
  rdrCanvas.style.width = sz + 'px';
  rdrCanvas.style.height = sz + 'px';
}

/**
 * Crea n aviones con posiciones y velocidades aleatorias.
 * Los primeros 4 se marcan en verde (P(X=4)), el resto en azul.
 * @param {number} n
 */
function spawnPlanes(n) {
  planes = [];
  for (let i = 0; i < n; i++) {
    planes.push({
      ang: Math.random() * Math.PI * 2,
      r: 0.65 + Math.random() * 0.3,
      spd: 0.003 + Math.random() * 0.004,
      col: i < 4 ? '#00ff88' : '#00aaff',
    });
  }
}

/**
 * Loop de animación del radar.
 * Dibuja: fondo, anillos, líneas de cuadrícula, barrido y aviones.
 */
function drawRadar() {
  const c = rdrCanvas.getContext('2d');
  const W = rdrCanvas.width;
  const H = rdrCanvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.min(W, H) / 2 - 6;

  /* Fondo circular */
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#040d1a';
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();

  /* Anillos concéntricos */
  for (let i = 1; i <= 4; i++) {
    c.strokeStyle = 'rgba(0, 180, 255, 0.15)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cy, (R * i) / 4, 0, Math.PI * 2);
    c.stroke();
  }

  /* Líneas de cuadrícula radial */
  c.strokeStyle = 'rgba(0, 180, 255, 0.1)';
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    c.stroke();
  }

  /* Barrido (sweep) con gradiente lineal */
  c.save();
  c.translate(cx, cy);
  c.rotate(sweepAngle);
  const sg = c.createLinearGradient(0, 0, R, 0);
  sg.addColorStop(0, 'rgba(0, 255, 100, 0.5)');
  sg.addColorStop(1, 'rgba(0, 255, 100, 0)');
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, R, -0.45, 0);
  c.closePath();
  c.fillStyle = sg;
  c.fill();
  c.restore();

  /* Línea de barrido */
  c.strokeStyle = 'rgba(0, 229, 255, 0.9)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(cx, cy);
  c.lineTo(cx + Math.cos(sweepAngle) * R, cy + Math.sin(sweepAngle) * R);
  c.stroke();

  /* Aviones */
  planes.forEach((p) => {
    p.r -= p.spd;
    if (p.r < 0.05) {
      p.r = 0.8 + Math.random() * 0.15;
      p.ang = Math.random() * Math.PI * 2;
    }
    const px = cx + Math.cos(p.ang) * p.r * R;
    const py = cy + Math.sin(p.ang) * p.r * R;

    /* Halo */
    c.fillStyle = p.col.replace(')', ', 0.25)').replace('rgb', 'rgba');
    c.beginPath();
    c.arc(px, py, 7, 0, Math.PI * 2);
    c.fill();

    /* Punto central */
    c.fillStyle = p.col;
    c.beginPath();
    c.arc(px, py, 3.5, 0, Math.PI * 2);
    c.fill();
  });

  /* Borde exterior */
  c.strokeStyle = 'rgba(0, 229, 255, 0.6)';
  c.lineWidth = 1;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.stroke();

  /* Centro */
  c.fillStyle = 'rgba(0, 180, 255, 0.8)';
  c.beginPath();
  c.arc(cx, cy, 4, 0, Math.PI * 2);
  c.fill();

  sweepAngle += 0.018;
  rafId = requestAnimationFrame(drawRadar);
}

/* --------------------------------------------------
   6. EVENTOS DE CONTROLES
   -------------------------------------------------- */

document.getElementById('sl-lambda').addEventListener('input', (e) => {
  lambda = Number(e.target.value);
  document.getElementById('lbl-lambda').textContent = lambda;
  update();
});

document.getElementById('sl-t').addEventListener('input', (e) => {
  t = Number(e.target.value);
  document.getElementById('lbl-t').textContent = t;
  update();
});

/* --------------------------------------------------
   7. INICIALIZACIÓN
   -------------------------------------------------- */

window.addEventListener('load', () => {
  initRadar();
  drawRadar();
  update();
});
