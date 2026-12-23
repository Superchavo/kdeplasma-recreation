import { brushTools, selectionTools, shapeEndpoints } from './paint-toolbox.js';

// Keep a gesture on one pointer. Only its final pixels go into undo history.
export function bindPaintGestures(paint) {
  const surface = paint.overlay;
  let pointer = null, sprayTimer = 0;
  const stopSpray = () => { clearInterval(sprayTimer); sprayTimer = 0; };
  const refresh = () => { paint.preview(); paint.onChange?.(); };
  function chainPath(ctx, points, closed) {
    if (points.length < 2) return;
    paint.style(ctx,paint.chain.ink,paint.lineWidth);
    ctx.beginPath();
    points.forEach(({x,y},i) => i ? ctx.lineTo(x+.5,y+.5) : ctx.moveTo(x+.5,y+.5));
    if (closed) ctx.closePath();
    paint.finishPath(ctx,paint.chain.ink,paint.chain.other,closed);
  }
  function endChain() {
    if (!paint.chain) return;
    const points = paint.chain.points;
    const polygon = paint.tool === 'polygon';
    paint.preview();
    if (points.length >= (polygon ? 3 : 2)) {
      chainPath(paint.ctx,points,polygon);
      paint.chain=null; paint.commit();
    } else { paint.chain=null; refresh(); }
  }
  function updateSelection(p) {
    const d=paint.drag;
    if (paint.tool === 'lasso') {
      d.points.push(p);
      d.minX=Math.min(d.minX,p.x); d.maxX=Math.max(d.maxX,p.x);
      d.minY=Math.min(d.minY,p.y); d.maxY=Math.max(d.maxY,p.y);
      paint.selection={x:d.minX,y:d.minY,w:d.maxX-d.minX+1,h:d.maxY-d.minY+1,points:d.points};
    } else paint.selection={...paint.rect(paint.start,p),oval:paint.tool === 'ovalSelect'};
    refresh();
  }
  function moveSelection(p) {
    const d=paint.drag, s=d.selection;
    const x=Math.max(0,Math.min(paint.canvas.width-s.w,s.x+p.x-paint.start.x));
    const y=Math.max(0,Math.min(paint.canvas.height-s.h,s.y+p.y-paint.start.y));
    if (x===s.x && y===s.y) {
      paint.ctx.putImageData(d.base,0,0); paint.selection=s;
    } else {
      paint.ctx.putImageData(d.empty,0,0);
      paint.ctx.drawImage(d.image,x,y);
      paint.selection={...s,x,y,points:s.points?.map(pt=>({x:pt.x+x-s.x,y:pt.y+y-s.y}))};
    }
    refresh();
  }
  function curvePath(ctx, control) {
    const c=paint.curve, first=c.first || control || c.a, second=control || c.first || c.b;
    paint.style(ctx,c.ink,paint.lineWidth);
    ctx.beginPath(); ctx.moveTo(c.a.x+.5,c.a.y+.5);
    ctx.bezierCurveTo(first.x+.5,first.y+.5,second.x+.5,second.y+.5,c.b.x+.5,c.b.y+.5);
    ctx.stroke(); ctx.globalCompositeOperation='source-over';
  }
  function commitCurve(control) {
    curvePath(paint.ctx,control); paint.curve=null; paint.commit();
  }
  function drawShape(ctx,p,e) {
    const [a,b]=shapeEndpoints(paint.start,p,paint.tool,e);
    paint.shape(ctx,a,b,paint.tool==='curve'?'line':paint.tool,paint.ink);
  }
  function drawChainPreview(p,e) {
    const points=paint.chain.points;
    const [,next]=shapeEndpoints(points.at(-1),p,paint.tool,e);
    paint.preview(); chainPath(paint.o,[...points,next],paint.tool==='polygon');
  }
  function cancel() {
    stopSpray();
    if (paint.drag?.base) paint.ctx.putImageData(paint.drag.base,0,0);
    else if (paint.drag?.kind==='stroke') paint.ctx.putImageData(paint.history[paint.index].image,0,0);
    if (paint.drag?.selection) paint.selection=paint.drag.selection;
    paint.drag=null; pointer=null; paint.chain=null; paint.curve=null;
    refresh();
  }
  surface.addEventListener('contextmenu',e=>e.preventDefault());
  surface.addEventListener('pointerdown', e => {
    if (pointer!==null || (e.button!==0 && e.button!==2)) return;
    e.preventDefault(); surface.focus({preventScroll:true});
    const p=paint.point(e), secondary=e.button===2;
    if (paint.curve && paint.curve.button!==e.button) { commitCurve(); return; }
    if (paint.chain && paint.chain.button!==e.button) { endChain(); return; }
    if (secondary && selectionTools.includes(paint.tool)) { paint.onSelectionMenu?.(e); return; }
    pointer=e.pointerId; surface.setPointerCapture(pointer);
    paint.start=p; paint.last=p; paint.ink=secondary?paint.bg:paint.fg; paint.otherInk=secondary?paint.fg:paint.bg;
    const t=paint.tool;
    if (paint.curve) { paint.drag={kind:'control'}; return; }
    if (selectionTools.includes(t)) {
      const s=paint.selection;
      if (s && paint.containsSelection(p)) {
        const base=paint.ctx.getImageData(0,0,paint.canvas.width,paint.canvas.height);
        const image=paint.extract();
        if (!e.ctrlKey) paint.clearSelection();
        const empty=e.ctrlKey?base:paint.ctx.getImageData(0,0,paint.canvas.width,paint.canvas.height);
        paint.ctx.putImageData(base,0,0);
        paint.drag={kind:'move',selection:s,base,empty,image};
      } else {
        paint.drag={kind:'select',points:[p],minX:p.x,maxX:p.x,minY:p.y,maxY:p.y};
        paint.selection=null; refresh();
      }
      return;
    }
    if (t==='zoom') { paint.drag={kind:'zoom',secondary}; return; }
    paint.selection=null;
    if (t==='fill') { paint.flood(p,paint.ink); return; }
    if (t==='picker') {
      const d=paint.ctx.getImageData(p.x,p.y,1,1).data;
      paint[secondary?'bg':'fg']=d[3] ? '#' + [...d.slice(0,3)].map(n=>n.toString(16).padStart(2,'0')).join('') : null;
      paint.setTool(paint.previousTool || 'brush'); return;
    }
    if (t==='text') { paint.onText?.(p,paint.ink); return; }
    if (t==='polygon' || t==='polyline') {
      if (!paint.chain) paint.chain={points:[p],button:e.button,ink:paint.ink,other:paint.otherInk};
      paint.drag={kind:'chain'}; return;
    }
    if (brushTools.includes(t)) {
      paint.drag={kind:'stroke'};
      paint.stroke(p,p);
      if (t==='spray') sprayTimer=setInterval(()=>paint.stroke(paint.last,paint.last),45);
    } else paint.drag={kind:'shape'};
    paint.preview();
  });
  surface.addEventListener('pointermove', e => {
    if (pointer!==null && pointer!==e.pointerId) return;
    const p=paint.point(e), d=paint.drag;
    paint.onCursor?.(p);
    if (paint.chain) { drawChainPreview(p,e); return; }
    if (paint.curve) { paint.preview(); curvePath(paint.o,p); return; }
    if (!d) return;
    if (d.kind==='move') moveSelection(p);
    else if (d.kind==='select') updateSelection(p);
    else if (d.kind==='stroke') paint.stroke(paint.last,p);
    else if (d.kind==='shape') { paint.preview(); drawShape(paint.o,p,e); }
    else if (d.kind==='zoom' && !d.secondary) {
      paint.preview(); paint.o.save(); paint.o.setLineDash([3,3]); paint.o.strokeStyle='#328ac1';
      const r=paint.rect(paint.start,p); paint.o.strokeRect(r.x,r.y,r.w,r.h); paint.o.restore();
    }
    paint.last=p;
  });
  surface.addEventListener('pointerup',e=>{
    if (pointer!==e.pointerId) return;
    pointer=null; stopSpray();
    const p=paint.point(e), d=paint.drag;
    if (!d) return;
    switch (d.kind) {
      case 'stroke':
        if (p.x!==paint.last.x || p.y!==paint.last.y) paint.stroke(paint.last,p);
        paint.commit(); break;
      case 'move':
        moveSelection(p);
        if (paint.selection.x!==d.selection.x || paint.selection.y!==d.selection.y) paint.commit();
        break;
      case 'select':
        if (p.x!==paint.start.x || p.y!==paint.start.y || d.points.length>2) updateSelection(p);
        break;
      case 'chain': {
        const points=paint.chain.points,last=points.at(-1);
        const [,next]=shapeEndpoints(last,p,paint.tool,e);
        if (last.x!==next.x || last.y!==next.y) points.push(next);
        drawChainPreview(next,e); break;
      }
      case 'control':
        if (paint.curve.first) commitCurve(p);
        else { paint.curve.first=p; paint.preview(); curvePath(paint.o); }
        break;
      case 'shape':
        if (paint.tool==='curve') {
          const [a,b]=shapeEndpoints(paint.start,p,'curve',e);
          paint.curve={a,b,button:e.button,ink:paint.ink}; paint.preview(); curvePath(paint.o);
        } else { drawShape(paint.ctx,p,e); paint.commit(); }
        break;
      case 'zoom':
        paint.preview(); paint.onZoom?.(d.secondary ? -1 : 1,paint.start,p); break;
    }
    paint.drag=null;
  });
  surface.addEventListener('pointercancel', e=>{ if (pointer===e.pointerId) cancel(); });
  surface.addEventListener('lostpointercapture', e=>{ if (pointer===e.pointerId) cancel(); });
  surface.addEventListener('dblclick',endChain);
  return {cancel,endChain,dispose:stopSpray};
}
