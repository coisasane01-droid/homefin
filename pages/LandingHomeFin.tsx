import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Home, ArrowRight, Lock, CheckCircle2 } from 'lucide-react';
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

  return (
    <div 
      className="min-h-screen font-sans flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed"
      style={{
  backgroundColor: config.bgColorStart || '#312e81',
  backgroundImage: config.bannerImage
    ? `url(${config.bannerImage})`
    : `linear-gradient(to bottom right, ${config.bgColorStart || '#312e81'}, ${config.bgColorEnd || '#3730a3'})`,
  color: config.textColor || '#ffffff'
}}
    >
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
