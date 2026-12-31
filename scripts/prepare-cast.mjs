// Keep the supplied recordings local. Fresh checkouts without them still support casting.
import {existsSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const source = 'mockups/cast.html';
const samples = existsSync(source) ? readFileSync(source,'utf8').match(/samples=(\[.*?\])/)?.[1] : null;
const folder = 'assets/cast-local';
mkdirSync(folder,{recursive:true});
const entries = JSON.parse(samples ?? '[]').map((data,i)=>{
  writeFileSync(folder+'/'+i+'.mp3',Buffer.from(data,'base64'));
  return "require('./"+i+".mp3')";
});
writeFileSync(folder+'/index.js','module.exports = ['+entries.join(',')+'];\n');
