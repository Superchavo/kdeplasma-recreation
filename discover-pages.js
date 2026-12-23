// Pages follow Plasma 6 Discover (plasma/discover, discover/qml): Home sections, category lists,
// ApplicationPage, UpdatesPage, SourcesPage (Settings) and the Kirigami About page.
import { catalog, categories, findApp } from './discover-catalog.js';
import { state, visibleCatalog, searchCatalog, installedApps, pendingUpdates, sourceFor, activeTransaction, available } from './discover-state.js';
import { discoverIcon, breezeIcon } from './discover-assets.js';
import { esc, img, symbol, button, empty, stars, ratingLine, progress, appActions, appList, appCard, options } from './discover-ui.js';

const apps=()=>visibleCatalog().filter(a=>a.kind==='application');
const top=(list,n=6)=>list.slice(0,n);
const byRating=(a,b)=>b.rating-a.rating||b.ratingCount-a.ratingCount;
const sortSelect=(view,values,current)=>'<label class="dc-sort">Sort: <select data-filter="sort" aria-label="Sort">'+options(values,current)+'</select></label>';

function homePage(){
 const list=apps();
 const pick=ids=>ids.map(findApp).filter(a=>a&&list.includes(a));
 const sections=[
  ['Most Popular',top([...list].sort((a,b)=>b.ratingCount-a.ratingCount))],
  ['Newly Published & Recently Updated',top(pick(['kdenlive','krita','kate','okular','elisa','gcompris','kstars','filelight']))],
  ["Editor's Choice",top(pick(['krita','kdenlive','okular','kate','gcompris','kstars']))],
  ['Highest-Rated Games',top(list.filter(a=>a.category==='Games').sort(byRating))],
  ['Highest-Rated Developer Tools',top(list.filter(a=>a.category==='Developer Tools').sort(byRating))]
 ].filter(([,items])=>items.length);
 return {title:'Home',html:sections.length?sections.map(([h,items])=>'<section class="dc-home-section"><h2>'+esc(h)+'</h2><div class="dc-grid">'+items.map(appCard).join('')+'</div></section>').join(''):empty('Nothing found','')};
}

function listPage(view){
 let items=visibleCatalog(),title='Home',context='list';
 const sortValues=[['name','Name'],['rating','Rating'],['size','Size'],['release','Release Date']];
 let sort=view.sort;
 if(view.page==='category'){
  title=view.subcategory||view.category;
  items=items.filter(a=>a.category===view.category&&(!view.subcategory||a.subcategory===view.subcategory));
  sort||='rating';
 }
 if(view.page==='search'){title='Search: '+view.query;items=searchCatalog(view.query);sortValues.unshift(['relevance','Relevance']);sort||='relevance';}
 if(view.page==='installed'){title='Installed';items=searchCatalog(view.localQuery||'',installedApps());context='installed';sort||='name';}
 if(sort==='name')items.sort((a,b)=>a.name.localeCompare(b.name));
 if(sort==='rating')items.sort(byRating);
 if(sort==='size')items.sort((a,b)=>b.size-a.size);
 const filter=view.page==='installed'?'<div class="dc-filters"><input type="search" data-local-search value="'+esc(view.localQuery||'')+'" placeholder="Search in installed apps…" aria-label="Search in installed apps"></div>':'';
 const none=view.page==='search'?empty('Nothing found','Try a different search term.'):view.page==='installed'?empty('Nothing installed',''):empty('Nothing found','');
 return {title,actions:sortSelect(view,sortValues,sort),html:filter+(items.length?appList(items,context):none)};
}

