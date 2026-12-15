import React, { useState } from 'react';
import { X, ShieldCheck, LogOut, Mail, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  ADMIN_EMAILS,
  isNexusAdminUser,
  signInNexusCommander,
  signInNexusWithGoogle,
  signOutNexus
} from '../firebase';
import { soundFx } from '../audio';

export default function AdminLoginModal({
  isOpen = false,
  onClose = () => {},
  authUser = null,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  if (!isOpen) return null;

  const isSignedInReal = Boolean(authUser && !authUser.isAnonymous);
  const isAdmin = isNexusAdminUser(authUser);

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setStatus(null);
    try {
      await signInNexusCommander(email, password);
      soundFx.playSuccess();
      setStatus({ type: 'success', text: 'Komuta oturumu açıldı! Veritabanı yetkileri aktif.' });
      setPassword('');
    } catch (err) {
      setStatus({ type: 'error', text: `Giriş hatası: ${err.message}` });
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
      setStatus({ type: 'success', text: 'Google ile komuta oturumu açıldı!' });
    } catch (err) {
      setStatus({ type: 'error', text: `Google giriş hatası: ${err.message}` });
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
      setStatus({ type: 'success', text: 'Oturum kapatıldı (salt-okunur harita modu).' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-tactical select-none">
      <div className="w-full max-w-md bg-[#040814] border border-[#00E5FF]/60 shadow-[0_0_40px_rgba(0,229,255,0.22)] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#00E5FF]/30 bg-[#02050D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00E5FF]" />
            <div>
              <h2 className="text-sm font-black tracking-widest text-white uppercase">
                KOMUTA YÖNETİCİ GİRİŞİ
              </h2>
              <p className="text-[10px] font-mono text-slate-400">
                İhbarlar, sevk ve mesajlaşma için yetkili admin oturumu
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white border border-slate-800 hover:border-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isSignedInReal ? (
            <div className="p-3.5 bg-[#02050D] border border-emerald-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-400 uppercase">AKTİF OTURUM</span>
                <span className={`px-2 py-0.5 text-[10px] font-mono font-bold border ${
                  isAdmin
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                    : 'bg-amber-950/70 border-amber-400 text-amber-300'
                }`}>
                  {isAdmin ? 'YETKİLİ ADMİN' : 'STANDART HESAP'}
                </span>
              </div>
              <div className="text-xs font-mono font-bold text-white break-all">
                {authUser.email || authUser.uid}
              </div>
              {!isAdmin && (
                <p className="text-[10px] font-mono text-amber-300">
                  Bu hesap Firestore admin listesinde değil; sadece standart yetkiler açık.
                </p>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                disabled={loading}
                className="w-full py-2 bg-slate-900 hover:bg-red-950 border border-slate-700 hover:border-red-500 text-slate-200 text-xs font-mono font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                OTURUMU KAPAT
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
                GOOGLE İLE GİRİŞ YAP (GMAIL ADMİNLER)
              </button>

              <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
                <div className="h-px flex-1 bg-slate-800" />
                <span>VEYA E-POSTA &amp; ŞİFRE (YANDEX / DİĞER)</span>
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
                    placeholder="Yetkili e-posta (ör. keser.bora@yandex.com)"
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
                    placeholder="Firebase şifresi"
                    className="w-full bg-[#02050D] border border-slate-700 focus:border-[#00E5FF] text-white text-xs font-mono pl-9 pr-3 py-2 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-[#00E5FF]/20 hover:bg-[#00E5FF]/30 border border-[#00E5FF] text-[#00E5FF] font-mono text-xs font-bold cursor-pointer"
                >
                  {loading ? 'GİRİŞ YAPILIYOR...' : 'E-POSTA İLE OTURUM AÇ'}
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

          <div className="p-2.5 bg-[#02050D] border border-slate-800 text-[10px] font-mono text-slate-400 space-y-1">
            <div className="text-cyan-400 font-bold">YETKİLİ ADMİN MAİLLERİ:</div>
            <div>{ADMIN_EMAILS.join(' • ')}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
