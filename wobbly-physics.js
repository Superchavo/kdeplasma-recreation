// Original browser implementation of the spring/control-surface approach.
// Research notes: docs/wobbly-windows.md. No KWin source code is copied.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function bernstein(t) { const s=1-t; return [s*s*s,3*s*s*t,3*s*t*t,t*t*t]; }
export class WobblyMesh {
  constructor() { this.p=new Float64Array(64); this.force=new Float64Array(32); this.anchor=null; }
  grab(u,v) {
    const a=bernstein(clamp(u,0,1)), b=bernstein(clamp(v,0,1));
    this.anchor=Array.from({length:16},(_,i)=>a[i%4]*b[Math.floor(i/4)]);
    this.constrain();
  }
  constrain() {
    if (!this.anchor) return;
    const norm=this.anchor.reduce((s,w)=>s+w*w,0);
    for(let axis=0;axis<4;axis++) {
      let error=0;
      for(let i=0;i<16;i++) error+=this.p[i*4+axis]*this.anchor[i];
      for(let i=0;i<16;i++) this.p[i*4+axis]-=error*this.anchor[i]/norm;
    }
  }
  shift(dx,dy) {
    for(let i=0;i<16;i++) {
      this.p[i*4]=clamp(this.p[i*4]-dx,-85,85);
      this.p[i*4+1]=clamp(this.p[i*4+1]-dy,-85,85);
    }
    this.constrain();
  }
  release() { this.anchor=null; }
  step(dt) {
    const p=this.p;
    for(let i=0;i<16;i++) for(let axis=0;axis<2;axis++) {
      const k=i*4+axis;
      let f=-65*p[k]-14*p[k+2];
      const x=i%4,y=Math.floor(i/4);
      for(const j of [x>0?i-1:-1,x<3?i+1:-1,y>0?i-4:-1,y<3?i+4:-1]) if(j>=0) f+=130*(p[j*4+axis]-p[k]);
      this.force[i*2+axis]=f;
    }
    for(let i=0;i<16;i++) for(let axis=0;axis<2;axis++) {
      const k=i*4+axis;
      p[k+2]=clamp(p[k+2]+this.force[i*2+axis]*dt,-1800,1800);
      p[k]=clamp(p[k]+p[k+2]*dt,-90,90);
    }
    this.constrain();
  }
  sample(u,v) {
    const a=bernstein(clamp(u,0,1)),b=bernstein(clamp(v,0,1));
    let x=0,y=0;
    for(let i=0;i<16;i++) { const w=a[i%4]*b[Math.floor(i/4)]; x+=this.p[i*4]*w; y+=this.p[i*4+1]*w; }
    return {x,y};
  }
  get energy() {
    let max=0;
    for(let i=0;i<64;i++) max=Math.max(max,Math.abs(this.p[i])*(i%4<2?1:.035));
    return max;
  }
}
