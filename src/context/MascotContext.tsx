import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MascotEventRuleItem,
  MascotExpressionItem,
  MascotPriority,
  MascotSettingsConfig,
  MascotVerifiedTriggerPayload,
} from '../types/daleel.ts';
import { usePlatform } from './PlatformContext.tsx';
import { useCustomerAuth } from './CustomerAuthContext.tsx';
import { useRouter } from '../lib/router.tsx';
import { resolveApiUrl } from '../lib/http.ts';

const PRIORITY_RANK: Record<MascotPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const FRONTEND_TELEMETRY_ALLOWLIST = new Set<string>([
  'first_visit',
  'assistant_open',
  'assistant_processing',
  'assistant_searching',
  'assistant_preparing',
  'assistant_success',
  'assistant_error',
  'assistant_no_answer',
  'user_inactive',
]);

const MIN_DWELL_MS = 450;

export interface ActiveMascotState {
  expression: MascotExpressionItem;
  eventKey: string;
  rule: MascotEventRuleItem | null;
  priority: MascotPriority;
  customMessage: string | null;
  untilFinished: boolean;
  startedAt: number;
}

interface MascotContextValue {
  settings: MascotSettingsConfig;
  expressions: MascotExpressionItem[];
  activeState: ActiveMascotState;
  activeExpression: MascotExpressionItem;
  activeMessage: string | null;
  triggerMascotEvent: (
    eventKey: string,
    opts?: { customMessage?: string | null; force?: boolean }
  ) => void;
  clearMascotEvent: (eventKey: string) => void;
  triggerVerifiedMascotEvent: (payload: MascotVerifiedTriggerPayload) => void;
}

const FALLBACK_NEUTRAL_EXPRESSION: MascotExpressionItem = {
  id: 11,
  nameAr: 'عادي / محايد',
  identifier: 'neutral',
  imagePath: '/mascots/daleel_neutral.png',
  active: true,
  isSystem: true,
  sortOrder: 11,
};

