import {useRef,useState,useEffect} from 'react';
import { Camera, ImagePlus, ScanLine } from 'lucide-react';
import './reader.css';

export type Reading={name:string,batch:string,expiry:string,units:number};
const empty={name:'',batch:'',expiry:'',units:0};

function parse(text:string):Reading {
 const lines=text.split(/\n/).map(x=>x.trim()).filter(Boolean);
 const name=lines.find(x=>/\b(mg|ml|iu|pcm|ors|paracetamol|amoxicillin|insulin|oxytocin|ceftriaxone)\b/i.test(x)||/\dmg/i.test(x))||'';
 const batch=text.match(/\bbatch(?:\s+no\.?)?[ :#-]+([A-Z0-9-]+)/i)?.[1]||'';
 const expiry=text.match(/\bexp(?:iry)?[ :]+(\d{4}-\d\d-\d\d)/i)?.[1]||'';
 const units=Number(text.match(/\b(?:qty|units|quantity)[ :]+(\d+)\b/i)?.[1]||0);
 return {name:name.slice(0,100),batch,expiry,units};
}

export function PhotoReader({onRead,locked}:{onRead:(value:Reading,busy:boolean)=>void;locked:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [text,setText]=useState('');
 const [status,report]=useState('One printed English label at a time');
 const [busy,setBusy]=useState(false);
 const [visible,show]=useState(false);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[]);
 async function scan(file?:File){
  if(busy||locked)return;
  setBusy(true);setText('');show(false);onRead(empty,true);report('Preparing image…');
  let worker:import('tesseract.js').Worker|undefined;
  let result=empty;
  const c=canvas.current!;
  try{
   const ctx=c.getContext('2d')!;
   if(file){
    if(file.size>12*1024*1024)throw Error();
    const img=await createImageBitmap(file);
    const scale=Math.min(2,2000/Math.max(img.width,img.height));
    c.width=img.width*scale;c.height=img.height*scale;
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(img,0,0,c.width,c.height);img.close();
   }else{
    c.width=940;c.height=350;ctx.fillStyle='#fffef3';ctx.fillRect(0,0,940,350);
    ctx.fillStyle='#063e33';ctx.font='bold 53px Arial';ctx.fillText('Paracetamol 500 mg',45,86);
    ctx.font='44px Arial';
    ['Batch: AG-204','Expiry: 2028-09-30','Units: 120'].forEach((s,i)=>ctx.fillText(s,45,165+i*69));
   }
   show(true);report('Loading English OCR…');
   const {createWorker}=await import('tesseract.js');
   const base=location.origin+'/assets/ocr';
   worker=await createWorker('eng',1,{workerPath:base+'/worker.min.js',corePath:base,langPath:base,
    logger:m=>{if(m.status==='recognizing text')report('Reading label · '+Math.round(100*m.progress)+'%')}});
   if(!alive.current)return;
   const {data}=await worker.recognize(c);
   setText(data.text.trim());result=parse(data.text);
   report(result.name?'Check the name and strength below':'Type the medicine name below or try a clearer photo');
  }catch{report('Could not read image. Try a smaller JPG or PNG (up to 12 MB), or type below.')}
  finally{void worker?.terminate();if(alive.current){setBusy(false);onRead(result,false)}}
 }
 return <div className="reader">
 <div><strong><ScanLine size={23}/> Scan a medicine label</strong>
 <p>Use demo labels only. Photos stay on this device. Avoid patient details.</p>
 <div className="reader-buttons">
 {[true,false].map(camera=><label key={String(camera)}>{camera?<Camera size={16}/>:<ImagePlus size={16}/>}{camera?'Take photo':'Upload'}
 <input type="file" accept="image/*" capture={camera?'environment':undefined} disabled={busy||locked} onChange={e=>{const f=e.target.files?.[0];if(f)void scan(f);e.target.value=''}}/></label>)}
 <button disabled={busy||locked} onClick={()=>void scan()}>Try sample</button></div>
 <p role="status">{status}</p></div>
 <div className={'label-preview '+(busy?'reading':'')}>
 <canvas ref={canvas} hidden={!visible}/>{!visible&&<ScanLine size={58}/>}</div>
 {text&&<pre>{text}</pre>}
 </div>
}
