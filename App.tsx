import { Operations, type Operation, type Failure } from './src/operations';
import { DraftWrites } from './src/draftWrites';
import { findExercises, indexExerciseCatalog } from './src/workout';
import { UnconfirmedWrite, WorkoutRuleError } from './src/storage';
import { PlanReview } from './src/PlanReview';
import { Hint, Tutorial, useGuideAnchor } from './src/Onboarding';
import type { Selection } from './src/planChanges';
import { memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo, Alert, AppState, BackHandler, Image, Keyboard, KeyboardAvoidingView,
  type LayoutChangeEvent, FlatList, Platform, ScrollView, SectionList, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat/600SemiBold';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat/800ExtraBold';
import Archive from 'lucide-react-native/icons/archive';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ArrowDown from 'lucide-react-native/icons/arrow-down';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChartColumn from 'lucide-react-native/icons/chart-column';
import Check from 'lucide-react-native/icons/check';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import GripVertical from 'lucide-react-native/icons/grip-vertical';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Clock from 'lucide-react-native/icons/clock';
import CopyIcon from 'lucide-react-native/icons/copy';
import History from 'lucide-react-native/icons/history';
import List from 'lucide-react-native/icons/list';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Play from 'lucide-react-native/icons/play';
import Search from 'lucide-react-native/icons/search';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { TutorialLocked, announceWorkoutFeedback, focusForScreenReader, scheduleTransitionFocus, useTransitionFocus, ClosingWorkoutPanel, useActionTimeout, Touch, Panel, Field, MotionSettings, Reveal, Button, Copy, Heading, Progress } from './src/ui';
import { ReorderList } from './src/ReorderList';
import { exerciseSettings, exerciseSummary, moveItem, previousSettings, resizeSets } from './src/planEditor';
import { CadenceGuide } from './src/CadenceGuide';
import { FrequencyCalendar, PeriodOverview, RecordLabel, SessionSummary } from './src/ProgressViews';
import { dayStart, durationText, historyGroup, volumeText } from './src/progress';
import { ExerciseHistoryChart } from './src/ExerciseHistoryChart';
import { RestCountdown, RestTimer, useRestRunning } from './src/RestTimer';
import { workoutHaptic, useRestNotification } from './src/restNotification';
import { CadenceError, addExercise, lastTraditionalSet, removeExtra, updateExtraRest } from './src/storage';
import { canRemoveExtra, validateExtra, type ExtraInput } from './src/workout';
import { colors, fonts, motion, radius, size, space, type } from './src/theme';
import { saveExerciseNote, reorderExercises, setExerciseSkipped, removeSet, replaceExercise, type WorkoutReport, type HistoryIndexEntry, type WorkoutListReport, applyLoad, addSet, changeRest, classifyLibraryExercise, createLibraryExercise, archivePlan, restorePlan, deletePlan, discardPlanDraft, duplicatePlan, finishWorkout, historyPageSize, listExerciseHistory, listHistoryIndex, listLibraryExercises, loadHistoryDetail, loadHistoryEntry, loadHistoryPage, loadPlanDraft, loadPrevious, loadStatistics,
  listRecentLibraryExerciseIds, loadWorkout, loadWorkoutStart, loadPlanActivity, loadArchivedPlans, setAutoSequence, movePlanInObjective, assignPlan, reopenSet, saveObjective, savePlan, savePlanDraft, saveSet, stopMethodSet,
  startWorkout } from './src/storage';
import { canSkipExercise, nextSessionSet, sessionNavigation, canEditSets, canReplaceExercise, seriesCount, suggestPlan, type PlanActivity, loadTargets, circuitFor, DEFAULT_REST_SECONDS, MUSCLE_GROUPS, TEMPO_PHASES, exerciseNameKey, formatKg, formatSet, formatTempo, isSetComplete, isSetPending, nextPlannedChange, nextTrainingSet, objectiveKey, parseSet, plannedSet, planValidationIssue, restAfterCircuitSet, validateSet, type CircuitExerciseDraft, type ExerciseDraft, type LibraryExercise, type MuscleGroup, type Objective, type Plan, type PlanBlockDraft, type PlanDraft, type Session,
  type SetInput, type SetValues, type TrainingSet, type WorkoutPeriod } from './src/workout';

type Screen = 'archive' | 'home' | 'objective' | 'objectiveEditor' | 'editor' | 'active' | 'summary' | 'history' | 'detail'
  | 'statistics' | 'statisticsExercise';
type Perform = <T>(task: (signal: AbortSignal) => Promise<T>, accept: (result: T) => void, kind?: Operation) => void;
const restVibrationKey = 'anilho.rest-vibration';
const onboardingKey = 'anilho.onboarding.v1';
const periodOptions = [
  { value: 'all', label: 'Todo o histórico' },
  { value: 'month', label: 'Este mês' },
  { value: 'previousMonth', label: 'Mês anterior' },
  { value: '7days', label: 'Últimos 7 dias' },
  { value: '30days', label: 'Últimos 30 dias' },
  { value: '90days', label: 'Últimos 90 dias' },
] as const;
type Period = (typeof periodOptions)[number]['value'];

function periodBounds(period: Period, now = new Date()): WorkoutPeriod | undefined {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  switch (period) {
    case 'month': return { start: new Date(year, month, 1).getTime(), end: new Date(year, month + 1, 1).getTime() };
    case 'previousMonth': return { start: new Date(year, month - 1, 1).getTime(), end: new Date(year, month, 1).getTime() };
    case '7days': return { start: dayStart(now.getTime(), -6), end: dayStart(now.getTime(), 1) };
    case '30days': return { start: dayStart(now.getTime(), -29), end: dayStart(now.getTime(), 1) };
    case '90days': return { start: new Date(year, month, day - 89).getTime(), end: new Date(year, month, day + 1).getTime() };
    case 'all': return undefined;
  }
}

export default function App() {
  const [loaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe}>
        <MotionSettings>
          <WorkoutApp fontsReady={loaded || !!fontError} />
        </MotionSettings>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

type LastWorkout = { planId: number; objectiveId: number | null } | null;

function confirmLeave(leave: () => void) {
  Alert.alert('Sair sem salvar?', 'Alterações ainda não salvas serão perdidas.', [
    { text: 'Continuar editando', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: leave },
  ]);
}

function WorkoutApp({ fontsReady }: { fontsReady: boolean }) {
  const { width } = useWindowDimensions();
  const [screen, setScreen] = useState<Screen>('home');
  const [tutorial, setTutorial] = useState<'first' | 'review'>();
  const [guidedPlanId, setGuidedPlanId] = useState<number>();
  const [tutorialResult, setTutorialResult] = useState<'summary' | 'history'>();
  const [blockedPlans, setBlockedPlans] = useState<string[]>([]);
  const [blockedSession, setBlockedSession] = useState<string>();
  const [blockedPlanId, setBlockedPlanId] = useState<number>();
  const [allPlans, setPlans] = useState<Plan[]>();
  const plans = allPlans?.filter(plan => plan.archivedAt === null);
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [selectedObjective, selectObjective] = useState<number | null>();
  const [editingObjective, setEditingObjective] = useState<Objective>();
  const [editing, setEditing] = useState<Plan>();
  const [editorDraft, setEditorDraft] = useState<PlanDraft>();
  const [activity, setActivity] = useState<PlanActivity[]>([]);
  const [activityReady, setActivityReady] = useState(false);
  const [archived, setArchived] = useState<Awaited<ReturnType<typeof loadArchivedPlans>>>();
  const [last, setLast] = useState<LastWorkout>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [vibrateOnRest, setVibrateOnRest] = useState<boolean>();
  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(restVibrationKey).then((value) => {
      if (mounted) setVibrateOnRest(value === 'true');
    }).catch(() => {
      if (mounted) setVibrateOnRest(false);
    });
    return () => { mounted = false; };
  }, []);
  useRestNotification(allPlans ? session?.rest ?? null : undefined, vibrateOnRest);
  const [previous, setPrevious] = useState<Awaited<ReturnType<typeof loadPrevious>>>(() => new Map());
  const [reviewState, setReviewState] = useState<'open' | 'kept' | 'saved'>('open');
  const [reviewSelection, setReviewSelection] = useState<Selection>();
  const [summary, setSummary] = useState<WorkoutReport>();
  const summaryScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const summaryHeading = useRef<ComponentRef<typeof Text>>(null);
  useTransitionFocus(screen === 'summary' ? () => summaryHeading.current : null, [screen]);
  const [history, setHistory] = useState<HistoryIndexEntry[]>([]);
  const [historyPages, setHistoryPages] = useState(1);
  const [historyReports, setHistoryReports] = useState(() => new Map<number, WorkoutListReport>());
  const [historyRange, setHistoryRange] = useState<HistoryRange>({ period: 'all' });
  const [historyPlan, setHistoryPlan] = useState<number>();
  const [historyObjective, setHistoryObjective] = useState<string>();
  const [statisticsPeriod, setStatisticsPeriod] = useState<Period>('all');
  const [statistics, setStatistics] = useState<Awaited<ReturnType<typeof loadStatistics>>>();
  const [statisticsExercise, setStatisticsExercise] = useState<LibraryExercise>();
  const [detail, setDetail] = useState<{ entry: WorkoutReport; session: Session; origin: 'history' | 'summary' | 'statistics' }>();
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState<{ message: string; retry: () => void }>();
  const [restricted, setRestricted] = useState(false);
  const failed = !!recovery;
  const [showExercises, setShowExercises] = useState(false);
  const dirty = useRef(false);
  const [operations] = useState(() => new Operations());
  const objective = objectives.find((item) => item.id === selectedObjective);
  const draftScope = editing ? `plan:${editing.id}` : `new:${selectedObjective ?? 'unassigned'}`;

  function updateLibrary(data: { blockedPlans: string[]; plans: Plan[]; objectives: Objective[]; last: LastWorkout }) {
    setLast(data.last);
    setPlans(data.plans);
    setBlockedPlans(data.blockedPlans);
    setObjectives(data.objectives);
  }

  function hydrate(data: Awaited<ReturnType<typeof loadWorkout>>) {
    updateLibrary(data);
    setSession(data.session);
    setBlockedSession(data.blockedSession);
    setBlockedPlanId(data.blockedPlanId);
    setActivity(data.activity);
    setRestricted(false);
    setRecovery(undefined);
  }

  function refresh() {
    run('refresh', async () => {
      const data = await loadWorkout();
      const references = screen === 'active' && data.session && data.session.id === session?.id
        ? await loadPrevious(data.session.id) : undefined;
      return { data, references };
    }, ({ data, references }) => {
      hydrate(data);
      setActivityReady(true);
      if (references) {
        setPrevious(references);
        setShowExercises(true);
        return;
      }
      selectObjective(undefined);
      setScreen('home');
    });
  }

  function run<T>(kind: Operation, task: (signal: AbortSignal) => Promise<T>, accept: (value: T) => void) {
    function failure({ error, retry, cancel, current }: Failure) {
      if (error instanceof UnconfirmedWrite) {
        const retryCheck = () => { if (current()) run('write', error.verify, accept); };
        setRecovery({ message: 'Não foi possível confirmar a gravação.', retry: retryCheck });
        Alert.alert('Não foi possível confirmar a gravação.', undefined, [
          { text: 'Fechar', style: 'cancel' }, { text: 'Recarregar dados', onPress: retryCheck },
        ]);
      } else if (kind === 'refresh' && restricted) {
        Alert.alert('Não foi possível atualizar os dados do treino.', undefined, [{ text: 'Fechar' }]);
      } else if (kind === 'open' || kind === 'refresh') {
        setRecovery({ message: kind === 'open' ? 'Não foi possível abrir o aplicativo.' :
          'Não foi possível atualizar os dados do treino.', retry: retry! });
      } else if (error instanceof CadenceError || error instanceof WorkoutRuleError) {
        Alert.alert(error instanceof CadenceError ? 'Cadência indisponível' : 'Alteração indisponível',
          error.message, [{ text: 'Fechar' }], { cancelable: true });
      } else if (retry) {
        Alert.alert('Não foi possível carregar os dados.', undefined, [
          { text: 'Cancelar', style: 'cancel', onPress: cancel },
          { text: 'Tentar novamente', onPress: retry },
        ], { cancelable: true, onDismiss: cancel });
      } else {
        Alert.alert('Não foi possível salvar as alterações.', undefined, [{ text: 'Fechar' }], { cancelable: true });
      }
    }
    void operations.run(kind, task, accept, loading => {
      setBusy(loading);
      if (loading) setRecovery(undefined);
    }, failure, () => {
      Alert.alert('Não foi possível atualizar a tela.', 'Confira os dados recarregados antes de continuar.', [{ text: 'Fechar' }]);
      refresh();
    });
  }

  const perform: Perform = (task, accept, kind = 'write') => {
    if (!failed && (!restricted || kind === 'read')) run(kind, task, accept);
  };

  useEffect(() => {
    run('open', async () => {
      const data = await loadWorkoutStart();
      const firstVisit = !data.hasSavedWorkoutData && !data.legacyWarning &&
        await AsyncStorage.getItem(onboardingKey).then(value => value === null, () => false);
      return { data, firstVisit };
    }, ({ data, firstVisit }) => {
      hydrate(data);
      if (firstVisit) setTutorial('first');
      if (data.legacyWarning) Alert.alert('Importação indisponível', data.legacyWarning);
    });
    return () => operations.reset();
  }, []);

  useEffect(() => {
    const showingLibrary = (screen === 'home' && !session && !blockedSession) || screen === 'objective' || screen === 'archive';
    if (!fontsReady || !allPlans || activityReady || busy || failed || restricted || !showingLibrary) return;
    let current = true;
    const idle = requestIdleCallback(() => {
      if (!current || operations.busy) return;
      void loadPlanActivity().then(items => {
        if (!current) return;
        setActivity(items);
        setActivityReady(true);
      }).catch(() => {});
    });
    return () => {
      current = false;
      cancelIdleCallback(idle);
    };
  }, [fontsReady, allPlans, activityReady, busy, failed, restricted, screen, session, blockedSession, operations]);

  const detailOrigin = screen === 'detail' ? detail?.origin : undefined;
  useEffect(() => {
    if (screen !== 'detail') setDetail(undefined);
    if (screen !== 'history' && detailOrigin !== 'history') {
      setHistory([]);
      setHistoryReports(new Map());
    }
    if (screen !== 'statistics' && screen !== 'statisticsExercise' && detailOrigin !== 'statistics') {
      setStatistics(undefined);
      setStatisticsExercise(undefined);
    }
    if (screen !== 'summary' && detailOrigin !== 'summary') {
      setSummary(undefined);
      setReviewSelection(undefined);
    }
  }, [screen, detailOrigin]);

  function leaveRecovery() {
    confirmLeave(() => {
      if (operations.busy) return;
      operations.reset();
      setRecovery(undefined);
      setRestricted(true);
      selectObjective(undefined);
      setScreen('home');
    });
  }

  function goBack() {
    if (operations.cancelRead()) return setBusy(false);
    if (operations.busy) return;
    if (failed) return leaveRecovery();
    if (screen === 'summary' && reviewSelection && reviewState === 'open') {
      return confirmLeave(() => setScreen(libraryScreen()));
    }
    if (dirty.current && (screen === 'objectiveEditor' || (screen === 'active' && !showExercises))) {
      return confirmLeave(() => {
        if (!operations.busy) setScreen(libraryScreen());
      });
    }
    operations.reset();
    if (screen === 'active') {
      Keyboard.dismiss();
      if (showExercises) setShowExercises(false);
      else setScreen(libraryScreen());
    } else if (screen === 'detail') setScreen(detail?.origin ?? 'history');
    else if (screen === 'statisticsExercise') setScreen('statistics');
    else if (screen === 'objective') {
      selectObjective(undefined);
      setScreen('home');
    } else setScreen(libraryScreen());
  }

  function libraryScreen(): 'home' | 'objective' {
    return selectedObjective === undefined ? 'home' : 'objective';
  }

  useEffect(() => {
    if (screen === 'editor') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tutorial && !failed && !restricted && !blockedSession) return true;
      if (screen === 'home' && !operations.busy && (!failed || !plans)) return false;
      goBack();
      return true;
    });
    return () => back.remove();
  }, [screen, selectedObjective, busy, failed, showExercises, detail, reviewSelection, reviewState, tutorial, restricted, blockedSession]);

  function openWorkout(planId: number) {
    perform(() => startWorkout(planId), active => {
      setSession(active);
      // The session already exists even if its references cannot be loaded.
      queueMicrotask(() => run('read', () => loadPrevious(active.id), references => {
        setPrevious(references);
        setShowExercises(sessionNavigation(active).reviewSkipped);
        setScreen('active');
      }));
    });
  }

  function openEditor(plan?: Plan, destination = selectedObjective) {
    const scope = plan ? `plan:${plan.id}` : `new:${destination ?? 'unassigned'}`;
    perform(() => loadPlanDraft(scope), (draft) => {
      function edit() {
        selectObjective(destination);
        setEditing(plan);
        setEditorDraft(draft);
        setScreen('editor');
      }
      if (tutorial === 'review' && draft && objectiveKey(draft.objective) !== objectiveKey(objective?.name ?? '')) {
        Alert.alert('Rascunho com outro objetivo',
          'O rascunho salvo aqui usa outro objetivo ou está sem objetivo. Escolha outra meta para o tutorial ou saia do guia para editar o rascunho.', [
            { text: 'Escolher outro objetivo', onPress: () => { selectObjective(undefined); setScreen('home'); } },
            { text: 'Sair e editar', onPress: () => { dismissTutorial(); edit(); } },
          ]);
      } else edit();
    }, 'read');
  }

  function copyPlan(id: number) {
    perform(() => duplicatePlan(id), data => {
      const { copy } = data;
      updateLibrary(data);
      selectObjective(copy.objectiveId);
      setEditing(copy);
      setEditorDraft(undefined);
      setScreen('editor');
    });
  }

  function finish(review: () => void) {
    if (!session || operations.busy || failed) return;
    const id = session.id;
    const pending = session.sets.filter(isSetPending).length;
    const confirm = (mode: Parameters<typeof finishWorkout>[1]) => {
      perform(() => finishWorkout(id, mode), (entry) => {
        setSession(null);
        if (entry) {
          setReviewState('open');
          setReviewSelection(undefined);
          setSummary(entry);
          setLast(entry.last);
          setObjectives(entry.objectives);
          if (entry.registered) setActivity(current => {
            const prior = current.find(item => item.planId === entry.planId);
            const elapsed = entry.done === entry.total ? entry.endedAt - entry.startedAt : 0;
            return [{
              planId: entry.planId, lastAt: entry.endedAt,
              duration: activityReady ? (prior?.duration ?? 0) + elapsed : 0,
              completed: activityReady ? (prior?.completed ?? 0) + Number(elapsed > 0) : 0,
            }, ...current.filter(item => item.planId !== entry.planId)];
          });
        }
        if (tutorial && entry) setTutorialResult('summary');
        setScreen(entry ? 'summary' : libraryScreen());
      });
    };
    const skipped = session.exercises.filter(item => item.skipped).length;
    if (skipped) {
      const missing = pending === 1 ? 'Falta 1 série.' : 'Faltam ' + pending + ' séries.';
      Alert.alert('Finalizar treino?', skippedLabel(skipped) + '. ' + missing, [
        { text: 'Revisar exercícios', style: 'cancel', onPress: review },
        { text: 'Finalizar treino', onPress: () => confirm('partial') },
      ]);
      return;
    }
    if (!pending) return confirm('complete');
    if (!session.sets.some((set) => set.completedAt !== null)) {
      Alert.alert('Descartar treino?', 'Nenhuma série foi registrada nesta sessão.', [
        { text: 'Continuar treino', style: 'cancel' },
        { text: 'Descartar treino', style: 'destructive', onPress: () => confirm('discard') },
      ]);
      return;
    }
    Alert.alert('Finalizar treino?', pending === 1 ? 'Falta 1 série.' : `Faltam ${pending} séries.`, [
      { text: 'Continuar treino', style: 'cancel' },
      { text: 'Finalizar mesmo assim', onPress: () => confirm('partial') },
    ]);
  }

  function openHistory() {
    if (operations.busy || failed) return;
    if (screen === 'summary' && reviewSelection && reviewState === 'open') return confirmLeave(() => showHistory(false));
    showHistory(false);
  }

  function showHistory(calendar: boolean) {
    perform(listHistoryIndex, (entries) => {
      setHistory(entries);
      setHistoryPages(1);
      setHistoryReports(new Map());
      setHistoryRange(calendar ? { period: 'all', month: Date.now() } : { period: 'all' });
      setHistoryPlan(undefined);
      setHistoryObjective(undefined);
      if (tutorial && tutorialResult === 'summary') setTutorialResult('history');
      setScreen('history');
    }, 'read');
  }

  function openStatistics() {
    changeStatisticsPeriod('all');
  }

  function changeStatisticsPeriod(period: Period) {
    const bounds = periodBounds(period);
    perform(signal => loadStatistics(bounds, signal), (data) => {
      setStatistics(data);
      setStatisticsPeriod(period);
      setScreen('statistics');
    }, 'read');
  }

  function openEntry(entry: Pick<WorkoutListReport, 'id'>) {
    const currentSummary = screen === 'summary' && summary?.id === entry.id ? summary : undefined;
    perform(async signal => {
      if (!currentSummary) return loadHistoryDetail(entry.id, signal);
      const stored = await loadHistoryEntry(entry.id);
      return stored && { entry: currentSummary, session: stored };
    }, (stored) => {
      if (!stored) return;
      setDetail({ ...stored, origin: screen === 'summary' || screen === 'statistics' ? screen : 'history' });
      setScreen('detail');
    }, 'read');
  }

  function openObjective(id: number | null) {
    if (operations.busy || failed) return;
    selectObjective(id);
    setScreen('objective');
  }

  function editObjective(item?: Objective) {
    if (operations.busy || failed) return;
    setEditingObjective(item);
    setScreen('objectiveEditor');
  }

  if (!fontsReady) return <Copy style={styles.loading}>Carregando Anilhô…</Copy>;

  function dismissTutorial() {
    if (operations.busy) return;
    setTutorialResult(undefined);
    setGuidedPlanId(undefined);
    if (tutorial === 'review') setTutorial(undefined);
    else perform(() => AsyncStorage.setItem(onboardingKey, 'done').then(() => true, () => false), saved => {
      setTutorial(undefined);
      if (!saved) Alert.alert('Preferência do tutorial indisponível',
        'Você pode continuar usando o app. O tutorial pode aparecer na próxima abertura.');
    });
  }

  const guideActive = !!tutorial && !failed && !restricted && !blockedSession;
  let content;
  if (restricted && screen === 'home') {
    content = <View style={styles.loadingBox}>
      <Copy>Recarregue os dados antes de continuar.</Copy>
      <Button disabled={busy} label="Recarregar dados" onPress={refresh} />
    </View>;
  } else if (!plans) {
    content = <View style={styles.loadingBox}><Copy>{failed ? 'Treino indisponível.' : 'Carregando treino…'}</Copy></View>;
  } else if (screen === 'objectiveEditor') {
    content = <ObjectiveEditor dirty={dirty} objective={editingObjective} objectives={objectives} busy={busy || failed}
      onBack={goBack} onSave={(name) => {
        perform(() => saveObjective(editingObjective?.id, name), (updated) => {
          updateLibrary(updated);
          const created = guideActive && !editingObjective
            ? updated.objectives.find(item => objectiveKey(item.name) === objectiveKey(name))
            : undefined;
          if (created) {
            selectObjective(created.id);
            setScreen('objective');
          } else setScreen(libraryScreen());
        });
      }} />;
  } else if (screen === 'editor') {
    content = <PlanEditor plans={plans} activity={activity} plan={editing} initialObjective={objective?.name} initialDraft={editorDraft}
      objectives={objectives.map((item) => item.name)}
      busy={busy || failed} onBack={failed ? leaveRecovery : goBack} recovering={failed}
      onSaveDraft={(draft) => {
        const objectiveId = objectives.find((item) => objectiveKey(item.name) === objectiveKey(draft.objective))?.id;
        return savePlanDraft(draftScope, { draft, objectiveId });
      }}
      onDiscardDraft={() => {
        perform(() => discardPlanDraft(draftScope), () => setScreen(libraryScreen()));
      }}
      onSave={(draft) => {
        perform(() => savePlan(editing?.id, draft, draftScope), (updated) => {
          updateLibrary(updated);
          if (tutorial) setGuidedPlanId(updated.plans.find(item => !plans.some(existing => existing.id === item.id) && item.archivedAt === null)?.id);
          const destination = updated.objectives.find((item) => objectiveKey(item.name) === objectiveKey(draft.objective));
          selectObjective(destination?.id ?? null);
          setScreen('objective');
        });
      }} />;
  } else if (screen === 'active' && session) {
    content = <ActiveWorkout vibrateOnRest={vibrateOnRest} setVibrateOnRest={setVibrateOnRest}
      dirty={dirty} recovery={recovery} key={session.id} session={session} previous={previous} setPrevious={setPrevious} perform={perform}
      busy={busy || failed} update={setSession} showExercises={showExercises}
      onOpenExercise={() => setShowExercises(false)} onShowExercises={() => {
        Keyboard.dismiss();
        setShowExercises(true);
      }} onBack={goBack} onFinish={finish} />;
  } else if (screen === 'summary' && summary) {
    content = (
      <ScrollView ref={summaryScroll} contentContainerStyle={styles.home} style={styles.flex}>
        <View style={styles.symbolBox}><Check size={28} color={colors.success} accessible={false} /></View>
        <Heading ref={summaryHeading} style={styles.hero}>{summary.done === summary.total ? 'Treino concluído' : 'Treino finalizado'}</Heading>
        <Copy>Treino salvo neste aparelho. Em Ver detalhes, confira as séries que registrou.</Copy>
        <SessionSummary entry={summary} />
        {reviewState === 'open' && <PlanReview key={summary.id} id={summary.id} perform={perform} busy={busy || failed}
          selection={reviewSelection} select={setReviewSelection}
          dismiss={() => setReviewState('kept')} saved={data => { updateLibrary(data); setReviewState('saved'); }} />}
        {reviewState === 'saved' && <Copy accessibilityRole="alert" style={{ color: colors.success }}>Ficha atualizada para os próximos treinos.</Copy>}
        <Button variant="outline" icon={ClipboardList} label="Ver detalhes" disabled={busy} onPress={() => openEntry(summary)} />
        <Button primary label={selectedObjective === undefined ? 'Voltar ao início' : 'Voltar às fichas'} onPress={goBack} />
        <Hint scroll={summaryScroll} detail="Abra o histórico para conferir suas séries.">Treino salvo!</Hint>
        <Button tutorialTarget primary={guideActive} variant={guideActive ? 'secondary' : 'ghost'}
          icon={History} label="Ver histórico" onPress={openHistory} />
      </ScrollView>
    );
  } else if (screen === 'statistics' && statistics) {
    content = <>
      {tutorialResult === 'history' && <Hint end detail="Você pode rever o guia em Minhas fichas.">Aqui você acompanha sua evolução</Hint>}
      <Statistics onCalendar={() => showHistory(true)} onOpen={openEntry} data={statistics} period={statisticsPeriod} busy={busy || failed}
      onPeriod={changeStatisticsPeriod} onBack={goBack} onSelect={(exercise) => {
      if (operations.busy || failed) return;
      setStatisticsExercise(exercise);
      setScreen('statisticsExercise');
    }} /></>;
  } else if (screen === 'statisticsExercise' && statisticsExercise) {
    content = <ExerciseHistory exercise={statisticsExercise} onBack={goBack} backLabel="Voltar à evolução"
      initialPeriod={statisticsPeriod} />;
  } else if (screen === 'history') {
    content = null;
  } else if (screen === 'detail' && detail) {
    content = (
      <View style={styles.flex}>
        <View style={styles.activeHeader}>
          <Button variant="ghost" iconOnly compact label="Voltar" icon={ArrowLeft} onPress={goBack} />
          <Heading style={styles.sectionTitle}>Registro do treino</Heading>
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.home}>
            <Copy>Este registro conserva os dados do dia do treino, mesmo que você edite a ficha depois.</Copy>
            <SessionSummary entry={detail.entry} />
            {detail.session.exercises.map((exercise) => {
              const circuit = circuitFor(detail.session.circuits, exercise.position);
              const rows = detail.session.sets.filter((set) => set.exercise === exercise.position && set.completedAt !== null);
              if (!rows.length && !exercise.skipped && !exercise.note && !exercise.guidance) return null;
              return <View key={exercise.id} style={styles.card}>
                <Heading style={styles.sectionTitle}>{exercise.name}</Heading>
                {exercise.guidance && <PlanGuidance text={exercise.guidance} />}
                {exercise.note && <ExerciseNote text={exercise.note} />}
                {!!exercise.skipped && <Copy style={styles.blue}>Pulado</Copy>}
                {exercise.originalName && exercise.originalLibraryId !== exercise.libraryId && <Copy>No lugar de {exercise.originalName}</Copy>}
                {circuit && <Copy>Circuito {detail.session.circuits.indexOf(circuit) + 1}</Copy>}
                {rows.map((set) => set.drops.length ? <View key={set.id} style={styles.group}>
                  <Copy style={styles.strong}>Série {set.number} · {set.restPauseSeconds ? 'Rest-pause' : 'Drop set'}{isSetComplete(set) ? '' : ' · Parcial'}</Copy>
                  <Copy>{set.restPauseSeconds ? 'Bloco inicial' : 'Inicial'} · {formatSet(set)}</Copy>
                  {set.drops.filter((step) => step.completedAt !== null).map((step) =>
                    <Copy key={step.step}>{set.restPauseSeconds ? 'Bloco adicional' : 'Redução'} {step.step} · {formatSet(step)}</Copy>
                  )}
                </View> : <View key={set.id}><Copy>
                  {circuit ? `Volta ${set.number} de ${circuit.rounds}` : `Série ${set.number}`} · {formatSet(set)}
                  {set.targetReps === null ? ' · Avulsa'
                    : ` · Meta ${formatSet({ grams: set.targetGrams, reps: set.targetReps })}`}
                </Copy>
                  {set.tempo && <Copy>Super slow · Cadência planejada · {formatTempo(set.tempo)}</Copy>}
                </View>)}
              </View>;
            })}
        </ScrollView>
      </View>
    );
  } else if (screen === 'archive') {
    content = <ArchivedPlans plans={archived?.plans ?? []} blockedPlans={archived?.blockedPlans ?? []}
      activity={activity} busy={busy || failed} onBack={goBack} onDuplicate={copyPlan}
      onRestore={plan => perform(() => restorePlan(plan.id), data => {
        updateLibrary(data);
        const restored = data.plans.find(item => item.id === plan.id)!;
        selectObjective(restored.objectiveId);
        setScreen('objective');
        if (restored.name !== plan.name) Alert.alert('Ficha restaurada', 'Já havia uma ficha com esse nome. A ficha voltou como “' + restored.name + '”.');
      })} />;
  } else if (screen === 'objective') {
    content = <ObjectivePlans guidedPlanId={guidedPlanId} blockedSession={blockedSession} blockedPlanId={blockedPlanId} objective={objective} objectives={objectives} activity={activity} busy={busy || failed} plans={plans.filter((plan) => plan.objectiveId === selectedObjective)}
      session={session} onBack={goBack} onRename={() => editObjective(objective)} onStart={openWorkout}
      onArchive={id => perform(() => archivePlan(id), updateLibrary)}
      onEdit={openEditor} onDuplicate={copyPlan} onDelete={plan => perform(() => deletePlan(plan.id), updateLibrary)}
      onSequence={(id, enabled) => perform(() => setAutoSequence(id, enabled), setObjectives)}
      onMove={(objectiveId, planId, direction) => perform(() => movePlanInObjective(objectiveId, planId, direction), updateLibrary)}
      onAssign={(id, destination) => perform(() => assignPlan(id, destination), updateLibrary)} />;
  } else {
    content = <Home key={tutorial} blockedPlans={blockedPlans} blockedSession={blockedSession} objectives={objectives} plans={plans} activity={activity} last={last} busy={busy || failed} session={session}
      onTutorial={() => setTutorial('review')}
      onArchived={() => perform(loadArchivedPlans, data => { setArchived(data); setScreen('archive'); }, 'read')}
      onSelect={openObjective} onCreate={() => editObjective()} onCreatePlan={id => openEditor(undefined, id)}
      onStart={openWorkout} />;
  }

  const sectionScreen = screen === 'detail' ? detail?.origin : screen;
  const section = sectionScreen === 'history' ? 'history'
    : sectionScreen === 'statistics' || sectionScreen === 'statisticsExercise' ? 'statistics'
    : screen === 'home' || screen === 'archive' || screen === 'objective' ? 'plans' : undefined;

  return <Tutorial.Provider value={guideActive ? dismissTutorial : undefined}>
    <TutorialLocked.Provider value={guideActive}>
    <View style={[styles.app, width >= 600 && styles.wide, guideActive && styles.darkBackdrop]}>
    {recovery && <View style={styles.saveError}>
      <Copy style={styles.error} accessibilityRole="alert">{recovery.message}</Copy>
      <Button compact label={plans ? 'Recarregar dados' : 'Tentar novamente'} onPress={recovery.retry} />
      {!!plans && !restricted && <Button compact label="Voltar" onPress={leaveRecovery} />}
    </View>}
    {sectionScreen === 'history' ? <View style={styles.flex}>
      <View style={styles.flex} pointerEvents={screen === 'detail' ? 'none' : 'auto'}
        accessibilityElementsHidden={screen === 'detail'}
        importantForAccessibility={screen === 'detail' ? 'no-hide-descendants' : 'auto'}>
        <WorkoutHistory range={historyRange} onRange={setHistoryRange} entries={history} planId={historyPlan} objective={historyObjective}
          pages={historyPages} onPages={setHistoryPages} reports={historyReports} setReports={setHistoryReports}
          onPlan={setHistoryPlan} onObjective={setHistoryObjective}
          onBack={goBack} onOpen={openEntry} busy={busy || failed || screen === 'detail'} covered={screen === 'detail'} />
      </View>
      {screen === 'detail' && <View style={[StyleSheet.absoluteFill, styles.historyDetail]}>
        <Reveal duration={motion.screen} style={styles.flex}>{content}</Reveal>
      </View>}
    </View> : <Reveal key={screen} duration={motion.screen} style={styles.flex}>{content}</Reveal>}
    {session && screen === 'objective' && <View style={styles.footer}>
      <Copy>{session.name} · {session.objective || 'Sem objetivo'}</Copy>
      <Button primary icon={Play} label="Retomar treino" onPress={() => openWorkout(session.planId)} />
    </View>}
    {tutorialResult === 'history' && screen === 'history' && <View style={styles.historyHint}>
      <Hint right detail="Para continuar, toque em Evolução.">Confira as séries registradas</Hint>
    </View>}
    {plans && section && <View accessibilityRole="tablist" style={[styles.sectionTabs, guideActive && styles.darkBackdrop]}>
      {([
        { id: 'plans', label: 'Fichas', icon: ClipboardList, open: () => { if (!operations.busy) setScreen(libraryScreen()); } },
        { id: 'history', label: 'Histórico', icon: History, open: openHistory },
        { id: 'statistics', label: 'Evolução', icon: ChartColumn, open: openStatistics },
      ] as const).map(({ id, label, icon: Icon, open }) => {
        const target = guideActive && screen === 'history' && id === 'statistics';
        const highlighted = target || (!guideActive && section === id);
        return <Touch key={id} tutorialTarget={target} accessibilityRole="tab"
          accessibilityState={{ selected: section === id, disabled: busy || failed }}
          disabled={busy || failed} onPress={open}
          style={({ pressed }) => [styles.sectionTab, highlighted && styles.activeRow, pressed && styles.pressed]}>
          <Icon size={20} color={highlighted ? colors.blueLight : colors.muted} accessible={false} />
          <Copy style={[styles.tabLabel, highlighted && styles.blue]}>{label}</Copy>
          <View style={[styles.tabMark, section === id && styles.tabSelected]} />
        </Touch>;
      })}
    </View>}
    </View>
    </TutorialLocked.Provider>
  </Tutorial.Provider>;
}

