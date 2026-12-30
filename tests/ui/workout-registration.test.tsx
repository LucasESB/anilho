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

test.each([
  ['', null, 'Concluída · 10 rep.'],
  ['0', 0, 'Concluída · 0 kg × 10 rep.'],
] as const)('F05 registra carga %j preservando a distinção entre vazio e zero', async (kg, grams, label) => {
  await openWorkout();
  await fireEvent.changeText(loadField(), kg);
  expect(loadField()).toHaveDisplayValue(kg);
  expect(saveSet.mock.calls).toEqual([[7, 21, {kg, reps:'10'}, false, 0]]);
  await fireEvent.press(action());
  expect(completionCalls()).toEqual([[7, 21, {kg, reps:'10'}, true, 0]]);
  const call = saveSet.mock.results[1];
  if (call.type !== 'return') throw new Error('O registro não retornou um resultado.');
  const result = await call.value;
  expect(result.session.sets[0]).toMatchObject({grams, reps:10});
  expect(screen.getByText(label)).toBeOnTheScreen();
  expectProgress(1);
});

test.each([
  ['carga', loadField, '10,', '10,125', 'Informe uma carga válida em kg, com até três casas decimais.',
    {kg:'10,125', reps:'10'}, 'Concluída · 10,125 kg × 10 rep.'],
  ['repetições', repsField, '0', '12', 'Informe um número inteiro de repetições maior que zero.',
    {kg:'20', reps:'12'}, 'Concluída · 20 kg × 12 rep.'],
] as const)('F05 mantém %s inválidas em edição até a correção', async (
  _name, field, invalid, corrected, message, input, label,
) => {
  await openWorkout();
  await fireEvent.changeText(field(), invalid);
  expect(field()).toHaveDisplayValue(invalid);
  expect(saveSet).not.toHaveBeenCalled();
  await fireEvent.press(action());
  expect(screen.getByText(message)).toBeOnTheScreen();
  expect(field()).toHaveDisplayValue(invalid);
  expect(saveSet).not.toHaveBeenCalled();
  expectProgress(0);

  await fireEvent.changeText(field(), corrected);
  expect(screen.queryByText(message)).not.toBeOnTheScreen();
  expect(saveSet.mock.calls).toEqual([[7, 21, input, false, 0]]);
  await fireEvent.press(action());
  expect(completionCalls()).toEqual([[7, 21, input, true, 0]]);
  expect(screen.getByText(label)).toBeOnTheScreen();
  expectProgress(1);
});

test('bloqueia toques concorrentes e desabilita o registro enquanto salva', async () => {
  await openWorkout();
  const pending = deferred<void>();
  saveSet.mockImplementationOnce(async (...args): Promise<SaveResult> => {
    await pending.promise;
    return commitSet(...args);
  });
  const button = action();

  try {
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
  } finally {
    await act(async () => { pending.resolve(); });
  }

  expectProgress(1);
  expect(action(2)).toBeEnabled();
  expect(saveSet).toHaveBeenCalledTimes(1);
});
