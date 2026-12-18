export type Reading={name:string,batch:string,expiry:string,units:number};
export const empty={name:'',batch:'',expiry:'',units:0};

export function parse(text:string):Reading {
 const lines=text.split(/\n/).map(x=>x.trim()).filter(Boolean);
 // Never combine columns from a stock ledger into a single receipt.
 if (lines.length>7 || /\b(stock\s*(?:card|level)|balance|issued|received|bin card|unit of issue|generic name|product name)\b/i.test(text)) return empty;
 const candidates=lines.filter(x=>/\b(mg|ml|iu|pcm|ors|paracetamol|amoxicillin|insulin|oxytocin|ceftriaxone)\b/i.test(x)||/\dmg/i.test(x));
 if(candidates.length!==1 || !/[a-z]{3,}/i.test(candidates[0].replace(/strength|dosage|tablets?|capsules?|units?/gi,'')))return empty;
 const name=candidates[0];
 const batch=text.match(/\bbatch(?:\s+no\.?)?[ :#-]+([A-Z0-9-]+)/i)?.[1]||'';
 const expiry=text.match(/\bexp(?:iry)?[ :]+(\d{4}-\d\d-\d\d)/i)?.[1]||'';
 const units=Number(text.match(/\b(?:qty|units|quantity)[ :]+(\d+)\b(?![.,]\d)/i)?.[1]||0);
 return {name:name.slice(0,100),batch,expiry,units};
}
