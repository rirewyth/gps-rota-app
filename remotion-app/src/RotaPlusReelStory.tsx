import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export interface ReelStoryProps {
  episode: number;
}

interface EpisodeConfig {
  accent: string;
  secondary: string;
  hudRight: string;
  s1Kicker: string;
  s1Line1: string;
  s1Line2: string;
  s1Sub: string;
  s2Eyebrow: string;
  s2Title1: string;
  s2Title2: string;
  s3Badge: string;
  s3Title1: string;
  s3Title2: string;
  s3Bullets: [string, string];
  outroTop: string;
  outroBold: string;
}

const EPISODES: Record<number, EpisodeConfig> = {
  2: {
    accent: "#FF3B1C",
    secondary: "#00FFCC",
    hudRight: "● DEPREM MODU",
    s1Kicker: "SAAT 04:17 • SARSINTI SONRASI",
    s1Line1: "KARANLIK.",
    s1Line2: "SESİNİ DUYUR.",
    s1Sub: "Enkaz altında veya afet anında enerjini koru.",
    s2Eyebrow: "AKUSTİK & FLAŞ UYARI",
    s2Title1: "DÜDÜK ÇAL.",
    s2Title2: "IŞIKLA SİNYAL VER.",
    s3Badge: "ENKAZ MODU AKTİF",
    s3Title1: "HAREKETSİZLİK",
    s3Title2: "OTOMATİK ALGILANDI",
    s3Bullets: ["✓ Akustik düdük & flaş sinyali", "✓ Deprem çantası & hayatta kalma sayacı"],
    outroTop: "Afet anında yalnız değilsin",
    outroBold: "HAZIR OL.",
  },
  3: {
    accent: "#FF8C00",
    secondary: "#00E5FF",
    hudRight: "● BAROMETRE AKTİF",
    s1Kicker: "RAKIM 2.400 M • BASINÇ DÜŞÜYOR",
    s1Line1: "FIRTINA",
    s1Line2: "YAKLAŞIYOR.",
    s1Sub: "Dağda hava dakikalar içinde değişebilir.",
    s2Eyebrow: "METEOROLOJİ RADARI",
    s2Title1: "836 hPa • -3°C",
    s2Title2: "ERKEN UYARI AL.",
    s3Badge: "TOPOGRAFİK ROTA",
    s3Title1: "GÜVENLİ İNİŞ",
    s3Title2: "ROTASI ÇİZİLDİ",
    s3Bullets: ["✓ Anlık barometrik fırtına uyarısı", "✓ Offline harita ve GPX rota kaydı"],
    outroTop: "Zirveye odaklan, gerisini planla",
    outroBold: "GÜVENDE KAL.",
  },
  4: {
    accent: "#00E5FF",
    secondary: "#FF5500",
    hudRight: "● 3 EKİP ÜYESİ",
    s1Kicker: "YOĞUN SİS • GÖRÜŞ 15 METRE",
    s1Line1: "EKİBİNDEN",
    s1Line2: "KOPMA.",
    s1Sub: "Görüş mesafesi düştüğünde yönünü kaybetme.",
    s2Eyebrow: "360° TAKTİK RADAR",
    s2Title1: "180 M KUZEYDOĞU",
    s2Title2: "ANLIK MESAFE & YÖN.",
    s3Badge: "CANLI EKİP HARİTASI",
    s3Title1: "TÜM EKİP",
    s3Title2: "TEK EKRANDA",
    s3Bullets: ["✓ Üyelerin irtifa ve pil durumu", "✓ Tek tıkla ekip alarmı ve mesaj"],
    outroTop: "Birlikte yürüyen ekip birlikte döner",
    outroBold: "BAĞLANTIDA KAL.",
  },
  5: {
    accent: "#22FF7A",
    secondary: "#FF5500",
    hudRight: "● OFFLİNE REHBER",
    s1Kicker: "ŞEBEKE YOK • SOĞUK HAVA",
    s1Line1: "İNTERNET YOK.",
    s1Line2: "BİLGİ YANINDA.",
    s1Sub: "Kritik anlarda yanlış müdahale riskini azalt.",
    s2Eyebrow: "HAYATTA KALMA PROTOKOLÜ",
    s2Title1: "DONMA & HİPOTERMİ",
    s2Title2: "ADIM ADIM REHBER.",
    s3Badge: "ÇEVRİMDIŞI ERİŞİM",
    s3Title1: "ŞEBEKE OLMASA DA",
    s3Title2: "HER AN HAZIR",
    s3Bullets: ["✓ Dağda kaybolma & ilk yardım adımları", "✓ 112 yönlendirmeli güvenli protokoller"],
    outroTop: "Doğru bilgi en güçlü ekipmandır",
    outroBold: "BİLGİLİ OL.",
  },
  6: {
    accent: "#FF5500",
    secondary: "#00FFCC",
    hudRight: "● MEDİKAL KÜNYE",
    s1Kicker: "ACİL MÜDAHALE ANI",
    s1Line1: "ZAMANLA",
    s1Line2: "YARIŞIRKEN.",
    s1Sub: "Sağlık bilgilerine saniyeler içinde ulaşılabilsin.",
    s2Eyebrow: "DİJİTAL SAĞLIK PROFİLİ",
    s2Title1: "KAN GRUBU • İLAÇLAR",
    s2Title2: "TEK DOKUNUŞTA.",
    s3Badge: "KÜNYE TANIMLI",
    s3Title1: "ACİL DURUM KİŞİN",
    s3Title2: "ANINDA HABERDAR",
    s3Bullets: ["✓ Güncel ilaç ve alerji notları", "✓ SOS anında acil kişiye hızlı iletişim"],
    outroTop: "Küçük bir hazırlık büyük fark yaratır",
    outroBold: "KÜNYENİ EKLE.",
  },
  7: {
    accent: "#A855F7",
    secondary: "#00FFCC",
    hudRight: "● VOX & GÜÇ MODU",
    s1Kicker: "UZUN PARKUR • PİL %8",
    s1Line1: "PİLİN AZ.",
    s1Line2: "YOLUN UZUN.",
    s1Sub: "Akıllı güç yönetimiyle bağlantını koru.",
    s2Eyebrow: "VOX SESLİ TELSİZ",
    s2Title1: "RÜZGAR FİLTRELİ",
    s2Title2: "ELLER SERBEST İLETİŞİM.",
    s3Badge: "ULTRA GÜÇ TASARRUFU",
    s3Title1: "GPS & TELSİZ",
    s3Title2: "KESİNTİSİZ DEVAM",
    s3Bullets: ["✓ Sese duyarlı VOX ekip telsizi", "✓ Uzun süreli arka plan rota takibi"],
    outroTop: "Her koşulda dayanıklı kal",
    outroBold: "DEVAM ET.",
  },
};

