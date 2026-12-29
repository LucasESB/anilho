import { expect, test } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  action, commitSet, completionCalls, deferred, enter, expectProgress,
  loadField, loadWorkout, openWorkout, repsField, saveSet, type SaveResult,
} from './workout-fixture';

test.each(['27,125', '27.125'])('registra a carga %s e as repetições digitadas', async kg => {
  await openWorkout();
  expectProgress(0);
  await enter(kg, '12');

  // Alterações válidas são salvas imediatamente como ajustes pendentes.
  expect(saveSet.mock.calls).toEqual([
    [7, 21, { kg, reps: '10' }, false, 0],
    [7, 21, { kg, reps: '12' }, false, 0],
  ]);
  await fireEvent.press(action());

  expect(completionCalls()).toEqual([[7, 21, { kg, reps: '12' }, true, 0]]);
  const call = saveSet.mock.results[2];
  if (call.type !== 'return') throw new Error('O registro não retornou um resultado.');
  const result = await call.value;
  expect(result.session.sets[0]).toMatchObject({ grams: 27125, reps: 12 });
  expectProgress(1);
  expect(screen.getByText('Concluída · 27,125 kg × 12 rep.')).toBeOnTheScreen();
  expect(action(2)).toBeEnabled();
  expect(loadWorkout).not.toHaveBeenCalled();
});

test('conclui uma série pré-preenchida em um toque e seleciona a próxima', async () => {
  await openWorkout();
  expect(loadField()).toHaveDisplayValue('20');
  expect(repsField()).toHaveDisplayValue('10');
  await fireEvent.press(action());

  expect(saveSet.mock.calls).toEqual([[7, 21, { kg: '20', reps: '10' }, true, 0]]);
  expectProgress(1);
  expect(action(2)).toBeEnabled();
  expect(loadField(2)).toHaveDisplayValue('22');
});

test('bloqueia toques concorrentes e desabilita o registro enquanto salva', async () => {
  await openWorkout();
  const pending = deferred<SaveResult>();
  saveSet.mockReturnValueOnce(pending.promise);
  const button = action();

  // Mesmo lote de eventos, antes de o React publicar o estado desabilitado.
  await act(async () => {
    await fireEvent.press(button);
    await fireEvent.press(button);
  });
  expect(saveSet).toHaveBeenCalledTimes(1);
  const saving = screen.getByRole('button', { name: 'Salvando…' });
  expect(saving).toBeDisabled();
  await fireEvent.press(saving);
  expect(saveSet).toHaveBeenCalledTimes(1);
  expectProgress(0);

  await act(async () => { pending.resolve(commitSet(...saveSet.mock.calls[0])); });
  expectProgress(1);
  expect(action(2)).toBeEnabled();
  expect(saveSet).toHaveBeenCalledTimes(1);
});
