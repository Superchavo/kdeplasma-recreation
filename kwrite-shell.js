import {searchPages, iconUrl} from './settings-catalog.js';
import {installDolphinImport} from './dolphin-import.js';
import {listImportedPaths,downloadImportedFile,homeFolders} from './imported-files.js';
import {installDolphinActivation} from './dolphin-touch.js';
import {readImages,isImageFile,KPAINT_ICON} from './image-files.js';
import {readFiles,escapeHTML,KWRITE_ICON,isTextFile} from './virtual-files.js';
export function mountDolphinFiles(element) {
 let current=element.querySelector('.file-location').textContent || '/home/plasma';
 const grid=element.querySelector('.file-grid'), location=element.querySelector('.file-location');
 let history=[current], index=0, importedPaths=[], refreshVersion=0, disposed=false;
 const importer=installDolphinImport(element,()=>current);
 function render() {
  location.textContent=current;importer.sync();
  if(current==='Trash'){grid.innerHTML='<div class="file-item"><img src="assets/breeze/user-trash.svg" alt=""><span>Trash is empty</span></div>';return;}
  const paths=[...new Set([...Object.keys(readFiles()),...Object.keys(readImages()),...importedPaths])];
  const folderPaths=new Set(['/home','/home/plasma','/home/plasma/Downloads',...homeFolders]);
  for(const p of paths){let parent=p.slice(0,p.lastIndexOf('/'));while(parent){folderPaths.add(parent);parent=parent.slice(0,parent.lastIndexOf('/'));}}
  const parentOf=p=>p.slice(0,p.lastIndexOf('/'))||'/';
  const folders=[...folderPaths].filter(p=>p!==current&&parentOf(p)===current).sort();
  const visible=paths.filter(p=>parentOf(p)===current).sort();
  grid.innerHTML=folders.map(p=>'<button class="file-item" data-folder="'+escapeHTML(p)+'"><img src="assets/breeze/places-folder.svg" alt=""><span>'+escapeHTML(p.split('/').pop())+'</span></button>').join('')+visible.map(p=>'<button class="file-item" data-document="'+escapeHTML(p)+'" title="'+escapeHTML((isTextFile(p)||isImageFile(p)?'Open ':'Download ')+p.split('/').pop())+'"><img '+(!isTextFile(p)&&!isImageFile(p)?'class="generic-file-icon" ':'')+'src="'+(isImageFile(p)?KPAINT_ICON:isTextFile(p)?KWRITE_ICON:'assets/kwrite/document-new.svg')+'" alt=""><span>'+escapeHTML(p.split('/').pop())+'</span></button>').join('');
 }
 function refresh(){render();const version=++refreshVersion;listImportedPaths().then(paths=>{if(!disposed&&version===refreshVersion){importedPaths=paths;render();}}).catch(()=>{});}
 function go(path,add=true) { current=path;if(add){history=history.slice(0,index+1);history.push(path);index++;}render(); }
 const click=e=>{const b=e.target.closest('[data-file-nav]');if(!b)return; e.stopImmediatePropagation();if(b.dataset.fileNav==='back'&&index>0)go(history[--index],false);else if(b.dataset.fileNav==='forward'&&index<history.length-1)go(history[++index],false);else if(b.dataset.fileNav==='up')go(current.substring(0,current.lastIndexOf('/'))||'/');};
 const open=e=>{const b=e.target.closest('[data-folder],[data-document]');if(!b)return;if(b.dataset.folder)go(b.dataset.folder);else if(isImageFile(b.dataset.document))window.dispatchEvent(new CustomEvent('plasma:open-image',{detail:b.dataset.document}));else if(isTextFile(b.dataset.document))window.dispatchEvent(new CustomEvent('plasma:open-document',{detail:b.dataset.document}));else downloadImportedFile(b.dataset.document).catch(error=>window.showKdeErrorDialog?.({title:'Could Not Open File',message:error.message,type:'error'}));};
 const key=e=>{if(e.key==='Enter'){e.preventDefault();open(e);}};
 const cleanupActivation=installDolphinActivation(grid,open);
 element.addEventListener('click',click,true);grid.addEventListener('keydown',key);window.addEventListener('plasma:files-changed',refresh);refresh();
 return ()=>{disposed=true;importer.cleanup();cleanupActivation();grid.removeEventListener('keydown',key);element.removeEventListener('click',click,true);window.removeEventListener('plasma:files-changed',refresh);};
}
export function installKWriteIntegration(shell, definitions) {
 window.addEventListener('plasma:open-image',e=>shell.open('kolourpaint',e.detail));
 window.addEventListener('plasma:open-document',e=>shell.open('kwrite',e.detail));
 const runner=document.createElement('section');runner.className='kde-runner';runner.hidden=true;runner.setAttribute('role','dialog');runner.setAttribute('aria-label','KRunner');runner.innerHTML='<input aria-label="Search applications" placeholder="Search applications…" autocomplete="off"><div class="runner-results"></div>';document.querySelector('.desktop').append(runner);
 const input=runner.querySelector('input'),results=runner.querySelector('div');
 const update=()=>{const q=input.value.trim().toLowerCase();results.innerHTML=Object.entries(definitions).filter(([id,a])=>id!=='desktop-settings'&&(a.title+' '+id+(id==='kwrite'?' text editor notes':id==='kolourpaint'?' paint image editor raster png jpg bmp graphics':'' )).toLowerCase().includes(q)).map(([id,a])=>'<button data-run="'+id+'"><img src="'+a.icon+'" alt="">'+escapeHTML(a.title)+'</button>').join('');
   if (q && document.documentElement.dataset.plasmaSearch !== 'false') {
     for (const page of searchPages(q)) {
       const button = document.createElement('button');
       button.dataset.run = 'settings'; button.dataset.page = page.id;
       const img = document.createElement('img'); img.src = iconUrl(page); img.alt = '';
       button.append(img, page.label); results.append(button);
     }
   }
   if (!results.children.length) results.textContent = 'No matching results';
 };
 runner.addEventListener('click',e=>{const b=e.target.closest('[data-run]');if(b){shell.open(b.dataset.run,b.dataset.page);runner.hidden=true;}});
 input.addEventListener('input',update);input.addEventListener('keydown',e=>{if(e.key==='Enter')results.querySelector('button')?.click();if(e.key==='Escape')runner.hidden=true;});
 document.addEventListener('keydown',e=>{if((e.altKey&&e.key==='F2')||(e.altKey&&e.code==='Space')){if(document.documentElement.dataset.plasmaRunner !== 'false' && !document.querySelector('.desktop').inert){e.preventDefault();runner.hidden=!runner.hidden;if(!runner.hidden){input.value='';update();input.focus();}}}});
 document.addEventListener('pointerdown',e=>{if(!runner.contains(e.target))runner.hidden=true;});
}
