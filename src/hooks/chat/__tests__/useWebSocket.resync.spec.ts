import { it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const h = vi.hoisted(() => ({ callbacks: [] as Array<{ connected: () => void }> }));

vi.mock('@rails/actioncable', () => ({
  createConsumer: () => ({
    subscriptions: {
      create: (_params: unknown, callbacks: { connected: () => void }) => {
        h.callbacks.push(callbacks);
        return { perform: vi.fn(), unsubscribe: vi.fn() };
      },
    },
    disconnect: vi.fn(),
  }),
}));

import { useWebSocket } from '../useWebSocket';
import { REALTIME_RESYNC_EVENT } from '@/services/chat/websocket/realtimeResync';

it('asks for a resync when a refreshed token replaces the live socket, not on the first connect', async () => {
  const onResync = vi.fn();
  window.addEventListener(REALTIME_RESYNC_EVENT, onResync);
  const { rerender, unmount } = renderHook(
    ({ accessToken }) => useWebSocket('user-1', 'pubsub', { accessToken }),
    { initialProps: { accessToken: 'token-1' } },
  );

  act(() => h.callbacks[0].connected());
  expect(onResync).not.toHaveBeenCalled();

  rerender({ accessToken: 'token-2' });
  expect(h.callbacks).toHaveLength(2);
  act(() => h.callbacks[1].connected());
  expect(onResync).toHaveBeenCalledTimes(1);

  unmount();
  window.removeEventListener(REALTIME_RESYNC_EVENT, onResync);
});
