import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Dimensions } from 'react-native';
import { RestCountdown, RestTimer } from '../../src/RestTimer';

const button = (name: string) => screen.getByRole('button', { name });

test.each([1, 2])('F06 mantém contexto do descanso com escala de fonte %s em tela compacta', async fontScale => {
  jest.useFakeTimers();
  const state = AppState.currentState;
  AppState.currentState = 'active';
  const dimensions = jest.spyOn(Dimensions, 'get').mockReturnValue({
    width: 320, height: 568, scale: 2, fontScale,
  });
  const schedule = jest.spyOn(globalThis, 'setTimeout');
  const cancel = jest.spyOn(globalThis, 'clearTimeout');
  const onAction = jest.fn();
  const preview = 'A seguir · Agachamento frontal com barra e pausa · série 2';
  const view = await render(<RestTimer rest={{ source: 1, endsAt: Date.now() + 3000 }}
    preview={preview} busy={false} onAction={onAction} />);
  let clocks: unknown[] = [];
  let cancelled: unknown[] = [];
  try {
    expect(button('Descanso')).toHaveAccessibilityValue({ text: '3 segundos' });
    expect(button('Descanso')).toBeCollapsed();
    expect(button('Descanso')).toHaveProp('accessibilityHint', 'Mostra os detalhes do descanso');
    await fireEvent.press(button('Descanso'));
    expect(button('Descanso')).toBeExpanded();
    expect(screen.getByText(preview)).toBeOnTheScreen();
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(button('Descanso')).toHaveAccessibilityValue({ text: '2 segundos' });
    expect(button('Descanso')).toHaveProp('accessibilityLiveRegion', 'none');
    await fireEvent.press(button('Pausar descanso'));
    expect(onAction).toHaveBeenCalledWith('toggle');

    await view.rerender(<RestTimer rest={{ source: 1, pausedMs: 2000 }}
      preview={preview} busy onAction={onAction} />);
    await act(async () => { jest.advanceTimersByTime(4000); });
    expect(button('Descanso pausado')).toHaveAccessibilityValue({ text: '2 segundos' });
    expect(button('Continuar descanso')).toBeDisabled();
    expect(button('Pular descanso')).toBeDisabled();
    expect(screen.getByText(preview)).toBeOnTheScreen();

    await view.rerender(<RestTimer rest={{ source: 1, endsAt: Date.now() + 2000 }}
      preview={preview} busy={false} onAction={onAction} />);
    await act(async () => { jest.advanceTimersByTime(2000); });
    expect(button('Descanso concluído')).toHaveAccessibilityValue({ text: '0 segundos' });
    expect(screen.getByText('00:00')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pular descanso' })).not.toBeOnTheScreen();

    const rest = { source: 2, short: true, endsAt: Date.now() + 1000 };
    await view.rerender(<>
      <RestTimer key={rest.source} rest={rest} preview={preview} busy={false} onAction={onAction} />
      <RestCountdown rest={rest} />
    </>);
    expect(button('Pausa curta')).toBeCollapsed();
    expect(button('Pausa curta')).toHaveAccessibilityValue({ text: '1 segundo' });
    expect(screen.getByLabelText('Pausa curta, 1 segundo')).toHaveProp('accessibilityLiveRegion', 'none');
    expect(screen.getByText(preview)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pausar descanso' })).not.toBeOnTheScreen();
    await fireEvent.press(button('Pular pausa curta'));
    expect(onAction).toHaveBeenLastCalledWith('skip');
    clocks = schedule.mock.calls.flatMap(([, delay], index) =>
      delay === 1000 ? [schedule.mock.results[index].value] : []).slice(-2);
  } finally {
    await view.unmount();
    cancelled = cancel.mock.calls.map(([handle]) => handle);
    schedule.mockRestore();
    cancel.mockRestore();
    jest.useRealTimers();
    AppState.currentState = state;
    dimensions.mockRestore();
  }
  expect(clocks).toHaveLength(2);
  for (const clock of clocks) expect(cancelled.includes(clock)).toBe(true);
});
