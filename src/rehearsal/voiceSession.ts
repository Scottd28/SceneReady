import type { Step } from './plan';
import type { Note } from './reportData';

// Full Scene already played the cue on its own step. Cue Run and focused
// practice carry it on the actor step instead.
export function spokenCue(steps:Step[],index:number){
  const current=steps[index];
  if(!current)return;
  if(current.kind!=='actor')return current.lines[0]?.text;
  const previous=steps[index-1];
  if(previous&&previous.kind!=='actor'&&previous.scene.id===current.scene.id)return;
  return current.previous?.text;
}

// Replays share the original recording, including after intervening directions.
export function cueJobs(steps:Step[],voice:(speaker:string)=>number){
  type Job={text:string;voice:'male'|'female';indices:number[]};
  const unique=new Map<string,Job>();
  const sources=new Map<string,Job>();
  for(const [index,step] of steps.entries()){
    const text=spokenCue(steps,index);
    const line=step.kind==='actor'?step.previous:step.lines[0];
    if(!line)continue;
    if(!text){
      sources.get(line.id)?.indices.push(index);
      continue;
    }
    const preset=voice(line.speaker??'')%2?'male':'female';
    const key=preset+':'+text;
    const job:Job=unique.get(key)??{text,voice:preset,indices:[]};
    job.indices.push(index);
    unique.set(key,job);
    sources.set(line.id,job);
  }
  return [...unique.values()];
}

export function reviewNotes(prompts:number[], transcripts:Map<number,string>):Note[]{
  const called=new Set(prompts);
  return [...new Set([...prompts,...transcripts.keys()])].sort((a,b)=>a-b).map(index=>({
    index,category:called.has(index)?'Called line':'Needs review',heard:transcripts.get(index),
  }));
}

