'use client';
import {useState,useEffect,useRef,useCallback,type FormEvent} from 'react';
import {ArrowUpRight,ArrowRight,Radio,Users,ShieldCheck,SlidersHorizontal,Bell,Compass,MapPin,Clock,Check,Plus,X,LogOut,ChevronRight,Send,Download,Sun,Moon,CheckCircle2} from 'lucide-react';
import {ActivityIcon,PlanBuilder,Preview,Radar,type Plan} from './plan';
import {api} from './client';
import {CommunityDetails,ProfileSocial,ChatsPanel,PersonAvatar,InterestOnboarding,SocialLogin} from './social';
import {ApiError,type UserView,type Activity,type RadarView,type MatchView,type CommunityView,type NotificationView,type MessageView,type AttendanceReviewView} from '../../../packages/types/src/index';

type PublicConfig={demo:boolean;activities:Activity[];flags:Record<string,boolean>;providers?:{google:boolean;apple:boolean};googleClientId:string|null;appleClientId:string|null;supportEmail:string|null;privacyEmail:string|null};
type Tab='now'|'communities'|'friends'|'notifications'|'privacy'|'profile'|'chats';
const audience={friends:'Mis amigos',fof:'Amigos de amigos',community:'Mi comunidad',open:'Abierto'};
const time=(s:string)=>new Date(s).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
function Mark({small=false}:{small?:boolean}){return <span className={'wordmark '+(small?'small':'')}>NOW<span className="brand-dot"/></span>;}