export const RotaPlusReelStory: React.FC<ReelStoryProps> = ({ episode = 2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ep = EPISODES[episode] || EPISODES[2];

  const s1Opacity = interpolate(frame, [0, 12, 80, 95], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s2Opacity = interpolate(frame, [90, 105, 190, 205], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s3Opacity = interpolate(frame, [200, 215, 320, 335], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s4Opacity = interpolate(frame, [330, 348, 450], [0, 1, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const s1Line1 = spring({ frame: frame - 5, fps, config: { damping: 14 } });
  const s1Line2 = spring({ frame: frame - 24, fps, config: { damping: 14 } });
  const s1Line3 = spring({ frame: frame - 44, fps, config: { damping: 14 } });
  const s2Text = spring({ frame: frame - 102, fps, config: { damping: 15 } });
  const s4Logo = spring({ frame: frame - 340, fps, config: { damping: 14 } });

  const radarAngle = (frame * 5.5) % 360;
  const wave1 = ((frame - 205) % 40) / 40;
  const wave2 = ((frame - 225) % 40) / 40;

  const particles = Array.from({ length: 22 }, (_, i) => ({
    x: ((i * 149 + frame * (2.2 + (i % 4))) % 1140) - 30,
    y: ((i * 233 + frame * (1.1 + (i % 3) * 0.6)) % 1960) - 20,
    r: 1.5 + (i % 3),
    opacity: 0.14 + (i % 4) * 0.07,
  }));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#06080B",
        color: "#FFFFFF",
        fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
        overflow: "hidden",
      }}
    >
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <linearGradient id="skyGradEp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#05070A" />
            <stop offset="55%" stopColor="#0E1520" />
            <stop offset="100%" stopColor="#06080B" />
          </linearGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#skyGradEp)" />
        <path
          d="M0 1420 L180 1200 L330 1310 L560 1040 L760 1260 L920 1130 L1080 1340 L1080 1920 L0 1920 Z"
          fill="#0B111A"
        />
        <path
          d="M0 1560 L240 1340 L430 1460 L660 1220 L870 1430 L1080 1290 L1080 1920 L0 1920 Z"
          fill="#070A0F"
          stroke="rgba(0,255,204,0.12)"
          strokeWidth="2"
        />
        {particles.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r={p.r}
            fill="#E2E8F0"
            opacity={p.opacity}
          />
        ))}
      </svg>

      {/* Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow: `inset 0 0 170px ${
            frame < 95 ? "rgba(255,59,28,0.24)" : "rgba(0,255,204,0.12)"
          }`,
          pointerEvents: "none",
        }}
      />

      {/* Top HUD */}
      <div
        style={{
          position: "absolute",
          top: 76,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: 2.4,
          zIndex: 10,
        }}
      >
        <span>
          ROTA<span style={{ color: "#FF5500" }}>+</span>
        </span>
        <span style={{ color: ep.secondary }}>{ep.hudRight}</span>
      </div>

      {/* SCENE 1 */}
      <AbsoluteFill
        style={{
          opacity: s1Opacity,
          justifyContent: "center",
          padding: "0 76px",
          zIndex: 5,
        }}
      >
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: 3.5,
            color: ep.accent,
            marginBottom: 24,
            opacity: s1Line1,
          }}
        >
          {ep.s1Kicker}
        </div>
        <div
          style={{
            fontSize: 92,
            fontWeight: 900,
            lineHeight: 1.02,
            letterSpacing: -2,
            transform: `translateY(${interpolate(s1Line1, [0, 1], [40, 0])}px)`,
            opacity: s1Line1,
          }}
        >
          {ep.s1Line1}
        </div>
        <div
          style={{
            fontSize: 84,
            fontWeight: 900,
            lineHeight: 1.06,
            letterSpacing: -1.5,
            color: ep.accent,
            marginTop: 18,
            transform: `translateY(${interpolate(s1Line2, [0, 1], [40, 0])}px)`,
            opacity: s1Line2,
          }}
        >
          {ep.s1Line2}
        </div>
        <div
          style={{
            fontSize: 33,
            color: "#CBD5E1",
            marginTop: 34,
            lineHeight: 1.4,
            opacity: s1Line3,
          }}
        >
          {ep.s1Sub}
        </div>
      </AbsoluteFill>

      {/* SCENE 2 */}
      <AbsoluteFill
        style={{
          opacity: s2Opacity,
          justifyContent: "center",
          alignItems: "center",
          padding: "0 68px",
          zIndex: 5,
        }}
      >
        <div
          style={{
            width: 420,
            height: 420,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 54,
          }}
        >
          <svg width="420" height="420" viewBox="0 0 420 420">
            <circle
              cx="210"
              cy="210"
              r="195"
              stroke="rgba(0,255,204,0.28)"
              strokeWidth="2"
              fill="rgba(0,255,204,0.03)"
            />
            <circle
              cx="210"
              cy="210"
              r="132"
              stroke="rgba(0,255,204,0.35)"
              strokeWidth="1.5"
              strokeDasharray="8 8"
              fill="none"
            />
            <circle
              cx="210"
              cy="210"
              r="70"
              stroke={ep.accent}
              strokeWidth="2"
              opacity="0.7"
              fill="none"
            />
            <g transform={`rotate(${radarAngle} 210 210)`}>
              <line
                x1="210"
                y1="210"
                x2="210"
                y2="18"
                stroke={ep.secondary}
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
            <circle cx="210" cy="210" r="14" fill={ep.accent} />
          </svg>
        </div>

        <div
          style={{
            textAlign: "center",
            transform: `translateY(${interpolate(s2Text, [0, 1], [30, 0])}px)`,
            opacity: s2Text,
          }}
        >
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 3,
              color: ep.secondary,
              marginBottom: 14,
            }}
          >
            {ep.s2Eyebrow}
          </div>
          <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.08 }}>
            {ep.s2Title1}
            <br />
            <span style={{ color: ep.accent }}>{ep.s2Title2}</span>
          </div>
        </div>
      </AbsoluteFill>

      {/* SCENE 3 */}
      <AbsoluteFill
        style={{
          opacity: s3Opacity,
          justifyContent: "center",
          alignItems: "center",
          padding: "0 68px",
          zIndex: 5,
        }}
      >
        <div
          style={{
            width: 320,
            height: 320,
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 48,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              border: `4px solid ${ep.accent}`,
              transform: `scale(${0.65 + wave1 * 1.1})`,
              opacity: Math.max(0, 1 - wave1),
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              border: `4px solid ${ep.secondary}`,
              transform: `scale(${0.65 + wave2 * 1.1})`,
              opacity: Math.max(0, 1 - wave2),
            }}
          />
          <div
            style={{
              width: 180,
              height: 180,
              borderRadius: "50%",
              backgroundColor: "#131924",
              border: `3px solid ${ep.accent}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 32,
              fontWeight: 900,
              color: "#FFFFFF",
              boxShadow: `0 0 50px ${ep.accent}66`,
            }}
          >
            ROTA+
          </div>
        </div>

        <div
          style={{
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 3,
            color: ep.accent,
            marginBottom: 18,
          }}
        >
          {ep.s3Badge}
        </div>
        <div
          style={{
            fontSize: 54,
            fontWeight: 900,
            textAlign: "center",
            lineHeight: 1.12,
          }}
        >
          {ep.s3Title1}
          <br />
          <span style={{ color: ep.secondary }}>{ep.s3Title2}</span>
        </div>

        <div
          style={{
            marginTop: 28,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            fontSize: 24,
            color: "#CBD5E1",
            textAlign: "center",
          }}
        >
          <div>{ep.s3Bullets[0]}</div>
          <div>{ep.s3Bullets[1]}</div>
        </div>
      </AbsoluteFill>

      {/* SCENE 4 */}
      <AbsoluteFill
        style={{
          opacity: s4Opacity,
          justifyContent: "center",
          alignItems: "center",
          padding: "0 72px",
          textAlign: "center",
          zIndex: 5,
        }}
      >
        <div
          style={{
            transform: `scale(${interpolate(s4Logo, [0, 1], [0.9, 1])})`,
          }}
        >
          <div
            style={{
              fontSize: 32,
              fontWeight: 700,
              color: "#94A3B8",
              marginBottom: 18,
            }}
          >
            {ep.outroTop}
          </div>
          <div
            style={{
              fontSize: 80,
              fontWeight: 900,
              lineHeight: 1.05,
              marginBottom: 44,
            }}
          >
            {ep.outroBold}
          </div>
          <div
            style={{
              fontSize: 88,
              fontWeight: 900,
              letterSpacing: 3,
              marginBottom: 18,
            }}
          >
            ROTA<span style={{ color: "#FF5500" }}>+</span>
          </div>
          <div
            style={{
              display: "inline-block",
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 3,
              color: "#00FFCC",
              padding: "10px 26px",
              borderRadius: 999,
              border: "1.5px solid rgba(0,255,204,0.45)",
              backgroundColor: "rgba(0,255,204,0.08)",
              marginBottom: 38,
            }}
          >
            EMNİYETTEYİM
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: "#FFFFFF",
              letterSpacing: 1,
            }}
          >
            acildurumapp.com
          </div>
          <div
            style={{
              fontSize: 18,
              color: "#94A3B8",
              marginTop: 10,
              letterSpacing: 2,
            }}
          >
            GOOGLE PLAY &amp; APP STORE
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
