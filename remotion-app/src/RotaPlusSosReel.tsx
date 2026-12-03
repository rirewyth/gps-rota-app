import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const BG = "#06080B";
const ORANGE = "#FF5500";
const RED = "#FF2E2E";
const CYAN = "#00FFCC";
const MUTED = "#94A3B8";

export const RotaPlusSosReel: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Scene opacities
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

  // Scene 1 kinetic lines
  const s1Line1 = spring({ frame: frame - 5, fps, config: { damping: 14 } });
  const s1Line2 = spring({ frame: frame - 24, fps, config: { damping: 14 } });
  const s1Line3 = spring({ frame: frame - 44, fps, config: { damping: 14 } });

  // Scene 2 satellite lock & sweep
  const radarAngle = (frame * 5.5) % 360;
  const s2Text = spring({ frame: frame - 102, fps, config: { damping: 15 } });

  // Scene 3 SOS shockwave & Morse
  const wave1 = ((frame - 205) % 40) / 40;
  const wave2 = ((frame - 225) % 40) / 40;
  const morseOn = Math.floor(frame / 6) % 2 === 0;

  // Scene 4 outro
  const s4Logo = spring({ frame: frame - 340, fps, config: { damping: 14 } });

  // Subtle drifting snow/wind particles
  const particles = Array.from({ length: 24 }, (_, i) => {
    const x = ((i * 137 + frame * (2.5 + (i % 4))) % 1140) - 30;
    const y = ((i * 251 + frame * (1.2 + (i % 3) * 0.6)) % 1960) - 20;
    const r = 1.5 + (i % 3);
    return { x, y, r, opacity: 0.15 + (i % 4) * 0.08 };
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: BG,
        color: "#FFFFFF",
        fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
        overflow: "hidden",
      }}
    >
      {/* Atmospheric twilight mountain backdrop */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#05070A" />
            <stop offset="55%" stopColor="#0E1520" />
            <stop offset="100%" stopColor="#06080B" />
          </linearGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#skyGrad)" />
        {/* Distant mountain ridges */}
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
        {/* Drifting wind/snow particles */}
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

      {/* Red alert vignette during Scene 1 & 3 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow:
            frame < 95 || (frame >= 200 && frame < 335)
              ? "inset 0 0 180px rgba(255,46,46,0.28)"
              : "inset 0 0 140px rgba(0,255,204,0.10)",
          pointerEvents: "none",
        }}
      />

      {/* Top micro HUD */}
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
          color: MUTED,
          zIndex: 10,
        }}
      >
        <span style={{ color: "#FFFFFF" }}>
          ROTA<span style={{ color: ORANGE }}>+</span>
        </span>
        <span style={{ color: frame < 95 ? RED : CYAN }}>
          {frame < 95 ? "● SİNYAL KAYBI" : "● GPS UYDU KİLİTLİ"}
        </span>
      </div>

      {/* SCENE 1: Dramatic Story Hook */}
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
            letterSpacing: 4,
            color: RED,
            marginBottom: 24,
            opacity: s1Line1,
          }}
        >
          SAAT 17:42 • RAKIM 2.543 M
        </div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 900,
            lineHeight: 1.02,
            letterSpacing: -2,
            transform: `translateY(${interpolate(s1Line1, [0, 1], [40, 0])}px)`,
            opacity: s1Line1,
          }}
        >
          SİNYAL YOK.
        </div>
        <div
          style={{
            fontSize: 84,
            fontWeight: 900,
            lineHeight: 1.06,
            letterSpacing: -1.5,
            color: ORANGE,
            marginTop: 18,
            transform: `translateY(${interpolate(s1Line2, [0, 1], [40, 0])}px)`,
            opacity: s1Line2,
          }}
        >
          HAVA KARARIYOR.
        </div>
        <div
          style={{
            fontSize: 34,
            color: "#CBD5E1",
            marginTop: 34,
            lineHeight: 1.4,
            opacity: s1Line3,
          }}
        >
          Böyle bir anda saniyeler bile değerlidir.
        </div>
      </AbsoluteFill>

      {/* SCENE 2: Satellite Lock & Radar Sweep */}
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
            width: 440,
            height: 440,
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 56,
          }}
        >
          <svg width="440" height="440" viewBox="0 0 440 440">
            <circle
              cx="220"
              cy="220"
              r="205"
              stroke="rgba(0,255,204,0.28)"
              strokeWidth="2"
              fill="rgba(0,255,204,0.03)"
            />
            <circle
              cx="220"
              cy="220"
              r="140"
              stroke="rgba(0,255,204,0.35)"
              strokeWidth="1.5"
              strokeDasharray="8 8"
              fill="none"
            />
            <circle
              cx="220"
              cy="220"
              r="75"
              stroke="rgba(255,85,0,0.55)"
              strokeWidth="2"
              fill="none"
            />
            <line
              x1="220"
              y1="15"
              x2="220"
              y2="425"
              stroke="rgba(255,255,255,0.12)"
            />
            <line
              x1="15"
              y1="220"
              x2="425"
              y2="220"
              stroke="rgba(255,255,255,0.12)"
            />
            <g transform={`rotate(${radarAngle} 220 220)`}>
              <line
                x1="220"
                y1="220"
                x2="220"
                y2="20"
                stroke={CYAN}
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
            <circle cx="220" cy="220" r="14" fill={ORANGE} />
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
              color: CYAN,
              marginBottom: 14,
            }}
          >
            40.0833° K • 29.1167° D
          </div>
          <div style={{ fontSize: 66, fontWeight: 900, lineHeight: 1.08 }}>
            PANİK YOK.
            <br />
            <span style={{ color: ORANGE }}>TEK DOKUNUŞ YETER.</span>
          </div>
        </div>
      </AbsoluteFill>

      {/* SCENE 3: SOS Shockwave & Action */}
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
            width: 340,
            height: 340,
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 56,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              border: `4px solid ${RED}`,
              transform: `scale(${0.65 + wave1 * 1.1})`,
              opacity: Math.max(0, 1 - wave1),
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              border: `4px solid ${ORANGE}`,
              transform: `scale(${0.65 + wave2 * 1.1})`,
              opacity: Math.max(0, 1 - wave2),
            }}
          />
          <div
            style={{
              width: 190,
              height: 190,
              borderRadius: "50%",
              background: "radial-gradient(circle, #FF4B1F, #991B1B)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 52,
              fontWeight: 900,
              boxShadow: "0 0 60px rgba(255,46,46,0.7)",
            }}
          >
            SOS
          </div>
        </div>

        <div
          style={{
            fontSize: 22,
            letterSpacing: 8,
            color: morseOn ? RED : "rgba(255,46,46,0.3)",
            fontWeight: 900,
            marginBottom: 22,
          }}
        >
          • • • — — — • • •
        </div>

        <div
          style={{
            fontSize: 54,
            fontWeight: 900,
            textAlign: "center",
            lineHeight: 1.12,
          }}
        >
          KOORDİNATLAR
          <br />
          <span style={{ color: CYAN }}>ANINDA İLETİLDİ</span>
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
          <div>✓ Acil kişilere GPS &amp; rakım SMS'i</div>
          <div>✓ Ekibe canlı harita uyarısı</div>
        </div>
      </AbsoluteFill>

      {/* SCENE 4: Outro */}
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
              color: MUTED,
              marginBottom: 18,
            }}
          >
            Bir gün ihtiyacın olursa
          </div>
          <div
            style={{
              fontSize: 82,
              fontWeight: 900,
              lineHeight: 1.05,
              marginBottom: 44,
            }}
          >
            HAZIR OL.
          </div>
          <div
            style={{
              fontSize: 88,
              fontWeight: 900,
              letterSpacing: 3,
              marginBottom: 18,
            }}
          >
            ROTA<span style={{ color: ORANGE }}>+</span>
          </div>
          <div
            style={{
              display: "inline-block",
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 3,
              color: CYAN,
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
              color: MUTED,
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