function Button({children,onClick,secondary=false,disabled=false}:{children:React.ReactNode;onClick:()=>void;secondary?:boolean;disabled?:boolean}){return <button className={secondary?'button secondary':'button primary'} onClick={onClick} disabled={disabled}>{children}</button>;}
export default function Page(){
 const [session,setSession]=useState(0);
 const reset=useCallback(()=>setSession(n=>n+1),[]);
 return <Session key={session} reset={reset}/>;
}
function Session({reset}:{reset:()=>void}){
 const [cfg,setCfg]=useState<PublicConfig|null>(null),[user,setUser]=useState<UserView|null>(null),[tab,setTab]=useState<Tab>('now'),[radar,setRadar]=useState<RadarView|null>(null),[communities,setCommunities]=useState<CommunityView[]>([]),[notes,setNotes]=useState<NotificationView[]>([]),[attendanceReviews,setAttendanceReviews]=useState<AttendanceReviewView[]>([]),[friends,setFriends]=useState<{id:string;displayName:string}[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState(''),[login,setLogin]=useState(false),[interestSetup,setInterestSetup]=useState(false),[loading,setLoading]=useState(true),[dark,setDark]=useState(false);
 const [plan,setPlan]=useState<Plan|null>(null),[dismissed,setDismissed]=useState(''),[safety,setSafety]=useState(false),[clock,setClock]=useState(Date.now());
 const [offline,setOffline]=useState(false);
 const [reportTarget,setReportTarget]=useState('');
 const pending=useRef(false);
 const sequence=useRef(0);
 const lastLoad=useRef(0);
 const act=useCallback(async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'No se ha podido completar.');}finally{setBusy(false);}},[]);
 const load=useCallback(async(force=false)=>{
  if(!force&&(document.hidden||Date.now()-lastLoad.current<4000||pending.current))return;
  const request=++sequence.current;
  pending.current=true;
  lastLoad.current=Date.now();
  try{
   const next=await api.request<RadarView>('/v1/radar');
   if(request!==sequence.current)return;
   setRadar(next);
   setOffline(false);
   if(next.intent||next.match?.state==='CONFIRMED')setPlan(null);
  }catch(e){
   if(request!==sequence.current)return;
   if(e instanceof ApiError&&e.status===401)reset();
   else setOffline(true);
  }finally{if(request===sequence.current)pending.current=false;}
 },[reset]);
 useEffect(()=>{
  let stopped=false;
  void (async()=>{
   try{
    const config=await api.request<PublicConfig>('/v1/config');
    if(stopped)return;
    setCfg(config);
    const u=await api.request<UserView>('/v1/me');
    if(stopped)return;
    setUser(u);
    setInterestSetup(!u.preferences.interests?.length);
    await load(true);
   }catch(e){
    if(!stopped&&!(e instanceof ApiError&&e.status===401))setOffline(true);
   }finally{if(!stopped)setLoading(false);}
  })();
  return()=>{stopped=true;};
 },[load]);
 useEffect(()=>{if(!user)return;const resume=()=>{if(!document.hidden)void load(true);};document.addEventListener('visibilitychange',resume);const timer=setInterval(()=>void load(),5000);let ws:WebSocket|undefined;try{const realtimeUrl=process.env.NEXT_PUBLIC_API_WS_URL||`${location.protocol==='https:'?'wss:':'ws:'}//${location.hostname}:4000/v1/realtime`;ws=new WebSocket(realtimeUrl);ws.onmessage=()=>void load();}catch{/* Anonymous or temporarily offline. */}return()=>{document.removeEventListener('visibilitychange',resume);clearInterval(timer);ws?.close();};},[user?.id,load]);
 const timing=radar?.match?.state;
 useEffect(()=>{
  if(timing!=='PROPOSAL_PENDING'&&timing!=='PARTIALLY_ACCEPTED')return;
  setClock(Date.now());
  const timer=setInterval(()=>setClock(Date.now()),1000);
  return()=>clearInterval(timer);
 },[timing]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4500);return()=>clearTimeout(t);},[toast]);
 useEffect(()=>{if(!user)return;void act(async()=>{if(tab==='communities')setCommunities(await api.request('/v1/communities'));if(tab==='notifications'){const [n,r]=await Promise.all([api.request<NotificationView[]>('/v1/notifications'),api.request<AttendanceReviewView[]>('/v1/me/attendance-reviews')]);setNotes(n);setAttendanceReviews(r);await api.mutation('/v1/notifications/read');}if(tab==='friends')setFriends(await api.request('/v1/friends'));});},[tab,user?.id,act]);
 const answerAttendance=async(review:AttendanceReviewView,attended:boolean)=>{await act(async()=>{await api.mutation(`/v1/matches/${review.matchId}/attendance-reviews/${review.subjectId}`,{attended});setAttendanceReviews(current=>current.filter(item=>item.id!==review.id));setToast('Gracias por ayudar a cerrar este NOW.');});};
 const refreshUser=async()=>setUser(await api.request('/v1/me'));
 const entered=async()=>{const fresh=await api.request<UserView>('/v1/me');setUser(fresh);if(!(fresh.preferences.interests||[]).length)setInterestSetup(true);setLogin(false);await load(true);const invite=new URLSearchParams(location.search).get('invite');if(invite){await api.mutation('/v1/friends/redeem',{token:invite});history.replaceState(null,'','/');setToast('Ya sois amigos en NOW.');}};
 const match=radar?.match&&radar.match.id!==dismissed?radar.match:null;
 const liveMatch=match&&['PROPOSAL_PENDING','PARTIALLY_ACCEPTED','CONFIRMED','COMPLETED'].includes(match.state)?match:null;
 const selected=cfg?.activities.find(a=>a.id===plan?.activity);
 const planLabel=selected?.options.find(o=>o.id===plan?.subtype)?.label??selected?.label;
 const searching=!liveMatch&&radar?.intent;
 const isProposal=liveMatch?.state==='PROPOSAL_PENDING'||liveMatch?.state==='PARTIALLY_ACCEPTED';
 const currentActivity=cfg?.activities.find(a=>a.id===radar?.intent?.activity);
 const demoLogin=(email='jose@now.demo')=>act(async()=>{await api.login('/v1/auth/demo',{email});await entered();});
 const submitPlan=(demo=false)=>act(async()=>{
  if(!plan||!user)return;
  let location:{lat:number;lon:number};
  if(demo&&cfg?.demo)location={lat:37.36,lon:-5.985};
  else{
   if(!navigator.geolocation)throw new Error('Este navegador no ofrece ubicación.');
   const p=await new Promise<GeolocationPosition>((resolve,reject)=>
    navigator.geolocation.getCurrentPosition(resolve,()=>reject(new Error('No pudimos obtener tu ubicación. Revisa el permiso del navegador y vuelve a intentarlo.')),
     {enableHighAccuracy:false,timeout:10000,maximumAge:60000}));
   location={lat:p.coords.latitude,lon:p.coords.longitude};
  }
  await api.mutation('/v1/consents',{purpose:'location',granted:true});
  await api.mutation('/v1/intents',{...plan,location});
  setDismissed('');
  setPlan(null);
  await load(true);
 });


 const finish=()=>act(async()=>{await api.mutation('/v1/demo/matches/'+match!.id+'/complete');await refreshUser();await load(true);});
 const share=()=>act(async()=>{if(!match?.venue)return;const text=`Mi encuentro NOW: ${match.activity.label}, ${time(match.scheduledAt)}, ${match.venue.name}, ${match.venue.address}. ${match.size} personas. ${match.isDemo?'Es una simulación de prueba.':''}`;if(navigator.share)await navigator.share({title:'Mi encuentro NOW',text});else {await navigator.clipboard.writeText(text);setToast('Punto de encuentro copiado. Compártelo con alguien de confianza.');}});
 const logout=()=>act(async()=>{await api.logout();reset();});
 const closeSafety=()=>{setSafety(false);setReportTarget('');};
 const alert=error?<div role="alert" className="notice error">{error}<button aria-label="Cerrar error" onClick={()=>setError('')}><X size={18}/></button></div>:null;
 return <div className={dark?'app dark':'app'}>
 <a className="skip-link" href="#main">Ir al contenido</a>
 {user?<aside className="sidebar"><a className="brand-link" href="/" aria-label="NOW inicio"><Mark/></a><div className="sidebar-label">MENOS PANTALLA. MÁS VIDA.</div><nav>{([['now',Radio,'Mi NOW'],['communities',Compass,'Comunidades'],['friends',Users,'Mi círculo'],['notifications',Bell,'Notificaciones'],['chats',Send,'Chats']] as const).map(([id,Icon,label])=><button key={id} aria-current={tab===id?'page':undefined} className={'nav-item '+(tab===id?'active':'')} onClick={()=>setTab(id)}><Icon size={20}/>{label}{tab===id&&<span className="nav-dot"/>}</button>)}</nav><div className="sidebar-bottom"><div className="privacy-note"><ShieldCheck size={21}/><span>Tu ubicación es tuya.<small>Nadie ve tu posición.</small></span></div><button className={'nav-item '+(tab==='privacy'?'active':'')} onClick={()=>setTab('privacy')}><SlidersHorizontal size={20}/>Ajustes y privacidad</button><button className="user-mini" onClick={()=>setTab('profile')}><PersonAvatar avatar={user.avatar} name={user.displayName}/><span>{user.displayName}<small>Mi perfil</small></span><ChevronRight size={16}/></button></div></aside>:null}
 <div className="workspace"><header className="topbar">{!user?<Mark/>:<div className="location-chip"><MapPin size={15}/>{cfg?.demo?'Sevilla':searching?'Radar activo':'Ubicación privada'}<span className="live-dot"/></div>}<div className="top-actions">{user&&<button className="icon-button mobile-only" aria-label="Notificaciones" aria-current={tab==='notifications'?'page':undefined} onClick={()=>setTab('notifications')}><Bell size={20}/></button>}{cfg?.demo&&<span className="demo-badge">DEMO LOCAL</span>}<button className="icon-button" aria-label={dark?'Activar modo claro':'Activar modo oscuro'} onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>{!user&&<button className="text-button" onClick={()=>setLogin(true)}>Entrar <ArrowUpRight size={15}/></button>}{user&&<button className="icon-button" aria-label="Abrir centro de seguridad" onClick={()=>setSafety(true)}><ShieldCheck size={20}/></button>}</div></header>
 <main id="main" className={!user?'landing':'main-content'}>
 {!login&&!plan&&!safety&&alert}
 {offline&&<div className="notice error" role="alert">No se pudo actualizar NOW. {radar?'Los datos pueden haber cambiado.':''}
  <button onClick={()=>user?void load(true):reset()}>Reintentar</button></div>}
 {user&&tab!=='now'&&isProposal&&<button className="proposal-banner" onClick={()=>setTab('now')}><Bell size={18}/>Tienes una propuesta · Ver en Mi NOW <ArrowRight size={18}/></button>}
 {loading?<div className="loading-panel"><span className="pulse"/>Abriendo NOW…</div>:!user?<><div className="landing-grid">
  <section className="hero-copy">
   <span className="eyebrow"><span className="live-dot"/> PLANES CERCA DE TI</span>
   <h1>Estoy libre.<br/>Abro <span>NOW.</span></h1>
   <p>Elige qué te apetece y cuánto tiempo tienes. NOW busca un grupo de 3 a 6 personas y propone un lugar público cerca de ti.</p>
   <div className="hero-actions"><Button onClick={()=>cfg?.demo?void demoLogin():setLogin(true)} disabled={busy||!cfg}>
    {cfg?.demo?'Probar mi primer NOW':'Encuentra tu NOW'}<ArrowUpRight size={22}/></Button></div>
   <div className="hero-proof"><ShieldCheck size={24}/><div>Solo para mayores de 18 años<small>Tu ubicación nunca se muestra al grupo.</small></div></div>
  </section>
  <Preview/>
 </div>
 <section className="how-strip">{[['01','Elige tu plan','Un café, deporte o un paseo. Tú marcas el tiempo y la distancia.'],['02','Decide con quién','Busca entre tus amigos, sus amigos o una comunidad verificada.'],['03','Confirma en 90 segundos','Cuando todo el grupo acepta, se revela el punto de encuentro.']].map(([n,title,desc])=><div key={n}><span>{n}</span><h3>{title}</h3><p>{desc}</p></div>)}</section>
 <footer className="public-footer"><span>NOW.</span><div><a href="/privacy">Privacidad</a><a href="/safety">Seguridad</a><a href="/delete-account">Borrar mi cuenta</a></div><small>{cfg?.demo?'Demostración con datos ficticios':'Solo mayores de 18 años'}</small></footer></>:
 tab==='now'?<><div className="page-heading"><div><span className="eyebrow">MI NOW</span>
 <h1>{isProposal?'Tienes una propuesta':liveMatch?.state==='CONFIRMED'?'Ya tienes un NOW.':liveMatch?.state==='COMPLETED'?'¿Qué tal ha ido?':searching?'Buscando grupo…':`¿Qué te apetece, ${user.displayName.split(' ')[0]}?`}</h1>
 <p>{liveMatch?'':searching?'Puedes detener la búsqueda cuando quieras.':'Elige un plan, tu disponibilidad y con quién quieres quedar.'}</p></div>
 <span className="date-label">{new Date().toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'short'})}</span></div>
 <div className="now-grid"><section className="intent-panel">
 {liveMatch?<><MatchCard match={liveMatch} seconds={Math.max(0,Math.ceil((new Date(liveMatch.expiresAt).getTime()-Math.max(clock,Date.now()))/1000))} busy={busy} onRespond={response=>void act(async()=>{await api.mutation('/v1/matches/'+liveMatch.id+'/respond',{response});await load(true);})} onCheck={()=>void act(async()=>{await api.mutation('/v1/matches/'+liveMatch.id+'/check-in',{});await load(true);})} onShare={()=>void share()} onSafety={()=>setSafety(true)} onFinish={()=>void finish()} onAgain={()=>{setDismissed(liveMatch.id);setRadar({...radar!,intent:null});}}/>{liveMatch.state==='COMPLETED'&&<div className="feedback"><p>Solo para ti y para mejorar NOW.</p><Button secondary onClick={()=>void act(async()=>{await api.mutation('/v1/matches/'+liveMatch.id+'/feedback',{groupAppeared:true,feltSafe:true,again:true});setToast('Gracias. Tu feedback es privado.');})}>Me sentí a gusto <Check size={17}/></Button></div>}</>:
 radar?.intent?<div className="search-state"><span className="eyebrow">RADAR ACTIVO</span><div className="search-emoji"><ActivityIcon id={radar.intent.activity}/></div><h2>{currentActivity?.options.find(o=>o.id===radar.intent?.subtype)?.label??currentActivity?.label}</h2><p>{audience[radar.intent.visibility]} · {radar.countBand}</p><div className="search-tags"><span><Clock size={15}/>Hasta las {time(radar.intent.expiresAt)}</span><span><MapPin size={15}/>{radar.intent.radius/1000} km</span></div><Button disabled={busy} secondary onClick={()=>void act(async()=>{await api.mutation('/v1/intents/'+radar.intent!.id+'/notify');setToast('Te avisaremos cuando haya un grupo compatible.');})}><Bell size={17}/>Avísame cuando haya actividad</Button><button className="text-button" onClick={()=>void act(async()=>{await api.request('/v1/intents/'+radar.intent!.id,'DELETE');await load(true);})}>Detener búsqueda</button></div>:
 cfg&&radar?<PlanBuilder activities={cfg.activities} flags={cfg.flags} user={user} busy={busy||offline} onJoin={()=>setTab('communities')} onStart={setPlan}/>:<p>{offline?'Radar sin conexión':'Actualizando tu radar…'}</p>}
 </section><aside className="radar-panel">
  <div className="panel-top"><span><Radio size={17}/>RADAR</span><span className="live-status"><i/>{offline?'Sin conexión':searching?'Buscando':isProposal?'Propuesta':liveMatch?.state==='CONFIRMED'?'Confirmado':'En pausa'}</span></div>
  <Radar active={!!searching} featured={liveMatch?.activity.id??radar?.intent?.activity}/>
  <div className="radar-status">
   <h3>{liveMatch?liveMatch.activity.label:searching?radar?.countBand:'Grupos de 3 a 6 personas'}</h3>
   <p>{liveMatch?time(liveMatch.scheduledAt)+' – '+time(liveMatch.endsAt)+' · '+liveMatch.size+' personas':searching?radar?.message:'Cuando haya un grupo compatible, tendrás 90 segundos para responder.'}</p>
   {searching&&radar?.categories.map(c=><span className="category-chip" key={c.id}>{c.label} · actividad {c.intensity}</span>)}
  </div>
  <div className="radar-privacy"><ShieldCheck size={22}/><span>Tu posición es privada.<small>El lugar se comparte cuando todos aceptan.</small></span></div>
 </aside></div>
 {liveMatch?.state==='CONFIRMED'&&<div className="after-match-grid">
  <GroupChat key={liveMatch.id} match={liveMatch} userId={user.id} onReport={id=>{setReportTarget(id);setSafety(true);}}/>
  <section className="surface safety-reminder"><ShieldCheck size={30}/><h3>Tu tranquilidad va primero.</h3><p>Lugar público, grupo pequeño y libertad para irte cuando quieras.</p><button className="text-button" onClick={()=>setSafety(true)}>Abrir centro de seguridad <ArrowUpRight size={17}/></button></section>
 </div>}
 </>:
 tab==='chats'?<ChatsPanel userId={user.id}/>:
 tab==='communities'?<><PageTitle eyebrow="UN PUNTO EN COMÚN" title="Tu gente empieza aquí." desc="Comunidades pequeñas. Conexiones con contexto."/><div className="community-grid">{communities.map((c,i)=><section className="community-card" key={c.id}><div className={'community-visual cv'+i}><Compass size={72}/><span>{c.kind==='university'?'CAMPUS':c.kind==='residence'?'EN CASA':'SIN FRONTERAS'}</span></div><div className="community-copy"><span className="eyebrow">{c.city} · {c.kind}</span><h2>{c.name}</h2><p>{c.description}</p><CommunityDetails community={c}/>{c.verified?<span className="verified"><ShieldCheck size={16}/>Comunidad verificada</span>:<form onSubmit={e=>{e.preventDefault();const code=String(new FormData(e.currentTarget).get('code'));void act(async()=>{await api.mutation('/v1/communities/'+c.id+'/join',{code});setCommunities(await api.request('/v1/communities'));await refreshUser();setToast('Tu comunidad está lista. Vuelve a Mi NOW.');});}}><label className="field-label">{c.method==='code'?'Código de comunidad':'Confirmar pertenencia'}<input name="code" placeholder={cfg?.demo?'CAMPUS-NOW': 'Código de acceso'} required={c.method==='code'}/></label>{cfg?.demo&&<small className="muted">Demo: {c.kind==='university'?'CAMPUS-NOW':c.kind==='residence'?'CASA-NOW':'ERASMUS-NOW'}</small>}<button className="button primary" disabled={busy}>Unirme <Plus size={17}/></button></form>}</div></section>)}</div></>:
 tab==='friends'?<><PageTitle eyebrow="EL CÍRCULO CRECE DE FORMA NATURAL" title="Cerca de los tuyos." desc="Invitaciones privadas. Sin subir tu agenda de contactos."/><div className="surface narrow"><Button onClick={()=>void act(async()=>{const result=await api.mutation<{url:string}>('/v1/friends/invite');await navigator.clipboard.writeText(result.url);setToast('Invitación copiada. Caduca en 24 horas y solo se puede usar una vez.');})}><Plus size={18}/>Invitar a un amigo</Button><div className="people-list">{friends.length?friends.map(f=><div key={f.id}><span className="avatar">{f.displayName[0]}</span><strong>{f.displayName}</strong><button className="text-button" onClick={()=>void act(async()=>{await api.request('/v1/friends/'+f.id,'DELETE');setFriends(await api.request('/v1/friends'));})}>Eliminar amistad</button></div>):<p>Una buena conexión empieza con una invitación.</p>}</div><form className="inline-form" onSubmit={e=>{e.preventDefault();const raw=String(new FormData(e.currentTarget).get('invite'));void act(async()=>{await api.mutation('/v1/friends/redeem',{token:raw.includes('?invite=')?raw.split('?invite=')[1]:raw});setFriends(await api.request('/v1/friends'));setToast('Amistad confirmada.');});}}><input name="invite" aria-label="Invitación de amistad" placeholder="Pega un enlace de invitación" required/><button className="button secondary">Aceptar</button></form></div></>:
 tab==='notifications'?<><PageTitle eyebrow="SIN RUIDO" title="Solo lo que importa." desc="Tus propuestas, confirmaciones y avisos de seguridad."/><div className="surface narrow">{attendanceReviews.length>0&&<section className="attendance-review-list"><h2>Ayúdanos a cerrar el encuentro</h2><p>Solo preguntamos por personas con las que aún no tienes amistad. Tus respuestas confirman quién podrá conectar después del NOW.</p>{attendanceReviews.map(review=><article className="attendance-review" key={review.id}><small>{review.activity.emoji} {review.activity.label} · {new Date(review.scheduledAt).toLocaleString('es-ES')}</small><strong>¿A este Now ha ido {review.displayName}?</strong><div><button className="button secondary" onClick={()=>void answerAttendance(review,false)}>No</button><button className="button primary" onClick={()=>void answerAttendance(review,true)}>Sí</button></div></article>)}</section>}{notes.filter(n=>n.kind!=='attendance_review').length?notes.filter(n=>n.kind!=='attendance_review').map(n=><div className="notification" key={n.id}><span className="notification-icon">{n.kind==='safety'?<ShieldCheck/>:<Bell/>}</span><div><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.createdAt).toLocaleString('es-ES')}</small></div></div>):attendanceReviews.length===0?<div className="empty-state"><Bell size={36}/><h2>Todo tranquilo por aquí.</h2><p>Te avisaremos cuando haya algo que merezca salir.</p></div>:null}</div></>:
 tab==='privacy'?<Privacy user={user} busy={busy} act={act} refresh={refreshUser} onInterest={()=>setInterestSetup(true)} onDeleted={reset} onWithdraw={()=>load(true)} toast={setToast}/>:<><PageTitle eyebrow="LO JUSTO PARA CONOCERTE" title="Tú, sin escaparate." desc="Sin seguidores. Sin likes. Solo tú y las ganas de hacer algo."/><div className="surface profile-card"><PersonAvatar avatar={user.avatar} name={user.displayName} large/><h2>{user.displayName}</h2><span className="verified"><ShieldCheck size={16}/>{user.ageStatus==='declared'?'Mayor de 18 · edad declarada':user.isDemo?'Identidad ficticia de demostración':'Edad verificada'}</span><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(async()=>{await api.request('/v1/me','PATCH',{displayName:String(f.get('name')),username:String(f.get('username'))});await refreshUser();setToast('Perfil actualizado.');});}}><label className="field-label">Nombre visible<input name="name" defaultValue={user.displayName} minLength={2} maxLength={40} required/></label><label className="field-label">Nombre de usuario<input name="username" defaultValue={user.username} pattern="[a-z0-9_]{3,30}" required/></label><button className="button primary" disabled={busy}>Guardar cambios <Check size={17}/></button></form><div className="reliability-card"><strong>{user.reliability.score}<small>%</small></strong><span>Tu fiabilidad<small>Señal privada de asistencia, con margen para empezar.<br/>{user.reliability.attended} asistencias · {user.reliability.accepted} confirmaciones</small></span></div><button className="button secondary" onClick={()=>setTab('privacy')}><SlidersHorizontal size={18}/>Ajustes y privacidad</button><ProfileSocial user={user} onAvatar={refreshUser}/><button className="text-button" onClick={()=>void logout()}><LogOut size={17}/>Cerrar sesión</button></div></>}
 </main></div>
 {user&&<nav className="mobile-nav">{([['now',Radio,'NOW'],['communities',Compass,'Comunidad'],['friends',Users,'Círculo'],['chats',Send,'Chats'],['profile',Users,'Perfil']] as const).map(([t,I,label])=><button className={tab===t?'active':''} key={t} aria-current={tab===t?'page':undefined} onClick={()=>setTab(t)}><I size={22}/><span>{label}</span></button>)}</nav>}
 {toast&&<div className="toast" role="status"><CheckCircle2 size={19}/>{toast}</div>}
 {interestSetup&&user&&cfg&&<Modal title="Tu NOW empieza por ti." close={()=>setInterestSetup(false)}><InterestOnboarding activities={cfg.activities} user={user} onSaved={async()=>{await refreshUser();setInterestSetup(false);setToast('Intereses guardados. Afinaremos tus avisos con el tiempo.');}} onCancel={()=>setInterestSetup(false)}/></Modal>}
 {login&&<Modal title="Tu próximo NOW empieza aquí." close={()=>{setError('');setLogin(false);}}>{alert}<Login demo={!!cfg?.demo} busy={busy} act={act} done={entered} demoLogin={demoLogin} googleClientId={cfg?.googleClientId||null} appleClientId={cfg?.appleClientId||null}/></Modal>}
 {plan&&user&&<Modal title="¿Activamos el radar?" close={()=>{if(!busy){setPlan(null);setError('');}}}>
  <div className="plan-summary"><ActivityIcon id={plan.activity}/><div>
   <strong>{planLabel}</strong>
   <p>{plan.startsIn?'En '+plan.startsIn+' min':'Ahora'} · {plan.minutes} min · hasta {(plan.radius!/1000).toLocaleString('es-ES')} km</p>
   <p>{user.communities.find(c=>c.id===plan.communityId)?.name??audience[plan.visibility]}{plan.accessible?' · Lugar accesible':''}</p>
  </div></div>
  <p>El dispositivo enviará tu ubicación a NOW para buscar grupo. Solo guardamos una zona aproximada hasta que confirmes, canceles o caduque la búsqueda. Nadie del grupo verá tu posición.</p>
  {alert}
  <Button disabled={busy} onClick={()=>void submitPlan()}><MapPin size={18}/>{busy?'Activando…':'Usar mi ubicación y buscar'}</Button>
  {cfg?.demo&&<Button disabled={busy} secondary onClick={()=>void submitPlan(true)}>Usar campus de demostración</Button>}
  <button className="text-button" disabled={busy} onClick={()=>{setPlan(null);setError('');}}>Volver al plan</button>
 </Modal>}
 {safety&&<Modal title="Tu tranquilidad, primero." close={closeSafety}>{alert}<Safety initialTarget={reportTarget} match={liveMatch} user={user} busy={busy} act={act} after={async()=>{closeSafety();await load(true);}} toast={setToast} share={share}/></Modal>}
 </div>;
}

