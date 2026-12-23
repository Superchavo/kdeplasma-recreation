import { state, sourceFor, activeTransaction } from './discover-state.js';
import { breezeIcon } from './discover-assets.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const img=(src,cls='',alt='')=>'<img class="'+cls+'" src="'+esc(src)+'" alt="'+esc(alt)+'" loading="lazy">';
export const symbol=(name)=>img(name==='system-software-update'?'assets/kde/breeze-icons/symbolic/system-software-update.svg':breezeIcon(name),'dc-symbol');
export const button=(action,text,icon='',extra='')=>'<button type="button" data-dc="'+action+'" '+extra+'>'+(icon?symbol(icon):'')+text+'</button>';
export const empty=(title,copy='',icon='edit-find')=>'<div class="dc-empty">'+symbol(icon)+'<h2>'+title+'</h2><p>'+copy+'</p></div>';
// Discover draws five stars, filled to the nearest half star.
export function stars(a){const r=Math.round(a.rating*2)/2;return '<span class="dc-stars" aria-label="Rating: '+a.rating+' out of 5">'+Array.from({length:5},(_,i)=>'<i class="'+(i+1<=r?'on':i+.5===r?'half':'')+'"></i>').join('')+'</span>';}
export const ratingLine=a=>'<span class="dc-rating">'+stars(a)+'<span>'+a.ratingCount.toLocaleString('en-US')+' ratings</span></span>';
const phaseLabel=t=>t.status==='queued'?'Pending':t.kind==='remove'?'Removing':t.kind==='update'?'Updating':t.phase==='Downloading'?'Downloading':'Installing';
export function progress(t){return '<div class="dc-progress"><span>'+phaseLabel(t)+'</span><progress value="'+t.progress+'" max="100"></progress><button type="button" data-dc="cancel" data-tx="'+t.id+'" aria-label="Cancel" title="Cancel">'+symbol('window-close')+'</button></div>';}
export function appActions(a,context='list'){
 const t=activeTransaction(a.id);
 if(t)return progress(t);
 const last=[...state.transactions].reverse().find(t=>t.target===a.id);
 const installed=!!state.installed[a.id];
 const failed=last?.status==='failed'?'<span class="dc-error" title="'+esc(last.error)+'">Failed</span>'+button('retry','Retry','','data-tx="'+last.id+'"'):'';
 if(installed)return '<div class="dc-actions">'+failed+(context==='details'&&a.launch?button('open','Launch','','data-id="'+a.id+'"'):'')+button('remove','Remove','','data-id="'+a.id+'"')+'</div>';
 return '<div class="dc-actions">'+failed+button('install','Install','','class="'+(context==='details'?'dc-primary':'')+'" data-id="'+a.id+'" '+(!sourceFor(a)?.enabled?'disabled title="This source is disabled"':''))+'</div>';
}
// Full-width delegate used by category, search and Installed pages.
export function appRow(a,context='list'){
 return '<article class="dc-app-row" data-row="'+a.id+'">'+
 '<button class="dc-app-link" data-dc="details" data-id="'+a.id+'">'+img(a.icon,'dc-app-icon')+'<span class="dc-app-copy"><strong>'+esc(a.name)+'</strong><span>'+esc(a.summary)+'</span>'+ratingLine(a)+
 '<small>'+esc(context==='installed'?a.installedSize+' MiB · '+(sourceFor(a)?.name||''):a.kind==='application'?a.subcategory:a.developer)+'</small></span></button><div class="dc-row-actions" data-actions="'+a.id+'">'+appActions(a,context)+'</div></article>';
}
// Compact card used in the Home page grids.
export const appCard=a=>'<button class="dc-card dc-app-link" data-dc="details" data-id="'+a.id+'">'+img(a.icon,'dc-card-icon')+'<span class="dc-app-copy"><strong>'+esc(a.name)+'</strong>'+ratingLine(a)+'<span class="dc-card-summary">'+esc(a.summary)+'</span></span></button>';
export const appList=(items,context='list')=>items.length?'<div class="dc-list">'+items.map(a=>appRow(a,context)).join('')+'</div>':empty('Nothing found','');
export function options(values,current){return values.map(v=>{const [value,label]=Array.isArray(v)?v:[v,v];return '<option value="'+esc(value)+'" '+(current===value?'selected':'')+'>'+esc(label)+'</option>';}).join('');}
