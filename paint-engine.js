import { bindPaintGestures } from './paint-gestures.js';
import { selectionTools, similarityMatches } from './paint-toolbox.js';

export function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
export class PaintEngine {
 constructor(canvas,overlay,onChange,onText){this.canvas=canvas;this.overlay=overlay;this.ctx=canvas.getContext('2d',{willReadFrequently:true});this.o=overlay.getContext('2d');this.onChange=onChange;this.onText=onText;this.tool='brush';this.fg='#000000';this.bg='#ffffff';this.size=4;this.brushShape='circle';this.tipSizes={brush:4,eraser:9,coloreraser:9,spray:17};this.tolerance=0;this.lineWidth=1;this.fillMode='outline';this.transparent=false;this.selection=null;this.history=[];this.index=-1;this.serial=0;this.zoom=1;this.grid=false;this.reset(800,600);this.gestures=bindPaintGestures(this);}
 reset(w,h,image){this.canvas.width=w;this.canvas.height=h;if(image)this.ctx.drawImage(image,0,0);else{this.ctx.fillStyle='#ffffff';this.ctx.fillRect(0,0,w,h);}this.selection=null;this.chain=null;this.curve=null;this.history=[];this.index=-1;this.sync();this.commit();this.savedId=this.id;}
 get dirty(){return this.id!==this.savedId;}
 sync(){this.overlay.width=this.canvas.width;this.overlay.height=this.canvas.height;this.preview();}
 commit(){this.history=this.history.slice(0,this.index+1);this.id=++this.serial;this.history.push({image:this.ctx.getImageData(0,0,this.canvas.width,this.canvas.height),id:this.id});while(this.history.length>1&&(this.history.length>20||this.history.reduce((n,s)=>n+s.image.data.byteLength,0)>64*1024*1024))this.history.shift();this.index=this.history.length-1;this.preview();this.onChange?.();}
 undo(redo=false){const i=this.index+(redo?1:-1);if(i<0||i>=this.history.length)return;this.index=i;const s=this.history[i];this.canvas.width=s.image.width;this.canvas.height=s.image.height;this.ctx.putImageData(s.image,0,0);this.id=s.id;this.selection=null;this.chain=null;this.curve=null;this.sync();this.onChange?.();}
 setTool(tool){
   if (tool===this.tool) return;
   this.gestures?.cancel();
   if (this.tool!=='picker') this.previousTool=this.tool;
   if (Object.hasOwn(this.tipSizes,this.tool)) this.tipSizes[this.tool]=this.size;
   if (Object.hasOwn(this.tipSizes,tool)) this.size=this.tipSizes[tool];
   if (!selectionTools.includes(tool)) this.selection=null;
   this.tool=tool; this.preview(); this.onChange?.(); this.onToolChange?.();
 }
 point(e){const r=this.overlay.getBoundingClientRect();return {x:Math.max(0,Math.min(this.canvas.width-1,Math.floor((e.clientX-r.left)*this.canvas.width/r.width))),y:Math.max(0,Math.min(this.canvas.height-1,Math.floor((e.clientY-r.top)*this.canvas.height/r.height)))};}
 rgba(color){if(!color)return [0,0,0,0];const c=makeCanvas(1,1),x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data];}
 style(ctx,color,width){ctx.globalCompositeOperation=color?'source-over':'destination-out';ctx.strokeStyle=color||'#000';ctx.fillStyle=color||'#000';ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';}
 stroke(a,b) {
   const t=this.tool, size=t==='pen'?1:this.size;
   const color=t==='eraser'?this.otherInk:this.ink;
   const half=Math.floor(size/2);
   if (t==='coloreraser') {
     const left=Math.max(0,Math.min(a.x,b.x)-half),top=Math.max(0,Math.min(a.y,b.y)-half);
     const w=Math.min(this.canvas.width-left,Math.abs(b.x-a.x)+size),h=Math.min(this.canvas.height-top,Math.abs(b.y-a.y)+size);
     const im=this.ctx.getImageData(left,top,w,h),from=this.rgba(this.ink),to=this.rgba(this.otherInk);
     this.walkLine(a,b,(x,y)=>{
       for(let j=Math.max(0,y-half-top);j<Math.min(h,y-half+size-top);j++)
         for(let i=Math.max(0,x-half-left);i<Math.min(w,x-half+size-left);i++){
           const k=(j*w+i)*4;
           if (similarityMatches(im.data,k,from,this.tolerance)) im.data.set(to,k);
         }
     });
     this.ctx.putImageData(im,left,top);return;
   }
   this.style(this.ctx,color,1);
   if(t==='spray') {
     const radius=size/2;
     for(let i=0;i<size;i++){
       const angle=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*radius;
       this.ctx.fillRect(Math.round(b.x+Math.cos(angle)*r),Math.round(b.y+Math.sin(angle)*r),1,1);
     }
   } else this.walkLine(a,b,(x,y)=>{
     if(t!=='brush'||this.brushShape==='square'||size===1)this.ctx.fillRect(x-half,y-half,size,size);
     else for(let row=0;row<size;row++){
       if(this.brushShape==='circle'){
         const dy=row+.5-size/2;
         const inset=Math.round(size/2-Math.sqrt(size*size/4-dy*dy));
         this.ctx.fillRect(x-half+inset,y-half+row,size-2*inset,1);
       }else this.ctx.fillRect(x-half+(this.brushShape==='slash'?size-row-1:row),y-half+row,1,1);
     }
   });
   this.ctx.globalCompositeOperation='source-over';
 }
 walkLine(a,b,stamp){
   const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y),sx=a.x<b.x?1:-1,sy=a.y<b.y?1:-1;
   let x=a.x,y=a.y,error=dx-dy;
   for(;;){stamp(x,y);if(x===b.x&&y===b.y)return;const twice=2*error;
     if(twice>-dy){error-=dy;x+=sx;}if(twice<dx){error+=dx;y+=sy;}
   }
 }
 finishPath(ctx,color,other,closed){
   if(closed&&this.fillMode!=='outline'){
     const fill=this.fillMode==='solid'?color:other;
     ctx.fillStyle=fill||'#000';ctx.globalCompositeOperation=fill?'source-over':'destination-out';ctx.fill();
   }
   if(!closed||this.fillMode!=='solid'){ctx.globalCompositeOperation=color?'source-over':'destination-out';ctx.stroke();}
   ctx.globalCompositeOperation='source-over';
 }
 shape(ctx,a,b,tool,color){this.style(ctx,color,this.lineWidth);const x=Math.min(a.x,b.x)+.5,y=Math.min(a.y,b.y)+.5,w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y);ctx.beginPath();if(tool==='line'){ctx.moveTo(a.x+.5,a.y+.5);ctx.lineTo(b.x+.5,b.y+.5);}else if(tool==='ellipse')ctx.ellipse(x+w/2,y+h/2,Math.max(.5,w/2),Math.max(.5,h/2),0,0,Math.PI*2);else if(tool==='roundrect')ctx.roundRect(x,y,w,h,Math.min(14,w/3,h/3));else ctx.rect(x,y,w,h);this.finishPath(ctx,color,this.otherInk,tool!=='line');}
 flood(p,color){const w=this.canvas.width,h=this.canvas.height,im=this.ctx.getImageData(0,0,w,h),d=im.data,start=p.y*w+p.x,from=Array.from(d.slice(start*4,start*4+4)),to=this.rgba(color);if(this.tolerance===0&&from.every((n,i)=>n===to[i]))return;const seen=new Uint8Array(w*h);seen[start]=1;const queue=new Uint32Array(w*h);let head=0,tail=1;queue[0]=start;d.set(to,start*4);const visit=n=>{const k=n*4;if(seen[n])return;seen[n]=1;if(similarityMatches(d,k,from,this.tolerance)){d.set(to,k);queue[tail++]=n;}};while(head<tail){const n=queue[head++],x=n%w;if(x)visit(n-1);if(x<w-1)visit(n+1);if(n>=w)visit(n-w);if(n<w*(h-1))visit(n+w);}this.ctx.putImageData(im,0,0);this.commit();}
 rect(a,b){return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x)+1,h:Math.abs(a.y-b.y)+1};}
 selectionPath(ctx,s){
   ctx.beginPath();
   if(s.oval)ctx.ellipse(s.x+s.w/2,s.y+s.h/2,s.w/2,s.h/2,0,0,Math.PI*2);
   else if(s.points){s.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}
   else ctx.rect(s.x,s.y,s.w,s.h);
 }
 clip(ctx,s=this.selection){if(s){this.selectionPath(ctx,s);ctx.clip();}}
 containsSelection(p){this.selectionPath(this.ctx,this.selection);return this.ctx.isPointInPath(p.x+.5,p.y+.5);}

 extract(){const s=this.selection||{x:0,y:0,w:this.canvas.width,h:this.canvas.height},c=makeCanvas(s.w,s.h),x=c.getContext('2d');x.save();x.translate(-s.x,-s.y);this.clip(x,s);x.drawImage(this.canvas,0,0);x.restore();if(this.transparent){const im=x.getImageData(0,0,c.width,c.height),bg=this.rgba(this.bg);for(let i=0;i<im.data.length;i+=4)if(similarityMatches(im.data,i,bg,this.tolerance))im.data[i+3]=0;x.putImageData(im,0,0);}return c;}
 clearSelection(){const s=this.selection||{x:0,y:0,w:this.canvas.width,h:this.canvas.height};this.ctx.save();this.clip(this.ctx);this.ctx.clearRect(s.x,s.y,s.w,s.h);if(this.bg){this.ctx.fillStyle=this.bg;this.ctx.fillRect(s.x,s.y,s.w,s.h);}this.ctx.restore();}
 preview(){
   const o=this.o,z=this.zoom,s=this.selection;
   o.clearRect(0,0,this.overlay.width,this.overlay.height);
   if(!s)return;
   o.save();o.lineWidth=1/z;o.setLineDash([4/z,4/z]);this.selectionPath(o,s);
   o.strokeStyle='#fff';o.stroke();o.lineDashOffset=4/z;o.strokeStyle='#232629';o.stroke();o.restore();
 }
 resize(w,h,scale=false){w=Math.max(1,Math.min(4096,Math.round(w)));h=Math.max(1,Math.min(4096,Math.round(h)));const old=makeCanvas(this.canvas.width,this.canvas.height);old.getContext('2d').drawImage(this.canvas,0,0);this.canvas.width=w;this.canvas.height=h;if(this.bg){this.ctx.fillStyle=this.bg;this.ctx.fillRect(0,0,w,h);}this.ctx.imageSmoothingEnabled=false;if(scale){this.ctx.clearRect(0,0,w,h);this.ctx.drawImage(old,0,0,w,h);}else{this.ctx.clearRect(0,0,Math.min(w,old.width),Math.min(h,old.height));this.ctx.drawImage(old,0,0);}this.selection=null;this.sync();this.commit();}
 transform(kind){const old=makeCanvas(this.canvas.width,this.canvas.height);old.getContext('2d').drawImage(this.canvas,0,0);const rotate=kind.startsWith('rotate'),a=kind==='rotate90'?Math.PI/2:kind==='rotate270'?-Math.PI/2:Math.PI;if(rotate&&kind!=='rotate180'){this.canvas.width=old.height;this.canvas.height=old.width;}this.ctx.save();this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);this.ctx.translate(this.canvas.width/2,this.canvas.height/2);if(rotate)this.ctx.rotate(a);else this.ctx.scale(kind==='flipH'?-1:1,kind==='flipV'?-1:1);this.ctx.drawImage(old,-old.width/2,-old.height/2);this.ctx.restore();this.selection=null;this.sync();this.commit();}
 effect(kind){
   const s=this.selection||{x:0,y:0,w:this.canvas.width,h:this.canvas.height};
   const im=this.ctx.getImageData(s.x,s.y,s.w,s.h);
   this.selectionPath(this.ctx,s);
   for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++){
     if((s.oval||s.points)&&!this.ctx.isPointInPath(s.x+x+.5,s.y+y+.5))continue;
     const k=(y*s.w+x)*4,d=im.data;
     const gray=Math.round(.299*d[k]+.587*d[k+1]+.114*d[k+2]);
     for(let ch=0;ch<3;ch++)d[k+ch]=kind==='invert'?255-d[k+ch]:kind==='grayscale'?gray:gray>=128?255:0;
   }
   this.ctx.putImageData(im,s.x,s.y);this.commit();
 }
 invert(){this.effect('invert');}
 crop(){if(!this.selection)return false;const c=this.extract();this.canvas.width=c.width;this.canvas.height=c.height;this.ctx.drawImage(c,0,0);this.selection=null;this.sync();this.commit();return true;}
 paste(image){const w=Math.min(image.width,this.canvas.width),h=Math.min(image.height,this.canvas.height);this.ctx.drawImage(image,0,0);this.selection={x:0,y:0,w,h};this.commit();}
}
