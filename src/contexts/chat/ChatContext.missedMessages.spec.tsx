import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import type { Conversation, ConversationFilter } from '@/types/chat/api';

const h = vi.hoisted(() => ({
  handlers: {} as Record<string, ((data: unknown) => void) | undefined>,
  getConversations: vi.fn(),
  getConversation: vi.fn(),
  filterConversations: vi.fn(),
  markAsRead: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock('@/hooks/chat/useWebSocket', () => ({
  useWebSocket: (_userId: string, _token: string, opts: { handlers?: typeof h.handlers }) => {
    h.handlers = opts?.handlers ?? {};
    return { isConnected: true, sendTypingOn: vi.fn(), sendTypingOff: vi.fn() };
  },
}));
vi.mock('@/contexts/AuthContext', () => {
  const auth = { user: { id: 'user-1', pubsub_token: 'token-1' } };
  return { useAuth: () => auth };
});
vi.mock('@/hooks/useLanguage', () => {
  const t = (key: string) => key;
  return { useLanguage: () => ({ t }) };
});
vi.mock('sonner', () => ({
  toast: { info: h.toastInfo, error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock('@/services/chat/chatService', () => ({
  chatService: {
    getConversations: h.getConversations,
    getConversation: h.getConversation,
    filterConversations: h.filterConversations,
    markConversationAsRead: vi.fn().mockResolvedValue({}),
  },
}));
vi.mock('@/services/conversations/conversationService', () => ({
  conversationAPI: {
    getUnansweredCount: vi.fn().mockResolvedValue({ unanswered_count: 0 }),
    markAsRead: h.markAsRead,
  },
}));

import { ChatProvider, useChatContext } from './ChatContext';
import { requestRealtimeResync } from '@/services/chat/websocket/realtimeResync';

let chat: ReturnType<typeof useChatContext>;
const Probe = () => {
  chat = useChatContext();
  return null;
};

const conv = (id: string, extra: Partial<Conversation> = {}) =>
  ({
    id,
    uuid: id,
    status: 'pending',
    unread_count: 0,
    last_activity_at: 1000,
    contact: { id: `contact-${id}`, name: id },
    ...extra,
  }) as unknown as Conversation;

const pagination = { page: 1, page_size: 25, total: 1, total_pages: 1 };
const page = (data: Conversation[]) => ({ success: true, data, meta: { pagination } });
const filter = (attribute_key: string, value: string) =>
  ({
    attribute_key,
    filter_operator: 'equal_to',
    values: [value],
    query_operator: 'and',
  }) as ConversationFilter;

const frame = (conversationId: string, id = `msg-${conversationId}`) => ({
  id,
  content: 'oi',
  message_type: 0,
  created_at: 2000,
  conversation_id: conversationId,
  conversation: { id: conversationId, last_activity_at: 2000, unread_count: 1 },
  sender: { id: 'contact', name: 'Cliente', type: 'contact' },
});

const ids = () => chat.conversations.state.conversations.map(c => c.id);

const mount = async () => {
  render(
    <ChatProvider>
      <Probe />
    </ChatProvider>,
  );
  await act(async () => {
    chat.conversations.setConversations([conv('listed')], pagination);
  });
};

describe('messages the agent used to see only after F5', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    h.getConversation.mockReset();
    h.getConversations.mockReset().mockResolvedValue(page([]));
    h.markAsRead.mockResolvedValue({});
  });

  afterEach(() => vi.useRealTimers());

  it('surfaces a waiting conversation that was not loaded, with badge and alert', async () => {
    h.getConversation.mockResolvedValue({ data: conv('unlisted', { unread_count: 4 }) });
    await mount();

    await act(async () => h.handlers.onMessageCreated?.(frame('unlisted')));

    expect(ids()).toContain('unlisted');
    expect(chat.conversations.getUnreadCount('unlisted')).toBe(4);
    expect(h.toastInfo).toHaveBeenCalledTimes(1);
  });

  it('does not surface nor announce a conversation outside the active filter', async () => {
    h.getConversation.mockResolvedValue({ data: conv('unlisted', { inbox_id: 'inbox-2' }) });
    await mount();
    await act(async () => chat.filters.setFilters([filter('inbox_id', 'inbox-1')]));

    await act(async () => h.handlers.onMessageCreated?.(frame('unlisted')));

    expect(h.getConversation).toHaveBeenCalled();
    expect(ids()).not.toContain('unlisted');
    expect(h.toastInfo).not.toHaveBeenCalled();
  });

  it('lets the server decide when the filter cannot be evaluated locally', async () => {
    await mount();
    await act(async () => chat.filters.setFilters([filter('unanswered', 'true')]));

    await act(async () => h.handlers.onMessageCreated?.(frame('unlisted')));

    expect(h.getConversation).not.toHaveBeenCalled();
    expect(h.getConversations).toHaveBeenCalledTimes(1);
    expect(ids()).not.toContain('unlisted');
  });

  it('refetches once for messages that arrive while the conversation is loading', async () => {
    let release: (value: unknown) => void = () => {};
    h.getConversation
      .mockImplementationOnce(() => new Promise(resolve => (release = resolve)))
      .mockResolvedValue({ data: conv('unlisted', { unread_count: 3 }) });
    await mount();

    await act(async () => {
      h.handlers.onMessageCreated?.(frame('unlisted', 'm1'));
      h.handlers.onMessageCreated?.(frame('unlisted', 'm2'));
      h.handlers.onMessageCreated?.(frame('unlisted', 'm3'));
    });
    await act(async () => release({ data: conv('unlisted', { unread_count: 1 }) }));

    expect(h.getConversation).toHaveBeenCalledTimes(2);
    expect(chat.conversations.getUnreadCount('unlisted')).toBe(3);
  });

  it('shows the message in the open conversation even when a filter hides it from the list', async () => {
    h.getConversation.mockResolvedValue({ data: conv('listed', { unread_count: 1 }) });
    await mount();
    await act(async () => chat.conversations.selectConversation('listed'));
    await act(async () => chat.conversations.removeConversation('listed'));

    await act(async () => h.handlers.onMessageCreated?.(frame('listed')));

    expect(chat.messages.getMessages('listed').map(m => m.id)).toEqual(['msg-listed']);
    expect(chat.conversations.getUnreadCount('listed')).toBe(0);
    expect(h.toastInfo).not.toHaveBeenCalled();
  });

  it('loads the new tab when it changes during a load, and drops the older response', async () => {
    let release: (value: unknown) => void = () => {};
    h.getConversations
      .mockReset()
      .mockImplementationOnce(() => new Promise(resolve => (release = resolve)))
      .mockResolvedValue(page([conv('waiting')]));
    await mount();

    await act(async () => void chat.conversations.loadConversations({ status: 'open' }));
    await act(async () => void chat.conversations.loadConversations({ status: 'pending' }));
    await act(async () => release(page([conv('attending', { status: 'open' })])));

    expect(h.getConversations.mock.calls[1][0]).toMatchObject({ status: 'pending' });
    expect(ids()).toEqual(['waiting']);
    expect(chat.conversations.state.conversationsLoading).toBe(false);
  });

  it('a resync restores the unread badge over an old local read mark', async () => {
    localStorage.setItem('crm-chat-state', JSON.stringify({ readConversations: { listed: true } }));
    h.getConversations.mockResolvedValue(page([conv('listed', { unread_count: 3 })]));
    await mount();

    await act(async () => chat.conversations.refreshConversations());

    expect(chat.conversations.getUnreadCount('listed')).toBe(3);
    expect(JSON.parse(localStorage.getItem('crm-chat-state')!).readConversations.listed).toBeUndefined();
  });

  it('postpones, instead of dropping, a resync requested right after another', async () => {
    await mount();
    vi.useFakeTimers();

    await act(async () => requestRealtimeResync('visible'));
    await act(async () => requestRealtimeResync('reconnected'));
    expect(h.getConversations).toHaveBeenCalledTimes(1);

    await act(async () => vi.advanceTimersByTimeAsync(3100));
    expect(h.getConversations).toHaveBeenCalledTimes(2);
  });
});
