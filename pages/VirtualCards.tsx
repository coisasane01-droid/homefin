import React,{useEffect,useState} from 'react';
import {useParams} from 'react-router-dom';
import {getFamilySessionToken} from '../services/familyAuth';
import {homefinApiUrl} from '../services/nativeApi';
type LinkItem={title:string;description:string;url:string};
type Profile={name:string;role:string;company:string;city:string;bio:string;phone:string;whatsapp:string;email:string;address:string;photo:string;logo:string;cover:string;accent:string;background:string;foreground:string;font:string;links:LinkItem[]};
type Card={id?:string;slug:string;published:boolean;profile:Profile};
const blank=():Card=>({slug:'',published:false,profile:{name:'',role:'',company:'',city:'',bio:'',phone:'',whatsapp:'',email:'',address:'',photo:'',logo:'',cover:'',accent:'#38bdf8',background:'#081426',foreground:'#ffffff',font:'modern',links:[]}});
const publicUrl=(slug:string)=>'https://homefinapp.vercel.app/c/'+slug;
const digits=(s:string)=>s.replace(/[^0-9+]/g,'');
const field='w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-3 dark:bg-slate-800 dark:text-white dark:border-slate-600';
const btn='rounded-xl bg-primary-600 text-white px-4 py-3 font-semibold disabled:opacity-50';
async function request(body:Record<string,unknown>,auth=false){
 const familyId=localStorage.getItem('homefin_current_family_id')||'';
 const token=auth?await getFamilySessionToken(familyId):null;
 const r=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({...body,...(auth?{familyId}:{})})});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Falha na comunicação.');return d;
}
function downloadContact(p:Profile){
 const esc=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
 const text=['BEGIN:VCARD','VERSION:3.0','FN:'+esc(p.name),'N:'+esc(p.name)+';;;;','ORG:'+esc(p.company),'TITLE:'+esc(p.role),'TEL;TYPE=CELL:'+esc(p.phone||p.whatsapp),'EMAIL:'+esc(p.email),'ADR;TYPE=WORK:;;'+esc(p.address)+';;;;','END:VCARD'].join('\r\n');
 const url=URL.createObjectURL(new Blob([text],{type:'text/vcard;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='contato.vcf';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function CardView({card,preview=false}:{card:Card;preview?:boolean}){
 const p=card.profile;const [notice,setNotice]=useState('');
 const action='block text-center rounded-xl border px-3 py-3 font-semibold break-words';
 const style={borderColor:p.accent+'80',color:p.foreground};
 const share=async()=>{try{if(navigator.share)await navigator.share({title:p.name,url:publicUrl(card.slug)});else{await navigator.clipboard.writeText(publicUrl(card.slug));setNotice('Link copiado.');}}catch{}};
 return <div className="rounded-3xl overflow-hidden w-full max-w-lg mx-auto shadow-xl" style={{background:p.background,color:p.foreground,fontFamily:p.font==='classic'?'Georgia,serif':p.font==='rounded'?'system-ui,sans-serif':'Arial,sans-serif'}}>
 {p.cover&&<img src={p.cover} className="w-full h-32 object-cover" alt="Capa"/>}
 <div className="p-5 sm:p-8 space-y-4 text-center">
 {p.logo&&<img src={p.logo} alt="Logo" className="max-w-[150px] max-h-16 object-contain mx-auto"/>}
 {p.photo?<img src={p.photo} alt="" className="w-28 h-28 rounded-full object-cover mx-auto border-2" style={{borderColor:p.accent}}/>:<div className="w-24 h-24 rounded-full mx-auto flex items-center justify-center text-3xl font-bold" style={{background:p.accent+'30'}}>{p.name.charAt(0)||'?'}</div>}
 <h1 className="text-3xl font-bold break-words">{p.name||'Seu nome'}</h1><p style={{color:p.accent}} className="font-semibold">{p.role}</p><p className="text-sm opacity-80">{[p.company,p.city].filter(Boolean).join(' • ')}</p><p className="whitespace-pre-wrap opacity-90 break-words">{p.bio}</p>
 {p.whatsapp&&<a className={action} style={{background:'#15803d',color:'#fff',borderColor:'#15803d'}} href={'https://wa.me/'+digits(p.whatsapp).replace('+','')} target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a>}
 <button className={action+' w-full'} style={style} onClick={()=>downloadContact(p)}>Salvar meu contato</button>
 <div className="grid grid-cols-2 gap-2">{p.phone&&<a className={action} style={style} href={'tel:'+digits(p.phone)}>Ligar</a>}{p.email&&<a className={action} style={style} href={'mailto:'+encodeURIComponent(p.email)}>E-mail</a>}{p.address&&<a className={action} style={style} href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.address)} target="_blank" rel="noopener noreferrer">Localização</a>}{!preview&&<button className={action} style={style} onClick={share}>Compartilhar</button>}</div>
 {p.links.map((l,i)=>/^https?:\/\//i.test(l.url)&&<a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl border p-4 text-left break-words" style={style}><strong>{l.title} ↗</strong><p className="text-sm opacity-80">{l.description}</p></a>)}
 {notice&&<p>{notice}</p>}<p className="text-xs opacity-60">Criado com HomeFin</p></div></div>;
}
export function PublicVirtualCard({slugOverride}:{slugOverride?:string}={}){const params=useParams();const slug=slugOverride||params.slug;const [card,setCard]=useState<Card|null>(null);const [error,setError]=useState('');useEffect(()=>{let active=true;request({action:'public',slug}).then(d=>{if(active)setCard(d.card);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[slug]);return <main className="min-h-screen bg-slate-950 text-white p-4" style={{paddingTop:'calc(env(safe-area-inset-top,0px) + 16px)'}}>{card?<CardView card={card}/>:<p className="text-center py-16">{error||'Carregando cartão...'}</p>}</main>;}
export default function VirtualCards(){
 const [cards,setCards]=useState<Card[]>([]);const [draft,setDraft]=useState<Card|null>(null);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');
 const load=async()=>{try{setCards((await request({action:'list'},true)).cards);}catch(e){setNotice((e as Error).message);}};
 useEffect(()=>{void load();},[]);
 const patch=(key:keyof Profile,value:any)=>setDraft(d=>d?{...d,profile:{...d.profile,[key]:value}}:d);
 const save=async()=>{if(!draft||busy)return;setBusy(true);setNotice('');try{const d=await request({action:'save',...draft},true);setDraft(d.card);await load();setNotice('Cartão salvo na nuvem.');}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}};
 const remove=async(c:Card)=>{if(!c.id||!confirm('Excluir este cartão e desativar seu link?'))return;try{await request({action:'delete',id:c.id},true);setDraft(null);await load();}catch(e){setNotice((e as Error).message);}};
 const photo=async(key:'photo'|'logo'|'cover',file?:File)=>{if(!file)return;try{const img=new Image();const url=URL.createObjectURL(file);try{img.src=url;await img.decode();const scale=Math.min(1,720/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',.72);if(data.length>450000)throw Error('Imagem grande demais.');patch(key,data);}finally{URL.revokeObjectURL(url);}}catch(e){setNotice('Não foi possível carregar a imagem.');}};
 const nfc=async(c:Card)=>{try{const NDEF=(window as any).NDEFReader;if(!NDEF){setNotice('Gravação NFC indisponível neste navegador. Use um aplicativo de NFC para gravar o link copiado.');return;}setNotice('Aproxime uma tag NFC gravável.');await new NDEF().write({records:[{recordType:'url',data:publicUrl(c.slug)}]});setNotice('Tag NFC gravada com sucesso.');}catch(e){setNotice('Gravação não concluída: '+(e as Error).message);}};
 return <div className="space-y-4 text-slate-900 dark:text-white"><header className="flex flex-wrap justify-between items-center gap-3"><div><h1 className="text-2xl font-bold">Cartão Virtual</h1><p className="text-sm opacity-70">Seu perfil profissional e links em um só lugar.</p></div><button className={btn} onClick={()=>{setDraft(blank());setNotice('');}}>+ Criar cartão</button></header>
 {notice&&<p role="status" className="rounded-xl border p-3 text-sm">{notice}</p>}
 <div className="grid sm:grid-cols-2 gap-3">{cards.map(c=><article key={c.id} className="rounded-xl border p-4 dark:border-slate-700"><strong>{c.profile.name}</strong><p className="text-sm">{c.published?'Publicado':'Rascunho'} • {c.slug}</p><div className="flex gap-3 flex-wrap mt-3"><button onClick={()=>setDraft(c)} className="underline">Editar</button>{c.published&&<a href={publicUrl(c.slug)} target="_blank" rel="noopener noreferrer" className="underline">Abrir</a>}<button onClick={()=>void remove(c)} className="text-red-500">Excluir</button></div></article>)}</div>
 {draft&&<div className="grid lg:grid-cols-2 gap-5"><section className="space-y-3"><h2 className="font-bold text-xl">Personalizar cartão</h2><label className="block text-sm">Link curto (3–40 letras, números e hífens)<input className={field} value={draft.slug} onChange={e=>setDraft({...draft,slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,40)})}/></label>
 {([['name','Nome'],['role','Cargo / profissão'],['company','Empresa'],['city','Cidade'],['phone','Telefone'],['whatsapp','WhatsApp com DDI'],['email','E-mail'],['address','Endereço']] as [keyof Profile,string][]).map(([k,label])=><label key={k} className="block text-sm">{label}<input className={field} value={String(draft.profile[k])} onChange={e=>patch(k,e.target.value)}/></label>)}
 <label className="block text-sm">Apresentação<textarea className={field} value={draft.profile.bio} onChange={e=>patch('bio',e.target.value)}/></label>
 {(['photo','logo','cover'] as const).map((k,i)=><div key={k}><label className="block text-sm">{['Foto de perfil','Logotipo','Imagem de capa'][i]}<input type="file" accept="image/*" className={field} onChange={e=>void photo(k,e.target.files?.[0])}/></label>{draft.profile[k]&&<button onClick={()=>patch(k,'')} className="text-sm underline">Remover imagem</button>}</div>)}
 <div className="flex flex-wrap gap-4">{(['accent','background','foreground'] as const).map((k,i)=><label key={k} className="flex flex-col text-sm">{['Destaque','Fundo','Texto'][i]}<input type="color" value={draft.profile[k]} onChange={e=>patch(k,e.target.value)}/></label>)}</div>
 <select className={field} value={draft.profile.font} onChange={e=>patch('font',e.target.value)}><option value="modern">Moderna</option><option value="classic">Clássica</option><option value="rounded">Suave</option></select>
 <h3 className="font-bold">Links personalizados</h3>{draft.profile.links.map((l,i)=><div key={i} className="border rounded-xl p-2 space-y-2">{(['title','description','url'] as const).map((k,j)=><input key={k} className={field} placeholder={['Título','Descrição','https://...'][j]} value={l[k]} onChange={e=>patch('links',draft.profile.links.map((x,n)=>n===i?{...x,[k]:e.target.value}:x))}/>)}<button onClick={()=>patch('links',draft.profile.links.filter((_,n)=>n!==i))} className="text-red-500">Remover link</button></div>)}<button className="border rounded-xl p-3" onClick={()=>patch('links',[...draft.profile.links,{title:'',description:'',url:''}])}>+ Adicionar link</button>
 <label className="flex gap-2 items-start"><input type="checkbox" checked={draft.published} onChange={e=>setDraft({...draft,published:e.target.checked})}/>Publicar cartão e tornar os dados deste perfil acessíveis pelo link.</label><button disabled={busy} className={btn} onClick={()=>void save()}>{busy?'Salvando...':'Salvar cartão'}</button> <button onClick={()=>setDraft(null)}>Fechar</button></section>
 <section className="space-y-3"><h2 className="font-bold">Prévia ao vivo</h2><CardView card={draft} preview/>{draft.id&&cards.some(c=>c.id===draft.id&&c.published&&c.slug===draft.slug)&&<div className="space-y-3"><p className="break-all text-sm">{publicUrl(draft.slug)}</p><button className={btn} onClick={async()=>{try{await navigator.clipboard.writeText(publicUrl(draft.slug));setNotice('Link copiado.');}catch{setNotice('Copie o endereço exibido.');}}}>Copiar link</button> <button className={btn} onClick={()=>void nfc(draft)}>Gravar tag NFC</button></div>}</section></div>}
 </div>;
}
