'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Beer,BookOpen,ChevronRight,Clock,Coffee,Compass,
 Dumbbell,Footprints,Gamepad2,Globe2,Lock,MapPin,Music,Shuffle,Trees,Users,
 Utensils,Accessibility,ShieldCheck,type LucideIcon} from 'lucide-react';
import type {Activity,UserView,Visibility,IntentInput} from '../../../packages/types/src/index';

const icons:Record<string,LucideIcon>={coffee:Coffee,social:Beer,food:Utensils,
 sport:Dumbbell,move:Footprints,study:BookOpen,game:Gamepad2,music:Music,walk:Trees,surprise:Shuffle};

export function ActivityIcon({id}:{id:string}){
 const Icon=icons[id]??Compass;
 return <span className="activity-icon" data-kind={id}><Icon size={24} strokeWidth={1.8} aria-hidden="true"/></span>;
}

const durations=[[30,'30 min'],[60,'1 hora'],[90,'1 h 30 min'],[120,'2 horas'],[240,'4 horas']] as const;
const starts=[0,15,30,60] as const;
const titles=['Elige una actividad','¿Qué tipo de plan?','¿Cuánto tiempo tienes?','¿Con quién te apetece quedar?'];
export type Plan=Omit<IntentInput,'location'>;

type Props={
 activities:Activity[];
 user:UserView;
 flags:Record<string,boolean>;
 busy:boolean;
 onStart:(plan:Plan)=>void;
 onJoin:()=>void;
};

export function PlanBuilder({activities,user,flags,busy,onStart,onJoin}:Props){
 const [step,setStep]=useState(0);
 const [activity,setActivity]=useState('');
 const [subtype,setSubtype]=useState('');
 const [radius,setRadius]=useState(user.preferences.radius);
 const [accessible,setAccessible]=useState(false);
 const [minutes,setMinutes]=useState<Plan['minutes']>(60);
 const [startsIn,setStartsIn]=useState<typeof starts[number]>(0);
 const heading=useRef<HTMLHeadingElement>(null);
 const previous=useRef(step);
 useEffect(()=>{
  if(previous.current!==step)heading.current?.focus();
  previous.current=step;
 },[step]);
 const selected=activities.find(a=>a.id===activity);
 const detail=selected?.options.find(o=>o.id===subtype);
 const available=activities.filter(a=>a.id!=='surprise'||flags.surprise_mode);
 const priority=(a:Activity)=>a.id==='surprise'?2:user.preferences.interests.includes(a.id)?0:1;
 const communities=user.communities.filter(c=>c.verified);
 const start=(visibility:Visibility,communityId?:string)=>{
  onStart({activity,subtype,minutes,startsIn,radius,accessible,visibility,communityId,budget:1});
 };
 const when=startsIn?'En '+startsIn+' min':'Ahora';
 return <div className="plan-builder">
  <div className="step-bar">
   <span>PASO {step+1} DE 4</span>
   <div aria-hidden="true">{titles.map((label,n)=><i className={n<=step?'on':''} key={label}/>)}</div>
   {step>0&&<button className="text-button" onClick={()=>setStep(step-1)}><ArrowLeft size={16}/>Atrás</button>}
  </div>
  <h2 tabIndex={-1} ref={heading}>{titles[step]}</h2>
  {step>0&&<div className="plan-recap" aria-label="Tu selección">
   <button onClick={()=>setStep(0)}><ActivityIcon id={activity}/>{selected?.label}</button>
   {step>1&&<button onClick={()=>setStep(1)}>{detail?.label}</button>}
   {step===3&&<button onClick={()=>setStep(2)}><Clock size={16}/>{when} · {minutes} min</button>}
  </div>}
  {step===0?<div className="activity-grid">
   {available.sort((a,b)=>priority(a)-priority(b)).map(a=>
    <button className={'activity-tile '+(a.id==='surprise'?'surprise':'')} key={a.id}
     onClick={()=>{setActivity(a.id);setSubtype('');setStep(1);}}>
     <ActivityIcon id={a.id}/><strong>{a.label}</strong><ArrowUpRight size={16}/>
    </button>)}
   {!available.length&&<p>No hay actividades disponibles en este momento.</p>}
  </div>:step===1?<div className="plan-options">
   {selected?.options.map(option=><button key={option.id} onClick={()=>{setSubtype(option.id);setStep(2);}}>
    <strong>{option.label}</strong><ChevronRight size={18}/></button>)}
   {!selected?.options.length&&<p>Esta actividad aún no tiene opciones. Vuelve atrás y elige otra.</p>}
  </div>:step===2?<>
   <fieldset className="choice-row"><legend>¿Cuándo empiezas?</legend>
    {starts.map(n=><button key={n} aria-pressed={startsIn===n} onClick={()=>setStartsIn(n)}>{n?'En '+n+' min':'Ahora'}</button>)}
   </fieldset>
   <div className="plan-options">
    {durations.map(([n,label])=><button key={n} onClick={()=>{setMinutes(n);setStep(3);}}>
     <Clock size={19}/><strong>{label}</strong><ChevronRight size={18}/></button>)}
   </div>
  </>:<>
   <div className="scope-list">
    <button disabled={busy} onClick={()=>start('friends')}><Users/><strong>Mis amigos</strong><ChevronRight/></button>
    {flags.friend_of_friend&&<button disabled={busy} onClick={()=>start('fof')}><Users/><strong>Amigos de amigos</strong><ChevronRight/></button>}
    {flags.community_matching&&(communities.length?communities.map(c=>
     <button key={c.id} disabled={busy} onClick={()=>start('community',c.id)}>
      <Compass/><span><strong>Mi comunidad</strong><small>{c.name}</small></span><ChevronRight/>
     </button>):<button onClick={onJoin}><Compass/><strong>Unirme a una comunidad</strong><ChevronRight/></button>)}
    {flags.open_strangers_matching&&<button disabled={busy} onClick={()=>start('open')}>
     <Globe2/><span><strong>Abierto</strong><small>Requiere verificación de edad y teléfono.</small></span><ChevronRight/>
    </button>}
   </div>
   <p className="plan-hint"><ShieldCheck size={18}/>Revisa tu plan antes de activar la búsqueda.</p>
  </>}
  {step===0&&<>
   <fieldset className="choice-row"><legend><MapPin size={16}/>Distancia máxima</legend>
    {[...new Set([1000,2000,3000,5000,user.preferences.radius])].sort((a,b)=>a-b).map(n=>
     <button key={n} aria-pressed={radius===n} onClick={()=>setRadius(n)}>{(n/1000).toLocaleString('es-ES')} km</button>)}
   </fieldset>
   <label className="accessible-toggle"><Accessibility size={19}/>Solo lugares accesibles
    <input type="checkbox" checked={accessible} onChange={e=>setAccessible(e.target.checked)}/>
   </label>
   <p className="plan-hint"><Lock size={16}/>Te pediremos la ubicación al activar el radar.</p>
  </>}
 </div>;
}

