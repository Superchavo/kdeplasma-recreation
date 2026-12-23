import { categories, findApp } from './discover-catalog.js';
import { state, subscribe, enqueue, cancel, retry, publish, patchSettings, saveReview, saveSource, removeSource, installedApps, pendingUpdates, refreshMetadata, activeTransaction } from './discover-state.js';
import { renderPage } from './discover-pages.js';
import { esc, img, symbol, button, progress, appActions, stars } from './discover-ui.js';
import { discoverIcon } from './discover-assets.js';
import { downloadKritaScreenshots } from './discover-screenshot-download.js';
import { currentUser } from './auth-client.js';
// Categories that open a submenu in Discover's sidebar (the others have no subcategories there).
const withChildren=new Set(['Developer Tools','Games','Graphics','Internet','Multimedia','Science and Engineering','Application Addons','Plasma Addons']);
const markup=()=>'<div class="dc-app"><aside class="dc-sidebar"><div class="dc-searchbar"><label><input type="search" placeholder="Search…" aria-label="Search" autocomplete="off"><button data-dc="clear-search" aria-label="Clear search">'+symbol('edit-clear')+'</button></label></div><nav class="dc-categories" aria-label="Categories"></nav><button class="dc-activity" data-dc="transactions" hidden><span data-task-label>Tasks</span><progress max="100" value="0"></progress></button><nav class="dc-destinations" aria-label="Discover"></nav></aside><section class="dc-main"><header class="dc-header">'+button('browse','','open-menu-symbolic','aria-label="Show navigation"')+button('back','','go-previous','aria-label="Back"')+'<strong></strong><span class="dc-spacer"></span><span class="dc-header-status" role="status"></span><span class="dc-header-actions"></span></header><div class="dc-scroll" tabindex="-1"><div class="dc-content"></div></div></section><dialog class="dc-dialog"></dialog></div>';
function mount(element,shell){
 const root=element.querySelector('.dc-app'), content=root.querySelector('.dc-content'), search=root.querySelector('.dc-searchbar input'), scroll=root.querySelector('.dc-scroll'), dialog=root.querySelector('dialog');
 const startApp=findApp(shell.location);
 let view=startApp?{page:'details',id:startApp.id}:{page:state.settings.startup||'home'}, history=[], menu=null, searchTimer=0,refreshTimer=0,disposed=false;
 let screenshotAccessChecked=false,screenshotAccess=false,screenshotAccessPending=false;
 function syncScreenshotAccess(){
  const button=content.querySelector('[data-dc=download-screenshots]');if(!button)return;
  button.hidden=!(screenshotAccessChecked&&screenshotAccess&&view.page==='details'&&view.id==='krita');
  if(screenshotAccessChecked||screenshotAccessPending)return;screenshotAccessPending=true;
  currentUser().then(user=>{screenshotAccess=!!user?.isAdmin;}).catch(()=>{screenshotAccess=false;}).finally(()=>{screenshotAccessChecked=true;screenshotAccessPending=false;if(!disposed)syncScreenshotAccess();});
 }
 const refreshScreenshotAccess=()=>{screenshotAccessChecked=false;screenshotAccessPending=false;syncScreenshotAccess();};
 window.addEventListener('plasma:auth-changed',refreshScreenshotAccess);
 view.deselected=new Set();
 const nav=root.querySelector('.dc-categories'), destinations=root.querySelector('.dc-destinations');
 const cloneView=v=>({...v,deselected:new Set(v.deselected||[])});
 const navItem=(attrs,icon,label,current,arrow)=>'<button class="dc-nav-item" '+attrs+' '+(current?'aria-current="page"':'')+'>'+icon+'<span>'+esc(label)+'</span>'+(arrow?symbol('go-next'):'')+'</button>';
 function renderNav(){
  const cat=categories.find(c=>c.name===menu);
  const setHTML=(el,html)=>{if(el._dcHTML!==html){el._dcHTML=html;el.innerHTML=html;}};
  setHTML(nav,cat?navItem('data-dc="menu-back"',symbol('go-previous'),cat.name,false,false)+cat.children.map(ch=>navItem('data-dc="subcategory" data-category="'+esc(cat.name)+'" data-sub="'+esc(ch)+'"',img(cat.icon),ch,view.page==='category'&&view.subcategory===ch,false)).join('')
   :categories.map(c=>navItem('data-dc="category" data-category="'+esc(c.name)+'"',img(c.icon),c.name,view.page==='category'&&view.category===c.name,withChildren.has(c.name))).join(''));
  const n=pendingUpdates().length;
  const entries=[['home','Home','go-home'],['installed','Installed','view-list-details'],['settings','Settings','configure'],['about','About','help-about'],['updates',n?'Update ('+n+')':'Update','system-software-update']];
  setHTML(destinations,entries.map(([p,label,icon])=>navItem('data-dc="navigate" data-page="'+p+'"'+(p==='updates'&&n?' data-has-updates':''),symbol(icon),label,view.page===p,false)).join(''));
  const active=state.transactions.filter(t=>['running','queued'].includes(t.status));
  const activity=root.querySelector('.dc-activity');activity.hidden=!active.length;
  if(active.length){const t=active.find(t=>t.status==='running')||active[0];const label=active.length>1?active.length+' tasks':(t.kind==='remove'?'Removing ':t.kind==='update'?'Updating ':'Installing ')+t.name,labelEl=activity.querySelector('[data-task-label]');if(labelEl.textContent!==label)labelEl.textContent=label;activity.querySelector('progress').value=t.progress;}
  const placeholder=view.page==='category'||(view.page==='search'&&view.scope)?'Search in “'+(view.scope||view.subcategory||view.category)+'”…':'Search…';if(search.placeholder!==placeholder)search.placeholder=placeholder;
 }
 function render(){
  if(disposed)return;
  const focus=document.activeElement;
  const focusKey=focus&&root.contains(focus)&&focus!==search?{dc:focus.dataset.dc,id:focus.dataset.id,tx:focus.dataset.tx,filter:focus.dataset.filter,setting:focus.dataset.setting,source:focus.dataset.sourceToggle,check:focus.dataset.updateCheck}:null;
  const {title,html,actions=''}=renderPage(view);content.innerHTML=html;syncScreenshotAccess();
  root.querySelector('.dc-header strong').textContent=title;
  root.querySelector('.dc-header-actions').innerHTML=actions;
  root.querySelector('[data-dc="back"]').hidden=!history.length;
  shell.setTitle?.((title?title+' — ':'')+'Discover');
  root.querySelector('.dc-header-status').textContent=state.storageError?'Changes cannot be saved':'';
  renderNav();
  if(focusKey)[...root.querySelectorAll('button,select,input')].find(b=>focusKey.check?b.dataset.updateCheck===focusKey.check:focusKey.setting?b.dataset.setting===focusKey.setting:focusKey.source?b.dataset.sourceToggle===focusKey.source:focusKey.filter?b.dataset.filter===focusKey.filter:focusKey.dc&&b.dataset.dc===focusKey.dc&&b.dataset.id===focusKey.id&&b.dataset.tx===focusKey.tx)?.focus({preventScroll:true});
 }
 // Sidebar entries replace the page stack; opening an app pushes a page, as in Kirigami.
 function navigate(next,push=false){
  clearTimeout(searchTimer);
  if(push)history.push({...cloneView(view),scroll:scroll.scrollTop});else history=[];
  view={deselected:new Set(),...next};
  if(view.page!=='search')search.value='';
  root.classList.remove('dc-nav-open');render();scroll.scrollTop=next.scroll||0;
 }
 function back(){if(history.length){const old=history.pop();view=old;search.value=old.page==='search'?old.query:'';render();scroll.scrollTop=old.scroll||0;}}
 function runSearch(){
  const q=search.value.trim();
  if(!q){if(view.page==='search')navigate(view.scope?{page:'category',category:view.scopeCategory,subcategory:view.scopeSub}:{page:'home'});return;}
  const scope=view.page==='search'?{scope:view.scope,scopeCategory:view.scopeCategory,scopeSub:view.scopeSub}:view.page==='category'?{scope:view.subcategory||view.category,scopeCategory:view.category,scopeSub:view.subcategory}:{};
  navigate({page:'search',query:q,...scope});
 }
 function showDialog(title,body,onSubmit,label='OK',cancel=true){
  if(dialog.open)dialog.close();
  dialog.innerHTML='<form><h2>'+esc(title)+'</h2>'+body+'<footer>'+(cancel?button('dialog-close','Cancel'):'')+'<button type="submit" class="dc-primary">'+esc(label)+'</button></footer></form>';
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();const data=new FormData(e.currentTarget);if(onSubmit?.(data)===false)return;dialog.close();};
  dialog.showModal();
 }
 function imageDialog(item,index){
  const shots=item.screenshots?.length?item.screenshots:[item.preview];
  const i=(index%shots.length+shots.length)%shots.length;
  showDialog(item.name,'<div class="dc-expanded-image">'+(shots.length>1?'<button type="button" class="dc-round prev" data-shot-step="-1" aria-label="Previous">'+symbol('go-previous')+'</button>':'')+img(shots[i],'','Screenshot of '+item.name)+(shots.length>1?'<button type="button" class="dc-round next" data-shot-step="1" aria-label="Next">'+symbol('go-next')+'</button>':'')+'</div>',null,'Close',false);
  dialog.classList.add('dc-image-dialog');
  dialog.querySelectorAll('[data-shot-step]').forEach(b=>b.onclick=()=>imageDialog(item,i+Number(b.dataset.shotStep)));
  dialog.addEventListener('close',()=>dialog.classList.remove('dc-image-dialog'),{once:true});
 }
 function sourceDialog(id){
  const s=state.sources.find(s=>s.id===id);
  showDialog(s?'Edit Source':'Add Flatpak Source','<label>Flatpak repository URI:<input name="url" type="url" required placeholder="https://dl.flathub.org/repo/flathub.flatpakrepo" value="'+esc(s?.url||'')+'"></label><label>Name<input name="name" maxlength="80" value="'+esc(s?.name||'')+'"></label>',data=>{
   let url;try{url=new URL(data.get('url'));}catch{return false;}
   if(!['https:','http:'].includes(url.protocol)){const f=dialog.querySelector('[name=url]');f.setCustomValidity('Use an HTTP or HTTPS address.');f.reportValidity();return false;}
   const name=data.get('name').trim()||url.hostname;
   saveSource({id:s?.id||'custom-'+crypto.randomUUID(),name,url:url.href,type:s?.type||'Flatpak',description:name,enabled:s?s.enabled:true,available:true});
  },s?'Save':'Add');
  dialog.querySelector('[name=url]').addEventListener('input',e=>e.target.setCustomValidity(''));
 }
 function reviewsDialog(a){
  const own=state.reviews[a.id]||[];
  showDialog('Reviews for '+a.name,'<div class="dc-review-summary"><strong>'+a.rating.toFixed(1)+'</strong>'+stars(a)+'<span>'+(a.ratingCount+own.length).toLocaleString('en-US')+' ratings</span></div><div class="dc-reviews dc-reviews-all">'+(content.querySelector('.dc-reviews')?.innerHTML||'')+'</div>',null,'Close',false);
 }
 const scrollShots=dir=>{const strip=content.querySelector('.dc-shots');strip?.scrollBy({left:dir*strip.clientWidth*.8,behavior:'smooth'});};
 root.addEventListener('click',e=>{
  if(e.target.closest('.dc-expanded-image'))return;
  const b=e.target.closest('[data-dc]');if(!b)return;
  const action=b.dataset.dc,id=b.dataset.id,a=findApp(id);
  if(action==='navigate'){menu=null;navigate({page:b.dataset.page});}
  else if(action==='category'){const c=b.dataset.category;if(withChildren.has(c))menu=c;navigate({page:'category',category:c});}
  else if(action==='subcategory')navigate({page:'category',category:b.dataset.category,subcategory:b.dataset.sub});
  else if(action==='menu-back'){menu=null;renderNav();}
  else if(action==='details')navigate({page:'details',id},true);
  else if(action==='back')back();
  else if(action==='browse')root.classList.toggle('dc-nav-open');
  else if(action==='clear-search'){search.value='';runSearch();search.focus();}
  else if(action==='download-screenshots'){
   const downloadButton=b;downloadButton.disabled=true;downloadButton.textContent='Preparing…';
   downloadKritaScreenshots().then(()=>{root.querySelector('.dc-header-status').textContent='Screenshots downloaded';}).catch(error=>{root.querySelector('.dc-header-status').textContent=error.message||'Could not download screenshots';}).finally(()=>{downloadButton.disabled=false;downloadButton.textContent='Download screenshots';});
  }
  else if(action==='install')enqueue(id);
  else if(action==='open'&&state.installed[id])shell.launch(a.launch);
  else if(action==='remove')enqueue(id,'remove');
  else if(action==='cancel')cancel(b.dataset.tx);
  else if(action==='retry')retry(b.dataset.tx);
  else if(action==='transactions')navigate({page:'transactions'});
  else if(action==='update-selected')pendingUpdates().filter(u=>!view.deselected.has(u.id)).forEach(u=>enqueue(u.id,'update'));
  else if(action==='restart')window.dispatchEvent(new CustomEvent('plasma:power-action',{detail:{action:'restart'}}));
  else if(action==='refresh'){
   if(refreshTimer)return;
   root.querySelector('.dc-header-status').textContent='Fetching updates…';b.disabled=true;
   refreshTimer=setTimeout(()=>{refreshTimer=0;refreshMetadata();},1100);
  }
  else if(action==='add-source')sourceDialog();
  else if(action==='edit-source')sourceDialog(id);
  else if(action==='make-default')patchSettings({preferredSource:id});
  else if(action==='remove-source')removeSource(id);
  else if(action==='prev-shot'||action==='next-shot')scrollShots(action==='next-shot'?1:-1);
  else if(action==='expand-shot')imageDialog(findApp(view.id),Number(b.dataset.index));
  else if(action==='all-reviews')reviewsDialog(a);
  else if(action==='write-review')showDialog('Reviewing '+a.name,'<label>Rating<select name="rating">'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+'★'.repeat(n)+'☆'.repeat(5-n)+'</option>').join('')+'</select></label><label>Name:<input name="author" value="plasma" maxlength="40"></label><label>Title:<input name="title" maxlength="80" required></label><label>Review:<textarea name="review" required minlength="8" maxlength="2000" rows="5"></textarea></label>',data=>{const text=data.get('review').trim();if(text.length<8){const field=dialog.querySelector('textarea');field.setCustomValidity('Please write a longer review.');field.reportValidity();return false;}saveReview(id,Number(data.get('rating')),text,data.get('title').trim(),data.get('author').trim()||'plasma');},'Submit Review');
  else if(action==='dialog-close')dialog.close();
 });
 root.addEventListener('input',e=>{
  if(e.target===search){clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,250);}
  else if(e.target.matches('.dc-dialog textarea'))e.target.setCustomValidity('');
  else if(e.target.hasAttribute('data-local-search')){const value=e.target.value,pos=e.target.selectionStart;view.localQuery=value;render();const input=content.querySelector('[data-local-search]');input.focus();try{input.setSelectionRange(pos,pos);}catch{}}
 });
 root.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.filter){view[t.dataset.filter]=t.value;render();}
  if(t.dataset.setting)patchSettings({[t.dataset.setting]:t.type==='checkbox'?t.checked:t.value});
  if(t.dataset.sourceToggle)saveSource({id:t.dataset.sourceToggle,enabled:t.checked});
  if(t.dataset.updateCheck){if(t.checked)view.deselected.delete(t.dataset.updateCheck);else view.deselected.add(t.dataset.updateCheck);render();}
  if(t.hasAttribute('data-update-all')){view.deselected=t.checked?new Set():new Set(pendingUpdates().map(u=>u.id));render();}
 });
 root.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='f'){e.preventDefault();root.classList.add('dc-nav-open');search.focus();search.select();}
  if(e.key==='Escape'&&!dialog.open){e.preventDefault();e.stopPropagation();if(search.value&&e.target===search){search.value='';runSearch();}else if(root.classList.contains('dc-nav-open'))root.classList.remove('dc-nav-open');else back();}
  if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();back();}
  if(e.target===search&&e.key==='Enter'){e.preventDefault();clearTimeout(searchTimer);runSearch();content.querySelector('.dc-app-link')?.focus();}
  if(['ArrowDown','ArrowUp'].includes(e.key)&&(e.target===search||e.target.classList.contains('dc-app-link'))){const links=[...content.querySelectorAll('.dc-app-link')];if(links.length){e.preventDefault();const i=links.indexOf(e.target);links[Math.max(0,Math.min(links.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus();}}
 });
 root.addEventListener('error',e=>{if(e.target.tagName==='IMG'){e.target.classList.add('dc-image-failed');e.target.alt='';}},true);
 let wasRestart=state.restartRequired;
 const unsubscribe=subscribe(type=>{
  if(state.restartRequired&&!wasRestart&&state.settings.autoRestart&&!state.transactions.some(t=>['running','queued'].includes(t.status))){window.dispatchEvent(new CustomEvent('plasma:power-action',{detail:{action:'restart'}}));}
  wasRestart=state.restartRequired;
  if(type!=='progress'){render();return;}
  const focusedTransaction=root.contains(document.activeElement)&&document.activeElement.dataset.dc==='cancel'?document.activeElement.dataset.tx:null;
  renderNav();
  const patch=(n,html)=>{const p=n.querySelector(':scope>.dc-progress'),tmp=document.createElement('div');tmp.innerHTML=html;const np=tmp.querySelector(':scope>.dc-progress');
   if(p&&np&&tmp.children.length===1&&n.children.length===1){const s=p.querySelector('span'),ns=np.querySelector('span');if(s.innerHTML!==ns.innerHTML)s.innerHTML=ns.innerHTML;p.querySelector('progress').value=np.querySelector('progress').value;return;}
   if(n.innerHTML!==tmp.innerHTML)n.innerHTML=html;};
  root.querySelectorAll('[data-actions]').forEach(n=>{const a=findApp(n.dataset.actions);if(a)patch(n,appActions(a,view.page==='details'?'details':view.page==='installed'?'installed':'list'));});
  root.querySelectorAll('[data-update-action]').forEach(n=>{const t=activeTransaction(n.dataset.updateAction);if(t)patch(n,progress(t));});
  root.querySelectorAll('[data-transaction]').forEach(n=>{const t=state.transactions.find(t=>t.id===n.dataset.transaction);if(t&&['queued','running'].includes(t.status))patch(n,progress(t));});
  if(focusedTransaction)root.querySelector('[data-dc=cancel][data-tx="'+focusedTransaction+'"]')?.focus({preventScroll:true});
 });
 const onNavigate=e=>{menu=null;navigate(findApp(e.detail)?{page:'details',id:e.detail}:{page:'home'});};element.addEventListener('discover:navigate',onNavigate);
 // The shell owns move/resize/maximize. Save only normal geometry, not maximized bounds.
 let geometryTimer;
 const saveGeometry=()=>{if(element.classList.contains('is-maximized')||!element.isConnected||element.hidden||element.getAnimations?.().some(a=>a.playState==='running'))return;const r=element.getBoundingClientRect();try{localStorage.setItem('plasma-discover-geometry',JSON.stringify({left:r.left,top:r.top,width:r.width,height:r.height}));}catch{}};
 try{const g=JSON.parse(localStorage.getItem('plasma-discover-geometry'));if(g&&g.width>250&&g.height>180&&Object.values(g).every(Number.isFinite)){Object.assign(element.style,{width:Math.min(g.width,innerWidth-24)+'px',height:Math.min(g.height,innerHeight-68)+'px',left:Math.max(0,Math.min(g.left,innerWidth-Math.min(g.width,innerWidth-24)))+'px',top:Math.max(0,Math.min(g.top,innerHeight-68-Math.min(g.height,innerHeight-68)))+'px',transform:'none'});}}catch{}
 const saveLater=()=>{clearTimeout(geometryTimer);geometryTimer=setTimeout(saveGeometry,250);};
 const observer=new ResizeObserver(saveLater);observer.observe(element);window.addEventListener('pointerup',saveLater);
 if(state.settings.checkUpdates==='startup'){state.lastRefresh=new Date().toISOString();publish();}
 render();
 return ()=>{saveGeometry();disposed=true;unsubscribe();observer.disconnect();window.removeEventListener('pointerup',saveLater);window.removeEventListener('plasma:auth-changed',refreshScreenshotAccess);clearTimeout(geometryTimer);clearTimeout(searchTimer);clearTimeout(refreshTimer);element.removeEventListener('discover:navigate',onNavigate);if(dialog.open)dialog.close();};
}
export const discoverApp={title:'Discover',icon:discoverIcon,render:markup,mount};