function formatDate(time: number) {
  return new Date(time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function FilterPicker<T extends string | number | undefined>({ label, options, value, onSelect, disabled }: {
  label: string; options: readonly { value: T; label: string }[]; value: T;
  onSelect: (value: T) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value)?.label ?? label;
  return <View>
    <Copy style={styles.label}>{label}</Copy>
    <Button compact icon={ChevronDown} expanded={open} label={selected} accessibilityLabel={`${label}, ${selected}`}
      disabled={disabled} onPress={() => setOpen(true)} />
    {open && <Panel animationType="slide" onRequestClose={() => setOpen(false)}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.activeHeader}>
          <Button compact iconOnly icon={ArrowLeft} label="Fechar seleção" onPress={() => setOpen(false)} />
          <Heading style={styles.sectionTitle}>{label}</Heading>
        </View>
        <ScrollView contentContainerStyle={styles.home}>
          {options.map((option) => <Touch key={JSON.stringify(option.value) ?? 'all'}
            accessibilityRole="radio" accessibilityState={{ checked: option.value === value }}
            onPress={() => { setOpen(false); onSelect(option.value); }}
            style={({ pressed }) => [styles.setRow, option.value === value && styles.activeRow, pressed && styles.pressed]}>
            <Copy style={[styles.flex, styles.strong]}>{option.label}</Copy>
            {option.value === value && <Check size={20} color={colors.blueLight} accessible={false} />}
          </Touch>)}
        </ScrollView>
      </SafeAreaView>
    </Panel>}
  </View>;
}

type HistoryRange = { period: Period; month?: number; day?: number };
const quickPeriods = [
  { value: '7days', label: '7 dias' }, { value: '30days', label: '30 dias' },
  { value: '90days', label: '90 dias' }, { value: 'all', label: 'Tudo' },
] as const;

function WorkoutHistory({ entries, range, onRange, planId, objective, pages, onPages, reports, setReports, onPlan, onObjective, onBack, onOpen, busy, covered }: {
  entries: HistoryIndexEntry[]; range: HistoryRange; onRange: (range: HistoryRange) => void;
  planId?: number; objective?: string; onPlan: (id?: number) => void;
  pages: number; onPages: (count: number) => void;
  reports: Map<number, WorkoutListReport>;
  setReports: (update: (previous: Map<number, WorkoutListReport>) => Map<number, WorkoutListReport>) => void;
  onObjective: (name?: string) => void; onBack: () => void; onOpen: (entry: WorkoutListReport) => void;
  busy: boolean; covered: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const guiding = !!useContext(Tutorial);
  const [filters, setFilters] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const list = useRef<SectionList<WorkoutListReport>>(null);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const itemRefs = useRef(new Map<number, ComponentRef<typeof View>>());
  const scrollY = useRef(0);
  const origin = useRef<{ id: number; y: number } | null>(null);
  const wasCovered = useRef(false);
  useEffect(() => {
    if (covered) {
      wasCovered.current = true;
      return;
    }
    const target = origin.current;
    if (busy || !wasCovered.current || !target) return;
    let current = true;
    let focusFrame: number | undefined;
    const frame = requestAnimationFrame(() => {
      list.current?.getScrollResponder()?.scrollTo({ y: target.y, animated: false });
      focusFrame = requestAnimationFrame(() => {
        focusForScreenReader(() => current ? itemRefs.current.get(target.id) ?? heading.current : null);
        wasCovered.current = false;
        origin.current = null;
      });
    });
    return () => {
      current = false;
      cancelAnimationFrame(frame);
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    };
  }, [busy, covered]);
  const updateRange = (next: HistoryRange) => { onPages(1); onRange(next); setLoadError(false); };
  const { planOptions, objectives } = useMemo(() => {
    const plans = new Map<number, string>();
    const objectives = new Set<string>();
    for (const entry of entries) {
      if (!plans.has(entry.planId)) plans.set(entry.planId, entry.name + ' · ' + (entry.objective || 'Sem objetivo'));
      objectives.add(entry.objective);
    }
    const planOptions = [...plans].map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    return { planOptions, objectives };
  }, [entries]);
  const sections = new Map<string, WorkoutListReport[]>();
  const now = Date.now();
  const today = dayStart(now);
  const calendar = range.month !== undefined;
  const month = new Date(range.month ?? now);
  const { calendarEntries, visible, count } = useMemo(() => {
    const currentMonth = range.month === undefined ? undefined : new Date(range.month);
    const bounds = currentMonth === undefined ? periodBounds(range.period, new Date(today)) : {
      start: new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getTime(),
      end: new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1).getTime(),
    };
    const calendarEntries = entries.filter(entry =>
      (planId === undefined || planId === entry.planId) && (objective === undefined || objective === entry.objective) &&
      (!bounds || (entry.endedAt >= bounds.start && entry.endedAt < bounds.end)));
    const matching = range.day === undefined ? calendarEntries : calendarEntries.filter(entry => dayStart(entry.endedAt) === range.day);
    return { calendarEntries, visible: matching.slice(0, pages * historyPageSize), count: matching.length };
  }, [entries, planId, objective, range, pages, today]);
  const missing = useMemo(() => visible.filter(entry => !reports.has(entry.id)).slice(0, historyPageSize).map(entry => entry.id),
    [visible, reports]);
  useEffect(() => {
    if (covered || !missing.length || loadError) return;
    const request = new AbortController();
    void loadHistoryPage(missing, request.signal).then(result => {
      if (request.signal.aborted) return;
      if (result.length !== missing.length) {
        setLoadError(true);
        return;
      }
      setReports(previous => new Map([...previous, ...result.map(entry => [entry.id, entry] as const)]));
    }).catch(() => { if (!request.signal.aborted) setLoadError(true); });
    return () => request.abort();
  }, [covered, missing, loadError, setReports]);
  for (const entry of visible) {
    const report = reports.get(entry.id);
    if (!report) continue;
    const title = calendar ? new Date(entry.endedAt).toLocaleDateString('pt-BR') : historyGroup(entry.endedAt, now);
    if (!sections.has(title)) sections.set(title, []);
    sections.get(title)!.push(report);
  }
  const clear = () => { onPlan(undefined); onObjective(undefined); updateRange({ period: 'all' }); };

  return <View style={styles.flex}>
    <View style={styles.activeHeader}>
      <Button variant="ghost" iconOnly compact label="Voltar" icon={ArrowLeft} onPress={onBack} />
      <Heading ref={heading} style={[styles.sectionTitle, styles.flex]}>Histórico</Heading>
      <Button compact iconOnly={width / fontScale < 360} icon={calendar ? List : CalendarDays} label={calendar ? 'Lista' : 'Calendário'}
        onPress={() => updateRange(calendar ? { period: range.period } : { period: range.period, month: now })} />
    </View>
    <SectionList ref={list} sections={[...sections].map(([title, data]) => ({ key: title, title, data }))}
      scrollEnabled={!covered} scrollEventThrottle={16}
      onScroll={event => { scrollY.current = event.nativeEvent.contentOffset.y; }}
      keyExtractor={entry => String(entry.id)} contentContainerStyle={styles.historyList}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={!guiding && entries.length > 0 ? <View style={styles.group}>
        {!calendar && <View style={styles.quickValues}>
          {quickPeriods.map(({ value, label }) => <Touch key={value} accessibilityRole="button"
            accessibilityState={{ selected: range.period === value }}
            style={({ pressed }) => [styles.choice, styles.flex, range.period === value && styles.activeRow, pressed && styles.pressed]}
            onPress={() => updateRange({ period: value })}>
            <Copy style={range.period === value ? styles.selectedLabel : styles.numbers}>{label}</Copy>
          </Touch>)}
        </View>}
        <View style={styles.historyFilters}>
          <View style={styles.filterControl}>
            <FilterPicker label="Ficha" value={planId} options={[{ value: undefined, label: 'Todas as fichas' }, ...planOptions]}
              onSelect={value => { onPlan(value); updateRange({ ...range, day: undefined }); }} disabled={busy} />
          </View>
          <View style={styles.filterControl}>
            <Copy>Objetivo</Copy>
            <Button compact label={objective === undefined ? 'Todos' : objective || 'Sem objetivo'} onPress={() => setFilters(true)} />
          </View>
        </View>
        {calendar && <FrequencyCalendar entries={calendarEntries} month={month.getTime()} selected={range.day}
          onMonth={value => updateRange({ period: range.period, month: value })}
          onSelect={day => updateRange({ ...range, day })} />}
      </View> : undefined}
      ListEmptyComponent={count ? undefined : entries.length ? <View style={styles.group}>
        <Copy>Nenhum treino corresponde aos filtros.</Copy>
        <Button compact label="Limpar filtros" onPress={clear} />
      </View> : <GuideCard title="Seu primeiro registro">Finalize um treino para vê-lo aqui. Depois, toque nele para rever as cargas e repetições de cada série.</GuideCard>}
      ListFooterComponent={loadError ? <View style={styles.group}>
        <Copy accessibilityRole="alert">Não foi possível carregar os treinos.</Copy>
        <Button label="Tentar novamente" onPress={() => setLoadError(false)} />
      </View> : missing.length ? <Copy>Carregando treinos…</Copy>
        : visible.length < count ? <Button label="Carregar mais treinos" disabled={busy} onPress={() => onPages(pages + 1)} /> : undefined}
      renderSectionHeader={({ section }) => <Heading style={[styles.sectionTitle, styles.historyMonth]}>{section.title}</Heading>}
      renderItem={({ item }) => <Touch tutorialTarget={guiding && item.id === visible[0]?.id}
        accessibilityRole={guiding ? undefined : 'button'} disabled={busy || guiding}
        ref={node => {
          if (node) itemRefs.current.set(item.id, node);
          else itemRefs.current.delete(item.id);
        }}
        onPress={() => {
          origin.current = { id: item.id, y: Math.max(0, scrollY.current) };
          onOpen(item);
        }} style={({ pressed }) => [styles.card, styles.objectiveCard, styles.historyItem, pressed && styles.pressed]}>
        <View style={[styles.flex, styles.historyCardText]}>
          <Copy>{formatDate(item.endedAt)}</Copy>
          <Heading style={styles.sectionTitle}>{item.name}</Heading>
          <Copy>{item.objective || 'Sem objetivo'}</Copy>
          <Copy style={styles.numbers}>{durationText(item.endedAt - item.startedAt)} · {item.done}/{item.total} séries
            {item.volume !== null ? ' · ' + volumeText(item.volume) : ''}</Copy>
          {item.done < item.total && <Copy style={styles.blue}>Treino parcial</Copy>}
          {!!item.records.length && <RecordLabel count={item.records.length} />}
        </View>
        {!guiding && <ChevronRight size={20} color={colors.muted} accessible={false} />}
      </Touch>} />
    {filters && <LibrarySheet title="Filtrar por objetivo" close={() => setFilters(false)}>
      {[undefined, ...objectives].map(value => <Touch key={value === undefined ? 'all' : 'name-' + value}
        accessibilityRole="radio" accessibilityState={{ checked: objective === value }}
        style={[styles.sheetItem, objective === value && styles.activeRow]}
        onPress={() => { onObjective(value); updateRange({ ...range, day: undefined }); setFilters(false); }}>
        <Copy style={[styles.flex, styles.strong]}>{value === undefined ? 'Todos os objetivos' : value || 'Sem objetivo'}</Copy>
        {objective === value && <Check size={18} color={colors.blueLight} />}
      </Touch>)}
    </LibrarySheet>}
  </View>;
}

function RecentSets({ libraryId, onUse }: { libraryId: number; onUse?: (values: SetValues) => void }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof listExerciseHistory>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    void listExerciseHistory(libraryId, undefined, false, request.signal).then(data => { if (!request.signal.aborted) setResult(data); })
      .catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [libraryId, attempt]);
  if (failed) return <Button label="Tentar carregar novamente" onPress={() => { setFailed(false); setAttempt(attempt + 1); }} />;
  if (!result) return <Copy>Carregando histórico…</Copy>;
  if (!result.entries.length) return <Copy>Nenhuma série tradicional registrada em treinos anteriores.</Copy>;
  return <>
    {result.record && <Copy style={styles.success}>Melhor marca · {formatSet(result.record)}</Copy>}
    <Copy>Últimos treinos · séries tradicionais</Copy>
    {result.entries.slice(0, 3).map(entry => <View key={entry.id} style={styles.card}>
      <Copy style={styles.strong}>{entry.name}</Copy>
      <Copy>{formatDate(entry.endedAt)}</Copy>
      {entry.sets.map(set => <View key={set.id} style={styles.tableTitle}>
        <Copy style={[styles.flex, styles.numbers]}>Série {set.number} · {formatSet(set)}</Copy>
        {onUse && <Button variant="outline" compact label="Usar" accessibilityLabel={'Usar ' + formatSet(set)} onPress={() => onUse(set)} />}
      </View>)}
    </View>)}
  </>;
}

type LibraryProps = {
  blockedSession?: string; blockedPlanId?: number;
  plans: Plan[]; objectives: Objective[]; activity: PlanActivity[]; busy: boolean; session: Session | null;
  onStart: (id: number) => void;
};

function GuidanceField({ value = '', busy, onChange }: {
  value?: string; busy: boolean; onChange: (value: string) => void;
}) {
  return <View style={{ gap: space.xs }}>
    <Copy style={styles.label}>Orientação da ficha (opcional)</Copy>
    <Field accessibilityLabel="Orientação da ficha" multiline maxLength={500} editable={!busy}
      style={[styles.input, { height: 104, textAlignVertical: 'top' }]} value={value} onChangeText={onChange} />
    <Copy style={styles.numbers}>{value.length}/500</Copy>
  </View>;
}

function PlanGuidance({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  return <View style={styles.guidance}>
    <Copy style={[styles.strong, styles.blue]}>Orientação da ficha</Copy>
    <View style={{ overflow: 'hidden' }}>
      {/* Medir sem truncamento também em telas estreitas e com fonte ampliada. */}
      <Copy aria-hidden style={{ position: 'absolute', width: '100%', opacity: 0 }}
        onTextLayout={event => setLong(event.nativeEvent.lines.length > 2)}>{text}</Copy>
      <Copy numberOfLines={expanded ? undefined : 2}>{text}</Copy>
    </View>
    {long && <Button compact variant="ghost" expanded={expanded}
      label={expanded ? 'Recolher orientação' : 'Expandir orientação'}
      icon={expanded ? ChevronUp : ChevronDown} onPress={() => setExpanded(!expanded)} />}
  </View>;
}

function ExerciseNote({ text, previous = false }: { text: string; previous?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 100 || text.split('\n').length > 2;
  const label = previous ? 'Observação anterior' : 'Observação';
  return <View>
    {previous || long ? <Button compact variant="ghost" expanded={expanded}
      label={previous ? label : expanded ? 'Recolher observação' : 'Expandir observação'}
      icon={expanded ? ChevronUp : ChevronDown} onPress={() => setExpanded(!expanded)} />
      : <Copy style={styles.blue}>{label}</Copy>}
    {(!previous || expanded) && <Copy numberOfLines={long && !expanded ? 2 : undefined}>{text}</Copy>}
  </View>;
}

function NoteEditor({ note, close: dismiss, save, busy, recovery }: {
  busy: boolean; recovery?: { retry: () => void };
  note: string | null; close: () => void; save: (text: string) => void;
}) {
  const [text, setText] = useState(note ?? '');
  function close() {
    if (busy && !recovery) return;
    if (text === (note ?? '')) dismiss();
    else confirmLeave(dismiss);
  }
  return <LibrarySheet title={note ? 'Editar observação' : 'Adicionar observação'} close={close}
    footer={<View style={styles.tableTitle}>
      <Button style={styles.flex} label="Cancelar" onPress={close} />
      <Button style={styles.flex} primary label={recovery ? "Recarregar dados" : "Salvar"} disabled={!recovery && (busy || !text.trim())} onPress={recovery?.retry ?? (() => save(text))} />
    </View>}>
    <Field editable={!busy} accessibilityLabel="Observação" multiline maxLength={500} value={text} onChangeText={setText}
      style={[styles.input, { height: 104, textAlignVertical: 'top' }]} />
    <Copy style={styles.numbers}>{text.length}/500</Copy>
    {note && <Button disabled={busy} compact variant="danger" icon={Trash2} label="Excluir observação"
      onPress={() => Alert.alert('Excluir observação?', 'Apenas a observação desta execução será removida.', [
        { text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: () => save('') },
      ])} />}
  </LibrarySheet>;
}

function LibrarySheet({ title, close, children, footer, page, initialScrollY = 0, onScrollY, returnFocus }: {
  title: string; close: () => void; children: ReactNode; footer?: ReactNode;
  page?: string; initialScrollY?: number; onScrollY?: (y: number) => void;
  returnFocus?: () => ComponentRef<typeof View> | null;
}) {
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const restoredScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const previousPage = useRef(page);
  useEffect(() => {
    if (previousPage.current === page) return;
    previousPage.current = page;
    if (returnFocus) return;
    let current = true;
    focusForScreenReader(() => current ? heading.current : null);
    return () => { current = false; };
  }, [page, returnFocus]);
  return <Panel transparent animationType="fade" onRequestClose={close} initialFocus={heading}>
    <KeyboardAvoidingView style={styles.sheetBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Touch accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
      <SafeAreaView accessibilityViewIsModal edges={['bottom']} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.tableTitle}>
          <Heading ref={heading} style={[styles.sectionTitle, styles.flex]}>{title}</Heading>
          <Button compact iconOnly icon={X} label="Fechar" onPress={close} />
        </View>
        <ScrollView ref={scroll} key={page} style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.group}
          contentOffset={page ? { x: 0, y: initialScrollY } : undefined}
          scrollEventThrottle={16} onScroll={onScrollY && (event => onScrollY(event.nativeEvent.contentOffset.y))}
          onContentSizeChange={returnFocus && (() => {
            const view = scroll.current;
            if (!view || restoredScroll.current === view) return;
            restoredScroll.current = view;
            view.scrollTo({ y: initialScrollY, animated: false });
            requestAnimationFrame(() => {
              focusForScreenReader(() => scroll.current === view ? returnFocus() ?? heading.current : null);
            });
          })}>
          {children}
        </ScrollView>
        {footer}
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Panel>;
}

function SheetItem({ label, icon: Icon, onPress, destructive }: {
  label: string; icon: typeof Plus; onPress: () => void; destructive?: boolean;
}) {
  return <Touch accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.sheetItem, pressed && styles.pressed]}>
    <Icon size={20} color={destructive ? colors.error : colors.blueLight} accessible={false} />
    <Copy style={[styles.flex, styles.strong, destructive && styles.error]}>{label}</Copy>
  </Touch>;
}

