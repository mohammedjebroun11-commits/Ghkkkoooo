// ============ UI helpers: toast, modal, chart ============
export function toast(msg, kind = "") {
  const root = document.getElementById("toast-root");
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

export function modal(html, onMount) {
  const root = document.getElementById("modal-root");
  root.innerHTML = `<div class="modal-back"><div class="modal fade-in">${html}</div></div>`;
  root.querySelector(".modal-back").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeModal(); });
  if (onMount) onMount(root.querySelector(".modal"));
  return () => closeModal();
}

export function closeModal() { document.getElementById("modal-root").innerHTML = ""; }

export function drawLineChart(canvas, series, { color = "#8b6cff", fill = "rgba(109,74,255,.15)" } = {}) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 300, h = canvas.clientHeight || 200;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  if (series.length < 2) return;
  const vals = series.map(p => p.v);
  const min = Math.min(...vals), max = Math.max(...vals);
  const pad = (max - min) * 0.15 || 1;
  const lo = min - pad, hi = max + pad;
  const X = i => (i / (series.length - 1)) * (w - 20) + 10;
  const Y = v => h - 22 - ((v - lo) / (hi - lo)) * (h - 40);
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--border") || "#ddd";
  ctx.lineWidth = 1;
  for (let g = 0; g <= 3; g++) {
    const y = 10 + (g / 3) * (h - 32);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.beginPath();
  series.forEach((p, i) => { i ? ctx.lineTo(X(i), Y(p.v)) : ctx.moveTo(X(i), Y(p.v)); });
  ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineTo(X(series.length - 1), h - 22); ctx.lineTo(X(0), h - 22); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.fillStyle = color;
  series.forEach((p, i) => { ctx.beginPath(); ctx.arc(X(i), Y(p.v), 3.5, 0, Math.PI * 2); ctx.fill(); });
}

export function drawBarChart(canvas, values, labels, { color = "#34d399" } = {}) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 300, h = canvas.clientHeight || 200;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  if (!values.length) return;
  const max = Math.max(...values, 1);
  const n = values.length;
  const bw = Math.min(36, (w - 20) / n * 0.6);
  const gap = (w - 20) / n;
  ctx.font = "10px sans-serif";
  values.forEach((v, i) => {
    const bh = (v / max) * (h - 42);
    const x = 10 + i * gap + (gap - bw) / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, h - 26 - bh, bw, bh, 6);
    ctx.fill();
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--text-soft") || "#888";
    const lbl = labels[i] || "";
    ctx.textAlign = "center";
    ctx.fillText(lbl, x + bw / 2, h - 10);
  });
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