function detailsPage(view){
 const a=findApp(view.id);if(!a)return {title:'',html:empty('Could not find the application','')};
 const shots=a.screenshots?.length?a.screenshots:a.preview?[a.preview]:[];
 const kde=a.developer==='KDE';
 const own=state.reviews[a.id]||[];
 const seeded=[
  {name:'Sam',rating:5,date:'2025-07-02',title:'Does exactly what I need',text:'Fast, simple and fits right in with the rest of my Plasma desktop.'},
  {name:'Lena K.',rating:4,date:'2025-06-28',title:'Very good',text:'The core features work well for everyday tasks. A few advanced options take some time to find.'},
  {name:'Marco',rating:5,date:'2025-05-11',title:'Great app',text:'Been using it for years and it keeps getting better.'}
 ];
 const reviews=[...own.map(r=>({name:r.author||'plasma',rating:r.rating,date:r.date,title:r.title||'',text:r.text})),...seeded];
 const info=[['Version',state.installed[a.id]?.version||a.version],['Size',(state.installed[a.id]?a.installedSize:a.size)+' MiB'],['Distributed by',sourceFor(a)?.name||'Unknown'],['License',a.license],['Content Rating','All Ages']];
 const gallery=shots.length?'<section class="dc-carousel">'+(shots.length>1?'<button type="button" class="dc-round prev" data-dc="prev-shot" aria-label="Previous">'+symbol('go-previous')+'</button>':'')+'<div class="dc-shots">'+shots.map((s,i)=>'<button type="button" class="dc-shot" data-dc="expand-shot" data-index="'+i+'" aria-label="Screenshot '+(i+1)+'">'+img(s,'','Screenshot of '+a.name)+'</button>').join('')+'</div>'+(shots.length>1?'<button type="button" class="dc-round next" data-dc="next-shot" aria-label="Next">'+symbol('go-next')+'</button>':'')+'</section>':'';
 const links=[['Homepage',a.website],kde&&['Donate','https://kde.org/donate'],kde&&['Report a Problem','https://bugs.kde.org/'],kde&&['Get Help','https://discuss.kde.org/']].filter(Boolean);
 const reviewHtml=reviews.slice(0,3).map(r=>'<article class="dc-review"><div class="dc-review-head">'+stars(r)+'<time>'+esc(new Date(r.date).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'}))+'</time></div>'+(r.title?'<b>'+esc(r.title)+'</b>':'')+'<p>'+esc(r.text)+'</p><small>'+esc(r.name)+'</small></article>').join('');
 return {title:a.name,html:
  '<div class="dc-detail-head">'+img(a.icon,'dc-detail-icon')+'<div class="dc-detail-name"><h1>'+esc(a.name)+'</h1><a href="'+esc(a.website)+'" target="_blank" rel="noopener">'+esc(a.developer)+'</a>'+ratingLine(a)+'</div><div class="dc-detail-actions" data-actions="'+a.id+'">'+appActions(a,'details')+(a.id==='krita'?button('download-screenshots','Download screenshots','download','class="dc-primary dc-krita-download" hidden'):'')+'</div></div>'+
  (!available(a)?'<div class="dc-inline-message">This source is disabled. Enable it in Settings to install '+esc(a.name)+'.</div>':'')+
  '<dl class="dc-info-strip">'+info.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+
  gallery+
  '<section class="dc-about-app"><h2>'+esc(a.summary)+'</h2>'+a.description.map(p=>'<p>'+esc(p)+'</p>').join('')+'</section>'+
  '<section class="dc-section"><h2>Ratings &amp; Reviews</h2><div class="dc-reviews">'+reviewHtml+'</div><div class="dc-review-actions">'+button('all-reviews','Show All '+(a.ratingCount+own.length).toLocaleString('en-US')+' Reviews…','','data-id="'+a.id+'"')+button('write-review','Write a Review…','','data-id="'+a.id+'"')+'</div></section>'+
  '<section class="dc-section dc-links">'+links.map(([l,u])=>'<a class="dc-link-button" href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(l)+'</a>').join('')+'</section>'};
}

function updatesPage(view){
 const updates=pendingUpdates();
 const busy=updates.some(u=>activeTransaction(u.id));
 if(!updates.length&&!busy)return {title:'Updates',actions:button('refresh','Refresh','view-refresh'),html:
  (state.restartRequired?restartMessage():'')+'<div class="dc-empty dc-up-to-date">'+img(breezeIcon('dialog-positive'),'dc-big-icon')+'<h2>Up to date</h2><p>Last checked '+(state.lastRefresh?esc(timeAgo(state.lastRefresh)):'never')+'.</p></div>'};
 const section=u=>u.group==='Application updates'?'Applications':u.group==='Other updates'?'Addons':'System Software';
 const groups=['Applications','System Software','Addons'].filter(g=>updates.some(u=>section(u)===g));
 const selected=updates.filter(u=>!view.deselected?.has(u.id));
 const total=selected.reduce((s,u)=>s+u.size,0);
 return {title:'Updates',actions:button('refresh','Refresh','view-refresh')+button('update-selected','Update Selected','','class="dc-primary" '+(selected.some(u=>!activeTransaction(u.id))?'':'disabled')),html:
  (state.restartRequired?restartMessage():'')+
  '<div class="dc-updates-summary"><label><input type="checkbox" data-update-all '+(selected.length===updates.length?'checked':'')+'> '+selected.length+' of '+updates.length+' updates selected ('+total.toFixed(1)+' MiB)</label></div>'+
  groups.map(g=>'<h3 class="dc-update-group">'+g+'</h3>'+updates.filter(u=>section(u)===g).map(u=>{const t=activeTransaction(u.id);return '<article class="dc-update-row"><input type="checkbox" aria-label="Update '+esc(u.name)+'" data-update-check="'+u.id+'" '+(!view.deselected?.has(u.id)?'checked':'')+' '+(t?'disabled':'')+'>'+img(u.app?findApp(u.app).icon:breezeIcon(u.source==='flathub'?'applications-other':'system-software-update'),'dc-update-icon')+'<div class="dc-update-copy"><strong>'+esc(u.name)+'</strong><span>'+esc(u.current)+' → '+esc(u.next)+'</span></div><div class="dc-update-right" data-update-action="'+u.id+'">'+(t?progress(t):'<span>'+esc(sourceFor(u.source||'fedora')?.name||'Fedora Linux')+'</span><span>'+u.size.toFixed(1)+' MiB</span>')+'</div></article>';}).join('')).join('')+
  '<label class="dc-restart-check"><input type="checkbox" data-setting="autoRestart" '+(state.settings.autoRestart?'checked':'')+'> Restart automatically after update has completed</label>'};
}
const restartMessage=()=>'<div class="dc-inline-message dc-positive">'+symbol('dialog-information')+'<span>The system must be restarted to fully apply the installed updates</span><span class="dc-spacer"></span>'+button('restart','Restart Now','view-refresh')+'</div>';
function timeAgo(iso){const m=Math.round((Date.now()-new Date(iso))/60000);return m<1?'just now':m<60?m+' minute'+(m>1?'s':'')+' ago':new Date(iso).toLocaleString();}

function settingsPage(){
 const groups=[['Flatpak','Flatpak'],['PackageKit','Fedora Linux'],['KNewStuff','KDE Store']];
 const shown=state.sources.filter(s=>s.available);
 return {title:'Settings',actions:button('add-source','Add Source…','list-add'),html:groups.map(([type,label])=>{const list=shown.filter(s=>s.type===type);return list.length?'<section class="dc-source-group"><h3>'+label+'</h3>'+list.map(s=>'<article class="dc-source"><input type="checkbox" data-source-toggle="'+s.id+'" '+(s.enabled?'checked':'')+' aria-label="Enable '+esc(s.name)+'"><div><strong>'+esc(s.name)+'</strong><small>'+esc(s.url)+'</small></div><span class="dc-spacer"></span>'+(state.settings.preferredSource===s.id?'<span class="dc-default">Default source</span>':button('make-default','Make Default','','data-id="'+s.id+'"'))+(s.builtin?'':button('edit-source','','configure','data-id="'+s.id+'" aria-label="Edit"'))+button('remove-source','','list-remove','data-id="'+s.id+'" aria-label="Remove '+esc(s.name)+'"')+'</article>').join('')+'</section>':'';}).join('')+(shown.length?'':empty('No sources','Use “Add Source…” to add one.','drive-harddisk'))};
}

function aboutPage(){
 const authors=[['Aleix Pol Gonzalez','Maintainer'],['Jonathan Thomas',''],['Nate Graham','Quality Assurance, User Interface'],['Dan Leinir Turthra Jensen','KNewStuff']];
 return {title:'About Discover',html:'<div class="dc-kabout"><header>'+img(discoverIcon,'dc-about-logo')+'<div><h1>Discover</h1><p>6.4.2</p><p>An application explorer</p></div></header>'+
  '<div class="dc-kabout-links"><a class="dc-link-button" href="https://apps.kde.org/discover/" target="_blank" rel="noopener">Homepage</a><a class="dc-link-button" href="https://bugs.kde.org/enter_bug.cgi?product=Discover" target="_blank" rel="noopener">Report a Bug</a><a class="dc-link-button" href="https://kde.org/donate" target="_blank" rel="noopener">Donate</a><a class="dc-link-button" href="https://community.kde.org/Get_Involved" target="_blank" rel="noopener">Get Involved</a></div>'+
  '<h3>Copyright</h3><p>© 2010-2025 Plasma Development Team</p><p>License: <a href="https://www.gnu.org/licenses/old-licenses/gpl-2.0.html" target="_blank" rel="noopener">GNU General Public License Version 2</a></p>'+
  '<h3>Libraries in use</h3><p>KDE Frameworks 6.15.0<br>Qt 6.9.1 (built against 6.9.1)<br>The Wayland windowing system</p>'+
  '<h3>Authors</h3>'+authors.map(([n,r])=>'<div class="dc-author"><span class="dc-avatar">'+n.split(' ').map(w=>w[0]).slice(0,2).join('')+'</span><div><strong>'+n+'</strong>'+(r?'<small>'+r+'</small>':'')+'</div></div>').join('')+'</div>'};
}

function tasksPage(){
 const list=[...state.transactions].reverse().slice(0,30);
 return {title:'Tasks',html:list.length?list.map(t=>'<article class="dc-transaction">'+img(findApp(t.target)?.icon||breezeIcon('system-software-update'),'dc-update-icon')+'<div><strong>'+esc(t.name)+'</strong><div data-transaction="'+t.id+'">'+(['queued','running'].includes(t.status)?progress(t):'<small>'+esc(t.status==='completed'?(t.kind==='remove'?'Removed':t.kind==='update'?'Updated':'Installed'):t.status==='cancelled'?'Cancelled':'Failed: '+t.error)+'</small>'+(['failed','cancelled'].includes(t.status)?button('retry','Retry','','data-tx="'+t.id+'"'):''))+'</div></div></article>').join(''):empty('No tasks','')};
}

export function renderPage(view){
 if(view.page==='details')return detailsPage(view);
 if(view.page==='updates')return updatesPage(view);
 if(view.page==='settings')return settingsPage();
 if(view.page==='about')return aboutPage();
 if(view.page==='transactions')return tasksPage();
 if(view.page==='home')return homePage();
 return listPage(view);
}