function lastWorkout(item?: PlanActivity) {
  return item ? 'Último treino em ' + new Date(item.lastAt).toLocaleDateString('pt-BR') : 'Ainda sem treinos';
}

function PlanInfo({ plan, stats, showObjective = false }: {
  plan: Plan; stats?: PlanActivity; showObjective?: boolean;
}) {
  const count = seriesCount(plan);
  const minutes = stats && stats.completed >= 2 ? Math.round(stats.duration / stats.completed / 60000) : 0;
  return <View style={{ gap: 4 }}>
    {showObjective && <Copy style={styles.strong}>{plan.objective || 'Sem objetivo'}</Copy>}
    {!!plan.division && <Copy>{plan.division}</Copy>}
    <Copy>{plan.exercises.length} {plan.exercises.length === 1 ? 'exercício' : 'exercícios'} · {count} {count === 1 ? 'série' : 'séries'}
      {minutes > 0 ? ' · ~' + minutes + ' min' : ''}</Copy>
    <Copy>{lastWorkout(stats)}</Copy>
  </View>;
}

function useStartAfterPreview(close: () => void, onStart?: (planId: number) => void) {
  const [starting, setStarting] = useState<number>();
  function start(planId: number) {
    if (starting !== undefined) return;
    if (Platform.OS === 'ios') setStarting(planId);
    else {
      close();
      onStart?.(planId);
    }
  }
  const afterDismiss = starting === undefined ? null : () => {
    setStarting(undefined);
    close();
    onStart?.(starting);
  };
  return { start, afterDismiss };
}

function PlanPreview({ plan, stats, close, onStart, busy, session }: {
  plan: Plan; stats?: PlanActivity; close: () => void;
} & Pick<LibraryProps, 'busy'> & Partial<Pick<LibraryProps, 'onStart' | 'session'>>) {
  const { start, afterDismiss } = useStartAfterPreview(close, onStart);
  return <ClosingWorkoutPanel.Provider value={afterDismiss}><LibrarySheet title={plan.name} close={close} footer={onStart &&
    <Button primary icon={Play} disabled={busy} label={session ? 'Retomar ' + session.name : 'Iniciar treino'}
      onPress={() => start(session?.planId ?? plan.id)} />
  }>
    <PlanPreviewContent plan={plan} stats={stats} canStart={!!onStart} session={session} />
  </LibrarySheet></ClosingWorkoutPanel.Provider>;
}

function PlanPreviewContent({ plan, stats, canStart, session }: {
  plan: Plan; stats?: PlanActivity; canStart: boolean; session?: Session | null;
}) {
  return <>
    <PlanInfo plan={plan} stats={stats} showObjective />
    {canStart && <Copy>{session ? 'Você já tem um treino em andamento. Finalize esse treino antes de iniciar outro.'
      : 'Durante o treino, você pode ajustar a carga e as repetições sem alterar a ficha.'}</Copy>}
    {plan.exercises.map((exercise, index) => {
      const circuit = circuitFor(plan.circuits, exercise.position);
      const same = exercise.sets.every(set => set.reps === exercise.sets[0].reps && set.grams === exercise.sets[0].grams);
      return <View key={exercise.position} style={styles.previewRow}>
        <View style={[styles.flex, styles.preview]}>
          {circuit?.position === exercise.position && <Copy style={styles.blue}>
            Circuito {plan.circuits.indexOf(circuit) + 1} · {circuit.rounds} {circuit.rounds === 1 ? 'volta' : 'voltas'} · {circuit.rest} s entre voltas
          </Copy>}
          <Copy style={styles.strong}>{index + 1}. {exercise.name}</Copy>
          {!!exercise.detail && <Copy>{exercise.detail}</Copy>}
          {same ? <Copy style={styles.numbers}>
            {!circuit && exercise.sets.length > 1 ? exercise.sets.length + ' séries · ' : ''}{formatSet(exercise.sets[0])}
          </Copy> : exercise.sets.map(set => <Copy key={set.number}>Série {set.number} · {formatSet(set)}</Copy>)}
          {!circuit && <Copy>{exercise.rest ? exercise.rest + ' s de descanso' : 'Sem descanso'}</Copy>}
          {!!exercise.drops.length && <Copy style={styles.blue}>Drop set na última série · {exercise.drops.map(formatSet).join(' → ')}</Copy>}
          {exercise.restPause && <Copy style={styles.blue}>Rest-pause na última série · {exercise.restPause.blocks} {exercise.restPause.blocks === 1 ? 'bloco' : 'blocos'} · pausa de {exercise.restPause.seconds} s</Copy>}
          {exercise.tempo && <Copy style={styles.blue}>Super slow na última série · {formatTempo(exercise.tempo)}</Copy>}
        </View>
      </View>;
    })}
  </>;
}

function ArchivedPlans({ plans, blockedPlans, activity, busy, onBack, onRestore, onDuplicate }: Pick<LibraryProps, 'plans' | 'activity' | 'busy'> & {
  blockedPlans: string[];
  onBack: () => void; onRestore: (plan: Plan) => void; onDuplicate: (id: number) => void;
}) {
  const [preview, setPreview] = useState<Plan>();
  return <View style={styles.flex}>
    <View style={styles.activeHeader}>
      <Button variant="ghost" compact iconOnly icon={ArrowLeft} label="Voltar para Minhas fichas" onPress={onBack} />
      <Heading style={[styles.sectionTitle, styles.flex]}>Fichas arquivadas</Heading>
    </View>
    <ScrollView contentContainerStyle={styles.libraryBody}>
      {blockedPlans.map(message => <Copy key={message}>{message}</Copy>)}
      {!plans.length && !blockedPlans.length && <Copy>Nenhuma ficha arquivada. Use o menu de uma ficha para arquivá-la.</Copy>}
      {plans.slice().sort((a, b) => b.archivedAt! - a.archivedAt!).map(plan =>
        <View key={plan.id} style={styles.card}>
          <Heading style={styles.sectionTitle}>{plan.name}</Heading>
          <Copy>{plan.objective || 'Sem objetivo'} · Arquivada em {new Date(plan.archivedAt!).toLocaleDateString('pt-BR')}</Copy>
          <Button compact label="Ver prévia" disabled={busy} onPress={() => setPreview(plan)} />
          <Button primary label="Restaurar ficha" disabled={busy} onPress={() => onRestore(plan)} />
          <Button icon={CopyIcon} label="Duplicar ficha" disabled={busy} onPress={() =>
            Alert.alert('Duplicar ficha?', 'A cópia será salva como ficha ativa e aberta para edição.', [
              { text: 'Cancelar', style: 'cancel' }, { text: 'Duplicar e editar', onPress: () => onDuplicate(plan.id) },
            ])} />
        </View>)}
    </ScrollView>
    {preview && <PlanPreview plan={preview} close={() => setPreview(undefined)} busy={busy}
      stats={activity.find(item => item.planId === preview.id)} />}
  </View>;
}

function Home({ blockedPlans, blockedSession, onArchived, onTutorial, objectives, plans, activity, last, session, busy, onSelect, onCreate, onCreatePlan, onStart }: LibraryProps & {
  blockedPlans: string[]; last: LastWorkout;
  onArchived: () => void;
  onTutorial: () => void;
  onSelect: (id: number | null) => void; onCreate: () => void; onCreatePlan: (id?: number) => void;
}) {
  const guiding = !!useContext(Tutorial);
  const homeScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [panel, setPanel] = useState<'create' | 'choose' | Plan>();
  const [chosenPreview, setChosenPreview] = useState<Plan>();
  const chooserOffset = useRef(0);
  const restoreChooserOffset = useRef(0);
  const chooserOrigin = useRef<number | null>(null);
  const chooserOriginRow = useRef<ComponentRef<typeof View>>(null);
  const returnToChooserRow = useCallback(() => chooserOriginRow.current, []);
  const close = () => { setPanel(undefined); setChosenPreview(undefined); };
  const { start: startFromChooser, afterDismiss: afterChooserDismiss } = useStartAfterPreview(close, onStart);
  const recent = suggestPlan(plans, activity);
  const preferred = objectives.find(item =>
    (last ? item.id === last.objectiveId : item.autoSequence) &&
    plans.some(plan => plan.objectiveId === item.id && seriesCount(plan) > 0));
  const sequence = preferred ?? objectives.find(item => item.id === recent?.objectiveId);
  const featured = sequence
    ? suggestPlan(plans.filter(plan => plan.objectiveId === sequence.id), activity, sequence)
    : recent;
  const lastPlan = plans.find(plan => plan.id === last?.planId && seriesCount(plan) > 0);
  const cards = plans.some(plan => plan.objectiveId === null)
    ? [...objectives, { id: null, name: 'Fichas sem objetivo' }] : objectives;
  const pending = session && nextSessionSet(session);
  const pendingExercise = session && pending && session.exercises.find(exercise => exercise.position === pending.exercise);
  const completed = session?.sets.filter(isSetComplete).length ?? 0;
  const guideObjective = guiding && !session;
  const reuseObjective = guideObjective && objectives.some(item => !plans.some(plan => plan.objectiveId === item.id));
  const createObjective = <Button tutorialTarget={guideObjective} primary={guideObjective} compact={!guideObjective}
    variant={guideObjective ? undefined : 'outline'} icon={Plus} label="Criar objetivo" disabled={busy} onPress={onCreate} />;
  return <View style={styles.flex}>
    <View style={styles.homeHeader}>
      <Image source={require('./assets/logo.png')} style={[styles.logo, guiding && styles.dimmed]} accessibilityLabel="Anilhô" accessible />
    </View>
    <ScrollView ref={homeScroll} style={styles.flex} contentContainerStyle={styles.libraryBody}>
      <Heading style={styles.hero}>Minhas fichas</Heading>
      {blockedPlans.length > 0 && <View style={styles.card}>
        <Heading style={styles.sectionTitle}>Fichas indisponíveis</Heading>
        {blockedPlans.map(message => <Copy key={message}>{message}</Copy>)}
      </View>}
      {blockedSession ? <View style={[styles.card, styles.featured, guiding && styles.darkBackdrop]}>
        <Heading>Treino em andamento indisponível</Heading>
        <Copy>{blockedSession}</Copy>
        <Copy>O treino continua aberto. Enquanto a cadência estiver inválida, não será possível retomá-lo ou iniciar outro.</Copy>
      </View> : session ? <View style={[styles.card, styles.featured, guiding && styles.darkBackdrop]}>
        <Copy style={styles.blue}>Treino em andamento</Copy>
        <Heading>{session.name}</Heading>
        <Copy>{session.objective || 'Sem objetivo'}</Copy>
        <Copy style={styles.strong}>{pendingExercise ? 'A seguir · ' + pendingExercise.name : session.exercises.some(item => item.skipped) ? 'Revisar exercícios pulados' : 'Pronto para finalizar'}</Copy>
        <Progress done={completed} total={session.sets.length} />
        <Copy>{completed} de {session.sets.length} séries concluídas</Copy>
        <Hint scroll={homeScroll}>Retome o treino para continuar de onde parou</Hint>
        <Button tutorialTarget primary disabled={busy} icon={Play} label="Retomar treino" onPress={() => onStart(session.planId)} />
      </View> : !featured ? <View style={[styles.card, styles.featured, guiding && styles.darkBackdrop]}>
        {!guiding && <>
          <Heading>Crie sua ficha</Heading>
          <Copy style={[type.body, { color: colors.text }]}>Adicione exercícios da biblioteca e treine offline. Você pode criar a ficha sem objetivo.</Copy>
        </>}
        <Button primary disabled={busy} icon={Plus} label="Criar ficha" onPress={() => onCreatePlan()} />
      </View> : <View style={[styles.card, styles.featured, guiding && styles.darkBackdrop]}>
        <View style={styles.tableTitle}>
          <Copy style={[styles.blue, styles.flex]}>Próximo treino</Copy>
          {plans.length > 1 && <Button variant="ghost" compact label="Trocar treino" onPress={() => {
            chooserOffset.current = 0;
            restoreChooserOffset.current = 0;
            chooserOrigin.current = null;
            setPanel('choose');
          }} />}
        </View>
        <Touch accessibilityRole="button" accessibilityLabel={'Ver prévia de ' + featured.name}
          onPress={() => setPanel(featured)} style={({ pressed }) => [styles.group, pressed && styles.pressed]}>
          <View style={styles.tableTitle}>
            <Heading style={styles.flex}>{featured.name}</Heading>
            <ChevronRight size={20} color={colors.blueLight} accessible={false} />
          </View>
          <PlanInfo plan={featured} stats={activity.find(item => item.planId === featured.id)} showObjective />
        </Touch>
        <Hint scroll={homeScroll} detail={reuseObjective
          ? 'Crie um objetivo, escolha um que ainda não tem fichas ou inicie o treino atual.'
          : 'Crie um objetivo para reunir fichas com a mesma meta ou inicie o treino com a ficha atual.'}>Por onde quer começar?</Hint>
        {guiding && createObjective}
        <Button tutorialTarget primary={!guiding} disabled={busy} icon={Play} label="Iniciar treino"
          accessibilityLabel={'Iniciar ' + featured.name + ', ' + (featured.objective || 'sem objetivo')} onPress={() => onStart(featured.id)} />
        {lastPlan && lastPlan.id !== featured.id && (
          <Button disabled={busy} icon={Play} label={'Repetir última ficha · ' + lastPlan.name}
            accessibilityLabel={'Repetir última ficha, ' + lastPlan.name + ', ' + (lastPlan.objective || 'sem objetivo')}
            onPress={() => onStart(lastPlan.id)} />
        )}
      </View>}
      <View style={styles.tableTitle}>
        <Heading style={[styles.sectionTitle, styles.flex]}>Meus objetivos</Heading>
        <Button compact iconOnly icon={Plus} label="Criar ficha ou objetivo" disabled={busy} onPress={() => setPanel('create')} />
      </View>
      {(guideObjective ? !featured : !objectives.length) && <View style={styles.group}>
        {guideObjective ? <Hint scroll={homeScroll} detail={reuseObjective
          ? 'Um objetivo reúne fichas com a mesma meta. Você também pode tocar em um objetivo abaixo para usá-lo.'
          : 'Um objetivo reúne fichas para a mesma meta. Por exemplo, os treinos A e B para ganhar força.'}>Toque em Criar objetivo</Hint>
          : <Copy>Use um objetivo, como Hipertrofia, para reunir fichas relacionadas.</Copy>}
        {createObjective}
      </View>}
      {cards.map(({ id, name }) => {
        const members = plans.filter(plan => plan.objectiveId === id);
        if (id !== null && members.length === 0) return <View key={id} style={styles.card}>
          <Touch tutorialTarget={reuseObjective} accessibilityRole="button" style={styles.planPreviewToggle} disabled={busy} onPress={() => onSelect(id)}>
            <View style={styles.tableTitle}>
              <Heading style={[styles.sectionTitle, styles.flex]}>{name}</Heading>
              <ChevronRight size={20} color={colors.muted} accessible={false} />
            </View>
            <Copy>Nenhuma ficha</Copy>
          </Touch>
          {!reuseObjective && <Button compact icon={Plus} label="Criar primeira ficha" accessibilityLabel={'Criar primeira ficha em ' + name}
            disabled={busy} onPress={() => onCreatePlan(id)} />}
        </View>;
        const next = suggestPlan(members, activity, objectives.find(item => item.id === id));
        const latest = activity.find(item => members.some(plan => plan.id === item.planId));
        return <Touch key={id ?? 'unassigned'} accessibilityRole="button" disabled={busy}
          onPress={() => onSelect(id)} style={({ pressed }) => [styles.card, styles.objectiveCard, pressed && styles.pressed]}>
          <View style={[styles.flex, styles.preview]}>
            <Heading style={styles.sectionTitle}>{name}</Heading>
            <Copy>{members.length} {members.length === 1 ? 'ficha' : 'fichas'}{latest ? ' · ' + lastWorkout(latest) : ''}</Copy>
            {!session && next && <Copy style={styles.blue}>{id === null ? 'Sugestão' : 'Próxima'} · {next.name}</Copy>}
          </View>
          <ChevronRight size={20} color={colors.muted} accessible={false} />
        </Touch>;
      })}
      <Button icon={Archive} label="Fichas arquivadas" disabled={busy} onPress={onArchived} />
      {!guiding && <Button variant="ghost" label="Como usar o Anilhô" disabled={busy || !!blockedSession} onPress={onTutorial} />}
    </ScrollView>
    {panel === 'create' && <LibrarySheet title="Criar" close={close}>
      <SheetItem label="Criar ficha" icon={ClipboardList} onPress={() => { close(); onCreatePlan(); }} />
      <SheetItem label="Cadastrar objetivo" icon={Plus} onPress={() => { close(); onCreate(); }} />
    </LibrarySheet>}
    {panel === 'choose' && <ClosingWorkoutPanel.Provider value={afterChooserDismiss}>
      <LibrarySheet title={chosenPreview?.name ?? 'Trocar treino'}
      page={chosenPreview ? 'preview' : 'choose'} initialScrollY={chosenPreview ? 0 : restoreChooserOffset.current}
      onScrollY={chosenPreview ? undefined : y => { chooserOffset.current = y; }}
      returnFocus={!chosenPreview && chooserOrigin.current !== null ? returnToChooserRow : undefined}
      close={chosenPreview ? () => setChosenPreview(undefined) : close}
      footer={chosenPreview && <View style={styles.group}>
        <Button primary icon={Play} disabled={busy} label={session ? 'Retomar ' + session.name : 'Iniciar treino'}
          onPress={() => startFromChooser(session?.planId ?? chosenPreview.id)} />
        <Button variant="ghost" compact label="Voltar à escolha" onPress={() => setChosenPreview(undefined)} />
      </View>}>
      {chosenPreview ? <PlanPreviewContent plan={chosenPreview} canStart session={session}
        stats={activity.find(item => item.planId === chosenPreview.id)} /> : cards.map(card => {
        const members = plans.filter(plan => plan.objectiveId === card.id);
        return members.length ? <View key={card.id ?? 'unassigned'} style={styles.group}>
          <Copy style={styles.blue}>{card.name}</Copy>
          {members.map(plan => <View key={plan.id} style={styles.tableTitle}>
            <Touch accessibilityRole="button" accessibilityLabel={'Ver prévia de ' + plan.name + ', ' + card.name}
              ref={chooserOrigin.current === plan.id ? chooserOriginRow : undefined}
              style={[styles.flex, styles.planPreviewToggle]} onPress={() => {
                restoreChooserOffset.current = Math.max(0, chooserOffset.current);
                chooserOrigin.current = plan.id;
                setChosenPreview(plan);
              }}>
              <Copy style={styles.strong}>{plan.name}</Copy>
              <Copy>Ver prévia · {seriesCount(plan)} {seriesCount(plan) === 1 ? 'série' : 'séries'}</Copy>
            </Touch>
            <Button compact icon={Play} label="Iniciar" disabled={busy} accessibilityLabel={'Iniciar ' + plan.name + ', ' + card.name}
              onPress={() => startFromChooser(plan.id)} />
          </View>)}
        </View> : null;
      })}
    </LibrarySheet></ClosingWorkoutPanel.Provider>}
    {typeof panel === 'object' && <PlanPreview plan={panel} stats={activity.find(item => item.planId === panel.id)}
      close={close} session={session} busy={busy} onStart={onStart} />}
  </View>;
}

function ObjectivePlans({ guidedPlanId, blockedSession, blockedPlanId, objective, objectives, plans, activity, busy, session, onBack, onRename, onStart, onEdit, onDuplicate, onArchive, onDelete, onSequence, onMove, onAssign }: LibraryProps & {
  objective?: Objective; onBack: () => void; onRename: () => void;
  onEdit: (plan?: Plan) => void; onDuplicate: (id: number) => void;
  guidedPlanId?: number;
  onArchive: (id: number) => void;
  onDelete: (plan: Plan) => void;
  onSequence: (id: number, enabled: boolean) => void;
  onMove: (objectiveId: number, planId: number, direction: -1 | 1) => void;
  onAssign: (planId: number, destination: number | null) => void;
}) {
  const guiding = !!useContext(Tutorial);
  const guidedPlan = plans.find(plan => plan.id === guidedPlanId) ?? plans[0];
  const objectiveScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [organizing, setOrganizing] = useState(false);
  const [panel, setPanel] = useState<{ mode: 'preview' | 'actions' | 'move' | 'remove' | 'copy' | 'archive' | 'delete'; plan: Plan }>();
  const close = () => setPanel(undefined);
  const selected = panel?.plan;
  const next = suggestPlan(plans, activity, objective);
  const destinations = objectives.filter(item => item.id !== objective?.id);
  return <View style={styles.flex}>
    <View style={styles.activeHeader}>
      <Button variant="ghost" iconOnly compact label="Voltar para Minhas fichas" icon={ArrowLeft} onPress={onBack} />
      <Heading style={[styles.sectionTitle, styles.flex]}>{objective?.name ?? 'Fichas sem objetivo'}</Heading>
      {objective && <Button compact iconOnly icon={organizing ? Check : Ellipsis} disabled={busy}
        label={organizing ? 'Concluir organização' : 'Opções do objetivo'} onPress={() => {
          if (organizing) return setOrganizing(false);
          Alert.alert(objective.name, undefined, [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Editar nome', onPress: onRename },
            ...(plans.length > 1 ? [{ text: 'Organizar fichas', onPress: () => setOrganizing(true) }] : []),
          ]);
        }} />}
    </View>
    <ScrollView ref={objectiveScroll} style={styles.flex} contentContainerStyle={styles.libraryBody}>
      {objective && !organizing && <View style={styles.card}>
        <View style={styles.tableTitle}>
          <Copy style={[styles.strong, styles.flex]}>Sequência automática</Copy>
          <Switch style={guiding && styles.dimmed} value={!!objective.autoSequence} disabled={busy || guiding} accessibilityLabel="Sequência automática"
            onValueChange={enabled => onSequence(objective.id, enabled)} />
        </View>
        <Copy>{objective.autoSequence
          ? 'Ao finalizar um treino, a sugestão avança na ordem abaixo. Depois da última ficha, volta à primeira.'
          : 'Ative para seguir a ordem das fichas. Com a sequência desligada, o atalho repete a ficha mais recente.'}</Copy>
        {!!objective.autoSequence && next && !session && !blockedSession && <Button primary icon={Play} disabled={busy}
          label={'Iniciar · ' + next.name} onPress={() => onStart(next.id)} />}
      </View>}
      {blockedSession && <Copy>{blockedSession} O treino continua aberto.</Copy>}
      {!plans.length && !guiding && <View style={styles.card}>
        <Heading style={styles.sectionTitle}>Nenhuma ficha por aqui</Heading>
        <Copy>{objective ? 'Crie uma ficha para começar a treinar com este objetivo.' : 'Aqui ficam as fichas que você criar sem escolher um objetivo.'}</Copy>
      </View>}
      {!!plans.length && !organizing && <Copy>{objective
        ? 'Toque em uma ficha para conferir os exercícios antes de começar.'
        : destinations.length
          ? 'Abra o menu da ficha e escolha “Vincular a um objetivo” para agrupá-la com outras fichas.'
          : 'Crie um objetivo em Minhas fichas. Depois, volte aqui e escolha “Vincular a um objetivo” no menu da ficha.'}</Copy>}
      {organizing && <Copy>Use as setas para definir a sequência dos treinos.</Copy>}
      {plans.map((plan, index) => (
        <View key={plan.id} style={styles.card}>
          <View style={styles.planCardHeader}>
            <Touch accessibilityRole={organizing ? undefined : 'button'} disabled={organizing || busy}
              accessibilityHint="Abrir prévia da ficha"
              style={({ pressed }) => [styles.flex, styles.planPreviewToggle, pressed && styles.pressed]}
              onPress={() => setPanel({ mode: 'preview', plan })}>
              {!session && !organizing && next === plan && plans.length > 1 && <Copy style={styles.blue}>Sugestão de treino</Copy>}
              <Heading style={styles.sectionTitle}>{plan.name}</Heading>
              <PlanInfo plan={plan} stats={activity.find(item => item.planId === plan.id)} />
              {!organizing && <View style={styles.planMeta}>
                <Copy style={styles.blue}>Ver prévia</Copy>
                <ChevronRight size={16} color={colors.blueLight} accessible={false} />
              </View>}
            </Touch>
            {!organizing && <Button compact iconOnly icon={Ellipsis} disabled={busy}
              label={'Opções da ficha ' + plan.name} onPress={() => setPanel({ mode: 'actions', plan })} />}
          </View>
          {organizing && objective ? <View style={styles.editorFields}>
            {index > 0 && <Button compact disabled={busy} icon={ArrowUp} label="Subir"
              accessibilityLabel={'Subir ' + plan.name} onPress={() => onMove(objective.id, plan.id, -1)} />}
            {index < plans.length - 1 && <Button compact disabled={busy} icon={ArrowDown} label="Descer"
              accessibilityLabel={'Descer ' + plan.name} onPress={() => onMove(objective.id, plan.id, 1)} />}
          </View> : !session && !blockedSession && <>
            {plan === guidedPlan && <Hint scroll={objectiveScroll} detail="Toque em Iniciar treino para registrar as séries.">Ficha salva</Hint>}
            <Button tutorialTarget={plan === guidedPlan} primary icon={Play} label="Iniciar treino" disabled={busy}
            accessibilityLabel={'Iniciar ' + plan.name} onPress={() => onStart(plan.id)} /></>}
        </View>
      ))}
      {!organizing && !plans.length && <Hint scroll={objectiveScroll}
        detail={objective ? `A ficha ficará em “${objective.name}”. Nela, você vai escolher os exercícios, as séries e as repetições.` : undefined}>Toque em Criar ficha</Hint>}
      {!organizing && <Button tutorialTarget={!plans.length} icon={Plus} label="Criar ficha" primary={!plans.length} disabled={busy} onPress={() => onEdit()} />}
    </ScrollView>
    {selected && panel?.mode === 'preview' && <PlanPreview plan={selected} close={close} session={session}
      busy={busy} onStart={blockedSession ? undefined : onStart} stats={activity.find(item => item.planId === selected.id)} />}
    {selected && panel && panel.mode !== 'preview' && <LibrarySheet title={selected.name} close={close}>
      {panel.mode === 'actions' && <>
        <SheetItem icon={ClipboardList} label="Editar ficha" onPress={() => { close(); onEdit(selected); }} />
        <SheetItem icon={CopyIcon} label="Duplicar ficha"
          onPress={() => setPanel({ mode: 'copy', plan: selected })} />
        {!!destinations.length && <SheetItem icon={ArrowRight} label={objective ? 'Mover para outro objetivo' : 'Vincular a um objetivo'}
          onPress={() => setPanel({ mode: 'move', plan: selected })} />}
        {objective && <SheetItem icon={Minus} label="Remover do objetivo"
          onPress={() => setPanel({ mode: 'remove', plan: selected })} />}
        <SheetItem icon={Archive} label="Arquivar ficha" onPress={() => setPanel({ mode: 'archive', plan: selected })} />
        <SheetItem icon={Trash2} destructive label="Excluir ficha" onPress={() => setPanel({ mode: 'delete', plan: selected })} />
      </>}
      {panel.mode === 'archive' && (blockedPlanId === selected.id ? <Copy>{blockedSession}</Copy> : session?.planId === selected.id
        ? <Copy>Finalize ou descarte o treino em andamento antes de arquivar esta ficha.</Copy>
        : <>
          <Copy>Arquivar “{selected.name}”? O histórico será preservado. Você poderá restaurá-la em Fichas arquivadas.</Copy>
          <Button primary icon={Archive} label="Confirmar arquivamento" disabled={busy} onPress={() => { close(); onArchive(selected.id); }} />
        </>)}
      {panel.mode === 'delete' && <>
        <Copy>Excluir “{selected.name}” e seu rascunho? O histórico e o treino em andamento serão preservados.</Copy>
        <Button icon={Trash2} variant="destructive" label="Confirmar exclusão" onPress={() => { close(); onDelete(selected); }} />
      </>}
      {panel.mode === 'move' && <>
        <Copy>Escolha o objetivo de destino. O histórico e o treino em andamento serão preservados.</Copy>
        {destinations.map(item => <SheetItem key={item.id} icon={ArrowRight} label={item.name}
          onPress={() => { close(); onAssign(selected.id, item.id); }} />)}
      </>}
      {panel.mode === 'remove' && <>
        <Copy>A ficha ficará em Fichas sem objetivo. Seu histórico será preservado.</Copy>
        <Button label="Remover do objetivo" onPress={() => { close(); onAssign(selected.id, null); }} />
      </>}
      {panel.mode === 'copy' && <>
        <Copy>A cópia será salva e aberta para edição.</Copy>
        <Button primary label="Duplicar e editar" onPress={() => { close(); onDuplicate(selected.id); }} />
      </>}
      {panel.mode !== 'actions' && <Button variant="ghost" compact label="Voltar às opções" onPress={() => setPanel({ mode: 'actions', plan: selected })} />}
    </LibrarySheet>}
  </View>;
}

