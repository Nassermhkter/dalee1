import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  X,
  Trash2,
  MapPin,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useAssistant } from '../../context/AssistantContext.tsx';
import { useMascot } from '../../context/MascotContext.tsx';
import { Link } from '../../lib/router.tsx';
import { AD_TYPE_LABELS, formatPrice } from '../../lib/format.ts';
import { SafeImage } from './SafeImage.tsx';
import { DaleelMascot } from './DaleelMascot.tsx';

function renderFormattedText(text: string): React.ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function DaleelAssistantWidget() {
  const { aiAssistant } = usePlatform();
  const {
    isOpen,
    setIsOpen,
    messages,
    isLoading,
    routeContext,
    sendMessage,
    clearMessages,
  } = useAssistant();
  const { settings: mascotSettings, activeExpression, activeMessage } = useMascot();

  const [input, setInput] = useState('');
  const [bubbleDismissed, setBubbleDismissed] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);

  useEffect(() => {
    if (activeMessage) {
      setBubbleDismissed(false);
    }
  }, [activeMessage, activeExpression.identifier]);

  useEffect(() => {
    if (isOpen && (messages.length > prevMsgCountRef.current || isLoading)) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevMsgCountRef.current = messages.length;
  }, [isOpen, messages.length, isLoading]);

  if (!aiAssistant.enabled) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (!val || isLoading) return;
    setInput('');
    await sendMessage(val);
  };

  const quickChips: string[] = [];
  if (routeContext.adSlug) {
    quickChips.push('لخّص لي تفاصيل هذا الإعلان ومعلومات التواصل');
  } else if (routeContext.searchQuery || routeContext.categorySlug || routeContext.city) {
    quickChips.push('لخّص لي أبرز الإعلانات المطابقة لهذا البحث');
  }
  for (const q of aiAssistant.suggestedQuestions || []) {
    if (!quickChips.includes(q) && quickChips.length < 4) {
      quickChips.push(q);
    }
  }

  const showFloatingButton =
    mascotSettings.floatingButtonEnabled &&
    (mascotSettings.mobileVisibility || mascotSettings.desktopVisibility);

  const visibilityClass =
    !mascotSettings.mobileVisibility && mascotSettings.desktopVisibility
      ? 'hidden md:inline-flex'
      : mascotSettings.mobileVisibility && !mascotSettings.desktopVisibility
      ? 'inline-flex md:hidden'
      : 'inline-flex';

  const positionClass =
    mascotSettings.buttonPosition === 'bottom_right'
      ? 'bottom-[calc(76px+env(safe-area-inset-bottom))] right-3 md:bottom-6 md:right-6'
      : 'bottom-[calc(76px+env(safe-area-inset-bottom))] left-3 md:bottom-6 md:left-6';

  const panelPositionClass =
    mascotSettings.buttonPosition === 'bottom_right'
      ? 'inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-6 md:right-6'
      : 'inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-6 md:left-6';

  const bubbleAlignClass =
    mascotSettings.buttonPosition === 'bottom_right'
      ? 'bottom-[calc(132px+env(safe-area-inset-bottom))] right-3 md:bottom-[86px] md:right-6'
      : 'bottom-[calc(132px+env(safe-area-inset-bottom))] left-3 md:bottom-[86px] md:left-6';

  const mascotButtonSize =
    mascotSettings.mascotSize === 'lg'
      ? 'w-11 h-11 sm:w-12 sm:h-12'
      : mascotSettings.mascotSize === 'sm'
      ? 'w-7 h-7 sm:w-8 sm:h-8'
      : 'w-9 h-9 sm:w-10 sm:h-10';

  return (
    <>
      {/* Optional unobtrusive active emotion message bubble above floating button */}
      {!isOpen &&
        showFloatingButton &&
        mascotSettings.enabled &&
        activeMessage &&
        !bubbleDismissed && (
          <div
            className={`fixed ${bubbleAlignClass} z-40 max-w-[260px] bg-white text-slate-900 border border-slate-200 rounded-2xl px-3 py-2 shadow-lg text-xs font-semibold leading-relaxed flex items-start gap-2 ${
              !mascotSettings.mobileVisibility ? 'hidden md:flex' : !mascotSettings.desktopVisibility ? 'flex md:hidden' : 'flex'
            }`}
          >
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="text-right flex-1 hover:text-slate-700"
            >
              {activeMessage}
            </button>
            <button
              type="button"
              onClick={() => setBubbleDismissed(true)}
              aria-label="إغلاق الرسالة"
              className="text-slate-400 hover:text-slate-700 p-0.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* Existing Floating Trigger Button — Mascot replaces Sparkles icon cleanly */}
      {!isOpen && showFloatingButton && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={`فتح المساعد الذكي ${aiAssistant.name}`}
          className={`fixed ${positionClass} z-40 ${visibilityClass} items-center gap-2 ps-2.5 pe-3.5 py-1.5 sm:ps-3 sm:pe-4 sm:py-2 min-h-[44px] rounded-full sm:rounded-2xl bg-slate-900/95 hover:bg-slate-800 backdrop-blur-sm text-white shadow-lg border border-slate-700/60 transition-all hover:-translate-y-0.5 active:scale-95`}
        >
          {mascotSettings.enabled ? (
            <span
              className={`${mascotButtonSize} rounded-full sm:rounded-xl bg-white/10 flex items-center justify-center shrink-0 overflow-visible`}
            >
              <DaleelMascot
                expression={activeExpression}
                animationEnabled={mascotSettings.animationEnabled}
                animationSpeed={mascotSettings.animationSpeed}
                size={mascotSettings.mascotSize === 'lg' ? 'md' : mascotSettings.mascotSize === 'sm' ? 'xs' : 'sm'}
                decorative
              />
            </span>
          ) : (
            <span className="w-7 h-7 rounded-full sm:rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
          )}
          <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
            اسأل {aiAssistant.name}
          </span>
        </button>
      )}

      {/* Assistant Chat Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={`المساعد الذكي ${aiAssistant.name}`}
          className={`fixed ${panelPositionClass} md:w-[400px] z-50 bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col max-h-[72vh] md:max-h-[560px] overflow-hidden`}
        >
          {/* Header */}
          <div className="bg-[#F1F5F9] border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {mascotSettings.enabled ? (
                <div className="w-10 h-10 rounded-2xl bg-slate-900/95 flex items-center justify-center shrink-0 p-0.5 shadow-2xs">
                  <DaleelMascot
                    expression={activeExpression}
                    animationEnabled={mascotSettings.animationEnabled}
                    animationSpeed={mascotSettings.animationSpeed}
                    size="sm"
                    decorative
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold text-slate-900 truncate">
                  المساعد {aiAssistant.name}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {activeMessage || 'مساعدك الذكي لكل ما يخص المنصة وإعلاناتها'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearMessages}
                  title="بدء محادثة جديدة"
                  aria-label="بدء محادثة جديدة"
                  className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="تصغير المساعد"
                title="تصغير المساعد"
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]">
            {/* Welcome Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {aiAssistant.welcomeMessage}
              </p>

              {quickChips.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isLoading}
                      onClick={() => sendMessage(chip)}
                      className="text-right text-[11px] font-semibold px-3 py-2 min-h-[36px] rounded-xl bg-[#F1F5F9] hover:bg-slate-200/80 text-slate-800 border border-slate-200 transition-colors disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Conversation Messages */}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white rounded-tr-sm'
                      : msg.error
                      ? 'bg-red-50 text-red-700 border border-red-200 rounded-tl-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm shadow-2xs'
                  }`}
                >
                  {msg.error && (
                    <div className="flex items-center gap-1.5 font-bold mb-1 text-xs">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>تنبيه</span>
                    </div>
                  )}
                  {renderFormattedText(msg.text)}
                </div>

                {/* Grounded Recommended Ads Cards */}
                {msg.role === 'assistant' &&
                  msg.recommendedAds &&
                  msg.recommendedAds.length > 0 && (
                    <div className="w-full max-w-[95%] mt-2 space-y-2">
                      <div className="text-[11px] font-bold text-slate-500 px-1">
                        إعلانات ذات صلة من المنصة:
                      </div>
                      {msg.recommendedAds.map((ad) => (
                        <Link
                          key={ad.id}
                          to={`/ad/${encodeURIComponent(ad.slug)}`}
                          onClick={() => {
                            if (typeof window !== 'undefined' && window.innerWidth < 768) {
                              setIsOpen(false);
                            }
                          }}
                          className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 transition-colors shadow-2xs group"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F1F5F9] shrink-0">
                            <SafeImage
                              src={ad.mainImage}
                              alt={ad.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                              <span className="font-semibold text-slate-700">
                                {AD_TYPE_LABELS[ad.advertisementType] || 'إعلان'}
                              </span>
                              {ad.city && (
                                <span className="inline-flex items-center gap-0.5">
                                  · <MapPin className="w-2.5 h-2.5" />
                                  {ad.city}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 truncate group-hover:underline">
                              {ad.title}
                            </div>
                            {ad.price && (
                              <div className="text-[11px] font-extrabold text-slate-800 tabular-nums">
                                {formatPrice(ad.price, ad.currency)}
                              </div>
                            )}
                          </div>
                          <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-slate-900 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}

                {/* Follow-up Suggestions */}
                {msg.role === 'assistant' &&
                  msg.followUpSuggestions &&
                  msg.followUpSuggestions.length > 0 && (
                    <div className="w-full max-w-[95%] flex flex-wrap gap-1.5 mt-2">
                      {msg.followUpSuggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          disabled={isLoading}
                          onClick={() => sendMessage(s)}
                          className="text-right text-[11px] font-medium px-2.5 py-1.5 min-h-[34px] rounded-xl bg-white hover:bg-[#F1F5F9] text-slate-700 border border-slate-200 transition-colors disabled:opacity-50"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-end">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3.5 py-2.5 inline-flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700" />
                  <span>يبحث {aiAssistant.name} في بيانات المنصة...</span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border-t border-slate-200 p-3 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`اسأل ${aiAssistant.name} عن أي إعلان، وظيفة، عرض، خدمة، أو استفسار...`}
              disabled={isLoading}
              maxLength={1000}
              className="flex-1 h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="إرسال"
              className="w-11 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
