import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Copy, Field, Heading, Touch } from './ui';
import { colors, fonts } from './theme';
import { previewPlan, type Selection } from './planChanges';
import { UnconfirmedWrite, CadenceError, WorkoutRuleError, reviewPlan, updateFromWorkout } from './storage';
import type { PlanBlockDraft } from './workout';

function describe(block: PlanBlockDraft) {
  if (block.kind === 'circuit') return 'Circuito (' + block.rounds + ' voltas) · ' + block.exercises.map(e => e.name).join(' + ');
  const e = block.exercise;
  return e.name + ' · ' + e.count + (e.count === '1' ? ' série' : ' séries');
}

type Library = NonNullable<Awaited<ReturnType<typeof updateFromWorkout>>>;
type Props = {
  selection?: Selection;
  select: (update: (previous?: Selection) => Selection) => void;
  id: number; busy: boolean; dismiss: () => void; saved: (library: Library) => void;
  perform: <T>(task: () => Promise<T>, accept: (result: T) => void) => void;
};

export function PlanReview({ id, busy, dismiss, saved, perform, selection: edited, select }: Props) {
  const [review, setReview] = useState<Awaited<ReturnType<typeof reviewPlan>>>();
  const [reviewError, setReviewError] = useState<string>();
  const [saveFailed, setSaveFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    reviewPlan(id, true).then(result => {
      if (!live) return;
      setReview(result);
    }).catch(error => {
      if (!live) return;
      if (error instanceof CadenceError || error instanceof WorkoutRuleError) setReviewError(error.message);
      else setFailed(true);
    });
    return () => { live = false; };
  }, [id, attempt]);
  if (reviewError) return <Copy accessibilityRole="alert">{reviewError} A ficha não foi atualizada.</Copy>;
  if (failed) return <Button variant="outline" label="Tentar comparar a ficha novamente"
    onPress={() => { setFailed(false); retry(attempt + 1); }} />;
  if (!review) return null;
  if (review.hasDraft) return <Copy accessibilityRole="alert">O treino está salvo. Há um rascunho desta ficha no editor. Para preservar suas edições, a ficha não será atualizada pelo resumo.</Copy>;
  if (review.conflict) return <Copy accessibilityRole="alert">O treino está salvo. A ficha mudou ou ficou indisponível e não pode ser atualizada por este resumo.</Copy>;
  const { diff } = review;
  const selection: Selection = edited ?? { keys: diff.changes.map(c => c.key), goals: {} };
  const preview = previewPlan(diff, selection);
  const { keys, goals } = selection;
  function occurrence(id: string) {
    const original = diff.base.plan.exercises.find(e => e.id === id);
    return original ? (original.position + 1) + '. ' : 'Extra ' + (diff.extras.findIndex(e => e.id === id) + 1) + ' · ';
  }
  return <View style={styles.card}>
    <Heading>Atualizar ficha de treino?</Heading>
    <Copy>Escolha o que usar nos próximos treinos de {diff.base.plan.name}. As metas novas são editáveis.</Copy>
    {diff.changes.map(change => {
      const checked = keys.includes(change.key);
      if (change.key === 'order' && !preview.reordered) return null;
      return <View key={change.key}>
        <Touch accessibilityRole="checkbox" accessibilityState={{ checked }} disabled={busy}
          style={[styles.choice, checked && styles.checked]}
          onPress={() => select((prev = selection) => ({
            goals: prev.goals,
            keys: prev.keys.includes(change.key) ? prev.keys.filter(k => k !== change.key) : [...prev.keys, change.key],
          }))}>
          <Copy style={{ color: checked ? colors.blueLight : colors.muted }}>{checked ? '☑' : '☐'}</Copy>
          <Copy style={{ flex: 1 }}>{change.label}</Copy>
        </Touch>
        {checked && change.goals?.map(({ id, input }, index) => {
          const goal = goals[id] ?? input;
          return <View key={id} style={styles.row}>
            {(['kg', 'reps'] as const).map(field => {
              const label = field === 'kg' ? 'Kg (opcional)' : 'Repetições';
              return <View key={field} style={{ flex: 1 }}>
                <Copy>{label}</Copy>
                <Field accessibilityLabel={change.label + ', meta ' + (index + 1) + ', ' + label}
                  style={styles.input} editable={!busy} keyboardType={field === 'kg' ? 'decimal-pad' : 'number-pad'}
                  value={goal[field]} onChangeText={value => select((prev = selection) => ({ ...prev, goals: { ...prev.goals,
                    [id]: { ...(prev.goals[id] ?? input), [field]: value } } }))} />
              </View>;
            })}
          </View>;
        })}
      </View>;
    })}
    <Copy style={styles.title}>Antes</Copy>
    {Array.from(diff.blocks, ([id, block]) => <Copy key={id}>{occurrence(id)}{describe(block)}</Copy>)}
    <Copy style={styles.title}>Com a seleção · números da ficha original</Copy>
    {preview.draft.blocks.map((block,i) => <Copy key={i}>{occurrence(preview.order[i])}{describe(block)}</Copy>)}
    {preview.error && <Copy accessibilityRole="alert" style={{ color: colors.error }}>{preview.error}</Copy>}
    {saveFailed && <Copy accessibilityRole="alert" style={{ color: colors.error }}>O treino está salvo. Não foi possível atualizar a ficha. Tente novamente ou mantenha a original.</Copy>}
    <Button primary label="Atualizar ficha" disabled={busy || !!preview.error || !preview.effective}
      onPress={() => perform(() => updateFromWorkout(id, selection).catch(error => {
        if (error instanceof CadenceError || error instanceof UnconfirmedWrite) throw error;
        return undefined;
      }), data => {
        if (data === undefined) return setSaveFailed(true);
        if (data) saved(data);
        else {
          setReview({ ...review, conflict: true });
          retry(n => n + 1);
        }
      })} />
    <Button variant="outline" label="Manter ficha original" disabled={busy} onPress={dismiss} />
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12 },
  choice: { flexDirection: 'row', gap: 10, padding: 12, minHeight: 48, alignItems: 'center', backgroundColor: colors.raised, borderRadius: 10 },
  checked: { backgroundColor: colors.blueSubtle },
  row: { flexDirection: 'row', gap: 12, marginTop: 10 },
  input: { backgroundColor: colors.canvas, borderRadius: 8, padding: 10, minHeight: 48, color: colors.text, fontFamily: fonts.body, fontSize: 16 },
  title: { fontFamily: fonts.label, color: colors.blueLight },
});
