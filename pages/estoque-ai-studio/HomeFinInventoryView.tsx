import { homefinApiUrl } from '../../services/nativeApi';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { inventoryService } from '../../services/inventory';
import { getFamilySessionToken } from '../../services/familyAuth';
import { InventoryConflictsPanel } from './components/InventoryConflictsPanel';
import type { InventoryProduct } from '../../types/inventory';
import type { Product, AddedItem, StockWorkspace } from './types';
import { toAIStudioProduct, toHomeFinProduct } from './services/homefinAdapter';
import { ListaProdutosModal } from './components/ListaProdutosModal';
import { FavoritosModal } from './components/FavoritosModal';
import { CadastroProdutoModal } from './components/CadastroProdutoModal';
import { AppHeader } from './components/AppHeader';
import { CompartilharEstoqueHomeFinModal } from './components/CompartilharEstoqueHomeFinModal';
import { TerminalPanel } from './components/TerminalPanel';
import { ProductPhotoModal } from './components/ProductPhotoModal';
import { MovimentacaoEstoqueSection } from './components/MovimentacaoEstoqueSection';

export default function HomeFinInventoryView() {
  const familyId = localStorage.getItem('homefin_current_family_id') || '';
  const [products, setProducts] = useState<Product[]>([]);
  const [archivedProducts, setArchivedProducts] = useState<Product[]>([]);
  const [sourceProducts, setSourceProducts] =
    useState<InventoryProduct[]>([]);
  const [addedItems, setAddedItems] = useState<AddedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isListaModalOpen, setIsListaModalOpen] = useState(false);
  const [isFavoritosOpen, setIsFavoritosOpen] = useState(false);
  const [favoriteBusyId, setFavoriteBusyId] = useState<string | null>(null);
  const favoriteBusyRef = useRef(false);

  const [isCadastroOpen, setIsCadastroOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCompartilharOpen, setIsCompartilharOpen] = useState(false);
  const [activePhotoProduct, setActivePhotoProduct] = useState<Product | null>(null);
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);
  const [message, setMessage] = useState('');
  const [shortageOpen, setShortageOpen] = useState(false);
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const [shortageSelected, setShortageSelected] = useState<Record<string,string>>({});
  const [shareQueue, setShareQueue] = useState<{id:string;name:string;text:string;file:File|null;photoError:boolean}[]>([]);
  const [shareIndex, setShareIndex] = useState(0);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNotice, setShareNotice] = useState('');
  const shortages = useMemo(() => sourceProducts.filter(p => !p.archivedAt && (Number(p.quantity) === 0 || Number(p.quantity) < Number(p.minimumQuantity))).sort((a,b)=>a.quantity-b.quantity || a.name.localeCompare(b.name)), [sourceProducts]);
  const suggested = (p: InventoryProduct) => Math.max(p.quantityMode === 'decimal' ? .001 : 1, Math.round((Number(p.minimumQuantity)-Number(p.quantity))*1000)/1000);
  const openShortages = () => {
    setShortageSelected({}); setShareQueue([]); setShareIndex(0); setShareNotice(''); setShortageOpen(true);
  };
  const prepareShortage = async () => {
    if (shareBusy) return;
    const selected = shortages.filter(p => Object.prototype.hasOwnProperty.call(shortageSelected,p.id));
    if (!selected.length) return;
    if (selected.some(p => { const n=Number(shortageSelected[p.id]); return !Number.isFinite(n)||n<=0||Math.abs(n*1000-Math.round(n*1000))>1e-6||(p.quantityMode!=='decimal'&&!Number.isInteger(n)); })) {
      setShareNotice('Revise as quantidades de compra selecionadas.'); return;
    }
    setShareBusy(true); setShareNotice('');
    try {
      const token = await getFamilySessionToken(familyId);
      const queue = [];
      for (const p of selected) {
        const product = products.find(x=>x.id===p.id);
        const unit = p.unit || 'UN';
        const text = [
          '*'+p.name+'*',
          p.measure ? '📏 *Medida:* '+p.measure : '',
          p.supplier ? '🏷️ *Marca / referência:* '+p.supplier : '',
          '📦 *Estoque atual:* '+p.quantity.toLocaleString('pt-BR')+' '+unit,
          '📋 *Estoque mínimo:* '+p.minimumQuantity.toLocaleString('pt-BR')+' '+unit,
          '🛒 *Sugestão de compra:* '+Number(shortageSelected[p.id]).toLocaleString('pt-BR')+' '+unit
        ].filter(Boolean).join('\n');
        let file: File|null = null;
        try {
          let url = product?.fotoUrl;
          if (p.photoStoragePath && token) {
            const response = await fetch(homefinApiUrl('/api/inventory-photo'), {method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'view',familyId,productId:p.id})});
            if(response.ok) url=(await response.json()).photoUrl || url;
          }
          if (url) {
            const response=await fetch(url);
            if(!response.ok) throw Error('Foto indisponível');
            const blob=await response.blob();
            if(!blob.type.startsWith('image/')) throw Error('Imagem inválida');
            const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
            file=new File([blob], 'reposicao-'+(queue.length+1)+'.'+ext,{type:blob.type});
          }
        } catch { /* show missing photo explicitly */ }
        queue.push({id:p.id,name:p.name,text,file,photoError:!file});
      }
      setShareQueue(queue);setShareIndex(0);
    } catch (error) {setShareNotice(error instanceof Error?error.message:'Não foi possível preparar o pedido.');}
    finally {setShareBusy(false);}
  };
  const shareShortage = async () => {
    const item=shareQueue[shareIndex];
    if(!item || shareBusy) return;
    setShareBusy(true);setShareNotice('');
    try {
      if(item.file && navigator.share && navigator.canShare?.({files:[item.file],text:item.text})) {
        await navigator.share({files:[item.file],text:item.text});
        setShareNotice('Compartilhamento concluído no aparelho. Confira a mensagem no WhatsApp e avance para o próximo produto.');
      } else {
        setShareNotice('Use os botões de copiar legenda e baixar foto abaixo para anexar manualmente no WhatsApp.');
      }
    } catch(error) {
      if (!(error instanceof Error && error.name==='AbortError')) setShareNotice('Não foi possível compartilhar. Use a legenda e a foto manualmente.');
    } finally {setShareBusy(false);}
  };


  const workspace = useMemo<StockWorkspace>(() => ({
    id: familyId,
    nome: 'Estoque HomeFin',
    tipo: 'privado',
    ownerFamilyId: familyId,
    ownerFamilyName: 'Família HomeFin',
    membros: [],
    createdAt: new Date(0).toISOString(),
  }), [familyId]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        if (!familyId || familyId === 'v1') {
          throw new Error('Entre na sua família para acessar o Estoque.');
        }

        const result = await inventoryService.load(familyId);

        if (!cancelled) {
          setSourceProducts(result.data.products);
          setProducts(result.data.products.filter(p => !p.archivedAt).map(toAIStudioProduct));
          setArchivedProducts(result.data.products.filter(p => Boolean(p.archivedAt)).map(toAIStudioProduct));
          setMessage(result.error || '');
        }
      } catch (error) {
        if (!cancelled) {
          setMessage(error instanceof Error
            ? error.message
            : 'Não foi possível carregar o Estoque.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [familyId]);

  // Recupera fotos privadas por URLs temporárias.
  useEffect(() => {
    if (!familyId || familyId === 'v1') return;

    const photoProducts = sourceProducts.filter(
      product => Boolean(product.photoStoragePath)
    );

    if (!photoProducts.length) return;

    let cancelled = false;

    async function loadPhotos() {
      const token = await getFamilySessionToken(familyId);

      if (!token) return;

      const results = await Promise.allSettled(
        photoProducts.map(async product => {
          const response = await fetch(homefinApiUrl('/api/inventory-photo'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              action: 'view',
              familyId,
              productId: product.id,
            }),
          });

          if (!response.ok) {
            throw new Error('Falha ao carregar foto.');
          }

          const data = await response.json();

          return {
            id: product.id,
            photoUrl: data.photoUrl as string | null,
          };
        })
      );

      if (cancelled) return;

      const photos = new Map<string, string>();

      for (const result of results) {
        if (
          result.status === 'fulfilled' &&
          result.value.photoUrl
        ) {
          photos.set(result.value.id, result.value.photoUrl);
        }
      }

      setProducts(current => current.map(product => ({
        ...product,
        fotoUrl: photos.get(product.id) || product.fotoUrl,
      })));
    }

    void loadPhotos();

    return () => {
      cancelled = true;
    };
  }, [familyId, sourceProducts]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'F11') return;
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      event.preventDefault();
      setIsFavoritosOpen(true);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleFavorite = async (product: Product) => {
    if (favoriteBusyRef.current || processingRef.current) return;

    const source = sourceProducts.find(item => item.id === product.id);
    if (!source) {
      setMessage('Produto não encontrado no estoque autorizado.');
      return;
    }

    favoriteBusyRef.current = true;
    setFavoriteBusyId(product.id);

    try {
      const updated = await inventoryService.setFavorite(
        familyId,
        source.id,
        !Boolean(source.favorite),
        source.updatedAt
      );

      setSourceProducts(current =>
        current.map(item => item.id === updated.id ? updated : item)
      );

      setProducts(current =>
        current.map(item => item.id === updated.id
          ? {
              ...item,
              favorito: Boolean(updated.favorite),
            }
          : item
        )
      );

      setMessage(
        updated.favorite
          ? 'Produto adicionado aos favoritos.'
          : 'Produto removido dos favoritos.'
      );
    } catch (error) {
      setMessage(error instanceof Error
        ? error.message
        : 'Não foi possível atualizar o favorito.');
    } finally {
      favoriteBusyRef.current = false;
      setFavoriteBusyId(null);
    }
  };

  const addToQueue = (params: {
    product: Product;
    quantity: number;
    price: number;
    tipoPreco: 'varejo' | 'atacado';
    desconto: number;
    tipoDesconto: 'valor' | 'porcentagem';
    valorTotal: number;
  }) => {
    const { product, quantity, price, tipoPreco,
      desconto, tipoDesconto, valorTotal } = params;

    if (processingRef.current) return;

    const source = sourceProducts.find(p => p.id === product.id);

    if (!source) {
      setMessage('Produto não encontrado no estoque autorizado.');
      return;
    }

    const scaled = Math.round(quantity * 1000);

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      Math.abs(quantity * 1000 - scaled) > 0.000001 ||
      (source.quantityMode !== 'decimal' && !Number.isInteger(quantity))
    ) {
      setMessage('Quantidade inválida para a unidade deste produto.');
      return;
    }

    const alreadyQueued = addedItems
      .filter(item => item.productId === product.id)
      .reduce((sum, item) => sum + item.qtdAdicionado, 0);

    if (Math.round((alreadyQueued + quantity) * 1000) >
        Math.round(source.quantity * 1000)) {
      setMessage('Quantidade superior ao saldo disponível.');
      return;
    }

    setMessage('');
    setAddedItems(prev => [...prev, {
      id: crypto.randomUUID(),
      productId: product.id,
      codigoInterno: product.codigoInterno,
      codigoBarras: product.codigoBarras,
      descricao: product.descricao,
      medida: product.medida,
      marcaRefer: product.marcaRefer,
      unidade: product.unidade,
      estoqueAtual: product.estoqueAtual,
      qtdAdicionado: quantity,
      tipoPreco,
      precoUnitario: price,
      desconto,
      tipoDesconto,
      valorTotal,
      fotoUrl: product.fotoUrl,
    }]);
  };

  const confirmBaixaAll = async () => {
    if (processingRef.current) return;

    if (!addedItems.length) {
      setMessage('Adicione pelo menos um produto à conferência.');
      return;
    }

    const aggregated = new Map<string, number>();

    for (const item of addedItems) {
      const current = aggregated.get(item.productId) || 0;
      aggregated.set(
        item.productId,
        Math.round((current + item.qtdAdicionado) * 1000) / 1000
      );
    }

    const items = Array.from(aggregated, ([productId, quantity]) => ({
      productId,
      quantity,
    }));

    for (const item of items) {
      const source = sourceProducts.find(p => p.id === item.productId);
      const scaled = Math.round(item.quantity * 1000);

      if (
        !source ||
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        Math.abs(item.quantity * 1000 - scaled) > 0.000001 ||
        (source.quantityMode !== 'decimal' &&
          !Number.isInteger(item.quantity)) ||
        scaled > Math.round(source.quantity * 1000)
      ) {
        setMessage('Revise as quantidades da fila antes de confirmar.');
        return;
      }
    }

    if (items.length > 100) {
      setMessage('A baixa permite até 100 produtos diferentes por operação.');
      return;
    }

    const confirmed = window.confirm(
      `Confirmar a baixa de ${items.length} produto(s) do estoque?`
    );

    if (!confirmed) return;

    processingRef.current = true;
    setProcessing(true);
    setMessage('');

    try {
      await inventoryService.moveBatch(
        familyId,
        items,
        'Baixa confirmada pela conferência AI Studio'
      );

      const result = await inventoryService.load(familyId);

      setSourceProducts(result.data.products);
      setProducts(result.data.products.filter(p => !p.archivedAt).map(toAIStudioProduct));
          setArchivedProducts(result.data.products.filter(p => Boolean(p.archivedAt)).map(toAIStudioProduct));

      setAddedItems([]);
      setMessage('Baixa realizada com sucesso.');
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível confirmar a baixa.'
      );
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  const addProductFromTable = (product: Product) => {
    addToQueue({
      product,
      quantity: 1,
      price: product.precoVarejo,
      tipoPreco: 'varejo',
      desconto: 0,
      tipoDesconto: 'valor',
      valorTotal: product.precoVarejo,
    });
  };

  const blocked = () => {
    setMessage('Movimentações temporariamente bloqueadas durante a integração.');
  };

  const movementSection = (
    <MovimentacaoEstoqueSection
      products={products}
      addedItems={addedItems}
      onRemoveItem={id => {
        if (processingRef.current) return;
        setAddedItems(prev => prev.filter(item => item.id !== id));
      }}
      onUpdateItemQuantity={(id, quantity) => {
        if (processingRef.current) return;

        const selected = addedItems.find(item => item.id === id);
        if (!selected) return;

        const source = sourceProducts.find(
          p => p.id === selected.productId
        );
        if (!source) return;

        const others = addedItems
          .filter(item =>
            item.id !== id &&
            item.productId === selected.productId
          )
          .reduce((sum, item) => sum + item.qtdAdicionado, 0);

        const scaled = Math.round(quantity * 1000);

        if (
          !Number.isFinite(quantity) ||
          quantity <= 0 ||
          Math.abs(quantity * 1000 - scaled) > 0.000001 ||
          (source.quantityMode !== 'decimal' &&
            !Number.isInteger(quantity)) ||
          Math.round((others + quantity) * 1000) >
            Math.round(source.quantity * 1000)
        ) {
          setMessage('Quantidade inválida ou saldo insuficiente.');
          return;
        }

        setMessage('');
        setAddedItems(prev => prev.map(item =>
          item.id === id
            ? {
                ...item,
                qtdAdicionado: quantity,
                valorTotal: Math.max(
                  0,
                  quantity * item.precoUnitario -
                    (item.tipoDesconto === 'porcentagem'
                      ? quantity * item.precoUnitario *
                        item.desconto / 100
                      : item.desconto)
                )
              }
            : item
        ));
      }}
      onClearAddedItems={() => {
        if (!processingRef.current) setAddedItems([]);
      }}
      onConfirmBaixaAll={confirmBaixaAll}
      onConfirmEntradaAll={blocked}
      onQuickBaixa={blocked}
      onQuickEntrada={blocked}
      onOpenPhoto={setActivePhotoProduct}
      onOpenCadastro={() => { setEditingProduct(null); setIsCadastroOpen(true); }}
      onOpenListaProdutos={blocked}
      onOpenHistorico={blocked}
      onOpenEstoqueCritico={openShortages}
    />
  );

  if (loading) {
    return <div className="p-6">Carregando estoque...</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#cfd6dc] text-slate-900">
      <AppHeader
        onOpenListaProdutos={() => setIsListaModalOpen(true)}
        onOpenCadastro={() => { setEditingProduct(null); setIsCadastroOpen(true); }}
        onOpenFavoritos={() => setIsFavoritosOpen(true)}
        onOpenHistorico={blocked}
        onOpenGerenciarEstoques={() => setIsCompartilharOpen(true)}
        totalProductsCount={products.length}
        shortageCount={shortages.length}
        onOpenShortages={openShortages}
        onOpenConflicts={()=>setConflictsOpen(true)}
        workspaces={[workspace]}
        activeWorkspace={workspace}
        onSelectWorkspace={blocked}
      />

      {shortageOpen && <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] bg-black/70 flex flex-col items-center justify-center p-3" style={{paddingTop:'max(12px,env(safe-area-inset-top))',paddingBottom:'max(12px,env(safe-area-inset-bottom))'}}>
        <section className="w-full max-w-2xl max-h-full flex flex-col rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white overflow-hidden shadow-2xl">
          <header className="flex items-center justify-between gap-3 p-4 border-b dark:border-slate-700">
            <div><h2 className="text-lg font-bold">Produtos em falta</h2><p className="text-xs text-slate-500 dark:text-slate-300">Reposição de estoque • {shortages.length} produtos</p></div>
            <button disabled={shareBusy} onClick={()=>setShortageOpen(false)} className="p-2 rounded-lg border dark:border-slate-600" aria-label="Fechar">✕</button>
          </header>
          <div className="overflow-y-auto min-h-0 p-4 space-y-3">
            {!shareQueue.length ? <>
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <button onClick={()=>setShortageSelected(Object.fromEntries(shortages.map(p=>[p.id,String(suggested(p))])))} disabled={shareBusy} className="text-blue-700 dark:text-blue-300 font-semibold text-sm">Selecionar todos</button>
                <button onClick={()=>setShortageSelected({})} disabled={shareBusy} className="text-sm underline">Limpar seleção</button>
              </div>
              {!shortages.length && <p className="py-8 text-center">Nenhum produto em falta.</p>}
              {shortages.map(p=>{
                const selected=Object.prototype.hasOwnProperty.call(shortageSelected,p.id);
                const photo=products.find(x=>x.id===p.id)?.fotoUrl;
                return <div key={p.id} className="rounded-xl border dark:border-slate-700 p-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" checked={selected} disabled={shareBusy} onChange={e=>setShortageSelected(prev=>{const next={...prev};if(e.target.checked)next[p.id]=String(suggested(p));else delete next[p.id];return next;})} className="mt-2 w-5 h-5 shrink-0"/>
                    {photo?<img src={photo} alt="" className="w-16 h-16 rounded-lg object-contain bg-slate-100"/>:<div className="w-16 h-16 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs">Sem foto</div>}
                    <div className="min-w-0 flex-1"><p className="font-bold text-sm break-words">{p.name}</p><p className="text-xs">{p.measure} {p.supplier}</p><p className="text-sm text-rose-700 dark:text-rose-300 font-semibold">Estoque: {p.quantity} • Mínimo: {p.minimumQuantity}</p></div>
                  </label>
                  {selected&&<label className="flex items-center justify-between gap-2 mt-3 text-sm">Sugestão de compra<input type="number" min={p.quantityMode==='decimal'?.001:1} step={p.quantityMode==='decimal'?.001:1} value={shortageSelected[p.id]} disabled={shareBusy} onChange={e=>setShortageSelected(prev=>({...prev,[p.id]:e.target.value}))} className="w-28 p-2 border rounded-lg dark:bg-slate-800 dark:border-slate-600"/></label>}
                </div>;
              })}
            </> : shareIndex<shareQueue.length ? <>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Produto {shareIndex+1} de {shareQueue.length}</p>
              <p className="text-sm">Compartilhe cada produto separadamente com o fornecedor. Escolha WhatsApp na janela do aparelho.</p>
              {shareQueue[shareIndex].photoError&&<p className="text-sm text-amber-700 dark:text-amber-300">Foto não cadastrada ou indisponível. Confira antes de enviar somente o texto.</p>}
              <pre className="whitespace-pre-wrap break-words font-sans text-sm bg-emerald-50 dark:bg-slate-800 p-4 rounded-xl">{shareQueue[shareIndex].text}</pre>
              <div className="flex flex-wrap gap-2">
                <button onClick={async()=>{try{await navigator.clipboard.writeText(shareQueue[shareIndex].text);setShareNotice('Legenda copiada.');}catch{setShareNotice('Selecione e copie a legenda manualmente.');}}} className="border rounded-lg px-3 py-2 text-sm">Copiar legenda</button>
                {shareQueue[shareIndex].file&&<button onClick={()=>{const file=shareQueue[shareIndex].file!;const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}} className="border rounded-lg px-3 py-2 text-sm">Baixar foto</button>}
                <a href={'https://wa.me/?text='+encodeURIComponent(shareQueue[shareIndex].text)} target="_blank" rel="noopener noreferrer" className="border rounded-lg px-3 py-2 text-sm">Abrir WhatsApp (texto)</a>
              </div>
            </> : <p className="text-center py-8 font-semibold">Fila de reposição finalizada. Confira os envios no WhatsApp.</p>}
            {shareNotice&&<p role="status" className="text-sm p-3 bg-blue-50 dark:bg-slate-800 rounded-xl">{shareNotice}</p>}
          </div>
          <footer className="p-4 border-t dark:border-slate-700 flex flex-wrap gap-2">
            {!shareQueue.length?<button disabled={shareBusy||!Object.keys(shortageSelected).length} onClick={()=>void prepareShortage()} className="flex-1 bg-emerald-700 text-white rounded-xl py-3 font-bold disabled:opacity-50">{shareBusy?'Preparando fotos...':'Enviar selecionados ('+Object.keys(shortageSelected).length+')'}</button>:shareIndex<shareQueue.length?<><button disabled={shareBusy||!shareQueue[shareIndex].file} onClick={()=>void shareShortage()} className="flex-1 bg-emerald-700 text-white rounded-xl py-3 px-3 font-bold disabled:opacity-50">Compartilhar foto + texto</button><button disabled={shareBusy} onClick={()=>{setShareIndex(i=>i+1);setShareNotice('');}} className="border rounded-xl px-4 py-3 font-semibold">Próximo</button></>:<button onClick={()=>setShortageOpen(false)} className="flex-1 bg-emerald-700 text-white rounded-xl py-3 font-bold">Concluir</button>}
          </footer>
        </section>
      </div>}

      {message && (
        <div className="bg-amber-100 border-b border-amber-300
                        text-amber-900 px-4 py-3 text-sm">
          {message}
        </div>
      )}

      {conflictsOpen && <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-3" style={{paddingTop:'calc(env(safe-area-inset-top, 0px) + 12px)',paddingBottom:'calc(env(safe-area-inset-bottom, 0px) + 12px)'}}>
        <section role="dialog" aria-modal="true" aria-label="Conflitos de sincronização" className="w-full max-w-4xl max-h-full overflow-y-auto rounded-xl bg-white text-slate-900 shadow-xl p-3">
          <div className="flex justify-between items-center px-2"><strong>Sincronização do estoque</strong><button type="button" onClick={()=>setConflictsOpen(false)} className="p-2 rounded border" aria-label="Fechar">✕</button></div>
          <InventoryConflictsPanel
        familyId={familyId}
        onResolved={async () => {
          const result = await inventoryService.load(familyId);

          setSourceProducts(result.data.products);
          setProducts(result.data.products.filter(p => !p.archivedAt).map(toAIStudioProduct));
          setArchivedProducts(result.data.products.filter(p => Boolean(p.archivedAt)).map(toAIStudioProduct));

          setMessage(
            result.error ||
            'Estoque atualizado após a resolução do conflito.'
          );
        }}
      />
        </section>
      </div>}

      <main className="flex-1 min-w-0 max-w-[1720px] w-full mx-auto
                       p-2 sm:p-4 grid grid-cols-1 lg:grid-cols-12
                       gap-3 sm:gap-4 items-start">
        <div className="min-w-0 w-full max-w-full lg:col-span-5 xl:col-span-4 lg:sticky lg:top-3">
          <TerminalPanel
            products={products}
            onOpenListaProdutos={() => setIsListaModalOpen(true)}
            onOpenFavoritos={() => setIsFavoritosOpen(true)}
            onOpenPhoto={setActivePhotoProduct}
            onAddItemToQueue={addToQueue}
            onQuickBaixa={blocked}
            onQuickEntrada={blocked}
            mobileSlot={movementSection}
          />
        </div>

        <div className="hidden min-w-0 lg:flex lg:col-span-7
                        xl:col-span-8 flex-col space-y-3">
          {movementSection}
        </div>
      </main>

      {isCadastroOpen && (
        <CadastroProdutoModal
          onClose={() => { setIsCadastroOpen(false); setEditingProduct(null); }}
          productToEdit={editingProduct}
          familyId={familyId}
          existingProducts={products}
          onSaveProduct={async (product) => {
            if (!familyId || familyId === 'v1') {
              throw new Error('Entre na sua família para salvar produtos.');
            }

            if (processingRef.current) {
              throw new Error('Aguarde a movimentação em andamento.');
            }

            const previous = sourceProducts.find(
              item => item.id === product.id
            );

            if (editingProduct && !previous) {
              throw new Error('Produto não encontrado. Atualize a lista antes de editar.');
            }
            if (previous && !navigator.onLine) {
              throw new Error('A edição exige conexão para verificar alterações de outros aparelhos.');
            }
            const homefinProduct = toHomeFinProduct(product, previous);

            const result = await inventoryService.saveProduct(
              familyId,
              homefinProduct
            );

            setSourceProducts(result.data.products);
            setProducts(result.data.products.filter(p => !p.archivedAt).map(toAIStudioProduct));
          setArchivedProducts(result.data.products.filter(p => Boolean(p.archivedAt)).map(toAIStudioProduct));

            if (!result.synced) {
              setMessage(
                result.error ||
                'Produto salvo localmente e aguardando sincronização.'
              );
            }

            const photoMatch = product.fotoUrl.match(
              /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/
            );

            if (photoMatch) {
              if (!result.synced) {
                setMessage(
                  'Produto salvo localmente. A foto precisa de conexão ' +
                  'e ainda não foi enviada.'
                );
              } else {
                const ownerFamilyId = localStorage.getItem(
                  `homefin_inventory_owner_${familyId}`
                ) || familyId;

                const token = await getFamilySessionToken(familyId);

                if (!token) {
                  throw new Error(
                    'Produto salvo, mas a sessão expirou antes do envio da foto.'
                  );
                }

                const photoResponse = await fetch(homefinApiUrl('/api/inventory-photo'), {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                  },
                  body: JSON.stringify({
                    action: 'upload',
                    familyId,
                    productId: homefinProduct.id,
                    expectedOwnerFamilyId: ownerFamilyId,
                    imageBase64: photoMatch[1],
                  }),
                });

                const photoResult = await photoResponse.json();

                if (!photoResponse.ok) {
                  throw new Error(
                    'Produto salvo, mas a foto não foi enviada: ' +
                    (photoResult.error || 'Erro desconhecido.')
                  );
                }

              }
            }
          }}
          nextCodigoInterno={String(products.length + 1).padStart(6, '0')}
        />
      )}

      {isCompartilharOpen && (
        <CompartilharEstoqueHomeFinModal
          familyId={familyId}
          onClose={() => setIsCompartilharOpen(false)}
          onChanged={async () => {
            const result = await inventoryService.load(familyId);
            setSourceProducts(result.data.products);
            setProducts(result.data.products.filter(p => !p.archivedAt).map(toAIStudioProduct));
          setArchivedProducts(result.data.products.filter(p => Boolean(p.archivedAt)).map(toAIStudioProduct));
            if (result.error) setMessage(result.error);
          }}
        />
      )}

      <ProductPhotoModal
        product={activePhotoProduct && (
          products.find(p => p.id === activePhotoProduct.id) || activePhotoProduct
        )}
        onClose={() => setActivePhotoProduct(null)}
      />

      <FavoritosModal
        isOpen={isFavoritosOpen}
        onClose={() => setIsFavoritosOpen(false)}
        products={products}
        onSelectProduct={product => {
          addProductFromTable(product);
        }}
        onOpenPhoto={setActivePhotoProduct}
      />

      <ListaProdutosModal
        isOpen={isListaModalOpen}
        onClose={() => setIsListaModalOpen(false)}
        products={products}
        archivedProducts={archivedProducts}
        addedItems={addedItems}
        onAddItem={addProductFromTable}
        onRemoveItem={id => {
          if (processingRef.current) return;
          setAddedItems(prev => prev.filter(item => item.id !== id));
        }}
        onUpdateItemQuantity={(id, quantity) => {
          if (processingRef.current) return;
          setMessage(
            'Altere a quantidade pela fila principal de conferência.'
          );
        }}
        onConfirmBaixaAll={confirmBaixaAll}
        onConfirmEntradaAll={blocked}
        onOpenPhoto={setActivePhotoProduct}
        onEditProduct={product => {
          if (processingRef.current) return;
          setIsListaModalOpen(false);
          setEditingProduct(product);
          setIsCadastroOpen(true);
        }}
        onToggleFavorite={toggleFavorite}
        onArchiveAction={async (product, action) => {
          if (processingRef.current) return;
          const source = sourceProducts.find(item => item.id === product.id);
          if (!source) { setMessage('Produto não encontrado. Atualize o Estoque.'); return; }
          const verb = action === 'archive' ? 'arquivar' : action === 'restore' ? 'restaurar' : 'excluir definitivamente';
          if (!window.confirm(`Deseja ${verb} o produto "${source.name}"?`)) return;
          processingRef.current = true;
          setProcessing(true);
          try {
            if (action === 'delete') await inventoryService.deleteConfirmed(familyId, source);
            else await inventoryService.setArchived(familyId, source, action === 'archive');
            if (action === 'delete') {
              // A exclusão já foi confirmada pelo servidor.
              // Remove imediatamente o produto das listas visíveis.
              setSourceProducts(current =>
                current.filter(item => item.id !== source.id)
              );
              setProducts(current =>
                current.filter(item => item.id !== source.id)
              );
              setArchivedProducts(current =>
                current.filter(item => item.id !== source.id)
              );
              setAddedItems(current =>
                current.filter(item => item.productId !== source.id)
              );
              setMessage('Produto excluído definitivamente.');
            } else {
              const refreshed = await inventoryService.load(familyId);
              setSourceProducts(refreshed.data.products);
              setProducts(refreshed.data.products.filter(p => !p.archivedAt).map(toAIStudioProduct));
              setArchivedProducts(refreshed.data.products.filter(p => Boolean(p.archivedAt)).map(toAIStudioProduct));
              setAddedItems(current => current.filter(item => item.productId !== source.id));
              setMessage(refreshed.error || `Produto atualizado: ${verb}.`);
            }
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Falha na operação.');
          } finally {
            processingRef.current = false;
            setProcessing(false);
          }
        }}
        onQuickBaixaItem={blocked}
        onQuickEntradaItem={blocked}
      />

    </div>
  );
}
