import {normalizePath} from './virtual-files.js';
export const KPAINT_ICON='assets/kolourpaint/kolourpaint.svg';
const key='plasma-images-v1';
export const isImageFile=p=>/\.(png|jpe?g|bmp)$/i.test(p);
export function readImages(){try{return JSON.parse(localStorage.getItem(key)||'{}');}catch{return {};}}
export function saveImage(path,data){path=normalizePath(path);const files=readImages();files[path]=data;localStorage.setItem(key,JSON.stringify(files));window.dispatchEvent(new Event('plasma:files-changed'));}
export function loadImage(src){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('This image could not be decoded.'));image.src=src;});}
export function bmpBlob(canvas){const w=canvas.width,h=canvas.height,stride=(w*3+3)&~3,buffer=new ArrayBuffer(54+stride*h),v=new DataView(buffer),bytes=new Uint8Array(buffer);v.setUint16(0,0x4d42,true);v.setUint32(2,buffer.byteLength,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,stride*h,true);const d=canvas.getContext('2d').getImageData(0,0,w,h).data;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=(y*w+x)*4,b=54+(h-1-y)*stride+x*3,alpha=d[a+3]/255;bytes[b]=d[a+2]*alpha+255*(1-alpha);bytes[b+1]=d[a+1]*alpha+255*(1-alpha);bytes[b+2]=d[a]*alpha+255*(1-alpha);}return new Blob([buffer],{type:'image/bmp'});}
