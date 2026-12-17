import { useState, useEffect, useCallback } from "react";
import { Capacitor } from "@capacitor/core";
import type { Purchases as PurchasesType, CustomerInfo } from "@revenuecat/purchases-capacitor";
import { track } from "@/lib/analytics";

// ─── Configuration ────────────────────────────────────────────────────────────
// RevenueCat entitlement ID — must match exactly what you set in the dashboard
export const IAP_ENTITLEMENT_ID = "premium";

// 🔑 Replace these with your actual API keys from dashboard.revenuecat.com
// iOS  → App Store Connect → RevenueCat dashboard → "iOS" app
// Android → Google Play Console → RevenueCat dashboard → "Android" app
export const RC_API_KEY_IOS = "appl_ZFFfGYGlLGvatHTTNJPmLpVqzqo";
export const RC_API_KEY_ANDROID = "goog_IoPeJBnbRwwSPCWoopVxRqQeItT";
// ─────────────────────────────────────────────────────────────────────────────

// The last known purchase state and store price are cached so that a buyer who
// opens the game offline (or before RevenueCat answers) is never asked to buy
// again, and the paywall can show the price without a connection.
const PREMIUM_CACHE_KEY = "bible-journey-premium";
const PRICE_CACHE_KEY = "bible-journey-price";

export interface IAPState {
  /** Whether the current user owns the premium entitlement */
  hasPremium: boolean;
  /** Localized store price for this user's country (e.g. "4,99 €"), null if unknown */
  priceString: string | null;
  /** True while a purchase or restore is in progress */
  isLoading: boolean;
  /** Error message to display to user (null if no error) */
  error: string | null;
  /** Triggers the native purchase sheet for the default offering's first package */
  purchase: () => Promise<void>;
  /** Restores previous purchases (required button on iOS) */
  restore: () => Promise<void>;
  /** Clears the error message */
  clearError: () => void;
}

function getApiKey(): string {
  return Capacitor.getPlatform() === "ios" ? RC_API_KEY_IOS : RC_API_KEY_ANDROID;
}

function readCache(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeCache(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

const isPremium = (info: CustomerInfo) => IAP_ENTITLEMENT_ID in info.entitlements.active;

async function loadPurchases(): Promise<typeof PurchasesType> {
  const { Purchases } = await import("@revenuecat/purchases-capacitor");
  return Purchases;
}

export function useIAP(): IAPState {
  const [hasPremium, setHasPremiumState] = useState(() => readCache(PREMIUM_CACHE_KEY) === "true");
  const [priceString, setPriceString] = useState<string | null>(() => readCache(PRICE_CACHE_KEY));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only called with a confirmed answer from the store, never on network errors.
  const setHasPremium = useCallback((value: boolean) => {
    setHasPremiumState(value);
    writeCache(PREMIUM_CACHE_KEY, String(value));
  }, []);

  const checkEntitlement = useCallback(
    async (Purchases: typeof PurchasesType): Promise<boolean | null> => {
      try {
        const { customerInfo } = await Purchases.getCustomerInfo();
        const owned = isPremium(customerInfo);
        setHasPremium(owned);
        return owned;
      } catch (e) {
        console.warn("[IAP] Could not get customer info:", e);
        return null;
      }
    },
    [setHasPremium],
  );

  useEffect(() => {
    // Skip on web — RevenueCat requires a native Capacitor environment
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;

    void (async () => {
      try {
        const Purchases = await loadPurchases();
        await Purchases.configure({ apiKey: getApiKey() });
        if (cancelled) return;
        await checkEntitlement(Purchases);
        await Purchases.addCustomerInfoUpdateListener((info) => {
          if (!cancelled) setHasPremium(isPremium(info));
        });
        const offerings = await Purchases.getOfferings();
        const price = offerings.current?.availablePackages?.[0]?.product.priceString;
        if (price && !cancelled) {
          setPriceString(price);
          writeCache(PRICE_CACHE_KEY, price);
        }
      } catch (e) {
        console.warn("[IAP] Initialisation failed:", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [checkEntitlement, setHasPremium]);

  const purchase = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) {
      setError("iapErrorMobileOnly");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const Purchases = await loadPurchases();
      // Never charge twice: if the store already has the purchase, just unlock.
      if (await checkEntitlement(Purchases)) return;

      const offerings = await Purchases.getOfferings();
      const pkg = offerings.current?.availablePackages?.[0];
      if (!pkg) {
        console.warn("[IAP] No packages available in current offering");
        setError("iapErrorNoProducts");
        return;
      }
      track("purchase_started", { price: pkg.product.priceString, currency: pkg.product.currencyCode });
      const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
      const owned = isPremium(customerInfo);
      setHasPremium(owned);
      if (owned) {
        track("purchase_completed", { price: pkg.product.price, currency: pkg.product.currencyCode });
      }
    } catch (e: unknown) {
      // userCancelled is a normal case — don't show error
      const err = e as { userCancelled?: boolean; message?: string };
      if (err?.userCancelled) {
        track("purchase_cancelled");
      } else {
        console.error("[IAP] Purchase failed:", e);
        track("purchase_failed");
        setError("iapErrorPurchaseFailed");
      }
    } finally {
      setIsLoading(false);
    }
  }, [checkEntitlement, setHasPremium]);

  const restore = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) {
      setError("iapErrorRestoreMobileOnly");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const Purchases = await loadPurchases();
      const { customerInfo } = await Purchases.restorePurchases();
      const owned = isPremium(customerInfo);
      setHasPremium(owned);
      track("restore_completed", { found: owned });
      if (!owned) {
        setError("iapErrorNoPreviousPurchases");
      }
    } catch (e) {
      console.error("[IAP] Restore failed:", e);
      track("restore_failed");
      setError("iapErrorRestoreFailed");
    } finally {
      setIsLoading(false);
    }
  }, [setHasPremium]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return { hasPremium, priceString, isLoading, error, purchase, restore, clearError };
}