function GroupChat({match,userId,onReport}:{match:MatchView;userId:string;onReport:(id:string)=>void}){
 const [messages,setMessages]=useState<MessageView[]>([]);
 const [draft,setDraft]=useState('');
 const [sending,setSending]=useState(false);
 const [error,setError]=useState('');
 const [disconnected,setDisconnected]=useState(false);
 const version=useRef(0);
 const read=useCallback(async()=>{
  const request=++version.current;
  try{
   const next=await api.request<MessageView[]>('/v1/matches/'+match.id+'/messages');
   if(request===version.current){setMessages(next);setDisconnected(false);}
  }catch{if(request===version.current)setDisconnected(true);}
 },[match.id]);
 useEffect(()=>{
  if(!match.chatOpen)return;
  void read();
  const timer=setInterval(()=>{if(!document.hidden)void read();},5000);
  return()=>{version.current++;clearInterval(timer);};
 },[match.chatOpen,read]);
 const send=async(e:FormEvent)=>{
  e.preventDefault();
  if(sending||!draft.trim())return;
  setSending(true);
  setError('');
  try{
   await api.mutation('/v1/matches/'+match.id+'/messages',{body:draft.trim()});
   setDraft('');
   await read();
  }catch(e){setError(e instanceof Error?e.message:'No se pudo enviar el mensaje.');}
  finally{setSending(false);}
 };
 return <section className="surface"><h2>Chat del grupo</h2>
  {!match.chatOpen?<p>El chat estará disponible si está habilitado y faltan 15 minutos o menos.</p>:<>
   {disconnected&&<p role="alert">No se pudo actualizar el chat. Volveremos a intentarlo.</p>}
   <div className="messages">{messages.length?messages.map(m=>
    <div className="message" key={m.id}><strong>{m.displayName}</strong><p>{m.body}</p>
     {m.senderId!==userId&&<button className="text-button" onClick={()=>onReport(m.senderId)}>Reportar</button>}
    </div>):<p className="muted">Podéis concretar cómo reconoceros sin compartir datos personales.</p>}</div>
   {error&&<p role="alert">{error}</p>}
   <form className="chat-form" onSubmit={send}>
    <input aria-label="Mensaje al grupo" placeholder="¿Nos vemos en la entrada?" disabled={sending} value={draft} maxLength={500} onChange={e=>setDraft(e.target.value)}/>
    <button className="icon-button" aria-label="Enviar mensaje" disabled={sending||!draft.trim()}><Send size={20}/></button>
   </form>
  </>}
 </section>;
}
function PageTitle({eyebrow,title,desc}:{eyebrow:string;title:string;desc:string}){return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{desc}</p></div></div>;}
function Modal({title,children,close}:{title:string;children:React.ReactNode;close:()=>void}){const ref=useRef<HTMLDivElement>(null);const onClose=useRef(close);useEffect(()=>{onClose.current=close;},[close]);useEffect(()=>{const before=document.activeElement as HTMLElement;const el=ref.current;el?.focus();const handler=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose.current();if(e.key==='Tab'){const nodes=el?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href]');if(!nodes?.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===el)){last.focus();e.preventDefault();}else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}}};document.addEventListener('keydown',handler);return()=>{document.removeEventListener('keydown',handler);before?.focus();};},[]);return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)close();}}><div className="modal" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}><button className="modal-close icon-button" aria-label="Cerrar" onClick={close}><X size={22}/></button><h2>{title}</h2>{children}</div></div>;}
type Action=(fn:()=>Promise<void>)=>Promise<void>;
function Login({demo,busy,act,done,demoLogin,googleClientId,appleClientId}:{demo:boolean;busy:boolean;act:Action;done:()=>Promise<void>;demoLogin:(email?:string)=>Promise<void>;googleClientId:string|null;appleClientId:string|null}){const [signup,setSignup]=useState(true),[name,setName]=useState(''),[birth,setBirth]=useState(''),[country,setCountry]=useState(''),[terms,setTerms]=useState(false),[challenge,setChallenge]=useState<{challenge:string;binding:string;demoCode?:string}|null>(null);const submit=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const data=new FormData(e.currentTarget);void act(async()=>{if(challenge){await api.login('/v1/auth/verify',{...challenge,code:data.get('code')});await done();}else setChallenge(await api.request('/v1/auth/request','POST',{email:data.get('email'),mode:signup?'signup':'login',...(signup?{displayName:data.get('name'),birthDate:data.get('birth'),terms:data.get('terms')==='on',country:data.get('country')}:{})}));});};return <><div className="segmented"><button className={signup?'selected':''} onClick={()=>{setSignup(true);setChallenge(null);}}>Crear cuenta</button><button className={!signup?'selected':''} onClick={()=>{setSignup(false);setChallenge(null);}}>Ya tengo cuenta</button></div><form onSubmit={submit}>{challenge?<><p>Introduce el código de seis cifras.</p>{challenge.demoCode&&<div className="notice">Código local de prueba: <strong>{challenge.demoCode}</strong></div>}<label className="field-label">Código<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required/></label></>:<><label className="field-label">Email<input name="email" type="email" autoComplete="email" required placeholder="tu@email.com"/></label>{signup&&<><label className="field-label">Tu nombre<input name="name" autoComplete="given-name" minLength={2} maxLength={40} required value={name} onChange={e=>setName(e.target.value)}/></label><label className="field-label">Fecha de nacimiento · solo mayores de 18<input name="birth" type="date" required value={birth} onChange={e=>setBirth(e.target.value)}/></label><label className="field-label">País<select name="country" required value={country} onChange={e=>setCountry(e.target.value)}><option value="">Elige tu país</option>{[['ES','España'],['PT','Portugal'],['FR','Francia'],['DE','Alemania'],['IT','Italia'],['IE','Irlanda'],['NL','Países Bajos'],['BE','Bélgica'],['AT','Austria']].map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label><label className="checkbox"><input name="terms" type="checkbox" required checked={terms} onChange={e=>setTerms(e.target.checked)}/>Acepto las <a href="/safety" target="_blank">normas de comunidad</a>.</label><p className="microcopy">La <a href="/privacy" target="_blank">información de privacidad</a> explica el tratamiento de datos; leerla no es un consentimiento.</p></>}</>}<button className="button primary" disabled={busy}>{challenge?'Entrar en NOW':'Recibir código'}<ArrowRight size={18}/></button></form><SocialLogin googleClientId={googleClientId} appleClientId={appleClientId} signup={signup} displayName={name} birthDate={birth} terms={terms} country={country} onDone={done}/>{demo&&<div className="demo-accounts"><span className="eyebrow">O EXPLORA CON UNA CUENTA FICTICIA</span>{['jose','ana','carlos','lucia'].map(n=><button key={n} disabled={busy} onClick={()=>void demoLogin(n+'@now.demo')}>{n==='jose'?'José':n==='lucia'?'Lucía':n[0].toUpperCase()+n.slice(1)}</button>)}</div>}</>;}
function MatchCard({match:m,seconds,busy,onRespond,onCheck,onShare,onSafety,onFinish,onAgain}:{match:MatchView;seconds:number;busy:boolean;onRespond:(r:'accepted'|'passed')=>void;onCheck:()=>void;onShare:()=>void;onSafety:()=>void;onFinish:()=>void;onAgain:()=>void}){const confirmed=m.state==='CONFIRMED',completed=m.state==='COMPLETED';return <div className="match-card"><span className="eyebrow">{completed?'UN RATO QUE CUENTA':confirmed?'CONFIRMADO. AHORA, A VIVIR.':'HAY UN GRUPO QUE ENCAJA CONTIGO'}</span><div className="match-emoji">{completed?<CheckCircle2 size={48}/>:<ActivityIcon id={m.activity.id}/>} </div><h2>{completed?'Un buen NOW.':confirmed?'Nos vemos fuera.':`${m.activity.label}. ¿NOW?`}</h2><div className="match-details"><span><Users size={18}/>{m.size} personas</span><span><Clock size={18}/>{time(m.scheduledAt)} – {time(m.endsAt)}</span><span><MapPin size={18}/>{m.distance}</span></div>{m.venue?<><div className="venue-card"><div className="venue-symbol"><MapPin/></div><div><span className="eyebrow">PUNTO DE ENCUENTRO PÚBLICO</span><h3>{m.venue.name}</h3><p>{m.venue.address}</p><small>{m.venue.accessible?'Accesible · ':''}{m.isDemo?'Lugar ficticio de demostración':'Lugar revisado'}</small></div></div><div className="participants">{m.participants.map(p=><div key={p.id}><span className="avatar">{p.displayName[0]}{p.checkedIn&&<i>✓</i>}</span><small>{p.displayName.split(' ')[0]}</small></div>)}</div></>:<div className="proposal-context"><ShieldCheck size={20}/><p>Lugar público. Intenciones compatibles.<small>Conocerás al grupo y el punto exacto cuando todos acepten.</small></p></div>}
 {!confirmed&&!completed?<><div className="countdown"><div style={{width:Math.min(100,seconds/90*100)+'%'}}/><span>{seconds===0?'Tiempo agotado. Actualizando…':m.myResponse==='accepted'?`Ya has dicho VOY · ${m.accepted}/${m.size} aceptaciones`:`Tienes ${seconds} segundos para responder`}</span></div>{m.myResponse==='accepted'?<div className="waiting"><span className="pulse"/>Esperando al resto del grupo…{m.isDemo&&<small>Los participantes ficticios responderán automáticamente.</small>}</div>:<div className="proposal-actions"><Button onClick={()=>onRespond('accepted')} disabled={busy||seconds<=0}>VOY <ArrowUpRight size={22}/></Button><Button secondary onClick={()=>onRespond('passed')} disabled={busy||seconds<=0}>Ahora paso</Button></div>}</>:confirmed?<><Button onClick={onCheck} disabled={busy||m.checkedIn}>{m.checkedIn?<><CheckCircle2 size={20}/>Ya estás aquí</>:<>Estoy aquí <MapPin size={20}/></>}</Button><div className="match-tools"><button className="text-button" onClick={onShare}><ArrowUpRight size={17}/>Compartir encuentro</button><button className="text-button" onClick={onSafety}><ShieldCheck size={17}/>Seguridad</button></div>{m.isDemo&&<button className="demo-finish" disabled={busy} onClick={onFinish}>Demo: simular final del encuentro <ArrowRight size={14}/></button>}</>:<><p className="muted">{m.checkedIn?'Has registrado tu llegada.':'No consta tu llegada a este encuentro.'}</p><Button onClick={onAgain}>Volver a Mi NOW <ArrowRight size={18}/></Button></>}
 </div>;}
function Safety({initialTarget,match,user,busy,act,after,toast,share}:{initialTarget:string;match:MatchView|null;user:UserView|null;busy:boolean;act:Action;after:()=>Promise<void>;toast:(s:string)=>void;share:()=>Promise<void>}){const [target,setTarget]=useState(initialTarget),[category,setCategory]=useState('safety');return <><div className="safety-intro"><ShieldCheck size={36}/><p>Si algo no te encaja, puedes irte. No necesitas explicarlo y no reducirá tu fiabilidad.</p></div><a className="emergency-link" href={user?.country==='US'?'tel:911':'tel:112'}>Emergencia inmediata · Llamar al {user?.country==='US'?'911':'112'} <ArrowUpRight size={18}/></a><p className="microcopy">NOW no es un servicio de emergencias. En España y la UE, llama al 112 si hay peligro inmediato.</p>{match&&user?<><Button secondary onClick={()=>void act(async()=>{await api.mutation('/v1/matches/'+match.id+'/leave');toast('Has salido del encuentro sin penalización.');await after();})} disabled={busy}>No me siento a gusto. Salir.</Button>{match.venue&&<button className="text-button" onClick={()=>void share()}>Compartir con alguien de confianza <ArrowUpRight size={17}/></button>}{match.state==='CONFIRMED'&&<button className="text-button" onClick={()=>void act(async()=>{await api.mutation('/v1/matches/'+match.id+'/venue');toast('Lugar actualizado para todo el grupo.');await after();})}>Cambiar de lugar por seguridad</button>}{match.participants.filter(p=>p.id!==user.id).length>0&&<form onSubmit={e=>{e.preventDefault();const details=String(new FormData(e.currentTarget).get('details'));void act(async()=>{await api.mutation('/v1/reports',{subjectId:target,matchId:match.id,category,details});toast('Reporte recibido. Se ha abierto un expediente de revisión.');await after();});}}><h3>Reportar o bloquear</h3><label className="field-label">Persona<select value={target} onChange={e=>setTarget(e.target.value)} required><option value="">Selecciona una persona</option>{match.participants.filter(p=>p.id!==user.id).map(p=><option value={p.id} key={p.id}>{p.displayName}</option>)}</select></label><label className="field-label">Motivo<select value={category} onChange={e=>setCategory(e.target.value)}>{[['safety','Seguridad'],['harassment','Acoso'],['violence','Violencia'],['discrimination','Discriminación'],['impersonation','Identidad falsa'],['underage','Posible menor de edad'],['spam','Spam'],['inappropriate','Comportamiento inapropiado'],['no_show','No asistencia reiterada'],['other','Otro']].map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label className="field-label">¿Qué ha ocurrido?<textarea name="details" minLength={5} maxLength={2000} required/></label><button className="button primary" disabled={busy||!target}>Enviar reporte</button><button type="button" className="button danger" disabled={busy||!target} onClick={()=>void act(async()=>{await api.mutation('/v1/users/'+target+'/block');toast('Persona bloqueada. No volveréis a coincidir.');await after();})}>Bloquear y salir</button></form>}</>:<ul className="safety-list"><li>Queda siempre en un lugar público.</li><li>Comparte el encuentro con alguien de confianza.</li><li>No envíes dinero ni datos privados.</li><li>Reportar y bloquear están disponibles en tu encuentro.</li></ul>}<a className="text-button" href="/safety">Normas y soporte <ArrowUpRight size={16}/></a></>;}
function Privacy({onWithdraw,user,busy,act,refresh,onInterest,onDeleted,toast}:{onWithdraw:()=>Promise<void>;user:UserView;busy:boolean;act:Action;refresh:()=>Promise<void>;onInterest:()=>void;onDeleted:()=>void;toast:(s:string)=>void}){const [confirm,setConfirm]=useState(false),[sessions,setSessions]=useState<{id:string;device_name:string;revoked:boolean;created_at:number}[]>([]),[blocks,setBlocks]=useState<{id:string;displayName:string}[]>([]),[cases,setCases]=useState<{id:string;action:string;rationale:string}[]>([]);useEffect(()=>{void api.request<typeof sessions>('/v1/sessions').then(setSessions);void api.request<typeof blocks>('/v1/blocks').then(setBlocks);void api.request<{cases:typeof cases}>('/v1/moderation/mine').then(x=>setCases(x.cases));},[]);return <><PageTitle eyebrow="TÚ DECIDES" title="Tu espacio. Tus límites." desc="Control sobre tus datos, tu disponibilidad y tus notificaciones."/><div className="settings-grid"><section className="surface"><h2>Sin ruido, por favor.</h2><p className="muted">Intereses: {(user.preferences.interests||[]).map(id=>id).join(', ')||'aún sin configurar'}</p><Button secondary onClick={onInterest}>Editar mis intereses</Button>{(['notifications','liquidity','analytics'] as const).map(k=><label className="setting-row" key={k}><span><strong>{k==='notifications'?'Notificaciones':k==='liquidity'?'Avisos de actividad':'Analítica opcional'}</strong><small>{k==='notifications'?'Propuestas y confirmaciones.':k==='liquidity'?'Solo cuando haya opciones compatibles.':'Métricas sin GPS ni mensajes privados.'}</small></span><input type="checkbox" checked={user.preferences[k]} onChange={e=>void act(async()=>{await api.request('/v1/preferences','PATCH',{[k]:e.target.checked});await refresh();})}/></label>)}<form className="quiet-hours" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(async()=>{await api.request('/v1/preferences','PATCH',{quietStart:+String(f.get('from')),quietEnd:+String(f.get('to'))});await refresh();toast('Horas de descanso guardadas.');});}}><h3>Horas de descanso</h3><div><label>Desde<input type="number" name="from" min={0} max={23} defaultValue={user.preferences.quietStart}/></label><label>Hasta<input type="number" name="to" min={0} max={23} defaultValue={user.preferences.quietEnd}/></label><button className="button secondary">Guardar</button></div><small>{user.preferences.timezone} · Los avisos de seguridad pueden llegar siempre.</small></form><h3>Ubicación efímera</h3><p className="muted">No guardamos recorridos. La celda aproximada se borra al caducar o confirmar tu intención.</p><Button secondary onClick={()=>void act(async()=>{await api.mutation('/v1/consents',{purpose:'location',granted:false});await onWithdraw();await refresh();toast('Ubicación retirada y búsqueda cancelada.');})}>Retirar permiso de ubicación</Button></section><section className="surface"><h2>Tu información, contigo.</h2><p className="muted">Exporta tus datos en JSON cuando quieras.</p><Button secondary onClick={()=>void act(async()=>{const data=await api.request('/v1/privacy/export');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='now-mis-datos.json';a.click();URL.revokeObjectURL(url);toast('Exportación descargada.');})}><Download size={18}/>Exportar mis datos</Button><h3>Sesiones y dispositivos</h3>{sessions.filter(s=>!s.revoked).map(s=><div className="session-row" key={s.id}><div>{s.device_name}<small>{new Date(Number(s.created_at)).toLocaleDateString('es-ES')}</small></div><button className="text-button" onClick={()=>void act(async()=>{await api.request('/v1/sessions/'+s.id,'DELETE');setSessions(sessions.map(x=>x.id===s.id?{...x,revoked:true}:x));toast('Sesión revocada.');})}>Revocar</button></div>)}<h3>Personas bloqueadas</h3>{blocks.length?blocks.map(b=><div className="session-row" key={b.id}>{b.displayName}<button className="text-button" onClick={()=>void act(async()=>{await api.request('/v1/blocks/'+b.id,'DELETE');setBlocks(blocks.filter(x=>x.id!==b.id));})}>Desbloquear</button></div>):<p className="muted">No has bloqueado a nadie.</p>}<a href="/privacy" className="text-button">Política y retención <ArrowUpRight size={16}/></a></section><section className="surface"><h2>Decisiones y apelaciones</h2>{cases.length?cases.map(c=><form key={c.id} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(async()=>{await api.mutation('/v1/appeals',{caseId:c.id,reason:String(f.get('reason'))});toast('Apelación registrada.');});}}><strong>{c.action}</strong><p>{c.rationale}</p><label className="field-label">Motivo de la apelación<textarea name="reason" minLength={10} maxLength={2000} required/></label><button className="button secondary">Presentar apelación</button></form>):<p className="muted">No hay decisiones de moderación sobre tu cuenta.</p>}</section><section className="surface delete-section"><h2>Salir también es una opción.</h2><p>Eliminar la cuenta borra tus datos operativos y revoca tus sesiones. Los expedientes de seguridad tienen una retención restringida.</p>{confirm?<><label className="field-label">Escribe ELIMINAR para confirmar<input id="delete-confirm" placeholder="ELIMINAR"/></label><button className="button danger" disabled={busy} onClick={()=>void act(async()=>{if((document.getElementById('delete-confirm') as HTMLInputElement).value!=='ELIMINAR')throw new Error('Escribe ELIMINAR para confirmar.');await api.request('/v1/account','DELETE');onDeleted();})}>Eliminar mi cuenta definitivamente</button></>:<button className="text-button danger-text" onClick={()=>setConfirm(true)}>Eliminar mi cuenta</button>}</section></div></>;}