const samples=[
 {id:'coffee',label:'Café',title:'Un café tranquilo',time:'30 min'},
 {id:'walk',label:'Paseo',title:'Una vuelta por el parque',time:'1 hora'},
 {id:'game',label:'Juegos',title:'Juegos de mesa',time:'2 horas'}
];

export function Preview(){
 const [sample,choose]=useState(samples[0]);
 return <section className="hero-radar" aria-label="Ejemplo de un plan">
  <div className="preview-heading">PRUEBA UN EJEMPLO</div>
  <div className="preview-choices">{samples.map(item=>
   <button key={item.id} aria-pressed={item===sample} onClick={()=>choose(item)}>{item.label}</button>)}</div>
  <Radar active featured={sample.id}/>
  <div className="preview-ticket" aria-live="polite">
   <ActivityIcon id={sample.id}/><div><strong>{sample.title}</strong><small>{sample.time} · 3–6 personas · Lugar público</small></div>
  </div>
 </section>;
}

export function Radar({active=false,featured}:{active?:boolean;featured?:string}){
 return <div className={'radar-art '+(active?'scanning':'')} aria-hidden="true">
  <div className="radar-grid"/><div className="orbit o1"/><div className="orbit o2"/><div className="orbit o3"/>
  <div className="radar-sweep"/>
  <div className="radar-core">{featured?<ActivityIcon id={featured}/>:<><span>n</span><i/></>}</div>
  {['coffee','music','walk','game'].map((id,i)=><span className={'orb orb'+(i+1)} key={id}><ActivityIcon id={id}/></span>)}
 </div>;
}