function GuideCard({ title, children }: { title: string; children: string }) {
  return <View style={[styles.card, styles.featured, { padding: space.lg, gap: space.sm }]}>
    <Heading style={styles.sectionTitle}>{title}</Heading>
    <Copy style={[type.body, { color: colors.text }]}>{children}</Copy>
  </View>;
}

function useGuideNaming() {
  const [naming, setNaming] = useState(false);
  useEffect(() => {
    if (!naming) return;
    const hide = Keyboard.addListener('keyboardDidHide', () => setNaming(false));
    return () => hide.remove();
  }, [naming]);
  return [naming, setNaming] as const;
}

function ObjectiveEditor({ dirty, objective, objectives, busy, onBack, onSave }: {
  dirty: { current: boolean }; objective?: Objective; objectives: Objective[]; busy: boolean; onBack: () => void; onSave: (name: string) => void;
}) {
  const guiding = !!useContext(Tutorial);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [naming, setNaming] = useGuideNaming();
  const [name, setName] = useState(objective?.name ?? '');
  useEffect(() => {
    dirty.current = name !== (objective?.name ?? '');
    return () => { dirty.current = false; };
  }, [name, objective, dirty]);
  const [submitted, setSubmitted] = useState(false);
  const key = objectiveKey(name);
  const duplicate = !!key && objectives.some(item => item.id !== objective?.id && objectiveKey(item.name) === key);
  const valid = !!key && !duplicate;
  const showSaveHint = guiding && valid && !naming;

  function save() {
    if (busy) return;
    if (!valid) {
      setSubmitted(true);
      return;
    }
    Keyboard.dismiss();
    onSave(name);
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.activeHeader}>
        <Button variant="ghost" iconOnly compact label="Voltar" icon={ArrowLeft} onPress={onBack} />
        <Heading style={[styles.sectionTitle, styles.flex]}>{objective ? 'Editar nome do objetivo' : 'Cadastrar objetivo'}</Heading>
      </View>
      <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={guiding ? styles.libraryBody : styles.home} keyboardShouldPersistTaps="handled">
        {objective ? <Copy>O novo nome vale para todas as fichas deste objetivo. O histórico e o treino em andamento mantêm o nome anterior.</Copy> :
          !guiding && <GuideCard title="O que você quer alcançar?">Escolha uma meta, como hipertrofia, ganho de força ou resistência. Você pode criar o objetivo agora e adicionar fichas depois.</GuideCard>}
        <View style={guiding && styles.group}>
          {guiding && !showSaveHint
            ? <Hint scroll={scroll} detail="Escreva sua meta e toque em Salvar objetivo.">Dê um nome ao objetivo</Hint>
            : <Copy style={styles.label}>Nome do objetivo</Copy>}
          <Field tutorialTarget style={[styles.input, styles.nameInput]} value={name} editable={!busy}
            placeholder={guiding ? 'Ex. Ganhar força' : undefined} placeholderTextColor={colors.muted}
            accessibilityLabel="Nome do objetivo" selectionColor={colors.blueLight}
            onFocus={guiding ? () => setNaming(true) : undefined} onBlur={() => setNaming(false)}
            onChangeText={(value) => { setName(value); setSubmitted(false); }}
            returnKeyType="done" onSubmitEditing={save} />
        </View>
        {!valid && (submitted || (guiding && duplicate)) && <Copy style={styles.error} accessibilityRole="alert">
          {duplicate ? 'Já existe um objetivo com esse nome.' : 'Informe o nome do objetivo.'}
        </Copy>}
        {showSaveHint && <Hint scroll={scroll} detail="Depois, você vai criar uma ficha para essa meta.">Toque em Salvar objetivo</Hint>}
        <Button tutorialTarget={valid} primary label="Salvar objetivo" disabled={busy} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type CircuitEditorBlock = Omit<Extract<PlanBlockDraft, { kind: 'circuit' }>, 'exercises'> & {
  exercises: (CircuitExerciseDraft & { key: number })[];
};
type EditorBlock = (Extract<PlanBlockDraft, { kind: 'exercise' }> | CircuitEditorBlock) & { key: number };

function QuickValues({ tutorialTarget, values, value, label, onChange, disabled, suffix = '' }: {
  tutorialTarget?: boolean; values: number[]; value: string; label: string; onChange: (value: string) => void; disabled: boolean; suffix?: string;
}) {
  return <View style={styles.quickValues}>
    {values.map(number => {
      const active = String(number) === value;
      return <Touch tutorialTarget={tutorialTarget} key={number} accessibilityRole="button" accessibilityState={{ selected: active, disabled }}
        accessibilityLabel={label + ', ' + number + suffix} disabled={disabled}
        onPress={() => { Keyboard.dismiss(); onChange(String(number)); }}
        style={({ pressed }) => [styles.choice, active && styles.activeRow, pressed && styles.pressed]}>
        <Copy style={[styles.numbers, active && styles.selectedLabel]}>{number}{suffix}</Copy>
      </Touch>;
    })}
  </View>;
}

function ExercisePicker({ replacing, onClose, onSelect, allowMultiple: multiple, busy }: {
  replacing?: Session['exercises'][number];
  busy?: boolean;
  onClose: () => void; onSelect: (items: LibraryExercise[]) => void; allowMultiple: boolean;
}) {
  const [historyExercise, setHistoryExercise] = useState<LibraryExercise>();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LibraryExercise[]>();
  const [recent, setRecent] = useState<number[]>([]);
  const [filter, setFilter] = useState<MuscleGroup>();
  const [selected, setSelected] = useState<LibraryExercise[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [form, setForm] = useState<{ name: string; id?: number; group?: MuscleGroup }>();
  const [createError, setCreateError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const creating = useRef(false);
  const key = exerciseNameKey(query);
  const catalog = useMemo(() => items && indexExerciseCatalog(items), [items]);
  const excluded = replacing?.libraryId;
  const named = useMemo(() => catalog && findExercises(catalog, key, excluded), [catalog, key, excluded]);
  const groups = useMemo(() => (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).filter(group => catalog?.groups.has(group)), [catalog]);
  const matches = useMemo(() => filter ? named?.filter(item => item.muscleGroup === filter) : named, [named, filter]);

  useEffect(() => {
    let current = true;
    void listLibraryExercises().then((result) => {
      if (current) setItems(result);
    }).catch(() => {
      if (current) setLoadError(true);
    });
    void listRecentLibraryExerciseIds().then((result) => {
      if (current) setRecent(result);
    }).catch(() => {});
    return () => { current = false; };
  }, [attempt]);

  function close() {
    if (creating.current || busy) return;
    if (historyExercise) setHistoryExercise(undefined);
    else if (form) {
      setForm(undefined);
      setCreateError(undefined);
    } else onClose();
  }

  function select(item: LibraryExercise) {
    if (busy) return;
    if (multiple) {
      if (guiding) Keyboard.dismiss();
      setSelected((current) => current.some(({ id }) => id === item.id)
        ? current.filter(({ id }) => id !== item.id) : [...current, item]);
      return;
    }
    Keyboard.dismiss();
    onSelect([item]);
  }

  function showExerciseOptions(item: LibraryExercise) {
    Keyboard.dismiss();
    Alert.alert(item.name, undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Histórico', onPress: () => setHistoryExercise(item) },
      { text: item.muscleGroup ? 'Editar grupo muscular' : 'Definir grupo muscular',
        onPress: () => setForm({ id: item.id, name: item.name, group: item.muscleGroup ?? undefined }) },
    ]);
  }

  async function saveExercise() {
    if (creating.current || !form || !items) return;
    const nameKey = exerciseNameKey(form.name);
    if (!nameKey) return setCreateError('Informe o nome do exercício.');
    if (form.id === undefined && items.some((item) => exerciseNameKey(item.name) === nameKey)) {
      return setCreateError('Já existe um exercício com esse nome.');
    }
    if (!form.group) return setCreateError('Selecione o grupo muscular principal.');
    creating.current = true;
    setSaving(true);
    setCreateError(undefined);
    try {
      if (form.id === undefined) {
        const item = await createLibraryExercise(form.name, form.group);
        setItems((current) => [...(current ?? []), item].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
        if (multiple) {
          setForm(undefined);
          setQuery('');
          setFilter(undefined);
        }
        select(item);
      } else {
        const item = await classifyLibraryExercise(form.id, form.group);
        setItems((current) => current?.map((entry) => entry.id === item.id ? item : entry));
        setForm(undefined);
      }
    } catch {
      setCreateError('Não foi possível salvar o exercício. Tente novamente.');
    } finally {
      creating.current = false;
      setSaving(false);
    }
  }

  const guiding = !!useContext(Tutorial);
  const showRecent = !replacing && !key && !filter;
  const recentItems = useMemo(() => showRecent ? recent.flatMap(id => catalog?.byId.get(id) ?? []) : [],
    [showRecent, recent, catalog]);
  const results = useMemo(() => {
    const shown = new Set(recentItems.map(item => item.id));
    return matches?.filter(item => !shown.has(item.id));
  }, [matches, recentItems]);
  const selectedOrder = useMemo(() => new Map(selected.map((item, index) => [item.id, index])), [selected]);
  const historyOrigin = useRef<number | undefined>(undefined);
  const historyButtons = useRef(new Map<number, ComponentRef<typeof View>>());
  function exerciseRow(item: LibraryExercise) {
    const order = selectedOrder.get(item.id);
    const checked = order !== undefined;
    return <View key={item.id} style={[styles.pickerRow, checked && styles.activeRow]}>
      <Touch tutorialTarget={multiple && (!selected.length || checked)} accessibilityRole={multiple ? 'checkbox' : 'button'}
        accessibilityLabel={replacing ? "Substituir por " + item.name : multiple ? item.name : `Adicionar ${item.name}`}
        accessibilityState={multiple ? { checked } : undefined}
        style={({ pressed }) => [styles.flex, styles.pickerSelection, pressed && styles.pressed]}
        onPress={() => select(item)}>
        <View style={styles.referenceRow}>
          {multiple && !guiding && <View style={[styles.pickIndex, checked && styles.activeRow]}><Copy style={styles.blue}>{order === undefined ? '' : order + 1}</Copy></View>}
          <Copy style={[styles.strong, styles.flex]}>{item.name}</Copy>
          {guiding && checked && <Check size={20} color={colors.blueLight} accessible={false} />}
        </View>
        {item.muscleGroup && <Copy>{MUSCLE_GROUPS[item.muscleGroup]}</Copy>}
      </Touch>
      {!guiding && <Button iconOnly compact icon={replacing ? ChartColumn : Ellipsis}
        ref={replacing ? node => {
          if (node) historyButtons.current.set(item.id, node);
          else historyButtons.current.delete(item.id);
        } : undefined}
        label={(replacing ? 'Consultar histórico de ' : 'Opções de ') + item.name}
        onPress={() => {
          Keyboard.dismiss();
          if (replacing) {
            historyOrigin.current = item.id;
            setHistoryExercise(item);
          } else showExerciseOptions(item);
        }} />}
    </View>;
  }

  const heading = useRef<ComponentRef<typeof Text>>(null);
  const libraryHeading = useRef<ComponentRef<typeof Text>>(null);
  const [shown, setShown] = useState(false);
  const closing = useContext(ClosingWorkoutPanel);
  const page = historyExercise ? 'history' : form ? 'form' : 'library';
  useTransitionFocus(shown && !closing ? () => {
    const origin = historyOrigin.current;
    return page === 'library' && origin !== undefined
      ? historyButtons.current.get(origin) ?? libraryHeading.current
      : page === 'history' ? heading.current : libraryHeading.current;
  } : null, [shown, page, !!closing]);
  const covered = !!(replacing && historyExercise);
  return <Panel animationType="slide" onRequestClose={() => { if (!guiding) close(); }} onShow={() => setShown(true)}>
    <SafeAreaView accessibilityViewIsModal style={[styles.safe, guiding && styles.darkBackdrop]}>
      {(!historyExercise || covered) && <KeyboardAvoidingView style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents={covered ? 'none' : 'auto'} accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        <View style={styles.activeHeader}>
          <Button iconOnly compact label={form ? 'Voltar à biblioteca' : replacing ? 'Cancelar substituição' : 'Voltar'} icon={ArrowLeft} onPress={close} />
          <Heading ref={libraryHeading} style={[styles.sectionTitle, styles.flex]}>
            {form ? (form.id === undefined ? 'Cadastrar exercício' : 'Definir grupo muscular')
              : replacing ? 'Substituir exercício' : 'Biblioteca de exercícios'}
          </Heading>
        </View>
        <FlatList style={styles.flex} scrollEnabled={!covered} contentContainerStyle={guiding ? styles.libraryBody : styles.home} keyboardShouldPersistTaps="handled"
          data={form ? [] : results} keyExtractor={item => String(item.id)}
          renderItem={({ item }) => exerciseRow(item)} ListHeaderComponent={<View style={styles.group}>
          {form ? <>
            {form.id === undefined ? <View>
              <Copy style={styles.label}>Nome do exercício</Copy>
              <Field style={[styles.input, styles.nameInput]} value={form.name} editable={!saving}
                accessibilityLabel="Nome do exercício" selectionColor={colors.blueLight}
                onChangeText={(name) => { setForm({ ...form, name }); setCreateError(undefined); }} />
            </View> : <Heading style={styles.sectionTitle}>{form.name}</Heading>}
            <View style={styles.group} accessibilityRole="radiogroup">
              <Copy>O grupo principal indica onde as séries deste exercício serão contadas na tela Evolução.</Copy>
              <Copy style={styles.label}>Grupo muscular principal</Copy>
              <View style={styles.editorFields}>
                {(Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((group) => (
                  <Touch key={group} accessibilityRole="radio" accessibilityState={{ checked: form.group === group }}
                    disabled={saving} style={[styles.setRow, form.group === group && styles.activeRow]}
                    onPress={() => { setForm({ ...form, group }); setCreateError(undefined); }}>
                    {form.group === group && <Check size={18} color={colors.blueLight} accessible={false} />}
                    <Copy style={form.group === group ? styles.blue : undefined}>{MUSCLE_GROUPS[group]}</Copy>
                  </Touch>
                ))}
              </View>
            </View>
            {createError && <Copy style={styles.error} accessibilityRole="alert">{createError}</Copy>}
            <Button primary busy={saving} label={saving ? 'Salvando…' : form.id === undefined ? 'Cadastrar e adicionar' : 'Salvar grupo muscular'}
              onPress={() => { void saveExercise(); }} />
          </> : <>
          {replacing && <Copy>Escolha o substituto de {replacing.name} só para este treino. As cargas serão limpas.</Copy>}
          {multiple && !selected.length && <Hint detail="Busque pelo nome ou toque em um item da lista.">Escolha um exercício</Hint>}
          {!guiding && multiple && <Copy>Toque nos exercícios na ordem do treino. Toque de novo para tirar um da seleção.</Copy>}
          <View style={styles.searchField}>
            <Search size={20} color={colors.muted} accessible={false} />
            <Field tutorialTarget={!selected.length} style={[styles.input, styles.nameInput, styles.flex]} value={query} editable={!saving}
              placeholder="Buscar exercício" placeholderTextColor={colors.muted}
              accessibilityLabel="Buscar exercício pelo nome" selectionColor={colors.blueLight}
              onChangeText={setQuery} />
          </View>
          {!guiding && !!groups.length && <ScrollView horizontal showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
            {[undefined, ...groups].map(group => <Touch key={group ?? 'all'} accessibilityRole="button"
              accessibilityState={{ selected: group === filter }}
              style={({ pressed }) => [styles.choice, group === filter && styles.activeRow, pressed && styles.pressed]}
              onPress={() => setFilter(group)}>
              <Copy style={group === filter ? styles.selectedLabel : styles.numbers}>{group ? MUSCLE_GROUPS[group] : 'Todos'}</Copy>
            </Touch>)}
          </ScrollView>}
          {loadError && <>
            <Copy style={styles.error} accessibilityRole="alert">Não foi possível abrir a biblioteca.</Copy>
            <Button tutorialTarget label="Tentar novamente" onPress={() => { setLoadError(false); setAttempt(attempt + 1); }} />
          </>}
          {!items && !loadError && <Copy>Carregando exercícios…</Copy>}
           {matches?.length === 0 && (named?.length ? <Button compact label="Buscar em todos os grupos" onPress={() => setFilter(undefined)} /> : <Copy>{replacing ? "Nenhum outro exercício encontrado." : "Nenhum exercício encontrado com este nome."}</Copy>)}
          {!replacing && items && <Button primary={!named?.length}
             label={key && named?.length === 0 ? `Cadastrar “${query.trim()}”` : 'Cadastrar novo exercício'}
            onPress={() => {
              Keyboard.dismiss();
              setForm({ name: query.trim() });
            }} />}
           {!!recentItems.length && <View style={styles.group}>
             <Heading style={styles.sectionTitle}>Exercícios recentes</Heading>
             {recentItems.map(exerciseRow)}
           </View>}
          </>}
          </View>} />
        {multiple && !form && <View style={styles.footer}>
          {!guiding && !!selected.length && <ScrollView horizontal keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}
            contentContainerStyle={styles.filters}>
            {selected.map((item, index) => <Button key={item.id} compact icon={X} label={`${index + 1}. ${item.name}`}
              accessibilityLabel={'Retirar ' + item.name + ' da seleção'} onPress={() => select(item)} />)}
          </ScrollView>}
          {!!selected.length && <Hint detail="Para trocar, toque de novo no exercício marcado.">Confirme a seleção</Hint>}
          <Button tutorialTarget={!!selected.length} primary disabled={!selected.length}
            label={`Adicionar ${selected.length} ${selected.length === 1 ? 'exercício' : 'exercícios'}`}
            onPress={() => { Keyboard.dismiss(); onSelect(selected); }} />
        </View>}
      </KeyboardAvoidingView>}
      {historyExercise && <View style={[StyleSheet.absoluteFill, styles.historyDetail]}>
        <ExerciseHistory key={historyExercise.id} exercise={historyExercise} onBack={close} headingRef={heading} />
      </View>}
    </SafeAreaView>
  </Panel>;
}

function Statistics({ data, period, busy, onPeriod, onBack, onSelect, onCalendar, onOpen }: {
  onCalendar: () => void;
  onOpen: (entry: WorkoutListReport) => void;
  data: Awaited<ReturnType<typeof loadStatistics>>;
  period: Period;
  busy: boolean;
  onPeriod: (period: Period) => void;
  onBack: () => void;
  onSelect: (exercise: LibraryExercise) => void;
}) {
  const unclassified = data.groups.find((group) => group.muscleGroup === null)?.sets ?? 0;
  const total = data.groups.reduce((sum, group) => sum + group.sets, 0);

  return <View style={styles.flex}>
    <View style={styles.activeHeader}>
      <Button variant="ghost" iconOnly compact label="Voltar para Minhas fichas" icon={ArrowLeft} onPress={onBack} />
      <Heading style={[styles.sectionTitle, styles.flex]}>Evolução</Heading>
      <Button variant="ghost" compact iconOnly icon={CalendarDays} label="Abrir calendário de treinos" onPress={onCalendar} disabled={busy} />
    </View>
    <ScrollView style={styles.flex} contentContainerStyle={styles.home}>
      <FilterPicker label="Período" options={periodOptions} value={period} onSelect={onPeriod} disabled={busy} />
      <PeriodOverview key={period} entries={data.reports} bounds={periodBounds(period)} onOpen={onOpen} />
      <View style={styles.card}>
        <Heading style={styles.sectionTitle}>Grupos musculares mais treinados</Heading>
        <Copy>Séries concluídas em treinos finalizados</Copy>
        {data.groups.map(({ muscleGroup, sets }) => muscleGroup && <View key={muscleGroup} style={styles.group}>
          <View style={styles.tableTitle}>
            <Copy style={[styles.strong, styles.flex]}>{MUSCLE_GROUPS[muscleGroup]}</Copy>
            <Copy style={styles.numbers}>{sets}</Copy>
          </View>
          <Progress done={sets} total={total} label={`Séries para ${MUSCLE_GROUPS[muscleGroup]}`}
            valueText={`${sets} de ${total} séries concluídas no período`} />
        </View>)}
        {total === 0 && <Copy>Conclua uma série e finalize o treino para vê-la aqui ou escolha outro período.</Copy>}
        {unclassified > 0 && <Copy>{unclassified === 1
          ? '1 série de exercício sem grupo muscular'
          : `${unclassified} séries de exercícios sem grupo muscular`}</Copy>}
      </View>
      <View style={styles.group}>
        <Heading style={styles.sectionTitle}>Evolução por exercício</Heading>
        <Copy>Toque em um exercício para comparar cargas e repetições das séries tradicionais ao longo do tempo.</Copy>
        {data.exercises.length === 0 && <Copy>Nenhuma série tradicional registrada neste período.</Copy>}
        {data.exercises.map((exercise) => (
          <Touch key={exercise.id} accessibilityRole="button" accessibilityLabel={`Ver evolução de ${exercise.name}`}
            disabled={busy} onPress={() => onSelect(exercise)}
            style={({ pressed }) => [styles.card, styles.objectiveCard, pressed && styles.pressed]}>
            <View style={styles.flex}>
              <Copy style={styles.strong}>{exercise.name}</Copy>
              {exercise.muscleGroup && <Copy>{MUSCLE_GROUPS[exercise.muscleGroup]}</Copy>}
            </View>
            <ChevronRight size={20} color={colors.muted} accessible={false} />
          </Touch>
        ))}
      </View>
    </ScrollView>
  </View>;
}

function ExerciseHistory({ exercise, onBack, backLabel = 'Voltar à biblioteca', initialPeriod = 'all', headingRef }: {
  exercise: LibraryExercise;
  onBack: () => void;
  backLabel?: string;
  initialPeriod?: Period;
  headingRef?: Ref<ComponentRef<typeof Text>>;
}) {
  const [period, setPeriod] = useState(initialPeriod);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof listExerciseHistory>>>();
  const { entries, record } = history ?? {};
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sections = useMemo(() => [
    { key: 'notes', title: history?.notes.length ? 'Observações' : '', data: history?.notes ?? [] },
    { key: 'sessions', title: '', data: history?.entries ?? [] },
  ], [history]);
  type Row = NonNullable<typeof history>['notes'][number] | NonNullable<typeof history>['entries'][number];

  useEffect(() => {
    const request = new AbortController();
    void listExerciseHistory(exercise.id, periodBounds(period), true, request.signal).then((result) => {
      if (!request.signal.aborted) setHistory(result);
    }).catch(() => {
      if (!request.signal.aborted) setLoadError(true);
    });
    return () => request.abort();
  }, [exercise.id, attempt, period]);

  return <View style={styles.flex}>
    <View style={styles.activeHeader}>
      <Button iconOnly compact label={backLabel} icon={ArrowLeft} onPress={onBack} />
      <Heading ref={headingRef} style={styles.sectionTitle}>Histórico</Heading>
    </View>
    <SectionList<Row> style={styles.flex} contentContainerStyle={styles.home}
      sections={sections} stickySectionHeadersEnabled={false}
      keyExtractor={item => 'sets' in item ? String(item.id) : item.id + ':' + item.exerciseId}
      renderSectionHeader={({ section }) => section.title ? <Heading style={styles.sectionTitle}>{section.title}</Heading> : null}
      ListHeaderComponent={<View style={styles.group}>
        <Heading style={styles.sectionTitle}>{exercise.name}</Heading>
        <FilterPicker label="Período" options={periodOptions} value={period} onSelect={(value) => {
          if (value === period) return;
          setHistory(undefined);
          setLoadError(false);
          setPeriod(value);
        }} />
        {loadError && <>
          <Copy style={styles.error} accessibilityRole="alert">Não foi possível abrir o histórico.</Copy>
          <Button label="Tentar novamente" onPress={() => { setLoadError(false); setAttempt(attempt + 1); }} />
        </>}
        {!entries && !loadError && <Copy>Carregando histórico…</Copy>}
        {entries?.length === 0 && <Copy>Nenhuma série tradicional concluída em treinos finalizados neste período.</Copy>}
        {record && <View style={styles.card}>
          <Heading style={styles.sectionTitle}>{period === 'all' ? 'Recorde de carga' : 'Maior carga no período'}</Heading>
          <Copy>{formatSet(record)}</Copy>
          <Copy>{formatDate(record.endedAt)}</Copy>
        </View>}
        {!!entries?.length && <ExerciseHistoryChart entries={entries} formatDate={formatDate} />}
      </View>}
      renderItem={({ item }) => 'sets' in item ? <View style={styles.card}>
        <Heading style={styles.sectionTitle}>{item.name}</Heading>
        <Copy>{formatDate(item.endedAt)}</Copy>
        {item.sets.map(set => <Copy key={set.id}>Série {set.number} · {formatSet(set)}</Copy>)}
      </View> : <View style={styles.card}>
        <Copy style={styles.strong}>{item.name} · {formatDate(item.endedAt)}</Copy>
        <ExerciseNote text={item.note} />
      </View>}
    />
  </View>;
}

type ExerciseSelection = { libraryId: number; name: string };

const EditorBlockHeader = memo(function EditorBlockHeader({ block, title, index, open, busy, toggle }: {
  block: EditorBlock; title: string; index: number; open: boolean; busy: boolean; toggle: (key?: number) => void;
}) {
  const summary = open ? undefined : block.kind === 'exercise' ? exerciseSummary(block.exercise)
    : [block.rounds + ' voltas', block.exercises.length + ' estações', (block.rest || DEFAULT_REST_SECONDS) + ' s'].join(' · ');
  return <Touch accessibilityRole="button" accessibilityState={{ expanded: open }}
    style={({ pressed }) => [styles.tableTitle, styles.planPreviewToggle, pressed && styles.pressed]}
    disabled={busy} onPress={() => toggle(open ? undefined : block.key)}>
    <View style={[styles.flex, styles.preview]}>
      <Heading style={styles.sectionTitle}>{index + 1}. {title}</Heading>
      {!open && <Copy>{summary}</Copy>}
      {!open && block.kind === 'circuit' && <Copy numberOfLines={2}>{block.exercises.map(item => item.name).join(' · ')}</Copy>}
    </View>
    <ChevronDown color={colors.blueLight} size={22} accessible={false}
      style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
  </Touch>;
});

function PlanEditor({ plans, activity, plan, initialObjective, initialDraft, objectives, busy: externalBusy, recovering, onBack, onSaveDraft, onDiscardDraft, onSave }: {
  plans: Plan[]; activity: PlanActivity[]; plan?: Plan; initialObjective?: string; initialDraft?: PlanDraft; recovering: boolean; objectives: string[]; busy: boolean;
  onBack: () => void; onSaveDraft: (draft: PlanDraft) => Promise<void>; onDiscardDraft: () => void; onSave: (draft: PlanDraft) => void;
}) {
  const guiding = !!useContext(Tutorial);
  const [naming, setNaming] = useGuideNaming();
  const [name, setName] = useState(initialDraft?.name ?? plan?.name ?? '');
  const [objective, setObjective] = useState(initialDraft?.objective ?? plan?.objective ?? initialObjective ?? '');
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => {
    if (initialDraft) return initialDraft.blocks.map((block, key) => block.kind === 'exercise' ? { ...block, key } :
      { ...block, key, exercises: block.exercises.map((exercise, position) => ({ ...exercise, key: position })) });
    if (!plan) return [];
    const initial: EditorBlock[] = [];
    for (const exercise of plan.exercises) {
      const circuit = circuitFor(plan.circuits, exercise.position);
      if (circuit) {
        if (exercise.position === circuit.position) {
          initial.push({
            key: exercise.position, kind: 'circuit', rounds: String(circuit.rounds), rest: String(circuit.rest),
            exercises: plan.exercises.slice(circuit.position, circuit.position + circuit.size).map((item) => ({
              key: item.position, id: item.id, libraryId: item.libraryId, name: item.name, guidance: item.guidance ?? '',
              kg: formatKg(item.sets[0].grams), reps: String(item.sets[0].reps),
            })),
          });
        }
        continue;
      }
      initial.push({
        key: exercise.position, kind: 'exercise', exercise: {
          id: exercise.id, libraryId: exercise.libraryId, name: exercise.name, guidance: exercise.guidance ?? '',
          ...exerciseSettings(exercise),
        },
      });
    }
    return initial;
  });
  const nextKey = useRef(blocks.reduce((next, block) => Math.max(next, block.key + 1,
    block.kind === 'circuit' ? Math.max(0, ...block.exercises.map(item => item.key + 1)) : 0), 0));
  const previous = useMemo(() => previousSettings(plans, activity), [plans, activity]);
  const [expanded, setExpanded] = useState<number>();
  const [ordering, setOrdering] = useState<'all' | number>();
  const removalDelay = useActionTimeout(8000);
  const [removed, setRemoved] = useState<{ name: string; exerciseKey?: number; restore: (rows: EditorBlock[]) => EditorBlock[] }>();
  useEffect(() => {
    if (!removed) return;
    const timeout = setTimeout(() => setRemoved(undefined), removalDelay);
    return () => clearTimeout(timeout);
  }, [removed, removalDelay]);
  const [error, setError] = useState<NonNullable<ReturnType<typeof planValidationIssue>>>();
  const [guideStep, setGuideStep] = useState<'sets' | 'reps' | 'save'>(blocks.length ? 'save' : 'sets');
  const editorScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const guideSettings = useGuideAnchor(guiding && !naming && guideStep === 'save' ? editorScroll : undefined);
  const scrollTarget = useRef<number | undefined>(undefined);
  const showBlock = useCallback((key?: number) => {
    Keyboard.dismiss();
    scrollTarget.current = key;
    setExpanded(key);
  }, []);
  function revealBlock(key: number, y: number) {
    if (guiding || scrollTarget.current !== key) return;
    scrollTarget.current = undefined;
    editorScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: false });
  }
  const invalidField = useRef<ComponentRef<typeof TextInput>>(null);
  const invalidSection = useRef<ComponentRef<typeof View>>(null);
  const [picker, setPicker] = useState<{ accept: (items: LibraryExercise[]) => void; allowMultiple: boolean }>();
  const [customizing, setCustomizing] = useState<Record<number, boolean>>({});
  const [methodKey, setMethodKey] = useState<number>();
  const [creatingObjective, setCreatingObjective] = useState(false);
  const [draftStatus, setDraftStatus] = useState<'saving' | 'saved' | 'error'>();
  const [settling, setSettling] = useState(false);
  const settlingRef = useRef(false);
  const busy = externalBusy || settling;
  const draft = useMemo(() => ({ name, objective, blocks }), [name, objective, blocks]);
  const queuedDraft = useRef(draft);
  const [draftWrites] = useState(() => new DraftWrites());
  const uncertain = useRef<{ draft: PlanDraft; verify: () => Promise<void> }>(undefined);

  function persistDraft() {
    queuedDraft.current = draft;
    setDraftStatus('saving');
    const write = draftWrites.submit(async () => {
      let verifying = uncertain.current?.draft;
      try {
        if (uncertain.current) {
          await uncertain.current.verify();
          uncertain.current = undefined;
          if (verifying === draft) return;
        }
        verifying = draft;
        await onSaveDraft(draft);
      } catch (error) {
        uncertain.current = error instanceof UnconfirmedWrite && verifying
          ? { draft: verifying, verify: error.verify } : undefined;
        throw error;
      }
    });
    void write.then(saved => {
      if (queuedDraft.current === draft) setDraftStatus(saved ? 'saved' : 'error');
    });
    return write;
  }

  useEffect(() => {
    if (!busy && draft !== queuedDraft.current) void persistDraft();
  }, [draft, busy]);

  useEffect(() => {
    if (!error) return;
    const field = invalidField.current;
    const target = field ?? invalidSection.current;
    const content = editorScroll.current?.getInnerViewRef();
    if (content) {
      target?.measureLayout(content, (_x, y) => {
        editorScroll.current?.scrollTo({ y: Math.max(0, y - 24), animated: false });
        field?.focus();
      }, () => field?.focus());
    } else field?.focus();
  }, [error]);

  function editorInput(field: string, nameInput = false) {
    return {
      ref: error?.field === field ? invalidField : undefined,
      selectTextOnFocus: !nameInput,
      accessibilityHint: error?.field === field ? error.message : undefined,
      style: [styles.input, nameInput && styles.nameInput, error?.field === field && styles.invalidInput],
    };
  }

  function fieldError(field: string) {
    return error?.field === field && <Copy style={styles.error} accessibilityRole="alert">{error.message}</Copy>;
  }

  function leave() {
    if (recovering) return onBack();
    if (busy || settlingRef.current || picker) return;
    Keyboard.dismiss();
    if (draft !== queuedDraft.current) void persistDraft();
    afterDrafts(saved => {
      if (saved) onBack();
      else confirmLeave(onBack);
    });
  }

  function afterDrafts(action: (saved: boolean) => void) {
    if (settlingRef.current) return;
    settlingRef.current = true;
    setSettling(true);
    void draftWrites.wait().then(saved => {
      settlingRef.current = false;
      setSettling(false);
      action(saved);
    });
  }

  function discard() {
    Keyboard.dismiss();
    Alert.alert('Descartar rascunho?', 'As alterações desta edição serão descartadas.', [
      { text: 'Continuar editando', style: 'cancel' },
      { text: 'Descartar', style: 'destructive', onPress: () => afterDrafts(onDiscardDraft) },
    ]);
  }

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!guiding) leave();
      return true;
    });
    return () => back.remove();
  });

  function pickExercise(accept: (items: ExerciseSelection[]) => void, allowMultiple = false) {
    if (busy) return;
    Keyboard.dismiss();
    setPicker({ allowMultiple, accept: (items) => {
      accept(items.map(({ id, name }) => ({ libraryId: id, name })));
      setPicker(undefined);
      setError(undefined);
    } });
  }

  function edit(key: number, patch: Partial<ExerciseDraft> | ((exercise: ExerciseDraft) => Partial<ExerciseDraft>)) {
    if (busy) return;
    if (removed?.exerciseKey === key) setRemoved(undefined);
    setBlocks((rows) => rows.map((row) => row.key === key && row.kind === 'exercise'
      ? { ...row, exercise: { ...row.exercise, ...(typeof patch === 'function' ? patch(row.exercise) : patch) } } : row));
    setError(undefined);
  }

  function replicateSet(key: number, index: number) {
    edit(key, (exercise) => {
      const count = Number(exercise.count);
      if (index >= count || count >= 100) return {};
      const sets = Array.from({ length: Math.max(exercise.sets.length, index + 1) },
        (_, position) => plannedSet(exercise, position));
      sets.splice(index + 1, 0, { ...sets[index] });
      return { sets, count: String(count + 1) };
    });
  }

  function removeSetting(exercise: ExerciseDraft & { key: number }, label: string, patch: Partial<ExerciseDraft>) {
    if (busy) return;
    Keyboard.dismiss();
    const { key, ...before } = exercise;
    edit(key, patch);
    // A subsequent edit to this exercise expires the snapshot. Other blocks stay editable.
    setRemoved({ name: label + ' · ' + exercise.name, exerciseKey: key,
      restore: rows => rows.map(row => row.key === key && row.kind === 'exercise' ? { ...row, exercise: before } : row) });
  }

  function removePlannedSet(exercise: ExerciseDraft & { key: number }, index: number) {
    const count = Number(exercise.count);
    if (count <= 1 || index >= count) return;
    const sets = Array.from({ length: count }, (_, position) => plannedSet(exercise, position));
    sets.splice(index, 1);
    removeSetting(exercise, 'Série ' + (index + 1), { sets, count: String(sets.length) });
  }

  function editCircuit(key: number, patch: Partial<CircuitEditorBlock>) {
    if (busy) return;
    setBlocks((rows) => rows.map((row) => row.key === key && row.kind === 'circuit' ? { ...row, ...patch } : row));
    setError(undefined);
  }

  function save() {
    if (busy) return;
    const validation = creatingObjective && !objective.trim() && name.trim()
      ? { field: 'objective', message: 'Informe o nome do novo objetivo.' } : planValidationIssue(draft);
    if (validation) {
      const [index, section] = validation.field.split('.');
      const block = blocks[Number(index)];
      scrollTarget.current = undefined;
      if (block) setExpanded(block.key);
      if (block?.kind === 'exercise') {
        if (section === 'set') setCustomizing((current) => ({ ...current, [block.key]: true }));
        if (section === 'method' || section === 'tempo' || section === 'drop' || section === 'pause' || section === 'blocks') {
          setMethodKey(block.key);
        }
      }
      setError(validation);
      return;
    }
    Keyboard.dismiss();
    afterDrafts(() => onSave(draft));
  }

  const orderedCircuit = blocks.find((block): block is EditorBlock & CircuitEditorBlock =>
    block.kind === 'circuit' && block.key === ordering);
  const orderItems = ordering === 'all' ? blocks.map(block => ({
    key: block.key, name: block.kind === 'exercise' ? block.exercise.name : 'Circuito · ' + block.exercises.map(item => item.name).join(', '),
  })) : orderedCircuit?.exercises;
  let circuitNumber = 0;
  const objectiveNames = objective && !objectives.some((item) => objectiveKey(item) === objectiveKey(objective))
    ? [...objectives, objective] : objectives;
  const selectedObjective = creatingObjective ? -1
    : objectiveNames.findIndex((item) => objectiveKey(item) === objectiveKey(objective));
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.activeHeader}>
        <Button variant="ghost" iconOnly compact label="Voltar" icon={ArrowLeft} onPress={leave} />
        <Heading style={[styles.sectionTitle, styles.flex]}>{plan ? 'Editar ficha' : 'Criar ficha'}</Heading>
        {(initialDraft || draftStatus) && <Button compact variant="danger" iconOnly icon={Trash2} label="Descartar rascunho"
          disabled={busy} onPress={discard} />}
      </View>
      {orderItems && <ReorderList items={orderItems} title={orderedCircuit ? 'Organizar estações' : 'Organizar ficha'}
        onClose={() => setOrdering(undefined)}
        onMove={(from, to) => {
          if (orderedCircuit) editCircuit(orderedCircuit.key, { exercises: moveItem(orderedCircuit.exercises, from, to) });
          else setBlocks(current => moveItem(current, from, to));
          setError(undefined);
        }} />}
      {picker && <ExercisePicker onClose={() => setPicker(undefined)} onSelect={picker.accept}
        allowMultiple={picker.allowMultiple} />}
      <ScrollView ref={editorScroll} style={styles.flex} contentContainerStyle={styles.libraryBody} keyboardShouldPersistTaps="handled">
        {!guiding && !plan && !blocks.length && <GuideCard title="Monte seu treino">Dê um nome à ficha, como “Treino A – Pernas”. Depois, adicione os exercícios na ordem em que vai fazer e defina as séries e repetições.</GuideCard>}
        {plan && <Copy>As mudanças valem para os próximos treinos. O treino em andamento e o histórico ficam como estavam.</Copy>}
        {initialDraft && <Copy accessibilityRole="alert">Rascunho recuperado</Copy>}
        <View style={guiding && styles.group}>
          {(!name.trim() || naming) && <Hint scroll={editorScroll} detail="Depois de digitar, feche o teclado.">Digite um nome para a ficha</Hint>}
          {(!guiding || (!!name.trim() && !naming)) && <Copy style={styles.label}>Nome da ficha</Copy>}
          <Field tutorialTarget {...editorInput('name', true)} value={name} editable={!busy}
            placeholder={guiding ? 'Ex. Treino A' : undefined} placeholderTextColor={colors.muted}
            onFocus={guiding ? () => setNaming(true) : undefined} onBlur={() => setNaming(false)}
            returnKeyType="done" accessibilityLabel="Nome da ficha" selectionColor={colors.blueLight}
            onChangeText={(value) => { setName(value); setError(undefined); }} />
          {fieldError('name')}
        </View>
        <View style={styles.group}>
          <FilterPicker label="Objetivo da ficha" disabled={busy}
            value={selectedObjective < 0 && !creatingObjective ? undefined : selectedObjective}
            options={[
              { value: undefined, label: 'Sem objetivo' },
              ...objectiveNames.map((label, value) => ({ value, label })),
              { value: -1, label: 'Criar objetivo' },
            ]}
            onSelect={(value) => {
              setCreatingObjective(value === -1);
              setObjective(value === undefined || value === -1 ? '' : objectiveNames[value]);
              setError(undefined);
            }} />
          {creatingObjective ? <Copy>Use uma meta como “Hipertrofia” para reunir fichas diferentes, como Treino A e Treino B.</Copy>
            : !objective && <Copy>Você pode escolher um objetivo depois. A ficha ficará em “Fichas sem objetivo”.</Copy>}
          {creatingObjective && <View>
            <Copy style={styles.label}>Nome do novo objetivo</Copy>
            <Field autoFocus {...editorInput('objective', true)} value={objective} editable={!busy}
              accessibilityLabel="Nome do novo objetivo" selectionColor={colors.blueLight}
              onChangeText={(value) => { setObjective(value); setError(undefined); }} />
            {fieldError('objective')}
          </View>}
        </View>
        <View style={styles.tableTitle}>
          <Heading style={[styles.flex, styles.sectionTitle]}>Exercícios</Heading>
          {blocks.length > 1 && <Button compact label="Organizar" icon={GripVertical} disabled={busy}
            onPress={() => { Keyboard.dismiss(); setOrdering('all'); }} />}
        </View>
        {blocks.map((block, index) => {
          const label = block.kind === 'circuit' ? `Circuito ${++circuitNumber}` : `Exercício ${index + 1}`;
          const open = expanded === block.key;
          const title = block.kind === 'exercise' ? block.exercise.name : label;
          const header = <EditorBlockHeader block={block} title={title} index={index} open={open} busy={busy} toggle={showBlock} />;
          const card = {
            style: [styles.card, open && styles.openCard, guiding && styles.darkBackdrop],
            onLayout: (event: LayoutChangeEvent) => revealBlock(block.key, event.nativeEvent.layout.y),
          };
          if (!open) return <View key={block.key} {...card}>{header}</View>;
          const remove = <View style={styles.tableTitle}>
            <Button compact variant="danger" iconOnly icon={Trash2} label={'Remover ' + title} disabled={busy} onPress={() => {
              Keyboard.dismiss();
              setRemoved({ name: title, restore: rows => [...rows.slice(0, index), block, ...rows.slice(index)] });
              setBlocks(rows => rows.filter(row => row.key !== block.key));
              setExpanded(undefined);
              setError(undefined);
            }} />
            <Button compact label="Concluir" icon={Check} disabled={busy}
              onPress={() => { Keyboard.dismiss(); setExpanded(undefined); }} />
          </View>;
          if (block.kind === 'circuit') return <View key={block.key} {...card}>
            <Reveal style={styles.group}>
            {header}
            <View style={styles.editorFields}>
              <View style={styles.field}>
                <Copy style={styles.label}>Voltas</Copy>
                <Field {...editorInput(`${index}.rounds`)} value={block.rounds} editable={!busy} keyboardType="number-pad"
                  accessibilityLabel={`Voltas do ${label}`} selectionColor={colors.blueLight}
                  onChangeText={(rounds) => editCircuit(block.key, { rounds })} />
                {fieldError(`${index}.rounds`)}
              </View>
              <View style={styles.field}>
                <Copy style={styles.label}>Descanso entre voltas (s)</Copy>
                <Field tutorialTarget={guideStep === 'save'} {...editorInput(`${index}.rest`)} value={block.rest} editable={!busy} keyboardType="number-pad"
                  accessibilityLabel={`Descanso entre voltas do ${label}, em segundos`} selectionColor={colors.blueLight}
                  placeholder={String(DEFAULT_REST_SECONDS)} placeholderTextColor={colors.muted}
                  onChangeText={(rest) => editCircuit(block.key, { rest })} />
                {fieldError(`${index}.rest`)}
              </View>
            </View>
            <QuickValues label="Descanso entre voltas" suffix=" s" values={[30, 45, 60, 90, 120]}
              value={block.rest || String(DEFAULT_REST_SECONDS)} disabled={busy} onChange={rest => editCircuit(block.key, { rest })} />
            <Copy>Uma volta inclui todos os exercícios do circuito. Entre voltas, deixe o descanso em branco para usar {DEFAULT_REST_SECONDS} s ou digite 0 para pular.</Copy>
            {block.exercises.length > 1 && <Button compact label="Organizar estações" icon={GripVertical}
              onPress={() => { Keyboard.dismiss(); setOrdering(block.key); }} />}
            {block.exercises.map((item, position) => {
              const itemLabel = `Exercício ${position + 1} do ${label}`;
              const editItem = (patch: Partial<CircuitExerciseDraft>) => {
                editCircuit(block.key, { exercises: block.exercises.map((row) => row.key === item.key ? { ...row, ...patch } : row) });
              };
              return <View key={item.key} style={styles.group}>
                <View style={styles.tableTitle}>
                  <Copy style={styles.strong}>Exercício {position + 1}</Copy>
                </View>
                <Copy style={styles.strong}>{item.name}</Copy>
                <GuidanceField value={item.guidance} busy={busy} onChange={guidance => editItem({ guidance })} />
                <Button compact label={`Trocar exercício ${position + 1} do circuito`}
                  onPress={() => pickExercise(([selection]) => editItem(selection))} />
                <View style={styles.editorFields}>
                  <View style={styles.field}>
                    <Copy style={styles.label}>Kg (opcional)</Copy>
                    <Field {...editorInput(`${index}.circuit.${position}.kg`)} value={item.kg} editable={!busy} keyboardType="decimal-pad"
                      accessibilityLabel={`Carga do ${itemLabel}`} selectionColor={colors.blueLight}
                      onChangeText={(kg) => editItem({ kg })} />
                    {fieldError(`${index}.circuit.${position}.kg`)}
                  </View>
                  <View style={styles.field}>
                    <Copy style={styles.label}>Repetições por volta</Copy>
                    <Field {...editorInput(`${index}.circuit.${position}.reps`)} value={item.reps} editable={!busy} keyboardType="number-pad"
                      accessibilityLabel={`Repetições do ${itemLabel}`} maxLength={9} selectionColor={colors.blueLight}
                      onChangeText={(reps) => editItem({ reps })} />
                    {fieldError(`${index}.circuit.${position}.reps`)}
                  </View>
                </View>
                <Button variant="danger" compact label={`Remover exercício ${position + 1} do circuito`}
                  onPress={() => {
                    Keyboard.dismiss();
                    setRemoved({ name: item.name, restore: rows => rows.map(row =>
                      row.kind === 'circuit' && row.key === block.key
                        ? { ...row, exercises: [...row.exercises.slice(0, position), item, ...row.exercises.slice(position)] } : row) });
                    editCircuit(block.key, { exercises: block.exercises.filter(row => row.key !== item.key) });
                  }} />
              </View>;
            })}
            <View collapsable={false} ref={error?.field === `${index}.add` ? invalidSection : undefined}>
              {fieldError(`${index}.add`)}
              <Button variant="outline" compact icon={Plus} label="Adicionar exercício ao circuito" onPress={() => pickExercise((selection) => {
                const items = selection.map((item) => ({ ...item, key: nextKey.current++, kg: '', reps: '10' }));
                editCircuit(block.key, { exercises: [...block.exercises, ...items] });
              }, true)} />
            </View>
            {remove}
            </Reveal>
          </View>;
          const exercise = { ...block.exercise, key: block.key };
          const count = Number(exercise.count);
          const setCount = Number.isInteger(count) && count >= 1 && count <= 100 ? count : 0;
          const first = plannedSet(exercise, 0);
          const sets = Array.from({ length: setCount }, (_, position) => plannedSet(exercise, position));
          const variedKg = sets.some(({ kg }) => kg !== first.kg);
          const variedReps = sets.some(({ reps }) => reps !== first.reps);
          const varied = variedKg || variedReps;
          const perSet = customizing[exercise.key] ?? false;
          const method = exercise.drops.length ? 'Drop set' : exercise.restPause ? 'Rest-pause' : exercise.tempo ? 'Super slow' : undefined;
          function applyToSets(patch: Partial<SetInput>) {
            const length = Math.max(setCount, exercise.sets.length, 1);
            edit(exercise.key, { sets: Array.from({ length }, (_, position) => ({
              ...plannedSet(exercise, position), ...patch,
            })) });
          }
          const prior = !exercise.id && previous.get(exercise.libraryId);
          const pristine = exercise.count === '1' && exercise.sets.length === 1 && !first.kg && first.reps === '10'
            && exercise.rest === String(DEFAULT_REST_SECONDS) && !method;
          const guideSets = guiding && !naming && guideStep === 'sets';
          const guideReps = guiding && !naming && guideStep === 'reps';
          const guideLoad = guiding && !naming && guideStep === 'save';
          const changeCount = (value: string) => edit(exercise.key, resizeSets(exercise, value));
          return <View key={exercise.key} {...card}>
            <Reveal style={styles.group}>
            {header}
            <GuidanceField value={exercise.guidance} busy={busy} onChange={guidance => edit(exercise.key, { guidance })} />
            {pristine && prior && <View style={styles.group}>
              <Copy>Configuração de {prior.source}</Copy>
              <Copy style={styles.strong}>{exerciseSummary({ ...exercise, ...prior.settings })}</Copy>
              <Button compact label="Usar configuração anterior" disabled={busy}
                onPress={() => edit(exercise.key, prior.settings)} />
            </View>}
            {guideSets && <Hint scroll={editorScroll} detail="Escolha um atalho ou digite e confirme. Com 2 ou mais, você testa o descanso.">Quantas séries?</Hint>}
            <View style={guideSets && styles.guideOptions}>
              <View style={styles.tableTitle}>
                <Copy tutorialTarget={guideSets} style={[styles.flex, styles.strong]}>Séries</Copy>
                <View style={styles.smallInput}>
                  <Field tutorialTarget={guideSets} {...editorInput(`${index}.count`)} value={exercise.count} editable={!busy} keyboardType="number-pad"
                    accessibilityLabel={`Quantidade de séries do exercício ${index + 1}`} maxLength={3}
                    onChangeText={changeCount} />
                </View>
              </View>
              {fieldError(`${index}.count`)}
              <QuickValues tutorialTarget={guideSets} label="Séries" values={[2, 3, 4, 5]} value={exercise.count}
                onChange={value => { changeCount(value); if (guideSets) setGuideStep('reps'); }} disabled={busy} />
              {guideSets && <Button tutorialTarget compact primary label="Confirmar séries"
                disabled={busy || !/^\d{1,3}$/.test(exercise.count) || !setCount}
                onPress={() => { Keyboard.dismiss(); setGuideStep('reps'); }} />}
            </View>
            {guideReps && <Hint scroll={editorScroll} detail="Escolha um atalho ou digite a meta e confirme.">Quantas repetições por série?</Hint>}
            {!perSet && <>
              <View style={guideReps && styles.guideOptions}>
                <View style={styles.tableTitle}>
                  <Copy tutorialTarget={guideReps} style={[styles.flex, styles.strong]}>{variedReps ? 'Repetições de todas as séries' : 'Repetições'}</Copy>
                  <Field tutorialTarget={guideReps} style={[styles.input, styles.smallInput]} value={variedReps ? '' : first.reps}
                    placeholder={variedReps ? 'Variável' : undefined} placeholderTextColor={colors.muted}
                    editable={!busy} keyboardType="number-pad" maxLength={9} selectTextOnFocus
                    accessibilityLabel={`Repetições de todas as séries do exercício ${index + 1}`}
                    onChangeText={reps => applyToSets({ reps })} />
                </View>
                {!variedReps && <QuickValues tutorialTarget={guideReps} label="Repetições" values={[6, 8, 10, 12, 15]} value={first.reps}
                  onChange={reps => { applyToSets({ reps }); if (guideReps) setGuideStep('save'); }} disabled={busy} />}
                {guideReps && <Button tutorialTarget compact primary label="Confirmar repetições"
                  disabled={busy || !!validateSet('', first.reps)}
                  onPress={() => { Keyboard.dismiss(); setGuideStep('save'); }} />}
              </View>
              <View ref={guideSettings} collapsable={false} style={styles.tableTitle}>
                <Copy tutorialTarget={guideLoad} style={[styles.flex, styles.strong]}>{variedKg ? 'Carga de todas as séries (kg)' : 'Carga (kg, opcional)'}</Copy>
                <Field tutorialTarget={guideLoad} style={[styles.input, styles.smallInput]} value={variedKg ? '' : first.kg}
                  placeholder={variedKg ? 'Variável' : '—'} placeholderTextColor={colors.muted}
                  editable={!busy} keyboardType="decimal-pad" selectTextOnFocus
                  accessibilityLabel={`Carga de todas as séries do exercício ${index + 1}`}
                  onChangeText={kg => applyToSets({ kg })} />
              </View>
            </>}
            <View>
              <View style={styles.tableTitle}>
                <Copy tutorialTarget={guideLoad} style={[styles.flex, styles.strong]}>Descanso (s)</Copy>
                <View style={styles.smallInput}>
                  <Field tutorialTarget={guideLoad} {...editorInput(`${index}.rest`)} value={exercise.rest} editable={!busy}
                    keyboardType="number-pad"
                    accessibilityLabel={`Descanso em segundos do exercício ${index + 1}`}
                    accessibilityHint="Use zero para pular o descanso" selectionColor={colors.blueLight}
                    onChangeText={rest => edit(exercise.key, { rest })} />
                </View>
              </View>
              {fieldError(`${index}.rest`)}
              <QuickValues tutorialTarget={guideLoad} label="Descanso" suffix=" s" values={[30, 45, 60, 90, 120]} value={exercise.rest}
                onChange={rest => edit(exercise.key, { rest })} disabled={busy} />
            </View>
            <Button expanded={perSet} compact label={perSet ? 'Recolher séries' : varied ? 'Ver valores por série' : 'Personalizar por série'}
              onPress={() => setCustomizing((current) => ({ ...current, [exercise.key]: !perSet }))} />
            {perSet && sets.map((values, setIndex) => {
              const setLabel = `série ${setIndex + 1} do exercício ${index + 1}`;
              function editValues(patch: Partial<SetInput>) {
                setCustomizing((current) => ({ ...current, [exercise.key]: true }));
                const sets = Array.from({ length: Math.max(exercise.sets.length, setIndex + 1) },
                  (_, i) => i === setIndex ? { ...values, ...patch } : plannedSet(exercise, i));
                edit(exercise.key, { sets });
              }
              return <View key={setIndex} style={styles.group}>
                <View style={styles.tableTitle}>
                  <Copy>Série {setIndex + 1}</Copy>
                  <View style={styles.arrows}>
                    {setCount < 100 && <Button compact iconOnly icon={CopyIcon} label={`Replicar ${setLabel}`}
                      onPress={() => replicateSet(exercise.key, setIndex)} />}
                    {setCount > 1 && <Button compact variant="danger" iconOnly icon={Trash2} label={`Remover ${setLabel}`}
                      onPress={() => removePlannedSet(exercise, setIndex)} />}
                  </View>
                </View>
                <View style={styles.editorFields}>
                  <View style={styles.field}>
                    <Copy style={styles.label}>Kg (opcional)</Copy>
                    <Field {...editorInput(`${index}.set.${setIndex}.kg`)} value={values.kg} editable={!busy} keyboardType="decimal-pad"
                      accessibilityLabel={`Carga da ${setLabel}`} selectionColor={colors.blueLight}
                      onChangeText={(kg) => editValues({ kg })} />
                    {fieldError(`${index}.set.${setIndex}.kg`)}
                  </View>
                  <View style={styles.field}>
                    <Copy style={styles.label}>Repetições</Copy>
                    <Field {...editorInput(`${index}.set.${setIndex}.reps`)} value={values.reps} editable={!busy} keyboardType="number-pad"
                      accessibilityLabel={`Repetições da ${setLabel}`} maxLength={9} selectionColor={colors.blueLight}
                      onChangeText={(reps) => editValues({ reps })} />
                    {fieldError(`${index}.set.${setIndex}.reps`)}
                  </View>
                </View>
              </View>;
            })}
            <View collapsable={false} ref={error?.field === `${index}.method` ? invalidSection : undefined}>
              {fieldError(`${index}.method`)}
              <Button expanded={methodKey === exercise.key} compact label={methodKey === exercise.key ? 'Recolher métodos' : method ? `Última série · ${method}` : 'Métodos avançados'}
                onPress={() => setMethodKey(methodKey === exercise.key ? undefined : exercise.key)} />
            </View>
            {methodKey === exercise.key && <>
            {!method && <View style={styles.group}>
              <Copy>Na última série, o drop set usa reduções de carga, o rest-pause usa blocos com pausas curtas e o super slow orienta a velocidade do movimento.</Copy>
              <Button compact label="Drop set" onPress={() => edit(exercise.key, {
                drops: [{ kg: '', reps: plannedSet(exercise, setCount - 1).reps }],
              })} />
              <Button compact label="Rest-pause" onPress={() => edit(exercise.key, {
                restPause: { seconds: '20', blocks: '2' },
              })} />
              <Button compact label="Super slow" onPress={() => edit(exercise.key, {
                tempo: { descent: '4', bottomPause: '0', ascent: '4', topPause: '0' },
              })} />
            </View>}
            {!!exercise.drops.length && <View style={styles.group}>
              <Copy style={styles.strong}>Drop set na última série</Copy>
              <Copy>Cada redução é uma etapa com menos carga, logo após a anterior.</Copy>
              {exercise.drops.map((step, stepIndex) => {
                const label = `redução ${stepIndex + 1} do exercício ${index + 1}`;
                function editStep(patch: Partial<SetInput>) {
                  edit(exercise.key, { drops: exercise.drops.map((item, i) => i === stepIndex ? { ...item, ...patch } : item) });
                }
                return <View key={stepIndex} style={styles.group}>
                  <Copy>Redução {stepIndex + 1}</Copy>
                  <View style={styles.editorFields}>
                    <View style={styles.field}>
                      <Copy style={styles.label}>Kg (opcional)</Copy>
                      <Field {...editorInput(`${index}.drop.${stepIndex}.kg`)} value={step.kg} editable={!busy} keyboardType="decimal-pad"
                        accessibilityLabel={`Carga em quilogramas, ${label}`} maxLength={16}
                        selectionColor={colors.blueLight} onChangeText={(kg) => editStep({ kg })} />
                      {fieldError(`${index}.drop.${stepIndex}.kg`)}
                    </View>
                    <View style={styles.field}>
                      <Copy style={styles.label}>Repetições</Copy>
                      <Field {...editorInput(`${index}.drop.${stepIndex}.reps`)} value={step.reps} editable={!busy} keyboardType="number-pad"
                        accessibilityLabel={`Repetições, ${label}`} maxLength={9}
                        selectionColor={colors.blueLight} onChangeText={(reps) => editStep({ reps })} />
                      {fieldError(`${index}.drop.${stepIndex}.reps`)}
                    </View>
                  </View>
                  <Button variant="danger" compact label={`Remover redução ${stepIndex + 1}`} onPress={() =>
                    removeSetting(exercise, 'Redução ' + (stepIndex + 1), { drops: exercise.drops.filter((_, i) => i !== stepIndex) })} />
                </View>;
              })}
            </View>}
            {!!exercise.drops.length && <Button variant="outline" compact icon={Plus} label="Adicionar redução"
              onPress={() => edit(exercise.key, { drops: [...exercise.drops,
                { kg: '', reps: plannedSet(exercise, Number(exercise.count) - 1).reps }] })} />}
            {exercise.restPause && <View style={styles.group}>
              <Copy style={styles.strong}>Rest-pause na última série</Copy>
              <Copy>Depois da série inicial, a pausa curta se repete antes de cada bloco adicional.</Copy>
              <View style={styles.editorFields}>
                <View style={styles.field}>
                  <Copy style={styles.label}>Pausa curta (segundos)</Copy>
                  <Field {...editorInput(`${index}.pause`)} value={exercise.restPause.seconds} editable={!busy} keyboardType="number-pad"
                    accessibilityLabel={`Pausa curta em segundos do exercício ${index + 1}`} selectionColor={colors.blueLight}
                    onChangeText={(seconds) => edit(exercise.key, { restPause: { ...exercise.restPause!, seconds } })} />
                  {fieldError(`${index}.pause`)}
                </View>
                <View style={styles.field}>
                  <Copy style={styles.label}>Blocos adicionais</Copy>
                  <Field {...editorInput(`${index}.blocks`)} value={exercise.restPause.blocks} editable={!busy} keyboardType="number-pad"
                    accessibilityLabel={`Blocos adicionais do exercício ${index + 1}`} selectionColor={colors.blueLight}
                    onChangeText={(blocks) => edit(exercise.key, { restPause: { ...exercise.restPause!, blocks } })} />
                  {fieldError(`${index}.blocks`)}
                </View>
              </View>
              <Button variant="danger" compact label="Remover rest-pause" onPress={() => removeSetting(exercise, 'Rest-pause', { restPause: null })} />
            </View>}
            {exercise.tempo && <View style={styles.group}>
              <Copy style={styles.strong}>Super slow na última série</Copy>
              <Copy>Defina quanto tempo dura cada fase de uma repetição. O guia de cadência acompanha esse ritmo no treino.</Copy>
              {TEMPO_PHASES.map(([phase, label]) => <View key={phase}>
                <Copy style={styles.label}>{label} (segundos)</Copy>
                <Field {...editorInput(`${index}.tempo.${phase}`)} value={exercise.tempo![phase]} editable={!busy}
                  keyboardType="number-pad" maxLength={9} selectionColor={colors.blueLight}
                  accessibilityLabel={`${label} em segundos do exercício ${index + 1}`}
                  onChangeText={(value) => edit(exercise.key, { tempo: { ...exercise.tempo!, [phase]: value } })} />
                {fieldError(`${index}.tempo.${phase}`)}
              </View>)}
              <Button variant="danger" compact label="Remover Super slow" onPress={() => removeSetting(exercise, 'Super slow', { tempo: null })} />
            </View>}
            </>}
            <Button variant="ghost" compact label="Trocar exercício" accessibilityLabel={`Trocar exercício ${index + 1}`}
              onPress={() => pickExercise(([selection]) => edit(exercise.key, selection))} />
            {remove}
            </Reveal>
          </View>;
        })}
        <View collapsable={false} style={guiding && styles.group} ref={error?.field === 'add' ? invalidSection : undefined}>
          {fieldError('add')}
          {!!name.trim() && !naming && !blocks.length && <Hint scroll={editorScroll}>Toque em Adicionar exercício</Hint>}
          <Button tutorialTarget={!!name.trim() && !blocks.length} variant="outline" icon={Plus} label="Adicionar exercício" onPress={() => pickExercise((selection) => {
            const additions = selection.map((item): EditorBlock => ({
              key: nextKey.current++, kind: 'exercise',
              exercise: { ...item, count: '1', sets: [{ kg: '', reps: '10' }], rest: String(DEFAULT_REST_SECONDS), drops: [] },
            }));
            setBlocks((rows) => [...rows, ...additions]);
            showBlock(additions.length === 1 ? additions[0].key : undefined);
            scrollTarget.current = additions[0]?.key;
          }, true)} />
        </View>
        <Button variant="outline" icon={Plus} label="Adicionar circuito" onPress={() => {
          if (busy) return;
          const block: EditorBlock = { key: nextKey.current++, kind: 'circuit', rounds: '2', rest: '',
            exercises: [] };
          setBlocks((rows) => [...rows, block]);
          showBlock(block.key);
          setError(undefined);
        }} />
      </ScrollView>
      <View style={styles.footer}>
        {removed && <View style={styles.referenceRow}>
          <Copy style={styles.flex} accessibilityRole="alert" numberOfLines={2}>Removido · {removed.name}</Copy>
          <Button variant="ghost" compact label="Desfazer" disabled={busy} onPress={() => {
            setBlocks(removed.restore);
            AccessibilityInfo.announceForAccessibility('Remoção desfeita.');
            setRemoved(undefined);
            setError(undefined);
          }} />
        </View>}
        {!removed && (draftStatus === 'saving' || draftStatus === 'saved') &&
          <Copy>{draftStatus === 'saved' ? 'Rascunho salvo neste aparelho' : 'Salvando rascunho…'}</Copy>}
        {draftStatus === 'error' && <View style={styles.referenceRow}>
          <Copy style={[styles.flex, styles.error]} accessibilityRole="alert">Não foi possível salvar o rascunho.</Copy>
          <Button compact label="Tentar novamente" disabled={busy} onPress={() => { void persistDraft(); }} />
        </View>}
        {!!name.trim() && !naming && blocks.length > 0 && guideStep === 'save' && !picker &&
          <Hint detail="Se quiser, ajuste a carga e o descanso antes de salvar.">Confira as séries e repetições</Hint>}
        <Button tutorialTarget={!!name.trim() && blocks.length > 0 && guideStep === 'save'} primary icon={Check} label={busy ? 'Salvando…' : 'Salvar ficha'} busy={busy} disabled={busy} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

