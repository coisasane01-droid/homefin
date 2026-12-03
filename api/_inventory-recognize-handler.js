import { GoogleGenAI, Type } from '@google/genai';
import { validateFamilySession } from './_family-session.js';

const FAMILY_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { familyId, imageBase64, mimeType, transcript, purpose = 'inventory' } = req.body || {};
  if (
    typeof familyId !== 'string' ||
    !FAMILY_PATTERN.test(familyId) ||
    familyId === 'v1'
  ) {
    return res.status(400).json({ error: 'Identificador familiar inválido.' });
  }

  if (!['inventory', 'shopping', 'shopping-voice', 'form-assistant'].includes(purpose)) {
    return res.status(400).json({ error: 'Finalidade de reconhecimento inválida.' });
  }

  if (purpose === 'form-assistant') {
    if (typeof transcript !== 'string' || !transcript.trim() || transcript.length > 2000 ||
        typeof req.body?.page !== 'string' || !Array.isArray(req.body?.fields) || req.body.fields.length > 80) {
      return res.status(400).json({ error: 'Pedido ou campos do formulário inválidos.' });
    }
  } else if (purpose === 'shopping-voice') {
    if (typeof transcript !== 'string' || !transcript.trim() || transcript.length > 2000) {
      return res.status(400).json({ error: 'Fala vazia ou muito longa. Grave novamente.' });
    }
  } else if (
    typeof imageBase64 !== 'string' ||
    imageBase64.length > 4_200_000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64) ||
    imageBase64.length % 4 !== 0 ||
    !ALLOWED_MIME.has(mimeType)
  ) {
    return res.status(400).json({ error: 'Foto inválida. Use JPG, PNG ou WEBP de até 3 MB.' });
  }

  try {
    const session = await validateFamilySession(req, familyId);
    if (!session.valid) {
      return res.status(401).json({
        error: session.error || 'Sessão familiar inválida.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'O reconhecimento por foto ainda não está configurado no servidor. Cadastre GEMINI_API_KEY nas variáveis da Vercel.',
      });
    }

    if (purpose === 'form-assistant') {
      const fields = req.body.fields.map((field, index) => ({
        id: String(field?.id || `field_${index}`).slice(0, 40),
        label: String(field?.label || '').slice(0, 100),
        type: String(field?.type || 'text').slice(0, 30),
        options: Array.isArray(field?.options) ? field.options.map(value => String(value).slice(0, 80)).slice(0, 30) : []
      }));
      const ai = new GoogleGenAI({ apiKey });
      const prompt = [
        'Você é o assistente de preenchimento de formulários do HomeFin, em português brasileiro.',
        'Página atual: ' + String(req.body.page).slice(0, 50),
        'Pedido falado pelo usuário: ' + transcript.trim(),
        'Campos visíveis do formulário (use somente os IDs fornecidos): ' + JSON.stringify(fields),
        'Interprete a fala considerando TODOS os campos visíveis fornecidos, sem depender de nomes fixos ou de uma lista pré-programada de colunas.',
        'A página de planilhas é dinâmica: a família pode criar, renomear, excluir e reorganizar colunas a qualquer momento. Use sempre os rótulos atuais recebidos em fields como esquema oficial da planilha.',
        'Associe cada informação falada ao campo cujo nome e significado melhor correspondam, inclusive colunas personalizadas e nomes nunca vistos antes. Exemplos: serviço, produto, pneu, medida, quantidade, preço, custo, venda, veículo, cliente, observação, comissão, data e qualquer outro rótulo criado pelo usuário.',
        'Não presuma que uma coluna chamada “Alinhamento” ou “Balanceamento” sempre exista. Se a coluna não estiver entre os campos atuais, não a invente. Se o usuário mencionar um dado sem campo correspondente, não o coloque em campo errado.',
        'Use os tipos dos campos: campos currency/number recebem somente número decimal com ponto; campos de texto recebem texto; datas recebem data válida; selects devem corresponder exatamente a uma opção fornecida.',
        'Distribua várias informações de uma mesma venda em todos os campos correspondentes numa única interpretação. Preserve quantidades, unidades, medidas, marcas, modelos e observações mencionadas.',
        'Para datas relativas como amanhã, use a data local do Brasil (America/Sao_Paulo) atual: ' + new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) + '. Retorne datas no formato YYYY-MM-DD quando o campo pedir data.',
        'Não invente dados, não preencha campos sem correspondência clara e não execute ações nem salve. Retorne somente pares id/value dos campos que podem ser preenchidos com segurança.'
      ].join(' ');
      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          values: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: { id: { type: Type.STRING }, value: { type: Type.STRING } },
              required: ['id', 'value']
            }
          }
        },
        required: ['values']
      };
      let response = null;
      let lastModelError = null;
      // Tenta o modelo rápido principal e usa um modelo alternativo se houver
      // indisponibilidade temporária. Mantém o mesmo esquema dinâmico de campos.
      for (const model of ['gemini-2.5-flash', 'gemini-3-flash-preview']) {
        try {
          response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema,
              temperature: 0.1,
              ...(model === 'gemini-2.5-flash' ? { thinkingConfig: { thinkingBudget: 0 } } : {})
            }
          });
          if (response?.text) break;
        } catch (error) {
          lastModelError = error;
          console.error('Falha no modelo do assistente de voz (' + model + '):', error instanceof Error ? error.message : 'erro desconhecido');
        }
      }
      if (!response?.text) {
        if (lastModelError) throw lastModelError;
        return res.status(422).json({ error: 'Não consegui identificar os campos nesta fala. Fale os dados novamente, em uma única frase.' });
      }
      const parsed = JSON.parse(response.text);
      const allowedIds = new Set(fields.map(field => field.id));
      const values = (Array.isArray(parsed.values) ? parsed.values : [])
        .filter(item => allowedIds.has(String(item?.id)) && typeof item?.value === 'string')
        .map(item => ({ id: String(item.id), value: item.value.trim().slice(0, 500) }))
        .filter(item => item.value)
        .slice(0, 80);

      // Correções determinísticas para dados que não podem ser "arredondados"
      // ou trocados pela interpretação generativa.
      const spoken = transcript.trim();
      const spokenTire = spoken.match(/\b(1\d{2}|2\d{2})\s*\/\s*(\d{2})\s*(?:r\s*)?(\d{2})\b/i);
      if (spokenTire) {
        const canonicalTire = `${spokenTire[1]}/${spokenTire[2]}R${spokenTire[3]}`;
        const tireFields = fields.filter(field => /pneu|medida|aro/i.test(field.label));
        for (const field of tireFields) {
          const existing = values.find(value => value.id === field.id);
          if (existing) existing.value = canonicalTire;
          else values.push({ id: field.id, value: canonicalTire });
        }
      }

      const dateFields = fields.filter(field => /^(data|data do servi[cç]o|data da venda|data do lan[cç]amento)$/i.test(field.label.trim()));
      if (dateFields.length) {
        const todayParts = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
        }).format(new Date()).split('-').map(Number);
        let targetDate = null;
        if (/\bamanh[ãa]\b/i.test(spoken)) {
          const date = new Date(Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2] + 1));
          targetDate = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
        } else if (/\bhoje\b/i.test(spoken)) {
          targetDate = todayParts;
        } else if (/\bontem\b/i.test(spoken)) {
          const date = new Date(Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2] - 1));
          targetDate = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
        } else {
          const brDate = spoken.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/);
          const isoDate = spoken.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
          if (brDate) targetDate = [Number(brDate[3]), Number(brDate[2]), Number(brDate[1])];
          else if (isoDate) targetDate = [Number(isoDate[1]), Number(isoDate[2]), Number(isoDate[3])];
        }
        if (targetDate) {
          const [year, month, day] = targetDate;
          const check = new Date(Date.UTC(year, month - 1, day));
          if (check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day) {
            const canonicalDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
            for (const field of dateFields) {
              const existing = values.find(value => value.id === field.id);
              if (existing) existing.value = canonicalDate;
              else values.push({ id: field.id, value: canonicalDate });
            }
          }
        }
      }
      return res.status(200).json({ values });
    }

    const isShopping = purpose === 'shopping';
    if (purpose === 'shopping-voice') {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          'Você recebe a transcrição automática de voz de uma lista de compras em português brasileiro. Sua tarefa é extrair CADA produto como um item separado.',
          'MUITO IMPORTANTE: a transcrição pode vir sem vírgulas, sem pontuação e sem pausas. Não junte palavras que sejam produtos diferentes em um único item.',
          'Exemplo obrigatório: “caneta macarrão ovo leite” deve virar quatro itens: “Caneta”, “Macarrão”, “Ovo” e “Leite”. “arroz feijão óleo açúcar” deve virar quatro itens.',
          'Mantenha juntos apenas termos que descrevem o mesmo produto, como “leite integral”, “macarrão de ovos”, “arroz parboilizado”, “papel higiênico”.',
          'Mantenha quantidades, pesos, volumes, marcas e detalhes com o produto correspondente, sem transformar quantidade em produto.',
          'Ignore comandos como adicionar, colocar na lista, por favor e conectivos. Não invente itens e não descarte nenhum produto citado.',
          'Retorne nomes curtos e naturais, um produto por item. Transcrição recebida: ' + transcript.trim()
        ].join(' '),
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: { name: { type: Type.STRING } },
                  required: ['name']
                }
              }
            },
            required: ['items']
          }
        }
      });
      if (!response.text) return res.status(422).json({ error: 'A IA não conseguiu separar os produtos falados.' });
      const parsed = JSON.parse(response.text);
      const products = (Array.isArray(parsed.items) ? parsed.items : [])
        .map(item => ({ name: typeof item?.name === 'string' ? item.name.trim().slice(0, 120) : '' }))
        .filter(item => item.name)
        .slice(0, 30);
      if (!products.length) return res.status(422).json({ error: 'Não identifiquei produtos na gravação.' });
      return res.status(200).json({ products });
    }
    const prompt = isShopping
      ? [
          'Você identifica produtos de supermercado e itens domésticos em fotografias para uma lista de compras.',
          'Retorne somente o nome comum e curto do produto, em português do Brasil, por exemplo Arroz, Feijão, Leite integral ou Detergente.',
          'Não descreva a foto, não inclua marca, preço, quantidade, tamanho, embalagem ou frases explicativas.',
          'Se houver vários produtos, escolha o item principal que ocupa mais destaque na imagem.',
          'Não confunda logotipos, textos promocionais ou objetos ao fundo com o produto.',
          'Se não for possível reconhecer com segurança o produto, retorne name vazio. Nunca invente.'
        ].join(' ')
      : [
          'Você é um especialista em leitura visual e cadastro de produtos para estoque de uma loja brasileira, incluindo pneus.',
          'Analise a imagem inteira e leia cuidadosamente etiquetas, rótulos, inscrições gravadas, laterais, flancos e logotipos. Considere que textos podem estar inclinados, de lado ou parcialmente curvados; faça a leitura visual mesmo quando precisar imaginar a rotação da etiqueta.',
          'Identifique a MARCA/FABRICANTE pelo nome ou logotipo realmente visível. Marcas de pneus que podem aparecer incluem HIFLY, SUNNY, QIMA e outras. Não escolha uma dessas marcas por probabilidade: registre somente a que estiver claramente escrita ou representada na imagem.',
          'Em pneus, procure separadamente: marca, modelo/desenho, medida (ex.: 165/70R14), índice de carga e velocidade (ex.: 85T), construção e especificações (XL, tubeless, radial). A medida nunca deve ser confundida com código, preço ou ruído visual.',
          'O campo brand deve conter apenas a marca/fabricante identificada. O campo supplier deve repetir a marca somente quando ela estiver visível; não invente fornecedor.',
          'O campo name deve ser uma descrição curta e útil, incluindo tipo de produto, marca, medida e modelo quando esses dados estiverem legíveis. Exemplo: Pneu HIFLY 165/70R14 85T. Não acrescente dados que não estejam visíveis.',
          'Extraia somente informações visíveis e legíveis. Se houver código de barras legível, retorne todos os dígitos exatamente.',
          'measure deve receber medida/modelo visível (por exemplo 205/55 R16, 1 litro ou 10 metros). unit deve ser uma unidade clara (UN, KG, L, M, CX); se não for possível identificar, retorne string vazia.',
          'Nunca estime preços, custo, preço de venda, quantidade em estoque ou estoque mínimo. Não use informações de outros produtos ao fundo para completar o produto principal.',
          'Retorne campos vazios quando a informação não estiver visível. Se a marca estiver ilegível, deixe brand vazio em vez de adivinhar.'
        ].join(' ');

    const responseSchema = isShopping
      ? {
          type: Type.OBJECT,
          properties: { name: { type: Type.STRING } },
          required: ['name']
        }
      : {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            brand: { type: Type.STRING },
            sku: { type: Type.STRING },
            barcode: { type: Type.STRING },
            category: { type: Type.STRING },
            supplier: { type: Type.STRING },
            measure: { type: Type.STRING },
            unit: { type: Type.STRING },
            ncm: { type: Type.STRING },
            notes: { type: Type.STRING }
          },
          required: ['name', 'brand', 'sku', 'barcode', 'category', 'supplier', 'measure', 'unit', 'ncm', 'notes']
        };

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { data: imageBase64, mimeType } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema
      }
    });

    if (!response.text) {
      return res.status(422).json({
        error: isShopping
          ? 'Não consegui identificar o produto. Tente fotografar mais perto e com boa iluminação.'
          : 'Não foi possível identificar dados suficientes nesta foto. Tente outra imagem mais nítida.'
      });
    }

    const parsed = JSON.parse(response.text);

    if (isShopping) {
      const name = typeof parsed.name === 'string' ? parsed.name.trim().slice(0, 120) : '';
      if (!name) {
        return res.status(422).json({
          error: 'Não consegui reconhecer o produto com segurança. Tente outra foto.'
        });
      }
      return res.status(200).json({ product: { name } });
    }

    const limits = {
      name: 160, brand: 100, sku: 80, barcode: 100, category: 100,
      supplier: 160, measure: 120, unit: 30, ncm: 20, notes: 1000
    };
    const product = {};
    for (const [field, maxLength] of Object.entries(limits)) {
      const value = typeof parsed[field] === 'string' ? parsed[field].trim() : '';
      product[field] = value.slice(0, maxLength);
    }

    // A marca explícita tem prioridade sobre o campo genérico de fornecedor.
    if (!product.supplier && product.brand) product.supplier = product.brand;

    if (!product.name && !product.barcode && !product.sku) {
      return res.status(422).json({
        error: 'A foto não mostrou nome ou código legível. Tente aproximar a câmera e fotografar com boa iluminação.',
      });
    }

    return res.status(200).json({ product });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error || 'Erro desconhecido');
    console.error('Falha no reconhecimento:', detail);
    if (purpose === 'form-assistant') {
      const statusCode = /429|RESOURCE_EXHAUSTED|quota/i.test(detail) ? 429
        : /401|403|API_KEY|PERMISSION/i.test(detail) ? 503
        : 502;
      return res.status(statusCode).json({
        error: statusCode === 429
          ? 'A IA recebeu muitas solicitações agora. Aguarde alguns segundos e tente novamente.'
          : statusCode === 503
            ? 'A conexão do HomeFin com a IA precisa ser verificada. Tente novamente em instantes.'
            : 'A IA não conseguiu concluir a interpretação desta fala. Tente falar novamente, sem precisar repetir todo o cadastro.',
      });
    }
    return res.status(503).json({
      error: 'Não foi possível analisar a foto agora. Confira sua conexão e tente novamente.',
    });
  }
}
