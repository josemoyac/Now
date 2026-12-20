'use client';
import {useState,useEffect,useCallback,useRef} from 'react';
import {NowClient} from '../../../packages/api-client/src/index';
import type {UserView} from '../../../packages/types/src/index';
const api=new NowClient();
type Row=Record<string,unknown>;
type Metrics={users:number;intents:number;proposals:number;confirmed:number;matchRate:number;showUpRate:number;reports:number;irlHours:number;demo:boolean;series:Row[]};
const sections=[['metrics','Resumen'],['reports','Reportes'],['avatars','Fotos'],['users','Usuarios'],['appeals','Apelaciones'],['communities','Comunidades'],['memberships','Verificaciones'],['activities','Actividades'],['venues','Lugares'],['flags','Funciones'],['audit','Auditoría']] as const;
const str=(v:unknown)=>typeof v==='object'?JSON.stringify(v):String(v??'');
export default function Admin(){const [user,setUser]=useState<UserView|null>(null),[demo,setDemo]=useState(false),[tab,setTab]=useState('metrics'),[rows,setRows]=useState<Row[]>([]),[metrics,setMetrics]=useState<Metrics|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState(''),[challenge,setChallenge]=useState<{challenge:string;binding:string;demoCode?:string}|null>(null),[editor,setEditor]=useState<{title:string;path:string;method:string;body:Row;description:string}|null>(null),[json,setJson]=useState('');
 const [newID,setNewID]=useState('');
 const requestId=useRef(0);
 const submitting=useRef(false);
 const creating=editor?.path==='/v1/admin/activities';
 const run=useCallback(async(fn:()=>Promise<void>)=>{setError('');setBusy(true);try{await fn();}catch(e){setError(e instanceof Error?e.message:'Error de operación.');}finally{setBusy(false);}},[]);
 const getUser=async()=>{const u=await api.request<UserView>('/v1/me');if(!['admin','moderator'].includes(u.role))throw new Error('Esta cuenta no tiene acceso a operaciones.');setUser(u);};
 useEffect(()=>{void api.request<{demo:boolean}>('/v1/config').then(c=>setDemo(c.demo)).catch(()=>setError("No se pudo cargar la configuración."));void getUser().catch(()=>{});},[]);
 const load=useCallback(async()=>{
  const current=++requestId.current;
  try{
   if(tab==='metrics'){
    const result=await api.request<Metrics>('/v1/admin/metrics');
    if(current===requestId.current)setMetrics(result);
   }else{
    const result=await api.request<Row[]>('/v1/admin/'+tab+(tab==='users'?'?q='+encodeURIComponent(search):''));
    if(current===requestId.current)setRows(result);
   }
  }catch(error){if(current===requestId.current)throw error;}
 },[tab,search]);
 useEffect(()=>{
  if(!user)return;
  const timer=setTimeout(()=>void run(load),tab==='users'&&search?250:0);
  return()=>{clearTimeout(timer);requestId.current++;};
 },[tab,user,load,run,search]);
 const edit=(title:string,path:string,method:string,body:Row,description='Todos los cambios quedan registrados en auditoría.')=>{setNewID('');setError('');setEditor({title,path,method,body,description});setJson(JSON.stringify(body,null,2));};
 const mutate=(path:string,body:Row)=>void run(async()=>{
  const current=requestId.current;
  await api.request(path,'PATCH',body);
  if(current===requestId.current)await load();
 });
 const save=async()=>{
  if(!editor||submitting.current)return;
  submitting.current=true;
  try{
   let body:Row;
   try{body=JSON.parse(json);}catch{throw new Error('Revisa el formato JSON antes de guardar.');}
   if(!body||Array.isArray(body)||typeof body!=='object')throw new Error('Introduce un objeto JSON.');
   if(creating){
    if(!/^[a-z_]{2,30}$/.test(newID))throw new Error('Usa de 2 a 30 letras minúsculas o guiones bajos.');
    if(rows.some(row=>row.id===newID))throw new Error('Ese identificador ya existe. Usa Configurar para editarlo.');
    if(!Array.isArray(body.compatible))throw new Error('Indica las actividades compatibles en una lista.');
    body.compatible=[...new Set([newID,...body.compatible])];
    body.createOnly=true;
   }
   await api.request(creating?editor.path+'/'+newID:editor.path,editor.method,body);
   setEditor(null);
   await load();
  }finally{submitting.current=false;}
 };
 if(!user)return <main className="admin-shell"><div className="admin-login"><span className="wordmark">NOW<span className="brand-dot"/></span><span className="eyebrow" style={{marginTop:35}}>OPERACIONES Y SEGURIDAD</span><h1>Cuida lo que<br/>pasa fuera.</h1><p className="muted">Acceso restringido. Cada decisión deja un rastro auditable.</p>{error&&<div role="alert" className="notice error">{error}</div>}<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(async()=>{if(challenge){await api.login('/v1/auth/verify',{...challenge,code:f.get('code')});await getUser();}else setChallenge(await api.request('/v1/auth/request','POST',{email:f.get('email'),mode:'login'}));});}}>{challenge?<label className="field-label">Código de acceso {challenge.demoCode&&`(demo: ${challenge.demoCode})`}<input name="code" pattern="[0-9]{6}" required/></label>:<label className="field-label">Email de operaciones<input type="email" name="email" required/></label>}<button className="button primary" disabled={busy}>{challenge?'Entrar':'Recibir código'}</button></form>{demo&&<form className="admin-demo-login" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(async()=>{await api.login('/v1/auth/demo-admin',{username:f.get('username'),password:f.get('password')});await getUser();});}}><span className="eyebrow">ACCESO RÁPIDO PARA PRUEBAS</span><label className="field-label">Usuario<input name="username" autoComplete="username" defaultValue="admin" required/></label><label className="field-label">Contraseña<input name="password" type="password" autoComplete="current-password" required/></label><button className="button secondary" disabled={busy}>Entrar al panel →</button><p className="microcopy">Configura DEMO_ADMIN_PASSWORD en tu archivo .env local. Solo funciona fuera de producción.</p></form>}<p className="microcopy">El acceso demo no existe en producción.</p></div></main>;
 const renderActions=(r:Row)=>{const rid=str(r.id);if(tab==='users')return <div className="actions">{r.status!=='active'&&<button className="button secondary" onClick={()=>edit('Restaurar cuenta','/v1/admin/users/'+rid,'PATCH',{status:'active',rationale:''})}>Restaurar</button>}<button className="button secondary" onClick={()=>edit('Suspender cuenta','/v1/admin/users/'+rid,'PATCH',{status:'suspended',rationale:''})}>Suspender</button><button className="button danger" onClick={()=>edit('Banear cuenta','/v1/admin/users/'+rid,'PATCH',{status:'banned',rationale:''})}>Banear</button></div>;
 if(tab==='avatars')return <div className="actions"><button className="button primary" onClick={()=>edit('Aprobar foto','/v1/admin/avatars/'+rid,'PATCH',{approved:true,rationale:'Foto revisada y apta para mostrarse'})}>Aprobar</button><button className="button danger" onClick={()=>edit('Rechazar foto','/v1/admin/avatars/'+rid,'PATCH',{approved:false,rationale:'La foto no cumple las normas de comunidad'})}>Rechazar</button></div>;
 if(tab==='reports')return <div className="actions"><button className="button secondary" onClick={()=>edit('Revisar reporte','/v1/admin/reports/'+rid,'PATCH',{state:'under_review',rationale:''})}>Revisar</button><button className="button secondary" onClick={()=>edit('Resolver reporte','/v1/admin/reports/'+rid,'PATCH',{state:'resolved',rationale:''})}>Resolver</button></div>;
 if(tab==='appeals')return <button className="button secondary" onClick={()=>edit('Resolver apelación','/v1/admin/appeals/'+rid,'PATCH',{decision:''})}>Resolver</button>;
 if(tab==='communities')return <button className="button secondary" onClick={()=>edit('Editar comunidad','/v1/admin/communities/'+rid,'PATCH',{name:r.name,description:r.description,enabled:r.enabled})}>Editar</button>;
 if(tab==='memberships')return <button className="button secondary" onClick={()=>void run(async()=>{await api.mutation('/v1/admin/memberships',{userId:r.user_id,communityId:r.community_id,verified:true});await load();})}>Verificar</button>;
 if(tab==='activities')return <button className="button secondary" onClick={()=>edit('Configurar actividad','/v1/admin/activities/'+rid,'PUT',{label:r.label,emoji:r.emoji,family:r.family,compatible:r.compatible,options:r.options,enabled:r.enabled,minMinutes:r.min_minutes})}>Configurar</button>;
 if(tab==='venues')return <button className="button secondary" onClick={()=>edit('Revisar lugar','/v1/admin/venues/'+rid,'PATCH',{safe:r.safe,name:r.name})}>Revisar</button>;
 if(tab==='flags')return <button disabled={busy} className={'button '+(r.enabled?'secondary':'primary')} onClick={()=>mutate('/v1/admin/flags/'+str(r.key),{enabled:!r.enabled})}>{r.enabled?'Desactivar':'Activar'}</button>;return null;};
 const columns:Record<string,string[]>={users:['display_name','username','status','age_status'],avatars:['display_name','avatar_pending_at','avatar_pending'],reports:['severity','category','details','state','created_at'],appeals:['reason','state','decision'],communities:['name','city','method','enabled'],memberships:['display_name','name','verified'],activities:['emoji','label','family','enabled'],venues:['name','category','address','safe'],flags:['key','description','enabled'],audit:['action','actor','metadata','created_at']};
 const labels:Record<string,string>={display_name:'Nombre',avatar_pending_at:'Enviada',avatar_pending:'Foto',username:'Usuario',status:'Estado',age_status:'Edad',severity:'Prioridad',category:'Categoría',details:'Contexto',state:'Estado',created_at:'Fecha',reason:'Motivo',decision:'Decisión',name:'Nombre',city:'Ciudad',method:'Verificación',enabled:'Activa',verified:'Verificado',emoji:'',label:'Actividad',family:'Familia',address:'Dirección',safe:'Seguro',key:'Función',description:'Descripción',action:'Acción',actor:'Actor',metadata:'Contexto'};
 return <main className="admin-shell"><header className="admin-top"><div className="admin-brand"><strong>NOW.</strong><span>OPERACIONES / SEGURIDAD</span></div><div className="top-actions">{demo&&<span className="demo-badge">DATOS FICTICIOS</span>}<span className="muted">{user.displayName}</span><button className="text-button" onClick={()=>void run(async()=>{await api.logout();requestId.current++;setUser(null);setMetrics(null);setRows([]);setSearch('');setEditor(null);setTab('metrics');setChallenge(null);setJson('');})}>Salir</button></div></header><div className="page-heading"><div><span className="eyebrow">{demo?'DEMOSTRACIÓN':'OPERACIONES'}</span><h1>{sections.find(s=>s[0]===tab)?.[1]}</h1><p>Convertir disponibilidad en encuentros. Mantener la confianza.</p></div><button className="button secondary" onClick={()=>void run(load)} disabled={busy}>Actualizar</button></div><nav className="admin-nav">{sections.filter(([t])=>user.role==='admin'||['metrics','reports','avatars','users','appeals'].includes(t)).map(([id,label])=><button key={id} aria-current={tab===id?'page':undefined} className={tab===id?'active':''} onClick={()=>{if(tab!==id){requestId.current++;setTab(id);setRows([]);setSearch('');}}}>{label}</button>)}</nav>{!editor&&error&&<div className="notice error" role="alert">{error}</div>}
 {tab==='metrics'&&metrics?<><div className="admin-stats">{[['Usuarios activos',metrics.users],['Intenciones',metrics.intents],['Encuentros confirmados',metrics.confirmed],['IRL Hours Created',metrics.irlHours.toFixed(1)]].map(([label,value])=><section className="stat-card" key={label}><span>{label}</span><strong>{value}</strong><small className="muted">{metrics.demo?'Entorno de demostración':'Periodo retenido'}</small></section>)}</div><section className="surface"><h2>Del radar a la vida real.</h2><div className="metric-bars">{[['Confirmación',metrics.matchRate],['Asistencia',metrics.showUpRate]].map(([label,value])=><div key={label}><span>{label}</span><div className="bar-track"><i style={{width:Math.min(100,Number(value)*100)+'%'}}/></div><strong>{Math.round(Number(value)*100)}%</strong></div>)}</div><p className="muted">{metrics.reports} reportes pendientes · {metrics.proposals} propuestas. IRL Hours mide duración prevista × asistentes confirmados; no hay tracking continuo.</p></section><div className="admin-toolbar"><h3>Desglose diario por actividad y comunidad</h3></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Día</th><th>Métrica</th><th>Actividad</th><th>Comunidad / ciudad</th><th>Valor</th></tr></thead><tbody>{metrics.series.map((s,i)=><tr key={i}><td>{str(s.day)}</td><td>{str(s.name)}</td><td>{str(s.activity)}</td><td>{str(s.community_id)?.slice(0,8)} · {str(s.city)}</td><td>{Number(s.value).toFixed(2)}</td></tr>)}</tbody></table></div></>:<><div className="admin-toolbar">{tab==='users'&&<input placeholder="Buscar por nombre o usuario" aria-label="Buscar usuarios" value={search} onChange={e=>{requestId.current++;setRows([]);setSearch(e.target.value);}}/>}<span className="muted">{busy?'Actualizando…':`${rows.length} registros`}</span>{tab==='communities'&&<button className="button primary" onClick={()=>edit('Crear comunidad','/v1/admin/communities','POST',{name:'',kind:'university',city:'Sevilla',description:'',method:'code',code:''})}>Nueva comunidad +</button>}{tab==='venues'&&<button className="button primary" onClick={()=>edit('Añadir lugar público','/v1/admin/venues','POST',{name:'',address:'',lat:37.36,lon:-5.985,category:'Café',activities:['coffee'],safe:false,public:true,accessible:true,capacity:6,budget:1,rating:4,openHour:9,closeHour:21},'Verifica presencialmente que es un lugar público, seguro, accesible y abierto antes de marcar safe=true.')}>Nuevo lugar +</button>}{tab==='activities'&&<button className="button primary" onClick={()=>edit('Nueva actividad','/v1/admin/activities','PUT',{label:'Nueva actividad',emoji:'✨',family:'social',compatible:[],options:[{id:'plan',label:'Plan abierto',emoji:'✨'}],enabled:false,minMinutes:30},'La actividad se incluye automáticamente en su lista. Para combinarla con otras, configura la compatibilidad en ambos sentidos.')}>Nueva actividad +</button>}</div><div className="admin-table-wrap"><table className="admin-table"><thead><tr>{(columns[tab]||[]).map(c=><th key={c}>{labels[c]||c}</th>)}{tab!=='audit'&&<th>Acciones</th>}</tr></thead><tbody>{rows.map((r,i)=><tr key={str(r.id||r.key)||i}>{(columns[tab]||[]).map(c=><td key={c}>{c==='avatar_pending'?<img alt={'Foto pendiente de '+str(r.display_name)} src={str(r[c])} style={{width:64,height:64,objectFit:'cover',borderRadius:'50%'}}/>:c==='avatar_pending_at'||c==='created_at'?new Date(Number(r[c])).toLocaleString('es-ES'):['state','status','severity','enabled','safe','verified'].includes(c)?<span className={'status-pill '+(c==='severity'&&Number(r[c])<=1?'high':'')}>{c==='severity'?'P'+str(r[c]):typeof r[c]==='boolean'?r[c]?'Sí':'No':str(r[c])}</span>:c==='metadata'?<code className="admin-code">{str(r[c])}</code>:str(r[c])}</td>)}{tab!=='audit'&&<td>{renderActions(r)}</td>}</tr>)}</tbody></table>{!rows.length&&<div className="admin-empty">{busy?'Cargando…':'Sin registros pendientes.'}</div>}</div></>}
 {editor&&<div className="admin-edit"><form role="dialog" aria-modal="true" aria-labelledby="edit-title"
  onKeyDown={e=>{if(e.key==='Escape'&&!busy)setEditor(null);}}
  onSubmit={e=>{e.preventDefault();void run(save);}}>
  <span className="eyebrow">OPERACIÓN AUDITADA</span>
  <h2 id="edit-title">{editor.title}</h2><p className="muted">{editor.description}</p>
  {creating&&<label className="field-label">Identificador de actividad
   <input autoFocus value={newID} onChange={e=>setNewID(e.target.value)} required pattern="[a-z_]{2,30}" placeholder="Ej. escalada"/>
  </label>}
  <label className="field-label">Datos de la operación
   <textarea className="json-input" autoFocus={!creating} value={json} onChange={e=>setJson(e.target.value)} required/>
  </label>
  {error&&<div role="alert" className="notice error">{error}</div>}
  <div className="actions"><button className="button primary" disabled={busy}>Guardar cambios</button>
   <button type="button" className="button secondary" disabled={busy} onClick={()=>setEditor(null)}>Cancelar</button>
  </div>
 </form></div>}
 </main>;
}
