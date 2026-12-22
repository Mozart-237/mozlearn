import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Card, Chip } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { DEFAULT_SPEECH_PREFS, RATES, SimulatedSpeechTransport, SpeechQueue, UnavailableSpeechTransport, sanitizeSpeechPrefs, type QueueSnapshot, type SpeechPrefs, type SpeechTransport, type SpeechVoice } from '../../features/tools/speech';
import { getPref, setPref } from '../../features/tools/repository';
import { Note, Page, fmt, useStyles, useUserId } from '../../features/tools/ui';

export default function Audio() {
  const { t, db, lang } = useApp();
  const w = t.wp_c3;
  const { styles } = useStyles();
  const uid = useUserId();
  const [sim, setSim] = useState(false);
  const [text, setText] = useState('');
  const [prefs, setPrefs] = useState<SpeechPrefs>(DEFAULT_SPEECH_PREFS);
  const [voices, setVoices] = useState<SpeechVoice[]>([]);
  const [snap, setSnap] = useState<QueueSnapshot>({ status: 'idle', index: 0, total: 0 });
  const transport: SpeechTransport = useMemo(() => (sim ? new SimulatedSpeechTransport() : new UnavailableSpeechTransport()), [sim]);
  const queue = useMemo(() => new SpeechQueue(transport, DEFAULT_SPEECH_PREFS, lang), [transport, lang]);
  const qRef = useRef(queue); qRef.current = queue;

  useEffect(() => { const off = queue.subscribe(setSnap); return () => { off(); queue.stop(); }; }, [queue]);
  useEffect(() => { transport.voices().then(setVoices).catch(() => setVoices([])); }, [transport]);
  useEffect(() => { queue.setPrefs(prefs); }, [queue, prefs]);
  useEffect(() => {
    if (!db || !uid) return;
    getPref<Partial<SpeechPrefs>>(db, uid, 'speech', DEFAULT_SPEECH_PREFS).then((p) => setPrefs(sanitizeSpeechPrefs(p))).catch(() => {});
  }, [db, uid]);

  const update = (p: Partial<SpeechPrefs>) => {
    const next = sanitizeSpeechPrefs({ ...prefs, ...p });
    setPrefs(next);
    if (db && uid) setPref(db, uid, 'speech', next).catch(() => {});
  };
  const play = () => { if (snap.status === 'idle' || snap.status === 'finished' || snap.total === 0) queue.load(text); void queue.play(); };
  const playing = snap.status === 'playing';
  const stateLabel = (w.aState as Record<string, string>)[snap.status];

  return (
    <Page title={w.aTitle} subtitle={w.aIntro}>
      <View style={styles.col}>
        <Note text={sim ? w.aSimulation : w.aUnavailable} />
        <Button label={sim ? w.aSimOff : w.aSimOn} variant="secondary" onPress={() => setSim((s) => !s)} />
        <Input label={w.aText} value={text} onChangeText={setText} multiline placeholder={w.aTextHint} accessibilityLabel={w.aText} style={{ minHeight: 96 }} />
        <Button label={w.aSampleBtn} variant="ghost" onPress={() => setText(w.aSample)} />
        <Card accessibilityLabel={stateLabel}>
          <View accessibilityLiveRegion="polite">
            <Text style={styles.strong}>{stateLabel}</Text>
            {snap.total > 0 ? <Text style={styles.small}>{fmt(w.aProgress, { i: Math.min(snap.index + 1, snap.total), n: snap.total })}</Text> : null}
          </View>
        </Card>
        <View style={styles.row}>
          <Button label={w.aPrev} icon="play-skip-back" variant="secondary" disabled={snap.total === 0} onPress={() => queue.skip(-1)} />
          {playing ? <Button label={w.aPause} icon="pause" onPress={() => queue.pause()} /> : <Button label={w.aPlay} icon="play" disabled={!text.trim()} onPress={play} />}
          <Button label={w.aNext} icon="play-skip-forward" variant="secondary" disabled={snap.total === 0} onPress={() => queue.skip(1)} />
          <Button label={w.aStop} icon="stop" variant="ghost" onPress={() => queue.stop()} />
        </View>
        <Text style={styles.label}>{w.aRate}</Text>
        <View style={styles.row}>{RATES.map((r) => <Chip key={r} label={`${r}×`} selected={prefs.rate === r} onPress={() => update({ rate: r })} />)}</View>
        <Text style={styles.label}>{w.aVoice}</Text>
        {voices.length === 0 ? <Text style={styles.small}>{w.aVoiceNone}</Text> : (
          <View style={styles.row}>
            <Chip label={w.aVoiceDefault} selected={prefs.voiceId === null} onPress={() => update({ voiceId: null })} />
            {voices.map((v) => <Chip key={v.id} label={v.label} selected={prefs.voiceId === v.id} onPress={() => update({ voiceId: v.id })} />)}
          </View>
        )}
      </View>
    </Page>
  );
}
