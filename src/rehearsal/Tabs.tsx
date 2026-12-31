import { Pressable, StyleSheet, Text, View } from 'react-native';
const tabs=['Library','Activity','Account'] as const;
export type Tab=typeof tabs[number];
const blue='#153994';
export function Tabs({tab,navigate}:{tab:Tab;navigate:(tab:Tab)=>void}){
  return <View style={s.tabs}>
    {tabs.map(label=>{
      const selected=tab===label;
      return <Pressable key={label} accessibilityRole="tab" accessibilityState={{selected}}
        onPress={selected?undefined:()=>navigate(label)} style={[s.tab,selected && [s.chosen,tab==='Account' && {backgroundColor:'#dcebe1'}]]}>
        <View accessible={false} style={s.icon}>
          {label==='Library' ? <View style={s.bookIcon}>
            <View style={[s.bookPage,s.leftPage,{borderColor:selected?blue:'#54555b'}]}/>
            <View style={[s.bookPage,s.rightPage,{borderColor:selected?blue:'#54555b'}]}/>
          </View> : label==='Activity' ? <View style={s.activityIcon}>
            {[8,17,12,23,13,19,8].map((height,i)=><View key={i} style={{
              width:2.5,height,backgroundColor:selected?blue:'#54555b',borderRadius:2,
            }}/>)}
          </View> : <View style={s.accountIcon}>
            <View style={[s.head,{borderColor:selected?'#285840':'#54555b'}]}/>
            <View style={[s.shoulders,{borderColor:selected?'#285840':'#54555b'}]}/>
          </View>}
        </View>
        <Text style={[s.strong,{color:selected?(tab==='Account'?'#285840':blue):'#54555b'}]}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}

const s=StyleSheet.create({
  chosen:{backgroundColor:'#dfe7f9'},strong:{fontSize:16,fontWeight:'600',textAlign:'center'},
  tabs:{flexDirection:'row',marginHorizontal:16,backgroundColor:'#fffffff0',padding:5,marginVertical:6,borderRadius:36,boxShadow:'0 3px 15px #13234018'},
  tab:{minHeight:54,flex:1,paddingHorizontal:3,borderRadius:26,justifyContent:'center',alignItems:'center',gap:2},
  icon:{height:25,justifyContent:'center',alignItems:'center'},
  bookIcon:{height:21,width:25,flexDirection:'row',justifyContent:'center'},
  bookPage:{width:11,height:19,borderWidth:2},
  leftPage:{borderTopLeftRadius:10,borderBottomLeftRadius:2,borderRightWidth:1},
  rightPage:{borderTopRightRadius:10,borderBottomRightRadius:2,borderLeftWidth:1},
  activityIcon:{height:24,flexDirection:'row',alignItems:'center',gap:2},
  accountIcon:{width:24,height:24,alignItems:'center',justifyContent:'flex-end'},
  head:{position:'absolute',top:0,width:10,height:10,borderWidth:2,borderRadius:7},
  shoulders:{width:22,height:12,borderWidth:2,borderTopLeftRadius:13,borderTopRightRadius:13,borderBottomWidth:0},
});
