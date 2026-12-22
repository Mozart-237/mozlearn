import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { Chip, Pill } from '../ui/Display';
import { FadeIn, PressableScale } from '../ui/Motion';
import { useApp } from '../../state/AppContext';
import {
  REPORT_MESSAGE_MAX,
  REPORT_REASONS,
  loadReportedReasons,
  reportQuestion,
  type ReportReason,
} from '../../features/practice/repository';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  trigger: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 8, marginTop: spacing.sm },
  triggerText: { color: colors.muted, fontSize: font.caption, fontWeight: '700', marginStart: 6 },
  box: { marginTop: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800', marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  done: { color: colors.success, fontSize: font.small, fontWeight: '700', marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  badgeRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
}));

// Signalement d'une erreur dans l'énoncé, la bonne réponse ou le corrigé (section 4.6)
export default function ReportButton({ questionId }: { questionId: string }) {
  const { styles, colors } = useStyles();
  const { t, db } = useApp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('answer');
  const [message, setMessage] = useState('');
  const [reported, setReported] = useState<ReportReason[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSent, setJustSent] = useState(false);

  useEffect(() => {
    if (!db) return;
    let off = false;
    loadReportedReasons(db, questionId)
      .then((r) => !off && setReported(r))
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [db, questionId]);

  const labels: Record<ReportReason, string> = {
    statement: t.exercises.reasonStatement,
    answer: t.exercises.reasonAnswer,
    explanation: t.exercises.reasonExplanation,
    typo: t.exercises.reasonTypo,
    other: t.exercises.reasonOther,
  };

  const send = async () => {
    if (!db || busy) return;
    setBusy(true);
    setError(null);
    try {
      await reportQuestion(db, questionId, reason, message);
      setReported((r) => (r.includes(reason) ? r : [...r, reason]));
      setJustSent(true);
      setOpen(false);
      setMessage('');
    } catch (e) {
      setError((e as Error).message === 'message_required' ? t.exercises.reportNeedMessage : t.exercises.reportFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      {reported.length > 0 && !open ? (
        <View style={styles.badgeRow}>
          <Pill label={t.exercises.reportedBadge} tone="warning" icon="flag" />
        </View>
      ) : null}
      {justSent && !open ? <Text style={styles.done}>{t.exercises.reportSent}</Text> : null}

      {!open ? (
        <PressableScale
          onPress={() => {
            setOpen(true);
            setJustSent(false);
          }}
          accessibilityRole="button"
          accessibilityLabel={t.exercises.reportAction}
          style={styles.trigger}
          scaleTo={0.95}
        >
          <Ionicons name="flag-outline" size={16} color={colors.muted} />
          <Text style={styles.triggerText}>{t.exercises.reportAction}</Text>
        </PressableScale>
      ) : (
        <FadeIn distance={8}>
          <View style={styles.box}>
            <Text style={styles.title}>{t.exercises.reportTitle}</Text>
            <View style={styles.chips}>
              {REPORT_REASONS.map((r) => (
                <Chip key={r} label={labels[r]} selected={reason === r} onPress={() => setReason(r)} />
              ))}
            </View>
            <Input
              placeholder={t.exercises.reportPlaceholder}
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={REPORT_MESSAGE_MAX}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button label={t.exercises.reportSend} icon="send" onPress={send} loading={busy} fullWidth />
            <Button label={t.common.cancel} variant="ghost" onPress={() => setOpen(false)} />
          </View>
        </FadeIn>
      )}
    </View>
  );
}
