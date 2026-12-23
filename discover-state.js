import { catalog, findApp, initialSources, initialUpdates } from './discover-catalog.js';
const key='plasma-discover-v1';
const defaults={installed:Object.fromEntries(['dolphin','konsole','kcalc','firefox','gwenview','kmines','krita','gcompris','kdenlive'].map(id=>[id,{version:initialUpdates.find(u=>u.app===id)?.current||findApp(id).version,date:'2025-07-01'}])),sources:initialSources,updates:initialUpdates,transactions:[],reviews:{},settings:{startup:'home',sort:'featured',showRatings:true,searchDescriptions:true,preferredSource:'fedora',autoUpdate:false,notifyUpdates:true,checkUpdates:'startup',compact:false,autoRestart:false},restartRequired:false,lastRefresh:null};
let saved;try{saved=JSON.parse(localStorage.getItem(key));}catch{}
export const state={...structuredClone(defaults),...saved,settings:{...defaults.settings,...saved?.settings}};
// Apps added to this desktop later start out installed for existing saves too.
if(!state.seeded?.includes('gwenview')){for(const id of ['gwenview','kmines'])state.installed[id]||={version:findApp(id).version,date:'2025-07-01'};state.seeded=['gwenview'];}
if(!state.seeded?.includes('krita')){state.installed.krita||={version:findApp('krita').version,date:'2025-07-01'};state.seeded=[...(state.seeded||[]),'krita'];}
if(!state.seeded?.includes('gcompris')){state.installed.gcompris||={version:findApp('gcompris').version,date:'2025-07-01'};state.seeded=[...(state.seeded||[]),'gcompris'];}
if(!state.seeded?.includes('kdenlive')){state.installed.kdenlive||={version:findApp('kdenlive').version,date:'2025-07-01'};state.seeded=[...(state.seeded||[]),'kdenlive'];}
state.transactions=state.transactions.map(t=>['queued','running'].includes(t.status)?{...t,status:'queued',progress:0,phase:'Queued'}:t);
const listeners=new Set();let timer=null;
export const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
export function publish(type='change'){
 try{localStorage.setItem(key,JSON.stringify(state));state.storageError=false;}catch{state.storageError=true;}
 for(const fn of listeners)fn(type);
}
export const notify=(body,error=false)=>window.showKdeNotification?.({app:'Discover',title:error?'Discover':'Discover',body});
export const sourceFor=a=>state.sources.find(s=>s.id===(typeof a==='string'?a:a.source));
export const available=a=>!!sourceFor(a)?.enabled&&!!sourceFor(a)?.available;
export const visibleCatalog=()=>catalog.filter(available);
export const activeTransaction=id=>state.transactions.find(t=>t.target===id&&['queued','running'].includes(t.status));
export const installedApps=()=>catalog.filter(a=>state.installed[a.id]);
export const pendingUpdates=()=>state.updates.filter(u=>(!u.app||state.installed[u.app])&&(!u.source||sourceFor(u.source)?.enabled));
export function searchCatalog(q,items=visibleCatalog()){
 const words=q.toLocaleLowerCase().trim().split(/\s+/);
 return items.filter(a=>words.every(w=>[a.name,a.category,a.subcategory,a.developer,a.appId,a.keywords,sourceFor(a)?.name,sourceFor(a)?.type,state.settings.searchDescriptions?a.summary+' '+a.description.join(' '):''].join(' ').toLocaleLowerCase().includes(w)));
}
function end(t,status,error){t.status=status;t.error=error||'';t.phase=status==='completed'?'Completed':status==='cancelled'?'Cancelled':'Failed';t.finished=new Date().toISOString();publish();}
function finish(t){
 const a=findApp(t.target);
 if(t.kind==='install')state.installed[a.id]={version:a.version,date:new Date().toISOString()};
 if(t.kind==='remove'){delete state.installed[a.id];state.updates=state.updates.filter(u=>u.app!==a.id);}
 if(t.kind==='update'){
  const u=state.updates.find(u=>u.id===t.target);
  if(u){if(u.app&&state.installed[u.app])state.installed[u.app].version=u.next;if(u.restart)state.restartRequired=true;state.updates=state.updates.filter(x=>x.id!==u.id);}
 }
 t.progress=100;end(t,'completed');
}
function tick(){
 let t=state.transactions.find(t=>t.status==='running');
 if(!t){t=state.transactions.find(t=>t.status==='queued');if(!t){clearInterval(timer);timer=null;return;}t.status='running';t.phase='Resolving dependencies';publish();return;}
 const a=findApp(t.target), u=state.updates.find(u=>u.id===t.target);
 const source=t.kind==='install'?sourceFor(a):t.kind==='update'?sourceFor(u?.source||(u?.app?findApp(u.app):'fedora')):null;
 if(t.kind!=='remove'&&(!source?.available||!source?.enabled)){
  end(t,'failed','The source is disabled. Enable it in Settings, then try again.');notify('Could not '+(t.kind==='update'?'update ':'install ')+t.name+'. The source is disabled.',true);return;
 }
 try{
  t.progress=Math.min(100,t.progress+(t.kind==='remove'?12:5));
  t.phase=t.kind==='remove'?'Removing files':t.progress<10?'Resolving dependencies':t.progress<65?'Downloading':t.progress<90?'Installing':'Configuring';
  if(t.progress===100)finish(t);else publish('progress');
 }catch(e){end(t,'failed','The transaction could not be completed.');notify(t.error,true);}
}
function run(){if(!timer)timer=setInterval(tick,380);}
export function enqueue(target,kind='install'){
 if(activeTransaction(target))return;
 const a=findApp(target),u=state.updates.find(u=>u.id===target);
 if(kind==='install'&&(!a||state.installed[target]))return;
 if(kind==='remove'&&(!a||!state.installed[target]))return;
 if(kind==='update'&&!u)return;
 state.transactions.push({id:crypto.randomUUID(),target,kind,name:(a||u).name,size:(a||u).size,status:'queued',phase:'Queued',progress:0,started:new Date().toISOString()});
 if(state.transactions.length>80){const i=state.transactions.findIndex(t=>!['running','queued'].includes(t.status));if(i>=0)state.transactions.splice(i,1);}
 publish();run();
}
export function cancel(id){const t=state.transactions.find(t=>t.id===id);if(t&&['running','queued'].includes(t.status))end(t,'cancelled');}
export function retry(id){const t=state.transactions.find(t=>t.id===id);if(t)enqueue(t.target,t.kind);}
export function patchSettings(patch){Object.assign(state.settings,patch);publish('settings');}
export function refreshMetadata(){state.lastRefresh=new Date().toISOString();publish();}
export function saveReview(id,rating,text,title='',author='plasma'){(state.reviews[id]||=[]).unshift({rating,text,title,author,date:new Date().toISOString()});publish();}
export function saveSource(source){
 const current=state.sources.find(s=>s.id===source.id);
 if(current)Object.assign(current,source);
 else {
  const known=initialSources.find(s=>s.available&&source.url?.replace(/\/$/,'')===s.url.replace(/\/$/,''));
  const restored=known&&state.sources.find(s=>s.id===known.id);
  if(restored)Object.assign(restored,{...source,id:known.id,builtin:true});
  else state.sources.push({...source,id:known?.id||source.id,enabled:true,available:true,builtin:!!known});
 }
 publish('sources');
}
export function removeSource(id){state.sources=state.sources.filter(s=>s.id!==id);if(state.settings.preferredSource===id)state.settings.preferredSource=state.sources.find(s=>s.available&&s.enabled)?.id||'';publish('sources');}
run();