function methodDescription(set: TrainingSet) {
  if (set.tempo) return 'Última série planejada · Super slow';
  const count = set.drops.length;
  return set.restPauseSeconds !== null
    ? `Última série planejada · Rest-pause com ${count} ${count === 1 ? 'bloco adicional' : 'blocos adicionais'}`
    : `Última série planejada · Drop set com ${count} ${count === 1 ? 'redução' : 'reduções'}`;
}

function methodStage(set: TrainingSet, step: number) {
  if (step === 0) return set.restPauseSeconds !== null ? 'Bloco inicial' : 'Série inicial';
  return `${set.restPauseSeconds !== null ? 'Bloco adicional' : 'Redução'} ${step} de ${set.drops.length}`;
}

function registrationLabel(set: TrainingSet, step: number) {
  if (!set.drops.length) return 'Concluir série';
  return `Registrar ${methodStage(set, step).toLocaleLowerCase('pt-BR')}`;
}

const loadSteps = [500, 1000, 1250, 2500, 5000, 10000].map(value => ({
  value, label: '± ' + formatKg(value) + ' kg',
}));

function RegistrationFeedback({ message }: { message: string }) {
  return <Reveal style={styles.flex} duration={motion.feedback}>
    <Copy numberOfLines={2} accessibilityLabel={message} style={[styles.label, styles.success]}>{message}</Copy>
  </Reveal>;
}

