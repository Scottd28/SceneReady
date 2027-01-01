import type { Scene } from './plan';

export type Show = {
  settings?:import('./settings').Settings;
  archived?:boolean;
  coverDesign?:number;
  coverImage?:string;
  coverShowTitle?:boolean;
  id:string; title:string; author:string; palette:number; roles:string[]; voices:Record<string,string>; scenes:Scene[];
};

const heading = /^(act|scene)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i;
const capital = /^[\p{Lu}][\p{Lu}\d ’'_-]{0,39}$/u;
const direction = /^(?:blackout|curtain|lights (?:up|down|out)|pause|silence|beat|end of (?:play|scene|act))\.?$/i;

// Fit a printed-page sequence to the scan, then decode the most consistent
// increasing section labels. A scan can contain one page or a facing pair.
export function analyzeLayout(source:string){
  const rows=source.split(/\r\n?|\n/).map(row=>row.trim());
  const marker=/^\[Page (\d+)\]$/i;
  const starts=rows.flatMap((row,i)=>marker.test(row)?[i]:[]);
  if(!starts.length)starts.push(-1);
  const hidden=new Set<number>();
  const numbers:{i:number;n:number;page:number;end:boolean}[]=[];
  let title='';
  for(const [p,start] of starts.entries()){
    const end=starts[p+1]??rows.length;
    const ids=rows.slice(start+1,end).flatMap((s,k)=>s?[start+1+k]:[]);
    const first=rows[ids[0]??-1]??'';
    const page=Number(rows[start]?.match(marker)?.[1]??1);
    const byline=ids.slice(0,6).some(i=>/^by(?:\s|$)/i.test(rows[i]!));
    const imprint=ids.slice(0,12).findLast(i=>/\b(?:imprint of|editions?|publisher|published by|isbn|copyright)\b|©/i.test(rows[i]!));
    if(page===1&&byline&&imprint!==undefined){
      title=first.toLowerCase();
      for(const i of ids)if(i<=imprint)hidden.add(i);
    }
    if(title&&first.toLowerCase()===title)hidden.add(ids[0]!);
    const about=ids.slice(0,3).find(i=>/^about the (?:author|playwright)[:.]?$/i.test(rows[i]!));
    if(about!==undefined&&p>=starts.length-2){
      for(const i of ids)if(i>=about)hidden.add(i);
    }
    for(const i of ids){
      if(hidden.has(i))continue;
      const m=rows[i]!.match(/^(\d{1,3})[.)]?$/);
      if(m&&Number(m[1]))numbers.push({i,n:Number(m[1]),page,end:i===ids.at(-1)});
    }
  }
  let fit={stride:1,offset:0,votes:1};
  for(const stride of [1,2]){
    const votes=new Map<number,number>();
    for(const item of numbers){
      if(!item.end)continue;
      const offset=item.n-stride*item.page;
      const count=(votes.get(offset)??0)+1;
      votes.set(offset,count);
      if(count>fit.votes)fit={stride,offset,votes:count};
    }
  }
  type Path={score:number;i:number;n:number;previous?:Path};
  const best=new Map<number,Path>();
  let winner:Path|undefined;
  for(const {i,n,page,end} of numbers){
    const folio=fit.stride*page+fit.offset;
    if(end&&starts[0]!==-1||fit.votes>=2&&n<=folio&&n>folio-fit.stride)continue;
    let path:Path={score:1,i,n};
    for(let gap=1;gap<=6;gap++){
      const previous=best.get(n-gap);
      if(!previous)continue;
      const score=previous.score+(gap===1?3:1);
      if(score>path.score)path={score,i,n,previous};
    }
    if(path.score>(best.get(n)?.score??0))best.set(n,path);
    if(path.score>(winner?.score??0))winner=path;
  }
  const labels:number[]=[];
  if(winner&&winner.score>=4){
    for(let path:Path|undefined=winner;path;path=path.previous){
      rows[path.i]='Scene '+path.n;
      labels.push(path.n);
    }
    labels.reverse();
  }
  const gaps=labels.flatMap((n,k)=>k&&n>labels[k-1]!+1?[n]:[]);
  return {text:rows.filter((_,i)=>!hidden.has(i)).join('\n'),labels,gaps,removed:hidden.size};
}

export function parseScript(text:string,id:string,solo=false,clean=true) {
  const layout=clean?analyzeLayout(text):{text,labels:[],removed:0,gaps:[]};
  const structured=layout.labels.length>0||layout.text.split(/\r?\n/).some(row=>heading.test(row.trim()));
  const scenes:Scene[]=[];
  const cast=new Map<string,string>();
  let page:number|undefined;
  let scene:Scene|undefined;
  let speaker:string|null=null;
  let continued=false;
  let closing='';
  function add(body:string,role:string|null){
    if(!scene){
      scene={id:id+'-s'+scenes.length,title:solo&&page&&!structured?'Page '+page:'Scene 1',lines:[]};
      scenes.push(scene);
    }
    if(role){
      const key=role.toLowerCase();
      if(!cast.has(key))cast.set(key,role);
      role=cast.get(key)!;
    }
    const last=scene.lines.at(-1);
    if(!solo&&continued&&role&&last?.speaker===role){
      last.text+=' '+body;
    }else{
      scene.lines.push({id:scene.id+'-l'+scene.lines.length,text:body,speaker:role,page,passage:solo||undefined});
    }
    continued=!!role;
  }
  for(const raw of layout.text.split(/\r\n?|\n/)){
    let line=raw.trim();
    if(!line){if(solo)continued=false;continue;}
    const marker=line.match(/^\[Page (\d+)\]$/i);
    if(marker){
      page=Number(marker[1]);
      if(solo){if(!structured)scene=undefined;continued=false;closing='';}
      continue;
    }
    if(page&&/^(?:page\s+)?\d{1,4}$|^[|:·]+$/i.test(line))continue;
    if(closing){
      add(line,null);
      if(line.includes(closing))closing='';
      continue;
    }
    if(heading.test(line)){
      scene={id:id+'-s'+scenes.length,title:line,lines:[]};
      scenes.push(scene);
      speaker=null;
      continued=false;
      continue;
    }
    if(direction.test(line)){add(line,null);continue;}
    if(solo)speaker='Solo';
    else{
      const label=line.replace(/\s*\(cont[’']?d\)/i,'');
      const match=label.match(/^([\p{L}][\p{L}\d ’'_-]{0,39}?)(:|\.(?=\s|$))\s*(.*)$/u);
      const name=match?.[1]?.trim();
      if(name&&(capital.test(name)||(match?.[2]===':'&&name.split(/\s+/).every(w=>/^\p{Lu}/u.test(w)))||cast.has(name.toLowerCase()))){
        speaker=name;
        continued=false;
        line=match![3]!;
      }else if(capital.test(label)&&label!=='I'&&label.split(/\s+/).length<=4){
        speaker=label;
        continued=false;
        continue;
      }
    }
    for(const piece of line.split(/(\[[^\]]*\]|\([^)]*\))/)){
      const part=piece.trim();
      if(!part)continue;
      if(/^[[(]/.test(part)){
        const end=part.startsWith('[')?']':')';
        if(!part.includes(end)&&!solo)closing=end;
        add(part,null);
      }else add(part,speaker);
    }
  }
  return {labels:layout.labels,gaps:layout.gaps,removed:layout.removed,scenes:scenes.filter(s=>s.lines.some(l=>l.speaker)),roles:[...cast.values()]};
}
