import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const BG = "#0C0D0F";
const ORANGE = "#E8641C";
const CYAN = "#00E5FF";
const GREEN = "#22FF7A";
const MUTED = "#8E9299";

export const RotaPlusSosReel: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  const hookSpring = spring({
    frame: frame - 6,
    fps,
    config: { damping: 16, stiffness: 120 },
  });
  const hookY = interpolate(hookSpring, [0, 1], [40, 0]);

  const phoneSpring = spring({
    frame: frame - 32,
    fps,
    config: { damping: 18, stiffness: 100 },
  });
  const phoneY = interpolate(phoneSpring, [0, 1], [90, 0]);
  const phoneScale = interpolate(phoneSpring, [0, 1], [0.92, 1]);

  // SOS pulse rings (continuous)
  const pulse1 = ((frame - 40) % 45) / 45;
  const pulse2 = ((frame - 22) % 45) / 45;
  const sosSent = frame >= 150;

  // Callouts sequential entrance
  const calloutOpacities = [0, 1, 2].map((idx) =>
    interpolate(frame, [195 + idx * 18, 215 + idx * 18], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const calloutX = [0, 1, 2].map((idx) =>
    interpolate(frame, [195 + idx * 18, 215 + idx * 18], [-32, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  // Outro highlight
  const outroOpacity = interpolate(frame, [300, 325], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const callouts = [
    {
      title: "GPS koordinatlı SOS",
      desc: "Enlem, boylam ve rakım bilgisi SMS ile gider",
    },
    {
      title: "Sesli komut desteği",
      desc: "Eller serbestken de acil çağrı başlat",
    },
    {
      title: "Çevrimdışı protokoller",
      desc: "İnternet olmadan adım adım hayatta kalma rehberi",
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: BG,
        color: "#FFFFFF",
        fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
        padding: "86px 68px 72px 68px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        overflow: "hidden",
      }}
    >
      {/* Subtle warm radial glow */}
      <div
        style={{
          position: "absolute",
          right: -120,
          top: 480,
          width: 820,
          height: 820,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(232,100,28,0.20) 0%, rgba(232,100,28,0.05) 45%, transparent 72%)",
          pointerEvents: "none",
        }}
      />

      {/* Top bar */}
      <div
        style={{
          opacity: headerOpacity,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          zIndex: 2,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 5,
              height: 30,
              backgroundColor: ORANGE,
              borderRadius: 3,
            }}
          />
          <span
            style={{
              fontSize: 30,
              fontWeight: 900,
              letterSpacing: 2.2,
            }}
          >
            ROTA+
          </span>
        </div>
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 2,
            color: CYAN,
            padding: "8px 18px",
            borderRadius: 999,
            border: "1px solid rgba(0,229,255,0.4)",
            backgroundColor: "rgba(0,229,255,0.08)",
          }}
        >
          EMNİYETTEYİM
        </div>
      </div>

      {/* Hero Headline */}
      <div
        style={{
          transform: `translateY(${hookY}px)`,
          opacity: hookSpring,
          zIndex: 2,
          marginTop: 26,
        }}
      >
        <div
          style={{
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: 3.2,
            color: ORANGE,
            marginBottom: 16,
          }}
        >
          ACİL DURUM SİSTEMİ
        </div>
        <div
          style={{
            fontSize: 82,
            fontWeight: 900,
            lineHeight: 1.05,
            letterSpacing: -1.2,
          }}
        >
          <div style={{ color: ORANGE }}>Tek dokunuş.</div>
          <div style={{ color: "#FFFFFF" }}>Anında koordinat.</div>
        </div>
        <div
          style={{
            fontSize: 25,
            color: MUTED,
            marginTop: 18,
          }}
        >
          Sinyal zayıfken bile acil durum kişilerine ulaş.
        </div>
      </div>

      {/* Center iPhone Mockup */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          transform: `translateY(${phoneY}px) scale(${phoneScale})`,
          opacity: phoneSpring,
          zIndex: 2,
          marginTop: 16,
        }}
      >
        <div
          style={{
            width: 440,
            height: 760,
            backgroundColor: "#14161A",
            borderRadius: 54,
            border: "4px solid #2A2D34",
            padding: 14,
            boxShadow: "0 36px 95px rgba(0,0,0,0.88)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              flex: 1,
              backgroundColor: "#0B0D11",
              borderRadius: 42,
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {/* Phone Status */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 13,
                fontWeight: 700,
                color: "#E2E8F0",
              }}
            >
              <span>18:00</span>
              <div
                style={{
                  width: 108,
                  height: 26,
                  backgroundColor: "#000",
                  borderRadius: 999,
                }}
              />
              <span>5G</span>
            </div>

            {/* App Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 4,
              }}
            >
              <span style={{ fontSize: 16, fontWeight: 800 }}>
                ROTA+ <span style={{ color: ORANGE }}>SOS</span>
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: 999,
                  backgroundColor: sosSent
                    ? "rgba(34,255,122,0.14)"
                    : "rgba(232,100,28,0.16)",
                  color: sosSent ? GREEN : ORANGE,
                  border: `1px solid ${
                    sosSent ? "rgba(34,255,122,0.45)" : "rgba(232,100,28,0.45)"
                  }`,
                }}
              >
                {sosSent ? "SMS İLETİLDİ ✓" : "HAZIR"}
              </span>
            </div>

            {/* Pulsing SOS Card */}
            <div
              style={{
                background:
                  "linear-gradient(160deg, rgba(232,100,28,0.16), #151921)",
                border: "1px solid rgba(232,100,28,0.48)",
                borderRadius: 20,
                padding: "24px 16px",
                textAlign: "center",
                position: "relative",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: 1.6,
                  color: ORANGE,
                  marginBottom: 16,
                }}
              >
                ACİL DURUM ÇAĞRISI
              </div>
              <div
                style={{
                  width: 140,
                  height: 140,
                  margin: "0 auto",
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {frame >= 40 && (
                  <>
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: "50%",
                        border: `2px solid ${ORANGE}`,
                        transform: `scale(${0.7 + pulse1 * 0.7})`,
                        opacity: Math.max(0, 1 - pulse1),
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: "50%",
                        border: `2px solid ${ORANGE}`,
                        transform: `scale(${0.7 + pulse2 * 0.7})`,
                        opacity: Math.max(0, 1 - pulse2),
                      }}
                    />
                  </>
                )}
                <div
                  style={{
                    width: 102,
                    height: 102,
                    borderRadius: "50%",
                    background: "radial-gradient(circle, #FF4B1F, #B91C1C)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 28,
                    fontWeight: 900,
                    boxShadow: "0 0 32px rgba(232,100,28,0.65)",
                  }}
                >
                  SOS
                </div>
              </div>
              <div style={{ fontSize: 12, color: "#CBD5E1", marginTop: 14 }}>
                {sosSent
                  ? "Koordinatlar ve rakım acil kişilere iletildi"
                  : "3 sn basılı tutarak SMS & ekip alarmı gönder"}
              </div>
            </div>

            {/* GPS Telemetry Card */}
            <div
              style={{
                backgroundColor: "#151921",
                border: "1px solid #242A35",
                borderRadius: 16,
                padding: 16,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: 1.5,
                  color: MUTED,
                  marginBottom: 6,
                }}
              >
                ANLIK KONUM &amp; RAKIM
              </div>
              <div style={{ fontSize: 20, fontWeight: 900 }}>
                40.0833° K, 29.1167° D
              </div>
              <div style={{ fontSize: 13, color: GREEN, marginTop: 4 }}>
                ▲ 2.543 m • GPS Uydu Bağlı
              </div>
            </div>

            {/* Medical Card */}
            <div
              style={{
                backgroundColor: "#151921",
                border: "1px solid rgba(0,229,255,0.35)",
                borderRadius: 16,
                padding: 16,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: 1.5,
                  color: CYAN,
                  marginBottom: 6,
                }}
              >
                MEDİKAL KÜNYE &amp; EKİP
              </div>
              <div style={{ fontSize: 17, fontWeight: 800 }}>
                Acil Sağlık Bilgisi Hazır
              </div>
              <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 4 }}>
                Ekip haritasında konum canlı paylaşılıyor
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Feature Callouts */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 20,
          zIndex: 2,
          marginTop: 12,
        }}
      >
        {callouts.map((c, idx) => (
          <div
            key={c.title}
            style={{
              opacity: calloutOpacities[idx],
              transform: `translateX(${calloutX[idx]}px)`,
              display: "flex",
              alignItems: "flex-start",
              gap: 16,
            }}
          >
            <div
              style={{
                width: 4,
                height: 48,
                backgroundColor: ORANGE,
                borderRadius: 2,
                flexShrink: 0,
              }}
            />
            <div>
              <div style={{ fontSize: 24, fontWeight: 800 }}>{c.title}</div>
              <div style={{ fontSize: 18, color: MUTED, marginTop: 2 }}>
                {c.desc}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div
        style={{
          borderTop: "1px solid #1E2024",
          paddingTop: 20,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          opacity: Math.max(0.6, outroOpacity),
          zIndex: 2,
        }}
      >
        <div
          style={{
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: 2,
            color: "#CBD5E1",
          }}
        >
          acildurumapp.com
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 900,
            letterSpacing: 1.5,
            color: ORANGE,
          }}
        >
          ROTA+
        </div>
      </div>
    </AbsoluteFill>
  );
};
