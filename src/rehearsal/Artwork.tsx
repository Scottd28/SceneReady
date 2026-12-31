import { usePreferences } from './preferences';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Image, StyleSheet, Text, View, type ImageStyle } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';

export const palettes = [
  ['#224e49','#80c795'], ['#802f49','#ff965f'], ['#273776','#a98ee7'], ['#653728','#e7b460'],
  ['#112e78','#bccdf6'], ['#16473e','#bed9cc'], ['#b63221','#f5c2ad'],
  ['#21211e','#d6c9a5'], ['#813147','#edd4db'], ['#efc4cb','#f9e2e6'],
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
    {!back && cover.design !== undefined
      ? <CoverMotif design={cover.design} color={cover.motifColor ?? light}/>
      : [0,1,2,3,4,5].map(i=><View key={i} style={{position:'absolute',width:back?'135%':'72%',aspectRatio:1,
        borderRadius:999,top:back?(-38+i*5)+'%' as `${number}%`:'12%',left:`${(back?-50:12)+i*4}%`,
        backgroundColor:light,opacity:back?.13:.32}}/>)}
    {!back && cover.titleVisible!==false && <Text numberOfLines={2} style={{position:'absolute',bottom:'9%',left:'8%',right:'6%',
      color:cover.textColor ?? '#fff0cf',fontWeight:'700',fontSize:Number(style.width)*.13}}>{cover.title}</Text>}
  </View>;
}

export function CoverMotif({design,color}:{design:number;color:string}) {
  if (design === 0) return <View pointerEvents="none" style={motif.base}>
    <Text style={[motif.quote,{color}]}>“</Text><Text style={[motif.quote,motif.quoteSecond,{color}]}>”</Text>
  </View>;
  if (design === 1) return <View pointerEvents="none" style={[motif.base,{justifyContent:'center',alignItems:'center'}]}>
    {[0,1,2,3,4,5].map(i=><View key={i} style={{
      position:'absolute',width:'24%',aspectRatio:1,borderRadius:999,borderWidth:1.5,borderColor:color,
      right:`${4+i*4}%`,bottom:`${16+i*4}%`,opacity:.85,
    }}/>)}
    <View style={{position:'absolute',width:'4%',aspectRatio:1,borderRadius:99,backgroundColor:color,right:'42%',bottom:'43%'}}/>
  </View>;
  if (design === 2) return <View pointerEvents="none" style={motif.base}>
    {[0,1,2].map(i=><View key={i} style={{
      position:'absolute',height:2,backgroundColor:color,width:'105%',left:'-5%',
      bottom:`${19+i*5}%`,transform:[{rotate:`${i===1?-5:5}deg`}],opacity:.9,
    }}/>)}
    <View style={{position:'absolute',width:'44%',height:2,backgroundColor:color,right:'2%',bottom:'47%',transform:[{rotate:'-18deg'}]}}/>
    <View style={{position:'absolute',width:'30%',height:2,backgroundColor:color,right:'21%',bottom:'54%',transform:[{rotate:'-31deg'}]}}/>
  </View>;
  if (design === 3) return <View pointerEvents="none" style={[motif.base,{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5}]}>
    {Array.from({length:9},(_,i)=><View key={i} style={{
      width:`${2+i*.45}%`,height:`${25+(8-i)*3}%`,backgroundColor:color,opacity:.8,
      transform:[{rotate:'4deg'}],
    }}/>)}
  </View>;
  if (design === 4) return <View pointerEvents="none" style={motif.base}>
    {Array.from({length:8},(_,i)=><View key={i} style={{
      position:'absolute',width:'125%',height:'9%',left:'-15%',bottom:`${17+i*5}%`,
      borderTopWidth:1.5,borderColor:color,borderRadius:999,transform:[{rotate:i%2?'12deg':'-12deg'}],opacity:.86,
    }}/>)}
  </View>;
  return <View pointerEvents="none" style={[motif.base,{alignItems:'center',justifyContent:'center'}]}>
    {Array.from({length:8},(_,i)=><View key={i} style={{
      position:'absolute',width:`${22+i*9}%`,aspectRatio:1,borderWidth:1.3,borderColor:color,
      transform:[{rotate:`${i*4}deg`}],opacity:.8,
    }}/>)}
  </View>;
}

const motif = StyleSheet.create({
  base:{...StyleSheet.absoluteFill,overflow:'hidden'},
  quote:{position:'absolute',fontFamily:'Georgia',fontSize:180,lineHeight:190,top:'9%',right:'4%',opacity:.9},
  quoteSecond:{top:'38%',right:'37%',fontSize:145},
});

export function Stage({cover,children}:{cover:Cover;children:ReactNode}) {
  const {solid}=usePreferences();
  const [opaque,setOpaque] = useState(true);
  useEffect(()=>{
    AccessibilityInfo.isReduceTransparencyEnabled().then(setOpaque);
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged',setOpaque);
    return ()=>sub.remove();
  },[]);
  return <View style={{flex:1,backgroundColor:'#111522'}}>
    <Art cover={cover} style={StyleSheet.absoluteFill} back/>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'#05081170'}]}/>
    <GlassEnabled.Provider value={!solid && !opaque && isLiquidGlassAvailable() && isGlassEffectAPIAvailable()}>
      {children}
    </GlassEnabled.Provider>
  </View>;
}

export function Lens(){
  const enabled = useContext(GlassEnabled);
  const style = [StyleSheet.absoluteFill,{borderRadius:32}];
  return enabled ? <GlassView pointerEvents="none" style={style} colorScheme="dark" glassEffectStyle="regular"/> :
    <View pointerEvents="none" style={[style,{backgroundColor:'#343942',borderColor:'#ffffff50',borderWidth:1}]}/>;
}
