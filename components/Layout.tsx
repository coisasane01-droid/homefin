import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { 
  Menu, 
  X,
  LogOut,
  Home,
  Cloud,
  CloudOff,
  BookOpen,
  Mic,
  MicOff,
  Sparkles,
  Loader2,
  Sun,
  Heart,
} from 'lucide-react';
import { db } from '../services/db';
import { saasDb } from '../services/saasDb';
import { clearFamilySession, familyAuthRequest, getFamilySessionToken } from '../services/familyAuth';
import { showNotification } from '../services/utils/notifications';
import QuickMenu from './QuickMenu';
import { DEFAULT_QUICK_MENU, normalizeQuickMenu } from './quickMenuConfig';
import { SIDEBAR_MENU_ITEMS } from './navigationConfig';
import PageAdvertisement from './PageAdvertisement';
import LanguageSelector from './LanguageSelector';
import FamilySetupPrompts from './FamilySetupPrompts';

const colors = {
  slate: '#64748b',
  zinc: '#71717a',
  neutral: '#737373',
  stone: '#78716c',
  red: '#ef4444',
  orange: '#f97316',
  amber: '#f59e0b',
  yellow: '#eab308',
  lime: '#84cc16',
  green: '#22c55e',
  emerald: '#10b981',
  teal: '#14b8a6',
  cyan: '#06b6d4',
  sky: '#0ea5e9',
  blue: '#3b82f6',
  indigo: '#6366f1',
  violet: '#8b5cf6',
  purple: '#a855f7',
  fuchsia: '#d946ef',
  pink: '#ec4899',
  rose: '#f43f5e',
};