export function installDiscoverIntegration(shell,refreshLauncher){
 shell.addDesktopShortcut?.('Discover','discover',discoverIcon);
 const sync=()=>{
  const grid=document.querySelector('.launcher-app-grid');
  grid.querySelectorAll('[data-discover-installed]').forEach(n=>{if(!state.installed[n.dataset.discoverInstalled])n.remove();});
  for(const a of installedApps()){
   if(a.kind!=='application'||grid.querySelector('[data-app="'+(a.launch||a.id)+'"],[data-discover-installed="'+a.id+'"]'))continue;
   const b=document.createElement('button');b.className='app-entry';b.dataset.discoverInstalled=a.id;b.dataset.name=(a.name+' '+a.summary+' '+a.keywords).toLowerCase();b.dataset.categories='all '+({Graphics:'graphics',Games:'games',Internet:'internet','System Settings':'system'}[a.category]||'utilities');
   b.title=a.name;b.innerHTML='<span class="app-symbol">'+img(a.icon)+'</span><span>'+esc(a.name)+'</span>';
   b.addEventListener('click',()=>shell.open(a.launch||'discover',a.launch?undefined:a.id));grid.append(b);
  }
  refreshLauncher();
 };
 subscribe(type=>{if(type!=='progress')sync();});sync();
}
