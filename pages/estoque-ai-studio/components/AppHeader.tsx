import React from 'react';
import { PackagePlus, History, Star, Table, Users, Lock, Share2, Menu, X, AlertTriangle, RefreshCw, BookOpen } from 'lucide-react';
import { StockWorkspace } from '../types';

interface AppHeaderProps {
  onOpenListaProdutos: () => void;
  onOpenCadastro: () => void;
  onOpenFavoritos: () => void;
  onOpenHistorico: () => void;
  onOpenGerenciarEstoques: () => void;
  totalProductsCount: number;
  shortageCount: number;
  onOpenShortages: () => void;
  onOpenConflicts: () => void;
  workspaces: StockWorkspace[];
  activeWorkspace: StockWorkspace;
  onSelectWorkspace: (estoqueId: string) => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  onOpenListaProdutos,
  onOpenCadastro,
  onOpenFavoritos,
  onOpenHistorico,
  onOpenGerenciarEstoques,
  totalProductsCount,
  shortageCount,
  onOpenShortages,
  onOpenConflicts,
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
}) => {
  const isShared = activeWorkspace?.tipo === 'compartilhado';

  const [open, setOpen] = React.useState(false);
  const act = (fn:()=>void) => {setOpen(false);fn();};
  return (
    <header className="bg-[#003816] text-white border-b border-emerald-900 relative">
      <div className="max-w-[1700px] mx-auto px-2 py-1.5 flex items-center justify-between gap-1.5">
        <div className="min-w-0">
          <h1 className="font-bold text-xs sm:text-lg leading-tight">CONTROLE DE ESTOQUE</h1>
          <p className="text-[11px] text-emerald-200 truncate">{totalProductsCount} itens • {isShared ? 'Compartilhado' : 'Privado'}</p>
        </div>
        <div className="shrink-0 flex items-center gap-1.5">
          <button type="button" onClick={()=>window.dispatchEvent(new Event('homefin-open-page-help'))} className="flex items-center gap-1 rounded-lg border border-emerald-500/50 px-2 py-2 text-[11px] sm:text-xs font-bold" aria-label="Como usar"><BookOpen size={14}/> Como usar</button>
          <button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} className="flex items-center gap-1 rounded-lg border border-emerald-500/50 px-2 py-2 text-[11px] sm:text-xs font-bold"><Menu size={15}/> Opções</button>
        </div>
      </div>
      {open && <div className="fixed inset-0 z-[85] bg-black/50 flex items-start justify-center p-3" style={{paddingTop:'calc(env(safe-area-inset-top, 0px) + 16px)'}} onClick={()=>setOpen(false)}>
        <section role="dialog" aria-modal="true" aria-label="Opções do estoque" onClick={e=>e.stopPropagation()} className="w-full max-w-md max-h-[80dvh] overflow-y-auto rounded-2xl bg-[#003816] text-white shadow-xl p-4 space-y-2">
          <div className="flex items-center justify-between mb-3"><h2 className="font-bold">Opções do estoque</h2><button onClick={()=>setOpen(false)} aria-label="Fechar" className="p-2"><X size={20}/></button></div>
          {[[Table,'Estoque completo (F12)',onOpenListaProdutos],[PackagePlus,'Cadastrar produto',onOpenCadastro],[Star,'Favoritos (F11)',onOpenFavoritos],[History,'Histórico',onOpenHistorico],[AlertTriangle,'Produtos em falta ('+shortageCount+')',onOpenShortages],[RefreshCw,'Conflitos de sincronização',onOpenConflicts],[Share2,'Compartilhar / criar estoque',onOpenGerenciarEstoques]].map(([Icon,label,fn])=>{
            const ActionIcon=Icon as typeof Table;
            return <button key={String(label)} type="button" onClick={()=>act(fn as ()=>void)} className="w-full flex items-center gap-3 text-left rounded-lg border border-emerald-700 bg-emerald-900/40 px-3 py-3 text-sm font-semibold"><ActionIcon size={18}/>{String(label)}</button>;
          })}
          <p className="text-xs text-emerald-200 pt-2">Estoque ativo: {activeWorkspace?.nome}</p>
          {workspaces.map(ws=><button key={ws.id} type="button" disabled={ws.id===activeWorkspace?.id} onClick={()=>act(()=>onSelectWorkspace(ws.id))} className="w-full flex items-center gap-2 text-left p-3 rounded-lg border border-emerald-700 disabled:opacity-60"><Lock size={15}/>{ws.nome}</button>)}
        </section>
      </div>}
    </header>
  );
};
