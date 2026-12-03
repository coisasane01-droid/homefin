import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Home, ArrowRight, Lock, CheckCircle2, Wallet, Target, Table2, Package, ShoppingCart, ChartNoAxesCombined, Camera, Mic, Cloud, Fingerprint } from 'lucide-react';
import { saasDb, LandingConfig } from '../services/saasDb';
import LanguageSelector from '../components/LanguageSelector';

const LandingHomeFin: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginFamilyName, setLoginFamilyName] = useState('');
  const [loginError, setLoginError] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState('');
  const [config, setConfig] = useState<LandingConfig>(saasDb.getLandingConfig());
  
  // Recovery State
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  // iOS keeps the layout viewport tall when the software keyboard opens.
  // Position dialogs inside the actual visible viewport instead.
  const modalViewportRef = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isLoginModalOpen && !isModalOpen) return;
    const viewport = window.visualViewport;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const update = () => {
      const modal = modalViewportRef.current;
      if (!modal) return;
      modal.style.top = (viewport?.offsetTop ?? 0) + 'px';
      modal.style.left = (viewport?.offsetLeft ?? 0) + 'px';
      modal.style.width = (viewport?.width ?? window.innerWidth) + 'px';
      modal.style.height = (viewport?.height ?? window.innerHeight) + 'px';
    };
    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.body.style.overflow = previousOverflow;
    };
  }, [isLoginModalOpen, isModalOpen]);


  useEffect(() => {
  const updateConfig = () => {
    setConfig(saasDb.getLandingConfig());
  };

  updateConfig();
  window.addEventListener('homefin-saas-synced', updateConfig);

  return () => {
    window.removeEventListener('homefin-saas-synced', updateConfig);
  };
}, []);

  useEffect(() => {
    if (config.pwaIcon) {
      const link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (link) {
        link.href = config.pwaIcon;
      } else {
        const newLink = document.createElement('link');
        newLink.rel = 'icon';
        newLink.href = config.pwaIcon;
        document.head.appendChild(newLink);
      }
    }
    if (config.pwaName) {
      document.title = config.pwaName;
    }
  }, [config.pwaIcon, config.pwaName]);

  const handleCreateAccount = () => {
    setIsModalOpen(true);
  };

  const handleValidateCode = () => {
    if (!accessCode) {
      setError('Por favor, insira um código.');
      return;
    }

    const validation = saasDb.validateCode(accessCode);
    if (validation.valid) {
      // If it's a discount code (not full access), redirect to plans
      if (validation.discountPercent !== undefined && validation.discountPercent < 100) {
        navigate('/plans', { state: { code: accessCode, discountPercent: validation.discountPercent, flow: 'signup' } });
      } else {
        // Full access code
        navigate('/setup', { state: { code: accessCode } });
      }
    } else {
      setError(validation.message || 'Código inválido.');
    }
  };

  const handleNoCode = () => {
    navigate('/plans', { state: { flow: 'signup' } });
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    try {
      // Atualiza a lista de famílias antes de pesquisar.
      // Se estiver offline, syncFromSupabase preserva o cache local.
      await saasDb.syncFromSupabase();
      window.dispatchEvent(new Event('homefin-saas-synced'));
    } catch (error) {
      console.error('Erro ao atualizar famílias:', error);
    }
    
    const normalizeFamilySearch = (value: string) =>
      value
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const nameToSearch = normalizeFamilySearch(loginFamilyName);
    
    if (!nameToSearch) {
      setLoginError('Por favor, digite o nome da família.');
      return;
    }

    const families = saasDb.getFamilies();
    // Busca exata pelo nome ou ID, ignorando maiúsculas/minúsculas e acentos
    const family = families.find(f => 
      normalizeFamilySearch(f.name) === nameToSearch || 
      f.id.toLowerCase() === nameToSearch
    );

    if (family) {
      localStorage.setItem('homefin_current_family_id', family.id);
      localStorage.setItem('homefin_current_family_name', family.name);
      navigate(`/login?family=${family.id}`);
    } else {
      setLoginError('Família não encontrada. Verifique o nome e tente novamente.');
    }
  };

  const preview = new URLSearchParams(window.location.hash.split('?')[1] || '').get('landingPreview');
  const premium = preview === 'premium' || (preview !== 'classic' && config.appearance === 'premium');
  const effects = config.premiumEffects !== false;
  const features = [
    [Wallet, 'Contas e despesas', 'Organize seus pagamentos e gastos.'],
    [Target, 'Metas e sonhos', 'Planeje suas próximas conquistas.'],
    [Table2, 'Planilhas inteligentes', 'Organize vendas, valores e comissões.'],
    [Package, 'Estoque', 'Controle produtos e movimentações.'],
    [ShoppingCart, 'Lista de compras', 'Planeje suas compras com praticidade.'],
    [ChartNoAxesCombined, 'Relatórios', 'Acompanhe sua evolução financeira.'],
    [Camera, 'Reconhecimento por foto', 'Identifique produtos com assistência inteligente.'],
    [Mic, 'Assistência por voz', 'Facilite seus lançamentos e consultas compatíveis.'],
    [Cloud, 'Sincronização', 'Acesse seus dados nos dispositivos conectados.'],
    [Fingerprint, 'Biometria', 'Acesso em dispositivos compatíveis.'],
  ] as const;
  return (
    <div className={premium ? 'hf-premium-landing min-h-screen relative flex flex-col font-sans' : 'min-h-screen font-sans flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed'}
      style={premium ? {background:'#030b20',color:'#eaf4ff'} : {
        backgroundColor: config.bgColorStart || '#312e81',
        backgroundImage: config.bannerImage ? `url(${config.bannerImage})` : `linear-gradient(to bottom right, ${config.bgColorStart || '#312e81'}, ${config.bgColorEnd || '#3730a3'})`,
        color: config.textColor || '#ffffff'
      }}>
      {premium ? <>
        <style>{`
          .hf-premium-landing{min-height:100dvh;isolation:isolate;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);background:radial-gradient(ellipse at 50% 12%,#102d59 0%,#030b20 52%)!important}
          .hf-premium-light{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1}
          .hf-premium-light i{position:absolute;background:#8bd7ff;border-radius:50%;box-shadow:0 0 12px #298dff;opacity:.45;animation:hfLandingDrift 12s linear infinite}
          @keyframes hfLandingDrift{from{transform:translateY(40px);opacity:.18}50%{opacity:.65}to{transform:translateY(-80px);opacity:.08}}
          .hf-premium-logo{box-shadow:0 0 32px #168bff66,0 0 75px #1764da33}
          .hf-premium-card{background:linear-gradient(145deg,#122746d9,#09172ee6);border:1px solid #28496b;transition:transform .25s,border-color .25s}
          .hf-premium-card:hover{transform:translateY(-3px);border-color:#52baff}
          .hf-premium-cta{background:linear-gradient(110deg,#1261de,#138fe3);box-shadow:0 8px 28px #1377ed55}
          @media(prefers-reduced-motion:reduce){.hf-premium-light i{animation:none}.hf-premium-card{transition:none}}
        `}</style>
        {config.bannerImage && <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{zIndex:-1,backgroundImage:`linear-gradient(#030b20e8,#030b20f5),url(${config.bannerImage})`,backgroundSize:'cover',backgroundPosition:'center'}}/>}
        {effects && <div className="hf-premium-light" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{left:((i*37+7)%100)+'%',top:((i*19+11)%100)+'%',width:2+i%3,height:2+i%3,animationDelay:-(i*.73)+'s',animationDuration:(10+i%6)+'s'}}/>)}</div>}
        <header className="relative w-full max-w-6xl mx-auto flex items-center justify-between px-5 py-4">
          <span className="text-sm font-bold tracking-widest text-blue-200">HOMEFIN</span>
          <LanguageSelector />
        </header>
        <main className="w-full max-w-6xl mx-auto px-5 sm:px-8">
          <section className="flex flex-col items-center text-center pt-8 pb-14 md:pt-14 md:pb-20">
            <img src={config.logoImage || '/homefin-icon-512.png'} alt="HomeFin" className={effects?'hf-premium-logo object-contain rounded-[24%]':'object-contain rounded-[24%]'} style={{width:'min(36vw,156px)',aspectRatio:'1'}}/>
            <p className="mt-7 text-[11px] sm:text-xs font-bold tracking-[.2em] text-sky-300 uppercase">Inteligência financeira familiar</p>
            <h1 className="mt-4 text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight">Sua vida financeira.<br/><span className="text-sky-300">Sob seu controle.</span></h1>
            <p className="mt-5 text-base sm:text-xl text-slate-300 max-w-xl leading-relaxed">{config.subtitle || 'Organize suas contas, realize seus sonhos e transforme o futuro financeiro da sua família.'}</p>
            <div className="mt-8 flex flex-col gap-3 w-full max-w-sm">
              <button onClick={handleCreateAccount} className="hf-premium-cta flex items-center justify-center gap-3 text-white rounded-2xl py-4 px-5 font-bold">{config.buttonText || 'Criar minha conta grátis'}<ArrowRight size={20}/></button>
              <button onClick={()=>setIsLoginModalOpen(true)} className="rounded-2xl border border-sky-400/40 bg-white/5 text-blue-100 py-4 font-semibold">Já tenho conta</button>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-slate-400"><Lock size={14}/> Acesso protegido por PIN</p>
          </section>
          <section className="border-t border-blue-300/15 pt-9 pb-12">
            <p className="text-xs uppercase tracking-widest font-bold text-sky-300 text-center">Organização para o seu dia a dia</p>
            <h2 className="text-2xl sm:text-4xl font-bold mt-3 mb-7 text-center">Tudo em um só lugar</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {features.map(([Icon,title,description])=><div key={title} className="hf-premium-card rounded-2xl p-4 sm:p-5"><Icon size={25} className="text-sky-300 mb-3"/><h3 className="font-bold text-sm sm:text-base text-white">{title}</h3><p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">{description}</p></div>)}
            </div>
          </section>
          <section className="hf-premium-card rounded-3xl p-6 sm:p-10 text-center mb-10">
            <h2 className="text-2xl font-bold">Comece a organizar sua casa hoje.</h2>
            <p className="text-slate-300 mt-3 mb-5">Contas, metas e rotina financeira da sua família em um único lugar.</p>
            <button onClick={handleCreateAccount} className="hf-premium-cta rounded-xl px-7 py-3 font-bold text-white">{config.buttonText || 'Criar conta grátis'}</button>
          </section>
        </main>
        <footer className="text-center text-xs text-slate-400 py-6">© 2026 HomeFin SaaS</footer>
      </> : <>
      {/* Overlay for better readability if banner is present */}
      {config.bannerImage && <div className="absolute inset-0 bg-black/60 z-0"></div>}

      {/* Header */}
      <header className="container mx-auto px-6 pt-6 pb-2 flex justify-end items-center shrink-0 relative z-10">
        <LanguageSelector />
      </header>

      {/* Hero Section */}
      <main className="container mx-auto px-6 py-10 text-center flex-grow relative z-10">
        
        {/* Large Logo */}
        <div className="flex justify-center items-center mb-8">
          {config.logoImage ? (
            <img 
              src={config.logoImage} 
              alt="Logo" 
              className={`object-contain drop-shadow-2xl transition-all duration-300 ${!config.logoWidth ? 'h-40 md:h-56 w-auto' : ''}`}
              style={{ 
                width: config.logoWidth ? `${config.logoWidth}px` : undefined,
                borderRadius: config.logoRadius ? `${config.logoRadius}px` : undefined
              }} 
            />
          ) : (
            <div className="flex flex-col items-center gap-4">
               <Home size={80} className="text-current opacity-90" />
               <span className="text-6xl md:text-7xl font-bold tracking-tighter">HomeFin</span>
            </div>
          )}
        </div>

        <h1 className="text-5xl md:text-7xl font-extrabold mb-6 tracking-tight leading-tight whitespace-pre-line" style={{ color: config.titleColor || '#ffffff' }}>
          {config.title.split('\n').map((line, i) => (
            <React.Fragment key={i}>
              {i === 1 ? (
                <span style={{ 
                  background: `linear-gradient(to right, ${config.accentColorStart || '#818cf8'}, ${config.accentColorEnd || '#c084fc'})`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}>
                  {line}
                </span>
              ) : (
                line
              )}
              {i < config.title.split('\n').length - 1 && <br />}
            </React.Fragment>
          ))}
        </h1>
        <p className="text-xl md:text-2xl mb-12 max-w-2xl mx-auto leading-relaxed" style={{ color: config.textColor ? `${config.textColor}dd` : '#e0e7ff' }}>
          {config.subtitle}
        </p>
        
        <div className="flex flex-col items-center gap-6">
          <button 
            onClick={handleCreateAccount}
            className="bg-white text-indigo-900 px-8 py-4 rounded-full font-bold text-lg shadow-lg hover:bg-opacity-90 transition-all transform hover:scale-105 flex items-center gap-2 mx-auto"
          >
            {config.buttonText} <ArrowRight size={20} />
          </button>

          <button 
            onClick={() => setIsLoginModalOpen(true)} 
            className="px-6 py-2 rounded-full font-bold text-sm transition-all transform hover:scale-105 hover:shadow-lg backdrop-blur-sm border bg-white/5 hover:bg-white/10"
            style={{ 
              color: config.textColor || '#ffffff',
              borderColor: config.textColor || '#ffffff'
            }}
          >
            Já tenho conta
          </button>
        </div>

        {/* Features Preview */}
        <div className="mt-20 grid md:grid-cols-3 gap-8 text-left max-w-5xl mx-auto">
          <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/10 hover:border-white/30 transition-colors">
            <div className="bg-white/20 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-white">
              <CheckCircle2 />
            </div>
            <h3 className="text-xl font-bold mb-2">Controle Total</h3>
            <p style={{ color: config.textColor ? `${config.textColor}cc` : '#c7d2fe' }}>Saiba exatamente para onde vai seu dinheiro com gráficos claros e relatórios detalhados.</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/10 hover:border-white/30 transition-colors">
            <div className="bg-white/20 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-white">
              <Lock />
            </div>
            <h3 className="text-xl font-bold mb-2">{t('landing.securityTitle')}</h3>
            <p style={{ color: config.textColor ? `${config.textColor}cc` : '#c7d2fe' }}>{t('landing.securityText')}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/10 hover:border-white/30 transition-colors">
            <div className="bg-white/20 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-white">
              <Home />
            </div>
            <h3 className="text-xl font-bold mb-2">{t('landing.familyTitle')}</h3>
            <p style={{ color: config.textColor ? `${config.textColor}cc` : '#c7d2fe' }}>{t('landing.familyText')}</p>
          </div>
        </div>
      </main>

      <footer className="w-full text-center py-6 shrink-0 relative z-10">
        <div
          className="transition-opacity p-4 text-xs font-medium opacity-60"
          style={{ color: config.textColor || '#ffffff' }}
        >
          &copy; 2026 HomeFin SaaS
        </div>
      </footer>


      </>}

      {/* Modal: Access Code */}
      {isModalOpen && (
        <div ref={modalViewportRef} style={{boxSizing:'border-box',paddingTop:'max(16px, env(safe-area-inset-top, 0px))',paddingBottom:'max(16px, env(safe-area-inset-bottom, 0px))',overscrollBehavior:'contain'}} className="fixed top-0 left-0 w-full h-[100dvh] bg-black/60 backdrop-blur-sm z-50 flex flex-col items-center p-4 overflow-y-auto">
          <div className="bg-white text-gray-900 rounded-2xl shadow-2xl max-w-md w-full shrink-0 p-8 relative my-auto">
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
            
            <h2 className="text-2xl font-bold mb-2 text-indigo-900">{t('landing.welcome')}</h2>
            <p className="text-gray-600 mb-6">{t('landing.inviteQuestion')}</p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('landing.accessCode')}</label>
                <input 
                  type="text" 
                  value={accessCode}
                  onChange={(e) => {
                    setAccessCode(e.target.value.toUpperCase());
                    setError('');
                  }}
                  placeholder="EX: FREE-2026"
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none uppercase tracking-widest font-mono text-center text-lg"
                />
                {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
              </div>

              <button 
                onClick={handleValidateCode}
                className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-500/30"
              >
                {t('landing.yesCode')}
              </button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-gray-200"></div>
                <span className="flex-shrink-0 mx-4 text-gray-400 text-xs uppercase">{t('landing.or')}</span>
                <div className="flex-grow border-t border-gray-200"></div>
              </div>

              <button 
                onClick={handleNoCode}
                className="w-full bg-gray-100 text-gray-700 py-3 rounded-xl font-medium hover:bg-gray-200 transition-colors"
              >
                {t('landing.noCode')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Login Family Name */}
      {isLoginModalOpen && (
        <div ref={modalViewportRef} style={{boxSizing:'border-box',paddingTop:'max(16px, env(safe-area-inset-top, 0px))',paddingBottom:'max(16px, env(safe-area-inset-bottom, 0px))',overscrollBehavior:'contain'}} className="fixed top-0 left-0 w-full h-[100dvh] bg-black/60 backdrop-blur-sm z-50 flex flex-col items-center p-4 overflow-y-auto">
          <div className="bg-white text-gray-900 rounded-2xl shadow-2xl max-w-md w-full shrink-0 p-8 relative my-auto">
            <button 
              onClick={() => setIsLoginModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
            
            <h2 className="text-2xl font-bold mb-2 text-indigo-900">{t('landing.accessFamily')}</h2>
            <p className="text-gray-600 mb-6">{t('landing.familyQuestion')}</p>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('landing.familyName')}</label>
                <input 
                  type="text" 
                  value={loginFamilyName}
                  onChange={(e) => {
                    setLoginFamilyName(e.target.value);
                    setLoginError('');
                  }}
                  placeholder="Ex: Família Silva"
                  className={`w-full p-3 text-base border rounded-lg focus:ring-2 outline-none ${loginError ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-indigo-500'}`}
                />
                {loginError && <p className="text-red-500 text-sm mt-1">{loginError}</p>}
              </div>

              <button 
                type="submit"
                className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-500/30"
              >
                {t('landing.continue')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LandingHomeFin;
