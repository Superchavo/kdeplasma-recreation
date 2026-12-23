import { WobblyMesh, bernstein } from './wobbly-physics.js';
const NS='http://www.w3.org/2000/svg', PAD=110, SCALE=192, MW=96, MH=64;
let sequence=0;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
export class WobblyWindow {
  constructor(element,enabled) {
    this.element=element; this.enabled=()=>enabled()&&!motion.matches;
    this.mesh=new WobblyMesh(); this.frame=0; this.dragging=false;
    this.onMotion=()=>this.reset();
    motion.addEventListener('change',this.onMotion);
    this.observer=new ResizeObserver(()=>{
      if(this.svg&&(element.offsetWidth!==this.width||element.offsetHeight!==this.height)) this.reset();
    });
    this.observer.observe(element);
  }
  createMap() {
    this.width=this.element.offsetWidth; this.height=this.element.offsetHeight;
    if(this.svg) this.svg.remove();
    const svg=document.createElementNS(NS,'svg');
    svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');
    svg.style.cssText='position:absolute;pointer-events:none;overflow:hidden';
    const filter=document.createElementNS(NS,'filter');
    this.id='plasma-wobble-'+(++sequence);
    for(const [k,v] of Object.entries({id:this.id,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse',x:-PAD,y:-PAD,width:this.width+2*PAD,height:this.height+2*PAD,'color-interpolation-filters':'sRGB'})) filter.setAttribute(k,String(v));
    this.image=document.createElementNS(NS,'feImage');
    for(const [k,v] of Object.entries({x:-PAD,y:-PAD,width:this.width+2*PAD,height:this.height+2*PAD,preserveAspectRatio:'none',result:'mesh-map'})) this.image.setAttribute(k,String(v));
    const displacement=document.createElementNS(NS,'feDisplacementMap');
    for(const [k,v] of Object.entries({in:'SourceGraphic',in2:'mesh-map',scale:SCALE,xChannelSelector:'R',yChannelSelector:'G'})) displacement.setAttribute(k,String(v));
    filter.append(this.image,displacement);svg.append(filter);document.body.append(svg);this.svg=svg;
    this.canvas=document.createElement('canvas');this.canvas.width=MW;this.canvas.height=MH;
    this.ctx=this.canvas.getContext('2d');this.pixels=this.ctx.createImageData(MW,MH);
    this.weights=new Float32Array(MW*MH*16);
    for(let y=0;y<MH;y++) for(let x=0;x<MW;x++) {
      const u=Math.max(0,Math.min(1,(-PAD+(x+.5)*(this.width+PAD*2)/MW)/this.width));
      const v=Math.max(0,Math.min(1,(-PAD+(y+.5)*(this.height+PAD*2)/MH)/this.height));
      const a=bernstein(u),b=bernstein(v),base=(y*MW+x)*16;
      for(let i=0;i<16;i++) this.weights[base+i]=a[i%4]*b[Math.floor(i/4)];
    }
  }
  start(x,y) {
    if(!this.enabled()) { this.reset();return; }
    if(!this.svg||this.width!==this.element.offsetWidth||this.height!==this.element.offsetHeight) this.createMap();
    this.dragging=true;this.mesh.grab(x/this.width,y/this.height);
    this.last=performance.now();this.accumulator=0;this.schedule();
  }
  move(dx,dy) {
    if(!this.dragging) return;
    if(!this.enabled()) {this.reset();return;}
    this.mesh.shift(dx,dy);this.schedule();
  }
  release() { this.dragging=false;this.mesh.release();if(this.svg)this.schedule(); }
  draw() {
    const data=this.pixels.data,p=this.mesh.p;
    for(let q=0;q<MW*MH;q++) {
      let x=0,y=0;
      for(let i=0;i<16;i++) { const w=this.weights[q*16+i];x+=w*p[i*4];y+=w*p[i*4+1]; }
      // SVG displacement is an inverse lookup: negate the surface displacement.
      const k=q*4;data[k]=Math.round(127.5-x*255/SCALE);data[k+1]=Math.round(127.5-y*255/SCALE);data[k+2]=128;data[k+3]=255;
    }
    this.ctx.putImageData(this.pixels,0,0);
    this.image.setAttribute('href',this.canvas.toDataURL('image/png'));
    this.element.style.filter='url("#'+this.id+'")';
    this.element.classList.add('window-wobbling');
  }
  schedule() { if(!this.frame) this.frame=requestAnimationFrame(t=>this.tick(t)); }
  tick(now) {
    this.frame=0;
    if(!this.enabled()||!this.element.isConnected||this.element.hidden||this.element.classList.contains('is-maximized')) {this.reset();return;}
    this.accumulator=Math.min(.05,(this.accumulator||0)+Math.max(0,(now-this.last)/1000));this.last=now;
    // Fixed-rate integration: pointer rate, session speed and frame rate cannot retune physics.
    while(this.accumulator>=1/120) {this.mesh.step(1/120);this.accumulator-=1/120;}
    if(!this.dragging&&this.mesh.energy<.16) {this.reset();return;}
    if(this.mesh.energy>.05) this.draw();
    if(this.dragging||this.mesh.energy>=.16) this.schedule();
  }
  reset() {
    cancelAnimationFrame(this.frame);this.frame=0;this.dragging=false;
    this.mesh=new WobblyMesh();this.element.style.removeProperty('filter');this.element.classList.remove('window-wobbling');
  }
  dispose() {this.reset();this.observer.disconnect();motion.removeEventListener('change',this.onMotion);this.svg?.remove();}
}
