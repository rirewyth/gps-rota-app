import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import proReelsMetadata from "./pro_reels_metadata.json";
import turkeyMapPaths from "./assets/maps/turkey_map_paths.json";

export type ProReelId = "showcase01" | "ep06" | "ep07";

export interface RotaPlusProReelProps {
  episodeId?: ProReelId;
}

interface SceneTiming {
  start: number;
  duration: number;
  voiceDelay: number;
}

interface EpisodeConfig {
  hudTag: string;
  s1Kicker: string;
  s1TitleTop: string;
  s1TitleAccent: string;
  s2Title: string;
  s2Image: string;
  s2Chips: { label: string; value: string; accent: string }[];
  s3Title: string;
  s3Image: string;
  s3SecondaryImage?: string;
  s3Chips: { label: string; value: string; accent: string }[];
  s4Headline: string;
  s4Sub: string;
}

const EPISODES: Record<ProReelId, EpisodeConfig> = {
  showcase01: {
    hudTag: "ROTA+ · OFFLINE DAĞCILIK & AFET",
    s1Kicker: "HAZIRLIK TEK MERKEZDE",
    s1TitleTop: "DOĞADA VE ACİL",
    s1TitleAccent: "DURUMDA KONTROL",
    s2Title: "CANLI KOKPİT & HARİTA",
    s2Image: "rotaplus/s01_kokpit.jpg",
    s2Chips: [
      { label: "ÇEVRİMDIŞI HARİTA", value: "Şebekesiz Rota", accent: "#00FFCC" },
      { label: "TELEMETRİ", value: "Rakım & Basınç", accent: "#FF5500" },
      { label: "PUSULA", value: "Anlık Yön & Eğim", accent: "#38BDF8" },
    ],
    s3Title: "HIZLI SOS & AFET ARAÇLARI",
    s3Image: "rotaplus/s07_sos.jpg",
    s3SecondaryImage: "rotaplus/s03_rota.jpg",
    s3Chips: [
      { label: "TEK DOKUNUŞ SOS", value: "GPS Koordinat İletimi", accent: "#FF3B30" },
      { label: "SENSÖR", value: "Onaylı Hareketsizlik", accent: "#FF5500" },
      { label: "AFET SETİ", value: "Güvendeyim & Düdük", accent: "#00FFCC" },
    ],
    s4Headline: "HAZIRLIK YOLA ÇIKMADAN BAŞLAR",
    s4Sub: "ROTA+ şimdi App Store ve Google Play'de",
  },
  ep06: {
    hudTag: "ROTA+ · ACİL HAZIRLIK",
    s1Kicker: "KRİTİK İLK SANİYELER",
    s1TitleTop: "BİLGİLERİN HER AN",
    s1TitleAccent: "ELİNİN ALTINDA",
    s2Title: "ACİL KİMLİK & GÜVENDEYİM",
    s2Image: "rotaplus/s04_deprem.jpg",
    s2Chips: [
      { label: "MEDİKAL KÜNYE", value: "Kan Grubu & Alerji", accent: "#FF5500" },
      { label: "GÜVENDEYİM", value: "Tek Tuş Durum Bildir", accent: "#00FFCC" },
      { label: "İLAÇ & NOTLAR", value: "Çevrimdışı Kart", accent: "#38BDF8" },
    ],
    s3Title: "HIZLI SOS KOORDİNATI",
    s3Image: "rotaplus/s07_sos.jpg",
    s3Chips: [
      { label: "ACİL KİŞİLER", value: "Önceden Kayıtlı Liste", accent: "#FF3B30" },
      { label: "CANLI KONUM", value: "Enlem / Boylam Linki", accent: "#00FFCC" },
      { label: "SESLİ İKAZ", value: "Yüksek Desibel Düdük", accent: "#FF5500" },
    ],
    s4Headline: "KÜÇÜK BİR HAZIRLIK BÜYÜK FARK",
    s4Sub: "Acil profilini ROTA+ içinde şimdi güncelle",
  },
  ep07: {
    hudTag: "ROTA+ · EKİP & REHBER",
    s1Kicker: "EKİP VE SAHA KOORDİNASYONU",
    s1TitleTop: "GRUBUNLA AYNI",
    s1TitleAccent: "EKRANDA KAL",
    s2Title: "SESLİ TELSİZ & ODALAR",
    s2Image: "rotaplus/s08_telsiz.jpg",
    s2Chips: [
      { label: "BAS-KONUŞ", value: "Anlık Sesli Telsiz", accent: "#FF5500" },
      { label: "EKİP ODALARI", value: "Ayrı Parkur Kanalları", accent: "#00FFCC" },
      { label: "GRUP SENKRONU", value: "Canlı Üye Durumu", accent: "#38BDF8" },
    ],
    s3Title: "ÇEVRİMDIŞI SAHA REHBERİ",
    s3Image: "rotaplus/s06_rehber.jpg",
    s3Chips: [
      { label: "İLK YARDIM", value: "Adım Adım Kılavuz", accent: "#00FFCC" },
      { label: "DAĞCILIK", value: "Hava & Ekipman Notu", accent: "#FF5500" },
      { label: "ŞEBEKESİZ", value: "İnternetsiz Erişim", accent: "#38BDF8" },
    ],
    s4Headline: "HER KOŞULDA HAZIRLIKLI OL",
    s4Sub: "ROTA+ ile ekibini ve rotanı güvenceye al",
  },
};

