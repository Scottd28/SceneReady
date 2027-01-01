import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Animated, Easing } from 'react-native';
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, View, useWindowDimensions,
} from 'react-native';
import { CoverMotif, palettes, type Cover } from './Artwork';
import { coverFor } from './Import';
import { history } from './historyStore';
import { Tabs, type Tab } from './Tabs';
import type { Show } from './importScript';
import type { preview } from './edition';
import { usePreferences } from './preferences';
import { PageTransition } from './Transitions';

type Paused = { edition: typeof preview; index: number; resume: () => void };
type Props = {
  shows: Show[];
  paused?: Paused;
  navigate: (tab: Tab) => void;
  importScript: () => void;
  setup: (show: Show, sceneId?: string) => void;
  cast: (show: Show) => void;
  lineNotes: (show: Show) => void;
  setArchived: (show: Show, archived: boolean) => void;
  focusShowId?: string;
};

const paper = '#fcfaf5';
const ink = '#191918';
const muted = '#5e5b56';
const shortRole = (roles: string[]) => roles.join(', ') || 'Choose your role';

function EditionCover({ show, cover, width, height, compact = false }: {
  show: Show; cover: Cover; width: number; height: number; compact?: boolean;
}) {
  if (typeof cover === 'number') {
    return <Image accessible={false} source={cover} resizeMode="cover"
      style={[s.cover, { width, height }, compact && s.compactCover]}/>;
  }
  const [base, light] = palettes[show.palette] ?? palettes[0];
  const titleSize = Math.min(width*.18,width*1.15/Math.max(7,...show.title.split(/\s+/).map(word=>word.length)));
  return <View style={[s.cover, { width, height, backgroundColor: base }]}>
    {cover.imageUri && <Image accessible={false} source={{uri:cover.imageUri}} resizeMode="cover"
      style={StyleSheet.absoluteFill}/>}
    {cover.imageUri && <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:'#1118'}]}/>}
    {cover.imageUri ? null : cover.design !== undefined ? <CoverMotif design={cover.design} color={cover.motifColor ?? light}/> :
      [0, 1, 2, 3, 4].map(i => <View key={i} pointerEvents="none" style={{
      position: 'absolute', width: width * (0.9 + i * 0.15), height: width * (0.9 + i * 0.15),
      borderRadius: 999, borderWidth: compact ? 1 : 1.5, borderColor: light,
      opacity: 0.72, right: -width * (0.28 + i * 0.05), bottom: -width * (0.26 + i * 0.06),
    }}/>)}
    <View pointerEvents="none" style={s.spine}/>
    <View style={{position:'absolute',top:'6%',left:'11%',right:'6%',height:'36%'}}>
      {cover.titleVisible!==false&&<Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={2}
        style={[s.coverTitle,{color:cover.textColor??'#fff0cf',fontSize:titleSize,lineHeight:titleSize*1.05}]}>{show.title}</Text>}
      {!!show.author&&cover.titleVisible!==false&&<Text numberOfLines={1} allowFontScaling={false}
        style={[s.coverAuthor,{color:cover.textColor??'#ffeac6',fontSize:width*.055,marginTop:4}]}>{show.author}</Text>}
    </View>
    <View style={s.pageEdge}/>
  </View>;
}

function ModeLabel({ mode, accent }: { mode: string; accent: string }) {
  return <View style={[s.modePill, { backgroundColor: accent + '17' }]}>
    <Text style={[s.modeText, { color: accent }]}>{mode}</Text>
  </View>;
}

function sceneGroup(title: string) {
  const match = title.match(/\bAct\s+(?:[IVXLCDM]+|\d+)\b/i);
  return match?.[0] ?? 'Scenes';
}

