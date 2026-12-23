import {importDeviceFiles} from './imported-files.js';
export function installDolphinImport(element,getFolder){
 const toolbar=element.querySelector('.file-toolbar');
 const button=document.createElement('button');button.type='button';button.className='dolphin-import-button';button.textContent='Import File…';button.title='Import files from your device into this folder';toolbar.append(button);
 const picker=document.createElement('input');picker.type='file';picker.multiple=true;picker.hidden=true;picker.setAttribute('aria-label','Import files from your device');element.append(picker);
 const menuBar=element.querySelector('.app-menu-bar'),fileButton=[...(menuBar?.querySelectorAll('.app-menu-item')||[])].find(b=>b.textContent.trim()==='File');
 const menu=document.createElement('div');menu.className='dolphin-file-menu';menu.hidden=true;menu.setAttribute('role','menu');
 const menuImport=document.createElement('button');menuImport.type='button';menuImport.textContent='Import File…';menuImport.setAttribute('role','menuitem');menu.append(menuImport);menuBar?.append(menu);
 let destination=null,busy=false,disposed=false;
 const hideMenu=()=>{menu.hidden=true;fileButton?.setAttribute('aria-expanded','false');};
 const sync=()=>{button.disabled=busy||!getFolder().startsWith('/');menuImport.disabled=button.disabled;button.title=getFolder().startsWith('/')?'Import files into '+getFolder():'Files cannot be imported into Trash';};
 const choose=()=>{hideMenu();if(busy||!getFolder().startsWith('/'))return;destination=getFolder();picker.value='';picker.click();};
 const toggleMenu=()=>{menu.hidden=!menu.hidden;fileButton.setAttribute('aria-expanded',String(!menu.hidden));if(!menu.hidden)menuImport.focus();};
 const outside=e=>{if(!menu.contains(e.target)&&!fileButton?.contains(e.target))hideMenu();};
 const key=e=>{if(e.key==='Escape'&&!menu.hidden){hideMenu();fileButton?.focus();}};
 const changed=async()=>{
  const files=Array.from(picker.files||[]),folder=destination;picker.value='';if(!files.length||!folder)return;
  busy=true;button.textContent='Importing…';sync();
  try{const paths=await importDeviceFiles(files,folder);if(!disposed)window.showKdeNotification?.({app:'Dolphin',title:paths.length===1?'File Imported':'Files Imported',body:(paths.length===1?paths[0].split('/').pop():paths.length+' files')+' → '+folder});}
  catch(error){if(!disposed)window.showKdeErrorDialog?.({title:'Could Not Import Files',message:error.message||'Browser storage is full or unavailable.',type:'error'});}
  finally{busy=false;if(!disposed){button.textContent='Import File…';sync();}}
 };
 button.addEventListener('click',choose);menuImport.addEventListener('click',choose);picker.addEventListener('change',changed);fileButton?.addEventListener('click',toggleMenu);fileButton?.setAttribute('aria-haspopup','menu');document.addEventListener('pointerdown',outside);element.addEventListener('keydown',key);sync();
 return {sync,cleanup(){disposed=true;document.removeEventListener('pointerdown',outside);element.removeEventListener('keydown',key);fileButton?.removeEventListener('click',toggleMenu);button.remove();picker.remove();menu.remove();}};
}