const MascotContext = createContext<MascotContextValue>({
  settings: {
    enabled: true,
    floatingButtonEnabled: true,
    defaultExpression: 'neutral',
    idleExpression: 'relaxed',
    welcomeExpression: 'welcome',
    thinkingExpression: 'thinking',
    animationEnabled: true,
    animationSpeed: 'normal',
    mascotSize: 'md',
    mobileVisibility: true,
    desktopVisibility: true,
    greetingText: 'مرحباً بك! أنا دليل، مساعدك الذكي التفاعلي داخل المنصة.',
    buttonPosition: 'bottom_left',
  },
  expressions: [FALLBACK_NEUTRAL_EXPRESSION],
  activeState: {
    expression: FALLBACK_NEUTRAL_EXPRESSION,
    eventKey: 'no_active_event',
    rule: null,
    priority: 'low',
    customMessage: null,
    untilFinished: false,
    startedAt: 0,
  },
  activeExpression: FALLBACK_NEUTRAL_EXPRESSION,
  activeMessage: null,
  triggerMascotEvent: () => {},
  clearMascotEvent: () => {},
  triggerVerifiedMascotEvent: () => {},
});

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const { loaded, mascotBundle } = usePlatform();
  const { customer } = useCustomerAuth();
  const { pathname } = useRouter();

  const settings = mascotBundle.settings;
  const activeExpressions = useMemo(
    () =>
      mascotBundle.expressions.filter((e) => e.active).length > 0
        ? mascotBundle.expressions.filter((e) => e.active)
        : [FALLBACK_NEUTRAL_EXPRESSION],
    [mascotBundle.expressions]
  );

  const findExpression = useCallback(
    (identifier?: string | null, exprId?: number | null): MascotExpressionItem => {
      if (exprId) {
        const byId = activeExpressions.find((e) => e.id === exprId);
        if (byId) return byId;
      }
      if (identifier) {
        const byIdent = activeExpressions.find((e) => e.identifier === identifier);
        if (byIdent) return byIdent;
      }
      const def = activeExpressions.find((e) => e.identifier === settings.defaultExpression);
      if (def) return def;
      const neutral = activeExpressions.find((e) => e.identifier === 'neutral');
      if (neutral) return neutral;
      return activeExpressions[0] || FALLBACK_NEUTRAL_EXPRESSION;
    },
    [activeExpressions, settings.defaultExpression]
  );

  const buildDefaultState = useCallback(
    (useIdle = false): ActiveMascotState => {
      const targetIdent = useIdle ? settings.idleExpression : settings.defaultExpression;
      return {
        expression: findExpression(targetIdent),
        eventKey: 'no_active_event',
        rule: null,
        priority: 'low',
        customMessage: null,
        untilFinished: false,
        startedAt: Date.now(),
      };
    },
    [findExpression, settings.defaultExpression, settings.idleExpression]
  );

  const [activeState, setActiveState] = useState<ActiveMascotState>(() => buildDefaultState(false));
  const activeStateRef = useRef<ActiveMascotState>(activeState);
  activeStateRef.current = activeState;

  const heldUntilFinishedRef = useRef<Map<string, ActiveMascotState>>(new Map());
  const expiryTimerRef = useRef<number | null>(null);
  const dwellTimerRef = useRef<number | null>(null);
  const cooldownMapRef = useRef<Map<string, number>>(new Map());
  const seenNoncesRef = useRef<Set<string>>(new Set());
  const firstVisitSentRef = useRef(false);

  // Sync default expression when settings change and no active event holds
  useEffect(() => {
    if (activeStateRef.current.eventKey === 'no_active_event') {
      setActiveState(buildDefaultState(false));
    }
  }, [buildDefaultState]);

  // Lazy preload ONLY the 4 essential mascot expressions
  useEffect(() => {
    if (typeof window === 'undefined' || !settings.enabled) return;
    const essentialKeys = Array.from(
      new Set([
        settings.defaultExpression,
        settings.welcomeExpression,
        settings.thinkingExpression,
        settings.idleExpression,
      ])
    );
    const timer = window.setTimeout(() => {
      for (const key of essentialKeys) {
        const expr = activeExpressions.find((e) => e.identifier === key);
        if (expr?.imagePath) {
          const img = new Image();
          img.decoding = 'async';
          img.src = expr.imagePath;
        }
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    settings.enabled,
    settings.defaultExpression,
    settings.welcomeExpression,
    settings.thinkingExpression,
    settings.idleExpression,
    activeExpressions,
  ]);

  const sendFrontendTelemetry = useCallback((eventKey: string) => {
    if (!FRONTEND_TELEMETRY_ALLOWLIST.has(eventKey)) return;
    if (typeof window === 'undefined') return;
    void fetch(resolveApiUrl('/api/public/mascot/events'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventKey }),
      keepalive: true,
    }).catch(() => {});
  }, []);

  const revertToFallbackOrHeld = useCallback(() => {
    if (expiryTimerRef.current) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }

    // Check if an untilFinished state (like assistant_processing) is still held
    let topHeld: ActiveMascotState | null = null;
    for (const st of heldUntilFinishedRef.current.values()) {
      if (!topHeld || PRIORITY_RANK[st.priority] >= PRIORITY_RANK[topHeld.priority]) {
        topHeld = st;
      }
    }
    if (topHeld) {
      setActiveState({ ...topHeld, startedAt: Date.now() });
      return;
    }

    setActiveState(buildDefaultState(false));
  }, [buildDefaultState]);

  const resolveMatchingRule = useCallback(
    (eventKey: string, isVerifiedBackend = false): MascotEventRuleItem | null => {
      const candidates = mascotBundle.rules.filter(
        (r) => r.active && r.eventKey === eventKey
      );
      if (candidates.length === 0) return null;

      // Filter by conditions
      const valid = candidates.filter((rule) => {
        const cfg = rule.conditionConfig || {};
        if (cfg.requireAuth && !customer && !isVerifiedBackend) return false;
        if (cfg.routePrefix && !pathname.startsWith(cfg.routePrefix)) return false;
        return true;
      });

      const list = valid.length > 0 ? valid : candidates;
      // Pick highest priority among matching rules
      list.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
      return list[0];
    },
    [mascotBundle.rules, customer, pathname]
  );

  const applyCandidateState = useCallback(
    (candidate: ActiveMascotState, durationMs: number, skipDwellCheck = false) => {
      const current = activeStateRef.current;
      const now = Date.now();
      const incomingRank = PRIORITY_RANK[candidate.priority];
      const currentRank =
        current.eventKey === 'no_active_event' ? 0 : PRIORITY_RANK[current.priority];

      if (current.eventKey !== 'no_active_event' && incomingRank < currentRank) {
        // Higher priority event is active; if new one is untilFinished store it, else skip
        if (candidate.untilFinished) {
          heldUntilFinishedRef.current.set(candidate.eventKey, candidate);
        }
        return;
      }

      const elapsed = now - current.startedAt;
      const shouldWaitDwell =
        !skipDwellCheck &&
        candidate.priority !== 'critical' &&
        incomingRank === currentRank &&
        current.eventKey !== 'no_active_event' &&
        current.eventKey !== candidate.eventKey &&
        elapsed < MIN_DWELL_MS;

      const commit = () => {
        if (expiryTimerRef.current) {
          window.clearTimeout(expiryTimerRef.current);
          expiryTimerRef.current = null;
        }
        if (candidate.untilFinished) {
          heldUntilFinishedRef.current.set(candidate.eventKey, candidate);
          // Safety auto-expire after 60s so mascot never gets stuck indefinitely
          expiryTimerRef.current = window.setTimeout(() => {
            heldUntilFinishedRef.current.delete(candidate.eventKey);
            revertToFallbackOrHeld();
          }, 60_000);
        } else if (durationMs > 0) {
          expiryTimerRef.current = window.setTimeout(() => {
            revertToFallbackOrHeld();
          }, durationMs);
        }
        setActiveState({ ...candidate, startedAt: Date.now() });
      };

      if (dwellTimerRef.current) {
        window.clearTimeout(dwellTimerRef.current);
        dwellTimerRef.current = null;
      }

      if (shouldWaitDwell) {
        dwellTimerRef.current = window.setTimeout(commit, MIN_DWELL_MS - elapsed);
      } else {
        commit();
      }
    },
    [revertToFallbackOrHeld]
  );

  const clearMascotEvent = useCallback(
    (eventKey: string) => {
      heldUntilFinishedRef.current.delete(eventKey);
      if (activeStateRef.current.eventKey === eventKey) {
        revertToFallbackOrHeld();
      }
    },
    [revertToFallbackOrHeld]
  );

  const triggerMascotEvent = useCallback(
    (
      eventKey: string,
      opts?: { customMessage?: string | null; force?: boolean; isVerifiedBackend?: boolean }
    ) => {
      if (!settings.enabled) return;
      if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

      if (eventKey === 'no_active_event') {
        heldUntilFinishedRef.current.clear();
        revertToFallbackOrHeld();
        return;
      }

      const rule = resolveMatchingRule(eventKey, Boolean(opts?.isVerifiedBackend));

      // Built-in fallbacks if published rules are empty during early bootstrap
      const fallbackMap: Record<string, { ident: string; priority: MascotPriority; duration: number; untilFinished?: boolean }> = {
        first_visit: { ident: settings.welcomeExpression, priority: 'low', duration: 4200 },
        assistant_open: { ident: settings.welcomeExpression, priority: 'low', duration: 3000 },
        assistant_processing: { ident: settings.thinkingExpression, priority: 'medium', duration: 0, untilFinished: true },
        assistant_searching: { ident: 'curious', priority: 'medium', duration: 0, untilFinished: true },
        assistant_preparing: { ident: settings.thinkingExpression, priority: 'medium', duration: 0, untilFinished: true },
        assistant_success: { ident: 'happy', priority: 'medium', duration: 3500 },
        assistant_error: { ident: 'surprised', priority: 'critical', duration: 4500 },
        assistant_no_answer: { ident: settings.thinkingExpression, priority: 'medium', duration: 4000 },
        user_inactive: { ident: settings.idleExpression, priority: 'low', duration: 6000 },
      };

      const fb = fallbackMap[eventKey];
      if (!rule && !fb) return;

      const cooldownKey = rule ? `rule:${rule.id}` : `key:${eventKey}`;
      const cooldownMs = rule ? rule.cooldown : 1000;
      const now = Date.now();
      const lastFired = cooldownMapRef.current.get(cooldownKey) || 0;
      if (!opts?.force && cooldownMs > 0 && now - lastFired < cooldownMs) {
        return;
      }
      cooldownMapRef.current.set(cooldownKey, now);

      const untilFinished = Boolean(
        rule ? rule.conditionConfig?.untilFinished || rule.duration === 0 : fb?.untilFinished
      );
      const durationMs = rule ? rule.duration : fb?.duration || 3500;
      const priority: MascotPriority = rule ? rule.priority : fb?.priority || 'low';
      const expr = rule
        ? findExpression(rule.expressionIdentifier, rule.expressionId)
        : findExpression(fb?.ident);

      const candidate: ActiveMascotState = {
        expression: expr,
        eventKey,
        rule,
        priority,
        customMessage:
          opts?.customMessage !== undefined ? opts.customMessage : rule?.customMessage || null,
        untilFinished,
        startedAt: now,
      };

      applyCandidateState(candidate, durationMs, Boolean(opts?.force));
      if (!opts?.isVerifiedBackend) {
        sendFrontendTelemetry(eventKey);
      }
    },
    [
      settings.enabled,
      settings.welcomeExpression,
      settings.thinkingExpression,
      settings.idleExpression,
      pathname,
      resolveMatchingRule,
      findExpression,
      applyCandidateState,
      sendFrontendTelemetry,
      revertToFallbackOrHeld,
    ]
  );

  const triggerVerifiedMascotEvent = useCallback(
    (payload: MascotVerifiedTriggerPayload) => {
      if (!payload || !payload.eventKey) return;
      if (payload.nonce && seenNoncesRef.current.has(payload.nonce)) return;
      if (payload.nonce) {
        seenNoncesRef.current.add(payload.nonce);
      }
      triggerMascotEvent(payload.eventKey, {
        customMessage: payload.customMessage,
        force: true,
        isVerifiedBackend: true,
      });
    },
    [triggerMascotEvent]
  );

  // Listen to global verified mascot events dispatched by customerFetch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<MascotVerifiedTriggerPayload>).detail;
      if (detail?.eventKey) {
        triggerVerifiedMascotEvent(detail);
      }
    };
    window.addEventListener('daleel:mascot-verified-event', handler);
    return () => window.removeEventListener('daleel:mascot-verified-event', handler);
  }, [triggerVerifiedMascotEvent]);

  // First-visit welcome once per session on public routes
  useEffect(() => {
    if (!loaded || !settings.enabled || firstVisitSentRef.current) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

    firstVisitSentRef.current = true;
    try {
      const alreadyVisited = window.sessionStorage.getItem('daleel_mascot_first_visit_done');
      if (alreadyVisited) return;
      window.sessionStorage.setItem('daleel_mascot_first_visit_done', '1');
    } catch {
      // ignore storage errors
    }

    const t = window.setTimeout(() => {
      triggerMascotEvent('first_visit');
    }, 650);
    return () => window.clearTimeout(t);
  }, [loaded, settings.enabled, pathname, triggerMascotEvent]);

  // Inactivity detection based on user_inactive rule config
  useEffect(() => {
    if (typeof window === 'undefined' || !settings.enabled) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

    const inactiveRule = mascotBundle.rules.find(
      (r) => r.active && r.eventKey === 'user_inactive'
    );
    if (mascotBundle.rules.length > 0 && !inactiveRule) return;

    const sec = Math.max(15, inactiveRule?.conditionConfig?.inactivitySeconds || 90);
    let timerId: number | null = null;

    const resetIdleTimer = () => {
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        if (activeStateRef.current.eventKey === 'no_active_event') {
          triggerMascotEvent('user_inactive');
        }
      }, sec * 1000);
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      if (timerId) window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [settings.enabled, pathname, mascotBundle.rules, triggerMascotEvent]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (expiryTimerRef.current) window.clearTimeout(expiryTimerRef.current);
      if (dwellTimerRef.current) window.clearTimeout(dwellTimerRef.current);
    };
  }, []);

  const activeMessage = activeState.customMessage || null;

  return (
    <MascotContext.Provider
      value={{
        settings,
        expressions: activeExpressions,
        activeState,
        activeExpression: activeState.expression,
        activeMessage,
        triggerMascotEvent,
        clearMascotEvent,
        triggerVerifiedMascotEvent,
      }}
    >
      {children}
    </MascotContext.Provider>
  );
}

export function useMascot() {
  return useContext(MascotContext);
}
