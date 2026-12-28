import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMessageSignature } from './useMessageSignature';

const auth: { user: Record<string, unknown> | null } = { user: null };

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: auth.user }),
}));

const PREFERENCE_KEY = 'message_signature_enabled';

const setUser = (roleKey: string, attrs: Record<string, unknown> = {}) => {
  auth.user = {
    name: 'Rebeca Souza',
    display_name: 'Rebeca',
    message_signature: 'Rebeca Kaiabí',
    role: { key: roleKey },
    ...attrs,
  };
};

describe('useMessageSignature', () => {
  beforeEach(() => {
    localStorage.clear();
    auth.user = null;
  });

  describe('agent', () => {
    it('signs even when the browser has the old preference turned off', () => {
      localStorage.setItem(PREFERENCE_KEY, 'false');
      setUser('agent');
      const { result } = renderHook(() => useMessageSignature());

      expect(result.current.isSignatureRequired).toBe(true);
      expect(result.current.isSignatureEnabled).toBe(true);
      expect(result.current.appendSignatureIfEnabled('<p>Oi</p>')).toBe(
        '<p><strong>Rebeca Kaiabí:</strong> Oi</p>',
      );
    });

    it('cannot toggle the signature off', () => {
      setUser('agent');
      const { result } = renderHook(() => useMessageSignature());

      act(() => result.current.toggleSignature());

      expect(result.current.isSignatureEnabled).toBe(true);
      expect(localStorage.getItem(PREFERENCE_KEY)).toBeNull();
    });

    it.each([
      [{ message_signature: '' }, 'Rebeca'],
      [{ message_signature: '   ' }, 'Rebeca'],
      [{ message_signature: null, display_name: null }, 'Rebeca Souza'],
    ])('falls back to the user name when the signature is blank (%o)', (attrs, expected) => {
      setUser('agent', attrs);
      const { result } = renderHook(() => useMessageSignature());

      expect(result.current.hasSignature).toBe(true);
      expect(result.current.appendSignatureIfEnabled('Oi')).toBe(`*${expected}:* Oi`);
    });

    it('does not expose the fallback name when it is not allowed (public comments)', () => {
      setUser('agent', { message_signature: '' });
      const { result } = renderHook(() => useMessageSignature({ allowNameFallback: false }));

      expect(result.current.hasSignature).toBe(false);
      expect(result.current.appendSignatureIfEnabled('<p>Oi</p>')).toBe('<p>Oi</p>');
    });
  });

  describe('administrator', () => {
    it('starts disabled and can still toggle', () => {
      setUser('administrator');
      const { result } = renderHook(() => useMessageSignature());

      expect(result.current.isSignatureRequired).toBe(false);
      expect(result.current.appendSignatureIfEnabled('Oi')).toBe('Oi');

      act(() => result.current.toggleSignature());
      expect(result.current.appendSignatureIfEnabled('Oi')).toBe('*Rebeca Kaiabí:* Oi');
      expect(localStorage.getItem(PREFERENCE_KEY)).toBe('true');

      act(() => result.current.toggleSignature());
      expect(result.current.isSignatureEnabled).toBe(false);
    });

    it('does not fall back to the name', () => {
      localStorage.setItem(PREFERENCE_KEY, 'true');
      setUser('administrator', { message_signature: '' });
      const { result } = renderHook(() => useMessageSignature());

      expect(result.current.hasSignature).toBe(false);
      expect(result.current.appendSignatureIfEnabled('Oi')).toBe('Oi');
    });
  });

  it.each(['', '<p></p>', '<p>&nbsp;</p>'])('does not sign content without text (%j)', content => {
    setUser('agent');
    const { result } = renderHook(() => useMessageSignature());
    expect(result.current.appendSignatureIfEnabled(content)).toBe(content);
  });

  it('does not sign twice, but signs text that merely starts with the same name', () => {
    setUser('agent', { message_signature: 'Ana' });
    const { result } = renderHook(() => useMessageSignature());

    const signed = result.current.appendSignatureIfEnabled('<p>Anabela comprou</p>');
    expect(signed).toBe('<p><strong>Ana:</strong> Anabela comprou</p>');
    expect(result.current.appendSignatureIfEnabled(signed)).toBe(signed);
  });
});