export default function Library({
  shows, paused, navigate, importScript, setup, cast, lineNotes, setArchived, focusShowId,
}: Props) {
  const insets=useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const {motion}=usePreferences();
  const [selectedId, select] = useState(() =>
    shows.some(show => show.id === paused?.edition.showId) ? paused!.edition.showId : shows[0]?.id,
  );
  const [overview, showOverview] = useState(false);
  const [collection, showCollection] = useState(false);
  const [query, search] = useState('');
  const [roleFilter, filterRoles] = useState(false);
  const [expanded, expand] = useState<Record<string, boolean>>({});
  const [showDetails, details] = useState(false);
  const [transitionDirection,setTransitionDirection]=useState<'forward'|'back'>('forward');
  const touchStart = useRef<number | undefined>(undefined);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(()=>{if(focusShowId)select(focusShowId);},[focusShowId]);
  const activeShows = shows.filter(show => !show.archived);
  const selected = shows.find(show => show.id === selectedId && (overview || !show.archived))
    ?? activeShows[0] ?? shows[0];
  const position=activeShows.findIndex(show=>show.id===selected?.id);
  const rail=useRef(new Animated.Value(position)).current;
  useEffect(()=>{
    if(motion){rail.setValue(position);return;}
    const slide=Animated.timing(rail,{toValue:position,duration:490,easing:Easing.bezier(.22,.82,.24,1),useNativeDriver:true});
    slide.start();
    return ()=>slide.stop();
  },[position,motion,rail]);
  const activePaused = paused?.edition.showId === selected?.id ? paused : undefined;
  const recent = useMemo(() => selected
    ? history().find(run => run.showId === selected.id)
    : undefined, [selected?.id, paused?.index]);
  const currentScene = activePaused?.edition.steps[activePaused.index]?.scene.title;
  const lastScene = currentScene ?? recent?.scenes.at(-1);
  const accent = selected?.id==='ring-demo'?'#153994':selected?.palette===9?'#873855':selected ? palettes[selected.palette]?.[0] ?? '#153994' : '#153994';
  const wash=selected?.id==='ring-demo'?'#bccdf6':palettes[selected?.palette??4]?.[1]??'#bccdf6';
  const previousWash=useRef(wash);
  const fade=useRef(new Animated.Value(1)).current;
  const [underlay,setUnderlay]=useState(wash);
  useLayoutEffect(()=>{
    setUnderlay(previousWash.current);
    previousWash.current=wash;
    fade.setValue(motion?1:0);
    if(motion)return;
    const transition=Animated.timing(fade,{toValue:1,duration:550,useNativeDriver:true});
    transition.start();
    return ()=>transition.stop();
  },[wash,motion,fade]);
  const gradient=(color:string)=>({backgroundImage:`linear-gradient(155deg, ${color} 0%, ${paper} 77%)`});
  const coverWidth = Math.min(width * 0.62, Math.max(180, (height - 360) * 0.5));
  const coverHeight = coverWidth * 1.4;
  const groups = useMemo(() => {
    if (!selected) return [];
    const items = selected.scenes.map((scene, index) => ({
      scene, index, group: sceneGroup(scene.title),
      hasRole: scene.lines.some(line => line.speaker && selected.roles.includes(line.speaker)),
    })).filter(item => !roleFilter || item.hasRole);
    const map = new Map<string, typeof items>();
    for (const item of items) map.set(item.group, [...(map.get(item.group) ?? []), item]);
    return [...map.entries()];
  }, [selected, roleFilter]);
  const filteredShows = shows.filter(show =>
    [show.title, show.author, ...show.roles].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const collections: Array<{ title: string; shows: Show[] }> = [
    { title: 'In rehearsal', shows: filteredShows.filter(show => !show.archived) },
    { title: 'Archived', shows: filteredShows.filter(show => show.archived) },
  ];

  function openCollection(){setTransitionDirection('forward');showCollection(true);}
  function closeCollection(){setTransitionDirection('back');showCollection(false);}
  function openOverview(){setTransitionDirection('forward');showOverview(true);}
  function closeOverview(){setTransitionDirection('back');showOverview(false);}

  function move(direction: number) {
    if (!activeShows.length) return;
    const index = activeShows.findIndex(show => show.id === selected?.id);
    const next = Math.max(0, Math.min(activeShows.length - 1, index + direction));
    select(activeShows[next]!.id);
  }

  function beginSetup(show: Show, sceneId?: string) {
    setup(show, sceneId);
  }

  function shortcutScript() {
    scroll.current?.scrollToEnd({ animated: true });
  }

  if (!shows.length || !selected || (!activeShows.length && !collection && !overview)) {
    return <PageTransition route="library-empty" reducedMotion={motion}><SafeAreaView style={s.screen}>
      <StatusBar barStyle="dark-content"/>
      <View style={s.header}>
        <Text accessibilityRole="header" style={s.headerTitle}>Library</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Import script" onPress={importScript} style={s.add}>
          <Text style={s.addText}>＋</Text>
        </Pressable>
      </View>
      <View style={s.empty}>
        <Text style={s.emptyTitle}>{shows.length ? 'No productions in rehearsal.' : 'Your next scene starts here.'}</Text>
        <Text style={s.body}>{shows.length
          ? 'Restore an archived script or import a new one.'
          : 'Import a script to set up a role and begin rehearsing.'}</Text>
        {shows.length > 0 && <Pressable accessibilityRole="button" onPress={openCollection}
          style={[s.primary, { backgroundColor: '#153994' }]}>
          <Text style={s.primaryText}>Browse All Scripts</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" onPress={importScript} style={[s.primary, { backgroundColor: '#153994' }]}>
          <Text style={s.primaryText}>＋  Import a script</Text>
        </Pressable>
      </View>
      <Tabs tab="Library" navigate={navigate}/>
    </SafeAreaView></PageTransition>;
  }

  if (collection) return <PageTransition route="library-collection" reducedMotion={motion} direction={transitionDirection}><SafeAreaView style={s.screen}>
    <StatusBar barStyle="dark-content"/>
    <View style={s.header}>
      <Pressable accessibilityRole="button" onPress={() => { closeCollection(); search(''); }} style={s.headerAction}>
        <Text style={[s.headerActionText, { color: accent }]}>‹  Library</Text>
      </Pressable>
      <Text accessibilityRole="header" style={s.collectionTitle}>All Scripts</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Import script" onPress={importScript} style={s.add}>
        <Text style={s.addText}>＋</Text>
      </Pressable>
    </View>
    <TextInput accessibilityLabel="Search scripts" placeholder="Search scripts"
      value={query} onChangeText={search} style={s.search} clearButtonMode="while-editing"/>
    <ScrollView contentContainerStyle={s.collectionList}>
      {!filteredShows.length && <Text style={s.body}>No scripts match “{query}”.</Text>}
      {collections.map(({ title, shows: rows }) => rows.length ? <View key={title}>
        <Text accessibilityRole="header" style={[s.section, s.collectionSection]}>{title}</Text>
        {rows.map(show => <Pressable key={show.id} accessibilityRole="button"
          accessibilityLabel={'Open ' + show.title}           onPress={() => {
            setTransitionDirection('forward');select(show.id);showCollection(false);showOverview(true);search('');
          }} style={s.collectionRow}>
          <EditionCover show={show} cover={coverFor(show)} width={68} height={95} compact/>
          <View style={s.flex}>
            <Text numberOfLines={2} style={s.rowTitle}>{show.title}</Text>
            {!!show.author && <Text style={s.meta}>{show.author}</Text>}
            <Text style={s.meta}>{show.archived ? 'Archived' : 'Playing ' + shortRole(show.roles)}</Text>
          </View>
          <Text style={s.chevron}>›</Text>
        </Pressable>)}
      </View> : null)}
    </ScrollView>
    <Tabs tab="Library" navigate={navigate}/>
  </SafeAreaView></PageTransition>;

  if (overview) {
    const cover=coverFor(selected);
    const picture=typeof cover==='number'?(selected.id==='ring-demo'?undefined:cover):cover.imageUri?{uri:cover.imageUri}:undefined;
    const lettering=typeof cover==='number'?'white':cover.textColor??'#fff0cf';
    const activeCount = selected.scenes.filter(scene =>
      scene.lines.some(line => line.speaker && selected.roles.includes(line.speaker))).length;
    return <PageTransition route={'production-'+selected.id} reducedMotion={motion} direction={transitionDirection}><View style={s.screen}>
      <StatusBar barStyle="light-content"/>
      <ScrollView ref={scroll} contentContainerStyle={s.overviewContent}>
        <View style={[s.hero,{height:300+insets.top, backgroundColor:typeof cover==='number'?(selected.id==='ring-demo'?'#112e78':accent):cover.colors[0]}]}>
          {picture?<Image source={picture} style={StyleSheet.absoluteFill} blurRadius={32}/>:null}
          {picture&&<View style={[StyleSheet.absoluteFill,{backgroundColor:'#0005'}]}/>}
          {!picture&&<View style={{position:'absolute',width:265,height:371,right:-52,bottom:-48}}>
            <CoverMotif design={typeof cover==='number'?1:cover.design??0} color={lettering}/>
          </View>}
          <View style={[s.heroType,{top:insets.top+66}]}>
            <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={2} style={[s.heroTitle,{color:lettering}]}>{selected.title}</Text>
            {!!selected.author&&<Text numberOfLines={1} style={{fontFamily:'Georgia',fontSize:18,color:lettering}}>{selected.author}</Text>}
          </View>
          <View pointerEvents="none" style={s.heroShade}/>
          <View style={[s.rail,{top:insets.top+6}]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to Library"
              onPress={closeOverview} style={s.railButton}>
              <MaterialIcons name="chevron-left" size={28} color="white"/>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Production details"
              onPress={() => details(true)} style={s.railButton}>
              <MaterialIcons name="more-horiz" size={26} color="white"/>
            </Pressable>
          </View>
        </View>
        <View style={s.overviewBody}>
          <Text style={s.overviewTitle}>{shortRole(selected.roles)}{lastScene ? ' · ' + lastScene : ''}</Text>
          {activePaused && <View style={s.pausedLine}>
            <ModeLabel mode={activePaused.edition.label} accent={accent}/>
            <Text style={s.meta}>Paused · Turn {activePaused.index + 1} of {activePaused.edition.steps.length}</Text>
          </View>}
          {activePaused
            ? <Pressable accessibilityRole="button" onPress={activePaused.resume}
              style={[s.primary, { backgroundColor: accent }]}>
              <Text style={s.primaryText}>▶  Resume</Text>
            </Pressable>
            : selected.archived
              ? <Pressable accessibilityRole="button" onPress={() => setArchived(selected, false)}
                style={[s.primary, { backgroundColor: accent }]}>
                <Text style={s.primaryText}>Restore to In Rehearsal</Text>
              </Pressable>
              : <Pressable accessibilityRole="button" onPress={() => beginSetup(selected)}
              style={[s.primary, { backgroundColor: accent }]}>
              <Text style={s.primaryText}>＋  New Rehearsal</Text>
            </Pressable>}
          {activePaused && !selected.archived && <Pressable accessibilityRole="button" onPress={() => beginSetup(selected)} style={s.secondaryAction}>
            <Text style={[s.secondaryText, { color: accent }]}>＋  New Rehearsal</Text>
          </Pressable>}
          <View style={s.shortcuts}>
            <Shortcut label="Script" icon="script" onPress={shortcutScript} accent={accent}/>
            <Shortcut label="Cast" icon="cast" onPress={() => cast(selected)} accent={accent}/>
            <Shortcut label="Line Notes" icon="notes" onPress={() => lineNotes(selected)} accent={accent}/>
          </View>
          {activePaused && <Text style={s.meta}>Other paused runs stay saved for this production.</Text>}
          <View style={s.sceneHeading}>
            <Text accessibilityRole="header" style={s.section}>Scenes</Text>
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: roleFilter }}
              onPress={() => filterRoles(value => !value)} style={[s.filter, roleFilter && { backgroundColor: accent }]}>
              <Text style={[s.filterText, roleFilter && s.filterTextActive]}>
                {roleFilter ? '✓  ' : ''}{shortRole(selected.roles)} only
              </Text>
            </Pressable>
          </View>
          <Text style={s.body}>Select a scene to rehearse it from the beginning.</Text>
          {!activeCount && <Text style={s.meta}>Assign a role to a line in your script to start a rehearsal.</Text>}
          {groups.map(([group, items]) => <View key={group}>
            {group!=='Scenes'&&<Pressable accessibilityRole="button" accessibilityState={{ expanded: expanded[group] !== false }}
              onPress={() => expand(old => ({ ...old, [group]: old[group] === false }))} style={s.groupHeader}>
              <Text style={s.groupTitle}>{group}</Text>
              <Text style={s.chevron}>{expanded[group] === false ? '›' : '⌄'}</Text>
            </Pressable>}
            {expanded[group] !== false && items.map(({ scene, index, hasRole }) => {
              const pausedInScene = activePaused?.edition.steps[activePaused.index]?.scene.id === scene.id;
              const rowTitle = scene.title.replace(/^(?:Act\s+[^,]+,\s*)?Scene\s+\d+\s*[-—:]?\s*/i, '').trim() || scene.title;
              return <Pressable key={scene.id} accessibilityRole="button"
                accessibilityLabel={(hasRole ? 'Rehearse ' : 'Scene without your role: ') + scene.title}
                onPress={() => beginSetup(selected, scene.id)} disabled={!hasRole || selected.archived}
                style={[s.sceneRow, pausedInScene && s.scenePaused, (!hasRole || selected.archived) && s.disabledScene]}>
                <Text style={[s.sceneNumber, { color: hasRole ? accent : muted }]}>{String(index + 1).padStart(2, '0')}</Text>
                <View style={s.flex}>
                  <Text style={[s.rowTitle, !hasRole && s.dimText]}>{rowTitle}</Text>
                  <Text style={s.meta}>{hasRole
                    ? pausedInScene ? 'Paused' : 'Full Scene · ' + shortRole(selected.roles)
                    : 'Without ' + shortRole(selected.roles)}</Text>
                </View>
                {hasRole && <View style={[s.playIcon, { backgroundColor: accent + '18' }]}>
                  <Text style={{ color: accent, fontSize: 13 }}>▶</Text>
                </View>}
                {!hasRole && <Text style={s.chevron}>›</Text>}
              </Pressable>;
            })}
          </View>)}
        </View>
      </ScrollView>
      <Tabs tab="Library" navigate={navigate}/>
      <Modal visible={showDetails} transparent animationType={motion?'none':'fade'} onRequestClose={() => details(false)}>
        <View style={s.modalShade}>
          <View style={s.detailsSheet}>
            <Text accessibilityRole="header" style={s.overviewTitle}>{selected.title}</Text>
            {!!selected.author && <Text style={s.body}>{selected.author}</Text>}
            <Text style={s.meta}>{selected.scenes.length} scenes · {shortRole(selected.roles)}</Text>
            <Pressable accessibilityRole="button" onPress={() => details(false)} style={s.detailClose}>
              <Text style={[s.secondaryText, { color: accent }]}>Done</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => {
              setArchived(selected, !selected.archived);
              details(false);
              if (!selected.archived) closeOverview();
            }} style={s.detailClose}>
              <Text style={[s.secondaryText, { color: accent }]}>
                {selected.archived ? 'Move to In Rehearsal' : 'Archive production'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View></PageTransition>;
  }

  const status = lastScene ? shortRole(selected.roles) + ' · ' + lastScene : shortRole(selected.roles);
  return <PageTransition route="library" reducedMotion={motion} direction={transitionDirection}><SafeAreaView style={s.screen}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill,gradient(motion?wash:underlay)]}/>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,gradient(wash),{opacity:fade}]}/>
    <StatusBar barStyle="dark-content"/>
    <View style={s.header}>
      <Text accessibilityRole="header" style={s.headerTitle}>Library</Text>
      <View style={s.headerTools}>
        <Pressable accessibilityRole="button" accessibilityLabel="All Scripts"
          onPress={openCollection} style={s.toolButton}>
          <View style={s.gridIcon}>{[0, 1, 2, 3].map(i => <View key={i} style={s.gridCell}/>)}</View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Import script"
          onPress={importScript} style={s.toolButton}>
          <Text style={s.addText}>＋</Text>
        </Pressable>
      </View>
    </View>
    <View style={s.carousel}
      onTouchStart={event => { touchStart.current = event.nativeEvent.pageX; }}
      onTouchEnd={event => {
        if (touchStart.current === undefined) return;
        const delta = event.nativeEvent.pageX - touchStart.current;
        if (Math.abs(delta) > 46) move(delta < 0 ? 1 : -1);
        touchStart.current = undefined;
      }}>
      {activeShows.map((book,i)=>{
        if(Math.abs(i-position)>2)return null;
        const centered=i===position;
        const distance=width*.44+coverWidth*.41;
        const translateX=rail.interpolate({inputRange:[i-1,i+1],outputRange:[distance,-distance]});
        const scale=rail.interpolate({inputRange:[i-1,i,i+1],outputRange:[.82,1,.82],extrapolate:'clamp'});
        return <Animated.View key={book.id} style={{position:'absolute',zIndex:centered?2:1,transform:[{translateX},{scale}]}}>
          <Pressable accessibilityRole="button" accessibilityLabel={(centered?'Open ':'Select ')+book.title}
            onPress={()=>centered?openOverview():select(book.id)}>
            <EditionCover show={book} cover={coverFor(book)} width={coverWidth} height={coverHeight}/>
          </Pressable>
        </Animated.View>;
      })}
    </View>
    <View style={s.summary}>
      <View style={s.dots}>
        {activeShows.map(show => <Pressable key={show.id} accessibilityRole="button"
          accessibilityLabel={'Select ' + show.title} accessibilityState={{ selected: show.id === selected.id }}
          onPress={() => select(show.id)} style={s.dotHit}>
          <View style={[s.dot, show.id === selected.id && s.dotSelected]}/>
        </Pressable>)}
      </View>
      <Text accessibilityRole="header"
        style={[s.selectedTitle, selected.title.length > 24 && s.selectedLongTitle]}>{selected.title}</Text>
      <Text numberOfLines={1} style={s.selectedMeta}>{status}</Text>
      {activePaused
        ? <Pressable accessibilityRole="button" onPress={activePaused.resume}
          style={[s.primary, s.libraryAction, { backgroundColor: accent }]}>
          <Text style={s.primaryText}>▶  Resume</Text>
        </Pressable>
        : <Pressable accessibilityRole="button" onPress={openOverview}
          style={[s.primary, s.libraryAction, { backgroundColor: accent }]}>
          <Text style={s.primaryText}>＋  New Rehearsal</Text>
        </Pressable>}
    </View>
    <Tabs tab="Library" navigate={navigate}/>
  </SafeAreaView></PageTransition>;
}

