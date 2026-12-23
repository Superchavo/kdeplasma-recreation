const files = [
  ['Krita-Splash.webp','assets/kde/screenshots/krita/splash.webp'],
  ['Krita-Welcome.webp','assets/kde/screenshots/krita/welcomepage.webp'],
  ['Krita-Brush-Editor.webp','assets/kde/screenshots/krita/brush_editor.webp'],
  ['Krita-Animation.webp','assets/kde/screenshots/krita/animation.webp'],
  ['Krita-Filters.webp','assets/kde/screenshots/krita/filters.webp'],
  ['Krita-GMIC.webp','assets/kde/screenshots/krita/gmic.webp'],
  ['Krita-Startup-Art.png','assets/krita/splash/0.png']
];
const encoder = new TextEncoder();
function u16(n){return [n&255,(n>>>8)&255];}
function u32(n){return [n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function concat(chunks){const size=chunks.reduce((n,a)=>n+a.length,0),out=new Uint8Array(size);let offset=0;for(const a of chunks){out.set(a,offset);offset+=a.length;}return out;}
export async function downloadKritaScreenshots(){
  const entries=[];
  for(const [name,path] of files){const response=await fetch(path);if(!response.ok)throw new Error('Could not load '+name);entries.push({name:encoder.encode(name),data:new Uint8Array(await response.arrayBuffer())});}
  const local=[],central=[];let offset=0;
  for(const {name,data} of entries){const crc=crc32(data),header=concat([new Uint8Array([0x50,0x4b,0x03,0x04]),new Uint8Array([...u16(20),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)]),name]);local.push(header,data);central.push(concat([new Uint8Array([0x50,0x4b,0x01,0x02]),new Uint8Array([...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]),name]));offset+=header.length+data.length;}
  const centralBytes=concat(central),end=concat([new Uint8Array([0x50,0x4b,0x05,0x06]),new Uint8Array([...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(centralBytes.length),...u32(offset),...u16(0)])]);
  const blob=new Blob([...local,centralBytes,end],{type:'application/zip'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='Krita-screenshots.zip';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
