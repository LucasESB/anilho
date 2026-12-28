export function restClockValue(deadline: number, seconds: boolean) {
  const remaining = Math.max(0, deadline - Date.now());
  return seconds ? Math.ceil(remaining / 1000) : Number(remaining > 0);
}

// Read the persisted deadline on every wake so suspension never adds time.
export function watchRestDeadline(deadline: number, seconds: boolean, update: (value: number) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function stop() {
    clearTimeout(timer);
    timer = undefined;
  }
  function sync(active: boolean) {
    stop();
    const remaining = Math.max(0, deadline - Date.now());
    update(seconds ? Math.ceil(remaining / 1000) : Number(remaining > 0));
    if (active && remaining > 0) {
      const delay = seconds ? remaining % 1000 || 1000 : remaining;
      timer = setTimeout(() => sync(true), Math.min(delay, 2147483647));
    }
  }
  return { sync, stop };
}
