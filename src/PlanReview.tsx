import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Copy, Field, Heading, Touch } from './ui';
import { colors, fonts, radius, size } from './theme';
import { previewPlan, type Selection } from './planChanges';
import { UnconfirmedWrite, CadenceError, WorkoutRuleError, reviewPlan, updateFromWorkout } from './storage';
import { validateSet, type PlanBlockDraft, type SetInput } from './workout';

function describeGoal({ kg, reps }: SetInput) {
  return `${reps.trim() || '—'} rep. · ${kg.trim() ? kg.trim() + ' kg' : 'sem carga planejada'}`;
}

function ReviewBlock({ block, label, position, originalPositions }: {
  block: PlanBlockDraft; label: string; position?: number; originalPositions: ReadonlyMap<string, number>;
}) {
  if (block.kind === 'circuit') return <View style={styles.block}>
    <Copy style={styles.title}>{label} · Circuito · {block.rounds} voltas · {block.rest} s entre voltas</Copy>
    {block.exercises.map((station, index) => {
      const original = station.id === undefined ? undefined : originalPositions.get(station.id);
      const positions = [
        position === undefined ? null : `Posição na prévia ${position + index}`,
        original === undefined ? null : `Posição original ${original}`,
      ].filter(Boolean).join(' · ');
      return <Copy key={station.id ?? index}>
        {positions} · {station.name} · {describeGoal(station)}{station.guidance && ` · Orientação: ${station.guidance}`}
      </Copy>;
    })}
  </View>;
  const exercise = block.exercise;
  return <View style={styles.block}>
    <Copy style={styles.title}>{label} · {exercise.name} · {exercise.rest} s de descanso</Copy>
    {exercise.sets.length === 0 && <Copy>Sem séries</Copy>}
    {exercise.sets.map((set, index) => <Copy key={index}>Série {index + 1} · {describeGoal(set)}</Copy>)}
    {exercise.drops.map((step, index) => <Copy key={index}>Drop set · Redução {index + 1} · {describeGoal(step)}</Copy>)}
    {exercise.restPause && <Copy>Rest-pause · {exercise.restPause.blocks} blocos · {exercise.restPause.seconds} s de pausa curta</Copy>}
    {exercise.tempo && <Copy>Super slow · {exercise.tempo.descent} s de descida · {exercise.tempo.bottomPause} s de pausa embaixo
      {' · '}{exercise.tempo.ascent} s de subida · {exercise.tempo.topPause} s de pausa em cima</Copy>}
    {exercise.guidance && <Copy>Orientação: {exercise.guidance}</Copy>}
  </View>;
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
  const selection: Selection = edited ?? { keys: [], goals: {} };
  const preview = previewPlan(diff, selection);
  const { keys, goals } = selection;
  const originalPositions = new Map(diff.base.plan.exercises.map(exercise => [exercise.id, exercise.position + 1]));
  const extraPositions = new Map(diff.extras.map((exercise, index) => [exercise.id, index + 1]));
  function occurrence(id: string) {
    const original = originalPositions.get(id);
    return original === undefined ? `Extra ${extraPositions.get(id)}` : `Posição original ${original}`;
  }
  let nextPosition = 1;
  return <View style={styles.card}>
    <Heading>Atualizar ficha de treino?</Heading>
    <Copy>Escolha o que usar nos próximos treinos de {diff.base.plan.name}. As metas novas são editáveis.</Copy>
    {diff.changes.map(change => {
      const checked = keys.includes(change.key);
      if (change.key === 'order' && !preview.reordered) return null;
      return <View key={change.key}>
        <Touch accessibilityRole="checkbox" accessibilityLabel={change.label} accessibilityState={{ checked, disabled: busy }} disabled={busy}
          style={[styles.choice, checked && styles.checked]}
          onPress={() => select((prev = selection) => ({
            goals: prev.goals,
            keys: prev.keys.includes(change.key) ? prev.keys.filter(k => k !== change.key) : [...prev.keys, change.key],
          }))}>
          <Copy accessible={false} importantForAccessibility="no"
            style={{ color: checked ? colors.blueLight : colors.muted }}>{checked ? '☑' : '☐'}</Copy>
          <Copy style={{ flex: 1 }}>{change.label}</Copy>
        </Touch>
        {checked && change.goals?.map(({ id, input }, index) => {
          const goal = goals[id] ?? input;
          const repsError = goal.reps.trim().length > 9 ? 'Informe de 1 a 999.999.999 repetições.' : validateSet('', goal.reps);
          const kgError = validateSet(goal.kg, '1');
          return <View key={id} style={styles.row}>
            {(['kg', 'reps'] as const).map(field => {
              const label = field === 'kg' ? 'Carga (kg, opcional)' : 'Repetições';
              const error = field === 'kg' ? kgError : repsError;
              return <View key={field} style={{ flex: 1 }}>
                <Copy>{label}</Copy>
                <Field accessibilityLabel={change.label + ', meta ' + (index + 1) + ', ' + label}
                  accessibilityHint={error ?? undefined} style={[styles.input, error && styles.invalidInput]}
                  editable={!busy} keyboardType={field === 'kg' ? 'decimal-pad' : 'number-pad'}
                  value={goal[field]} onChangeText={value => select((prev = selection) => ({ ...prev, goals: { ...prev.goals,
                    [id]: { ...(prev.goals[id] ?? input), [field]: value } } }))} />
                {error && <Copy style={styles.error}>{error}</Copy>}
              </View>;
            })}
          </View>;
        })}
      </View>;
    })}
    <Heading>Antes · Ficha original</Heading>
    {Array.from(diff.blocks, ([id, block]) => <ReviewBlock key={id} block={block}
      label={occurrence(id)} originalPositions={originalPositions} />)}
    <Heading>Depois · Com a seleção</Heading>
    {preview.effective ? preview.draft.blocks.map((block, index) => {
      const id = preview.order[index];
      const position = nextPosition;
      nextPosition += block.kind === 'circuit' ? block.exercises.length : 1;
      const label = block.kind === 'circuit' ? occurrence(id) : `Posição na prévia ${position} · ${occurrence(id)}`;
      return <ReviewBlock key={id} block={block} label={label} position={position} originalPositions={originalPositions} />;
    }) : <Copy>Igual à ficha original. O treino já está salvo.</Copy>}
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
  input: { backgroundColor: colors.canvas, borderColor: colors.control, borderWidth: 1,
    borderRadius: radius.small, padding: 10, minHeight: size.touch, color: colors.text, fontFamily: fonts.body, fontSize: 16 },
  invalidInput: { borderColor: colors.error },
  error: { color: colors.error },
  title: { fontFamily: fonts.label, color: colors.blueLight },
  block: { gap: 4 },
});
