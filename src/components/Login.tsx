import React, { useState } from 'react';
import { doc, updateDoc, getDoc, setDoc } from 'firebase/firestore';
import { db, signInWithGoogle, completeRedirectSignIn, isNativeApp } from '../lib/firebase';
import { useAuth } from './AuthProvider';
import { useToast } from '../lib/toast';
import { LogIn, Shield, Zap, Globe } from 'lucide-react';
import Logo from './Logo';
import { motion } from 'motion/react';
import { AdminPanel } from './AdminPanel';
import { ProfileSetup } from './ProfileSetup';
import { useI18n } from '../lib/i18n';

export const Login: React.FC = () => {
  const { user, profile } = useAuth();
  const { addToast } = useToast();
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showProfileSetup, setShowProfileSetup] = useState(false);

  const sha256 = async (text: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const verifyAdmin = async (password: string): Promise<boolean> => {
    try {
      if (!user) { addToast('Önce giriş yapmalısınız.', 'error'); return false; }
      const configDoc = await getDoc(doc(db, 'config', 'admin'));
      if (!configDoc.exists()) {
        addToast('Admin yapılandırması bulunamadı.', 'error');
        return false;
      }
      const storedHash = configDoc.data().passwordHash;
      if (!storedHash) {
        addToast('Admin şifre hash\'i bulunamadı.', 'error');
        return false;
      }
      const enteredHash = await sha256(password);
      if (enteredHash !== storedHash) return false;

      await setDoc(doc(db, 'adminUsers', user.uid), { admin: true, verifiedAt: new Date().toISOString() }, { merge: true });
      return true;
    } catch (err) {
      console.error('verifyAdmin error:', err);
      addToast('Admin doğrulama hatası.', 'error');
      return false;
    }
  };

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      if (err?.code === 'auth/unauthorized-domain') {
        const domain = window.location.hostname;
        setError(`Firebase yetkilendirme hatası. "${domain}" domaini Firebase'de tanımlı değil.\n\nŞu adrese gidip aşağıdaki domainleri ekleyin:\nhttps://console.firebase.google.com/project/genel-a189b/authentication/settings\n\nFirebase Console > Authentication > Settings > Authorized domains:\n• localhost\n• aydannadya31.github.io\n• ${domain}`);
      } else if (err?.code === 'auth/network-request-failed') {
        setError(`Google bağlantısı kurulamadı (ağ hatası). İnternet bağlantınızı kontrol edin ve tekrar deneyin. [${isNativeApp() ? 'native' : 'web'}]`);
      } else if (err?.code === 'auth/popup-blocked') {
        setError('Popup engellendi. Lütfen popup engelleyicinizi kapatın ve tekrar deneyin.');
      } else if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setError(null);
      } else {
        setError(err?.message || 'Giriş yapılırken bir hata oluştu.');
      }
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    completeRedirectSignIn().catch((err: any) => {
      console.error('Redirect sign-in error:', err);
      if (err?.code === 'auth/network-request-failed') {
        setError(`Google girişi tamamlanamadı (ağ hatası). İnternet bağlantınızı kontrol edin ve tekrar deneyin. [${isNativeApp() ? 'native' : 'web'}]`);
      } else if (err?.code) {
        setError(`Google girişi tamamlanamadı: ${err.code} [${isNativeApp() ? 'native' : 'web'}]`);
      }
    });
  }, []);

  React.useEffect(() => {
    if (user && profile && !profile.profileCompleted) {
      setShowProfileSetup(true);
    }
  }, [user, profile]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-blue-100/40 blur-[150px] rounded-full animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-indigo-100/40 blur-[150px] rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white border border-slate-200 rounded-[2.5rem] p-10 shadow-2xl shadow-slate-200/50 relative z-10"
      >
        <div className="flex flex-col items-center text-center">
          <Logo className="w-24 h-24 mb-8 drop-shadow-xl shadow-blue-500/20" />
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter mb-3 nexus-name-shine transition-all duration-500 transform-gpu">
            Nexus Messenger
          </h1>
          <p className="text-sm font-medium text-slate-500 mb-12 max-w-[280px] leading-relaxed">
            {t('login.tagline')}
          </p>

          <div className="grid grid-cols-3 gap-6 w-full mb-12">
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-blue-600 border border-slate-100">
                <Zap size={22} />
              </div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">{t('login.fast')}</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-600 border border-slate-100">
                <Shield size={22} />
              </div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">{t('login.secure')}</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-600 border border-slate-100">
                <Globe size={22} />
              </div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">{t('login.universal')}</span>
            </div>
          </div>

          {error && (
            <div className="w-full mb-4 p-4 bg-red-50 border border-red-200 rounded-2xl text-xs font-bold text-red-600 text-center leading-relaxed">
              {error}
            </div>
          )}

          <button 
            onClick={handleLogin}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold py-5 rounded-2xl shadow-xl shadow-blue-200 transition-all flex items-center justify-center gap-4 group active:scale-[0.98]"
          >
            {loading ? (
              <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span className="flex items-center justify-center w-6 h-6 bg-white/20 rounded-lg">
                  <LogIn size={16} />
                </span>
                {t('login.google')}
              </>
            )}
          </button>
          
          <div className="mt-6 flex items-center gap-4">
            <p className="text-[11px] text-slate-400 uppercase tracking-[0.2em] font-black">
              NEXUS PROTOCOL v2.0
            </p>
            <button
              onClick={() => setShowAdminPassword(true)}
              className="text-[9px] text-blue-500 hover:text-blue-700 uppercase tracking-[0.15em] font-black transition-colors"
            >
              {t('login.management')}
            </button>
          </div>
        </div>
      </motion.div>

      {showAdminPassword && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/70 backdrop-blur-md" onClick={() => { setShowAdminPassword(false); setAdminPassword(''); }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-8 shadow-2xl max-w-sm w-full mx-4"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-black text-slate-900 mb-2">{t('login.adminTitle')}</h3>
            <p className="text-[10px] text-slate-400 font-bold mb-6">{t('login.adminHint')}</p>
            <input
              type="password"
              value={adminPassword}
              onChange={e => setAdminPassword(e.target.value)}
              onKeyDown={async e => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') {
                  const pw = adminPassword;
                  setAdminPassword('');
                  const ok = await verifyAdmin(pw);
                  if (ok) {
                    setShowAdminPanel(true);
                    setShowAdminPassword(false);
                  } else {
                    addToast(t('login.wrongPw'), 'error');
                  }
                }
              }}
              placeholder="••••••••"
              className="w-full bg-slate-100 border-none rounded-xl py-3 px-4 text-sm outline-none mb-4"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setShowAdminPassword(false); setAdminPassword(''); }}
                className="flex-1 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-wider"
              >
                {t('login.cancel')}
              </button>
              <button
                onClick={async () => {
                  const pw = adminPassword;
                  setAdminPassword('');
                  const ok = await verifyAdmin(pw);
                  if (ok) {
                    setShowAdminPanel(true);
                    setShowAdminPassword(false);
                  } else {
                    addToast(t('login.wrongPw'), 'error');
                  }
                }}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider"
              >
                {t('login.enter')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {showAdminPanel && (
        <AdminPanel onClose={() => setShowAdminPanel(false)} />
      )}

      {user && (
        <ProfileSetup
          isOpen={showProfileSetup}
          photoURL={profile?.photoURL || user?.photoURL || ''}
          displayName={profile?.displayName || user?.displayName || ''}
          nickname={profile?.nickname || ''}
          about={profile?.about || ''}
          country={profile?.country || ''}
          userUid={user.uid}
          onSave={async (data) => {
            const { doc, updateDoc } = await import('firebase/firestore');
            const { db } = await import('../lib/firebase');
          const savedStatus = localStorage.getItem('nexus.lastStatus');
          const saveStatus = (savedStatus && ['online', 'away', 'busy'].includes(savedStatus) ? savedStatus : 'online') as 'online' | 'away' | 'busy';
          await updateDoc(doc(db, 'users', user.uid), {
            ...data,
            onlineStatus: saveStatus,
            profileCompleted: true
          });
          }}
          onComplete={() => setShowProfileSetup(false)}
        />
      )}
    </div>
  );
};
