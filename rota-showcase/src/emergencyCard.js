/**
 * Generates a high-resolution (1200x675) printable / shareable ROTA+ Emergency & Team Readiness PNG Card.
 */
export function downloadEmergencyCardPNG({
  name,
  blood,
  ice,
  activityLabel,
  people,
  days,
  mapsText,
  observersText,
  moduleText
}) {
  const w = 1200;
  const h = 675;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Base Obsidian Card
  ctx.fillStyle = "#0B0C0E";
  ctx.fillRect(0, 0, w, h);

  // Diagonal HALDEN-style safety orange accent slash
  ctx.fillStyle = "#FF5500";
  ctx.beginPath();
  ctx.moveTo(w * 0.72, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w * 0.58, h);
  ctx.closePath();
  ctx.fill();

  // Top Header Strip
  ctx.fillStyle = "#F0EFE9";
  ctx.font = "800 44px 'Barlow Condensed', Arial, sans-serif";
  ctx.fillText("ROTA+", 56, 76);
  ctx.fillStyle = "#FF5500";
  ctx.font = "700 18px 'JetBrains Mono', monospace";
  ctx.fillText("EMNİYETTEYİM • ACİL DURUM & EKİP HAZIRLIK KARTI", 190, 72);

  // Divider line
  ctx.strokeStyle = "rgba(240, 239, 233, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 102);
  ctx.lineTo(w - 56, 102);
  ctx.stroke();

  // Left Info Panel
  const drawField = (label, value, x, y, valueColor = "#FFFFFF") => {
    ctx.fillStyle = "rgba(240, 239, 233, 0.58)";
    ctx.font = "700 15px 'JetBrains Mono', monospace";
    ctx.fillText(label, x, y);
    ctx.fillStyle = valueColor;
    ctx.font = "700 28px 'Inter', Arial, sans-serif";
    ctx.fillText(value, x, y + 34);
  };

  drawField("AD SOYAD / EKİP", (name || "ROTA+ KULLANICISI").toUpperCase(), 56, 155);
  drawField("KAN GRUBU", blood || "BELİRTİLMEDİ", 56, 250, "#FF5500");
  drawField("ACİL DURUM KİŞİSİ (ICE)", ice || "112 / AFAD + AİLE KONTAĞI", 320, 250, "#00E5B8");

  drawField("SENARYO & SÜRE", `${activityLabel} • ${people} Kişi • ${days} Gün`, 56, 355);
  drawField("ÇEVRİMDIŞI PAKET & GÖZLEMCİ", `${mapsText} • ${observersText}`, 56, 450);
  drawField("KRİTİK SİSTEM MODÜLÜ", moduleText, 56, 545, "#00E5B8");

  // Right White Summary Card
  ctx.fillStyle = "#F0EFE9";
  ctx.fillRect(w * 0.72, 130, 290, 415);

  ctx.fillStyle = "#111315";
  ctx.font = "800 26px 'Barlow Condensed', Arial, sans-serif";
  ctx.fillText("112 / AFAD PROTOKOLÜ", w * 0.72 + 24, 178);

  ctx.font = "600 16px 'Inter', Arial, sans-serif";
  const checklist = [
    "• Çevrimdışı harita yüklü",
    "• Gözlemci SMS izni aktif",
    "• Barometre uyarısı açık",
    "• Enkaz düdüğü & mors hazır",
    "• Yedek powerbank kontrolü"
  ];
  checklist.forEach((line, idx) => {
    ctx.fillText(line, w * 0.72 + 24, 230 + idx * 42);
  });

  ctx.fillStyle = "#FF5500";
  ctx.fillRect(w * 0.72 + 24, 452, 242, 58);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 17px 'JetBrains Mono', monospace";
  ctx.fillText("ACİL HAT: 112 / AFAD", w * 0.72 + 44, 488);

  // Footer Disclaimer
  ctx.fillStyle = "rgba(240, 239, 233, 0.75)";
  ctx.font = "500 14px 'JetBrains Mono', monospace";
  ctx.fillText(
    "Not: ROTA+ yardımcı bir güvenlik aracıdır; hayati acil durumlarda resmî yardım kanalları (112) esastır.",
    56,
    h - 32
  );

  const link = document.createElement("a");
  link.download = "rota-plus-acil-durum-karti.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
  return true;
}
