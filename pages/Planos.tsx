import { showNotification } from '../services/utils/notifications';
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Star, Shield, Zap, X, CreditCard, QrCode, Copy, Tag, Loader2 } from 'lucide-react';
import { db } from '../services/db';
import { saasDb, Plan, PaymentConfig } from '../services/saasDb';
import { createPixPayment, createCardPayment, confirmMercadoPagoPayment, MercadoPagoPaymentResponse } from '../services/mercadoPago';
import { initMercadoPago, CardPayment } from '@mercadopago/sdk-react';

const Planos: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    let active = true;
    const familyId = localStorage.getItem('homefin_current_family_id');
    if (familyId && familyId !== 'v1' && location.state?.flow !== 'signup') {
      void db.getSettings().then(s => { if (active) document.documentElement.classList.toggle('dark', s.theme === 'dark'); }).catch(() => {});
    }
    return () => { active = false; };
  }, [location.state]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'card'>('pix');
  const [loading, setLoading] = useState(false);
  const [currentFamilyPlan, setCurrentFamilyPlan] = useState<'free' | 'premium' | null>(null);
  const [currentPaidPlanId, setCurrentPaidPlanId] = useState<string | null>(null);
  
  // Mercado Pago State
  const [mercadoPagoPayment, setMercadoPagoPayment] = useState<MercadoPagoPaymentResponse | null>(null);
  const [isGeneratingPix, setIsGeneratingPix] = useState(false);
  
  // Discount Code State
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<number | null>(null);
  const [discountMessage, setDiscountMessage] = useState('');

  useEffect(() => {
    let active = true;
    const config = saasDb.getPaymentConfig();
    setPaymentConfig(config);

    const refreshFamilyPlan = async () => {
      try {
        // A ativação do pagamento ocorre no servidor. Buscar o SaaS remoto
        // antes de decidir qual botão mostrar evita usar o cache antigo do aparelho.
        await saasDb.syncFromSupabase();
      } catch (error) {
        console.error('Não foi possível atualizar o plano da família:', error);
      }
      if (!active) return;

      const familyId = localStorage.getItem('homefin_current_family_id');
      const family = familyId
        ? saasDb.getFamilies().find(f => f.id === familyId)
        : undefined;
      setPlans(saasDb.getPlans());
      setCurrentFamilyPlan(family?.plan ?? null);
      setCurrentPaidPlanId(family?.paidPlanId ?? null);
    };

    void refreshFamilyPlan();

    const handleSaasSynced = () => {
      if (!active) return;
      const familyId = localStorage.getItem('homefin_current_family_id');
      const family = familyId
        ? saasDb.getFamilies().find(f => f.id === familyId)
        : undefined;
      setPlans(saasDb.getPlans());
      setCurrentFamilyPlan(family?.plan ?? null);
      setCurrentPaidPlanId(family?.paidPlanId ?? null);
    };
    window.addEventListener('homefin-saas-synced', handleSaasSynced);

    if (config?.mercadoPagoPublicKey) {
      initMercadoPago(config.mercadoPagoPublicKey, { locale: 'pt-BR' });
    }

    // Check for code passed from Landing Page
    if (location.state?.code && location.state?.discountPercent) {
      setDiscountCode(location.state.code);
      setAppliedDiscount(location.state.discountPercent);
      setDiscountMessage(`Desconto de ${location.state.discountPercent}% aplicado!`);
    }

    return () => {
      active = false;
      window.removeEventListener('homefin-saas-synced', handleSaasSynced);
    };
  }, [location.state]);


  useEffect(() => {
    if (!isCheckoutOpen || paymentMethod !== 'pix' || !mercadoPagoPayment?.id) return;
    let active = true;
    let checking = false;
    const verify = async () => {
      if (!active || checking) return;
      checking = true;
      try {
        const result = await confirmMercadoPagoPayment(mercadoPagoPayment.id);
        if (active && result.approved) {
          showNotification('PIX recebido! Sua assinatura foi ativada.', 'success');
          setIsCheckoutOpen(false);
          window.location.reload();
        }
      } catch (error) {
        console.error('Verificação automática do PIX:', error);
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(verify, 5000);
    verify();
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isCheckoutOpen, paymentMethod, mercadoPagoPayment?.id]);

  const handleSelectPlan = (plan: Plan) => {
    if (currentFamilyPlan === 'premium' && currentPaidPlanId === plan.id) {
      showNotification('Este plano já está ativo para sua família.', 'info');
      return;
    }
    if (plan.price === 0) {
      // Free flow
      navigate('/setup', { state: { plan: 'free' } });
    } else {
      // Open checkout modal
      setSelectedPlan(plan);
      setMercadoPagoPayment(null); // Reset previous payment
      setIsCheckoutOpen(true);
    }
  };

  const handleApplyDiscount = () => {
    if (!discountCode) return;
    
    const validation = saasDb.validateCode(discountCode);
    if (validation.valid && validation.discountPercent !== undefined) {
      setAppliedDiscount(validation.discountPercent);
      setDiscountMessage(`Desconto de ${validation.discountPercent}% aplicado!`);
    } else {
      setAppliedDiscount(null);
      setDiscountMessage(validation.message || 'Código inválido ou sem desconto.');
    }
  };

  const handleGeneratePix = async () => {
    if (!selectedPlan) return;
    const email = window.prompt('Informe seu e-mail para gerar o PIX:')?.trim();
    if (!email) return;

    setIsGeneratingPix(true);
    try {
      const payment = await createPixPayment(email, selectedPlan.id);
      setMercadoPagoPayment(payment);
    } catch (error) {
      showNotification(
        error instanceof Error ? error.message : 'Erro ao gerar PIX. Tente novamente.',
        'error'
      );
      console.error(error);
    } finally {
      setIsGeneratingPix(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!mercadoPagoPayment?.id) return;
    setLoading(true);
    try {
      const result = await confirmMercadoPagoPayment(mercadoPagoPayment.id);
      if (result.approved) {
        showNotification('Pagamento aprovado! Sua assinatura foi ativada.', 'success');
        setIsCheckoutOpen(false);
        window.location.reload();
      } else {
        showNotification('Pagamento ainda não aprovado. Assim que o Mercado Pago confirmar, o plano será liberado automaticamente.', 'info');
      }
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Não foi possível verificar o pagamento.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onCardPaymentSubmit = async (formData: any) => {
    if (!selectedPlan) return;

    setLoading(true);
    try {
      const payment = await createCardPayment(
        formData.payer.email,
        formData.token,
        formData.installments,
        formData.payment_method_id,
        selectedPlan.id,
        formData.issuer_id
      );

      if (payment.status === 'approved') {
        const confirmation = await confirmMercadoPagoPayment(payment.id);
        if (confirmation.approved) {
          showNotification('Pagamento aprovado! Sua assinatura foi ativada.', 'success');
          setIsCheckoutOpen(false);
          window.location.reload();
        } else {
          showNotification('O Mercado Pago ainda está processando a confirmação. Aguarde alguns instantes.', 'info');
        }
      } else {
        showNotification(`Pagamento não aprovado: ${payment.status_detail}`, 'error');
      }
    } catch (error) {
      showNotification(
        error instanceof Error ? error.message : 'Erro ao processar pagamento com cartão.',
        'error'
      );
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPix = (text: string) => {
    navigator.clipboard.writeText(text);
    showNotification('Código PIX copiado!', 'success');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 px-4 relative" style={{paddingTop:"calc(env(safe-area-inset-top, 0px) + 16px)",paddingBottom:"calc(env(safe-area-inset-bottom, 0px) + 24px)"}}>
      <div className="max-w-5xl mx-auto text-center">
        <header className="flex items-center justify-between gap-3 mb-6">
          <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-blue-300 p-2"><ArrowLeft size={18}/> Voltar</button>
          <img src="/homefin-icon-512.png" alt="HomeFin" className="w-12 h-12 rounded-xl object-contain"/>
          <span className="text-xs font-semibold text-gray-500 dark:text-slate-400">Planos</span>
        </header>
        <h2 className="text-2xl sm:text-4xl font-bold text-gray-900 dark:text-slate-100 mb-3">Escolha o plano ideal para sua família</h2>
        <p className="text-sm sm:text-xl text-gray-500 dark:text-slate-400 mb-6 sm:mb-10">Comece a organizar suas finanças hoje mesmo.</p>

        <div className="grid md:grid-cols-2 gap-5 max-w-4xl mx-auto">
          {[...plans]
            .filter(plan => !(location.state?.flow !== 'signup' && (currentFamilyPlan === 'free' || currentFamilyPlan === 'premium') && plan.price === 0))
            .sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)))
            .map((plan) => {
            const isCurrentPlan = currentFamilyPlan === 'premium' && currentPaidPlanId === plan.id;
            return (
            <div 
              key={plan.id}
              className={`relative bg-white dark:bg-slate-900 rounded-3xl shadow-xl overflow-hidden border-2 transition-transform hover:scale-105 ${plan.popular ? 'border-indigo-500 ring-4 ring-indigo-500/10' : 'border-transparent'}`}
            >
              {plan.popular && (
                <div className="absolute top-0 right-0 bg-indigo-500 text-white text-xs font-bold px-3 py-1 rounded-bl-xl uppercase tracking-wider z-10">
                  Mais Popular
                </div>
              )}
              
              {plan.image && (
                <div className="flex h-24 w-full items-center justify-center overflow-hidden bg-white px-4 pt-5 sm:h-36">
                  <img
                    src={plan.image}
                    alt={plan.name}
                    className="max-h-full max-w-full object-contain object-center"
                  />
                </div>
              )}
              
              <div className="p-5 sm:p-8">
                <h3 className="text-2xl font-bold text-gray-900 dark:text-slate-100 mb-2">{plan.name}</h3>
                <div className="flex items-baseline justify-center gap-1 mb-6">
                  <span className="text-3xl sm:text-5xl font-extrabold text-gray-900 dark:text-slate-100">
                    {plan.price === 0 ? 'Grátis' : `R$ ${plan.price.toFixed(2).replace('.', ',')}`}
                  </span>
                  <span className="text-gray-500 dark:text-slate-400">{plan.period}</span>
                </div>
                
                <ul className="space-y-2 mb-5 text-left">
                  {plan.features.map((feature, idx) => (
                    <li key={idx} className="flex items-center gap-3 text-gray-600 dark:text-slate-300">
                      <CheckCircle2 className={`w-5 h-5 ${plan.popular ? 'text-indigo-500' : 'text-gray-400 dark:text-slate-400'}`} />
                      {feature}
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => handleSelectPlan(plan)}
                  disabled={isCurrentPlan}
                  className={`w-full py-4 rounded-xl font-bold transition-all ${
                    isCurrentPlan
                      ? 'bg-green-100 text-green-800 cursor-default'
                      : plan.popular
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-500/30'
                        : 'bg-gray-100 dark:bg-slate-800 text-gray-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {isCurrentPlan ? 'Plano ativo' : plan.cta}
                </button>
              </div>
            </div>
            );
          })}
        </div>

        <div className="mt-16 grid md:grid-cols-3 gap-8 text-left max-w-4xl mx-auto">
          <div className="flex gap-4">
            <div className="bg-green-100 p-3 rounded-xl h-fit text-green-600 dark:text-green-400"><Shield /></div>
            <div>
              <h4 className="font-bold text-gray-900 dark:text-slate-100">Seguro e Privado</h4>
              <p className="text-sm text-gray-500 dark:text-slate-400">Seus dados são criptografados e armazenados localmente no seu dispositivo.</p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="bg-amber-100 p-3 rounded-xl h-fit text-amber-600"><Star /></div>
            <div>
              <h4 className="font-bold text-gray-900 dark:text-slate-100">Sem Compromisso</h4>
              <p className="text-sm text-gray-500 dark:text-slate-400">Cancele a qualquer momento. Sem taxas escondidas.</p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="bg-blue-100 p-3 rounded-xl h-fit text-blue-600"><Zap /></div>
            <div>
              <h4 className="font-bold text-gray-900 dark:text-slate-100">Configuração Rápida</h4>
              <p className="text-sm text-gray-500 dark:text-slate-400">Comece a usar em menos de 2 minutos.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      {isCheckoutOpen && selectedPlan && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex flex-col items-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full shrink-0 my-auto overflow-hidden relative">
            <button 
              onClick={() => setIsCheckoutOpen(false)}
              className="absolute top-4 right-4 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 z-10"
            >
              <X size={24} />
            </button>

            <div className="bg-indigo-600 p-4 text-white text-center">
              <h3 className="text-lg font-bold mb-1">Checkout Seguro</h3>
              <p className="text-indigo-200 text-xs">Finalize sua assinatura do {selectedPlan.name}</p>
            </div>

            <div className="p-4">
              {/* Discount Code Input */}
              <div className="mb-4 bg-gray-50 dark:bg-slate-950 p-3 rounded-xl border border-gray-200 dark:border-slate-700">
                <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase mb-2 flex items-center gap-1">
                  <Tag size={12} /> Cupom de Desconto
                </label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO"
                    className="flex-1 p-2 border rounded-lg text-base uppercase font-mono dark:bg-slate-800 dark:border-slate-600 dark:text-white"
                  />
                  <button 
                    onClick={handleApplyDiscount}
                    className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-xs font-bold hover:bg-indigo-700"
                  >
                    Aplicar
                  </button>
                </div>
                {discountMessage && (
                  <p className={`text-xs mt-2 ${appliedDiscount ? 'text-green-600 dark:text-green-400 font-bold' : 'text-red-500 dark:text-red-400'}`}>
                    {discountMessage}
                  </p>
                )}
              </div>

              <div className="flex justify-between items-center mb-4 pb-4 border-b border-gray-100 dark:border-slate-700">
                <div>
                  <p className="text-xs text-gray-500 dark:text-slate-400">Total a pagar</p>
                  <div className="flex items-baseline gap-2">
                    {appliedDiscount ? (
                      <>
                        <span className="text-sm text-gray-400 dark:text-slate-400 line-through">R$ {selectedPlan.price.toFixed(2).replace('.', ',')}</span>
                        <span className="text-2xl font-bold text-green-600 dark:text-green-400">
                          R$ {(selectedPlan.price * (1 - appliedDiscount / 100)).toFixed(2).replace('.', ',')}
                        </span>
                      </>
                    ) : (
                      <p className="text-2xl font-bold text-gray-900 dark:text-slate-100">R$ {selectedPlan.price.toFixed(2).replace('.', ',')}</p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-gray-500 dark:text-slate-400 uppercase tracking-wide">Plano</p>
                  <p className="font-medium text-indigo-600 dark:text-indigo-300 text-sm">{selectedPlan.name}</p>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-700 dark:text-slate-200 mb-2">Forma de Pagamento</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setPaymentMethod('pix')}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                      paymentMethod === 'pix' 
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200' 
                        : 'border-gray-200 dark:border-slate-700 hover:border-gray-300 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    <QrCode size={20} className="mb-1" />
                    <span className="text-xs font-bold">PIX</span>
                  </button>
                  <button
                    onClick={() => setPaymentMethod('card')}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                      paymentMethod === 'card' 
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200' 
                        : 'border-gray-200 dark:border-slate-700 hover:border-gray-300 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    <CreditCard size={20} className="mb-1" />
                    <span className="text-xs font-bold">Cartão</span>
                  </button>
                </div>
              </div>

              {paymentMethod === 'pix' ? (
                <div className="bg-gray-50 dark:bg-slate-950 p-3 rounded-xl text-center mb-4 border border-gray-200 dark:border-slate-700">
                  {true ? (
                    // Mercado Pago Flow
                    <>
                      {!mercadoPagoPayment ? (
                        <div className="py-4">
                          <p className="text-sm text-gray-600 dark:text-slate-300 mb-4">Gere um QR Code único para pagamento instantâneo.</p>
                          <button 
                            onClick={handleGeneratePix}
                            disabled={isGeneratingPix}
                            className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-2 mx-auto disabled:opacity-70"
                          >
                            {isGeneratingPix ? <Loader2 className="animate-spin" size={16} /> : <QrCode size={16} />}
                            Gerar PIX
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="w-40 h-40 bg-white mx-auto mb-3 p-2 rounded border shadow-sm flex items-center justify-center overflow-hidden">
                            {mercadoPagoPayment.point_of_interaction?.transaction_data?.qr_code_base64 ? (
                              <img 
                                src={`data:image/png;base64,${mercadoPagoPayment.point_of_interaction.transaction_data.qr_code_base64}`} 
                                alt="QR Code PIX" 
                                className="w-full h-full object-contain" 
                              />
                            ) : (
                              <div className="text-xs text-red-500 dark:text-red-400">Erro na imagem</div>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 dark:text-slate-300 mb-2 font-medium">Escaneie o QR Code acima</p>
                          <div className="flex flex-col gap-2">
                            <button 
                              onClick={() => handleCopyPix(mercadoPagoPayment.point_of_interaction?.transaction_data?.qr_code || '')}
                              className="text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:underline flex items-center justify-center gap-1 mx-auto bg-indigo-50 dark:bg-indigo-950 px-3 py-2 rounded-lg w-full"
                            >
                              <Copy size={12} /> Copiar Código PIX
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  ) : (
                    // Static Flow
                    <>
                      <div className="w-24 h-24 bg-white mx-auto mb-2 p-2 rounded border shadow-sm flex items-center justify-center overflow-hidden">
                        {paymentConfig?.pixQrCodeUrl ? (
                          <img src={paymentConfig.pixQrCodeUrl} alt="QR Code PIX" className="w-full h-full object-contain" />
                        ) : (
                          <div className="w-full h-full bg-gray-900 flex items-center justify-center text-white text-[10px]">QR CODE</div>
                        )}
                      </div>
                      <p className="text-xs text-gray-600 dark:text-slate-300 mb-2">Escaneie o QR Code para pagar</p>
                      <button 
                        onClick={() => handleCopyPix(paymentConfig?.pixKey || '')}
                        className="text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:underline flex items-center justify-center gap-1 mx-auto"
                      >
                        <Copy size={12} /> Copiar chave PIX
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="mb-4">
                  {paymentConfig?.mercadoPagoPublicKey ? (
                    <div className="mercado-pago-brick">
                      <CardPayment
                        initialization={{
                          amount: selectedPlan.price,
                          payer: {
                            email: 'user@example.com', // Idealmente pegar do input ou perfil
                          },
                        }}
                        onSubmit={onCardPaymentSubmit}
                        customization={{
                          visual: {
                            style: {
                              theme: 'flat',
                            },
                          },
                          paymentMethods: {
                            maxInstallments: 1,
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 text-amber-700 text-xs text-center">
                      Configuração do Mercado Pago incompleta (Chave Pública ausente).
                    </div>
                  )}
                </div>
              )}

              {paymentMethod === 'pix' && (
                <button 
                  onClick={handleConfirmPayment}
                  disabled={loading || !mercadoPagoPayment}
                  className={`w-full py-3 rounded-xl font-bold text-base transition-colors shadow-lg flex items-center justify-center gap-2 ${
                    loading || !mercadoPagoPayment
                      ? 'bg-gray-300 text-gray-500 dark:text-slate-400 cursor-not-allowed shadow-none'
                      : 'bg-green-600 text-white hover:bg-green-700 shadow-green-500/30'
                  }`}
                >
                  {loading ? (
                    <>Processando...</>
                  ) : (
                    <>
                      {appliedDiscount === 100 ? 'Confirmar (Grátis)' : 'Confirmar Pagamento'} 
                      <CheckCircle2 size={18} />
                    </>
                  )}
                </button>
              )}
              <p className="text-center text-[10px] text-gray-400 dark:text-slate-400 mt-3 flex items-center justify-center gap-1">
                <Shield size={10} /> Pagamento 100% Seguro
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Planos;
