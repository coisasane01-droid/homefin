import React, { useEffect, useMemo, useState } from 'react';
import { BellRing, Fingerprint, X, ShieldCheck } from 'lucide-react';
import { subscribeToPush } from '../services/pushNotifications';
import { passkeyAvailable, registerFamilyPasskey } from '../services/passkeyAuth';
import { showNotification } from '../services/utils/notifications';

type PromptKind = 'notifications' | 'biometric' | null;

const FamilySetupPrompts: React.FC = () => {
  const familyId = useMemo(() => localStorage.getItem('homefin_current_family_id') || '', []);
  const [kind, setKind] = useState<PromptKind>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!familyId || familyId === 'v1') return;
    let cancelled = false;
    const check = async () => {
      const dismissed = sessionStorage.getItem(`homefin_setup_prompt_dismissed_${familyId}`);
      if (dismissed) return;

      let needsNotifications = !('Notification' in window) || Notification.permission !== 'granted';
      if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.getRegistration('/');
          const subscription = await registration?.pushManager.getSubscription();
          needsNotifications = !subscription;
        } catch {
          needsNotifications = true;
        }
      }

      const needsBiometric = passkeyAvailable()
        && localStorage.getItem(`homefin_passkey_enabled_${familyId}`) !== '1';

      if (cancelled) return;
      if (needsNotifications) setKind('notifications');
      else if (needsBiometric) setKind('biometric');
    };
    const timer = window.setTimeout(() => { void check(); }, 900);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [familyId]);

  const dismissForNow = () => {
    sessionStorage.setItem(`homefin_setup_prompt_dismissed_${familyId}`, '1');
    setKind(null);
  };

  const enableNotifications = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!('Notification' in window)) throw new Error('Este aparelho ou navegador não oferece notificações.');
      if (Notification.permission === 'denied') {
        throw new Error('As notificações estão bloqueadas pelo navegador. Altere a permissão do HomeFin nas configurações do navegador e abra o app novamente.');
      }
      await subscribeToPush(familyId, 'family');
      showNotification('Avisos do HomeFin ativados neste aparelho.', 'success');
      setKind(passkeyAvailable() && localStorage.getItem(`homefin_passkey_enabled_${familyId}`) !== '1' ? 'biometric' : null);
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Não foi possível ativar os avisos.', 'warning');
    } finally {
      setBusy(false);
    }
  };

  const enableBiometric = async () => {
    if (busy) return;
    const pin = window.prompt('Para cadastrar a biometria, confirme seu PIN atual de 4 dígitos:');
    if (pin === null) return;
    if (!/^\d{4}$/.test(pin)) {
      showNotification('Informe um PIN de 4 dígitos.', 'warning');
      return;
    }
    setBusy(true);
    try {
      await registerFamilyPasskey(familyId, pin);
      showNotification('Biometria ativada neste aparelho.', 'success');
      setKind(null);
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Não foi possível ativar a biometria.', 'warning');
    } finally {
      setBusy(false);
    }
  };

  if (!kind) return null;
  const notifications = kind === 'notifications';
  const denied = notifications && 'Notification' in window && Notification.permission === 'denied';

  return (
    <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="homefin-setup-title">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-blue-300/25 bg-slate-950 p-6 text-center text-white shadow-[0_0_45px_rgba(37,99,235,.22)]">
        <button type="button" onClick={dismissForNow} aria-label="Fechar" className="absolute right-4 top-4 rounded-full p-2 text-slate-300 hover:bg-white/10"><X size={20}/></button>
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300 ring-1 ring-blue-300/30">
          {notifications ? <BellRing size={32}/> : <Fingerprint size={34}/>}
        </div>
        <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-blue-300">HomeFin • Proteção e praticidade</p>
        <h2 id="homefin-setup-title" className="mb-3 text-2xl font-extrabold">
          {notifications ? 'Receber avisos da família?' : 'Ativar biometria neste aparelho?'}
        </h2>
        <p className="mb-6 text-base leading-relaxed text-slate-200">
          {notifications
            ? denied
              ? 'As notificações estão bloqueadas nas permissões do navegador. Libere os avisos do HomeFin nas configurações do navegador para receber alertas de mensagens, compromissos e listas.'
              : 'Saiba na hora quando alguém escreve no mural, marca um compromisso, te passa uma tarefa ou mexe numa lista de compras.'
            : 'Entre no HomeFin com Face ID, impressão digital ou o bloqueio de tela do seu aparelho, sem precisar digitar o PIN toda vez.'}
        </p>
        <button type="button" disabled={busy || denied} onClick={notifications ? enableNotifications : enableBiometric} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-4 text-base font-bold text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? 'Aguarde...' : notifications ? denied ? 'Ver instruções nas permissões' : 'Ativar avisos' : 'Ativar biometria'}
          {!busy && <ShieldCheck size={19}/>}
        </button>
        <button type="button" onClick={dismissForNow} className="mt-4 w-full rounded-xl px-5 py-3 font-semibold text-slate-300 transition hover:bg-white/10">
          Agora não
        </button>
      </div>
    </div>
  );
};

export default FamilySetupPrompts;
