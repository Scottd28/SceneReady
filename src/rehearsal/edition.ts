import type { Cover } from './Artwork';
import { plan, type Scene } from './plan';
import { production } from './sample';

const ring: Scene = {
  id: 'ring',
  title: 'Act II, Scene 2',
  lines: [
    ['Were not you even now with the Countess Olivia?', 'Even now, sir. On a moderate pace I have since arrived but hither.'],
    ['She returns this ring to you, sir. You might have saved me my pains, to have taken it away yourself.', 'She took the ring of me. I’ll none of it.'],
    ['If it be worth stooping for, there it lies, in your eye. If not, be it his that finds it.', 'I left no ring with her. What means this lady?'],
  ].flatMap((pair, i) => pair.map((text, j) => ({
    id: `ring-${i}-${j}`, text, speaker: j ? 'Viola' : 'Malvolio',
  }))),
};

// The supplied excerpt displays each exchange as one cue/response page.
export const preview = {
  reviewAudio:false, followCues:false, handsFree:false, audio:{} as Record<number,string>, speed:1, delay:0.5,
  showId: 'ring-demo', linesVisible: false, title: 'Twelfth Night', cover: require('../../assets/player/night.png') as Cover,
  label: 'Full Scene', steps: plan([ring], 'Viola', {kind: 'full', sceneId: ring.id})
    .filter(step => step.kind === 'actor'),
};

export const demos: import('./importScript').Show[] = [
  {id:'ring-demo',title:preview.title,author:'William Shakespeare',palette:2,roles:['Viola'],voices:{},scenes:[ring]},
  {id:production.id,title:production.title,author:'',palette:2,roles:[production.actor],voices:{},scenes:production.scenes},
];
