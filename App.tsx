import { useState, useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Report from './src/rehearsal/Report';
import Player from "./src/rehearsal/Player";
import { preview, practice } from "./src/rehearsal/edition";
import { type Mode } from './src/rehearsal/plan';
import { production } from './src/rehearsal/sample';

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function Practice() {
  const [edition, setEdition] = useState(preview);
  const [minimized, minimize] = useState(false);
  const [resumed, resume] = useState(false);
  const [index, setIndex] = useState(1);
  const [notes, setNotes] = useState<number[]>([]);
  const { scenes } = production;
  const [visited, visit] = useState([1]);
  const [sample, setSample] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [replays, setReplays] = useState(0);
  const addTime = useCallback((ms: number) => setElapsed(t => t + ms), []);
  const { title, steps } = edition;

  function begin(next: typeof preview) {
    setEdition(next);
    setIndex(0);
    setNotes([]);
    visit([0]);
    setElapsed(0);
    setReplays(0);
    setSample(false);
    minimize(false);
    resume(false);
  }
  function start(choice: Mode) { begin(practice(choice)); }
  if (sample) return <Report edition={preview} sample prompts={[1]} visited={[0,1,2]}
    elapsed={78000} replays={2} close={() => setSample(false)} again={() => begin(preview)} />;
  if (minimized) return (
    <SafeAreaView style={{flex:1, backgroundColor:"#fcfaf5"}}><ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.meta}>SceneReady  /  In rehearsal</Text>
      {steps[index] && <Action label={`Resume · ${title} · ${index+1} of ${steps.length}`} onPress={() => minimize(false)} />}
      <Action label="Sample report · Twelfth Night" onPress={() => setSample(true)} />
      <Action label="Twelfth Night · Start excerpt" onPress={() => begin(preview)} />
      <Text accessibilityRole="header" style={styles.title}>{production.title}</Text>
      <Text style={styles.body}>You're playing Jo. Practice off book with text cues. No microphone or audio.</Text>
      <Text style={styles.meta}>Cue Run · Only the last cue before each turn</Text>
      <Action label="Cue Run · Both scenes" onPress={() => start({ kind: 'cue' })} />
      <Text style={styles.meta}>Full Scene · Every spoken line</Text>
      {scenes.map(scene => <Action key={scene.id} label={scene.title}
        onPress={() => start({ kind: 'full', sceneId: scene.id })} />)}
    </ScrollView></SafeAreaView>
  );


  if (!steps[index]) return <Report edition={edition} sample={false} prompts={notes}
    visited={visited} elapsed={elapsed} replays={replays}
    close={() => minimize(true)} again={() => begin(edition)} />;

  return <Player edition={edition} index={index} resumed={resumed}
    move={position => {
      if (steps[position]) visit(old => old.includes(position) ? old : [...old, position]);
      setIndex(position);
    }}
    onElapsed={addTime} onReplay={() => setReplays(n => n + 1)}
    prompt={() => setNotes(old => old.includes(index) ? old : [...old, index])}
    minimize={() => { resume(true); minimize(true); }} />;
}

export default function App() {
  return <SafeAreaProvider><Practice /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  page: { padding: 22, gap: 18 },
  meta: { fontSize: 17, fontWeight: '600', color: '#425c39' },
  title: { fontSize: 34, fontWeight: '700', color: '#19251b' },
  body: { fontSize: 21, color: '#304033' },
  button: { backgroundColor: '#355534', minHeight: 54, padding: 14, borderRadius: 14, justifyContent: 'center' },
  label: { fontSize: 18, fontWeight: '600', color: 'white', textAlign: 'center' },
});
