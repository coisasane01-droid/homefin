import React,{useState} from 'react';
import {homefinApiUrl} from '../services/nativeApi';
type Account={id:string;display_name:string;enabled:boolean;premium_until:string|null};
type Device={id:string;name:string;revoked_at:string|null};
async function api(action:string,extra:object={}){
 const response=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessionStorage.getItem('homefin_admin_session_token')},body:JSON.stringify({action:'sos-independent-admin-'+action,...extra}),signal:AbortSignal.timeout(15000)});
 const data=await response.json();if(!response.ok||!data.success)throw Error(data.error||'Operação não confirmada.');return data;
}
export default function IndependentSosAdmin(){
 const [accounts,setAccounts]=useState<Account[]>([]),[name,setName]=useState(''),[selected,setSelected]=useState(''),[devices,setDevices]=useState<Device[]>([]),[code,setCode]=useState(''),[expires,setExpires]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setStatus('');try{await fn();}catch(e){setStatus(e instanceof Error?e.message:'Falha na operação.');}finally{setBusy(false);}};
 const refresh=async()=>{const d=await api('list');setAccounts(d.accounts);};
 const loadDevices=async(id:string)=>{const d=await api('devices',{accountId:id});setDevices(d.devices);};
 const create=()=>run(async()=>{if(!name.trim()||!window.confirm('Criar usuário SOS independente?'))return;const d=await api('create',{name:name.trim(),confirmed:true});setName('');setCode('');setDevices([]);setSelected(d.account.id);setAccounts(old=>[d.account,...old]);setStatus('Usuário criado. Gere um código para ativar o aparelho.');});
 return <section className="my-4 rounded-2xl border border-red-300 bg-white p-4 text-slate-900 space-y-4">
 <div><h3 className="text-xl font-bold text-red-800">SOS Independente</h3><p className="text-sm">Motoristas e profissionais, sem cadastro de família ou acesso financeiro.</p></div>
 <div className="flex flex-wrap gap-2"><input className="flex-1 min-w-0 rounded-lg border p-3" value={name} maxLength={120} disabled={busy} onChange={e=>setName(e.target.value)} placeholder="Nome do usuário"/><button type="button" disabled={busy||!name.trim()} onClick={()=>void create()} className="rounded-lg bg-red-700 text-white px-4 py-3 disabled:opacity-50">Cadastrar</button></div>
 <button type="button" disabled={busy} onClick={()=>void run(refresh)} className="rounded-lg border px-4 py-2 disabled:opacity-50">Consultar usuários</button>
 <select className="w-full rounded-lg border p-3" disabled={busy} value={selected} onChange={e=>{setSelected(e.target.value);setCode('');setDevices([]);setStatus('');}}><option value="">Selecione um usuário independente</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.display_name}{a.enabled?'':' (inativo)'}</option>)}</select>
 {selected&&<><div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!accounts.find(a=>a.id===selected)?.enabled} onClick={()=>void run(async()=>{if(!window.confirm('Autorizar novo aparelho deste usuário?'))return;setCode('');const d=await api('issue',{accountId:selected,confirmed:true});setCode(d.code);setExpires(d.expiresAt);})} className="rounded-lg bg-red-700 text-white px-4 py-2 disabled:opacity-50">Gerar código SOS</button><button type="button" disabled={busy} onClick={()=>void run(()=>loadDevices(selected))} className="rounded-lg border px-4 py-2">Consultar aparelhos</button></div>
 {code&&<div className="rounded-lg bg-red-50 p-3"><p className="text-sm">Código de uso único. Válido até {new Date(expires).toLocaleString('pt-BR')}.</p><code className="block break-all font-bold select-all">{code}</code><div className="flex gap-3"><button type="button" onClick={()=>void navigator.clipboard.writeText(code).then(()=>setStatus('Código copiado.')).catch(()=>setStatus('Selecione e copie o código manualmente.'))}>Copiar</button><button type="button" onClick={()=>setCode('')}>Ocultar</button></div></div>}
 {devices.map(d=><div key={d.id} className="flex items-center justify-between gap-2 border rounded-lg p-3"><span>{d.name} — {d.revoked_at?'Revogado':'Autorizado'}</span>{!d.revoked_at&&<button type="button" disabled={busy} className="text-red-700 font-semibold" onClick={()=>void run(async()=>{if(!window.confirm('Revogar este aparelho?'))return;await api('revoke',{accountId:selected,deviceId:d.id,confirmed:true});await loadDevices(selected);})}>Revogar</button>}</div>)}</>}
 <p role="status" className="text-sm">{busy?'Processando…':status}</p><p className="text-xs text-slate-500">Ativação no aplicativo e pagamentos Pix ainda em desenvolvimento.</p>
 </section>;
}
