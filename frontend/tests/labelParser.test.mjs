import { test } from 'node:test';
import assert from 'node:assert/strict';
import {parse,empty} from '../src/sections/labelParser.ts';

test('one printed label yields a reviewable draft',()=>{
 assert.deepEqual(parse('Paracetamol 500 mg\nBatch: AG-204\nExpiry: 2028-09-30\nUnits: 120'),
 {name:'Paracetamol 500 mg',batch:'AG-204',expiry:'2028-09-30',units:120});
});
for(const [name,text] of Object.entries({
 ledger:'Paracetamol 500 mg\nIssued 12\nBalance 13',
 ambiguous:'Insulin 100 IU\nParacetamol 500 mg\nUnits: 75',
 heading:'GENERIC NAME: misread STRENGTH: 20 mg/120 mg',
 strength:'Strength 300 mg',blank:''
})) test('hold '+name,()=>assert.deepEqual(parse(text),empty));
test('do not truncate a formatted quantity',()=>assert.equal(parse('Paracetamol 500 mg\nUnits: 1,000').units,0));