const PAD_FRAMES = 18;
const FPS = 30;

function computeTimings(episodeId: ProReelId): SceneTiming[] {
  const meta = proReelsMetadata[episodeId];
  const keys = ["s1", "s2", "s3", "s4"] as const;
  let cursor = 0;
  return keys.map((k) => {
    const dur = Math.ceil(meta[k].durationSec * FPS) + PAD_FRAMES;
    const timing: SceneTiming = {
      start: cursor,
      duration: dur,
      voiceDelay: 6,
    };
    cursor += dur;
    return timing;
  });
}

export function getProReelDurationFrames(
  episodeId: ProReelId = "showcase01"
): number {
  const timings = computeTimings(episodeId);
  return timings.reduce((acc, t) => acc + t.duration, 0);
}

function formatBrandText(text: string): string {
  return text.replace(/Rota Plus'ı/g, "ROTA+'ı").replace(/Rota Plus'ta/g, "ROTA+'ta").replace(/Rota Plus/g, "ROTA+");
}

const FONT_HEADING = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const FONT_BODY = '"Segoe UI", Arial, sans-serif';

const BEACON_POINTS = [
  { name: "KAÇKAR", x: 765, y: 88, delay: 4 },
  { name: "ERCİYES", x: 472, y: 235, delay: 10 },
  { name: "AĞRI", x: 845, y: 155, delay: 16 },
  { name: "ULUDAĞ", x: 165, y: 138, delay: 22 },
  { name: "ALADAĞLAR", x: 455, y: 315, delay: 28 },
];

const AmbientBackdrop: React.FC<{ frame: number }> = ({ frame }) => {
  const glowShift = Math.sin(frame / 28) * 30;
  const gridScroll = (frame * 1.4) % 80;

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070A", overflow: "hidden" }}>
      {/* Topographic Subtle Contour Layer */}
      <Img
        src={staticFile("rotaplus/topo_bg.png")}
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          maxWidth: "none",
          maxHeight: "none",
          top: 0,
          left: 0,
          objectFit: "cover",
          opacity: 0.16,
          transform: `scale(${1.05 + Math.sin(frame / 90) * 0.02})`,
        }}
      />

      {/* Volumetric Ambient Glows */}
      <div
        style={{
          position: "absolute",
          top: -120 + glowShift,
          left: -180,
          width: 780,
          height: 780,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(255,85,0,0.22) 0%, rgba(255,85,0,0) 68%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 120 - glowShift,
          right: -180,
          width: 760,
          height: 760,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(0,255,204,0.16) 0%, rgba(0,255,204,0) 70%)",
        }}
      />

      {/* Cyber Perspective Grid Floor */}
      <div
        style={{
          position: "absolute",
          bottom: -240,
          left: -260,
          width: 1600,
          height: 820,
          transform: "perspective(750px) rotateX(68deg)",
          backgroundImage:
            "linear-gradient(to right, rgba(0,255,204,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,85,0,0.14) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
          backgroundPosition: `0px ${gridScroll}px`,
          maskImage: "linear-gradient(to top, rgba(0,0,0,0.9), transparent)",
          WebkitMaskImage:
            "linear-gradient(to top, rgba(0,0,0,0.9), transparent)",
        }}
      />

      {/* Floating Particles */}
      {Array.from({ length: 14 }).map((_, i) => {
        const px = ((i * 193) % 980) + 50;
        const py = 1750 - ((frame * (1.2 + (i % 3) * 0.5) + i * 140) % 1750);
        const sz = 4 + (i % 3) * 2;
        const isCyan = i % 2 === 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: px,
              top: py,
              width: sz,
              height: sz,
              borderRadius: "50%",
              backgroundColor: isCyan ? "#00FFCC" : "#FF5500",
              opacity: 0.45,
              boxShadow: `0 0 12px ${isCyan ? "#00FFCC" : "#FF5500"}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const TopSafeHud: React.FC<{ hudTag: string; sceneIdx: number }> = ({
  hudTag,
  sceneIdx,
}) => {
  const frame = useCurrentFrame();
  const pulse = 0.55 + Math.sin(frame / 8) * 0.45;

  return (
    <div
      style={{
        position: "absolute",
        top: 84,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        zIndex: 50,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "12px 26px",
          borderRadius: 999,
          backgroundColor: "rgba(10, 14, 22, 0.78)",
          border: "1.5px solid rgba(255,255,255,0.16)",
          boxShadow: "0 12px 32px rgba(0,0,0,0.45)",
        }}
      >
        <Img
          src={staticFile("rotaplus/logo.png")}
          style={{ width: 34, height: 34, borderRadius: 8, objectFit: "cover" }}
        />
        <span
          style={{
            fontFamily: FONT_HEADING,
            fontSize: 23,
            fontWeight: 800,
            letterSpacing: 1.5,
            color: "#FFFFFF",
          }}
        >
          {hudTag}
        </span>
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            backgroundColor: sceneIdx === 2 ? "#FF3B30" : "#00FFCC",
            opacity: pulse,
            boxShadow: `0 0 12px ${sceneIdx === 2 ? "#FF3B30" : "#00FFCC"}`,
          }}
        />
      </div>
    </div>
  );
};

const LowerThirdSubtitle: React.FC<{ text: string; duration: number }> = ({
  text,
  duration,
}) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exit = interpolate(frame, [duration - 10, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(enter, exit);
  const translateY = interpolate(enter, [0, 1], [18, 0]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 245,
        left: 64,
        right: 64,
        display: "flex",
        justifyContent: "center",
        opacity,
        transform: `translateY(${translateY}px)`,
        zIndex: 50,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(7, 10, 16, 0.88)",
          borderLeft: "5px solid #FF5500",
          borderTop: "1px solid rgba(255,255,255,0.14)",
          borderRight: "1px solid rgba(255,255,255,0.14)",
          borderBottom: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 20,
          padding: "20px 28px",
          maxWidth: 940,
          boxShadow: "0 18px 40px rgba(0,0,0,0.65)",
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: FONT_BODY,
            fontSize: 31,
            fontWeight: 700,
            lineHeight: 1.32,
            color: "#F8FAFC",
            textAlign: "center",
          }}
        >
          {formatBrandText(text)}
        </p>
      </div>
    </div>
  );
};

const PhoneMockup3D: React.FC<{
  imageFile: string;
  width?: number;
  height?: number;
  tiltY: number;
  tiltX: number;
  floatOffset?: number;
  glowColor?: string;
  borderAccent?: string;
}> = ({
  imageFile,
  width = 450,
  height = 930,
  tiltY,
  tiltX,
  floatOffset = 0,
  glowColor = "rgba(255,85,0,0.35)",
  borderAccent = "rgba(255,255,255,0.22)",
}) => {
  const frame = useCurrentFrame();
  const glareX = interpolate((frame % 110) / 110, [0, 1], [-180, 560]);

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 56,
        padding: 13,
        background:
          "linear-gradient(145deg, #2B3344 0%, #0F141D 50%, #242B3A 100%)",
        border: `2px solid ${borderAccent}`,
        boxShadow: `0 38px 80px rgba(0,0,0,0.85), 0 0 65px ${glowColor}`,
        transform: `perspective(1200px) rotateY(${tiltY}deg) rotateX(${tiltX}deg) translateY(${floatOffset}px)`,
        position: "relative",
      }}
    >
      {/* Screen Glass */}
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 44,
          overflow: "hidden",
          position: "relative",
          backgroundColor: "#040609",
        }}
      >
        <Img
          src={staticFile(imageFile)}
          style={{
            width: "100%",
            height: "100%",
            maxWidth: "none",
            objectFit: "cover",
          }}
        />

        {/* Dynamic Island */}
        <div
          style={{
            position: "absolute",
            top: 8,
            left: "50%",
            transform: "translateX(-50%)",
            width: 88,
            height: 20,
            borderRadius: 20,
            backgroundColor: "#000000",
            boxShadow: "0 2px 6px rgba(0,0,0,0.6)",
          }}
        />

        {/* Animated Glass Reflection Sheen */}
        <div
          style={{
            position: "absolute",
            top: -120,
            left: glareX,
            width: 140,
            height: height + 240,
            transform: "rotate(22deg)",
            background:
              "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.14) 50%, rgba(255,255,255,0) 100%)",
            pointerEvents: "none",
          }}
        />
      </div>
    </div>
  );
};

const Scene1MapHook: React.FC<{ config: EpisodeConfig; duration: number }> = ({
  config,
  duration,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleEnter = spring({
    frame: frame - 4,
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const mapEnter = spring({
    frame: frame - 12,
    fps,
    config: { damping: 16, stiffness: 90 },
  });
  const fadeOut = interpolate(frame, [duration - 10, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      {/* Headline Block */}
      <div
        style={{
          position: "absolute",
          top: 210,
          left: 64,
          right: 64,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `translateY(${interpolate(titleEnter, [0, 1], [45, 0])}px)`,
          opacity: titleEnter,
        }}
      >
        <div
          style={{
            padding: "10px 24px",
            borderRadius: 999,
            backgroundColor: "rgba(255,85,0,0.18)",
            border: "1.5px solid #FF5500",
            color: "#FF8547",
            fontFamily: FONT_HEADING,
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: 3,
            marginBottom: 24,
          }}
        >
          {config.s1Kicker}
        </div>
        <h1
          style={{
            margin: 0,
            fontFamily: FONT_HEADING,
            fontSize: 74,
            fontWeight: 900,
            lineHeight: 1.06,
            textAlign: "center",
            color: "#FFFFFF",
            textShadow: "0 10px 30px rgba(0,0,0,0.8)",
          }}
        >
          {config.s1TitleTop}
        </h1>
        <h2
          style={{
            margin: "8px 0 0 0",
            fontFamily: FONT_HEADING,
            fontSize: 74,
            fontWeight: 900,
            lineHeight: 1.06,
            textAlign: "center",
            color: "#00FFCC",
            textShadow: "0 0 36px rgba(0,255,204,0.45)",
          }}
        >
          {config.s1TitleAccent}
        </h2>
      </div>

      {/* Glowing Türkiye Vector Map */}
      <div
        style={{
          position: "absolute",
          top: 630,
          left: 40,
          right: 40,
          height: 520,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          opacity: mapEnter,
          transform: `scale(${interpolate(mapEnter, [0, 1], [0.88, 1])})`,
        }}
      >
        <svg
          viewBox="0 0 920 460"
          style={{
            width: 960,
            height: 480,
            filter: "drop-shadow(0 0 28px rgba(0,255,204,0.22))",
          }}
        >
          {turkeyMapPaths.map((prov, idx) => (
            <path
              key={prov.number ?? idx}
              d={prov.d}
              fill="rgba(16, 28, 42, 0.86)"
              stroke="#00FFCC"
              strokeWidth={1.1}
              strokeOpacity={0.55}
            />
          ))}

          {/* Mountain Peak GPS Beacons */}
          {BEACON_POINTS.map((b) => {
            const age = Math.max(0, frame - b.delay);
            const ringScale = 1 + ((age % 45) / 45) * 2.2;
            const ringOpacity = Math.max(0, 1 - (age % 45) / 45);
            const visible = frame >= b.delay ? 1 : 0;
            return (
              <g key={b.name} opacity={visible}>
                <circle
                  cx={b.x}
                  cy={b.y}
                  r={10 * ringScale}
                  fill="none"
                  stroke="#FF5500"
                  strokeWidth={2}
                  strokeOpacity={ringOpacity * 0.8}
                />
                <circle cx={b.x} cy={b.y} r={6} fill="#FF5500" />
                <circle cx={b.x} cy={b.y} r={3} fill="#FFFFFF" />
                <text
                  x={b.x}
                  y={b.y - 16}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="14"
                  fontWeight="800"
                  fontFamily={FONT_HEADING}
                >
                  {b.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Stat Strip Above Subtitle */}
      <div
        style={{
          position: "absolute",
          top: 1200,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "center",
          gap: 20,
          opacity: mapEnter,
        }}
      >
        {[
          { k: "81 İL", v: "Offline Topografya" },
          { k: "GPS", v: "Anlık Koordinat" },
          { k: "SOS", v: "Acil Durum Seti" },
        ].map((item) => (
          <div
            key={item.k}
            style={{
              flex: 1,
              padding: "16px 14px",
              borderRadius: 18,
              backgroundColor: "rgba(15, 22, 34, 0.85)",
              border: "1px solid rgba(0,255,204,0.28)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 30,
                fontWeight: 900,
                color: "#00FFCC",
              }}
            >
              {item.k}
            </div>
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: 20,
                fontWeight: 600,
                color: "#CBD5E1",
                marginTop: 4,
              }}
            >
              {item.v}
            </div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SceneDeviceShowcase: React.FC<{
  title: string;
  primaryImage: string;
  secondaryImage?: string;
  chips: { label: string; value: string; accent: string }[];
  duration: number;
  direction: "left" | "right";
}> = ({ title, primaryImage, secondaryImage, chips, duration, direction }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 105 },
  });
  const fadeOut = interpolate(frame, [duration - 10, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const floatY = Math.sin(frame / 16) * 10;
  const baseTiltY = direction === "left" ? -10 : 10;
  const phoneLeft = direction === "left" ? 95 : secondaryImage ? 485 : 530;
  const cardsLeft = direction === "left" ? 595 : 56;

  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      {/* Scene Title */}
      <div
        style={{
          position: "absolute",
          top: 195,
          left: 64,
          right: 64,
          textAlign: "center",
          transform: `translateY(${interpolate(enter, [0, 1], [30, 0])}px)`,
          opacity: enter,
        }}
      >
        <div
          style={{
            fontFamily: FONT_HEADING,
            fontSize: 46,
            fontWeight: 900,
            letterSpacing: 1,
            color: "#FFFFFF",
            textShadow: "0 6px 24px rgba(0,0,0,0.7)",
          }}
        >
          {title}
        </div>
        <div
          style={{
            width: 110,
            height: 5,
            borderRadius: 999,
            backgroundColor: "#FF5500",
            margin: "12px auto 0 auto",
          }}
        />
      </div>

      {/* Optional Secondary Angled Phone Behind Primary */}
      {secondaryImage && (
        <div
          style={{
            position: "absolute",
            top: 405,
            left: direction === "left" ? 10 : 675,
            opacity: enter * 0.9,
            transform: `scale(0.82) rotateZ(${
              direction === "left" ? -7 : 7
            }deg) translateX(${interpolate(
              enter,
              [0, 1],
              [direction === "left" ? -80 : 80, 0]
            )}px)`,
          }}
        >
          <PhoneMockup3D
            imageFile={secondaryImage}
            width={410}
            height={845}
            tiltY={direction === "left" ? -18 : 18}
            tiltX={5}
            floatOffset={-floatY}
            glowColor="rgba(0,255,204,0.28)"
            borderAccent="rgba(0,255,204,0.45)"
          />
        </div>
      )}

      {/* Primary 3D Tilted iPhone */}
      <div
        style={{
          position: "absolute",
          top: 350,
          left: phoneLeft,
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [80, 0])}px)`,
        }}
      >
        <PhoneMockup3D
          imageFile={primaryImage}
          width={455}
          height={930}
          tiltY={baseTiltY + Math.sin(frame / 25) * 2.5}
          tiltX={3}
          floatOffset={floatY}
          glowColor={
            direction === "left"
              ? "rgba(255,85,0,0.34)"
              : "rgba(0,255,204,0.32)"
          }
          borderAccent="rgba(255,255,255,0.28)"
        />
      </div>

      {/* Pop-in Telemetry / Feature Callout Cards */}
      <div
        style={{
          position: "absolute",
          top: 470,
          left: cardsLeft,
          width: 415,
          display: "flex",
          flexDirection: "column",
          gap: 28,
        }}
      >
        {chips.map((chip, idx) => {
          const delay = 14 + idx * 18;
          const chipSpring = spring({
            frame: frame - delay,
            fps,
            config: { damping: 12, stiffness: 145 },
          });
          return (
            <div
              key={chip.label}
              style={{
                opacity: chipSpring,
                transform: `translateX(${interpolate(
                  chipSpring,
                  [0, 1],
                  [direction === "left" ? 60 : -60, 0]
                )}px) scale(${interpolate(chipSpring, [0, 1], [0.9, 1])})`,
                backgroundColor: "rgba(11, 16, 26, 0.92)",
                borderLeft: `6px solid ${chip.accent}`,
                borderTop: "1px solid rgba(255,255,255,0.14)",
                borderRight: "1px solid rgba(255,255,255,0.14)",
                borderBottom: "1px solid rgba(255,255,255,0.14)",
                borderRadius: 22,
                padding: "22px 24px",
                boxShadow: "0 20px 44px rgba(0,0,0,0.7)",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: 1.6,
                  color: chip.accent,
                }}
              >
                {chip.label}
              </div>
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 30,
                  fontWeight: 900,
                  color: "#FFFFFF",
                  marginTop: 6,
                }}
              >
                {chip.value}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Scene4Outro: React.FC<{ config: EpisodeConfig; duration: number }> = ({
  config,
  duration,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 100 },
  });
  const badgesSpring = spring({
    frame: frame - 14,
    fps,
    config: { damping: 14, stiffness: 110 },
  });
  const pulse = 1 + Math.sin(frame / 10) * 0.04;
  const fadeOut = interpolate(frame, [duration - 8, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: 140,
        opacity: fadeOut,
      }}
    >
      {/* Concentric Pulsing Halo Behind Logo */}
      <div
        style={{
          position: "relative",
          width: 340,
          height: 340,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${logoSpring})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 340 * pulse,
            height: 340 * pulse,
            borderRadius: "50%",
            border: "2px solid rgba(0,255,204,0.35)",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 280 * pulse,
            height: 280 * pulse,
            borderRadius: "50%",
            border: "2px solid rgba(255,85,0,0.45)",
          }}
        />
        <Img
          src={staticFile("rotaplus/logo.png")}
          style={{
            width: 215,
            height: 215,
            borderRadius: 48,
            boxShadow:
              "0 24px 60px rgba(0,0,0,0.8), 0 0 50px rgba(255,85,0,0.35)",
          }}
        />
      </div>

      {/* Brand Wordmark */}
      <div
        style={{
          marginTop: 28,
          fontFamily: FONT_HEADING,
          fontSize: 94,
          fontWeight: 900,
          letterSpacing: 4,
          background: "linear-gradient(90deg, #FFFFFF 0%, #00FFCC 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          opacity: logoSpring,
        }}
      >
        ROTA+
      </div>

      <div
        style={{
          marginTop: 8,
          fontFamily: FONT_HEADING,
          fontSize: 34,
          fontWeight: 800,
          color: "#FF8547",
          textAlign: "center",
          padding: "0 64px",
          opacity: logoSpring,
        }}
      >
        {config.s4Headline}
      </div>

      <div
        style={{
          marginTop: 12,
          fontFamily: FONT_BODY,
          fontSize: 27,
          fontWeight: 600,
          color: "#CBD5E1",
          textAlign: "center",
          opacity: logoSpring,
        }}
      >
        {config.s4Sub}
      </div>

      {/* Store Badges */}
      <div
        style={{
          marginTop: 44,
          display: "flex",
          gap: 24,
          alignItems: "center",
          opacity: badgesSpring,
          transform: `translateY(${interpolate(badgesSpring, [0, 1], [35, 0])}px)`,
        }}
      >
        <Img
          src={staticFile("rotaplus/badge_appstore.png")}
          style={{ height: 88, objectFit: "contain" }}
        />
        <Img
          src={staticFile("rotaplus/badge_googleplay.png")}
          style={{ height: 88, objectFit: "contain" }}
        />
      </div>

      <div
        style={{
          marginTop: 32,
          padding: "12px 28px",
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.18)",
          fontFamily: FONT_HEADING,
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: 1,
          color: "#00FFCC",
          opacity: badgesSpring,
        }}
      >
        acildurumapp.com · @rotaplusemniyetteyim
      </div>
    </AbsoluteFill>
  );
};

