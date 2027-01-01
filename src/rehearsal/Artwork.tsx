import { SvgXml } from 'react-native-svg';
import { usePreferences } from './preferences';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Image, StyleSheet, Text, View, type ImageStyle } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';

export const palettes = [
  ['#224e49','#80c795'], ['#802f49','#ff965f'], ['#273776','#a98ee7'], ['#653728','#e7b460'],
  ['#112e78','#bccdf6'], ['#15483e','#bed9cc'], ['#af301c','#f5c2ad'],
  ['#252522','#ddd5c0'], ['#52407d','#ddd4fa'], ['#efc4cb','#f9e2e6'],
] as const;
export const importPaletteNames = ['Midnight', 'Pine', 'Vermilion', 'Charcoal', 'Iris', 'Blush'] as const;
export const coverDesigns = ['Quotation', 'Twelfth Night', 'The Seagull', 'Interval', 'Current', 'Hamlet'] as const;
export const importPaletteOffset = palettes.length - importPaletteNames.length;
export type Cover = number | {
  colors: readonly [string,string]; title: string; design?: number; imageUri?: string;
  textColor?: string; motifColor?: string; titleVisible?: boolean;
};
const GlassEnabled = createContext(false);

export function Art({cover,style,back=false}:{cover:Cover;style:ImageStyle;back?:boolean}) {
  if (typeof cover === 'number') return <Image accessible={false} source={cover} style={[style,back && {width:'100%',height:'100%'}]} blurRadius={back?42:0}/>;
  const [base,light] = cover.colors;
  return <View style={[style,{overflow:'hidden',backgroundColor:base}]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {cover.imageUri
      ? <Image accessible={false} source={{uri:cover.imageUri}} resizeMode="cover" style={StyleSheet.absoluteFill}/>
      : null}
    {cover.imageUri && <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:'#1118'}]}/>}
    {!back && !cover.imageUri && cover.design !== undefined
      ? <CoverMotif design={cover.design} color={cover.motifColor ?? light}/>
      : cover.imageUri ? null : [0,1,2,3,4,5].map(i=><View key={i} style={{position:'absolute',width:back?'135%':'72%',aspectRatio:1,
        borderRadius:999,top:back?(-38+i*5)+'%' as `${number}%`:'12%',left:`${(back?-50:12)+i*4}%`,
        backgroundColor:light,opacity:back?.13:.32}}/>)}
    {!back && cover.titleVisible!==false && <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={3} style={{position:'absolute',top:'6%',left:'11%',right:'6%',
      color:cover.textColor ?? '#fff0cf',fontFamily:Platform.OS==='ios'?'Georgia':'serif',fontSize:Number(style.width)*(cover.title.length>18?.105:.15)}}>{cover.title}</Text>}
  </View>;
}

// Original 420 × 588 paths from mockups/import.html.
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('')

const comma='<path d="M0 0C0 -52 38 -85 84 -85C139 -85 173 -42 173 22C173 112 113 192 6 232L-2 213C61 177 96 128 96 75C44 90 0 53 0 0Z"/>'
const quotation='<g fill="#ffebcd" transform="translate(71 345) skewX(-5)">'+comma+'<g transform="translate(202 0)">'+comma+'</g></g>'
const interval='<g fill="#ffe7bc" transform="translate(48 264)">'+repeat(9,i=>`<path d="M${i*41} 0h${4+i*3.9}v${282-i*10}l-${4+i*3.9} 13Z"/>`)+'</g>'
const currentArt='<g fill="none" stroke="#ffe2ae" stroke-width="2.35">'+repeat(29,i=>`<path d="M-10 ${282+i*9} C150 ${236+i*17} 224 ${740-i*17} 440 ${408-i*6}"/>`)+'</g>'
const hamletArt='<g stroke="#d7b558" fill="none" stroke-width="2">'+Array.from({length:12},(_,j)=>'<rect x="'+(53+j*9)+'" y="'+(237+j*9)+'" width="'+(326-j*18)+'" height="'+(326-j*18)+'" transform="rotate('+j*3+' 216 400)"/>').join('')+'</g>'
const designs:[string,string][]=[['Quotation',quotation],['Twelfth Night',Array.from({length:10},(_,j)=>'<circle cx="346" cy="519" r="'+(24+j*28)+'" fill="none" stroke="#eac36c" stroke-width="1.65"/>').join('')+'<g fill="#f9d782"><circle cx="346" cy="519" r="11"/><circle cx="346" cy="285" r="8"/><circle cx="142" cy="519" r="7"/><circle cx="220" cy="287" r="5"/></g>'],['The Seagull','<path fill="#ffebc8" d="M10 511 Q130 405 197 366 Q236 281 411 229 Q315 276 273 341 L442 300 Q322 376 269 389 Q211 390 161 444 L111 490 L136 436Z"/><path stroke="#f6d5a4" stroke-width="2" d="M0 527 Q203 505 420 527M0 544Q250 519 420 544"/>'],['Interval',interval],['Current',currentArt],['Hamlet',hamletArt]]

export function CoverMotif({design,color,tile=false}:{design:number;color:string;tile?:boolean}) {
  let paths=(designs[design]??designs[0])![1];
  if(color==='#60223e') paths=paths.replace(/#[a-f0-9]{6}/gi,color);
  if(tile) paths=paths.replace(/stroke-width="[^"]+"/g,'stroke-width="5"');
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <SvgXml width="100%" height="100%" xml={'<svg viewBox="0 '+(tile?'192 420 420':'0 420 588')+'">'+paths+'</svg>'}/>
  </View>;
}

export function Stage({cover,children}:{cover:Cover;children:ReactNode}) {
  const {solid}=usePreferences();
  const [opaque,setOpaque] = useState(Platform.OS==='ios');
  useEffect(()=>{
    AccessibilityInfo.isReduceTransparencyEnabled().then(setOpaque);
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged',setOpaque);
    return ()=>sub.remove();
  },[]);
  return <View style={{flex:1,backgroundColor:'#111522'}}>
    {!solid&&!opaque&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}>
      {typeof cover==='number'||cover.imageUri
        ? <Image accessible={false} source={typeof cover==='number'?cover:{uri:cover.imageUri}} blurRadius={58}
            style={{width:'100%',height:'100%',transform:[{scale:1.18}]}}/>
        : <View style={[StyleSheet.absoluteFill,{backgroundImage:`linear-gradient(145deg, ${cover.colors[1]}, ${cover.colors[0]} 49%, ${cover.colors[1]})`}]}/>}
      <View style={[StyleSheet.absoluteFill,{backgroundImage:'linear-gradient(180deg, #080c1b96, #080c1bc9 44%, #080c1b91)'}]}/>
    </View>}
    <GlassEnabled.Provider value={!solid && !opaque && isLiquidGlassAvailable() && isGlassEffectAPIAvailable()}>
      {children}
    </GlassEnabled.Provider>
  </View>;
}

export function Lens(){
  const enabled = useContext(GlassEnabled);
  const style = [StyleSheet.absoluteFill,{borderRadius:32}];
  return enabled ? <GlassView pointerEvents="none" style={[style,{backgroundColor:"#ffffff1c"}]} colorScheme="dark" glassEffectStyle="regular"/> :
    <View pointerEvents="none" style={[style,{backgroundColor:'#343942',borderColor:'#ffffff50',borderWidth:1}]}/>;
}