const PAGE_GUIDES: Record<string, { title: string; intro: string; steps: string[]; tips: string[] }> = {
  bills: { title: 'Contas do Mês', intro: 'Acompanhe vencimentos, pagamentos e valores da família.', steps: ['Use as setas para consultar outros meses.', 'Clique em Nova Conta e preencha descrição, valor e vencimento.', 'Escolha categoria, status e, se desejar, atribua a um membro.', 'Use a repetição mensal para criar próximos lançamentos sem alterar os meses anteriores.', 'Abra uma conta para consultar ou atualizar seus dados; use o menu de opções para ações adicionais.'], tips: ['O valor pago pode ser informado separadamente do valor total.', 'Anexos e leitura por foto/IA dependem da disponibilidade e configuração do recurso.', 'Confira o mês selecionado antes de editar ou excluir.'] },
  dashboard: { title: 'Dashboard', intro: 'Veja um resumo da situação financeira da família.', steps: ['Confira os indicadores de valores totais, pagos e pendentes.', 'Observe os gráficos para identificar categorias e tendências.', 'Use os módulos do menu lateral para abrir os registros detalhados.', 'Atualize os lançamentos nos módulos de origem; o Dashboard reflete os dados disponíveis.'], tips: ['Os indicadores dependem dos lançamentos cadastrados e do período considerado.', 'Se algo parecer incorreto, confira os registros nos módulos de origem.'] },
  wallets: { title: 'Contas & Cofrinhos', intro: 'Organize contas financeiras e acompanhe saldos e movimentações.', steps: ['Cadastre as contas ou carteiras que deseja acompanhar.', 'Informe os dados solicitados e o saldo inicial, quando aplicável.', 'Registre entradas e saídas na conta correspondente.', 'Consulte os saldos para acompanhar a distribuição do dinheiro.'], tips: ['Confira a conta selecionada antes de registrar uma movimentação.', 'Mantenha os lançamentos atualizados.'] },
  calendar: { title: 'Agenda Família', intro: 'Organize compromissos, datas importantes e eventos da família.', steps: ['Use Hoje e as setas para navegar pelas datas.', 'Alterne entre Dia, Semana e Mês.', 'Clique em Novo evento ou em uma data para cadastrar um compromisso.', 'Preencha título, data, horário e detalhes disponíveis e salve.', 'Use Meus calendários para mostrar ou ocultar categorias.'], tips: ['Confira as permissões de notificação do aparelho e do navegador para receber alertas.', 'Mantenha o aplicativo e as notificações autorizados.'] },
  shopping: { title: 'Lista de Compras', intro: 'Monte listas e acompanhe o que ainda precisa comprar.', steps: ['Adicione os produtos que deseja comprar.', 'Informe quantidade e outros detalhes disponíveis.', 'Marque os itens conforme forem comprados.', 'Revise a lista antes de finalizar as compras.'], tips: ['Evite cadastrar o mesmo produto mais de uma vez na mesma lista.', 'Atualize a quantidade quando necessário.'] },
  debts: { title: 'Dívidas', intro: 'Registre compromissos financeiros e acompanhe o que falta pagar ou receber.', steps: ['Cadastre uma dívida e informe descrição, valor e vencimento.', 'Indique a natureza do registro conforme as opções da tela.', 'Atualize pagamentos e valores parciais ao longo do tempo.', 'Consulte a lista para acompanhar os saldos em aberto.'], tips: ['Registre cada pagamento para manter o saldo restante correto.', 'Confira os dados antes de excluir.'] },
  goals: { title: 'Metas e Sonhos', intro: 'Planeje objetivos e acompanhe seu progresso.', steps: ['Crie uma meta com nome e valor desejado.', 'Informe o progresso ou os valores guardados.', 'Acompanhe quanto falta para alcançar o objetivo.', 'Revise suas metas e atualize os valores periodicamente.'], tips: ['Defina valores realistas e mantenha os registros atualizados.', 'O progresso depende dos valores informados na meta.'] },
  assets: { title: 'Bens e Patrimônio', intro: 'Mantenha um registro dos bens e acompanhe seu patrimônio.', steps: ['Cadastre cada bem com descrição e informações solicitadas.', 'Informe valores e detalhes que ajudem a identificar o item.', 'Atualize o cadastro quando houver mudança de valor ou situação.', 'Consulte a relação para acompanhar os bens registrados.'], tips: ['Use descrições claras para diferenciar bens semelhantes.', 'Identifique valores estimados como estimativas.'] },
  reports: { title: 'Relatórios', intro: 'Consulte uma visão organizada das informações financeiras registradas.', steps: ['Abra o relatório desejado.', 'Selecione o período ou os filtros disponíveis.', 'Analise totais, categorias e comparações apresentados.', 'Use os módulos de origem para conferir lançamentos específicos.'], tips: ['Relatórios dependem da qualidade e atualização dos cadastros.', 'Confira o intervalo selecionado antes de comparar períodos.'] },
  inventory: { title: 'Estoque', intro: 'Controle produtos, quantidades, preços e movimentações.', steps: ['Cadastre o produto com identificação, descrição, unidade e preços.', 'Escolha o modo de quantidade adequado: inteiro ou fracionado, quando disponível.', 'Registre entradas ao receber mercadoria e saídas em vendas ou consumo.', 'Use busca e filtros para localizar produtos e identificar estoque baixo.', 'Consulte o histórico para verificar movimentações anteriores.', 'Use Compartilhar / Criar estoque para gerenciar acesso de outras famílias, se você for responsável pelo estoque.'], tips: ['Confira unidade e quantidade antes de salvar.', 'Pesquise nome ou código para evitar duplicidade.', 'O estoque compartilhado pode exigir conexão para alterações de famílias convidadas.'] },
  ranking: { title: 'Ranking Familiar', intro: 'Acompanhe a participação e os resultados apresentados no ranking.', steps: ['Consulte a classificação e os indicadores exibidos.', 'Observe o período e os critérios informados na tela.', 'Mantenha os registros dos módulos atualizados.'], tips: ['O ranking é uma visão de acompanhamento; confira os módulos de origem para entender cada resultado.'] },
  share: { title: 'Compartilhar / Indicar', intro: 'Consulte as opções para compartilhar o HomeFin e acompanhar indicações.', steps: ['Leia as informações e regras exibidas.', 'Use os recursos de compartilhamento para enviar o convite.', 'Acompanhe o status das indicações, quando apresentado.'], tips: ['Compartilhe apenas com pessoas que desejam conhecer o aplicativo.', 'Confira as condições antes de concluir uma indicação.'] },
  support: { title: 'Suporte', intro: 'Use este espaço para conversar com a equipe de atendimento.', steps: ['Abra uma nova conversa ou selecione um atendimento existente.', 'Descreva a dúvida com o máximo de contexto possível.', 'Anexe imagens ou documentos relevantes, se disponível.', 'Acompanhe as respostas nesta mesma área.'], tips: ['Informe em qual página ocorreu o problema e o que estava tentando fazer.', 'Não envie senhas, PINs ou chaves secretas.'] },
  settings: { title: 'Configurações', intro: 'Personalize a aparência e as preferências da sua família.', steps: ['Revise opções de aparência, como tema e cor principal.', 'Ajuste dados e elementos visuais da família.', 'Configure o menu central/flutuante escolhendo itens e apresentação.', 'Revise preferências de notificações e segurança.', 'Salve as alterações e aguarde a confirmação.'], tips: ['Algumas mudanças visuais podem ser aplicadas imediatamente; outras dependem de salvar.', 'Para receber notificações, autorize o aplicativo no aparelho e no navegador.'] },
  plans: { title: 'Meu Plano', intro: 'Consulte o plano da família e as informações de assinatura.', steps: ['Confira o plano associado à família.', 'Leia os recursos e limites descritos para cada opção.', 'Siga as instruções da tela para consultar ou alterar a assinatura, quando disponível.'], tips: ['Verifique valores, periodicidade e condições antes de confirmar uma contratação.'] },
};
interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { t } = useTranslation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [dailyMessageOpen, setDailyMessageOpen] = useState(false);
  const [dailyMessage, setDailyMessage] = useState('');
  const [dailyMessageLabel, setDailyMessageLabel] = useState('MENSAGEM DO DIA');
  const [dailyGreeting, setDailyGreeting] = useState('Bom dia');
  const [voiceAssistantOpen, setVoiceAssistantOpen] = useState(false);
  const [voiceAssistantListening, setVoiceAssistantListening] = useState(false);
  const [voiceAssistantLoading, setVoiceAssistantLoading] = useState(false);
  const [voiceAssistantMessage, setVoiceAssistantMessage] = useState('');
  const voiceAssistantRecognition = React.useRef<any>(null);

  const speakVoiceAssistant = async (message: string, onEnd?: () => void) => {
    const fallbackToDeviceVoice = () => {
      if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { onEnd?.(); return; }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.lang = 'pt-BR';
        utterance.rate = 0.94;
        utterance.pitch = 1.08;
        const voices = window.speechSynthesis.getVoices();
        const brazilianVoices = voices.filter(voice => /^pt-BR$/i.test(voice.lang));
        const femaleVoice = brazilianVoices.find(voice =>
          /francisca|luciana|thalia|thalita|camila|leticia|female|feminina|google.*portugu[eê]s.*brasil/i.test(voice.name)
        ) || brazilianVoices.find(voice => /google/i.test(voice.name))
          || brazilianVoices.find(voice => !/compact|espeak|male|mascul/i.test(voice.name));
        const preferredVoice = femaleVoice || voices.find(voice => /^pt/i.test(voice.lang));
        if (preferredVoice) utterance.voice = preferredVoice;
        utterance.onend = () => onEnd?.();
        utterance.onerror = () => onEnd?.();
        window.speechSynthesis.speak(utterance);
      } catch {
        onEnd?.();
      }
    };

    try {
      window.speechSynthesis?.cancel();
      const familyId = localStorage.getItem('homefin_current_family_id') || '';
      const token = familyId ? await getFamilySessionToken(familyId) : null;
      if (!familyId || !token) {
        fallbackToDeviceVoice();
        return;
      }
      const response = await fetch('/api/inventory-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        cache: 'no-store',
        body: JSON.stringify({ familyId, text: message })
      });
      if (!response.ok) {
        fallbackToDeviceVoice();
        return;
      }
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audio.onended = () => { URL.revokeObjectURL(audioUrl); onEnd?.(); };
      audio.onerror = () => { URL.revokeObjectURL(audioUrl); fallbackToDeviceVoice(); };
      try {
        await audio.play();
      } catch {
        URL.revokeObjectURL(audioUrl);
        fallbackToDeviceVoice();
      }
    } catch {
      fallbackToDeviceVoice();
    }
  };

  const getVoiceAssistantFamilyName = () => {
    const savedName = localStorage.getItem('homefin_current_family_name');
    const currentName = savedName && savedName.trim() && savedName !== 'null' ? savedName.trim() : '';
    return currentName || (houseName && houseName !== 'Carregando...' ? houseName.trim() : '');
  };

  const location = useLocation();
  const navigate = useNavigate();
  const currentPageKey = location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || 'dashboard';
  const pageGuide = PAGE_GUIDES[currentPageKey] || { title: 'Como usar o HomeFin', intro: 'Orientações gerais para aproveitar os recursos do aplicativo.', steps: ['Use o menu lateral para acessar cada módulo.', 'Cadastre e mantenha seus dados atualizados no módulo correspondente.', 'Use os botões de cada página para criar, editar, consultar ou exportar informações.', 'Consulte este guia sempre que precisar entender uma função.'], tips: ['As opções podem variar conforme o módulo e as permissões da família.', 'Se encontrar um problema, abra Suporte e informe a página e a ação realizada.'] };
  const [houseName, setHouseName] = useState('Carregando...');
  const [logoImage, setLogoImage] = useState('');
  const [logoShape, setLogoShape] = useState<'circle' | 'square'>('circle');
  const [isDark, setIsDark] = useState(false);
  const [showPlanPage, setShowPlanPage] = useState(false);
  const [quickMenu, setQuickMenu] = useState<ReturnType<typeof normalizeQuickMenu>>(DEFAULT_QUICK_MENU);
  const [disabledFamilyPages, setDisabledFamilyPages] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<'pending' | 'synced' | 'conflict' | null>(() => {
    const familyId = localStorage.getItem('homefin_current_family_id') || '';
    if (!familyId) return null;
    if (localStorage.getItem(`homefin_sync_conflict_${familyId}`)) return 'conflict';
    if (localStorage.getItem(`homefin_pending_sync_${familyId}`)) return 'pending';
    return localStorage.getItem(`homefin_remote_updated_at_${familyId}`)
      ? 'synced'
      : null;
  });

  useEffect(() => {
    const refreshFamilyPageAccess = () => {
      const familyId = localStorage.getItem('homefin_current_family_id') || '';
      const family = saasDb.getFamilies().find(item => item.id === familyId);
      setDisabledFamilyPages(Array.isArray(family?.disabledPages) ? family.disabledPages : []);
    };
    refreshFamilyPageAccess();
    window.addEventListener('homefin-saas-synced', refreshFamilyPageAccess);
    return () => window.removeEventListener('homefin-saas-synced', refreshFamilyPageAccess);
  }, []);

  useEffect(() => {
    const familyId = localStorage.getItem('homefin_current_family_id') || '';
    if (!familyId || familyId === 'v1') return;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
    const localHour = Number(new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23'
    }).format(new Date()));
    setDailyGreeting(localHour >= 5 && localHour < 12 ? 'Bom dia' : localHour >= 12 && localHour < 18 ? 'Boa tarde' : 'Boa noite');
    const storageKey = `homefin_daily_welcome_${familyId}`;
    if (localStorage.getItem(storageKey) === today) return;

    const dayNumber = Number(today.replace(/-/g, ''));
    const motivationMessages = [
      'Cada pequena atitude de hoje pode construir um futuro melhor. Sigam juntos, com carinho, planejamento e esperança.',
      'Um novo dia é uma nova oportunidade de cuidar dos sonhos e celebrar cada conquista, por menor que pareça.',
      'A força de uma família está na união. Que hoje não faltem diálogo, coragem e motivos para sorrir.',
      'Organizar o presente é uma forma de cuidar do amanhã. Um passo de cada vez também leva longe.',
      'Que hoje seja leve, produtivo e cheio de boas escolhas. Grandes conquistas começam com pequenas atitudes.',
      'O que vocês constroem juntos tem ainda mais valor. Continuem acreditando nos planos e cuidando uns dos outros.',
      'Nem todo progresso aparece de uma vez. Valorizem cada esforço: vocês estão construindo algo importante.'
    ];
    const bibleMessages = [
      { text: 'Que vocês encontrem força e coragem para cada desafio, lembrando que não precisam enfrentar tudo sozinhos.', reference: 'Deuteronômio 31:8' },
      { text: 'Que a paz e a confiança acompanhem as decisões desta família ao longo deste dia.', reference: 'Filipenses 4:6–7' },
      { text: 'Que o amor, a paciência e a bondade estejam presentes em cada atitude dentro de casa.', reference: '1 Coríntios 13:4–7' },
      { text: 'Confiem seus planos a Deus e sigam com dedicação, sabedoria e esperança.', reference: 'Provérbios 16:3' },
      { text: 'Que nunca faltem gratidão pelo que já conquistaram e fé para continuar caminhando.', reference: 'Salmos 37:5' },
      { text: 'Mesmo nos dias difíceis, renovem as forças e continuem caminhando com esperança.', reference: 'Isaías 40:31' },
      { text: 'Que a união e a paz sejam cultivadas todos os dias nesta família.', reference: 'Colossenses 3:14–15' }
    ];
    if (dayNumber % 2 === 0) {
      const verse = bibleMessages[Math.floor(dayNumber / 2) % bibleMessages.length];
      setDailyMessage(`${verse.text} — ${verse.reference}`);
      setDailyMessageLabel('MENSAGEM DO DIA');
    } else {
      setDailyMessage(motivationMessages[dayNumber % motivationMessages.length]);
      setDailyMessageLabel('MENSAGEM DO DIA');
    }
    setDailyMessageOpen(true);
  }, []);

  const closeDailyMessage = () => {
    const familyId = localStorage.getItem('homefin_current_family_id') || '';
    if (familyId && familyId !== 'v1') {
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(new Date());
      localStorage.setItem(`homefin_daily_welcome_${familyId}`, today);
    }
    setDailyMessageOpen(false);
  };

  useEffect(() => {
    loadSettings();
    checkPlanStatus();
    const handleSyncStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ familyId: string; status: 'pending' | 'synced' | 'conflict' }>).detail;
      if (detail?.familyId === localStorage.getItem('homefin_current_family_id')) {
        setSyncStatus(detail.status);
      }
    };
    window.addEventListener('homefin-family-sync-status', handleSyncStatus);
    // Check for due bills notifications
    db.checkDueBills();
    return () => window.removeEventListener('homefin-family-sync-status', handleSyncStatus);
  }, [location.pathname]);

  // Recebe as mudanças das Configurações e reflete no menu sem recarregar a página.
  useEffect(() => {
    const handleQuickMenuUpdate = (event: Event) => {
      const detail = (event as CustomEvent<ReturnType<typeof normalizeQuickMenu>>).detail;
      if (detail) setQuickMenu(normalizeQuickMenu(detail));
    };

    window.addEventListener('homefin-quick-menu-updated', handleQuickMenuUpdate);
    return () => window.removeEventListener('homefin-quick-menu-updated', handleQuickMenuUpdate);
  }, []);

  const checkPlanStatus = () => {
    const familyId = localStorage.getItem('homefin_current_family_id');
    if (familyId) {
      const families = saasDb.getFamilies();
      const family = families.find(f => f.id === familyId);
      // Show plan page if plan is NOT 'free' (meaning it's paid/premium)
      // User said: "se o plano for 100% free não precisa aparecer pagina planos"
      if (family && family.plan !== 'free') {
        setShowPlanPage(true);
      } else {
        setShowPlanPage(false);
      }
    }
  };

  const loadSettings = async () => {
    const s = await db.getSettings();
    setHouseName(s.houseName);
    setLogoImage(s.logoImage || '');
    setLogoShape(s.logoShape === 'square' ? 'square' : 'circle');
    setIsDark(s.theme === 'dark');
    setQuickMenu(normalizeQuickMenu(s.quickMenu));
    
    if (s.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // Apply primary color
    const colorHex = colors[s.primaryColor as keyof typeof colors] || colors.indigo;
    document.documentElement.style.setProperty('--primary-50', `${colorHex}1a`);
    document.documentElement.style.setProperty('--primary-100', `${colorHex}33`);
    document.documentElement.style.setProperty('--primary-500', colorHex);
    document.documentElement.style.setProperty('--primary-600', colorHex);
    document.documentElement.style.setProperty('--primary-700', colorHex);
  };


  const applyVoiceAssistantTranscript = async (transcript: string, onSpokenEnd?: () => void) => {
    const familyId = localStorage.getItem('homefin_current_family_id') || '';
    if (!familyId || familyId === 'v1') throw new Error('Entre na sua família para usar o assistente.');
    const token = await getFamilySessionToken(familyId);
    if (!token) throw new Error('Sua sessão expirou. Entre novamente.');

    // Caminho rápido: extrai vários serviços/preços e o veículo sem chamar a IA remota.
    if (currentPageKey === 'spreadsheets') {
      const normalized = transcript
        .replace(/[;]+/g, ',')
        .replace(/\b(?:por favor|adiciona(?:r)?|lança(?:r)?|registra(?:r)?|coloca(?:r)?|inclui(?:r)?|anota(?:r)?|vendi|venda de)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const numberWords: Record<string, number> = {
        zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5,
        seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
        treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16,
        dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30,
        quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80,
        noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200,
        trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
        quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600,
        setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800,
        novecentos: 900, novecentas: 900
      };
      const parseSpokenAmount = (raw: string): number | null => {
        const value = raw.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
        if (/^\\d/.test(value)) { const parsed = Number(value.replace(/\\./g, '').replace(',', '.')); return Number.isFinite(parsed) ? parsed : null; }
        const tokens = value.split(/\\s+e\\s+|\\s+/).filter(Boolean);
        let total = 0; let group = 0;
        for (const token of tokens) {
          if (token === 'mil') { total += (group || 1) * 1000; group = 0; continue; }
          const part = numberWords[token]; if (part === undefined) return null; group += part;
        }
        return total + group;
      };
      const amountWord = '(?:\\d{1,3}(?:\\.\\d{3})*(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?|zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|duzentas|trezentos|trezentas|quatrocentos|quatrocentas|quinhentos|quinhentas|seiscentos|seiscentas|setecentos|setecentas|oitocentos|oitocentas|novecentos|novecentas)(?:\\s+e\\s+(?:um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|duzentas|trezentos|trezentas|quatrocentos|quatrocentas|quinhentos|quinhentas|seiscentos|seiscentas|setecentos|setecentas|oitocentos|oitocentas|novecentos|novecentas))*(?:\\s+mil)?';
      const pricePattern = new RegExp('([a-zÀ-ÿ][a-zÀ-ÿ0-9 /-]*?)\\s+(?:de\\s+)?(?:R\\$\\s*)?(' + amountWord + ')\\s*(?:reais?|r\\$)(?=\\s|$)', 'gi');
      const parsedItems: Array<{ description: string; amount: number }> = [];
      let match: RegExpExecArray | null;
      while ((match = pricePattern.exec(normalized)) !== null) {
        const description = match[1].trim().replace(/^(?:e|mais)\\s+/i, '').replace(/\\s+de$/i, '').trim();
        const amount = parseSpokenAmount(match[2]);
        if (description && amount !== null && Number.isFinite(amount) && amount > 0 && amount <= 1000000) parsedItems.push({ description, amount });
      }

      if (parsedItems.length) {
        const descriptionInput = document.querySelector<HTMLInputElement>('[data-homefin-voice-sale-description]');
        const quantityInput = document.querySelector<HTMLInputElement>('[data-homefin-voice-sale-quantity]');
        const priceInput = document.querySelector<HTMLInputElement>('[data-homefin-voice-sale-price]');
        const addItemButton = document.querySelector<HTMLButtonElement>('[data-homefin-voice-sale-add]');
        const submitButton = document.querySelector<HTMLButtonElement>('[data-homefin-voice-submit="spreadsheet"]');
        if (descriptionInput && quantityInput && priceInput && addItemButton && submitButton) {
          setVoiceAssistantLoading(true);
          setVoiceAssistantMessage('Entendi os serviços e valores. Registrando agora...');
          const setInputValue = (element: HTMLInputElement, value: string) => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
            setter?.call(element, value);
            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));
          };

          // O texto restante pode conter o veículo, por exemplo "carro Fiat".
          const lastPriceEnd = (() => {
            let last = 0;
            const scan = new RegExp(pricePattern.source, 'gi');
            let found: RegExpExecArray | null;
            while ((found = scan.exec(normalized)) !== null) last = found.index + found[0].length;
            return last;
          })();
          const vehicleText = normalized.slice(lastPriceEnd).trim().replace(/^(?:e|do|da|carro)\s*/i, '').trim();
          if (vehicleText) {
            const quickFields = document.querySelector<HTMLElement>('[data-homefin-spreadsheet-voice-fields="true"]');
            const labels = quickFields ? Array.from(quickFields.querySelectorAll('label')) : [];
            const vehicleLabel = labels.find(label => /\b(ve[ií]culo|carro|autom[oó]vel|modelo do ve[ií]culo)\b/i.test(label.innerText));
            const vehicleInput = vehicleLabel?.querySelector<HTMLInputElement>('input');
            if (vehicleInput) setInputValue(vehicleInput, vehicleText);
          }

          for (const item of parsedItems) {
            setInputValue(descriptionInput, item.description);
            setInputValue(quantityInput, '1');
            setInputValue(priceInput, item.amount.toFixed(2).replace('.', ','));
            addItemButton.click();
            await new Promise(resolve => window.setTimeout(resolve, 80));
          }

          setVoiceAssistantMessage('Serviços identificados. Finalizando o lançamento...');
          await new Promise(resolve => window.setTimeout(resolve, 180));
          submitButton.click();
          const total = parsedItems.reduce((sum, item) => sum + item.amount, 0);
          const details = parsedItems.map(item => item.description + ' ' +
            new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.amount)).join(' e ');
          const confirmation = 'Adicionei ' + details + '. Total de ' +
            new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(total) +
            (vehicleText ? '. Veículo: ' + vehicleText + '.' : '.') +
            ' Confira a linha e salve para sincronizar com a nuvem.';
          setVoiceAssistantMessage(confirmation);
          speakVoiceAssistant(confirmation, onSpokenEnd);
          return;
        }
      }
    }

    const spreadsheetFields = currentPageKey === 'spreadsheets'
      ? document.querySelector<HTMLElement>('[data-homefin-spreadsheet-voice-fields="true"]')
      : null;
    const controlRoot: ParentNode | null = currentPageKey === 'spreadsheets'
      ? spreadsheetFields
      : document.querySelector('main');
    if (!controlRoot) throw new Error('Abra o preenchimento rápido da planilha antes de falar.');
    const controls = Array.from(controlRoot.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      'input:not([type="hidden"]):not([type="file"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'
    )).filter(el => el.getClientRects().length > 0 && !el.readOnly && !(el instanceof HTMLInputElement && ['checkbox', 'radio', 'submit', 'button', 'reset'].includes(el.type)));
    if (!controls.length) throw new Error('Abra primeiro o formulário que deseja preencher e depois fale o que quer cadastrar.');

    const fields = controls.map((el, index) => {
      const id = `field_${index}`;
      const label = el.labels?.[0]?.innerText?.trim()
        || el.getAttribute('aria-label')
        || el.getAttribute('placeholder')
        || el.name
        || el.id
        || `Campo ${index + 1}`;
      const options = el instanceof HTMLSelectElement
        ? Array.from(el.options).map(option => option.text.trim()).filter(Boolean).slice(0, 30)
        : undefined;
      return { id, label: label.slice(0, 100), type: el.type || el.tagName.toLowerCase(), options };
    });

    setVoiceAssistantLoading(true);
    setVoiceAssistantMessage('A IA está entendendo seu pedido e preenchendo o formulário...');
    const response = await fetch('/api/inventory-recognize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
      body: JSON.stringify({
        familyId,
        purpose: 'form-assistant',
        transcript,
        page: currentPageKey,
        fields
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'Não consegui interpretar esse cadastro.');
    const values = Array.isArray(result.values) ? result.values : [];
    let filled = 0;
    values.forEach((item: any) => {
      const match = /^field_(\d+)$/.exec(String(item?.id || ''));
      if (!match || typeof item.value !== 'string') return;
      const el = controls[Number(match[1])];
      if (!el || el.disabled || el.readOnly) return;
      const value = item.value.slice(0, 500);
      if (el instanceof HTMLSelectElement) {
        const option = Array.from(el.options).find(opt =>
          opt.value.toLocaleLowerCase('pt-BR') === value.toLocaleLowerCase('pt-BR')
          || opt.text.trim().toLocaleLowerCase('pt-BR') === value.toLocaleLowerCase('pt-BR')
        );
        if (!option) return;
        el.value = option.value;
      } else {
        const prototype = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
        setter?.call(el, value);
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      filled++;
    });
    if (!filled) throw new Error('Não encontrei campos compatíveis para preencher. Confira se o formulário está aberto.');
    if (currentPageKey === 'spreadsheets') {
      setVoiceAssistantMessage(`Preenchi ${filled} campo(s). Adicionando o lançamento à planilha...`);
      window.setTimeout(() => {
        const addButton = document.querySelector<HTMLButtonElement>('[data-homefin-voice-submit="spreadsheet"]');
        addButton?.click();
        const confirmation = 'Lançamento incluído na planilha. Confira os dados e clique em Salvar para sincronizar com a nuvem.';
        setVoiceAssistantMessage(confirmation);
        speakVoiceAssistant(confirmation, onSpokenEnd);
      }, 180);
    } else {
      const confirmation = `Preenchi ${filled} campo(s). Confira os dados e salve quando estiver tudo certo.`;
      setVoiceAssistantMessage(confirmation);
      speakVoiceAssistant(confirmation, onSpokenEnd);
    }
  };

  const startVoiceAssistant = () => {
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setVoiceAssistantMessage('Seu navegador não oferece reconhecimento de voz. Use Chrome ou Edge atualizado.');
      setVoiceAssistantOpen(true);
      return;
    }
    try {
      const recognition = new SpeechRecognitionAPI();
      voiceAssistantRecognition.current = recognition;
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = false;
      setVoiceAssistantOpen(true);
      setVoiceAssistantListening(true);
      const familyName = getVoiceAssistantFamilyName();
      const greeting = familyName
        ? `Olá! Aqui é a assistente do HomeFin da família ${familyName}. Em que posso ajudar?`
        : 'Olá! Aqui é a assistente do HomeFin. Em que posso ajudar?';
      setVoiceAssistantMessage(greeting);
      const listenAgain = () => {
        if (voiceAssistantRecognition.current !== recognition) return;
        try {
          recognition.start();
          setVoiceAssistantListening(true);
          setVoiceAssistantMessage('Estou ouvindo. Pode continuar falando...');
        } catch {
          setVoiceAssistantListening(false);
          setVoiceAssistantMessage('Pode tocar em Começar a falar para continuar a conversa.');
        }
      };
      recognition.onresult = async (event: any) => {
        const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
        setVoiceAssistantListening(false);
        if (!transcript) {
          const retryMessage = 'Não consegui entender. Pode repetir, por favor?';
          setVoiceAssistantMessage(retryMessage);
          speakVoiceAssistant(retryMessage, listenAgain);
          return;
        }
        setVoiceAssistantMessage(`Entendi: “${transcript}”.`);
        try {
          await applyVoiceAssistantTranscript(transcript, listenAgain);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Não consegui concluir esse pedido. Pode tentar de outra forma?';
          setVoiceAssistantMessage(errorMessage);
          speakVoiceAssistant(errorMessage, listenAgain);
        } finally {
          setVoiceAssistantLoading(false);
        }
      };
      recognition.onerror = (event: any) => {
        setVoiceAssistantListening(false);
        voiceAssistantRecognition.current = null;
        const errorMessage = event.error === 'not-allowed'
          ? 'Permita o acesso ao microfone nas configurações do navegador.'
          : 'Tive uma falha no microfone. Toque em Começar a falar para continuarmos.';
        setVoiceAssistantMessage(errorMessage);
        if (event.error !== 'aborted') speakVoiceAssistant(errorMessage);
      };
      recognition.onend = () => setVoiceAssistantListening(false);
      speakVoiceAssistant(greeting, listenAgain);
    } catch {
      setVoiceAssistantListening(false);
      setVoiceAssistantMessage('Não foi possível iniciar o microfone.');
      setVoiceAssistantOpen(true);
    }
  };

  const stopVoiceAssistant = () => {
    const recognition = voiceAssistantRecognition.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try { recognition.abort?.(); } catch { try { recognition.stop?.(); } catch { /* already stopped */ } }
    }
    voiceAssistantRecognition.current = null;
    setVoiceAssistantListening(false);
    setVoiceAssistantMessage('Gravação cancelada.');
  };

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
  const openMainMenu = () => {
    if (window.matchMedia('(max-width: 767px)').matches) {
      setIsSidebarOpen(true);
    }
  };
  const openNewAccount = () => {
    navigate('/wallets', { state: { openNewAccount: true } });
  };

  const handleLogout = async () => {
    const familyId = localStorage.getItem('homefin_current_family_id');

    if (familyId && familyId !== 'v1') {
      try {
        await familyAuthRequest(familyId, { action: 'logout' }, true);
      } catch (error) {
        console.error('Não foi possível revogar a sessão no servidor:', error);
        showNotification(
          'Sessão encerrada neste dispositivo, mas não foi possível confirmar a revogação no servidor.',
          'warning'
        );
      } finally {
        await clearFamilySession(familyId);
      }
      window.location.hash = `/login?family=${encodeURIComponent(familyId)}`;
    } else {
      window.location.hash = '/';
    }
  };

  if (disabledFamilyPages.includes(location.pathname)) {
    const fallbackPath = SIDEBAR_MENU_ITEMS.find(item => !disabledFamilyPages.includes(item.path))?.path;
    if (fallbackPath) return <Navigate to={fallbackPath} replace />;
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-center text-white">
        <div className="max-w-md">
          <h1 className="text-xl font-bold">Acesso não disponível</h1>
          <p className="mt-2 text-sm text-slate-300">Esta página foi desabilitada para sua família. Entre em contato com o suporte.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen min-w-0 max-w-[100vw] overflow-x-clip bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
      {/* Mobile Header (z-40) */}
      <div className="md:hidden fixed w-full z-40 border-b border-white/60 bg-white/70 p-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur-2xl flex justify-between items-center h-[72px] dark:border-white/10 dark:bg-slate-950/65 print:hidden">
        <div className="flex items-center gap-2 text-primary-600 font-bold text-xl min-w-0">
           {logoImage ? (
             <img src={logoImage} alt="Foto da família" className={`w-9 h-9 object-cover flex-shrink-0 ${logoShape === 'circle' ? 'rounded-full' : 'rounded-md'}`} />
           ) : (
             <Home className="w-6 h-6 flex-shrink-0" />
           )}
           <span className="truncate">{houseName}</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSelector />
          <button onClick={toggleSidebar} className="p-2 text-gray-600 dark:text-gray-300">
            {isSidebarOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {/* Sidebar (z-50) - Highest layer for navigation */}
      <aside
        className={`isolate fixed md:sticky top-0 h-screen w-64 shrink-0 border-r border-white/70 bg-white/70 shadow-[8px_0_38px_rgba(37,99,235,0.10),inset_-1px_0_0_rgba(255,255,255,0.65)] backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/70 dark:shadow-[8px_0_42px_rgba(0,0,0,0.24),inset_-1px_0_0_rgba(255,255,255,0.10)] z-50 transform transition-all duration-300 ease-in-out print:hidden ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
        style={{
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          backdropFilter: 'blur(24px) saturate(180%)',
          backgroundImage: isDark
            ? 'radial-gradient(ellipse at 12% 8%, rgba(59,130,246,0.08), transparent 42%), radial-gradient(ellipse at 88% 42%, rgba(14,165,233,0.06), transparent 48%), linear-gradient(145deg, rgba(15,23,42,0.04), rgba(30,58,138,0.04))'
            : 'radial-gradient(ellipse at 12% 8%, rgba(59,130,246,0.06), transparent 42%), radial-gradient(ellipse at 88% 42%, rgba(14,165,233,0.04), transparent 48%), linear-gradient(145deg, rgba(255,255,255,0.12), rgba(219,234,254,0.08))',
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-blue-400/80 to-transparent shadow-[0_0_14px_rgba(59,130,246,0.55)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-16 top-20 h-56 w-56 rounded-full bg-blue-400/10 blur-3xl dark:bg-blue-400/15" />
        <div className="relative z-10 p-6 h-full min-h-0 flex flex-col overflow-hidden">
          <div className="hidden md:flex flex-col items-center text-center text-primary-600 font-bold text-xl mb-8 gap-2">
             {logoImage ? (
               <img src={logoImage} alt="Foto da família" className={`w-20 h-20 object-cover ${logoShape === 'circle' ? 'rounded-full' : 'rounded-md'}`} />
             ) : (
               <Home className="w-8 h-8" />
             )}
             <span className="break-words max-w-full">{houseName}</span>
             <LanguageSelector />
          </div>
          
          <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1 mt-14 md:mt-0">
            {SIDEBAR_MENU_ITEMS.filter(item => !disabledFamilyPages.includes(item.path)).map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsSidebarOpen(false)}
                  className={`group relative flex items-center gap-3 border px-4 py-3 rounded-xl transition-all duration-200 ease-out ${
                    isActive
                      ? 'border-blue-400/40 bg-gradient-to-r from-blue-500/18 via-primary-500/12 to-cyan-400/10 text-blue-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_0_0_1px_rgba(59,130,246,0.08),0_0_20px_rgba(59,130,246,0.16)] dark:border-blue-300/30 dark:from-blue-400/20 dark:via-primary-400/15 dark:to-cyan-300/10 dark:text-blue-100 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_22px_rgba(59,130,246,0.18)] font-semibold'
                      : 'border-transparent text-slate-600 hover:border-blue-200/70 hover:bg-gradient-to-r hover:from-white/65 hover:to-blue-50/50 hover:text-blue-700 hover:shadow-[0_4px_18px_rgba(59,130,246,0.10)] dark:text-slate-300 dark:hover:border-blue-300/15 dark:hover:from-blue-400/10 dark:hover:to-cyan-400/5 dark:hover:text-blue-100 dark:hover:shadow-[0_0_18px_rgba(59,130,246,0.12)]'
                  }`}
                >
                  <item.icon size={20} className={`shrink-0 transition-all duration-200 ${isActive ? 'text-blue-600 drop-shadow-[0_0_7px_rgba(59,130,246,0.35)] dark:text-blue-300 dark:drop-shadow-[0_0_8px_rgba(96,165,250,0.55)]' : 'text-slate-500 group-hover:text-blue-600 dark:text-slate-400 dark:group-hover:text-blue-300'}`} />
                  {t(({'Contas do Mês': 'bills', 'Dashboard': 'dashboard', 'Contas & Cofrinhos': 'wallets', 'Agenda Família': 'calendar', 'Lista de Compras': 'shopping', 'Dívidas': 'debts', 'Metas e Sonhos': 'goals', 'Bens e Patrimônio': 'assets', 'Relatórios': 'reports', 'Estoque': 'inventory', 'Planilhas': 'spreadsheets', 'Ranking Familiar': 'ranking', 'Compartilhar / Indicar': 'share', 'Suporte': 'support', 'Configurações': 'settings', 'Meu Plano': 'plans'} as Record<string, string>)[item.label] || item.label)}
                </Link>
              );
            })}
          </nav>

          <button 
            onClick={handleLogout}
            className="flex-shrink-0 flex items-center gap-3 border border-transparent px-4 py-3 text-red-500 hover:border-red-500/10 hover:bg-red-500/5 dark:hover:bg-red-400/10 rounded-xl transition-all mt-auto"
          >
            <LogOut size={20} />
            {t('logout')}
          </button>
        </div>
      </aside>

      {/* Main Content - Padded top to account for fixed header */}
      <main className="relative flex-1 min-w-0 w-full max-w-full p-4 pb-28 md:flex-[1_1_0%] md:basis-0 md:w-0 md:p-8 md:pb-24 pt-[88px] md:pt-8 overflow-x-hidden overflow-y-auto print:p-0 print:overflow-visible print:h-auto">
        <div className={`w-full min-w-0 ${currentPageKey === 'inventory' ? 'max-w-none' : 'max-w-6xl mx-auto'} print:max-w-none print:w-full`}>
          {syncStatus && (
            <div
              role="status"
              className={`mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                syncStatus !== 'synced'
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-200'
                  : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200'
              }`}
            >
              {syncStatus !== 'synced' ? <CloudOff size={16} /> : <Cloud size={16} />}
              {syncStatus === 'conflict'
                ? 'Há uma versão mais recente na nuvem. As alterações deste dispositivo foram preservadas e a sincronização foi bloqueada para evitar sobrescrita; contate o suporte para reconciliar.'
                : syncStatus === 'pending'
                  ? 'Alterações salvas neste dispositivo; a nuvem ainda não confirmou a sincronização.'
                : 'Sincronização com a nuvem confirmada.'}
            </div>
          )}
          <PageAdvertisement pageKey={location.pathname.replace(/^\/+|\/+$/g, '')} />
          {currentPageKey !== 'spreadsheets' && (
            <div className="mb-3 flex justify-end print:hidden">
              <button type="button" onClick={() => setHelpOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200/80 bg-white/75 px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-[0_4px_16px_rgba(37,99,235,0.10)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:shadow-[0_6px_22px_rgba(37,99,235,0.16)] dark:border-blue-300/20 dark:bg-slate-900/65 dark:text-blue-200 dark:hover:bg-blue-400/10"><BookOpen size={18} /> COMO USAR</button>
            </div>
          )}
          {children}
          {helpOpen && (
            <div role="dialog" aria-modal="true" aria-labelledby="homefin-help-title" className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm print:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}>
              <section className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-blue-200/70 bg-white p-5 shadow-[0_24px_80px_rgba(15,23,42,0.30)] dark:border-blue-300/15 dark:bg-slate-900 sm:p-7">
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div><p className="mb-1 text-sm font-semibold text-blue-600 dark:text-blue-300">Central de ajuda HomeFin</p><h2 id="homefin-help-title" className="text-2xl font-bold text-slate-900 dark:text-white">Como usar: {pageGuide.title}</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-300">{pageGuide.intro}</p></div>
                  <button type="button" onClick={() => setHelpOpen(false)} aria-label="Fechar guia" className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20} /></button>
                </div>
                <div className="space-y-5"><div><h3 className="mb-3 text-base font-bold text-slate-800 dark:text-slate-100">Passo a passo</h3><ol className="space-y-3">{pageGuide.steps.map((step, index) => <li key={index} className="flex gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-400/15 dark:text-blue-200">{index + 1}</span><span className="pt-1">{step}</span></li>)}</ol></div>
                  <div className="rounded-2xl border border-blue-200/70 bg-blue-50/80 p-4 dark:border-blue-300/15 dark:bg-blue-400/10"><h3 className="mb-2 font-bold text-blue-900 dark:text-blue-100">Dicas importantes</h3><ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-blue-900/90 dark:text-blue-100/90">{pageGuide.tips.map((tip, index) => <li key={index}>{tip}</li>)}</ul></div></div>
                <div className="mt-6 flex justify-end"><button type="button" onClick={() => setHelpOpen(false)} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700">Entendi</button></div>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Overlay for mobile sidebar (z-45) */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm z-45 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {dailyMessageOpen && (
        <div className="homefin-welcome-scene fixed inset-0 z-[160] flex items-center justify-center overflow-hidden p-4 print:hidden">
          <div className="homefin-welcome-intro-flash" aria-hidden="true" />
          <div className="homefin-welcome-intro-line" aria-hidden="true" />
          <div className="homefin-welcome-intro-frame" aria-hidden="true" />
          <div className="homefin-welcome-stars" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, top: `${(i * 53 + 7) % 100}%`, animationDelay: `${(i % 7) * -.65}s`, animationDuration: `${4 + (i % 5)}s` }} />)}
          </div>
          <section role="dialog" aria-modal="true" aria-labelledby="homefin-daily-title"
            className="homefin-daily-welcome relative w-full max-w-lg overflow-hidden rounded-[2rem] border border-cyan-200/80 p-7 text-white shadow-[0_0_0_1px_rgba(56,189,248,.55),0_0_18px_3px_rgba(14,165,233,.65),0_0_48px_10px_rgba(37,99,235,.42),0_28px_100px_rgba(2,8,23,.65)] backdrop-blur-2xl sm:p-9">
            <div className="homefin-welcome-shine" aria-hidden="true" />
            <div className="relative z-10">
              <div className="mb-6 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-xs font-bold tracking-widest text-blue-50 shadow-lg backdrop-blur-xl"><Sun size={15} className="homefin-welcome-sun"/> SEU NOVO DIA</span>
                
              </div>
              
              <p className="homefin-welcome-line mb-3 text-base font-bold tracking-wide text-white">{dailyMessageLabel}</p>
              <h2 id="homefin-daily-title" className="homefin-welcome-title mb-5 text-4xl font-black leading-tight tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.35)] sm:text-5xl">{dailyGreeting}, {houseName && houseName !== 'Carregando...' ? houseName : 'família'}! <span aria-hidden="true" className="inline-block homefin-welcome-sun">☀️</span></h2>
              <p className="homefin-welcome-copy text-lg font-medium leading-[1.75] text-white sm:text-xl">{dailyMessage}</p>
              <p className="homefin-welcome-footer mt-7 text-base font-bold leading-relaxed text-white sm:text-lg">Um dia de cada vez. Uma conquista de cada vez. 💙</p>
              <button type="button" onClick={closeDailyMessage} className="homefin-welcome-button mt-8 w-full rounded-2xl border border-white/50 bg-white/90 px-5 py-4 text-base font-extrabold text-blue-950 shadow-[0_8px_35px_rgba(255,255,255,.2)] transition hover:-translate-y-1 hover:bg-white active:scale-[.98]">Começar meu dia <span className="ml-1 inline-block">→</span></button>
            </div>
          </section>
          <style>{`
            .homefin-welcome-scene{isolation:isolate;background:radial-gradient(ellipse at 50% 48%,rgba(14,75,170,.26),transparent 58%),rgba(2,8,25,.94);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
            .homefin-welcome-intro-flash{position:absolute;left:50%;top:50%;width:12px;height:12px;border-radius:50%;background:#d8f5ff;box-shadow:0 0 18px 8px #268cff,0 0 60px 28px rgba(22,103,255,.9);opacity:0;transform:translate(-50%,-50%) scale(.1);animation:homefinSplashFlash 1.15s cubic-bezier(.16,.8,.2,1) .45s both}
            .homefin-welcome-intro-line{position:absolute;left:50%;top:50%;width:100vw;height:3px;transform:translate(-50%,-50%) scaleX(.02);background:linear-gradient(90deg,transparent,#65caff 35%,#e4f8ff 50%,#65caff 65%,transparent);box-shadow:0 0 14px 4px rgba(50,145,255,.9);opacity:0;animation:homefinSplashLine 1.1s ease-out .95s both}
            .homefin-welcome-intro-frame{position:absolute;left:50%;top:50%;width:min(82vw,560px);height:min(76vh,560px);border:2px solid rgba(70,153,255,0);border-radius:34px;opacity:0;transform:translate(-50%,-50%) scale(.68);box-shadow:0 0 24px rgba(45,130,255,0);animation:homefinSplashFrame 1.3s ease-out 1.15s both}
            .homefin-welcome-stars{position:absolute;inset:0;overflow:hidden;pointer-events:none}
            .homefin-welcome-stars i{position:absolute;width:3px;height:3px;border-radius:50%;background:#c9edff;box-shadow:0 0 8px 3px rgba(96,190,255,.75);animation:homefinStarFloat 5s ease-in-out infinite alternate;will-change:transform,opacity}
                        .homefin-daily-welcome{isolation:isolate;background:linear-gradient(135deg,rgba(4,24,61,.96),rgba(8,66,139,.88) 52%,rgba(4,38,91,.92));background-size:180% 180%;box-shadow:0 28px 100px rgba(2,8,23,.65),inset 0 1px 0 rgba(255,255,255,.28);animation:homefinSplashCardReveal 1.1s cubic-bezier(.18,.85,.25,1) 1.45s both,homefinCardFloat 6s ease-in-out 2.6s infinite,homefinCardBluePulse 3.5s ease-in-out 2.6s infinite,homefinBlueGradient 9s ease-in-out infinite}
            .homefin-welcome-shine{position:absolute;inset:-60% auto -60% -75%;width:48%;transform:rotate(22deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.16),transparent);animation:homefinShine 5.5s ease-in-out 1s infinite}
                        .homefin-welcome-pulse{animation:homefinGlow 5s ease-in-out infinite alternate}
                        .homefin-welcome-sun{animation:homefinSunTurn 12s linear infinite}
            .homefin-welcome-title{animation:homefinTextReveal .8s .2s both}
            .homefin-welcome-copy{animation:homefinTextReveal .8s .42s both}
            .homefin-welcome-footer{animation:homefinTextReveal .8s .58s both}
            .homefin-welcome-button{animation:homefinButtonIn .8s .72s both;transition:transform .25s,box-shadow .25s}
            .homefin-welcome-button:hover{box-shadow:0 12px 38px rgba(125,190,255,.28)}
            @keyframes homefinCardFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
            @keyframes homefinCardBluePulse{0%,100%{box-shadow:0 0 0 1px rgba(56,189,248,.45),0 0 18px 3px rgba(14,165,233,.5),0 0 48px 10px rgba(37,99,235,.32),0 28px 100px rgba(2,8,23,.65)}50%{box-shadow:0 0 0 2px rgba(125,211,252,.9),0 0 28px 7px rgba(14,165,233,.85),0 0 70px 18px rgba(37,99,235,.55),0 28px 100px rgba(2,8,23,.65)}}
            @keyframes homefinBlueGradient{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
            @keyframes homefinSplashFlash{0%{opacity:0;transform:translate(-50%,-50%) scale(.1)}28%{opacity:1;transform:translate(-50%,-50%) scale(1.1)}100%{opacity:0;transform:translate(-50%,-50%) scale(13)}}
            @keyframes homefinSplashLine{0%{opacity:0;transform:translate(-50%,-50%) scaleX(.02)}25%{opacity:1;transform:translate(-50%,-50%) scaleX(1)}100%{opacity:0;transform:translate(-50%,-50%) scaleX(1.12)}}
            @keyframes homefinSplashFrame{0%{opacity:0;transform:translate(-50%,-50%) scale(.68);border-color:rgba(70,153,255,0);box-shadow:0 0 5px rgba(45,130,255,0)}30%{opacity:.9;border-color:rgba(70,153,255,.8);box-shadow:0 0 26px rgba(45,130,255,.7)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.5);border-color:rgba(70,153,255,0);box-shadow:0 0 50px rgba(45,130,255,0)}}
            @keyframes homefinSplashCardReveal{0%{opacity:0;transform:scale(.38);filter:brightness(3) blur(5px)}65%{opacity:1;transform:scale(1.06);filter:brightness(1.25) blur(0)}100%{opacity:1;transform:scale(1);filter:brightness(1)}}
            @keyframes homefinWelcomeEntrance{0%{opacity:0;transform:translateY(55px) scale(.86);filter:blur(14px)}65%{opacity:1;transform:translateY(-5px) scale(1.015);filter:blur(0)}100%{opacity:1;transform:translateY(0) scale(1)}}
            @keyframes homefinStarFloat{from{opacity:.15;transform:translate3d(0,10px,0) scale(.7)}to{opacity:.95;transform:translate3d(8px,-18px,0) scale(1.5)}}
            @keyframes homefinAura{from{transform:translate3d(-3%,2%,0) scale(.88)}to{transform:translate3d(5%,-4%,0) scale(1.12)}}
            @keyframes homefinShine{0%,15%{left:-75%}55%,100%{left:140%}}
                        @keyframes homefinGlow{from{opacity:.45;transform:scale(.92)}to{opacity:.9;transform:scale(1.12)}}
                        @keyframes homefinSunTurn{to{transform:rotate(360deg)}}
            @keyframes homefinTextReveal{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
            @keyframes homefinButtonIn{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
          `}</style>
        </div>
      )}
      <div className="fixed bottom-24 right-4 z-[110] print:hidden md:bottom-6 md:right-6">
        <button type="button" onClick={startVoiceAssistant} aria-label="Assistente de voz com IA"
          className="flex h-14 items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-white shadow-xl shadow-blue-900/25 ring-2 ring-white/80 transition hover:scale-105 active:scale-95">
          <Mic size={21} /><span className="text-sm font-bold">Falar com IA</span>
        </button>
      </div>
      {voiceAssistantOpen && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:items-center print:hidden"
          onMouseDown={event => { if (event.target === event.currentTarget && !voiceAssistantListening && !voiceAssistantLoading) setVoiceAssistantOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-label="Assistente de voz HomeFin"
            className="w-full max-w-md rounded-3xl border border-violet-200/60 bg-white p-5 shadow-2xl dark:border-violet-300/15 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2"><span className="rounded-xl bg-violet-100 p-2 text-violet-700 dark:bg-violet-400/15 dark:text-violet-200"><Sparkles size={20}/></span><div><h2 className="font-bold text-slate-900 dark:text-white">Assistente HomeFin</h2><p className="text-xs text-slate-500 dark:text-slate-400">Preenchimento por voz com IA</p></div></div>
              <button type="button" onClick={() => { if (voiceAssistantListening) stopVoiceAssistant(); setVoiceAssistantOpen(false); }} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fechar">✕</button>
            </div>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">Abra o formulário desejado e diga, por exemplo: “Cadastrar uma conta de luz de 180 reais para amanhã”. A IA preencherá os campos disponíveis. Você confere e salva.</p>
            <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200" role="status">
              {voiceAssistantMessage || 'Toque em começar e fale naturalmente.'}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={voiceAssistantListening ? stopVoiceAssistant : startVoiceAssistant} disabled={voiceAssistantLoading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white disabled:opacity-50">
                {voiceAssistantLoading ? <Loader2 size={18} className="animate-spin"/> : voiceAssistantListening ? <MicOff size={18}/> : <Mic size={18}/>}
                {voiceAssistantLoading ? 'Preenchendo...' : voiceAssistantListening ? 'Parar gravação' : 'Começar a falar'}
              </button>
              <button type="button" onClick={() => setVoiceAssistantOpen(false)} disabled={voiceAssistantListening || voiceAssistantLoading}
                className="rounded-xl border border-slate-200 px-4 py-3 font-semibold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300">Fechar</button>
            </div>
          </section>
        </div>
      )}
      {!dailyMessageOpen && <FamilySetupPrompts />}
      <QuickMenu
        enabled={quickMenu.enabled}
        items={quickMenu.items.filter(item => !disabledFamilyPages.includes(item.id))}
        hidden={isSidebarOpen}
        onOpenMenu={openMainMenu}
        onNewAccount={openNewAccount}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  );
};

export default Layout;