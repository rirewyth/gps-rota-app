/**
 * Interactive "Siste Kaybolma & Dönüş İzi" (Lost in Fog & Return Breadcrumb) canvas simulator.
 * Users walk/draw a path away from camp, drop heavy fog (no network), and trace their SQLite return route.
 */
export function initTrailSimulator({
  canvas,
  fogBtn,
  returnBtn,
  resetBtn,
  statusEl,
  onPing,
  onClickSound
}) {
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const CAMP = { x: 0.14, y: 0.78 };
  let points = [CAMP, { x: 0.28, y: 0.64 }, { x: 0.46, y: 0.52 }, { x: 0.68, y: 0.34 }];
  let fogDensity = 0.25;
  let isDrawing = false;
  let returning = false;
  let returnProgress = 0; // index float from points.length-1 down to 0
  let rafId = null;

  function toPx(pt) {
    return { x: pt.x * canvas.width, y: pt.y * canvas.height };
  }

  function addWaypoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0.06, Math.min(0.94, (clientX - rect.left) / rect.width));
    const ny = Math.max(0.1, Math.min(0.9, (clientY - rect.top) / rect.height));
    const last = points[points.length - 1];
    const dist = Math.hypot(nx - last.x, ny - last.y);
    if (dist < 0.045) return;

    returning = false;
    points.push({ x: nx, y: ny });
    if (points.length > 48) points.shift();
    updateStatus();
  }

  function updateStatus() {
    if (!statusEl) return;
    const steps = Math.max(0, points.length - 1);
    const meters = Math.round(steps * 115);
    if (returning) {
      statusEl.textContent = `DÖNÜŞ İZİ AKTİF • ${meters} M GERİ TAKİP`;
    } else if (fogDensity > 0.7) {
      statusEl.textContent = `YOĞUN SİS • ${points.length} SQLITE NOKTASI`;
    } else {
      statusEl.textContent = `ROTA KAYDI: ${points.length} NOKTA • ${meters} M`;
    }
  }

  function render() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Tactical dark topographic backdrop
    ctx.fillStyle = "#0F1317";
    ctx.fillRect(0, 0, w, h);

    // Subtle contour rings
    ctx.strokeStyle = "rgba(240, 239, 233, 0.06)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, w * 0.14 * i, h * 0.14 * i, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Predicted possible divergence branches from last point
    const last = points[points.length - 1];
    const lp = toPx(last);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(255, 138, 0, 0.45)";
    ctx.lineWidth = 1.5;
    [
      { dx: 48, dy: -24 },
      { dx: 52, dy: 18 }
    ].forEach((b) => {
      ctx.beginPath();
      ctx.moveTo(lp.x, lp.y);
      ctx.lineTo(Math.min(w - 14, lp.x + b.dx), Math.max(14, Math.min(h - 14, lp.y + b.dy)));
      ctx.stroke();
    });
    ctx.restore();

    // Recorded SQLite breadcrumb line
    if (points.length > 1) {
      ctx.beginPath();
      points.forEach((pt, idx) => {
        const p = toPx(pt);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = returning ? "#00E5B8" : "#FF5500";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Breadcrumb dots
      points.forEach((pt, idx) => {
        const p = toPx(pt);
        ctx.fillStyle = idx === 0 ? "#00E5B8" : "rgba(240, 239, 233, 0.85)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, idx === 0 ? 5 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Camp label
    const campPx = toPx(points[0]);
    ctx.fillStyle = "#00E5B8";
    ctx.font = "700 10px 'JetBrains Mono', monospace";
    ctx.fillText("GÜVENLİ KAMP", Math.max(8, campPx.x - 16), Math.min(h - 8, campPx.y + 16));

    // Fog overlay
    if (fogDensity > 0.05) {
      const fogGrad = ctx.createRadialGradient(w * 0.55, h * 0.45, 24, w * 0.55, h * 0.45, w * 0.7);
      fogGrad.addColorStop(0, `rgba(218, 224, 232, ${fogDensity * 0.34})`);
      fogGrad.addColorStop(1, `rgba(180, 190, 200, ${fogDensity * 0.56})`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Current hiker beacon (interpolates back to camp during return simulation)
    let hikerPos = lp;
    if (returning && points.length > 1) {
      returnProgress = Math.max(0, returnProgress - 0.035);
      const idx = Math.floor(returnProgress);
      const next = Math.min(points.length - 1, idx + 1);
      const frac = returnProgress - idx;
      const pA = toPx(points[idx]);
      const pB = toPx(points[next]);
      hikerPos = {
        x: pA.x + (pB.x - pA.x) * frac,
        y: pA.y + (pB.y - pA.y) * frac
      };
      if (returnProgress <= 0.01) {
        returning = false;
        if (statusEl) statusEl.textContent = "KAMP NOKTASINA GÜVENLE ULAŞILDI";
      }
    }

    ctx.fillStyle = "#FF5500";
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hikerPos.x, hikerPos.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    rafId = requestAnimationFrame(render);
  }

  canvas.addEventListener("pointerdown", (e) => {
    isDrawing = true;
    addWaypoint(e.clientX, e.clientY);
    onClickSound?.();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (isDrawing) addWaypoint(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", () => {
    isDrawing = false;
  });

  fogBtn?.addEventListener("click", () => {
    onClickSound?.();
    fogDensity = fogDensity > 0.7 ? 0.25 : 0.92;
    fogBtn.textContent = fogDensity > 0.7 ? "Sisi Dağıt" : "Sisi İndir (Şebekesiz)";
    updateStatus();
  });

  returnBtn?.addEventListener("click", () => {
    if (points.length < 2) return;
    onPing?.();
    returning = true;
    returnProgress = points.length - 1;
    updateStatus();
  });

  resetBtn?.addEventListener("click", () => {
    onClickSound?.();
    returning = false;
    fogDensity = 0.25;
    if (fogBtn) fogBtn.textContent = "Sisi İndir (Şebekesiz)";
    points = [CAMP, { x: 0.28, y: 0.64 }, { x: 0.46, y: 0.52 }, { x: 0.68, y: 0.34 }];
    updateStatus();
  });

  updateStatus();
  render();

  return {
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
    }
  };
}
