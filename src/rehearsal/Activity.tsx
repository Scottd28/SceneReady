import { Tabs, type Tab } from './Tabs';
import { usePreferences } from './preferences';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Art, palettes } from './Artwork';
import { coverFor } from './Import';
import { colors } from './reportData';
import { dayKey, matches, week, type Entry, type Filters, type Run } from './history';
import { history, readRun, saveRun } from './historyStore';
import Report from './Report';
import type { Show } from './importScript';

const blue='#153994';
const paper='#fcfaf5';
const short=(date:Date)=>date.toLocaleDateString(undefined,{month:'short',day:'numeric'});
const plural=(n:number,label:string)=>n+' '+label+(n===1?'':'s');

type Props={
  shows:Show[]; production:string; navigate:(tab:Tab)=>void;
  begin:(edition:Run['edition'])=>void;
  paused?:{edition:Run['edition'];index:number;resume:()=>void};
};

export default function Activity({shows,production,navigate,paused,begin}:Props){
  const {motion}=usePreferences();
  const [entries,refresh]=useState(history);
  const [filters,apply]=useState<Filters>({production});
  const [draft,edit]=useState<Filters>();
  const [query,search]=useState<string>();
  const [offset,setOffset]=useState(0);
  const [day,select]=useState('');
  const [run,view]=useState<Run>();
  const {width,fontScale}=useWindowDimensions();
  const compact=width/fontScale<350;
  const books=new Map(shows.map(show=>[show.id,show]));
  const filtered=entries.filter(row=>matches(row,filters,query??''));
  const days=week(filtered,offset);
  const today=dayKey(Date.now());
  const yesterday=new Date();
  yesterday.setDate(yesterday.getDate()-1);
  const count=days.reduce((sum,d)=>sum+d.items.length,0);
  const active=days.filter(d=>d.items.length).length;
  const rows=filtered.filter(row=>day?dayKey(row.at)===day:!offset||days.some(d=>d.key===dayKey(row.at)));
  const picked=days.find(d=>d.key===day);
  const tags=[books.get(filters.production??'')?.title,filters.mode,filters.note==='any'?'With notes':filters.note,
    picked?short(picked.date):offset?'Previous week':'',query].filter(Boolean);

  function reset(){
    apply({});edit(undefined);search(undefined);setOffset(0);select('');
  }
  function title(row:Entry){
    const key=dayKey(row.at);
    return key===today?'Today':key===dayKey(yesterday.getTime())?'Yesterday':
      new Date(row.at).toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'});
  }
  function field(label:string,key:keyof Filters,options:[string,string][]){
    return <View>
      <Text style={s.section}>{label}</Text>
      <View style={s.choices}>
        {options.map(([value,name])=>{
          const checked=(draft?.[key]??'')===value;
          return <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked}}
            onPress={()=>edit({...draft,[key]:value||undefined})} style={[s.choice,checked && s.chosen]}>
            <Text style={[s.body,checked && s.link]}>{checked?'✓  ':''}{name}</Text>
          </Pressable>;
        })}
      </View>
    </View>;
  }
  if(run) return <Report {...run} sample={false} atTime={run.at} savedNotes={run.notes}
    initialCategory={filters.note==='any'?undefined:filters.note}
    reviseNotes={notes=>{const updated={...run,notes};saveRun(updated);view(updated);}}
    close={()=>{refresh(history());view(undefined);}} again={()=>begin({...run.edition,handsFree:false})}/>;

  return <SafeAreaView style={s.screen}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <View style={s.row}>
        <Text accessibilityRole="header" style={s.title}>Activity</Text>
        <View style={s.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel="Search history" accessibilityState={{expanded:query!==undefined}}
            style={s.icon} onPress={()=>search(query===undefined?'':undefined)}>
            <Image source={require('../../assets/activity/search.png')} style={s.symbol}/>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Filter history" style={[s.icon,
            !!(filters.production||filters.note||filters.mode) && s.chosen]} onPress={()=>edit(filters)}>
            <Image source={require('../../assets/activity/filter.png')} style={s.symbol}/>
          </Pressable>
        </View>
      </View>
      {query!==undefined && <TextInput autoFocus accessibilityLabel="Search history" style={s.search}
        placeholder="Production, scene or role" value={query} onChangeText={search} clearButtonMode="while-editing"/>}
      {!!tags.length && <Pressable accessibilityRole="button" accessibilityLabel={'Clear filters, '+tags.join(', ')}
        onPress={reset} style={s.clear}><Text style={s.link}>{tags.join(' · ')}  ×</Text></Pressable>}
      <View style={s.row}>
        <View style={s.flex}>
          <Text style={s.meta}>{offset?short(days[0]!.date)+' – '+short(days[6]!.date):'Last 7 days'}</Text>
          <Text accessibilityLiveRegion="polite" style={s.total}>{plural(count,'rehearsal')} <Text style={s.meta}>· {plural(active,'day')}</Text></Text>
        </View>
        <View style={s.row}>{[-1,1].map(dir=>{
          const disabled=dir===1 && !offset;
          return <Pressable key={dir} accessibilityRole="button" accessibilityLabel={dir<0?'Previous seven days':'Next seven days'}
            disabled={disabled} onPress={()=>{setOffset(offset+dir);select('');}} style={s.icon}>
            <Text style={[s.arrow,disabled && {opacity:.26}]}>{dir<0?'‹':'›'}</Text>
          </Pressable>;
        })}</View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chart}>
        {days.map(d=><Pressable key={d.key} accessibilityRole="button" accessibilityState={{selected:day===d.key}}
          accessibilityLabel={d.date.toDateString()+', '+plural(d.items.length,'rehearsal')}
          onPress={()=>select(day===d.key?'':d.key)} style={[s.day,{minWidth:Math.max(44,44*fontScale)},day===d.key && s.chosen]}>
          <View style={s.pile}>
            {d.items.slice(0,4).map((item,i)=>{
              const show=books.get(item.showId);
              const color=show && !item.showId.endsWith('-demo')?palettes[show.palette]![0]:blue;
              return <View key={item.id} style={[s.book,{backgroundColor:color,width:i%2?'67%':'76%'}]}>
                <View style={s.binding}/>
              </View>;
            })}
            {d.items.length>4 && <Text style={s.small}>+{d.items.length-4}</Text>}
          </View>
          <Text style={s.small}>{d.date.toLocaleDateString(undefined,{weekday:'short'})}</Text>
          <Text style={[s.number,d.key===today && s.today]}>{d.date.getDate()}</Text>
        </Pressable>)}
      </ScrollView>
      {!rows.length && <View style={s.empty}>
        <Text style={s.body}>{!entries.length?'Finish a rehearsal to see it here.':'No rehearsals match this view.'}</Text>
        <Pressable accessibilityRole="button" style={s.clear} onPress={entries.length?reset:()=>navigate('Library')}>
          <Text style={s.link}>{entries.length?'Show all rehearsals':'Open Library'}</Text>
        </Pressable>
      </View>}
      {rows.map((row,i)=>{
        const show=books.get(row.showId);
        if(!show) return null;
        const tag=row.tags.find(t=>t===filters.note)??row.tags[0];
        const scope=row.mode==='Cue Run'?'Cue Run · '+plural(row.scenes.length,'scene'):row.scenes[0];
        return <View key={row.id}>
          {(!i||dayKey(rows[i-1]!.at)!==dayKey(row.at)) && <Text accessibilityRole="header" style={s.section}>{title(row)}</Text>}
          <Pressable accessibilityRole="button" onPress={()=>view(readRun(row.id,coverFor(show)))} style={s.entry}>
            <Art cover={coverFor(show)} style={s.cover}/>
            <View style={s.flex}>
              <View style={[s.row,compact && s.column]}>
                <Text style={[s.strong,{flexShrink:1}]}>{row.title}</Text>
                <Text style={s.meta}>{new Date(row.at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</Text>
              </View>
              <Text style={s.meta}>{row.roles.join(', ')} · {scope}</Text>
              {tag?<View style={s.tag}><View style={[s.dot,{backgroundColor:colors[tag]}]}/>
                <Text style={s.meta}>{tag}{row.tags.length>1?' +'+(row.tags.length-1):''}</Text>
              </View>:<Text style={s.meta}>No line notes</Text>}
            </View>
            <Text style={s.meta}>›</Text>
          </Pressable>
        </View>;
      })}
    </ScrollView>
    {paused && <Pressable accessibilityRole="button" onPress={paused.resume} style={s.resume}>
      <Art cover={paused.edition.cover} style={{width:34,height:48,borderRadius:4}}/>
      <View style={s.flex}><Text style={s.strong}>Resume {paused.edition.title}</Text>
        <Text style={s.meta}>{paused.edition.steps[paused.index]?.scene.title} · Turn {paused.index+1}</Text></View>
      <Text style={s.link}>▶</Text>
    </Pressable>}
    <Tabs tab="Activity" navigate={navigate}/>
    <Modal visible={!!draft} transparent animationType={motion?"none":"slide"} onRequestClose={()=>edit(undefined)}>
      <View style={s.shade}><View style={s.sheet}>
        <View style={s.row}><Text accessibilityRole="header" style={s.total}>Filter history</Text>
          <Pressable accessibilityRole="button" style={s.clear} onPress={()=>edit(undefined)}><Text style={s.link}>Cancel</Text></Pressable></View>
        <ScrollView>
          {field('Production','production',[['','All productions'],...shows.map((show):[string,string]=>[show.id,show.title])])}
          {field('Mode','mode',[['','Both modes'],['Full Scene','Full Scene'],['Cue Run','Cue Run']])}
          {field('Line notes','note',[['','All rehearsals'],['any','With line notes'],...Object.keys(colors).map((c):[string,string]=>[c,c])])}
        </ScrollView>
        <Pressable accessibilityRole="button" style={s.apply} onPress={()=>{apply(draft??{});edit(undefined);}}>
          <Text style={[s.strong,{color:'white'}]}>Apply Filters</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.clear} onPress={reset}><Text style={s.link}>Reset all</Text></Pressable>
      </View></View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:paper,backgroundImage:'linear-gradient(180deg, #e3eafa 0%, #fcfaf5 38%)'},
  flex:{flex:1,gap:3},content:{paddingHorizontal:20,paddingBottom:28},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},column:{flexDirection:'column',alignItems:'flex-start'},
  title:{fontSize:34,letterSpacing:-1.4,fontWeight:'700',color:'#191918',marginVertical:19,flexShrink:1},
  tools:{flexDirection:'row',backgroundColor:'#ffffffad',borderColor:'white',borderWidth:1,borderRadius:26,paddingHorizontal:3},
  icon:{width:44,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:24},
  symbol:{width:22,height:22},arrow:{fontSize:34,color:blue},search:{backgroundColor:'white',color:'#191918',padding:14,borderRadius:18,fontSize:17,marginBottom:10},
  section:{marginTop:20,marginBottom:6,fontSize:21,fontWeight:'700',letterSpacing:-.6,color:'#191918'},
  total:{fontSize:20,fontWeight:'700',letterSpacing:-.6,color:'#191918'},
  body:{fontSize:16,color:'#191918'},strong:{fontSize:17,fontWeight:'600',color:'#191918'},
  meta:{fontSize:15,color:'#535862',fontWeight:'400',letterSpacing:0},small:{fontSize:13,color:'#535862'},
  link:{fontSize:16,fontWeight:'600',color:blue},clear:{minHeight:44,alignItems:'center',justifyContent:'center'},
  chart:{flexGrow:1,marginTop:8},day:{flex:1,alignItems:'center',gap:5,borderRadius:16,paddingVertical:5},
  pile:{minHeight:71,width:'100%',flexDirection:'column-reverse',alignItems:'center',gap:2,paddingBottom:4,borderBottomColor:'#19181530',borderBottomWidth:1},
  book:{height:11,borderRadius:3,justifyContent:'center',paddingHorizontal:5},binding:{height:9,borderLeftWidth:2,borderRightWidth:2,borderColor:'#ffe4a580'},
  number:{fontSize:15,minWidth:30,textAlign:'center',paddingVertical:6,fontWeight:'500',color:'#191918'},
  today:{backgroundColor:blue,borderRadius:18,overflow:'hidden',color:'white'},chosen:{backgroundColor:'#dfe7f9'},
  empty:{alignItems:'center',paddingVertical:50},entry:{flexDirection:'row',alignItems:'center',gap:13,paddingVertical:13,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#19181536'},
  cover:{width:48,height:67,borderRadius:5},tag:{flexDirection:'row',gap:6,alignItems:'center'},dot:{width:10,height:10,borderRadius:5,borderWidth:1,borderColor:'#0002'},
  resume:{flexDirection:'row',alignItems:'center',gap:12,padding:10,marginHorizontal:16,backgroundColor:'white',borderRadius:20},
  shade:{flex:1,backgroundColor:'#0005',justifyContent:'flex-end'},sheet:{maxHeight:'86%',backgroundColor:paper,borderRadius:28,padding:22,gap:10},
  choices:{flexDirection:'row',flexWrap:'wrap',gap:7},choice:{borderRadius:23,minHeight:44,justifyContent:'center',paddingHorizontal:13,backgroundColor:'#edebe5'},
  apply:{backgroundColor:blue,borderRadius:30,minHeight:54,justifyContent:'center',alignItems:'center'},
});
