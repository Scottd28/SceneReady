import type { Scene } from './plan';

export type Show = {
  settings?:import('./settings').Settings;
  archived?:boolean;
  coverDesign?:number;
  coverImage?:string;
  coverShowTitle?:boolean;
  id:string; title:string; author:string; palette:number; roles:string[]; voices:Record<string,string>; scenes:Scene[];
};

export function parseScript(text:string,id:string) {
  const scenes:Scene[] = [];
  let page:number|undefined;
  let scene:Scene|undefined;
  let pending = '';
  const cast = new Map<string,string>();
  for (const line of text.split(/\r\n?|\n/).map(x=>x.trim()).filter(Boolean)) {
    const marker = line.match(/^\[Page (\d+)\]$/i);
    if (marker) { page=Number(marker[1]); continue; }
    const heading = /^(act|scene)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five)\b/i.test(line);
    if (heading || !scene) {
      scene = {id:id+'-s'+scenes.length,title:heading?line:'Scene 1',lines:[]};
      scenes.push(scene);
      pending='';
      if (heading) continue;
    }
    const direction = /^[[(]/.test(line);
    const match = !direction && line.match(/^([\p{L}][\p{L}\d ’'._-]{0,55}?)(?::|\.\s+)\s*(.*)$/u);
    if (!direction && !match && /^[\p{Lu}][\p{Lu} ’'-]{1,40}$/u.test(line)) {
      pending=line;
      continue;
    }
    const speaker = direction ? '' : match ? match[1]!.trim() : pending;
    const body = match ? match[2]!.trim() : line;
    if (!body) { pending=speaker; continue; }
    const previous=scene.lines.at(-1);
    if (!direction && !speaker && previous?.speaker && page===previous.page) {
      previous.text+=' '+body;
      continue;
    }
    if (!direction) pending='';
    const key=speaker.toLowerCase();
    if (speaker && !cast.has(key)) cast.set(key,speaker);
    scene.lines.push({id:scene.id+'-l'+scene.lines.length,text:body,speaker:cast.get(key)??null,page});
  }
  return {scenes:scenes.filter(s=>s.lines.some(l=>l.speaker)),roles:[...cast.values()]};
}
