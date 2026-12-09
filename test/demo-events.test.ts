import { afterEach, expect, it, vi } from 'vitest';

import { removeListeners, startEvents } from '../demo/app/notti-events';
import type { DeliveredNotificationPayload } from '../src/native/types';

const sdk = vi.hoisted(() => ({
  addEventListener:
    vi.fn<
      (event: string, listener: (p: DeliveredNotificationPayload) => void) => { remove(): void }
    >(),
  getInitialNotificationClick: vi.fn<() => Promise<DeliveredNotificationPayload | null>>(),
  InAppMessages: { addClickListener: () => ({ remove() {} }) },
}));
vi.mock('nativescript-notti', () => ({ Notti: sdk }));

afterEach(() => {
  removeListeners();
  vi.restoreAllMocks();
});

it('handles both the buffered launch tap and a tap arriving during the initial read', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const launch = { title: null, body: null, data: { launch: '1' } };
  const next = { title: null, body: null, data: { live: '2' } };
  let pending: DeliveredNotificationPayload | null = launch;
  let live: ((p: DeliveredNotificationPayload) => void) | undefined;
  sdk.addEventListener.mockImplementation((event, listener) => {
    if (event === 'notificationClicked') live = listener;
    return { remove() {} };
  });
  sdk.getInitialNotificationClick.mockImplementation(async () => {
    const buffered = pending;
    pending = null;
    queueMicrotask(() => {
      if (live) live(next);
      else pending = next;
    });
    return buffered;
  });

  await startEvents();
  expect(pending).toBeNull();
  expect(log).toHaveBeenCalledWith(
    '[notti-demo] notificationClicked { title: null, data keys: [live] }'
  );
  expect(log).toHaveBeenCalledWith(
    '[notti-demo] getInitialNotificationClick -> { title: null, data keys: [launch] }'
  );
});

it.each(['notificationReceived', 'inAppClick'])(
  'cleans up earlier listeners when %s fails and delivers a tap once after retry',
  async (failedEvent) => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const failure = new Error('registration failed');
    const active = new Map<(p: DeliveredNotificationPayload) => void, string>();
    let fail = true;
    function register(event: string, listener: (p: DeliveredNotificationPayload) => void) {
      if (fail && event === failedEvent) throw failure;
      active.set(listener, event);
      return { remove: () => active.delete(listener) };
    }
    sdk.addEventListener.mockImplementation(register);
    vi.spyOn(sdk.InAppMessages, 'addClickListener').mockImplementation(() =>
      register('inAppClick', () => {})
    );
    sdk.getInitialNotificationClick.mockResolvedValue(null);

    await expect(startEvents()).rejects.toBe(failure);
    expect(active.size).toBe(0);

    fail = false;
    await startEvents();
    expect(active.size).toBe(4);
    for (const [listener, event] of active) {
      if (event === 'notificationClicked') listener({ title: null, body: null, data: {} });
    }
    expect(
      log.mock.calls.filter(([message]) => message.includes('notificationClicked'))
    ).toHaveLength(1);
    removeListeners();
    expect(active.size).toBe(0);
  }
);
