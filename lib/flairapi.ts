import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { toast } from "sonner";
import i18n from "@/translations/i18n";
import { useSystemErrorStore } from "@/features/system-errors/SystemErrorStore";
import { useSubscriptionStore } from "@/features/subscriptions/SubscriptionStore";
import { saveSecureItem } from "@/misc/SecureStorage";

declare module "axios" {
  export interface AxiosRequestConfig {
    // Opts a request out of the global "Access Denied" dialog on a 403 — for
    // expected, self-explanatory guest-facing errors that already show their
    // own friendly message (see the response interceptor below, KAN-93).
    suppressPermissionDialog?: boolean;
  }
}

// VITE_ vars are inlined at build time — see Dockerfile.prod, which passes this
// through as a build ARG. Every features/*/service.ts imports this rather than
// hardcoding the API host, so a single env var controls every environment.
export const API_URL = import.meta.env.VITE_API_URL;
const baseUrl = `${API_URL}/auth/refresh`;

// The nprogress bar is shared with Vike's page-transition hooks, so both sides
// reference-count through this instead of calling NProgress directly — see lib/progressBar.ts.
import { holdProgress, releaseProgress } from "@/lib/progressBar";

// Use these when a specific endpoint needs a tighter or looser bound than the default.
// e.g. flairapi.get('/search', { timeout: Timeouts.SHORT })
export const Timeouts = {
  SHORT: 10_000,    // simple reads, autocomplete
  DEFAULT: 60_000,  // general API calls (matches axios.create default below)
  UPLOAD: 300_000,  // file / image uploads, bulk operations
} as const;

const flairapi = axios.create({
  withCredentials: true,
  timeout: Timeouts.DEFAULT,
  headers: {
    "x-client-type": "web",
  },
});

// Reads the (non-httpOnly, JS-readable) csrf_token cookie set by the API on
// login, and echoes it back as a header on every mutating request — see the
// backend's CsrfGuard for why: SameSite=None auth cookies ride along with
// cross-site requests, so a header only same-origin JS can read is what
// actually proves the request came from our own frontend.
export const getCsrfToken = (): string | null => {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
};

const getDedupeKey = (config: InternalAxiosRequestConfig): string | null => {
  const method = (config.method ?? "get").toLowerCase();
  if (!["get", "head"].includes(method)) return null;
  const params = config.params ? JSON.stringify(config.params) : "";
  return `${method}:${config.url ?? ""}:${params}`;
};

// Deduplicate identical in-flight GET/HEAD requests so concurrent callers share one
// network call. Exported so other axios instances that can't share this instance
// (e.g. features/station/station-api.ts, which uses Bearer-token device auth instead
// of flairapi's cookie session) get the same behavior without duplicating the logic.
export function attachRequestDedupe(instance: AxiosInstance): void {
  const inflightRequests = new Map<string, Promise<any>>();
  const capturedAdapter = instance.defaults.adapter;
  instance.defaults.adapter = (config) => {
    const base: Function =
      typeof capturedAdapter === "function"
        ? capturedAdapter
        : (axios as any).getAdapter(capturedAdapter ?? ["fetch", "xhr", "http"]);

    const key = getDedupeKey(config);
    if (!key) return base(config);

    const existing = inflightRequests.get(key);
    if (existing) return existing;

    const promise = base(config).finally(() => inflightRequests.delete(key));
    inflightRequests.set(key, promise);
    return promise;
  };
}

attachRequestDedupe(flairapi);

// Surfaces network/CORS/timeout and 5xx failures with a toast (and locks the system-error
// overlay where one is mounted) so a failed request is never silently swallowed. Exported
// so other axios instances get the same baseline error UX — see attachRequestDedupe above
// for why they can't just use this `flairapi` instance directly.
export function attachNetworkErrorToast(instance: AxiosInstance): void {
  instance.interceptors.response.use(
    (r) => r,
    (error) => {
      if (typeof window !== "undefined") {
        console.error("API ERROR DETECTED:", error);

        if (!error.response) {
          console.warn("NETWORK/CORS/TIMEOUT ERROR DETECTED - LOCKING APP");
          useSystemErrorStore.getState().lock('network');
          if (error.code === 'ECONNABORTED') {
            toast.error(i18n.t("errors.technical.timeout_error", "Request timed out. Please try again."));
          } else {
            toast.error(i18n.t("errors.technical.network_error"));
          }
        } else if (error.response.status >= 500) {
          // "payment_provider.*" (e.g. payment_provider.not_configured) is an expected,
          // intentional 503 from the null payment gateway adapter — not a real outage — so
          // it's excluded here and left for the calling feature's own onError to handle
          // (see useOnboardPaymentAccount in features/payments/usePayments.ts).
          const errorCode = error.response.data?.code as string | undefined;
          if (errorCode?.startsWith("payment_provider.")) {
            return Promise.reject(error);
          }

          console.warn("SERVER ERROR DETECTED - LOCKING APP");
          useSystemErrorStore.getState().lock('server');
          toast.error(i18n.t("errors.technical.server_error"));
        }
      }
      return Promise.reject(error);
    }
  );
}

// To avoid multiple refreshes in parallel
let isRefreshing = false;
let failedQueue: any[] = [];
let activeRequests = 0;
let slowNetworkToastId: any = null;

const startRequest = () => {
  if (activeRequests === 0) {
    holdProgress("requests");
    // Set a timer to show a hint if requests are taking too long (> 2s to be safe/responsive, or 4s as requested)
    // Using 4s to avoid flashing on merely "kind of slow" 3G
    showSlowNetworkHint();
  }
  activeRequests++;
};

