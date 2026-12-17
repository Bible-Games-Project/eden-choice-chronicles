import { Gem, X, RotateCcw, AlertCircle, CheckCircle2 } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { useStoryTitle } from "@/hooks/useStoryTitle";
import { useEffect } from "react";
import type { TranslationKey } from "@/lib/i18n";
import redSeaBg from "@/assets/scenes/red-sea/sea-parted.jpg";
import mosesSprite from "@/assets/sprites/red-sea/moses-staff-raised.webp";
import davidBg from "@/assets/scenes/david-goliath/valley-elah.jpg";
import davidSprite from "@/assets/sprites/david-goliath/david-sling.webp";
import emptyTombBg from "@/assets/scenes/empty-tomb/radiant-tomb.jpg";
import jesusRisenSprite from "@/assets/sprites/empty-tomb/jesus-risen.webp";

// Stories the player has not reached yet, shown as a teaser of the full game.
const PREVIEW_STORIES = [
  { id: "crossing-red-sea", title: "Crossing the Red Sea", background: redSeaBg, sprite: mosesSprite },
  { id: "david-goliath", title: "David and Goliath", background: davidBg, sprite: davidSprite },
  { id: "empty-tomb", title: "Empty Tomb", background: emptyTombBg, sprite: jesusRisenSprite },
];

const FEATURES: TranslationKey[] = [
  "paywallFeatureStories",
  "paywallFeatureFamily",
  "paywallFeatureOffline",
];

interface PaywallProps {
  /** True when opened right after finishing the last free story of a Testament */
  justFinishedFreeStories: boolean;
  /** Localized store price (e.g. "4,99 €"); the button omits it when unknown */
  priceString: string | null;
  /** Called when user explicitly dismisses the paywall */
  onClose: () => void;
  onPurchase: () => Promise<void>;
  onRestore: () => Promise<void>;
  isLoading: boolean;
  /** Error message to display (if any) */
  error?: string | null;
  /** Callback to clear error */
  onClearError?: () => void;
  /** Whether the purchase just completed successfully */
  purchased?: boolean;
}

const PreviewCard = ({ id, title, background, sprite }: (typeof PREVIEW_STORIES)[number]) => {
  const translatedTitle = useStoryTitle(id);
  return (
    <div className="flex flex-col items-center gap-1.5 min-w-0">
      <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden border border-gold/25">
        <img src={background} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <img src={sprite} alt="" className="absolute inset-x-0 bottom-0 w-full h-[80%] object-contain object-bottom" />
      </div>
      <span className="font-body text-[10px] leading-tight text-gold/70 text-center line-clamp-2">
        {translatedTitle || title}
      </span>
    </div>
  );
};

export const Paywall = ({
  justFinishedFreeStories,
  priceString,
  onClose,
  onPurchase,
  onRestore,
  isLoading,
  error,
  onClearError,
  purchased = false,
}: PaywallProps) => {
  const { t } = useSettings();

  // Auto-clear error after 5 seconds
  useEffect(() => {
    if (error && onClearError) {
      const timer = setTimeout(onClearError, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, onClearError]);

  // Auto-close after showing success screen
  useEffect(() => {
    if (purchased) {
      const timer = setTimeout(onClose, 2000);
      return () => clearTimeout(timer);
    }
  }, [purchased, onClose]);

  if (purchased) {
    return (
      <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="relative w-full max-w-sm rounded-2xl border border-gold/30 bg-[hsl(25,30%,8%)] shadow-[0_0_60px_hsl(43,75%,25%,0.3)] overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
          <div className="px-6 py-12 text-center">
            <div className="mb-5 flex justify-center">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-gold/20 blur-xl" />
                <div className="relative p-4 rounded-full bg-gold/15 border border-gold/40">
                  <CheckCircle2 className="w-8 h-8 text-gold" />
                </div>
              </div>
            </div>
            <h2 className="font-display text-2xl tracking-widest text-gold uppercase mb-3">
              {t("paywallSuccessTitle")}
            </h2>
            <p className="font-body text-sm text-primary-foreground/60 leading-relaxed">
              {t("paywallSuccessBody")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        className="relative w-full max-w-sm max-h-full overflow-y-auto rounded-2xl border border-gold/30 bg-[hsl(25,30%,8%)] shadow-[0_0_60px_hsl(43,75%,25%,0.3)]"
        style={{ maxHeight: "calc(100dvh - 2rem - env(safe-area-inset-top) - env(safe-area-inset-bottom))" }}
      >
        {/* Decorative top glow */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />

        {/* Close button */}
        <button
          onClick={onClose}
          aria-label={t("close")}
          className="absolute top-4 right-4 z-10 p-1.5 rounded-full text-gold/40 hover:text-gold hover:bg-gold/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 pt-7 pb-5 text-center">
          {/* Icon */}
          <div className="mb-4 flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-gold/20 blur-xl" />
              <div className="relative p-3 rounded-full bg-gold/15 border border-gold/40">
                <Gem className="w-6 h-6 text-gold" />
              </div>
            </div>
          </div>

          {/* Headline */}
          <h2 className="font-display text-2xl tracking-widest text-gold uppercase mb-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {t("paywallTitle")}
          </h2>

          <p className="font-body text-sm text-primary-foreground/60 mb-4 leading-relaxed">
            {t(justFinishedFreeStories ? "paywallIntroFinished" : "paywallIntroLocked")}
          </p>

          {/* What's waiting in the full game */}
          <div className="grid grid-cols-3 gap-2.5 mb-5">
            {PREVIEW_STORIES.map((story) => (
              <PreviewCard key={story.id} {...story} />
            ))}
          </div>

          {/* Features */}
          <ul className="mb-5 space-y-2 text-left">
            {FEATURES.map((key) => (
              <li key={key} className="flex items-start gap-2.5">
                <span className="mt-0.5 w-4 h-4 flex-shrink-0 rounded-full bg-gold/20 border border-gold/40 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold" />
                </span>
                <span className="font-body text-xs text-primary-foreground/70">{t(key)}</span>
              </li>
            ))}
          </ul>

          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="font-body text-xs text-red-200 leading-relaxed">{t(error as TranslationKey)}</p>
            </div>
          )}

          {/* CTA — shows the store price for the player's country when known */}
          <button
            onClick={() => void onPurchase()}
            disabled={isLoading}
            className="w-full py-3.5 px-6 rounded-xl bg-gold text-[hsl(25,30%,6%)] font-display tracking-wider uppercase text-sm font-bold hover:bg-gold/90 active:scale-[0.98] disabled:opacity-50 transition-all duration-150 shadow-[0_4px_24px_hsl(43,75%,55%,0.25)] mb-1.5"
          >
            {isLoading
              ? t("paywallButtonProcessing")
              : priceString
              ? t("paywallButtonUnlockPrice").replace("{price}", priceString)
              : t("paywallButtonUnlock")}
          </button>
          <p className="font-body text-[10px] text-primary-foreground/40 mb-2">{t("paywallFeature3")}</p>

          {/* Restore */}
          <button
            onClick={() => void onRestore()}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-1.5 py-2 text-gold/40 hover:text-gold/70 font-body text-xs tracking-wide transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-3 h-3" />
            {t("paywallRestore")}
          </button>
        </div>
      </div>
    </div>
  );
};
