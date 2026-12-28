import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_KEYS } from '@/constants/roles';

interface UseMessageSignatureOptions {
  /**
   * Usa o nome do agente quando ele não tem assinatura cadastrada. Desligar em
   * comentários públicos do Instagram: o backend só remove da resposta a
   * assinatura do perfil, então o nome substituto ficaria visível a todos.
   */
  allowNameFallback?: boolean;
}

/**
 * Hook para gerenciar o estado de ativar/desativar assinatura de mensagens
 * Similar ao useUISettings do Vue
 *
 * Para o papel Agent a assinatura é obrigatória: ignora a preferência salva no
 * navegador e, sem assinatura no perfil, usa o nome do usuário.
 */
export const useMessageSignature = ({
  allowNameFallback = true,
}: UseMessageSignatureOptions = {}) => {
  const { user } = useAuth();
  const [isPreferenceEnabled, setIsPreferenceEnabled] = useState<boolean>(false);

  const isSignatureRequired = user?.role?.key === ROLE_KEYS.AGENT;
  const isSignatureEnabled = isSignatureRequired || isPreferenceEnabled;

  // Carregar preferência do localStorage ao montar
  useEffect(() => {
    const savedPreference = localStorage.getItem('message_signature_enabled');
    if (savedPreference !== null) {
      setIsPreferenceEnabled(savedPreference === 'true');
    }
  }, []);

  // Toggle da assinatura
  const toggleSignature = useCallback(() => {
    if (isSignatureRequired) return;

    setIsPreferenceEnabled(prev => {
      const newValue = !prev;
      localStorage.setItem('message_signature_enabled', String(newValue));
      return newValue;
    });
  }, [isSignatureRequired]);

  // Obter assinatura do usuário
  const getSignature = useCallback(() => {
    const signature = user?.message_signature?.trim() || '';
    if (signature || !isSignatureRequired || !allowNameFallback) return signature;
    return user?.display_name?.trim() || user?.name?.trim() || '';
  }, [user, isSignatureRequired, allowNameFallback]);

  // Antepõe a assinatura (em negrito) ao início do conteúdo da mensagem se estiver habilitada
  const appendSignatureIfEnabled = useCallback(
    (content: string) => {
      if (!isSignatureEnabled) {
        return content;
      }

      const signature = getSignature();
      if (!signature) {
        return content;
      }

      // Arquivo sem texto: não envia uma legenda só com o nome.
      if (!content.replace(/<[^>]*>|&nbsp;/g, '').trim()) {
        return content;
      }

      // Ignora um "*" ou "<p><strong>" já presentes na frente, senão o guard
      // nunca reconhece um conteúdo que já recebeu o prefixo antes.
      const contentWithoutLeadingMarkup = content.trim().replace(/^(<p>)?(<strong>|\*)/i, '');
      // Exige o ":" do prefixo: um texto que só começa com o mesmo nome
      // ("Ana" / "Anabela comprou") ainda precisa ser assinado.
      if (contentWithoutLeadingMarkup.startsWith(`${signature}:`)) {
        return content;
      }

      const isHtml = /<[a-z][\s\S]*>/i.test(content);
      if (isHtml) {
        // Injeta dentro do primeiro <p> (se houver) pra ficar na mesma linha
        // da mensagem, em vez de um parágrafo próprio acima dela.
        const openingParagraphMatch = content.match(/^\s*<p[^>]*>/i);
        const prefix = `<strong>${signature}:</strong> `;
        if (openingParagraphMatch) {
          const tagLength = openingParagraphMatch[0].length;
          return content.slice(0, tagLength) + prefix + content.slice(tagLength);
        }
        return prefix + content;
      }

      return `*${signature}:* ${content}`;
    },
    [isSignatureEnabled, getSignature],
  );

  return {
    isSignatureEnabled,
    isSignatureRequired,
    toggleSignature,
    getSignature,
    appendSignatureIfEnabled,
    hasSignature: !!getSignature(),
  };
};