const endRequest = () => {
  activeRequests--;
  if (activeRequests <= 0) {
    activeRequests = 0;
    releaseProgress("requests");
    clearSlowNetworkHint();
  }
};

const showSlowNetworkHint = () => {
  // Clear any existing timer to avoid duplicates
  if (slowNetworkToastId) clearTimeout(slowNetworkToastId);

  slowNetworkToastId = setTimeout(() => {
    if (activeRequests > 0) {
      toast.info(i18n.t("errors.network.slow_loading", "Taking longer than expected..."), {
        id: "slow-network-hint", // Use ID to prevent duplicates if multiple requests trigger it
        duration: 5000,
      });
    }
  }, 4000); // 4 seconds threshold
};

const clearSlowNetworkHint = () => {
  if (slowNetworkToastId) {
    clearTimeout(slowNetworkToastId);
    slowNetworkToastId = null;
  }
  // Optional: Dismiss the toast if it's still showing? 
  // Usually better to let it fade or user dismiss it, otherwise it might flash too quickly.
  // toast.dismiss("slow-network-hint"); 
};


const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Add request interceptor
flairapi.interceptors.request.use(
  (config) => {
    startRequest();
    // flairsync-api's own i18n locales are base subtags (ca/en/es, no region, no fr yet) with
    // no fallback mapping configured — send just the base subtag so this keeps matching them,
    // independent of the frontend/Tolgee side using full BCP-47 tags (e.g. es-ES, fr-FR).
    config.headers["x-custom-lang"] = i18n.language?.split("-")[0];
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      config.headers["x-csrf-token"] = csrfToken;
    }
    return config;
  },
  (error) => {
    endRequest();
    return Promise.reject(error);
  }
);

// Add response interceptor
flairapi.interceptors.response.use(
  (response) => {
    endRequest();
    return response;
  },
  async (error) => {
    endRequest();
    const originalRequest = error.config;

    // If backend sends a specific error code (ex: 'auth.token.expired')
    const errorCode = error.response?.data?.code;

    if (errorCode === "auth.token.expired" && !originalRequest._retry) {
      if (isRefreshing) {
        // Queue requests while refresh is in progress
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return flairapi(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await flairapi.post(baseUrl);

        processQueue(null, null);
        return flairapi(originalRequest);
      } catch (refreshError: any) {
        processQueue(refreshError, null);
        // Never reload on a refresh failure, for any reason — a reload just re-runs the same
        // request into the same failure, which reloads again, with no backoff: an infinite
        // loop hammering the API. Always send the user to /login instead — a one-way
        // navigation, not a retry loop.
        if (typeof window !== "undefined") {
          saveSecureItem('auth_logout_reason', 'inactivity');
          const origin = window.location.pathname + window.location.search;
          window.location.href = `/login?origin=${encodeURIComponent(origin)}`;
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // 2FA challenge pending — redirect to the challenge screen, preserving where
    // the user was trying to go so they land there once it's confirmed.
    if (errorCode === "auth.tfa.required") {
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/tfa")) {
        const origin = window.location.pathname + window.location.search;
        window.location.href = `/tfa?origin=${encodeURIComponent(origin)}`;
      }
      return Promise.reject(error);
    }

    // Handle Subscription Limits (403 Forbidden with limit_reached code or explicit legacy business message)
    if (error.response?.status === 403) {
      if ((errorCode as string)?.includes("limit_reached") || error.response?.data?.message?.includes("Upgrade your subscription to access this business")) {
        useSubscriptionStore.getState().openUpgradeModal(
          error.response?.data?.message || i18n.t("subscriptions.errors.limit_reached")
        );
        return Promise.reject(error);
      }

      // A pending/rejected beta user hitting the global BetaApprovedGuard —
      // this is expected and not a real "Access Denied" situation, so never
      // show that dialog for it. Send them straight to the dashboard, whose
      // layout (pages/manage/(global)/+Layout.tsx) already renders the
      // waiting/rejected screen in place of the page for this exact status,
      // instead of popping a confusing generic denial on every attempt.
      if (errorCode === "beta.application.pending" || errorCode === "beta.application.rejected") {
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/manage")) {
          window.location.href = "/manage/overview";
        }
        return Promise.reject(error);
      }

      // Only surface the "Access Denied" dialog for requests the user actually
      // triggered (a button click, a form submit — i.e. a mutation), never for
      // background/passive GETs (notifications, usage checks, list hydration,
      // etc.) that the user never asked for and shouldn't have to dismiss a
      // popup over. A request can opt out entirely via `suppressPermissionDialog`.
      const method = (originalRequest?.method || error.config?.method || "get").toLowerCase();
      const isBackgroundRead = method === "get";
      if (!isBackgroundRead && !error.config?.suppressPermissionDialog) {
        useSystemErrorStore.getState().openPermissionDenied(error.response?.data?.data?.permission ?? null);
      }
      return Promise.reject(error);
    }

    // Network/CORS/timeout and 5xx handling for this error now lives in
    // attachNetworkErrorToast (registered below as its own interceptor), so it
    // still runs for every error that falls through the branches above.
    return Promise.reject(error);
  }
);

// Registered after the interceptor above so it still sees every error that isn't
// handled by the token-refresh/2FA/subscription-limit branches (axios chains
// response interceptors in registration order for the rejection path too).
attachNetworkErrorToast(flairapi);

export default flairapi;
