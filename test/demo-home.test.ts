import { afterEach, expect, it, vi } from 'vitest';

import { HomeViewModel } from '../demo/app/home/home-view-model';
import { runAll } from '../demo/app/notti-actions';

vi.mock('@nativescript/core', () => ({
  Observable: class {
    set(name: string, value: boolean) {
      Reflect.set(this, name, value);
    }
  },
}));
vi.mock('../demo/app/notti-actions', () => ({ actions: [], runAction: vi.fn(), runAll: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('keeps smoke actions idle on launch and runs once per explicit tap', async () => {
  vi.useFakeTimers();
  const home = new HomeViewModel();
  await vi.runAllTimersAsync();
  expect(runAll).not.toHaveBeenCalled();

  let finish = () => {};
  vi.mocked(runAll).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      })
  );
  const first = home.onRunAll();
  expect(home.canRunActions).toBe(false);
  await home.onRunAll();
  expect(runAll).toHaveBeenCalledTimes(1);

  finish();
  await first;
  expect(home.canRunActions).toBe(true);
  await home.onRunAll();
  expect(runAll).toHaveBeenCalledTimes(2);
});