export const RotaPlusProReel: React.FC<RotaPlusProReelProps> = ({
  episodeId = "showcase01",
}) => {
  const frame = useCurrentFrame();
  const config = EPISODES[episodeId];
  const meta = proReelsMetadata[episodeId];
  const timings = computeTimings(episodeId);

  const [t1, t2, t3, t4] = timings;
  const activeSceneIdx =
    frame < t2.start ? 0 : frame < t3.start ? 1 : frame < t4.start ? 2 : 3;

  return (
    <AbsoluteFill>
      <AmbientBackdrop frame={frame} />

      {/* Background Music (ducked neatly beneath narration) */}
      <Audio src={staticFile("rotaplus/sfx/music.wav")} volume={0.14} />

      {/* Intro Boom SFX */}
      <Audio src={staticFile("rotaplus/sfx/intro_boom.wav")} volume={0.32} />

      {/* Transition Whooshes */}
      <Sequence from={t2.start}>
        <Audio src={staticFile("rotaplus/sfx/whoosh.wav")} volume={0.3} />
      </Sequence>
      <Sequence from={t3.start}>
        <Audio src={staticFile("rotaplus/sfx/whoosh.wav")} volume={0.3} />
      </Sequence>
      <Sequence from={t4.start}>
        <Audio src={staticFile("rotaplus/sfx/whoosh.wav")} volume={0.3} />
      </Sequence>

      {/* Telemetry Pop SFX synced to chips */}
      {[14, 32, 50].map((d) => (
        <React.Fragment key={d}>
          <Sequence from={t2.start + d}>
            <Audio src={staticFile("rotaplus/sfx/pop.wav")} volume={0.22} />
          </Sequence>
          <Sequence from={t3.start + d}>
            <Audio src={staticFile("rotaplus/sfx/pop.wav")} volume={0.22} />
          </Sequence>
        </React.Fragment>
      ))}

      {/* Top Safe HUD */}
      <TopSafeHud hudTag={config.hudTag} sceneIdx={activeSceneIdx} />

      {/* Scene 1 */}
      <Sequence from={t1.start} durationInFrames={t1.duration}>
        <Scene1MapHook config={config} duration={t1.duration} />
        <Sequence from={t1.voiceDelay}>
          <Audio src={staticFile(meta.s1.file)} volume={1.0} />
        </Sequence>
        <LowerThirdSubtitle text={meta.s1.text} duration={t1.duration} />
      </Sequence>

      {/* Scene 2 */}
      <Sequence from={t2.start} durationInFrames={t2.duration}>
        <SceneDeviceShowcase
          title={config.s2Title}
          primaryImage={config.s2Image}
          chips={config.s2Chips}
          duration={t2.duration}
          direction="left"
        />
        <Sequence from={t2.voiceDelay}>
          <Audio src={staticFile(meta.s2.file)} volume={1.0} />
        </Sequence>
        <LowerThirdSubtitle text={meta.s2.text} duration={t2.duration} />
      </Sequence>

      {/* Scene 3 */}
      <Sequence from={t3.start} durationInFrames={t3.duration}>
        <SceneDeviceShowcase
          title={config.s3Title}
          primaryImage={config.s3Image}
          secondaryImage={config.s3SecondaryImage}
          chips={config.s3Chips}
          duration={t3.duration}
          direction="right"
        />
        <Sequence from={t3.voiceDelay}>
          <Audio src={staticFile(meta.s3.file)} volume={1.0} />
        </Sequence>
        <LowerThirdSubtitle text={meta.s3.text} duration={t3.duration} />
      </Sequence>

      {/* Scene 4 */}
      <Sequence from={t4.start} durationInFrames={t4.duration}>
        <Scene4Outro config={config} duration={t4.duration} />
        <Sequence from={t4.voiceDelay}>
          <Audio src={staticFile(meta.s4.file)} volume={1.0} />
        </Sequence>
        <LowerThirdSubtitle text={meta.s4.text} duration={t4.duration} />
      </Sequence>
    </AbsoluteFill>
  );
};
