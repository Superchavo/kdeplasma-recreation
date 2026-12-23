import { WobblyWindow } from './wobbly-windows.js';
export function workspace(element) {
  const parent=element.offsetParent||document.querySelector('#window-layer');
  const rect=parent.getBoundingClientRect();
  const panel=document.querySelector('.panel');
  const panelTop=panel?panel.getBoundingClientRect().top-rect.top-6:rect.height;
  return {left:rect.left,top:rect.top,width:rect.width,height:Math.min(rect.height,panelTop>0?panelTop:rect.height-56)};
}
export function logicalWindowRect(element) {
  const centered=!element.classList.contains('is-maximized')&&element.style.transform.includes('translate(-50%');
  return {left:element.offsetLeft-(centered?element.offsetWidth/2:0),top:element.offsetTop-(centered?element.offsetHeight/2:0),width:element.offsetWidth,height:element.offsetHeight};
}
export function clampWindowPosition(left,top,width,height,area) {
  return {left:Math.max(0,Math.min(left,Math.max(0,area.width-width))),top:Math.max(0,Math.min(top,Math.max(0,area.height-height)))};
}
export function freezeWindowFrame(element) {
  element.style.animation='none';
  const rect=logicalWindowRect(element);
  Object.assign(element.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',transform:'none'});
  return rect;
}
export function keepWindowOnScreen(element) {
  if(element.hidden||element.classList.contains('is-maximized')) return;
  const rect=freezeWindowFrame(element),area=workspace(element);
  const width=Math.min(rect.width,area.width),height=Math.min(rect.height,area.height);
  const point=clampWindowPosition(rect.left,rect.top,width,height,area);
  Object.assign(element.style,{left:point.left+'px',top:point.top+'px',width:width+'px',height:height+'px'});
}
export function placeNewWindow(element) {
  const rect=logicalWindowRect(element),point=clampWindowPosition(rect.left,rect.top,rect.width,rect.height,workspace(element));
  element.style.left=(point.left+rect.width/2)+'px';element.style.top=(point.top+rect.height/2)+'px';
}
export function installWindowMotion(state,{focus,preferences,onDrop}) {
  const el=state.element,bar=el.querySelector('[data-window-drag]');
  const wobble=new WobblyWindow(el,()=>preferences().wobblyWindows&&!preferences().reducedMotion);
  state.wobble=wobble;
  let drag=null;
  const stop=event=>{
    if(!drag||(event?.pointerId!==undefined&&event.pointerId!==drag.id)) return;
    const id=drag.id;drag=null;el.classList.remove('window-dragging');
    if(bar.hasPointerCapture(id))bar.releasePointerCapture(id);
    wobble.release();onDrop();
  };
  const cancel=()=>{stop();wobble.reset();};
  state.cancelDrag=cancel;
  const down=event=>{
    if(event.button!==0||event.isPrimary===false||event.target.closest('button')||state.maximized||drag) return;
    focus();state.motion?.cancel();state.motion=null;
    const rect=freezeWindowFrame(el),area=workspace(el);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,width:rect.width,height:rect.height,lastLeft:rect.left,lastTop:rect.top};
    wobble.start(event.clientX-area.left-rect.left,event.clientY-area.top-rect.top);
    el.classList.add('window-dragging');
    try { bar.setPointerCapture(event.pointerId); } catch { /* A canceled/synthetic pointer has no capture. */ }
    event.preventDefault();
  };
  const move=event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const p=clampWindowPosition(drag.left+event.clientX-drag.x,drag.top+event.clientY-drag.y,drag.width,drag.height,workspace(el));
    el.style.left=p.left+'px';el.style.top=p.top+'px';
    wobble.move(p.left-drag.lastLeft,p.top-drag.lastTop);drag.lastLeft=p.left;drag.lastTop=p.top;
  };
  const resize=()=>{cancel();keepWindowOnScreen(el);};
  bar.addEventListener('pointerdown',down);bar.addEventListener('pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(name,stop);
  window.addEventListener('blur',cancel);window.addEventListener('resize',resize);
  el.addEventListener('plasma:geometry-reset',cancel);
  return ()=>{
    cancel();wobble.dispose();bar.removeEventListener('pointerdown',down);bar.removeEventListener('pointermove',move);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])bar.removeEventListener(name,stop);
    window.removeEventListener('blur',cancel);window.removeEventListener('resize',resize);el.removeEventListener('plasma:geometry-reset',cancel);
  };
}
