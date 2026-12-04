import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AdType, AiChatMessage } from '../types/daleel.ts';
import { useRouter } from '../lib/router.tsx';
import { usePlatform } from './PlatformContext.tsx';
import { useMascot } from './MascotContext.tsx';

export interface AssistantRequestContext {
  adSlug?: string;
  searchQuery?: string;
  categorySlug?: string;
  city?: string;
  adType?: AdType;
}

interface AssistantContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  messages: AiChatMessage[];
  isLoading: boolean;
  routeContext: AssistantRequestContext;
  openAssistant: (autoPrompt?: string, customContext?: AssistantRequestContext) => void;
  sendMessage: (text: string, customContext?: AssistantRequestContext) => Promise<void>;
  clearMessages: () => void;
}

const AssistantContext = createContext<AssistantContextValue>({
  isOpen: false,
  setIsOpen: () => {},
  messages: [],
  isLoading: false,
  routeContext: {},
  openAssistant: () => {},
  sendMessage: async () => {},
  clearMessages: () => {},
});

const VALID_AD_TYPES = new Set<string>(['job', 'product', 'store', 'real_estate', 'service', 'general']);

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const { pathname, search } = useRouter();
  const { aiAssistant } = usePlatform();
  const { triggerMascotEvent, clearMascotEvent } = useMascot();

  const [isOpen, setIsOpenState] = useState<boolean>(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesRef = useRef<AiChatMessage[]>([]);
  messagesRef.current = messages;

  const setIsOpen = useCallback(
    (open: boolean) => {
      setIsOpenState(open);
      if (open) {
        triggerMascotEvent('assistant_open');
      }
    },
    [triggerMascotEvent]
  );

  const routeContext = useMemo<AssistantRequestContext>(() => {
    const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    const params = new URLSearchParams(search);
    const ctx: AssistantRequestContext = {};

    if (cleanPath.startsWith('/ad/')) {
      const slug = cleanPath.slice('/ad/'.length);
      if (slug) ctx.adSlug = decodeURIComponent(slug);
    } else if (cleanPath.startsWith('/category/')) {
      const slug = cleanPath.slice('/category/'.length);
      if (slug) ctx.categorySlug = decodeURIComponent(slug);
    }

    const q = params.get('q')?.trim();
    if (q) ctx.searchQuery = q;
    const cat = params.get('category')?.trim();
    if (cat && !ctx.categorySlug) ctx.categorySlug = cat;
    const city = params.get('city')?.trim();
    if (city) ctx.city = city;
    const type = params.get('type')?.trim();
    if (type && VALID_AD_TYPES.has(type)) ctx.adType = type as AdType;

    return ctx;
  }, [pathname, search]);

  const sendMessage = useCallback(
    async (text: string, customContext?: AssistantRequestContext) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;

      const userMsg: AiChatMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: trimmed,
        createdAt: new Date().toISOString(),
      };

      const prevHistory = messagesRef.current
        .filter((m) => !m.error)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      triggerMascotEvent('assistant_processing', { force: true });

      const searchingTimer = window.setTimeout(() => {
        triggerMascotEvent('assistant_searching', { force: true });
      }, 650);

      try {
        const mergedContext = { ...routeContext, ...(customContext || {}) };
        const res = await fetch('/api/public/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: prevHistory,
            context: mergedContext,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `تعذر الحصول على رد من ${aiAssistant.name}`);
        }

        const replyText: string = data.reply || 'عذراً، لم أتمكن من صياغة إجابة.';
        const recAds = Array.isArray(data.recommendedAds) ? data.recommendedAds : [];

        const botMsg: AiChatMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: replyText,
          recommendedAds: recAds,
          followUpSuggestions: Array.isArray(data.followUpSuggestions)
            ? data.followUpSuggestions
            : [],
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, botMsg]);

        clearMascotEvent('assistant_processing');
        clearMascotEvent('assistant_searching');

        const looksEmpty =
          recAds.length === 0 &&
          /لا تتوفر|لم أجد|عذراً،\s*لم\s*أتمكن|لا توجد إعلانات مطابقة/i.test(replyText);
        triggerMascotEvent(looksEmpty ? 'assistant_no_answer' : 'assistant_success', {
          force: true,
        });
      } catch (err: any) {
        const errMsg: AiChatMessage = {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err?.message || 'حدث خطأ أثناء الاتصال بالمساعد الذكي.',
          error: true,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errMsg]);
        clearMascotEvent('assistant_processing');
        clearMascotEvent('assistant_searching');
        triggerMascotEvent('assistant_error', { force: true });
      } finally {
        window.clearTimeout(searchingTimer);
        setIsLoading(false);
      }
    },
    [isLoading, routeContext, aiAssistant.name, triggerMascotEvent, clearMascotEvent]
  );

  const openAssistant = useCallback(
    (autoPrompt?: string, customContext?: AssistantRequestContext) => {
      setIsOpen(true);
      if (autoPrompt && autoPrompt.trim()) {
        void sendMessage(autoPrompt, customContext);
      }
    },
    [setIsOpen, sendMessage]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return (
    <AssistantContext.Provider
      value={{
        isOpen,
        setIsOpen,
        messages,
        isLoading,
        routeContext,
        openAssistant,
        sendMessage,
        clearMessages,
      }}
    >
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistant() {
  return useContext(AssistantContext);
}