function WorkoutValueField({ increment = 1, onNext, field, value, label, inputRef, error, busy, onFocus, onChange }: {
  increment?: number;
  onNext?: () => void;
  field: keyof SetInput;
  value: string;
  label: string;
  inputRef: Ref<ComponentRef<typeof TextInput>>;
  error?: string;
  busy: boolean;
  onFocus: () => void;
  onChange: (value: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const isLoad = field === 'kg';
  const available = Math.min(width, size.content) - 190;
  const digits = (value.length > 6 ? 20 : 32) * fontScale * Math.max(3, value.length) * 0.68;
  const stacked = available < 104 + digits || fontScale > 1.15;
  const large = available < digits;
  const valid = isLoad ? !validateSet(value, '1') : !validateSet('', value);
  const amount = valid ? (isLoad ? parseSet({ kg: value, reps: '1' }).grams : Number(value)) : null;
  const maxLength = isLoad ? 16 : 9;
  const lower = amount === null ? null : Math.max(isLoad ? 0 : 1, amount - increment);
  const higher = valid ? (amount ?? 0) + increment : null;
  const decreased = lower === null ? '' : isLoad ? formatKg(lower) : String(lower);
  const increased = higher === null ? '' : isLoad ? formatKg(higher) : String(higher);
  const changeLabel = isLoad ? `a carga em ${formatKg(increment)} kg` : 'as repetições em 1';

  const minus = <Button tutorialTarget iconOnly style={styles.adjust} icon={Minus} label={`Diminuir ${changeLabel}`}
    disabled={busy || lower === null || lower === amount || decreased.length > maxLength}
    onPress={() => onChange(decreased)} />;
  return <View style={[styles.workoutField, !stacked && styles.inlineField]}>
    <Copy tutorialTarget style={[styles.label, !stacked && styles.stepperLabel]}>{isLoad ? 'Carga (kg)' : 'Repetições'}</Copy>
    <View style={[styles.workoutStepper, !stacked && styles.flex, large && styles.splitStepper]}>
      {!large && minus}
      <Field tutorialTarget ref={inputRef} style={[styles.input, styles.workoutInput,
        large && styles.largeInput, value.length > 6 && styles.longValue, error && styles.invalidInput]}
        accessibilityHint={error}
        value={value} editable={!busy} selectTextOnFocus onFocus={onFocus}
        returnKeyType={isLoad ? 'next' : 'done'} submitBehavior={isLoad ? 'submit' : 'blurAndSubmit'}
        onSubmitEditing={onNext} onChangeText={onChange}
        keyboardType={isLoad ? 'decimal-pad' : 'number-pad'} accessibilityLabel={label} maxLength={maxLength}
        selectionColor={colors.blueLight} placeholder="—" placeholderTextColor={colors.muted} />
      {large && minus}
      <Button tutorialTarget iconOnly style={styles.adjust} icon={Plus} label={`Aumentar ${changeLabel}`}
        disabled={busy || higher === null || !Number.isSafeInteger(higher) || increased.length > maxLength}
        onPress={() => onChange(increased)} />
    </View>
    {error && <Copy style={styles.error} accessibilityRole="alert">{error}</Copy>}
  </View>;
}

function ExtraForm({ title, last, rest, close: dismiss, save, busy, recovery }: {
  busy: boolean; recovery?: { retry: () => void };
  title: string; last?: SetValues | null; rest?: number; close: () => void; save: (input: ExtraInput) => void;
}) {
  const [input, setInput] = useState<ExtraInput>({
    count: '1', reps: '10', kg: '', rest: String(rest ?? DEFAULT_REST_SECONDS),
  });
  const initial = useRef(input);
  function close() {
    if (busy && !recovery) return;
    if (input === initial.current) dismiss();
    else confirmLeave(dismiss);
  }
  const error = validateExtra(input);
  function field(key: keyof ExtraInput, label: string) {
    return <View style={styles.flex}>
      <Copy>{label}</Copy>
      <Field editable={!busy} style={styles.input} accessibilityLabel={label} value={input[key]} selectTextOnFocus
        keyboardType={key === 'kg' ? 'decimal-pad' : 'number-pad'}
        onChangeText={value => setInput(current => ({ ...current, [key]: value }))} />
    </View>;
  }
  return <LibrarySheet title={title} close={close}>
    {rest === undefined ? <>
      <Copy style={styles.blue}>Tradicional · Só neste treino</Copy>
      {last && <Button disabled={busy} compact label={'Usar último registro · ' + formatSet(last)}
        onPress={() => setInput({ ...input, kg: formatKg(last.grams), reps: String(last.reps) })} />}
      <View style={styles.tableTitle}>{field('count', 'Séries')}{field('reps', 'Repetições')}</View>
    </> : <Copy>Vale para os próximos descansos deste exercício.</Copy>}
    <View style={styles.tableTitle}>
      {rest === undefined && field('kg', 'Carga (kg)')}
      {field('rest', 'Descanso (s)')}
    </View>
    {error && <Copy accessibilityRole="alert" style={styles.error}>{error}</Copy>}
    <Button primary disabled={!recovery && (busy || !!error)} label={recovery ? "Recarregar dados" : rest === undefined ? 'Adicionar ao treino' : 'Salvar descanso'}
      onPress={recovery?.retry ?? (() => { Keyboard.dismiss(); save(input); })} />
  </LibrarySheet>;
}

function skippedLabel(count: number) {
  return count === 1 ? '1 exercício pulado' : count + ' exercícios pulados';
}

function workoutOrder(session: Session) {
  const states = new Map<number, string>();
  for (const set of session.sets) {
    const status = isSetComplete(set) ? 'Concluído' : set.completedAt !== null || set.stoppedAt !== null
      ? 'Parcial' : 'Pendente';
    const previous = states.get(set.exercise);
    states.set(set.exercise, previous && previous !== status ? 'Parcial' : status);
  }
  const circuits = new Map(session.circuits.map(item => [item.position, item]));
  const blocks = [];
  for (let i = 0; i < session.exercises.length;) {
    const item = session.exercises[i];
    const circuit = circuits.get(item.position);
    const members = session.exercises.slice(i, i + (circuit?.size ?? 1));
    const statuses = members.map(member => member.skipped ? 'Pulado' : states.get(member.position));
    blocks.push({
      key: item.id, ids: members.map(member => member.id),
      name: circuit ? 'Circuito · ' + members.map(member => member.name).join(' / ') : item.name,
      status: statuses.every(status => status === statuses[0]) ? statuses[0] : 'Parcial',
      details: circuit ? members.map((member, index) =>
        (index + 1) + '. ' + member.name + ' · ' + statuses[index]).join('\n') : undefined,
    });
    i += members.length;
  }
  return blocks;
}

function ActiveWorkout({ vibrateOnRest, setVibrateOnRest,
  dirty, recovery, session, previous, setPrevious, perform, busy, update, showExercises, onOpenExercise, onShowExercises, onBack, onFinish: requestFinish }: {
  vibrateOnRest: boolean | undefined;
  setVibrateOnRest: (value: boolean) => void;
  session: Session;
  previous: Awaited<ReturnType<typeof loadPrevious>>;
  setPrevious: (values: Awaited<ReturnType<typeof loadPrevious>>) => void;
  dirty: { current: boolean }; recovery?: { retry: () => void };
  perform: Perform;
  busy: boolean;
  update: (session: Session) => void;
  showExercises: boolean;
  onOpenExercise: () => void;
  onShowExercises: () => void;
  onBack: () => void;
  onFinish: (review: () => void) => void;
}) {
  const { width, height, fontScale } = useWindowDimensions();
  const undoDelay = useActionTimeout(6000);
  const compactWorkout = width < 360 || fontScale > 1.3 || height < 650;
  const rest = session.rest;
  const restRunning = useRestRunning(rest);
  const shortPause = !!rest?.short && restRunning;
  const firstPending = nextSessionSet(session);
  const skipped = session.exercises.filter(item => item.skipped);
  const [options, setOptions] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  function onFinish() {
    requestFinish(() => {
      onShowExercises();
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
  }
  const [selection, select] = useState(firstPending?.exercise ?? skipped[0]?.position ?? session.exercises.at(-1)!.position);
  const [rowId, setRowId] = useState<number>();
  const [selectedRound, setSelectedRound] = useState<number>();
  const [reviewRounds, setReviewRounds] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [order, setOrder] = useState<ReturnType<typeof workoutOrder>>();
  const [adding, setAdding] = useState(false);
  const [extra, setExtra] = useState<{ item: LibraryExercise; last: SetValues | null }>();
  const [editingRest, setEditingRest] = useState(false);
  const [consulting, setConsulting] = useState(false);
  const exerciseMenu = useRef<ComponentRef<typeof View>>(null);
  const workoutMenu = useRef<ComponentRef<typeof View>>(null);
  const consultButton = useRef<ComponentRef<typeof View>>(null);
  const addButton = useRef<ComponentRef<typeof View>>(null);
  const editRestButton = useRef<ComponentRef<typeof View>>(null);
  const exerciseListHeading = useRef<ComponentRef<typeof Text>>(null);
  const exerciseHeading = useRef<ComponentRef<typeof Text>>(null);
  const workoutAction = useRef<ComponentRef<typeof View>>(null);
  const registrationContext = useRef<ComponentRef<typeof Text>>(null);
  const undoButton = useRef<ComponentRef<typeof View>>(null);
  const [focusRevision, requestWorkoutFocus] = useState(0);
  const focusUndo = useRef(false);
  const [drafts, setDrafts] = useState<Record<number, SetInput>>({});
  const [unsaved, setUnsaved] = useState<Record<number, SetInput | undefined>>({});
  const [error, setError] = useState<{ field: keyof SetInput; message: string }>();
  const edits = useRef(new Map<number, SetInput>());
  useEffect(() => {
    dirty.current = session.sets.some(set => {
      const input = drafts[set.id];
      return input && isSetPending(set) && (edits.current.has(set.id) || unsaved[set.id] || validateSet(input.kg, input.reps));
    });
    return () => { dirty.current = false; };
  }, [dirty, drafts, session, unsaved]);
  const [savingSet, setSavingSet] = useState(false);
  const [reviewId, setReviewId] = useState<number>();
  const [stageHistory, setStageHistory] = useState<number>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const kgInput = useRef<ComponentRef<typeof TextInput>>(null);
  const repsInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [recordNotice, setRecordNotice] = useState<{ setId: number }>();
  const lastAddition = useRef(-Infinity);
  const [removed, setRemoved] = useState<Pick<Awaited<ReturnType<typeof removeSet>>, 'restore' | 'number'>>();
  useEffect(() => {
    if (!removed) return;
    const timeout = setTimeout(() => setRemoved(undefined), undoDelay);
    return () => clearTimeout(timeout);
  }, [removed, undoDelay]);
  const [undo, setUndo] = useState<{ setId: number; step: number; completedAt: number }>();
  const observedRest = useRef<{ source: number; deadline: number; announced: boolean } | undefined>(undefined);
  const deadline = rest && 'endsAt' in rest ? rest.endsAt : undefined;
  useEffect(() => {
    if (!rest || deadline === undefined) {
      observedRest.current = undefined;
      return;
    }
    const observed = observedRest.current;
    if (observed?.source !== rest.source || observed.deadline !== deadline) {
      if (restRunning && deadline > Date.now()) {
        observedRest.current = { source: rest.source, deadline, announced: false };
      }
      return;
    }
    if (restRunning || observed.announced) return;
    observed.announced = true;
    if (AppState.currentState !== 'active') return;
    announceWorkoutFeedback(rest.short ? 'Pausa curta concluída.' : 'Descanso concluído.');
  }, [deadline, restRunning, rest]);
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(undefined), undoDelay);
    return () => clearTimeout(timeout);
  }, [undo, undoDelay]);
  useEffect(() => {
    if (!recordNotice) return;
    const timeout = setTimeout(() => setRecordNotice(undefined), 4000);
    return () => clearTimeout(timeout);
  }, [recordNotice]);

  const count = session.sets.filter(isSetComplete).length;
  const partialCount = session.sets.filter((set) => set.stoppedAt !== null).length;
  const selected = session.exercises.some(item => item.position === selection) ? selection : session.exercises[0].position;
  const index = session.exercises.findIndex((item) => item.position === selected);
  const exercise = session.exercises[index];
  const reference = exercise.libraryId === null ? undefined : previous.get(exercise.libraryId);
  const previousSet = reference?.reps == null ? undefined : { grams: reference.grams, reps: reference.reps };
  const circuit = circuitFor(session.circuits, selected);
  const circuitSets = circuit && session.sets.filter((set) => circuitFor(session.circuits, set.exercise) === circuit);
  const circuitPending = circuitSets?.find(isSetPending);
  const round = selectedRound ?? circuitPending?.number ?? circuit?.rounds;
  const rows = session.sets.filter((set) => set.exercise === selected && (!circuit || set.number === round));
  const row = exercise.skipped ? undefined : circuit ? rows.find((set) => set.id === circuitPending?.id)
    : rows.find((set) => set.id === rowId && isSetPending(set)) ?? nextTrainingSet(rows, rest);
  const rowStep = row ? currentStep(row)?.step : undefined;
  const methodSet = rows.find((set) => (set.drops.length || set.tempo) && isSetPending(set));
  const plannedChange = row && !circuit && rowStep === undefined ? nextPlannedChange(rows, row) : undefined;
  const activeId = row?.id;
  const stepKey = 'anilho.load-step.' + (exercise.libraryId ?? exerciseNameKey(exercise.name));
  const [steps, setSteps] = useState<Record<string, number>>({});
  const increment = steps[stepKey] ?? 1000;
  const [applied, setApplied] = useState<{ id: number; grams: number; count: number }>();
  useEffect(() => {
    if (!applied) return;
    const timer = setTimeout(() => setApplied(undefined), 3000);
    return () => clearTimeout(timer);
  }, [applied]);
  const guiding = !!useContext(Tutorial);
  const guideRest = guiding && restRunning && !shortPause && !!firstPending && !showExercises;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [focusField, setFocusField] = useState<keyof SetInput>('kg');
  const [vibrateOnSave, setVibrateOnSave] = useState<boolean>();
  useEffect(() => {
    void AsyncStorage.getItem('anilho.vibrate-save').then(value => setVibrateOnSave(value === 'true')).catch(() => setVibrateOnSave(false));
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(stepKey).then(value => {
      if (mounted && loadSteps.some(option => String(option.value) === value)) {
        setSteps(current => ({ [stepKey]: Number(value), ...current }));
      }
    }).catch(() => {});
    return () => { mounted = false; };
  }, [stepKey]);
  const activeValues = row && inputFor(row);
  const newLoad = activeValues && !validateSet(activeValues.kg, activeValues.reps)
    ? parseSet(activeValues).grams : null;
  const targets = row && !circuit && newLoad !== null && newLoad !== row.targetGrams
    ? loadTargets(rows, row).filter(set => !drafts[set.id]).map(set => set.id) : [];
  const editableSets = canEditSets(session, selected);
  const displayRows = row ? [row, ...rows.filter(set => set.id !== row.id)] : rows;
  const panel = options ? 'options' : editingNote ? 'note' : replacing ? 'replace' : order ? 'order'
    : adding ? 'picker' : extra ? 'extra' : editingRest ? 'rest' : consulting ? 'history' : null;
  const presentedPanel = useRef<{ id: NonNullable<typeof panel>; content: ReactNode } | null>(null);
  const [dismissal, panelDismissed] = useState(0);
  const closingPanel = Platform.OS === 'ios' && presentedPanel.current && presentedPanel.current.id !== panel
    ? presentedPanel.current : null;
  const previousFocus = useRef({ panel, showExercises, shortPause, revision: -1 });
  const pendingFocus = useRef<(() => ComponentRef<typeof View> | ComponentRef<typeof Text> | null) | null>(null);

  useLayoutEffect(() => {
    if (closingPanel) return;
    const previous = previousFocus.current;
    previousFocus.current = { panel, showExercises, shortPause, revision: focusRevision };
    if (panel) {
      pendingFocus.current = null;
      return;
    }
    const workoutTarget = () => showExercises ? exerciseListHeading.current
      : workoutAction.current ?? (shortPause ? registrationContext.current : null) ?? exerciseHeading.current;
    const pauseChanged = previous.shortPause !== shortPause && !showExercises
      && !keyboardOpen && !previous.panel;
    if (previous.showExercises !== showExercises || previous.revision !== focusRevision || pauseChanged) {
      pendingFocus.current = focusUndo.current && !showExercises
        ? () => undoButton.current ?? workoutTarget() : workoutTarget;
      focusUndo.current = false;
    } else if (previous.panel) {
      const opener = {
        options: exerciseMenu, note: exerciseMenu, replace: exerciseMenu, order: workoutMenu, picker: addButton,
        extra: addButton, rest: editRestButton, history: consultButton,
      }[previous.panel];
      pendingFocus.current = () => opener?.current ?? workoutTarget();
    }
    if (recovery) {
      pendingFocus.current = null;
      return;
    }
    if (busy || keyboardOpen || !pendingFocus.current) return;
    const target = pendingFocus.current;
    return scheduleTransitionFocus(
      () => pendingFocus.current === target && !kgInput.current?.isFocused() && !repsInput.current?.isFocused()
        ? target() : null,
      () => { pendingFocus.current = null; },
    );
  }, [panel, closingPanel, dismissal, recovery, showExercises, shortPause, focusRevision, busy, keyboardOpen]);

  useEffect(() => {
    if (!guiding || showExercises || !activeId) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [guiding, showExercises, selected, round, activeId, rowStep]);

  const guideFields = useGuideAnchor(guiding && !showExercises && !shortPause && !keyboardOpen ? scroll : undefined,
    String(activeId) + '-' + rowStep);

  function revealField(field: keyof SetInput) {
    const input = (field === 'kg' ? kgInput : repsInput).current;
    if (input?.isFocused()) scroll.current?.scrollResponderScrollNativeHandleToKeyboard(input, 100, true);
  }
  useEffect(() => {
    if (keyboardOpen) revealField(focusField);
  }, [keyboardOpen, focusField]);

  function currentStep(set: TrainingSet) {
    return set.completedAt === null ? undefined : set.drops.find((step) => step.completedAt === null);
  }

  function inputFor(set: TrainingSet) {
    const values = currentStep(set) ?? set;
    return drafts[set.id] ?? { kg: formatKg(values.grams), reps: String(values.reps) };
  }

  function selectSet(set: TrainingSet) {
    if (row?.id === set.id) return;
    setRowId(set.id);
    setReviewId(undefined);
    setError(undefined);
  }

  function persistEdit(set: TrainingSet, input: SetInput) {
    edits.current.set(set.id, input);
    dirty.current = true;
    // Queue valid edits immediately so navigation and completion read them in order.
    void saveSet(session.id, set.id, input, false, currentStep(set)?.step ?? 0).then(() => {
      if (edits.current.get(set.id) !== input) return;
      edits.current.delete(set.id);
      setUnsaved(current => ({ ...current, [set.id]: undefined }));
    }).catch(() => {
      if (edits.current.get(set.id) === input) setUnsaved(current => ({ ...current, [set.id]: input }));
    });
  }

  function editValues(set: TrainingSet, patch: Partial<SetInput>) {
    if (busy) return;
    const input = { ...inputFor(set), ...patch };
    edits.current.set(set.id, input);
    setDrafts((current) => ({ ...current, [set.id]: input }));
    setError(undefined);
    if (!validateSet(input.kg, input.reps)) persistEdit(set, input);
  }

  function submit(set: TrainingSet) {
    if (busy) return;
    const input = inputFor(set);
    const validation = validateSet(input.kg, input.reps);
    if (validation) {
      const field = validateSet('', input.reps) ? 'reps' : 'kg';
      setError({ field, message: validation });
      (field === 'kg' ? kgInput : repsInput).current?.focus();
      return;
    }
    setError(undefined);
    Keyboard.dismiss();
    const step = currentStep(set)?.step ?? 0;
    perform(async () => {
      setSavingSet(true);
      try {
        return await saveSet(session.id, set.id, input, true, step);
      } finally {
        setSavingSet(false);
      }
    }, ({ session: next, personalRecord }) => {
      update(next);
      const saved = next.sets.find((item) => item.id === set.id)!;
      const completedAt = step === 0 ? saved.completedAt : saved.drops.find((item) => item.step === step)?.completedAt;
      if (completedAt == null) return;
      edits.current.delete(set.id);
      setUnsaved(current => ({ ...current, [set.id]: undefined }));
      setDrafts((current) => {
        const remaining = { ...current };
        delete remaining[set.id];
        return remaining;
      });
      setReviewId(undefined);
      setRecordNotice(personalRecord ? { setId: set.id } : undefined);
      if (vibrateOnSave) void workoutHaptic('save');
      setRemoved(undefined);
      setUndo({ setId: saved.id, step, completedAt });
      setStageHistory(undefined);
      const { pending, reviewSkipped } = sessionNavigation(next);
      if (pending) select(pending.exercise);
      if (reviewSkipped) onShowExercises();
      setSelectedRound(undefined);
      setReviewRounds(false);
      setRowId(pending?.id);
      requestWorkoutFocus(value => value + 1);
      const values = step === 0 ? saved : saved.drops.find(item => item.step === step);
      const recorded = values
        ? ` ${values.reps} ${values.reps === 1 ? 'repetição' : 'repetições'}, ${values.grams === null ? 'carga em branco'
          : `${formatKg(values.grams)} ${values.grams === 1000 ? 'quilograma' : 'quilogramas'}`}.`
        : '';
      const seriesName = `${circuitFor(next.circuits, saved.exercise) ? `Volta ${saved.number}` : `Série ${saved.number}`}`;
      const feedback = isSetComplete(saved)
        ? `${seriesName} concluída.${recorded}${personalRecord ? ' Novo recorde pessoal.' : ''}`
        : `Registro salvo para ${methodStage(saved, step).toLocaleLowerCase('pt-BR')}.${recorded}`;
      announceWorkoutFeedback(feedback);
    });
  }

  function move(position: number, target?: TrainingSet) {
    if (busy) return;
    Keyboard.dismiss();
    select(position);
    requestWorkoutFocus(value => value + 1);
    setReviewId(undefined);
    setRecordNotice(undefined);
    const destination = circuitFor(session.circuits, position);
    if (destination !== circuit) setReviewRounds(false);
    setSelectedRound(target ? (destination ? target.number : undefined) : destination === circuit ? selectedRound : undefined);
    setRowId(target?.id);
    setError(undefined);
  }

  function changeSkipped(position: number, skip: boolean) {
    Keyboard.dismiss();
    perform(() => setExerciseSkipped(session.id, position, skip), next => {
      setOptions(false);
      update(next);
      const target = skip ? nextSessionSet(next)
        : nextTrainingSet(next.sets.filter(set => set.exercise === position), next.rest);
      if (target) {
        move(target.exercise, target);
        onOpenExercise();
      } else {
        onShowExercises();
      }
    });
  }

  function reopen(set: TrainingSet, expected?: typeof undo) {
    perform(() => reopenSet(session.id, set.id, expected), (next) => {
      update(next);
      setUndo(undefined);
      setDrafts((current) => {
        const remaining = { ...current };
        delete remaining[set.id];
        return remaining;
      });
      move(set.exercise, set);
      onOpenExercise();
      if (recordNotice?.setId === set.id) setRecordNotice(undefined);
      setRowId(set.id);
      setReviewId(undefined);
      setError(undefined);
    });
  }
  function stopSeries(set: TrainingSet) {
    Keyboard.dismiss();
    Alert.alert('Encerrar esta série?', 'As etapas registradas serão salvas como série parcial.', [
      { text: 'Continuar série', style: 'cancel' },
      { text: 'Encerrar série', onPress: () => perform(() => stopMethodSet(session.id, set.id), (next) => {
        update(next);
        setUndo(undefined);
        setStageHistory(undefined);
        setDrafts((current) => {
          const remaining = { ...current };
          delete remaining[set.id];
          return remaining;
        });
        const { pending, reviewSkipped } = sessionNavigation(next);
        if (pending) move(pending.exercise, pending);
        if (reviewSkipped) onShowExercises();
        if (!pending && !reviewSkipped) requestWorkoutFocus(value => value + 1);
        announceWorkoutFeedback('Série parcial registrada.');
      }) },
    ]);
  }
  const undoSet = undo && session.sets.find((set) => set.id === undo.setId);
  const pauseSet = rest?.short ? session.sets.find((set) => set.id === rest.source) : undefined;
  const afterRow = row && (row.drops.length || circuit) ? nextSessionSet(session, row.id) : undefined;
  const nextExercise = afterRow && session.exercises.find((item) => item.position === afterRow.exercise);
  const circuitRest = row && circuit && circuitSets ? restAfterCircuitSet(circuit, circuitSets, row) : 0;
  const pendingExercise = firstPending && session.exercises.find((item) => item.position === firstPending.exercise);
  const pendingStep = firstPending && currentStep(firstPending);
  const pendingInput = firstPending && inputFor(firstPending);
  const pendingValues = pendingInput && !validateSet(pendingInput.kg, pendingInput.reps)
    ? parseSet(pendingInput) : pendingStep ?? firstPending;
  const nextDuringRest = firstPending && pendingExercise && pendingValues
    ? `A seguir · ${pendingExercise.name} · ${circuitFor(session.circuits, firstPending.exercise) ? 'volta' : 'série'} ${firstPending.number}${pendingStep
      ? ` · ${methodStage(firstPending, pendingStep.step)}` : ''} · ${formatSet(pendingValues)}`
    : skipped.length ? 'A seguir · revisar exercícios pulados' : 'A seguir · finalizar treino';
  const actionSet = row ?? firstPending;
  const actionExercise = row ? exercise : pendingExercise;
  const actionCircuit = row ? circuit : actionSet && circuitFor(session.circuits, actionSet.exercise);
  const actionStep = row ? rowStep : pendingStep?.step;
  const seriesContext = actionSet && (actionCircuit
    ? `Volta ${actionSet.number} · Estação ${actionSet.exercise - actionCircuit.position + 1}`
    : `Série ${actionSet.number}`) + (actionStep ? ` · ${methodStage(actionSet, actionStep)}` : '');
  const actionContext = actionExercise && seriesContext ? `${actionExercise.name}, ${seriesContext}` : undefined;
  const timerVisible = rest;
  const actionLabel = row ? registrationLabel(row, rowStep ?? 0) : 'Ir para série pendente';

  const panelContent = options ? <LibrarySheet title={exercise.name} close={() => { if (!busy || recovery) setOptions(false); }}>
            <SheetItem label={exercise.note ? 'Editar observação' : 'Adicionar observação'} icon={ClipboardList}
              onPress={() => { setOptions(false); setEditingNote(true); }} />
            {(!!exercise.skipped || canSkipExercise(session, selected)) && <SheetItem label={exercise.skipped ? 'Retomar exercício' : 'Pular exercício'} icon={ArrowRight}
              onPress={() => changeSkipped(selected, !exercise.skipped)} />}
            {canReplaceExercise(session, selected) && <SheetItem label="Substituir exercício" icon={List}
              onPress={() => {
                const choose = () => { setOptions(false); setReplacing(true); };
                if (!exercise.note) return choose();
                Alert.alert('Substituir exercício?', 'Ao escolher outro exercício, a observação desta execução será excluída.', [
                  { text: 'Cancelar', style: 'cancel' }, { text: 'Continuar', onPress: choose },
                ]);
              }} />}
            {canRemoveExtra(session, exercise) && <SheetItem label="Remover exercício" icon={Minus} destructive
              onPress={() => {
                Alert.alert('Remover ' + exercise.name + '?', exercise.note ? 'As séries pendentes e a observação serão excluídas.' : 'As séries pendentes deste exercício serão excluídas.', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Remover', style: 'destructive', onPress: () => {
                    perform(() => removeExtra(session.id, exercise.id), next => {
                      setOptions(false);
                      setRemoved(undefined);
                      setApplied(undefined);
                      move(nextSessionSet(next)?.exercise ?? next.exercises.at(-1)!.position);
                      update(next);
                      onShowExercises();
                    });
                  } },
                ]);
              }} />}
          </LibrarySheet>
    : order ? <ReorderList title="Reordenar exercícios" items={order}
        onClose={() => { if (!busy || recovery) setOrder(undefined); }}
        onMove={(from, to) => {
          if (busy) return;
          const next = [...order];
          next.splice(to, 0, ...next.splice(from, 1));
          setOrder(next);
        }}
        onSave={() => {
          if (recovery) return recovery.retry();
          if (busy) return;
          perform(() => reorderExercises(session.id, order.flatMap(block => block.ids)), next => {
            setOrder(undefined);
            select(next.exercises.find(item => item.id === exercise.id)!.position);
            update(next);
          });
        }} />
    : adding ? <ExercisePicker busy={busy} allowMultiple={false} onClose={() => setAdding(false)}
        onSelect={([item]) => {
          perform(() => lastTraditionalSet(item.id), last => {
            setAdding(false);
            setExtra({ item, last });
          }, 'read');
        }} />
    : extra ? <ExtraForm busy={busy} recovery={recovery} title={extra.item.name} last={extra.last} close={() => setExtra(undefined)}
        save={input => {
          perform(() => addExercise(session.id, extra.item.id, input), result => {
            setExtra(undefined);
            update(result.session);
            setPrevious(result.previous);
            move(result.session.exercises.at(-1)!.position);
            onOpenExercise();
          });
        }} />
    : editingRest ? <ExtraForm busy={busy} recovery={recovery} title={exercise.name} rest={exercise.rest} close={() => setEditingRest(false)}
        save={input => {
          perform(() => updateExtraRest(session.id, exercise.id, Number(input.rest)), next => {
            setEditingRest(false);
            update(next);
          });
        }} />
    : editingNote ? <NoteEditor busy={busy} recovery={recovery} key={exercise.id} note={exercise.note} close={() => setEditingNote(false)}
        save={text => {
          perform(() => saveExerciseNote(session.id, exercise.id, exercise.libraryId, text), next => {
            setEditingNote(false);
            update(next);
          });
        }} />
    : replacing ? <ExercisePicker busy={busy} replacing={exercise} allowMultiple={false} onClose={() => setReplacing(false)}
        onSelect={([item]) => {
          perform(() => replaceExercise(session.id, selected, item.id, exercise.note), result => {
            setReplacing(false);
            update(result.session);
            setRemoved(undefined);
            const references = new Map(previous);
            if (exercise.libraryId !== null && !result.session.exercises.some(e => e.libraryId === exercise.libraryId)) {
              references.delete(exercise.libraryId);
            }
            const reference = result.previous.get(item.id);
            if (reference) references.set(item.id, reference);
            else references.delete(item.id);
            setPrevious(references);
            function clearRows<T>(values: Record<number, T>) {
              const remaining = { ...values };
              for (const set of rows) delete remaining[set.id];
              return remaining;
            }
            requestWorkoutFocus(value => value + 1);
            setDrafts(clearRows);
            setUnsaved(clearRows);
            setApplied(undefined);
            setError(undefined);
          });
        }} />
    : consulting && exercise.libraryId !== null ?
        <LibrarySheet title={exercise.name} close={() => setConsulting(false)}
          footer={<Button primary label="Voltar à série" onPress={() => setConsulting(false)} />}>
          {rest && <RestCountdown rest={rest} />}
          <RecentSets libraryId={exercise.libraryId} onUse={row && !shortPause && !rowStep && !busy ? values => {
            editValues(row, { kg: formatKg(values.grams), reps: String(values.reps) });
            setConsulting(false);
          } : undefined} />
        </LibrarySheet> : null;
  useLayoutEffect(() => {
    if (Platform.OS === 'ios' && panel && !closingPanel) {
      presentedPanel.current = { id: panel, content: panelContent };
    }
  });
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ClosingWorkoutPanel.Provider key={closingPanel?.id ?? panel} value={closingPanel ? () => {
        if (presentedPanel.current !== closingPanel) return;
        presentedPanel.current = null;
        panelDismissed(value => value + 1);
      } : null}>
        {closingPanel ? closingPanel.content : panelContent}
      </ClosingWorkoutPanel.Provider>
      <View style={styles.activeHeader}>
        <Button iconOnly compact label={showExercises ? 'Voltar à série' : 'Voltar às fichas'}
          icon={ArrowLeft} disabled={busy} onPress={onBack} />
        <View style={styles.flex}>
          <Copy numberOfLines={1} accessibilityLabel={session.name} style={styles.strong}>{session.name}</Copy>
          {!compactWorkout && <Copy numberOfLines={1}>{session.objective || 'Sem objetivo'}</Copy>}
        </View>
        {!showExercises && <Button label="Exercícios" icon={List} compact iconOnly={width / fontScale < 390}
          disabled={busy} onPress={() => { Keyboard.dismiss(); onShowExercises(); }} />}
        <Button ref={workoutMenu} compact iconOnly icon={Ellipsis} label="Opções do treino" disabled={busy}
          onPress={() => {
            Keyboard.dismiss();
            const registered = skipped.length > 0 || session.sets.some(set => set.completedAt !== null);
            Alert.alert('Opções do treino', undefined, [
              { text: 'Reordenar exercícios', onPress: () => setOrder(workoutOrder(session)) },
              { text: registered ? 'Finalizar treino' : 'Descartar treino', onPress: onFinish,
                style: registered ? 'default' : 'destructive' },
              { text: 'Continuar treino', style: 'cancel' },
            ]);
          }} />
      </View>
      <ScrollView ref={scroll} key={showExercises ? 'exercises' : 'sets'} style={styles.flex}
        contentContainerStyle={styles.activeBody} keyboardShouldPersistTaps="handled">
        <View style={styles.progress}>
          <View style={styles.referenceRow}>
            <Copy style={styles.flex}>{count} de {session.sets.length} séries concluídas{partialCount > 0 ? ` · ${partialCount} ${partialCount === 1 ? 'parcial' : 'parciais'}` : ''}</Copy>
            {firstPending && (showExercises || count > 0 || partialCount > 0 ||
              session.sets.some(set => set.completedAt !== null)) &&
              <Button variant="outline" label="Finalizar treino" compact disabled={busy} onPress={onFinish} />}
          </View>
          {skipped.length > 0 && <Copy style={styles.blue}>{skippedLabel(skipped.length)}</Copy>}
          <Progress done={count} total={session.sets.length} />
        </View>
        {showExercises ? <>
          <Heading ref={exerciseListHeading} style={styles.sectionTitle}>Exercícios</Heading>
          <Copy>{session.name} · {session.objective || 'Sem objetivo'}</Copy>
          {guiding && firstPending ? <Hint>Qual exercício quer retomar?</Hint> : <Copy>Toque em um exercício para ir direto às séries dele.</Copy>}
          {[...skipped, ...session.exercises.filter(item => !item.skipped)].map((item) => {
            const sets = session.sets.filter((set) => set.exercise === item.position);
            const done = sets.filter(isSetComplete).length;
            const method = sets.find((set) => set.drops.length || set.tempo);
            const partial = sets.filter((set) => set.stoppedAt !== null).length;
            return (
              <Touch tutorialTarget={!!firstPending && sets.some(isSetPending)} key={item.position} accessibilityRole="button" disabled={busy}
                style={({ pressed }) => [styles.card, styles.objectiveCard, pressed && styles.pressed]}
                onPress={() => {
                  if (item.skipped) return changeSkipped(item.position, false);
                  move(item.position);
                  onOpenExercise();
                }}>
                <View style={styles.flex}>
                  <Copy style={styles.strong}>{item.name}</Copy>
                  {!!item.skipped && <Copy style={styles.blue}>Pulado · Retomar exercício</Copy>}
                  {item.originalName && item.originalLibraryId !== item.libraryId && <Copy>No lugar de {item.originalName}</Copy>}
                  {item.id.startsWith('extra-') && <Copy style={styles.blue}>Só neste treino</Copy>}
                  <Copy>{done} de {sets.length} séries concluídas{partial > 0 ? ` · ${partial} ${partial === 1 ? 'parcial' : 'parciais'}` : ''}</Copy>
                  {method && <Copy style={styles.blue}>{methodDescription(method)}</Copy>}
                </View>
                <ChevronRight size={20} color={colors.muted} accessible={false} />
              </Touch>
            );
          })}
          <Button ref={addButton} icon={Plus} label="Adicionar exercício" disabled={busy} onPress={() => setAdding(true)} />
          <View style={styles.tableTitle}>
            <Copy style={styles.flex}>Vibrar ao registrar série ou etapa</Copy>
            <Switch value={vibrateOnSave ?? false} disabled={busy || guiding || vibrateOnSave === undefined} accessibilityLabel="Vibrar ao registrar série ou etapa"
              onValueChange={value => perform(() => AsyncStorage.setItem('anilho.vibrate-save', String(value)),
                () => setVibrateOnSave(value))} />
          </View>
          <View style={styles.tableTitle}>
            <Copy style={styles.flex}>Vibrar ao terminar o descanso</Copy>
            <Switch value={vibrateOnRest ?? false} disabled={guiding || busy || vibrateOnRest === undefined}
              accessibilityLabel="Vibrar ao terminar o descanso"
              onValueChange={(value) => perform(() => AsyncStorage.setItem(restVibrationKey, String(value)),
                () => setVibrateOnRest(value))} />
          </View>
        </> : <>
          <View style={styles.exerciseHeader}>
            <Copy style={[styles.flex, styles.blue, fontScale > 1.3 && styles.fullRow]}>{circuit
              ? `Volta ${round} de ${circuit.rounds} · Estação ${selected - circuit.position + 1} de ${circuit.size}`
              : `Exercício ${index + 1} de ${session.exercises.length}`}</Copy>
          {exercise.libraryId !== null && <Button ref={consultButton} compact iconOnly icon={ChartColumn}
            label={'Consultar histórico de ' + exercise.name} disabled={busy}
            onPress={() => { Keyboard.dismiss(); setConsulting(true); }} />}
          <Button ref={exerciseMenu} compact iconOnly icon={Ellipsis}
            label={'Opções de ' + exercise.name} disabled={busy}
            onPress={() => { Keyboard.dismiss(); setOptions(true); }} />
          {!circuit && <View style={styles.arrows}>
            {index > 0 && <Button compact iconOnly label="Exercício anterior" icon={ChevronLeft}
              onPress={() => move(session.exercises[index - 1].position)} />}
            {index < session.exercises.length - 1 && <Button compact iconOnly label="Próximo exercício" icon={ChevronRight}
              onPress={() => move(session.exercises[index + 1].position)} />}
          </View>}
        </View>
        <View style={styles.preview}>
          <Heading ref={exerciseHeading} style={fontScale > 1.3 ? styles.sectionTitle : styles.exerciseTitle}>{exercise.name}</Heading>
          {exercise.originalName && exercise.originalLibraryId !== exercise.libraryId && <Copy>No lugar de {exercise.originalName}</Copy>}
          {circuit && <Copy>Circuito {session.circuits.indexOf(circuit) + 1}</Copy>}
          {(!exercise.originalName || exercise.originalLibraryId === exercise.libraryId) && !!exercise.detail && <Copy>{exercise.detail}</Copy>}
        </View>
        {exercise.guidance && <PlanGuidance key={'guidance-' + exercise.id} text={exercise.guidance} />}
        {exercise.note && <ExerciseNote key={exercise.id} text={exercise.note} />}
        {reference?.note && <ExerciseNote key={'previous-' + exercise.id + '-' + exercise.libraryId} previous text={reference.note} />}
        {exercise.skipped ? <View style={styles.card}>
          <Copy style={styles.blue}>Pulado</Copy>
          <Copy>{rows.filter(isSetComplete).length} de {rows.length} séries concluídas</Copy>
          <Button primary label="Retomar exercício" disabled={busy} onPress={() => changeSkipped(selected, false)} />
        </View> : <>
        {circuit && row && <View style={styles.nextStation}>
          {circuitRest > 0 && <Copy style={styles.blue}>Depois desta série · descanso entre voltas de {circuitRest} s</Copy>}
          <Copy style={styles.strong}>
            {nextExercise ? `${circuitFor(session.circuits, nextExercise.position) === circuit ? 'Próxima estação' : 'Próximo exercício'} · ${nextExercise.name}`
              : skipped.length ? 'A seguir · revisar exercícios pulados' : 'A seguir · finalizar treino'}
          </Copy>
        </View>}
        <View style={styles.table}>
          <View style={styles.tableTitle}>
            <Heading style={styles.sectionTitle}>{circuit ? 'Série da volta' : 'Séries'}</Heading>
            <View style={styles.planMeta}>
              <Clock size={15} color={colors.muted} accessible={false} />
              <Copy>{circuit ? `${circuit.rest} s entre voltas` : `${exercise.rest} s`}</Copy>
            </View>
          </View>
          {exercise.id.startsWith('extra-') && <Button ref={editRestButton} compact label="Editar descanso" disabled={busy}
            onPress={() => { Keyboard.dismiss(); setEditingRest(true); }} />}
          {methodSet && methodSet.id !== row?.id && <Copy style={styles.blue}>{methodDescription(methodSet)}</Copy>}
          {displayRows.map((set) => {
            const active = row?.id === set.id;
            const done = isSetComplete(set);
            const partial = set.stoppedAt !== null;
            const canReview = done || partial;
            const canSelect = !circuit && isSetPending(set) && !busy && !shortPause;
            const hasSteps = set.drops.length > 0;
            const step = currentStep(set);
            const restPause = set.restPauseSeconds !== null;
            const method = restPause ? 'Rest-pause' : 'Drop set';
            const waiting = shortPause && rest.source === set.id;
            const showFields = active && !shortPause;
            const input = inputFor(set);
            const label = circuit ? `Volta ${set.number}` : `Série ${set.number}`;
            const reviewing = canReview && reviewId === set.id;
            const nextStep = set.drops.find((item) => item.step === (step?.step ?? 0) + 1);
            const previousStep = step && (step.step === 1 ? set : set.drops.find((item) => item.step === step.step - 1));
            const menu = editableSets && rows.length > 1 && isSetPending(set) &&
              <Button compact iconOnly icon={Ellipsis} label={'Opções da série ' + set.number} disabled={busy}
                onPress={() => {
                  Keyboard.dismiss();
                  Alert.alert(label, undefined, [
                    { text: 'Remover série', style: 'destructive', onPress: () =>
                      perform(() => removeSet(session.id, set.id), result => {
                        update(result.session);
                        setUndo(undefined);
                        setRemoved({ restore: result.restore, number: result.number });
                        focusUndo.current = true;
                        requestWorkoutFocus(value => value + 1);
                        if (sessionNavigation(result.session).reviewSkipped) onShowExercises();
                        if (active) {
                          setRowId(undefined);
                          setError(undefined);
                        }
                      }) },
                    { text: 'Cancelar', style: 'cancel' },
                  ]);
                }} />;
            if (!active && !reviewing) {
              const values = canReview ? formatSet(set) : input.kg ? `${input.kg} kg × ${input.reps} rep.` : `${input.reps} rep.`;
              const status = partial ? 'Parcial' : done ? 'Concluída' : 'Pendente';
              const summary = `${status} · ${values}${hasSteps ? ` · ${method}` : ''}`;
              return <View key={set.id} style={styles.referenceRow}>
                <Touch style={({ pressed }) => [styles.flex, styles.setRow, styles.compactSet, done && styles.doneRow, pressed && styles.pressed]}
                accessibilityRole={canReview || canSelect ? 'button' : undefined}
                accessibilityLabel={`${label}, ${summary}`}
                disabled={busy || (!canReview && !canSelect)}
                onPress={() => canReview ? setReviewId(set.id) : selectSet(set)}>
                {done && <Check size={18} color={colors.success} accessible={false} />}
                <Copy style={styles.strong}>{label}</Copy>
                <Copy style={[styles.flex, done && styles.success]}>{summary}</Copy>
                {(canReview || canSelect) && <ChevronRight size={16} color={colors.muted} accessible={false} />}
                </Touch>
                {menu}
              </View>;
            }
            return (
              <View key={set.id} style={[styles.setRow, styles.expandedSet, active && styles.activeRow, done && styles.doneRow, guiding && styles.darkBackdrop]}>
                <View style={styles.referenceRow}>
                  <View style={[styles.flex, { minWidth: 132 }]}>
                  {active && !hasSteps ? <Heading style={styles.sectionTitle}>{label} de {circuit?.rounds ?? rows.length}</Heading> :
                    <Copy style={hasSteps ? styles.blue : styles.strong}>{hasSteps ? `${label} · ${method}` : label}</Copy>}
                  {hasSteps && active && <Heading style={styles.sectionTitle}>
                    {waiting ? `Próximo · ${methodStage(set, step?.step ?? 0).toLocaleLowerCase('pt-BR')}`
                      : methodStage(set, step?.step ?? 0)}
                  </Heading>}
                  {canReview && <Copy style={done ? styles.success : styles.blue}>
                    {partial ? 'Parcial' : 'Concluída'} · {formatSet(set)}
                  </Copy>}
                  {active && !step && <Copy>{set.targetReps === null ? 'Série avulsa · sem meta na ficha' :
                    `Meta da série · ${formatSet({ grams: set.targetGrams, reps: set.targetReps })}${set.targetGrams === null ? ' · sem carga planejada' : ''}`}</Copy>}
                  {active && plannedChange && <Copy style={styles.blue}>
                    Próxima · série {plannedChange.number} · {formatSet(plannedChange)}
                  </Copy>}
                  </View>
                  {menu}
                  {showFields && <FilterPicker label="Incremento" options={loadSteps} value={increment}
                    disabled={busy} onSelect={value => perform(() => AsyncStorage.setItem(stepKey, String(value)),
                      () => setSteps(current => ({ ...current, [stepKey]: value })))} />}
                </View>
                {active && waiting && step && <Copy style={styles.strong}>
                  {step.grams === null ? 'Carga em branco' : `${formatKg(step.grams)} kg`} · {step.reps} rep. sugeridas
                </Copy>}
                {active && !waiting && step && (restPause
                  ? <Copy>{pauseSet?.id === set.id ? 'Pausa curta concluída · ' : ''}valores sugeridos do bloco anterior.</Copy>
                  : <Copy style={styles.strong}>{previousStep?.grams == null ? 'Sem carga anterior' : `${formatKg(previousStep.grams)} kg`}
                    {' → '}{input.kg ? `${input.kg} kg` : 'carga em branco'}</Copy>)}
                {set.tempo && <CadenceGuide tempo={set.tempo} enabled={showFields} />}
                {showFields && previousSet && !step && <View style={styles.referenceRow}>
                  <Copy style={styles.flex}>Último registro · {formatSet(previousSet)}{previousSet.grams === null ? ' · carga em branco' : ''}</Copy>
                  <Button variant="outline" compact label="Usar" accessibilityLabel="Usar carga e repetições do último registro" disabled={busy}
                    onPress={() => editValues(set, { kg: formatKg(previousSet.grams), reps: String(previousSet.reps) })} />
                </View>}
                {showFields && <Copy style={styles.strong}>Valores a registrar</Copy>}
                {showFields && <View ref={guideFields} collapsable={false} key={step?.step ?? 0} style={styles.fields}>
                  <WorkoutValueField field="kg" value={input.kg} inputRef={kgInput} busy={busy}
                    label={`Carga em quilogramas, ${label}${hasSteps ? `, ${methodStage(set, step?.step ?? 0)}` : ''}`}
                    error={error?.field === 'kg' ? error.message : undefined}
                    increment={increment} onNext={() => repsInput.current?.focus()}
                    onFocus={() => { pendingFocus.current = null; setFocusField('kg'); }}
                    onChange={(kg) => editValues(set, { kg })} />
                  <WorkoutValueField field="reps" value={input.reps} inputRef={repsInput} busy={busy}
                    label={`Repetições, ${label}${hasSteps ? `, ${methodStage(set, step?.step ?? 0)}` : ''}`}
                    error={error?.field === 'reps' ? error.message : undefined}
                    onFocus={() => { pendingFocus.current = null; setFocusField('reps'); }}
                    onChange={(reps) => editValues(set, { reps })} />
                </View>}
                {!guiding && showFields && !count && !partialCount && !step && !keyboardOpen &&
                  <Copy>Ajuste a carga e as repetições se precisar. Se já estiverem certas, toque em “{actionLabel}”.</Copy>}
                {showFields && targets.length > 0 && newLoad !== null &&
                  <Button compact disabled={busy}
                    label={`Aplicar ${formatKg(newLoad)} kg ${targets.length === 1 ? 'a mais 1 série' : 'a mais ' + targets.length + ' séries'}`}
                    onPress={() => perform(() => applyLoad(session.id, set.id, newLoad, targets), next => {
                      update(next);
                      setApplied({ id: set.id, grams: newLoad, count: targets.length });
                      AccessibilityInfo.announceForAccessibility('Carga aplicada às séries seguintes.');
                    })} />}
                {showFields && applied?.id === set.id && newLoad === applied.grams &&
                  <Copy style={styles.success}>✓ {formatKg(applied.grams)} kg em mais {applied.count} {applied.count === 1 ? 'série' : 'séries'}</Copy>}
                {active && !waiting && hasSteps && <Copy>A seguir · {nextStep
                  ? (restPause ? `pausa curta de ${set.restPauseSeconds} s`
                    : `${methodStage(set, nextStep.step).toLocaleLowerCase('pt-BR')} · ${formatSet(nextStep)}`)
                  : exercise.rest > 0 && (restPause || afterRow) ? `descanso de ${exercise.rest} s`
                    : afterRow ? `${session.exercises.find((item) => item.position === afterRow.exercise)?.name}, série ${afterRow.number}`
                      : skipped.length ? 'revisar exercícios pulados' : 'finalizar treino'}</Copy>}
                {hasSteps && set.completedAt !== null && <>
                  {active && <Button compact label={stageHistory === set.id ? 'Ocultar etapas registradas' : 'Ver etapas registradas'}
                    onPress={() => setStageHistory(stageHistory === set.id ? undefined : set.id)} />}
                  {(reviewing || stageHistory === set.id) && <View style={styles.group}>
                    <Copy>{methodStage(set, 0)} · {formatSet(set)}</Copy>
                    {set.drops.filter((item) => item.completedAt !== null).map((item) =>
                      <Copy key={item.step}>{methodStage(set, item.step)} · {formatSet(item)}</Copy>)}
                  </View>}
                  {active && (!shortPause || waiting) && <Button compact label="Encerrar esta série"
                    disabled={busy} onPress={() => stopSeries(set)} />}
                </>}
                {canReview && <View style={styles.group}><Button compact label={partial ? 'Retomar série parcial' : set.restPauseSeconds ? 'Reabrir último bloco'
                  : hasSteps ? 'Reabrir última redução' : circuit ? 'Reabrir série da volta' : `Reabrir série ${set.number}`}
                  disabled={busy || shortPause} onPress={() => reopen(set)} />
                  <Button variant="ghost" compact label="Recolher série" onPress={() => setReviewId(undefined)} />
                </View>}
                {showFields && unsaved[set.id] === input && <View style={styles.group}>
                  <Copy style={styles.error} accessibilityRole="alert">O ajuste ainda não foi salvo no aparelho.</Copy>
                  <Button compact label="Tentar salvar ajuste" disabled={busy} onPress={() => persistEdit(set, input)} />
                </View>}
              </View>
            );
          })}
          {circuit && round !== undefined && <View style={styles.group}>
            <Button compact label={reviewRounds ? 'Voltar à execução do circuito' : 'Revisar voltas e estações'}
              disabled={busy} onPress={() => {
                if (reviewRounds && circuitPending) move(circuitPending.exercise, circuitPending);
                else if (reviewRounds) setSelectedRound(undefined);
                setReviewRounds(!reviewRounds);
              }} />
            {reviewRounds && <View style={styles.editorFields}>
              {round > 1 && <Button compact label="Volta anterior" disabled={busy} onPress={() => {
                setSelectedRound(round - 1);
                setError(undefined);
              }} />}
              {round < circuit.rounds && <Button compact label="Próxima volta" disabled={busy} onPress={() => {
                setSelectedRound(round + 1);
                setError(undefined);
              }} />}
              {selected > circuit.position && <Button compact label="Estação anterior" disabled={busy}
                onPress={() => move(selected - 1)} />}
              {selected < circuit.position + circuit.size - 1 && <Button compact label="Próxima estação" disabled={busy}
                onPress={() => move(selected + 1)} />}
            </View>}
          </View>}
          {editableSets && <Button variant="outline" icon={Plus} label="Adicionar série" disabled={busy}
            onPress={() => {
              const now = Date.now();
              if (now - lastAddition.current < 500) return;
              lastAddition.current = now;
              perform(() => addSet(session.id, selected, rows.at(-1)!.id), next => {
                setRemoved(undefined);
                update(next);
              });
            }} />}
        </View>
        </>}
        </>}
      </ScrollView>
      {(!showExercises || !firstPending || removed || undoSet || timerVisible) && <View style={styles.footer}>
        {shortPause && firstPending && <Hint>Aguarde o fim da pausa ou toque em Pular</Hint>}
        {guideRest && !keyboardOpen && (rest && 'pausedMs' in rest
          ? <Hint detail="Retome a contagem ou toque em Pular.">Descanso pausado</Hint>
          : <Hint detail="Aguarde, use +15 para somar 15 segundos ou toque em Pular para encerrar.">O descanso começou</Hint>)}
        {(removed || (!keyboardOpen && (undoSet || timerVisible))) && <ScrollView
          style={{ flexGrow: 0, maxHeight: height * (keyboardOpen ? 0.10 : guideRest ? 0.42 : compactWorkout ? 0.28 : 0.34) }}
          contentContainerStyle={styles.footerInfo} keyboardShouldPersistTaps="handled">
          {!keyboardOpen && timerVisible && <RestTimer key={rest.source} rest={rest} preview={nextDuringRest} busy={busy} guiding={guiding}
            onAction={(action) => perform(() => changeRest(session.id, rest.source, action), next => {
              const observed = observedRest.current;
              const alreadyAnnounced = observed?.source === rest.source && observed.deadline === deadline && observed.announced;
              if (!next.rest) requestWorkoutFocus(value => value + 1);
              if (!next.rest && !alreadyAnnounced && AppState.currentState === 'active') {
                announceWorkoutFeedback(rest.short ? 'Pausa curta pulada.'
                  : action === 'skip' ? 'Descanso pulado.' : 'Descanso encerrado.');
              }
              update(next);
            })} />}
          {removed && <View style={styles.referenceRow}>
            <Copy style={styles.flex} accessibilityLiveRegion="polite">Série {removed.number} removida</Copy>
            <Button ref={undoButton} compact label="Desfazer" disabled={busy} onPress={() => perform(removed.restore, next => {
              update(next);
              setRemoved(undefined);
              requestWorkoutFocus(value => value + 1);
            })} />
          </View>}
          {!keyboardOpen && undoSet && undo && <View style={styles.referenceRow}>
            <RegistrationFeedback key={undo.completedAt} message={
              (undoSet.exercise !== selected
                ? session.exercises.find(item => item.position === undoSet.exercise)?.name + ' · ' : '')
              + (undoSet.drops.length ? methodStage(undoSet, undo.step) + ' ✓' : '✓ Série ' + undoSet.number + ' registrada')
              + (recordNotice?.setId === undoSet.id ? ' · Novo recorde pessoal' : '')} />
            <Button variant="ghost" compact label="Desfazer" accessibilityLabel="Desfazer último registro salvo"
              disabled={busy} onPress={() => reopen(undoSet, undo)} />
          </View>}
        </ScrollView>}
        {!guideRest && !showExercises && actionExercise && actionContext && <ScrollView key={actionExercise.id}
          style={{ flexGrow: 0, maxHeight: height * (keyboardOpen ? 0.14 : 0.22) }}
          keyboardShouldPersistTaps="handled"
          accessibilityElementsHidden={!shortPause}
          importantForAccessibility={shortPause ? 'auto' : 'no-hide-descendants'}>
          <Copy ref={registrationContext} accessible={shortPause}
            accessibilityLabel={shortPause ? `Pausa curta. A seguir, ${actionContext}.` : actionContext} style={styles.strong}>
            {actionExercise.name}
          </Copy>
          <Copy accessible={false} importantForAccessibility="no">{seriesContext}</Copy>
        </ScrollView>}

        {!keyboardOpen && !firstPending && <Hint detail="Seu treino será salvo e você verá o resumo.">Toque em Finalizar treino</Hint>}
        {!guideRest && !keyboardOpen && firstPending && !showExercises && !shortPause && row &&
          <Hint detail={count === 0
            ? 'Ao concluir, o descanso configurado começa se houver outra série.'
            : 'Ao terminar a série, toque no botão abaixo.'}>Ajuste a carga e as repetições</Hint>}
        {!guideRest && firstPending && !showExercises && !shortPause && !row && <Hint>Avance para a próxima série</Hint>}
        {(!guideRest || keyboardOpen) && (!firstPending || (!showExercises && !shortPause)) && <View style={styles.workoutActions}>
          {keyboardOpen && row && <Button tutorialTarget compact iconOnly={compactWorkout} icon={compactWorkout ? (focusField === 'kg' ? ArrowRight : X) : undefined} label={focusField === 'kg' ? 'Reps →' : 'Fechar'}
            accessibilityLabel={focusField === 'kg' ? 'Ir para repetições' : 'Fechar teclado'}
            onPress={() => focusField === 'kg' ? repsInput.current?.focus() : Keyboard.dismiss()} />}
          {guideRest ? null : !firstPending ? <Button tutorialTarget ref={workoutAction} primary icon={Check} label="Finalizar treino" style={styles.actionButton}
            disabled={busy} onPress={onFinish} />
            : !showExercises && !shortPause && (row ? <Button tutorialTarget key={`${row.id}:${rowStep ?? 0}`} ref={workoutAction} primary icon={Check} style={styles.actionButton}
              label={savingSet ? 'Salvando…' : actionLabel}
              accessibilityLabel={savingSet ? 'Salvando…' : `${actionLabel}, ${actionContext}`}
              disabled={busy} busy={savingSet} onPress={() => submit(row)} />
              : <Button tutorialTarget ref={workoutAction} primary icon={ArrowRight} label={actionLabel} style={styles.actionButton}
                accessibilityLabel={actionContext ? `${actionLabel}, ${actionContext}` : actionLabel}
                disabled={busy} onPress={() => move(firstPending.exercise, firstPending)} />)}
        </View>}
      </View>}
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  historyDetail: { backgroundColor: colors.canvas },
  app: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: size.content },
  dimmed: { opacity: 0.24 },
  darkBackdrop: { backgroundColor: colors.scrim, borderColor: colors.canvas },
  wide: { paddingHorizontal: space.sm },
  label: { ...type.label, color: colors.text },
  tabLabel: { ...type.caption, textAlign: 'center' },
  tabMark: { width: 20, height: 3, borderRadius: 2 },
  tabSelected: { backgroundColor: colors.blueLight },
  flex: { flex: 1, minWidth: 0 },
  loading: { margin: 24 },
  loadingBox: { flex: 1, padding: 24, justifyContent: 'center', gap: 16 },
  saveError: { borderBottomColor: colors.border, borderBottomWidth: 1, padding: 12, gap: 8 },
  homeHeader: { paddingHorizontal: 12, minHeight: 62, justifyContent: 'center',
    borderBottomColor: colors.border, borderBottomWidth: 1 },
  logo: { width: 168, height: 62.4, resizeMode: 'contain' },
  home: { padding: space.lg, gap: space.section },
  historyList: { padding: 16 },
  historyHint: { paddingHorizontal: space.lg },
  historyFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  filterControl: { flexGrow: 1, flexBasis: 132, minWidth: 0 },
  historyMonth: { marginTop: 12, marginBottom: 8 },
  historyItem: { marginBottom: space.md },
  historyCardText: { gap: 4 },
  hero: type.h1,
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.card, padding: space.lg, gap: space.md },
  libraryBody: { padding: space.lg, gap: space.md },
  featured: { borderColor: colors.blue, backgroundColor: colors.blueSubtle, padding: space.xl, gap: space.lg },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: { width: '100%', maxWidth: size.content, alignSelf: 'center', backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet,
    padding: 16, gap: 12, maxHeight: '94%' },
  handle: { width: 32, height: 4, alignSelf: 'center', backgroundColor: colors.control, borderRadius: 2 },
  sheetItem: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12 },
  planCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  group: { gap: space.md },
  guideOptions: { gap: space.sm },
  objectiveCard: { flexDirection: 'row', alignItems: 'center' },
  pressed: { backgroundColor: colors.pressed },
  symbolBox: { width: 56, height: 56, borderRadius: radius.card, backgroundColor: colors.successBg,
    justifyContent: 'center', alignItems: 'center' },
  preview: { gap: 4 },
  previewRow: { minHeight: 56, paddingVertical: 8, flexDirection: 'row', gap: 8,
    alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  sectionTitle: type.h3,
  strong: { ...type.table, color: colors.text, flexShrink: 1 },
  numbers: { ...type.label, color: colors.text, fontVariant: ['tabular-nums'] },
  activeHeader: { paddingHorizontal: space.lg, paddingVertical: space.sm, alignItems: 'center', gap: space.sm,
    flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  activeBody: { padding: space.lg, gap: space.md },
  progress: { gap: space.sm },
  fullRow: { flexBasis: '100%' },
  exerciseHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  exerciseTitle: type.h2,
  nextStation: { padding: space.md, gap: 4, backgroundColor: colors.blueSubtle, borderRadius: 12 },
  arrows: { flexDirection: 'row', gap: 4 },
  blue: { color: colors.blueLight, fontFamily: fonts.label },
  selectedLabel: { ...type.label, color: colors.blueLight, textDecorationLine: 'underline' },
  searchField: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  smallInput: { width: 108 },
  quickValues: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: 4 },
  filters: { gap: space.sm, alignItems: 'center' },
  choice: { minWidth: 48, minHeight: 48, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.raised, borderRadius: 12 },
  pickIndex: { minWidth: 28, minHeight: 28, paddingHorizontal: space.xs, borderWidth: 1, borderRadius: 8, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  guidance: { backgroundColor: colors.blueSubtle, padding: space.sm, borderRadius: radius.button, gap: space.xs },
  openCard: { borderColor: colors.blueLight },
  pickerRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12 },
  pickerSelection: { minHeight: 56, justifyContent: 'center', padding: 12, borderRadius: 12 },
  referenceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  table: { gap: space.sm },
  tableTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  planMeta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  planPreviewToggle: { minHeight: 48, justifyContent: 'center', gap: 4 },
  sectionTabs: { backgroundColor: colors.surface, flexDirection: 'row', borderTopColor: colors.border, borderTopWidth: 1, padding: space.sm, gap: space.xs },
  sectionTab: { flex: 1, paddingVertical: space.xs, alignItems: 'center', justifyContent: 'center', minHeight: 56, borderRadius: 8, gap: 4 },
  setRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 64,
    padding: 8, paddingHorizontal: 12, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: 12 },
  activeRow: { borderColor: colors.blueLight, backgroundColor: colors.blueSubtle },
  doneRow: { backgroundColor: colors.successBg },
  expandedSet: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch', paddingVertical: 12 },
  compactSet: { minHeight: size.training },
  fields: { gap: space.md },
  workoutField: { width: '100%', gap: space.xs },
  inlineField: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  stepperLabel: { width: 96 },
  workoutStepper: { flexDirection: 'row', gap: space.sm },
  adjust: { minWidth: size.training, minHeight: size.training },
  splitStepper: { flexWrap: 'wrap', justifyContent: 'center' },
  workoutInput: { flexGrow: 1, flexBasis: 0, fontSize: 32, paddingHorizontal: 2,
    borderColor: colors.controlOnTint, minWidth: 0, minHeight: size.training, textAlign: 'center' },
  largeInput: { flexBasis: '100%' },
  longValue: { fontSize: 20 },
  workoutActions: { flexDirection: 'row', gap: 8 },
  actionButton: { flex: 1, minHeight: size.training },
  editorFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nameInput: { fontFamily: fonts.body },
  field: { flexGrow: 1, flexBasis: 112, minWidth: 96, gap: space.xs },
  input: { minHeight: size.control, paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: colors.canvas,
    borderWidth: 1, borderColor: colors.control, borderRadius: radius.button, color: colors.text, fontFamily: fonts.metric,
    fontSize: 18, fontVariant: ['tabular-nums'] },
  invalidInput: { borderColor: colors.error },
  success: { color: colors.success },
  error: { color: colors.error },
  footerInfo: { gap: space.sm },
  footer: { backgroundColor: colors.canvas, paddingHorizontal: 16, paddingVertical: 8, gap: 8,
    borderTopColor: colors.border, borderTopWidth: 1 },
});

