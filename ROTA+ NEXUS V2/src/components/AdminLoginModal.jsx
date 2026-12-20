import React, { useState, useEffect, useRef } from 'react';
import { X, ShieldCheck, LogOut, Mail, Lock, CheckCircle2, AlertTriangle, Volume2, VolumeX } from 'lucide-react';
import {
  signInNexusCommander,
  signInNexusWithGoogle,
  signOutNexus
} from '../firebase';
import { soundFx } from '../audio';

export default function AdminLoginModal({
  isOpen = false,
  isGate = false,
  onClose = () => {},
  authUser = null,
  isFirebaseAdmin = false,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [videoMuted, setVideoMuted] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !isGate) return;
    const vid = videoRef.current;
    if (!vid) return;

    vid.volume = 0.14;
    vid.muted = false;
    vid.play().catch(() => {
      // Browser blocked unmuted autoplay; start muted and unmute on first interaction
      vid.muted = true;
      setVideoMuted(true);
      vid.play().catch(() => {});

      const unlockAudio = () => {
        if (!videoRef.current) return;
        videoRef.current.volume = 0.14;
        videoRef.current.muted = false;
        videoRef.current.play().catch(() => {});
        setVideoMuted(false);
        window.removeEventListener('pointerdown', unlockAudio);
        window.removeEventListener('keydown', unlockAudio);
      };
      window.addEventListener('pointerdown', unlockAudio, { once: true });
      window.addEventListener('keydown', unlockAudio, { once: true });
    });
  }, [isOpen, isGate]);

  if (!isOpen) return null;

  const toggleVideoMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !videoMuted;
    vid.volume = 0.14;
    vid.muted = nextMuted;
    if (!nextMuted) vid.play().catch(() => {});
    setVideoMuted(nextMuted);
  };

  const isSignedInReal = Boolean(authUser && !authUser.isAnonymous);

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setStatus(null);
    try {
      await signInNexusCommander(email, password);
      soundFx.playSuccess();
      setPassword('');
    } catch (err) {
      setStatus({ type: 'error', text: `Giriş başarısız: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setStatus(null);
    try {
      await signInNexusWithGoogle();
      soundFx.playSuccess();
    } catch (err) {
      setStatus({ type: 'error', text: `Giriş başarısız: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    setStatus(null);
    try {
      await signOutNexus();
      soundFx.playSelect();
      onClose();
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-[1100] flex items-center justify-center p-4 font-tactical select-none ${
      isGate ? 'bg-[#02040A]' : 'bg-black/80 backdrop-blur-sm'
    }`}>
      {isGate && (
        <>
          <video
            ref={videoRef}
            src="./bg-login.mp4"
            autoPlay
            loop
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-60 pointer-events-none"
          />
          <div className="absolute inset-0 bg-[#02040A]/55 pointer-events-none" />
          <button
            type="button"
            onClick={toggleVideoMute}
            className="fixed bottom-4 right-4 z-[1120] px-2.5 py-1.5 bg-[#040814]/85 border border-[#00E5FF]/40 text-cyan-300 hover:text-white font-mono text-[10px] font-bold flex items-center gap-1.5 cursor-pointer"
            title="Arka plan video sesini aç/kapat"
          >
            {videoMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#00E5FF]" />}
            <span>{videoMuted ? 'SES: KAPALI' : 'SES: KISIK'}</span>
          </button>
        </>
      )}
      <div className="relative z-10 w-full max-w-md bg-[#040814]/92 backdrop-blur-md border border-[#00E5FF]/60 shadow-[0_0_45px_rgba(0,229,255,0.2)] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#00E5FF]/30 bg-[#02050D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00E5FF]" />
            <div>
              <h2 className="text-sm font-black tracking-widest text-white uppercase">
                ROTA+ NEXUS GİRİŞİ
              </h2>
              <p className="text-[10px] font-mono text-slate-400">
                Devam etmek için oturum açın
              </p>
            </div>
          </div>
          {!isGate && (
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white border border-slate-800 hover:border-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {isSignedInReal ? (
            <div className="p-3.5 bg-[#02050D] border border-emerald-500/40 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-400 uppercase">AKTİF OTURUM</span>
                <span className={`px-2 py-0.5 text-[10px] font-mono font-bold border ${
                  isFirebaseAdmin
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                    : 'bg-cyan-950/70 border-cyan-400 text-cyan-300'
                }`}>
                  {isFirebaseAdmin ? 'ADMİN' : 'OPERATÖR'}
                </span>
              </div>
              <div className="text-xs font-mono font-bold text-white break-all">
                {authUser.email || authUser.uid}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={loading}
                className="w-full py-2 bg-slate-900 hover:bg-red-950 border border-slate-700 hover:border-red-500 text-slate-200 text-xs font-mono font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                ÇIKIŞ YAP
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-2.5 bg-white hover:bg-slate-200 text-black font-mono text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                GOOGLE İLE GİRİŞ YAP
              </button>

              <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
                <div className="h-px flex-1 bg-slate-800" />
                <span>VEYA E-POSTA İLE</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <form onSubmit={handleEmailLogin} className="space-y-2.5">
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-posta"
                    className="w-full bg-[#02050D] border border-slate-700 focus:border-[#00E5FF] text-white text-xs font-mono pl-9 pr-3 py-2 outline-none"
                  />
                </div>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Şifre"
                    className="w-full bg-[#02050D] border border-slate-700 focus:border-[#00E5FF] text-white text-xs font-mono pl-9 pr-3 py-2 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-[#00E5FF]/20 hover:bg-[#00E5FF]/30 border border-[#00E5FF] text-[#00E5FF] font-mono text-xs font-bold cursor-pointer"
                >
                  {loading ? 'GİRİŞ YAPILIYOR...' : 'GİRİŞ YAP'}
                </button>
              </form>
            </>
          )}

          {status && (
            <div className={`p-2.5 border text-xs font-mono flex items-center gap-2 ${
              status.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                : 'bg-red-950/60 border-red-500 text-red-300'
            }`}>
              {status.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{status.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