const words=(text:string)=>text.normalize('NFKC').toLowerCase()
  .replace(/(^|\s)(?:cuz|['’]cause)\b/g,'$1because')
  .replace(/\b([a-z]{2,})in['’](?=\s|[.,!?;:]|$)/g,'$1ing')
  .replace(/[’']/g,'').match(/[\p{L}\p{N}]+/gu)?.join(' ');

export function matchesTurn(script:string,heard:string){
  const expected=words(script);
  return !!expected&&expected===words(heard);
}

// A solo page is broken into display passages. A recording can span several
// of them. Compare complete passages against prefixes of the spoken words.
export function soloRange(steps:Step[],start:number,heard:string){
  const first=steps[start];
  const tokens=[...heard.matchAll(/\S+/gu)].filter(t=>words(t[0]));
  const speech=tokens.map(t=>words(t[0]));
  let end=start,cut=speech.length;
  if(first?.kind==='actor'&&first.lines[0]?.passage&&speech.length){
    let row=Array.from({length:Math.min(800,speech.length)+1},(_,i)=>i);
    let length=0,best=0;
    for(let i=start;i<steps.length;i++){
      const step=steps[i]!;
      if(step.kind!=='actor'||step.scene.id!==first.scene.id||!step.lines[0]?.passage||
        step.lines[0].speaker!==first.lines[0].speaker||i>start&&(step.previous||step.switchFrom))break;
      const part=words(step.lines.map(l=>l.text).join(' '))?.split(' ');
      if(!part||length+part.length>row.length*1.4)break;
      const from=cut;
      for(const word of part){
        const next=[++length];
        for(let j=1;j<row.length;j++){
          next.push(Math.min(row[j]!+1,next[j-1]!+1,row[j-1]!+Number(word!==speech[j-1])));
        }
        row=next;
      }
      let at=1;
      for(let j=2;j<row.length;j++)if(row[j]!<row[at]!)at=j;
      const score=at-2*row[at]!;
      if(i>start){
        const slice=speech.slice(from,at);
        const remaining=[...slice];
        let hits=0;
        for(const word of part){
          const pos=remaining.indexOf(word);
          if(pos>=0){hits++;remaining.splice(0,pos+1);}
        }
        if(slice.at(-1)!==part.at(-1)||hits<Math.ceil(part.length*.65)||score<=best||row[at]!>length*.35||
          (part.length<4&&slice.join(' ')!==part.join(' ')))break;
      }
      if(i===start&&row[at]!>length*.5)break;
      end=i;best=score;cut=at;
    }
  }
  // Keep uncertain overflow available for review without marking a wall of
  // text as errors. Never use it as evidence of reaching the next passage.
  const offset=speech.length-cut>=4?tokens[cut]?.index:undefined;
  return {end,heard:heard.slice(0,offset).trim(),extra:offset===undefined?'':heard.slice(offset).trim()};
}

// A pause after a complete ending isn't a dropped line, even if the
// recognizer substituted words earlier in the response.
export function droppedEnding(script:string,heard:string){
  const expected=words(script)?.split(' ')??[];
  const actual=words(heard)?.split(' ')??[];
  if(!actual.length||actual.length>=expected.length)return false;
  if(actual.every((word,i)=>word===expected[i]))return true;
  const tail=expected.slice(-Math.min(3,actual.length));
  return actual.slice(-tail.length).join(' ')!==tail.join(' ');
}

export type Attempt={index:number;dropped?:boolean;endIndex?:number;visible:boolean;prompted:boolean;heard?:string;script:string};
export function outcomes(attempts:Attempt[]){
  const matched=attempts.filter(a=>a.heard&&matchesTurn(a.script,a.heard));
  const recorded=attempts.filter(a=>a.heard).length;
  return {total:attempts.length,recorded,matched:matched.length,
    independent:matched.filter(a=>!a.visible&&!a.prompted).length,
    assisted:attempts.filter(a=>a.visible||a.prompted).length};
}

// Some recognizers send cumulative text, others emit a new segment after a pause.
export function combineSpeech(previous:string,next:string){
  if(!previous)return next;
  const prefix=words(previous);
  const result=words(next);
  return prefix&&result&&(result===prefix||result.startsWith(prefix+' '))?next:previous+' '+next;
}

export function quietGain(peak:number){
  return peak<0.001?0:Math.max(1,Math.min(6,0.5/peak));
}

export function comparePassage(script:string,heard:string){
  const split=(text:string)=>text.split(/(\s+)/).map(text=>({text,key:words(text),changed:false}));
  const left=split(script), right=split(heard);
  const a=left.filter(t=>t.key), b=right.filter(t=>t.key);
  // Linear-space alignment for long monologues.
  for(const token of [...a,...b])token.changed=true;
  function lengths(x:number,y:number,n:number,m:number,d:number){
    const row=new Uint32Array(m+1);
    for(let i=0;i<n;i++){
      let previous=0;
      const key=a[x+i*d]!.key;
      for(let j=0;j<m;j++){
        const old=row[j+1]!;
        row[j+1]=key===b[y+j*d]!.key?previous+1:Math.max(row[j]!,old);
        previous=old;
      }
    }
    return row;
  }
  function align(x:number,y:number,n:number,m:number){
    if(!n||!m)return;
    if(n===1){
      for(let j=y;j<y+m;j++)if(a[x]!.key===b[j]!.key){
        a[x]!.changed=b[j]!.changed=false;
        break;
      }
      return;
    }
    const mid=Math.floor(n/2);
    const prefix=lengths(x,y,mid,m,1);
    const suffix=lengths(x+n-1,y+m-1,n-mid,m,-1);
    let cut=0;
    for(let j=1;j<=m;j++){
      if(prefix[j]!+suffix[m-j]!>prefix[cut]!+suffix[m-cut]!)cut=j;
    }
    align(x,y,mid,cut);
    align(x+mid,y+cut,n-mid,m-cut);
  }
  align(0,0,a.length,b.length);
  return {left,right};
}

export function afterPlayback(actor:boolean,handsFree:boolean,followCues:boolean){
  if(actor)return handsFree?'listen':'wait';
  return handsFree||followCues?'advance':'wait';
}

export function attemptNotes(prompts:number[],attempts:Attempt[]){
  const heard=new Map<number,string>();
  for(const a of attempts){
    if(a.heard&&(a.dropped||a.prompted||!matchesTurn(a.script,a.heard)))heard.set(a.index,a.heard);
  }
  return reviewNotes(prompts,heard).map(note=>{
    const attempt=attempts.findLast(a=>a.index===note.index&&a.heard===note.heard);
    if(attempt?.dropped)return {...note,category:'Dropped' as const,endIndex:attempt.endIndex};
    return attempt?.endIndex!==undefined?{...note,endIndex:attempt.endIndex}:note;
  });
}

export type Phrase={transcript:string;script:string;heard:string;offset:number;count:number;changed:boolean};
export function phrases(script:string,heard:string){
  const {left,right}=comparePassage(script,heard);
  const result:Phrase[]=[];
  let i=0,j=0;
  while(i<left.length||j<right.length){
    const start=i, other=j;
    while(i<left.length&&(!left[i]!.key||left[i]!.changed))i++;
    while(j<right.length&&(!right[j]!.key||right[j]!.changed))j++;
    const span=left.slice(start,i);
    const count=span.filter(t=>t.changed).length;
    const replacement=right.slice(other,j);
    const changed=count>0||replacement.some(t=>t.changed);
    const transcript=replacement.map(t=>t.text).join('');
    if(span.length||replacement.length)result.push({script:span.map(t=>t.text).join(''),transcript,heard:transcript.trim(),offset:start,count,changed});
    if(i<left.length&&j<right.length){
      result.push({script:left[i]!.text,transcript:right[j]!.text,heard:right[j]!.text,offset:i,count:1,changed:false});
      i++;j++;
    }
  }
  return result;
}

export function coverage(attempts:Attempt[],notes:Note[]){
  let total=0,matched=0,confirmed=0;
  const reviewed=new Set<number>();
  for(const attempt of [...attempts].reverse()){
    if(!attempt.heard||!words(attempt.heard))continue;
    const corrections=reviewed.has(attempt.index)?undefined:notes.find(n=>n.index===attempt.index&&n.heard===attempt.heard);
    if(corrections)reviewed.add(attempt.index);
    for(const part of phrases(attempt.script,attempt.heard)){
      total+=part.count;
      if(!part.changed)matched+=part.count;
      else if(corrections?.confirmed?.includes(part.offset))confirmed+=part.count;
      else if(corrections?.corrections?.[part.offset]){
        for(const phrase of phrases(part.script,corrections.corrections[part.offset]!)){
          if(!phrase.changed)confirmed+=phrase.count;
        }
      }
    }
  }
  return {total,matched,confirmed};
}

export function contextFor(parts:Phrase[],offset:number){
  const index=parts.findIndex(p=>p.offset===offset);
  const context=(items:Phrase[])=>items.map(p=>p.script).join('').trim().split(/\s+/).filter(Boolean);
  const before=context(parts.slice(0,index));
  const after=context(parts.slice(index+1));
  return {before:(before.length>14?'… ':'')+before.slice(-14).join(' '),
    after:after.slice(0,14).join(' ')+(after.length>14?' …':'')};
}

export function reviewCounts(attempts:Attempt[],notes:Note[]){
  const counts={pending:0,wording:0,recognition:0};
  for(const note of notes){
    if(!note.heard)continue;
    const attempt=attempts.findLast(a=>a.index===note.index&&a.heard===note.heard);
    if(!attempt)continue;
    for(const part of phrases(attempt.script,note.heard)){
      if(!part.changed)continue;
      const edit=note.corrections?.[part.offset];
      if(note.confirmed?.includes(part.offset)||(edit!==undefined&&words(edit)===words(part.script)))counts.recognition++;
      else if(note.verified?.includes(part.offset)||edit!==undefined)counts.wording++;
      else counts.pending++;
    }
  }
  return counts;
}

