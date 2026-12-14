import IndependentSosAdmin from '../components/IndependentSosAdmin';
import { homefinApiUrl } from '../services/nativeApi';
import { showNotification } from '../services/utils/notifications';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { saasDb, AccessCode, Family, Plan, LandingConfig, PaymentConfig } from '../services/saasDb';
import { supportService, SupportMessage } from '../services/supportService';
import { familyDeletionService } from '../services/familyDeletionService';
import { FAMILY_PAGE_ACCESS_OPTIONS } from '../components/navigationConfig';
import AdminPageAdvertisements from '../components/AdminPageAdvertisements';
import { subscribeToPush, unsubscribeFromPush } from '../services/pushNotifications';
import { Trash2, RefreshCw, Plus, X, Check, Copy, LogOut, Edit, Save, Image, Layout, Settings, DollarSign, CreditCard, MonitorPlay, MessageCircle, Lock, Unlock, Send, Bell, KeyRound, ShieldCheck } from 'lucide-react';

const SuperAdmin: React.FC = () => {
  const navigate = useNavigate();
  const [codes, setCodes] = useState<AccessCode[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [landingConfig, setLandingConfig] = useState<LandingConfig>(saasDb.getLandingConfig());
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(saasDb.getPaymentConfig());
  const [activeTab, setActiveTab] = useState<'codes' | 'families' | 'support' | 'plans' | 'landing' | 'payments' | 'security' | 'banner' | 'notifications'>('codes');

  // Security State
  const [securityConfig, setSecurityConfig] = useState({
    newPassword: '',
    confirmPassword: '',
    recoveryKeyword: ''
  });

  // Code Generator State
  const [newCode, setNewCode] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [discountPercent, setDiscountPercent] = useState<number | ''>('');

  // Delete Confirmation State
  const [codeToDelete, setCodeToDelete] = useState<string | null>(null);

  // Feedback State
  const [savedTabs, setSavedTabs] = useState<Record<string, boolean>>({});
  const [savedPlanId, setSavedPlanId] = useState<string | null>(null);

  const showSavedFeedback = (tab: string) => {
    setSavedTabs(prev => ({ ...prev, [tab]: true }));
    setTimeout(() => {
      setSavedTabs(prev => ({ ...prev, [tab]: false }));
    }, 2000);
  };

  // Plan Modal State
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const [familyToDelete, setFamilyToDelete] = useState<string | null>(null);
  const [isDeletingFamily, setIsDeletingFamily] = useState(false);
  const [pageAccessFamilyId, setPageAccessFamilyId] = useState<string | null>(null);
  const [draftDisabledPages, setDraftDisabledPages] = useState<string[]>([]);
  const [savingPageAccess, setSavingPageAccess] = useState(false);

  const [tripAllowed,setTripAllowed]=useState<boolean|null>(null);
  const [tripBusy,setTripBusy]=useState(false);
  const [tripError,setTripError]=useState('');
  const tripSettings=async(familyId:string,tripsEnabled?:boolean)=>{
    const token=sessionStorage.getItem('homefin_admin_session_token');
    const response=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'protection-admin-settings',familyId,...(typeof tripsEnabled==='boolean'?{tripsEnabled}:{})})});
    const result=await response.json();
    if(!response.ok||typeof result.tripsEnabled!=='boolean')throw new Error(result.error||'Não foi possível consultar a proteção.');
    return result.tripsEnabled as boolean;
  };
  useEffect(()=>{
    let active=true;setTripAllowed(null);setTripError('');
    if(pageAccessFamilyId)void tripSettings(pageAccessFamilyId).then(v=>{if(active)setTripAllowed(v);}).catch(e=>{if(active)setTripError(e.message);});
    return()=>{active=false;};
  },[pageAccessFamilyId]);
  // Support State
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [supportSearch, setSupportSearch] = useState('');
  const [supportUnreadByFamily, setSupportUnreadByFamily] = useState<Record<string, number>>({});
  const [selectedSupportFamily, setSelectedSupportFamily] = useState<string | null>(null);
  const [supportMessage, setSupportMessage] = useState('');
  const [supportBlocked, setSupportBlocked] = useState(false);
  const [supportResolved, setSupportResolved] = useState(false);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSending, setSupportSending] = useState(false);
  // Estado do envio de notificações em massa
  const [broadcastTitle, setBroadcastTitle] = useState('Aviso importante');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastLoading, setBroadcastLoading] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{ sent: number; failed: number; failuresByStatus: Record<string, number>; failureMessages: { statusCode: string; message: string }[]; subscriptions: number; expiredRemoved: number } | null>(null);
  const [broadcastError, setBroadcastError] = useState('');
  const [adminPushSubscribed, setAdminPushSubscribed] = useState<boolean | null>(null);
  const [adminPushBusy, setAdminPushBusy] = useState(false);
  const [enrollmentFamilyId, setEnrollmentFamilyId] = useState('');
  const [sosDeviceName,setSosDeviceName]=useState('');
  const [sosCode,setSosCode]=useState('');
  const [sosError,setSosError]=useState('');
  const [sosBusy,setSosBusy]=useState(false);
  const [sosDevices,setSosDevices]=useState<{id:string;name:string;created_at:string}[]>([]);
  const [sosListFamily,setSosListFamily]=useState('');
  const manageSosDevices=async(deviceId?:string)=>{
    const familyId=enrollmentFamilyId;
    if(!familyId||sosBusy)return;
    if(deviceId&&!window.confirm('Revogar a autorização SOS deste aparelho?'))return;
    setSosBusy(true);setSosError('');
    try{
      const request=async(action:string,extra:object={})=>{
        const response=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessionStorage.getItem('homefin_admin_session_token')},body:JSON.stringify({action,familyId,...extra})});
        const result=await response.json();if(!response.ok)throw Error(result.error||'Falha no gerenciamento SOS.');return result;
      };
      if(deviceId)await request('sos-admin-device-revoke',{deviceId,confirmed:true});
      const result=await request('sos-admin-device-list');setSosDevices(Array.isArray(result.devices)?result.devices:[]);setSosListFamily(familyId);
    }catch(e){setSosError(e instanceof Error?e.message:'Falha no gerenciamento SOS.');}finally{setSosBusy(false);}
  };

  const issueSosCode=async()=>{
    if(!enrollmentFamilyId||!sosDeviceName.trim()||!window.confirm('Confirma a titularidade da família e a autorização deste aparelho exclusivamente para SOS?'))return;
    setSosBusy(true);setSosCode('');setSosError('');
    try{
      const token=sessionStorage.getItem('homefin_admin_session_token');
      const response=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'sos-enrollment-issue',familyId:enrollmentFamilyId,deviceName:sosDeviceName,confirmed:true})});
      const result=await response.json();
      if(!response.ok||typeof result.code!=='string')throw Error(result.error||'Falha na autorização SOS.');
      setSosCode(result.code);
    }catch(e){setSosError(e instanceof Error?e.message:'Falha na autorização SOS.');}finally{setSosBusy(false);}
  };
  useEffect(()=>{setSosCode('');setSosError('');},[enrollmentFamilyId]);

  const [enrollmentPurpose, setEnrollmentPurpose] = useState<'provision' | 'pin_recovery'>('provision');
  const [enrollmentVerificationMethod, setEnrollmentVerificationMethod] = useState('');
  const [enrollmentOwnershipVerified, setEnrollmentOwnershipVerified] = useState(false);
  const [enrollmentCode, setEnrollmentCode] = useState('');
  const [enrollmentExpiresAt, setEnrollmentExpiresAt] = useState('');
  const [enrollmentError, setEnrollmentError] = useState('');
  const [enrollmentLoading, setEnrollmentLoading] = useState(false);

  const notifiedSupportMessageIds = useRef<Set<string>>(new Set());
  const supportNotificationsInitialized = useRef(false);


  const handleSendBroadcast = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBroadcastError('');
    setBroadcastResult(null);

    const adminToken = sessionStorage.getItem('homefin_admin_session_token');
    const adminExpiresAt = Number(sessionStorage.getItem('homefin_admin_session_expires_at') || 0);
    if (!adminToken || adminExpiresAt <= Date.now()) {
      setBroadcastError('A sessão administrativa expirou. Entre novamente.');
      return;
    }

    if (!window.confirm('Confirma o envio desta notificação para todos os dispositivos familiares registrados?')) {
      return;
    }

    setBroadcastLoading(true);
    try {
      const response = await fetch(homefinApiUrl('/api/push-broadcast'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: broadcastTitle.trim(),
          body: broadcastBody.trim(),
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || `Falha no envio (HTTP ${response.status}).`);
      }

      setBroadcastResult({
        sent: Number(result.sent || 0),
        failed: Number(result.failed || 0),
        failuresByStatus: result.failuresByStatus && typeof result.failuresByStatus === 'object'
          ? result.failuresByStatus
          : {},
        failureMessages: Array.isArray(result.failureMessages)
          ? result.failureMessages.filter((item: any) => item && typeof item.message === 'string')
              .map((item: any) => ({
                statusCode: String(item.statusCode || 'unknown'),
                message: String(item.message).slice(0, 300),
              }))
          : [],
        subscriptions: Number(result.subscriptions || 0),
        expiredRemoved: Number(result.expiredRemoved || 0),
      });
    } catch (error) {
      setBroadcastError(error instanceof Error ? error.message : 'Não foi possível enviar a notificação.');
    } finally {
      setBroadcastLoading(false);
    }
  };

  const notifyAdminSupportMessage = () => {
    showNotification('Nova mensagem recebida no suporte de uma família.', 'info');
  };

  const checkUnreadSupportMessages = async () => {
    try {
      const unreadMessages = await supportService.getUnreadFamilyMessages();
      const unreadCounts = unreadMessages.reduce<Record<string, number>>((counts, item) => {
        counts[item.family_id] = (counts[item.family_id] || 0) + 1;
        return counts;
      }, {});
      setSupportUnreadByFamily(unreadCounts);

      if (!supportNotificationsInitialized.current) {
        unreadMessages.forEach((item) => {
          notifiedSupportMessageIds.current.add(item.id);
        });

        supportNotificationsInitialized.current = true;
        return;
      }

      unreadMessages.forEach((item) => {
        if (!notifiedSupportMessageIds.current.has(item.id)) {
          notifiedSupportMessageIds.current.add(item.id);
          notifyAdminSupportMessage();
        }
      });
    } catch (error) {
      console.error('Erro ao verificar novas mensagens do suporte:', error);
    }
  };

  useEffect(() => {
    if (activeTab !== 'support') {
      return;
    }

    checkUnreadSupportMessages();

    const interval = window.setInterval(() => {
      checkUnreadSupportMessages();
    }, 5000);

    return () => window.clearInterval(interval);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'notifications') return;

    let active = true;
    const readSubscription = async () => {
      try {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
          if (active) setAdminPushSubscribed(false);
          return;
        }
        const registration = await navigator.serviceWorker.getRegistration('/admin/');
        const subscription = await registration?.pushManager.getSubscription();
        if (active) setAdminPushSubscribed(Boolean(subscription));
      } catch (error) {
        console.error('Não foi possível consultar a inscrição Push administrativa:', error);
        if (active) setAdminPushSubscribed(false);
      }
    };

    void readSubscription();
    return () => { active = false; };
  }, [activeTab]);

  const handleToggleAdminPush = async () => {
    const adminToken = sessionStorage.getItem('homefin_admin_session_token');
    const adminExpiresAt = Number(sessionStorage.getItem('homefin_admin_session_expires_at') || 0);
    if (!adminToken || adminExpiresAt <= Date.now()) {
      showNotification('A sessão administrativa expirou. Entre novamente.', 'error');
      return;
    }

    setAdminPushBusy(true);
    try {
      if (adminPushSubscribed) {
        await unsubscribeFromPush('admin', 'admin', adminToken);
        setAdminPushSubscribed(false);
        showNotification('Notificações Push administrativas desativadas.', 'success');
      } else {
        await subscribeToPush('admin', 'admin', adminToken);
        setAdminPushSubscribed(true);
        showNotification('Notificações Push administrativas ativadas.', 'success');
      }
    } catch (error) {
      console.error('Erro ao alterar inscrição Push administrativa:', error);
      showNotification(
        error instanceof Error ? error.message : 'Não foi possível atualizar as notificações.',
        'error'
      );
    } finally {
      setAdminPushBusy(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleSaasSync = () => loadData();
    window.addEventListener('homefin-saas-synced', handleSaasSync);
    return () => window.removeEventListener('homefin-saas-synced', handleSaasSync);
  }, []);

  const loadData = () => {
    setCodes(saasDb.getCodes());
    setFamilies(saasDb.getFamilies());
    void saasDb.getRegisteredFamilies()
      .then(registeredFamilies => {
        setFamilies(current => {
          const byId = new Map(current.map(family => [family.id, family]));
          for (const family of registeredFamilies) {
            byId.set(family.id, { ...byId.get(family.id), ...family });
          }
          return Array.from(byId.values());
        });
      })
      .catch(error => {
        console.error('Não foi possível carregar o cadastro completo de famílias:', error);
      });
    setPlans(saasDb.getPlans());
    setLandingConfig(saasDb.getLandingConfig());
    setPaymentConfig(saasDb.getPaymentConfig());

    const adminConfig = saasDb.getAdminConfig();
    setSecurityConfig(prev => ({ ...prev, recoveryKeyword: adminConfig.recoveryKeyword || '' }));
  };

  const handleUpdateSecurity = (e: React.FormEvent) => {
    e.preventDefault();

    showNotification(
      'A senha administrativa agora é validada no servidor. Para alterá-la, atualize HOMEFIN_ADMIN_SECRET nas variáveis de ambiente da Vercel e faça um novo deploy. Os campos antigos não alteram a senha do servidor.',
      'error'
    );
    setSecurityConfig(prev => ({
      ...prev,
      newPassword: '',
      confirmPassword: '',
      recoveryKeyword: ''
    }));
  };

  const handleUpdateLanding = (e: React.FormEvent) => {
    e.preventDefault();
    saasDb.updateLandingConfig(landingConfig);
    showSavedFeedback('landing');
  };

  const handleUpdatePayment = (e: React.FormEvent) => {
    e.preventDefault();
    saasDb.updatePaymentConfig(paymentConfig);
    showSavedFeedback('payments');
  };



  const handleUpdatePlan = (updatedPlan: Plan) => {
    saasDb.savePlan(updatedPlan);
    loadData();
    setSavedPlanId(updatedPlan.id);
    setTimeout(() => setSavedPlanId(null), 1000);
  };

  const handleGenerateCode = () => {
    const randomCode = Math.random().toString(36).substring(2, 10).toUpperCase();
    setNewCode(randomCode);
  };

  const handleCreateCode = () => {
    if (!newCode) return;
    saasDb.createCode(
      newCode,
      isUnlimited ? -1 : maxUses,
      expiresAt || undefined,
      discountPercent === '' ? undefined : Number(discountPercent)
    );
    setNewCode('');
    setMaxUses(1);
    setIsUnlimited(false);
    setExpiresAt('');
    setDiscountPercent('');
    loadData();
  };

  const confirmDeleteCode = (code: string) => {
    setCodeToDelete(code);
  };

  const executeDeleteCode = () => {
    if (codeToDelete) {
      saasDb.deleteCode(codeToDelete);
      setCodeToDelete(null);
      loadData();
    }
  };

  const handleCreatePlan = () => {
    if (!newPlanName) return;

    const id = newPlanName.toLowerCase().replace(/\s+/g, '-');
    const newPlan: Plan = {
      id,
      name: newPlanName,
      price: 0,
      period: '/mês',
      durationValue: 30,
      durationUnit: 'days',
      features: [],
      cta: 'Assinar',
      popular: false
    };

    saasDb.createPlan(newPlan);
    loadData();
    setNewPlanName('');
    setIsPlanModalOpen(false);
  };

  const executeDeletePlan = () => {
    if (planToDelete) {
      saasDb.deletePlan(planToDelete);
      setPlanToDelete(null);
      loadData();
    }
  };

  const executeDeleteFamily = async () => {
    if (!familyToDelete) {
      return;
    }

    try {
      setIsDeletingFamily(true);

      const deletion = await familyDeletionService.deleteFamilyCompletely(familyToDelete);

      setFamilyToDelete(null);
      loadData();

      showNotification(
        deletion.storageCleanupPending
          ? 'Família excluída; alguns anexos ficaram na fila de limpeza.'
          : 'Família excluída com sucesso.',
        deletion.storageCleanupPending ? 'warning' : 'success'
      );
    } catch (error) {
      console.error('Erro ao excluir família pelo Super Admin:', error);

      showNotification(
        error instanceof Error
          ? error.message
          : 'Não foi possível excluir a família.',
        'warning'
      );
    } finally {
      setIsDeletingFamily(false);
    }
  };

  const openFamilyPageAccess = (family: Family) => {
    setPageAccessFamilyId(family.id);
    setDraftDisabledPages(family.disabledPages || []);
  };

  const saveFamilyPageAccess = async () => {
    if (!pageAccessFamilyId) return;
    setSavingPageAccess(true);
    try {
      await saasDb.updateFamilyAndSync(pageAccessFamilyId, {
        disabledPages: draftDisabledPages,
      });
      setFamilies(saasDb.getFamilies());
      setPageAccessFamilyId(null);
      showNotification('Permissões de páginas salvas e sincronizadas na nuvem.', 'success');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Não foi possível salvar as permissões.', 'warning');
    } finally {
      setSavingPageAccess(false);
    }
  };

  const handleCopyFamilyLink = async (familyId: string) => {
    const link = `${window.location.origin}/#/login?family=${familyId}`;

    // Função auxiliar para o fallback
    const fallbackCopy = () => {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = link;

        // Mantém o elemento "visível" para o DOM, mas transparente
        textArea.style.position = "fixed";
        textArea.style.left = "0";
        textArea.style.top = "0";
        textArea.style.opacity = "0";

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);

        if (successful) {
          showNotification('Link de acesso copiado!', 'success');
        } else {
          throw new Error('Comando de cópia falhou');
        }
      } catch (err) {
        prompt("Copie o link abaixo:", link);
      }
    };

    // Tenta API moderna primeiro
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(link);
        showNotification('Link de acesso copiado!', 'success');
      } catch (err) {
        console.warn('Clipboard API falhou, tentando fallback...', err);
        fallbackCopy();
      }
    } else {
      fallbackCopy();
    }
  };

  const handleIssueFamilyEnrollment = async () => {
    setEnrollmentError('');

    if (!enrollmentFamilyId || !enrollmentOwnershipVerified) {
      setEnrollmentError('Selecione a família e confirme a verificação independente da titularidade.');
      return;
    }

    const adminToken = sessionStorage.getItem('homefin_admin_session_token');
    const adminExpiresAt = Number(sessionStorage.getItem('homefin_admin_session_expires_at') || 0);
    if (!adminToken || adminExpiresAt <= Date.now()) {
      setEnrollmentError('A sessão administrativa expirou. Entre novamente.');
      return;
    }

    if (enrollmentExpiresAt && Date.parse(enrollmentExpiresAt) > Date.now() &&
        !window.confirm('Emitir outro código invalida imediatamente o código ainda não utilizado. Continuar?')) {
      return;
    }
    if (enrollmentPurpose === 'pin_recovery' &&
        !window.confirm('Redefinir o PIN invalida todas as sessões familiares atuais. Os dados financeiros serão mantidos. Continuar?')) {
      return;
    }

    setEnrollmentLoading(true);
    try {
      const response = await fetch(homefinApiUrl('/api/family-auth'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        cache: 'no-store',
        body: JSON.stringify({
          action: 'issue-enrollment',
          familyId: enrollmentFamilyId,
          ownershipVerified: enrollmentOwnershipVerified,
          verificationMethod: enrollmentVerificationMethod,
          purpose: enrollmentPurpose,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success !== true || typeof result.authorizationCode !== 'string') {
        throw new Error(result?.error || 'Não foi possível emitir a autorização.');
      }

      setEnrollmentCode(result.authorizationCode);
      setEnrollmentExpiresAt(result.expiresAt);
      showNotification('Autorização emitida. Ela aparece somente nesta sessão e expira em 15 minutos.', 'success');
    } catch (error) {
      setEnrollmentError(error instanceof Error ? error.message : 'Falha ao emitir a autorização.');
    } finally {
      setEnrollmentLoading(false);
    }
  };

  const copyEnrollmentCode = async () => {
    if (!enrollmentCode) return;
    try {
      await navigator.clipboard.writeText(enrollmentCode);
      showNotification('Código copiado. Entregue-o somente pelo canal independente verificado.', 'success');
    } catch {
      setEnrollmentError('Não foi possível copiar. Selecione e copie o código manualmente, sem enviá-lo por canal não verificado.');
    }
  };

  const loadSupportConversation = async (familyId: string) => {
    try {
      setSupportLoading(true);
      const [messages, settings] = await Promise.all([
        supportService.getMessages(familyId),
        supportService.getSupportSettings(familyId),
      ]);

      setSupportMessages(messages);
      setSupportBlocked(settings.blocked);
      setSupportResolved(settings.resolved);
      setSelectedSupportFamily(familyId);
      await supportService.markMessagesAsRead(familyId, 'family');
      setSupportUnreadByFamily(current => ({ ...current, [familyId]: 0 }));
    } catch (error) {
      console.error('Erro ao carregar conversa do suporte:', error);
      showNotification('Não foi possível carregar a conversa.', 'error');
    } finally {
      setSupportLoading(false);
    }
  };

  const handleSupportSend = async () => {
    if (!selectedSupportFamily || !supportMessage.trim() || supportSending) {
      return;
    }

    try {
      setSupportSending(true);

      const newMessage = await supportService.sendMessage(
        selectedSupportFamily,
        supportMessage,
        'admin'
      );

      setSupportMessages(current => [...current, newMessage]);
      setSupportMessage('');
    } catch (error) {
      console.error('Erro ao responder suporte:', error);
      showNotification('Não foi possível enviar a resposta.', 'error');
    } finally {
      setSupportSending(false);
    }
  };

  const handleSupportBlock = async () => {
    if (!selectedSupportFamily) return;

    try {
      const newSettings = await supportService.setFamilyBlocked(
        selectedSupportFamily,
        !supportBlocked
      );

      setSupportBlocked(newSettings.blocked);

      showNotification(
        newSettings.blocked
          ? 'Envio de mensagens bloqueado para esta família.'
          : 'Envio de mensagens desbloqueado para esta família.',
        'success'
      );
    } catch (error) {
      console.error('Erro ao alterar bloqueio do suporte:', error);
      showNotification('Não foi possível alterar o bloqueio.', 'error');
    }
  };

  const handleSupportResolve = async () => {
    if (!selectedSupportFamily) return;

    try {
      const newSettings = await supportService.setConversationResolved(
        selectedSupportFamily,
        !supportResolved
      );

      setSupportResolved(newSettings.resolved);

      showNotification(
        newSettings.resolved
          ? 'Conversa marcada como solucionada.'
          : 'Conversa reaberta.',
        'success'
      );
    } catch (error) {
      console.error('Erro ao alterar status da conversa:', error);
      showNotification('Não foi possível alterar o status da conversa.', 'error');
    }
  };

  const handleSupportDelete = async () => {
    if (!selectedSupportFamily) return;

    const familyName =
      families.find(f => f.id === selectedSupportFamily)?.name ||
      selectedSupportFamily;

    const confirmed = window.confirm(
      `Excluir toda a conversa de suporte de "${familyName}"?\n\nEssa ação apagará todas as mensagens e não poderá ser desfeita.`
    );

    if (!confirmed) return;

    try {
      await supportService.deleteConversation(selectedSupportFamily);

      setSupportMessages([]);
      setSupportBlocked(false);
      setSupportResolved(false);
      setSelectedSupportFamily(null);

      showNotification('Conversa excluída com sucesso.', 'success');
    } catch (error) {
      console.error('Erro ao excluir conversa:', error);
      showNotification('Não foi possível excluir a conversa.', 'error');
    }
  };

  const handleToggleStatus = (code: string, currentStatus: 'active' | 'inactive') => {
    saasDb.updateCodeStatus(code, currentStatus === 'active' ? 'inactive' : 'active');
    loadData();
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-col md:flex-row justify-between items-center mb-6 md:mb-8 gap-4">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 text-center md:text-left">Painel Super Admin</h1>
          <div className="flex flex-col sm:flex-row gap-3 items-center w-full md:w-auto">
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <button
                onClick={() => setActiveTab('codes')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'codes' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Códigos
              </button>
              <button
                onClick={() => setActiveTab('families')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'families' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Famílias
              </button>
              <button
                onClick={() => setActiveTab('support')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'support' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Suporte
              </button>
              <button
                onClick={() => setActiveTab('plans')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'plans' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Planos
              </button>
              <button
                onClick={() => setActiveTab('landing')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'landing' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Landing
              </button>
              <button
                onClick={() => setActiveTab('banner')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'banner' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Banner App
              </button>
              <button
                onClick={() => setActiveTab('payments')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'payments' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Pagamentos
              </button>
              <button
                onClick={() => setActiveTab('security')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'security' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Segurança
              </button>
              <button
                onClick={() => setActiveTab('notifications')}
                className={`w-full sm:w-auto px-4 py-2 rounded-lg font-medium transition-colors text-sm md:text-base ${activeTab === 'notifications' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                <span className="inline-flex items-center gap-2"><Bell size={16} /> Notificações</span>
              </button>
            </div>

            <button
              onClick={() => {
                sessionStorage.removeItem('homefin_super_admin_authenticated');
                sessionStorage.removeItem('homefin_admin_session_token');
                sessionStorage.removeItem('homefin_admin_session_expires_at');
                navigate('/admin', { replace: true });
              }}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-medium bg-red-100 text-red-700 hover:bg-red-200 transition-colors text-sm md:text-base"
              title="Sair do Painel"
            >
              <LogOut size={18} />
              <span>Sair</span>
            </button>
          </div>
        </header>

        {activeTab === 'codes' && (
          <div className="grid lg:grid-cols-3 gap-4 md:gap-8">
            {/* Generator Panel */}
            <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm h-fit">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Plus className="text-indigo-600" /> Novo Código
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Código</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCode}
                      onChange={e => setNewCode(e.target.value.toUpperCase())}
                      className="flex-1 p-2 border rounded-lg uppercase font-mono"
                      placeholder="EX: PROMO2026"
                    />
                    <button
                      onClick={handleGenerateCode}
                      className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 text-gray-600"
                      title="Gerar Aleatório"
                    >
                      <RefreshCw size={20} />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Limite de Usos</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="number"
                      min="1"
                      value={maxUses}
                      onChange={e => setMaxUses(Number(e.target.value))}
                      className="flex-1 p-2 border rounded-lg disabled:bg-gray-100 disabled:text-gray-400 min-w-0"
                      disabled={isUnlimited}
                    />
                    <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={isUnlimited}
                        onChange={e => setIsUnlimited(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      Ilimitado
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Desconto (%) (Opcional)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discountPercent}
                    onChange={e => setDiscountPercent(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full p-2 border rounded-lg"
                    placeholder="Ex: 10, 50, 100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Expiração (Opcional)</label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={e => setExpiresAt(e.target.value)}
                    className="w-full p-2 border rounded-lg"
                  />
                </div>

                <button
                  onClick={handleCreateCode}
                  className="w-full bg-indigo-600 text-white py-3 rounded-lg font-bold hover:bg-indigo-700 transition-colors"
                >
                  Criar Código
                </button>
              </div>
            </div>

            {/* List Panel */}
            <div className="lg:col-span-2 bg-white p-4 md:p-6 rounded-xl shadow-sm">
              <h2 className="text-xl font-bold mb-4">Códigos Ativos</h2>
              <div className="w-full">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b text-gray-500">
                      <th className="py-2 px-1 sm:px-4">Código</th>
                      <th className="py-2 px-1 sm:px-4 text-center">Desconto</th>
                      <th className="py-2 px-1 sm:px-4 text-center">Usos</th>
                      <th className="py-2 px-1 sm:px-4 hidden sm:table-cell">Expiração</th>
                      <th className="py-2 px-1 sm:px-4 text-center">Status</th>
                      <th className="py-2 px-1 sm:px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {codes.map((code, index) => (
                      <tr key={`${code.code}-${index}`} className="border-b last:border-0 hover:bg-gray-50">
                        <td className="py-2 px-1 sm:px-4 font-mono font-bold text-indigo-900 break-all">{code.code}</td>
                        <td className="py-2 px-1 sm:px-4 text-center">
                          {code.discountPercent ? (
                            <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-bold">
                              {code.discountPercent}% OFF
                            </span>
                          ) : (
                            <span className="text-gray-400 text-xs">-</span>
                          )}
                        </td>
                        <td className="py-2 px-1 sm:px-4 text-center">
                          <span className={`px-2 py-1 rounded-full text-[10px] sm:text-xs font-bold ${
                            code.maxUses === -1
                              ? 'bg-blue-100 text-blue-700'
                              : code.usedCount >= code.maxUses
                                ? 'bg-red-100 text-red-700'
                                : 'bg-green-100 text-green-700'
                          }`}>
                            {code.usedCount} / {code.maxUses === -1 ? '∞' : code.maxUses}
                          </span>
                        </td>
                        <td className="py-2 px-1 sm:px-4 text-gray-500 hidden sm:table-cell">
                          {code.expiresAt ? new Date(code.expiresAt).toLocaleDateString() : '-'}
                        </td>
                        <td className="py-2 px-1 sm:px-4 text-center">
                          <button
                            onClick={() => handleToggleStatus(code.code, code.status)}
                            className={`px-2 py-1 rounded text-[10px] sm:text-xs font-bold uppercase transition-colors ${code.status === 'active' ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                          >
                            {code.status === 'active' ? 'Ativo' : 'Inativo'}
                          </button>
                        </td>
                        <td className="py-2 px-1 sm:px-4 text-right">
                          <button
                            onClick={() => confirmDeleteCode(code.code)}
                            className="text-red-400 hover:text-red-600 p-1"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {codes.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400 italic">Nenhum código criado.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {codeToDelete && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Excluir Código?</h3>
              <p className="text-gray-600 mb-6">
                Tem certeza que deseja excluir o código <span className="font-mono font-bold text-indigo-600">{codeToDelete}</span>?
                Esta ação não pode ser desfeita.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setCodeToDelete(null)}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={executeDeleteCode}
                  className="px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-lg font-bold transition-colors shadow-lg shadow-red-500/30"
                >
                  Sim, Excluir
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'families' && (
          <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm">
            <h2 className="text-xl font-bold mb-4">Famílias Cadastradas</h2>
            <section className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-1 shrink-0 text-amber-700" size={22} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-amber-900">Regularização controlada de família legada</h3>
                  <p className="mt-1 text-sm text-amber-900">
                    Confirme a titularidade por um canal oficial previamente conhecido, fora deste aplicativo. Nunca peça o PIN antigo nem dados financeiros. O código abaixo é de uso único, vale 15 minutos e deve ser entregue apenas pelo canal verificado. A sessão administrativa validada será registrada por uma referência pseudônima; o login administrativo atual não identifica uma pessoa individualmente.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <label className="text-sm font-medium text-gray-700">
                  Família
                  <select
                    value={enrollmentFamilyId}
                    disabled={Boolean(enrollmentExpiresAt && Date.parse(enrollmentExpiresAt) > Date.now())}
                    onChange={(event) => {
                      setEnrollmentFamilyId(event.target.value);
                      setEnrollmentCode('');
                      setEnrollmentExpiresAt('');
                      setEnrollmentError('');
                      setEnrollmentOwnershipVerified(false);
                    }}
                    className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                  >
                    <option value="">Selecione uma família</option>
                    {families.map((family) => (
                      <option key={family.id} value={family.id}>
                        {family.name} ({family.id})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Operação
                  <select
                    value={enrollmentPurpose}
                    disabled={Boolean(enrollmentExpiresAt && Date.parse(enrollmentExpiresAt) > Date.now())}
                    onChange={(event) => {
                      setEnrollmentPurpose(event.target.value as 'provision' | 'pin_recovery');
                      setEnrollmentCode('');
                      setEnrollmentExpiresAt('');
                      setEnrollmentOwnershipVerified(false);
                    }}
                    className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                  >
                    <option value="provision">Provisionar família sem credencial</option>
                    <option value="pin_recovery">Redefinir PIN perdido</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Canal independente usado para confirmar
                  <select
                    value={enrollmentVerificationMethod}
                    disabled={Boolean(enrollmentExpiresAt && Date.parse(enrollmentExpiresAt) > Date.now())}
                    onChange={(event) => setEnrollmentVerificationMethod(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                  >
                    <option value="">Selecione o canal</option>
                    <option value="known_phone">Telefone previamente conhecido</option>
                    <option value="previously_verified_email">E-mail previamente verificado</option>
                    <option value="in_person">Presencialmente</option>
                    <option value="other_official_channel">Outro canal oficial</option>
                  </select>
                </label>
                <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-white p-3 text-sm text-gray-800 md:col-span-2">
                  <input
                    type="checkbox"
                    checked={enrollmentOwnershipVerified}
                    disabled={Boolean(enrollmentExpiresAt && Date.parse(enrollmentExpiresAt) > Date.now())}
                    onChange={(event) => setEnrollmentOwnershipVerified(event.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    Declaro que confirmei a titularidade por esse canal independente. Esta declaração será registrada junto à referência da sessão administrativa.
                  </span>
                </label>
              </div>
              {enrollmentError && (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
                  {enrollmentError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void handleIssueFamilyEnrollment()}
                disabled={enrollmentLoading}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <KeyRound size={17} />
                {enrollmentLoading ? 'Emitindo…' : 'Emitir autorização de uso único'}
              </button>
              {enrollmentCode && (
                <div className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3">
                  <p className="text-sm font-semibold text-emerald-900">
                    {enrollmentPurpose === 'pin_recovery'
                      ? 'Código de redefinição de PIN. O consumo invalida as sessões antigas sem alterar dados financeiros.'
                      : 'Código de provisionamento para família sem credencial. Copie e entregue somente pelo canal verificado.'}
                    {' '}Código de uso único; não será salvo para consulta posterior.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <input
                      readOnly
                      value={enrollmentCode}
                      aria-label="Autorização temporária de uso único"
                      className="min-w-0 flex-1 rounded border border-emerald-300 bg-white px-2 py-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void copyEnrollmentCode()}
                      className="rounded bg-emerald-700 px-3 py-2 text-white"
                      aria-label="Copiar autorização temporária"
                    >
                      <Copy size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEnrollmentCode('');
                      }}
                      className="rounded border border-emerald-700 px-3 py-2 text-emerald-900"
                    >
                      Ocultar
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-emerald-900">
                    Expira em: {new Date(enrollmentExpiresAt).toLocaleString()}
                  </p>
                </div>
              )}
              {!enrollmentCode && enrollmentExpiresAt && Date.parse(enrollmentExpiresAt) > Date.now() && (
                <p className="mt-3 text-sm text-amber-900" role="status">
                  O código foi ocultado, mas continua válido até a expiração. Emitir outro para esta família invalida o código anterior.
                </p>
              )}
            </section>
            <IndependentSosAdmin />
            <section className="my-4 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
              <h3 className="font-bold text-lg">Autorizar aparelho SOS</h3>
              <p className="text-sm my-2">Use a família selecionada acima. Esta autorização não altera o PIN e não concede acesso financeiro.</p>
              <p className="text-sm font-semibold break-all">Família: {enrollmentFamilyId || 'Selecione uma família acima'}</p>
              <input className="my-3 w-full rounded-lg border p-3 text-gray-900 bg-white" placeholder="Nome do aparelho SOS" value={sosDeviceName} maxLength={100} onChange={e=>setSosDeviceName(e.target.value)} />
              <button type="button" disabled={sosBusy||!enrollmentFamilyId||!sosDeviceName.trim()} onClick={()=>void issueSosCode()} className="rounded-lg bg-red-700 px-4 py-3 text-white font-bold disabled:opacity-50">{sosBusy?'Emitindo…':'Gerar código de ativação SOS'}</button>
              <button type="button" disabled={sosBusy||!enrollmentFamilyId} onClick={()=>void manageSosDevices()} className="block mt-3 rounded-lg border border-red-700 px-4 py-2 font-semibold disabled:opacity-50">Consultar aparelhos autorizados</button>
              {sosListFamily===enrollmentFamilyId&&sosListFamily&&<div className="mt-3 space-y-2">{!sosDevices.length&&<p>Nenhum aparelho SOS autorizado.</p>}{sosDevices.map(device=><div key={device.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3"><div><p className="font-semibold">{device.name}</p><p className="text-xs">{new Date(device.created_at).toLocaleString()}</p></div><button type="button" disabled={sosBusy} onClick={()=>void manageSosDevices(device.id)} className="rounded border border-red-700 px-3 py-2">Revogar SOS</button></div>)}</div>}
              {sosError&&<p role="alert" className="mt-2">{sosError}</p>}
              {sosCode&&<div className="mt-3 bg-white rounded-lg p-3"><p className="text-sm">Código de uso único, válido por 15 minutos. Entregue apenas ao titular verificado.</p><input readOnly value={sosCode} className="w-full my-2 border rounded p-2 font-mono text-xs" aria-label="Código SOS"/><button type="button" onClick={()=>void navigator.clipboard.writeText(sosCode).catch(()=>setSosError('Selecione e copie o código manualmente.'))} className="mr-3 underline">Copiar código</button><button type="button" onClick={()=>setSosCode('')} className="underline">Ocultar</button></div>}
            </section>
            <div className="w-full">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b text-gray-500">
                    <th className="py-2 px-1 sm:px-4 hidden sm:table-cell">ID</th>
                    <th className="py-2 px-1 sm:px-4">Nome</th>
                    <th className="py-2 px-1 sm:px-4 text-center">Plano</th>
                    <th className="py-2 px-1 sm:px-4 hidden sm:table-cell">Criado em</th>
                    <th className="py-2 px-1 sm:px-4 text-center">Status</th>
                    <th className="py-2 px-1 sm:px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {families.map((family, index) => (
                    <tr key={`${family.id}-${index}`} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="py-2 px-1 sm:px-4 font-mono text-gray-400 hidden sm:table-cell">{family.id}</td>
                      <td className="py-2 px-1 sm:px-4 font-bold text-gray-900 break-words max-w-[120px] sm:max-w-none">
                        <div>{family.name}</div>
                        <div className="text-[10px] text-gray-500 font-mono font-normal sm:hidden mt-0.5">ID: {family.id}</div>
                      </td>
                      <td className="py-2 px-1 sm:px-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-[10px] sm:text-xs font-bold uppercase ${family.plan === 'premium' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                          {family.plan}
                        </span>
                      </td>
                      <td className="py-2 px-1 sm:px-4 text-gray-500 hidden sm:table-cell">
                        {new Date(family.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-2 px-1 sm:px-4 text-center">
                        <span className="text-green-600 font-bold text-[10px] sm:text-xs uppercase">Ativo</span>
                      </td>
                      <td className="py-2 px-1 sm:px-4 text-right">
                        <button
                          onClick={() => openFamilyPageAccess(family)}
                          className="text-indigo-500 hover:text-indigo-700 p-1 mr-2"
                          title="Configurar acesso às páginas"
                        >
                          <Settings size={16} />
                        </button>
                        <button
                          onClick={() => handleCopyFamilyLink(family.id)}
                          className="text-blue-400 hover:text-blue-600 p-1 mr-2"
                          title="Copiar Link de Acesso"
                        >
                          <Copy size={16} />
                        </button>
                        <button
                          onClick={() => setFamilyToDelete(family.id)}
                          className="text-red-400 hover:text-red-600 p-1"
                          title="Excluir Família"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {families.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-400 italic">Nenhuma família registrada.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {pageAccessFamilyId && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
            <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Acesso às páginas</h3>
                  <p className="mt-1 text-sm text-gray-600">
                    Família: <strong>{families.find(family => family.id === pageAccessFamilyId)?.name || pageAccessFamilyId}</strong>
                  </p>
                  <p className="mt-1 text-xs text-gray-500">Desmarque as páginas que esta família não poderá abrir. As páginas não marcadas continuam liberadas.</p>
                </div>
                <button type="button" onClick={() => setPageAccessFamilyId(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Fechar">
                  <X size={20} />
                </button>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {FAMILY_PAGE_ACCESS_OPTIONS.map(page => {
                  const allowed = !draftDisabledPages.includes(page.path);
                  return (
                    <label key={page.path} className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 p-3 text-sm text-gray-800 hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={allowed}
                        onChange={event => setDraftDisabledPages(current =>
                          event.target.checked
                            ? current.filter(path => path !== page.path)
                            : [...current, page.path]
                        )}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className="flex-1">{page.label}</span>
                      <span className={allowed ? 'text-xs font-semibold text-emerald-600' : 'text-xs font-semibold text-red-600'}>
                        {allowed ? 'Liberada' : 'Bloqueada'}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-5 rounded-xl border p-4 text-gray-800 space-y-2">
                <h4 className="font-bold flex items-center gap-2"><ShieldCheck size={18}/> Proteção Inteligente</h4>
                <p className="text-xs text-gray-600">Controle de novas viagens. SOS e viagens já iniciadas permanecem disponíveis. Esta configuração é salva separadamente.</p>
                <label className="flex items-center gap-2"><input type="checkbox" checked={tripAllowed===true} disabled={tripAllowed===null||tripBusy} onChange={async e=>{const id=pageAccessFamilyId;const next=e.target.checked;if(!id)return;setTripBusy(true);setTripError('');try{setTripAllowed(await tripSettings(id,next));showNotification('Permissão de viagens salva.','success');}catch(error){setTripError((error as Error).message);}finally{setTripBusy(false);}}}/> Permitir novas viagens</label>
                <p role="status" className="text-xs">{tripError|| (tripBusy?'Salvando...':tripAllowed===null?'Consultando...':tripAllowed?'Liberado':'Bloqueado')}</p>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setDraftDisabledPages([])}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Liberar todas
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPageAccessFamilyId(null)} disabled={savingPageAccess} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">
                    Cancelar
                  </button>
                  <button type="button" onClick={() => void saveFamilyPageAccess()} disabled={savingPageAccess} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                    <Save size={16} />
                    {savingPageAccess ? 'Salvando...' : 'Salvar permissões'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Delete Family Confirmation Modal */}
        {familyToDelete && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Excluir Família?</h3>
              <p className="text-gray-600 mb-6">
                Tem certeza que deseja excluir a família <span className="font-bold text-indigo-600">{families.find(f => f.id === familyToDelete)?.name}</span>?
                Esta ação removerá todos os dados associados e não pode ser desfeita.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setFamilyToDelete(null)}
                  disabled={isDeletingFamily}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancelar
                </button>
                <button
                  onClick={executeDeleteFamily}
                  disabled={isDeletingFamily}
                  className="px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-lg font-bold transition-colors shadow-lg shadow-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeletingFamily ? 'Excluindo...' : 'Sim, Excluir'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'support' && (
          <div className="grid lg:grid-cols-3 gap-4 md:gap-6">

            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="p-4 border-b">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <MessageCircle className="text-indigo-600" />
                    Conversas
                  </h2>
                  {Object.values(supportUnreadByFamily).reduce((sum, count) => sum + count, 0) > 0 && (
                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                      {Object.values(supportUnreadByFamily).reduce((sum, count) => sum + count, 0)} novas
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Famílias com mensagens novas aparecem primeiro.
                </p>
                <div className="relative mt-3">
                  <input
                    type="search"
                    value={supportSearch}
                    onChange={event => setSupportSearch(event.target.value)}
                    placeholder="Buscar família por nome ou ID..."
                    aria-label="Buscar conversa por família"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div className="max-h-[600px] overflow-y-auto">
                {[...families]
                  .filter(family => {
                    const query = supportSearch.trim().toLocaleLowerCase('pt-BR');
                    return !query || family.name.toLocaleLowerCase('pt-BR').includes(query) || family.id.toLocaleLowerCase('pt-BR').includes(query);
                  })
                  .sort((a, b) => (supportUnreadByFamily[b.id] || 0) - (supportUnreadByFamily[a.id] || 0) || a.name.localeCompare(b.name, 'pt-BR'))
                  .map((family, index) => (
                  <button
                    key={`${family.id}-${index}`}
                    type="button"
                    onClick={() => loadSupportConversation(family.id)}
                    className={`w-full text-left p-4 border-b hover:bg-gray-50 transition-colors ${
                      selectedSupportFamily === family.id
                        ? 'bg-indigo-50 border-l-4 border-l-indigo-600'
                        : ''
                    }`}
                  >
                    <div className="font-bold text-gray-900">
                      {family.name}
                    </div>
                    <div className="text-xs text-gray-500 font-mono mt-1">
                      ID: {family.id}
                    </div>
                    {(supportUnreadByFamily[family.id] || 0) > 0 && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs font-bold text-red-600">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                        {supportUnreadByFamily[family.id]} mensagem(ns) nova(s)
                      </div>
                    )}
                  </button>
                ))}

                {families.length === 0 && (
                  <div className="p-6 text-center text-gray-400">
                    Nenhuma família cadastrada.
                  </div>
                )}
                {families.length > 0 && !families.some(family => {
                  const query = supportSearch.trim().toLocaleLowerCase('pt-BR');
                  return !query || family.name.toLocaleLowerCase('pt-BR').includes(query) || family.id.toLocaleLowerCase('pt-BR').includes(query);
                }) && (
                  <div className="p-6 text-center text-sm text-gray-400">
                    Nenhuma família encontrada.
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col min-h-[650px]">
              {!selectedSupportFamily ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
                  <MessageCircle size={48} className="text-gray-300 mb-4" />
                  <h3 className="text-lg font-bold text-gray-700">
                    Selecione uma conversa
                  </h3>
                  <p className="text-sm text-gray-500 mt-2">
                    Escolha uma família ao lado para visualizar e responder as mensagens.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-gray-900">
                        {families.find(f => f.id === selectedSupportFamily)?.name || selectedSupportFamily}
                      </h2>
                      <p className="text-xs text-gray-500 font-mono">
                        ID: {selectedSupportFamily}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSupportResolve}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-semibold text-sm ${
                          supportResolved
                            ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                            : 'bg-green-100 text-green-700 hover:bg-green-200'
                        }`}
                      >
                        {supportResolved ? 'Reabrir conversa' : 'Solucionar'}
                      </button>

                      <button
                        type="button"
                        onClick={handleSupportBlock}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-semibold text-sm ${
                          supportBlocked
                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                            : 'bg-red-100 text-red-700 hover:bg-red-200'
                        }`}
                      >
                        {supportBlocked ? (
                          <>
                            <Unlock size={17} />
                            Desbloquear
                          </>
                        ) : (
                          <>
                            <Lock size={17} />
                            Bloquear
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleSupportDelete}
                        className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-semibold text-sm bg-red-600 text-white hover:bg-red-700"
                      >
                        <Trash2 size={17} />
                        Excluir
                      </button>
                    </div>
                  </div>

                  {supportBlocked && (
                    <div className="mx-4 mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 flex items-center gap-2">
                      <Lock size={17} />
                      Esta família está bloqueada para enviar novas mensagens.
                    </div>
                  )}

                  <div className="flex-1 p-4 overflow-y-auto bg-gray-50 min-h-[400px]">
                    {supportLoading ? (
                      <div className="h-full flex items-center justify-center text-gray-500">
                        Carregando conversa...
                      </div>
                    ) : supportMessages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-center text-gray-400">
                        <div>
                          <MessageCircle size={40} className="mx-auto mb-3" />
                          <p>Nenhuma mensagem nesta conversa.</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {supportMessages.map((item) => {
                          const isAdmin = item.sender_type === 'admin';

                          return (
                            <div
                              key={item.id}
                              className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                            >
                              <div className="max-w-[85%] md:max-w-[70%]">
                                <div
                                  className={`rounded-2xl px-4 py-3 ${
                                    isAdmin
                                      ? 'bg-indigo-600 text-white rounded-br-md'
                                      : 'bg-white text-gray-800 border border-gray-200 rounded-bl-md'
                                  }`}
                                >
                                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                                    {item.message}
                                  </p>
                                </div>

                                <div
                                  className={`text-[11px] text-gray-400 mt-1 ${
                                    isAdmin ? 'text-right' : 'text-left'
                                  }`}
                                >
                                  {isAdmin ? 'Você' : 'Família'} ·{' '}
                                  {new Date(item.created_at).toLocaleString('pt-BR', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="p-4 border-t bg-white">
                    <div className="flex items-end gap-3">
                      <textarea
                        value={supportMessage}
                        onChange={(e) => setSupportMessage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSupportSend();
                          }
                        }}
                        placeholder="Digite sua resposta..."
                        rows={2}
                        disabled={supportSending}
                        className="flex-1 resize-none rounded-xl border border-gray-300 px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                      />

                      <button
                        type="button"
                        onClick={handleSupportSend}
                        disabled={!supportMessage.trim() || supportSending}
                        className="shrink-0 w-12 h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white flex items-center justify-center"
                        title="Enviar resposta"
                      >
                        <Send size={20} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'plans' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                onClick={() => setIsPlanModalOpen(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                <Plus size={20} /> Novo Plano
              </button>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              {plans.map((plan, index) => (
                <div key={`${plan.id}-${index}`} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 relative group">
                  <button
                    onClick={() => setPlanToDelete(plan.id)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Excluir Plano"
                  >
                    <Trash2 size={20} />
                  </button>

                  <div className="flex justify-between items-start mb-4 pr-8">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        {plan.name}
                        {savedPlanId === plan.id && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full animate-pulse flex items-center gap-1">
                            <Check size={12} /> Salvo
                          </span>
                        )}
                      </h3>
                      <span className="text-xs text-gray-500 uppercase tracking-wider">ID: {plan.id}</span>
                    </div>
                    {plan.popular && (
                      <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-1 rounded-full uppercase">Popular</span>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Imagem do Plano (URL ou Upload)</label>
                      <div className="flex gap-2 mb-2">
                        <input
                          type="text"
                          value={plan.image || ''}
                          onChange={e => handleUpdatePlan({ ...plan, image: e.target.value })}
                          className="flex-1 p-2 border rounded-lg text-sm"
                          placeholder="https://..."
                        />
                        <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 p-2 rounded-lg text-gray-600 transition-colors">
                          <Image size={20} />
                          <input
                            type="file"
                            className="hidden"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  handleUpdatePlan({ ...plan, image: reader.result as string });
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>
                      </div>
                      {plan.image && (
                        <div className="relative flex h-44 w-full items-center justify-center rounded-lg border bg-white p-3">
                          <img src={plan.image} alt={plan.name} className="h-full w-full object-contain" />
                          <button
                            onClick={() => handleUpdatePlan({ ...plan, image: undefined })}
                            className="absolute top-2 right-2 bg-white/80 p-1 rounded-full text-red-500 hover:bg-white"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Nome do Plano</label>
                      <input
                        type="text"
                        value={plan.name || ''}
                        onChange={e => handleUpdatePlan({ ...plan, name: e.target.value })}
                        className="w-full p-2 border rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Preço (R$)</label>
                        <input
                          type="number"
                          value={plan.price ?? 0}
                          onChange={e => handleUpdatePlan({ ...plan, price: Number(e.target.value) })}
                          className="w-full p-2 border rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Período</label>
                        <input
                          type="text"
                          value={plan.period || ''}
                          onChange={e => handleUpdatePlan({ ...plan, period: e.target.value })}
                          className="w-full p-2 border rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-4">
                      <label className="block text-sm font-semibold text-gray-800 mb-1">Duração do acesso após pagamento</label>
                      <p className="text-xs text-gray-600 mb-2">Define por quanto tempo a família terá o plano ativo. Alterar este prazo não modifica assinaturas já pagas.</p>
                      <select
                        value={`${plan.durationUnit || (String(plan.period || '').toLowerCase().includes('ano') ? 'months' : 'days')}:${plan.durationValue ?? (String(plan.period || '').toLowerCase().includes('ano') ? 12 : 30)}`}
                        onChange={e => {
                          const [durationUnit, rawValue] = e.target.value.split(':');
                          handleUpdatePlan({
                            ...plan,
                            durationUnit: durationUnit as 'days' | 'months',
                            durationValue: Number(rawValue),
                          });
                        }}
                        className="w-full p-2 border rounded-lg bg-white"
                      >
                        <option value="days:30">30 dias</option>
                        <option value="days:90">90 dias</option>
                        <option value="months:6">6 meses</option>
                        <option value="months:12">12 meses</option>
                      </select>
                      <p className="text-xs text-gray-500 mt-2">
                        Prazo configurado: {plan.durationValue ?? (String(plan.period || '').toLowerCase().includes('ano') ? 12 : 30)} {(plan.durationUnit || (String(plan.period || '').toLowerCase().includes('ano') ? 'months' : 'days')) === 'months' ? ((plan.durationValue ?? 12) === 1 ? 'mês' : 'meses') : 'dias'}.
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Texto do Botão (CTA)</label>
                      <input
                        type="text"
                        value={plan.cta || ''}
                        onChange={e => handleUpdatePlan({ ...plan, cta: e.target.value })}
                        className="w-full p-2 border rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Funcionalidades (separadas por vírgula)</label>
                      <textarea
                        value={(plan.features || []).join(', ')}
                        onChange={e => handleUpdatePlan({ ...plan, features: e.target.value.split(',').map(f => f.trim()) })}
                        className="w-full p-2 border rounded-lg h-24"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!plan.popular}
                        onChange={e => handleUpdatePlan({ ...plan, popular: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <label className="text-sm text-gray-700">Destacar como Popular</label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'landing' && (
          <div className="bg-white p-6 rounded-xl shadow-sm max-w-3xl mx-auto">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Layout className="text-indigo-600" /> Configuração da Landing Page
            </h2>

            <form onSubmit={handleUpdateLanding} className="space-y-6">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-3">
                <label className="block text-sm font-bold text-blue-900">Visual da página inicial</label>
                <select value={landingConfig.appearance || 'premium'} onChange={e => setLandingConfig({...landingConfig, appearance: e.target.value === 'premium' ? 'premium' : 'classic'})} className="w-full p-3 border rounded-lg bg-white text-gray-900">
                  <option value="classic">Clássico — visual original</option>
                  <option value="premium">Premium — HomeFin azul LED</option>
                </select>
                <label className="flex items-center gap-2 text-sm text-blue-900">
                  <input type="checkbox" checked={landingConfig.premiumEffects !== false} onChange={e => setLandingConfig({...landingConfig, premiumEffects:e.target.checked})} />
                  Ativar efeitos luminosos e animações do modo premium
                </label>
                <p className="text-xs text-blue-800">Salve para aplicar a todas as famílias. Você pode voltar ao clássico a qualquer momento, mantendo as configurações anteriores.</p>
                <a href="/#/?landingPreview=premium" target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-blue-700 underline">Prévia premium</a>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Título Principal</label>
                <textarea
                  value={landingConfig.title || ''}
                  onChange={e => setLandingConfig({ ...landingConfig, title: e.target.value })}
                  className="w-full p-3 border rounded-lg h-24 font-bold text-lg"
                  placeholder="Use Enter para quebra de linha"
                />
                <p className="text-xs text-gray-500 mt-1">Use Enter para criar quebras de linha no título.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
                <textarea
                  value={landingConfig.subtitle || ''}
                  onChange={e => setLandingConfig({ ...landingConfig, subtitle: e.target.value })}
                  className="w-full p-3 border rounded-lg h-20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Texto do Botão Principal</label>
                <input
                  type="text"
                  value={landingConfig.buttonText || ''}
                  onChange={e => setLandingConfig({ ...landingConfig, buttonText: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Imagem de Fundo (URL ou Upload)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={landingConfig.bannerImage || ''}
                      onChange={e => setLandingConfig({ ...landingConfig, bannerImage: e.target.value })}
                      className="flex-1 p-3 border rounded-lg min-w-0"
                      placeholder="https://..."
                    />
                    <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 p-3 rounded-lg text-gray-600 transition-colors flex items-center justify-center">
                      <Image size={20} />
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setLandingConfig({ ...landingConfig, bannerImage: reader.result as string });
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                  {landingConfig.bannerImage && (
                    <div className="mt-2 h-24 w-full rounded-lg bg-cover bg-center border relative group">
                        <div style={{ backgroundImage: `url(${landingConfig.bannerImage})` }} className="w-full h-full rounded-lg bg-cover bg-center"></div>
                        <button
                            type="button"
                            onClick={() => setLandingConfig({ ...landingConfig, bannerImage: '' })}
                            className="absolute top-2 right-2 bg-white/80 p-1 rounded-full text-red-500 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <X size={16} />
                        </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Logo (PNG Transparente Recomendado)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={landingConfig.logoImage || ''}
                      onChange={e => setLandingConfig({ ...landingConfig, logoImage: e.target.value })}
                      className="flex-1 p-3 border rounded-lg min-w-0"
                      placeholder="https://..."
                    />
                    <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 p-3 rounded-lg text-gray-600 transition-colors flex items-center justify-center">
                      <Image size={20} />
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setLandingConfig({ ...landingConfig, logoImage: reader.result as string });
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                  {landingConfig.logoImage && (
                    <div className="mt-2 p-4 bg-gray-100 rounded-lg flex justify-center relative group">
                      <img
                        src={landingConfig.logoImage}
                        alt="Logo Preview"
                        className="object-contain transition-all duration-300"
                        style={{
                          width: landingConfig.logoWidth ? `${landingConfig.logoWidth}px` : '48px',
                          borderRadius: landingConfig.logoRadius ? `${landingConfig.logoRadius}px` : '0px'
                        }}
                      />
                      <button
                            type="button"
                            onClick={() => setLandingConfig({ ...landingConfig, logoImage: '' })}
                            className="absolute top-2 right-2 bg-white/80 p-1 rounded-full text-red-500 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <X size={16} />
                        </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4 mt-2">
                    <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Largura Logo (px)</label>
                        <input
                            type="number"
                            value={landingConfig.logoWidth || '48'}
                            onChange={e => setLandingConfig({ ...landingConfig, logoWidth: e.target.value })}
                            className="w-full p-2 border rounded-lg text-sm"
                            placeholder="Ex: 150"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Raio Borda (px)</label>
                        <input
                            type="number"
                            value={landingConfig.logoRadius || '0'}
                            onChange={e => setLandingConfig({ ...landingConfig, logoRadius: e.target.value })}
                            className="w-full p-2 border rounded-lg text-sm"
                            placeholder="Ex: 10"
                        />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome do App (PWA)</label>
                  <input
                    type="text"
                    value={landingConfig.pwaName || ''}
                    onChange={e => setLandingConfig({ ...landingConfig, pwaName: e.target.value })}
                    className="w-full p-3 border rounded-lg"
                    placeholder="Ex: HomeFin"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ícone PWA (App Instalável)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={landingConfig.pwaIcon || ''}
                      onChange={e => setLandingConfig({ ...landingConfig, pwaIcon: e.target.value })}
                      className="flex-1 p-3 border rounded-lg min-w-0"
                      placeholder="https://..."
                    />
                    <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 p-3 rounded-lg text-gray-600 transition-colors flex items-center justify-center">
                      <Image size={20} />
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setLandingConfig({ ...landingConfig, pwaIcon: reader.result as string });
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                  {landingConfig.pwaIcon && (
                    <div className="mt-2 p-4 bg-gray-100 rounded-lg flex justify-center relative group">
                      <img src={landingConfig.pwaIcon} alt="PWA Icon Preview" className="h-12 w-12 object-contain rounded-lg" />
                      <button
                            type="button"
                            onClick={() => setLandingConfig({ ...landingConfig, pwaIcon: '' })}
                            className="absolute top-2 right-2 bg-white/80 p-1 rounded-full text-red-500 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <X size={16} />
                        </button>
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-1">Recomendado: Imagem quadrada (512x512px) PNG.</p>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cor Inicial (Degradê)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={landingConfig.bgColorStart || '#312e81'}
                      onChange={e => setLandingConfig({ ...landingConfig, bgColorStart: e.target.value })}
                      className="h-10 w-10 rounded border cursor-pointer"
                    />
                    <input
                      type="text"
                      value={landingConfig.bgColorStart || '#312e81'}
                      onChange={e => setLandingConfig({ ...landingConfig, bgColorStart: e.target.value })}
                      className="flex-1 p-2 border rounded-lg uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cor Final (Degradê)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={landingConfig.bgColorEnd || '#3730a3'}
                      onChange={e => setLandingConfig({ ...landingConfig, bgColorEnd: e.target.value })}
                      className="h-10 w-10 rounded border cursor-pointer"
                    />
                    <input
                      type="text"
                      value={landingConfig.bgColorEnd || '#3730a3'}
                      onChange={e => setLandingConfig({ ...landingConfig, bgColorEnd: e.target.value })}
                      className="flex-1 p-2 border rounded-lg uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cor do Texto (Geral)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={landingConfig.textColor || '#ffffff'}
                      onChange={e => setLandingConfig({ ...landingConfig, textColor: e.target.value })}
                      className="h-10 w-10 rounded border cursor-pointer"
                    />
                    <input
                      type="text"
                      value={landingConfig.textColor || '#ffffff'}
                      onChange={e => setLandingConfig({ ...landingConfig, textColor: e.target.value })}
                      className="flex-1 p-2 border rounded-lg uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cor do Título (Parte 1)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={landingConfig.titleColor || '#ffffff'}
                      onChange={e => setLandingConfig({ ...landingConfig, titleColor: e.target.value })}
                      className="h-10 w-10 rounded border cursor-pointer"
                    />
                    <input
                      type="text"
                      value={landingConfig.titleColor || '#ffffff'}
                      onChange={e => setLandingConfig({ ...landingConfig, titleColor: e.target.value })}
                      className="flex-1 p-2 border rounded-lg uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cor Destaque Início (Parte 2)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={landingConfig.accentColorStart || '#818cf8'}
                      onChange={e => setLandingConfig({ ...landingConfig, accentColorStart: e.target.value })}
                      className="h-10 w-10 rounded border cursor-pointer"
                    />
                    <input
                      type="text"
                      value={landingConfig.accentColorStart || '#818cf8'}
                      onChange={e => setLandingConfig({ ...landingConfig, accentColorStart: e.target.value })}
                      className="flex-1 p-2 border rounded-lg uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cor Destaque Fim (Parte 2)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={landingConfig.accentColorEnd || '#c084fc'}
                      onChange={e => setLandingConfig({ ...landingConfig, accentColorEnd: e.target.value })}
                      className="h-10 w-10 rounded border cursor-pointer"
                    />
                    <input
                      type="text"
                      value={landingConfig.accentColorEnd || '#c084fc'}
                      onChange={e => setLandingConfig({ ...landingConfig, accentColorEnd: e.target.value })}
                      className="flex-1 p-2 border rounded-lg uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t">
                <button
                  type="submit"
                  className={`w-full py-3 rounded-lg font-bold transition-all flex items-center justify-center gap-2 ${
                    savedTabs['landing']
                      ? 'bg-green-600 text-white scale-[1.02] shadow-lg'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {savedTabs['landing'] ? <Check size={20} /> : <Save size={20} />}
                  {savedTabs['landing'] ? 'Salvo com Sucesso!' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        )}
        {activeTab === 'banner' && (
          <AdminPageAdvertisements
            saved={!!savedTabs['banner']}
            onSaved={() => showSavedFeedback('banner')}
          />
        )}
        {activeTab === 'payments' && (
          <div className="bg-white p-6 rounded-xl shadow-sm max-w-3xl mx-auto">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <CreditCard className="text-indigo-600" /> Configuração de Pagamentos
            </h2>

            <form onSubmit={handleUpdatePayment} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Chave PIX</label>
                <input
                  type="text"
                  value={paymentConfig.pixKey || ''}
                  onChange={e => setPaymentConfig({ ...paymentConfig, pixKey: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                  placeholder="CPF, CNPJ, Email ou Chave Aleatória"
                />
                <p className="text-xs text-gray-500 mt-1">Esta chave será exibida para o usuário copiar no checkout.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">URL do QR Code PIX (Opcional)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={paymentConfig.pixQrCodeUrl || ''}
                    onChange={e => setPaymentConfig({ ...paymentConfig, pixQrCodeUrl: e.target.value })}
                    className="flex-1 p-3 border rounded-lg min-w-0"
                    placeholder="https://..."
                  />
                  <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 p-3 rounded-lg text-gray-600 transition-colors flex items-center justify-center">
                    <Image size={20} />
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setPaymentConfig({ ...paymentConfig, pixQrCodeUrl: reader.result as string });
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
                {paymentConfig.pixQrCodeUrl && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg flex justify-center relative group w-fit mx-auto border">
                    <img src={paymentConfig.pixQrCodeUrl} alt="QR Code Preview" className="w-32 h-32 object-contain" />
                    <button
                      type="button"
                      onClick={() => setPaymentConfig({ ...paymentConfig, pixQrCodeUrl: '' })}
                      className="absolute top-2 right-2 bg-white/80 p-1 rounded-full text-red-500 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
                <p className="text-xs text-gray-500 mt-1">Se não fornecido, um placeholder será exibido.</p>
              </div>

              <div className="pt-6 border-t border-gray-100">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <DollarSign className="text-blue-500" /> Integração Mercado Pago
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Public Key (Chave Pública)</label>
                    <input
                      type="text"
                      value={paymentConfig.mercadoPagoPublicKey || ''}
                      onChange={e => setPaymentConfig({ ...paymentConfig, mercadoPagoPublicKey: e.target.value })}
                      className="w-full p-3 border rounded-lg font-mono text-sm"
                      placeholder="TEST-..."
                    />
                    <p className="text-xs text-gray-500 mt-1">Usada no frontend para criar tokens de cartão.</p>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-semibold text-amber-900">Token privado protegido no servidor</p>
                    <p className="mt-1 text-xs text-amber-800">
                      Configure MERCADO_PAGO_ACCESS_TOKEN nas variáveis de ambiente do projeto Vercel.
                      Não salve o token privado nesta tela nem o envie pelo navegador.
                    </p>
                  </div>

                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                    <h4 className="text-sm font-bold text-blue-800 mb-2">Webhook URL (Para Vercel)</h4>
                    <div className="flex items-center gap-2 bg-white p-2 rounded border border-blue-200">
                      <code className="text-xs text-gray-600 flex-1 overflow-x-auto whitespace-nowrap">
                        {window.location.origin}/api/webhook
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/api/webhook`);
                          showNotification('URL copiada!', 'success');
                        }}
                        className="text-blue-600 hover:text-blue-800 p-1"
                        title="Copiar URL"
                      >
                        <Copy size={16} />
                      </button>
                    </div>
                    <p className="text-xs text-blue-600 mt-2">
                      Configure esta URL no painel do Mercado Pago para receber notificações de pagamento automático.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t">
                <button
                  type="submit"
                  className={`w-full py-3 rounded-lg font-bold transition-all flex items-center justify-center gap-2 ${
                    savedTabs['payments']
                      ? 'bg-green-600 text-white scale-[1.02] shadow-lg'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {savedTabs['payments'] ? <Check size={20} /> : <Save size={20} />}
                  {savedTabs['payments'] ? 'Salvo com Sucesso!' : 'Salvar Configurações'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="bg-white p-6 rounded-xl shadow-sm max-w-2xl mx-auto">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Settings className="text-indigo-600" /> Segurança do Painel
            </h2>

            <form onSubmit={handleUpdateSecurity} className="space-y-6">
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
                <div className="flex">
                  <div className="ml-3">
                    <p className="text-sm text-yellow-700">
                      Mantenha estas credenciais seguras. A palavra-chave é a única forma de recuperar o acesso caso esqueça a senha.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nova Senha de Acesso</label>
                <input
                  type="password"
                  value={securityConfig.newPassword}
                  onChange={e => setSecurityConfig({ ...securityConfig, newPassword: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                  placeholder="Deixe em branco para manter a atual"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar Nova Senha</label>
                <input
                  type="password"
                  value={securityConfig.confirmPassword}
                  onChange={e => setSecurityConfig({ ...securityConfig, confirmPassword: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                  placeholder="Repita a nova senha"
                />
              </div>

              <div className="pt-4 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-1">Palavra-chave de Recuperação</label>
                <input
                  type="text"
                  value={securityConfig.recoveryKeyword}
                  onChange={e => setSecurityConfig({ ...securityConfig, recoveryKeyword: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                  placeholder="Ex: nome do cachorro, cidade natal..."
                />
                <p className="text-xs text-gray-500 mt-1">
                    Este campo antigo não recupera mais o acesso administrativo. A senha é validada no servidor; altere HOMEFIN_ADMIN_SECRET nas variáveis de ambiente da Vercel. Não informe o segredo neste painel.
                </p>
              </div>

              <div className="pt-4 border-t">
                <button
                  type="submit"
                  className={`w-full py-3 rounded-lg font-bold transition-all flex items-center justify-center gap-2 ${
                    savedTabs['security']
                      ? 'bg-green-600 text-white scale-[1.02] shadow-lg'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {savedTabs['security'] ? <Check size={20} /> : <Save size={20} />}
                  {savedTabs['security'] ? 'Atualizado com Sucesso!' : 'Atualizar Credenciais'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="max-w-3xl mx-auto bg-white p-5 md:p-8 rounded-xl shadow-sm">
            <h2 className="text-xl md:text-2xl font-bold text-gray-900 flex items-center gap-2 mb-2">
              <Bell className="text-indigo-600" /> Notificações em Massa
            </h2>
            <p className="text-sm text-gray-600 mb-6">
              Envie um aviso aos dispositivos familiares com inscrição Push ativa e permissão para receber notificações.
            </p>

            <section className="mb-8 rounded-lg border border-indigo-100 bg-indigo-50 p-4">
              <h3 className="font-semibold text-gray-900">Notificações do suporte neste dispositivo</h3>
              <p className="mt-1 text-sm text-gray-600">
                Receba um aviso quando uma família enviar uma mensagem, inclusive com o painel em segundo plano quando o navegador oferecer suporte.
              </p>
              <button
                type="button"
                onClick={handleToggleAdminPush}
                disabled={adminPushBusy || adminPushSubscribed === null}
                className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {adminPushBusy
                  ? 'Atualizando...'
                  : adminPushSubscribed === null
                    ? 'Verificando inscrição...'
                    : adminPushSubscribed
                      ? 'Desativar neste dispositivo'
                      : 'Ativar neste dispositivo'}
              </button>
            </section>

            <form onSubmit={handleSendBroadcast} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Título</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={broadcastTitle}
                  onChange={e => setBroadcastTitle(e.target.value)}
                  className="w-full p-3 border rounded-lg"
                  placeholder="Ex.: Aviso importante"
                />
                <p className="text-xs text-gray-500 mt-1">O prefixo “HomeFin - ” será adicionado automaticamente.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mensagem</label>
                <textarea
                  required
                  maxLength={500}
                  rows={4}
                  value={broadcastBody}
                  onChange={e => setBroadcastBody(e.target.value)}
                  className="w-full p-3 border rounded-lg resize-y"
                  placeholder="Digite a mensagem que as famílias receberão..."
                />
                <p className="text-xs text-gray-500 mt-1">{broadcastBody.length}/500 caracteres</p>
              </div>

              {broadcastError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
                  {broadcastError}
                </div>
              )}

              {broadcastResult && (
                <div role="status" className="p-4 rounded-lg bg-green-50 text-green-800 text-sm space-y-1">
                  <p className="font-bold">Processamento concluído pela API.</p>
                  <p>Envios Push aceitos: {broadcastResult.sent}</p>
                  <p>Falhas no envio: {broadcastResult.failed}</p>
                  <p>Inscrições encontradas: {broadcastResult.subscriptions}</p>
                  {Object.keys(broadcastResult.failuresByStatus).length > 0 && (
                    <p>Códigos das falhas: {Object.entries(broadcastResult.failuresByStatus).map(([code, count]) => `${code}: ${count}`).join(', ')}</p>
                  )}
                  {broadcastResult.failureMessages.length > 0 && (
                    <div className="mt-2 space-y-2">
                      <p className="font-semibold">Detalhes técnicos das falhas:</p>
                      {broadcastResult.failureMessages.map((item, index) => (
                        <p key={`${item.statusCode}-${index}`} className="break-words">
                          HTTP {item.statusCode}: {item.message}
                        </p>
                      ))}
                    </div>
                  )}
                  {broadcastResult.expiredRemoved > 0 && <p>Inscrições expiradas removidas: {broadcastResult.expiredRemoved}</p>}
                  <p className="text-xs mt-2">Envio aceito não garante que a notificação foi exibida ou lida.</p>
                </div>
              )}

              <button
                type="submit"
                disabled={broadcastLoading || !broadcastTitle.trim() || !broadcastBody.trim()}
                className="w-full py-3 rounded-lg font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                <Send size={18} />
                {broadcastLoading ? 'Enviando...' : 'Enviar para todas as famílias'}
              </button>
            </form>
          </div>
        )}

        {/* Plan Creation Modal */}
        {isPlanModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Novo Plano</h3>
              <input
                type="text"
                value={newPlanName}
                onChange={e => setNewPlanName(e.target.value)}
                className="w-full p-3 border rounded-lg mb-6"
                placeholder="Nome do Plano (ex: Família Gold)"
                autoFocus
              />
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setIsPlanModalOpen(false)}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreatePlan}
                  className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg font-bold transition-colors"
                  disabled={!newPlanName}
                >
                  Criar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Plan Delete Confirmation Modal */}
        {planToDelete && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Excluir Plano?</h3>
              <p className="text-gray-600 mb-6">
                Tem certeza que deseja excluir este plano? Esta ação não pode ser desfeita.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setPlanToDelete(null)}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={executeDeletePlan}
                  className="px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-lg font-bold transition-colors shadow-lg shadow-red-500/30"
                >
                  Sim, Excluir
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SuperAdmin;