function Shortcut({ label, icon, onPress, accent }: {
  label: string; icon: 'script' | 'cast' | 'notes'; onPress: () => void; accent: string;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={s.shortcut}>
    <MaterialIcons name={icon==='script'?'description':icon==='cast'?'people-outline':'speaker-notes'} color={accent} size={27}/>
    <Text style={s.shortcutText}>{label}</Text>
  </Pressable>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  flex: { flex: 1, minWidth: 0 },
  header: {
    minHeight: 64, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { color: ink, fontSize: 34, fontWeight: '700', letterSpacing: -1.3 },
  collectionTitle: { color: ink, fontSize: 23, fontWeight: '700', letterSpacing: -0.7 },
  headerTools: {
    height: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4,
    backgroundColor: '#ffffffb8', borderRadius: 28, borderWidth: 1, borderColor: 'white',
  },
  toolButton: { minWidth: 46, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  add: { width: 46, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 31, fontWeight: '400', lineHeight: 37, color: ink },
  gridIcon: { width: 23, height: 23, flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  gridCell: { width: 9, height: 9, borderWidth: 2, borderColor: ink, borderRadius: 1 },
  carousel: { flex: 1, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  cover: {
    overflow: 'hidden', borderRadius: 4, boxShadow: '0 14px 18px #21170438, 0 3px 5px #21170445',
  },
  compactCover: { borderRadius: 5 },
  spine: {
    position: 'absolute', top: 0, bottom: 0, left: 0, width:'8%',
    backgroundImage:'linear-gradient(90deg, #ffffff40, #00000026 35%, #00000044 68%, #ffffff36 75%, #ffffff00)',
  },
  pageEdge:{position:'absolute',right:1,top:2,bottom:2,width:4,backgroundImage:'linear-gradient(90deg, #00000040, #fff0cf 40%, #e5dac3 80%, #00000055)',
  },
  coverTitle: {
    color: '#fff0cf', fontFamily: 'Georgia', letterSpacing: -0.8,
  },
  coverAuthor: { color: '#fff0cf', fontFamily: 'Georgia' },
  sideCover: { position: 'absolute', zIndex: 1, top: '50%', opacity: 0.96 },
  centerCover: {
    zIndex: 2, alignSelf: 'center', borderRadius: 7,
    transform: [{ translateY: -4 }],
  },
  summary: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 4 },
  dots: { height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dotHit: { width: 23, height: 32, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 5, backgroundColor: '#19191844' },
  dotSelected: { backgroundColor: ink },
  selectedTitle: { color: ink, fontSize: 30, fontWeight: '700', letterSpacing: -1.2, textAlign: 'center' },
  selectedLongTitle: { fontSize: 22, letterSpacing: -0.6 },
  selectedMeta: { color: muted, fontSize: 17, marginTop: 4, marginBottom: 13, textAlign: 'center' },
  primary: {
    minHeight: 54, paddingHorizontal: 22, borderRadius: 31, justifyContent: 'center', alignItems: 'center',
  },
  libraryAction: { minWidth: 190, marginBottom: 10 },
  primaryText: { color: 'white', fontSize: 18, fontWeight: '600' },
  headerAction: { minWidth: 80, minHeight: 44, justifyContent: 'center' },
  headerActionText: { fontSize: 17, fontWeight: '600' },
  search: {
    marginHorizontal: 20, marginTop: 8, marginBottom: 4, minHeight: 48, paddingHorizontal: 14,
    borderRadius: 14, backgroundColor: '#1919180d', fontSize: 17, color: ink,
  },
  collectionList: { paddingHorizontal: 20, paddingBottom: 22 },
  collectionSection: { marginTop: 15, marginBottom: 5 },
  section: { color: ink, fontSize: 23, fontWeight: '700', letterSpacing: -0.7 },
  collectionRow: {
    minHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#19191835',
  },
  rowTitle: { color: ink, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  meta: { color: muted, fontSize: 14, lineHeight: 20 },
  chevron: { color: '#8c8983', fontSize: 28 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 16 },
  emptyTitle: { color: ink, fontSize: 25, fontWeight: '700', textAlign: 'center' },
  body: { color: muted, fontSize: 16, lineHeight: 23 },
  overviewContent: { paddingBottom: 122 },
  hero: { height: 290, overflow: 'hidden' },
  heroType:{position:'absolute',left:22,right:'25%'},
  heroTitle:{fontFamily:'Georgia',fontSize:54,lineHeight:56,letterSpacing:-1.9},
  heroShade: { position:'absolute',bottom:0,left:0,right:0,height:102,backgroundImage:'linear-gradient(180deg, #fcfaf500, #fcfaf5)' },
  rail: {
    position: 'absolute', left: 16, right: 16, top: 7, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
  },
  railButton: {
    width: 46, height: 46, alignItems: 'center', justifyContent: 'center',
    borderRadius: 24, backgroundColor: '#ffffff2d', borderWidth: 1, borderColor: '#ffffff66',
  },
  railButtonText: { color: 'white', fontSize: 26, fontWeight: '600' },
  railTitle: { flex: 1, color: 'white', fontSize: 16, fontWeight: '600', textAlign: 'center', marginHorizontal: 8 },
  overviewBody: { paddingHorizontal: 21, paddingBottom: 18, marginTop: 0 },
  overviewTitle: { color: ink, fontSize: 19, lineHeight: 25, fontWeight: '700', marginBottom: 10 },
  pausedLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  modePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  modeText: { fontSize: 13, fontWeight: '700' },
  secondaryAction: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  secondaryText: { fontSize: 17, fontWeight: '600' },
  shortcuts: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 9, marginBottom: 19 },
  shortcut: { flex: 1, minHeight: 70, alignItems: 'center', justifyContent: 'center', gap: 5 },
  shortcutText:{color:ink,fontSize:15},
  sceneHeading: { marginTop: 17, marginBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  filter: { minHeight: 42, paddingHorizontal: 13, borderRadius: 24, borderWidth: 1, borderColor: '#19191824', justifyContent: 'center' },
  filterText: { color: '#153994', fontSize: 14, fontWeight: '600' },
  filterTextActive: { color: 'white' },
  groupHeader: {
    minHeight: 56, marginTop: 9, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#19191845',
  },
  groupTitle: { color: ink, fontFamily: 'Georgia', fontSize: 24 },
  sceneRow: {
    minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#19191825',
  },
  scenePaused: { backgroundColor: '#1539940b', paddingHorizontal: 8, borderRadius: 12 },
  disabledScene: { opacity: 0.65 },
  sceneNumber: { width: 42, textAlign: 'center', fontFamily: 'Georgia', fontSize: 20 },
  dimText: { color: muted },
  playIcon: { width: 34, height: 34, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  modalShade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#15141955' },
  detailsSheet: { backgroundColor: paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 9 },
  detailClose: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
