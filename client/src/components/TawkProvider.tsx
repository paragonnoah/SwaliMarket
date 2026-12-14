import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";

declare global {
  interface Window {
    Tawk_API: any;
    Tawk_LoadStart: Date;
  }
}

function tawkReady(cb: () => void) {
  const api = window.Tawk_API;
  if (api && typeof api.setAttributes === "function") {
    cb();
  } else {
    window.Tawk_API = window.Tawk_API || {};
    const prev = window.Tawk_API.onLoad;
    window.Tawk_API.onLoad = function () {
      if (typeof prev === "function") prev();
      cb();
    };
  }
}

export default function TawkProvider() {
  const [location] = useLocation();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const user = meQuery.data as any;
  const lastEmailRef = useRef<string | null>(null);

  // Chat is useful, but it should not compete with the primary page content
  // during the mobile loading window.
  useEffect(() => {
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = new Date();
    const load = () => {
      if (document.querySelector('script[data-linguamarket-chat="true"]')) return;
      const property = import.meta.env.VITE_TAWK_PROPERTY_ID;
      const widget = import.meta.env.VITE_TAWK_WIDGET_ID;
      if (!property || !widget) return;
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://embed.tawk.to/${property}/${widget}`;
      script.charset = "UTF-8";
      script.crossOrigin = "anonymous";
      script.dataset.linguamarketChat = "true";
      document.head.appendChild(script);
    };
    const idleWindow = window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const idleId = idleWindow.requestIdleCallback?.(load, { timeout: 3500 });
    const timer = idleId === undefined ? window.setTimeout(load, 2500) : undefined;
    return () => {
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  // Identify user to support agents
  useEffect(() => {
    if (!user) {
      // Clear visitor info on logout
      if (lastEmailRef.current) {
        lastEmailRef.current = null;
        tawkReady(() => {
          try { window.Tawk_API?.endChat?.(); } catch {}
        });
      }
      return;
    }

    if (lastEmailRef.current === user.email) return;
    lastEmailRef.current = user.email;

    tawkReady(() => {
      try {
        window.Tawk_API.setAttributes(
          {
            name: user.name || "User",
            email: user.email || "",
            role: user.role || "learner",
            userId: String(user.id || ""),
          },
          (err: any) => {
            if (err) console.warn("[Tawk] setAttributes:", err);
          }
        );
      } catch (e) {
        console.warn("[Tawk] setAttributes failed:", e);
      }
    });
  }, [user]);

  // Hide widget on admin dashboard; show on all other pages
  useEffect(() => {
    const isAdmin = location === "/admin";
    tawkReady(() => {
      try {
        if (isAdmin) {
          window.Tawk_API?.hideWidget?.();
        } else {
          window.Tawk_API?.showWidget?.();
        }
      } catch {}
    });
  }, [location]);

  return null;
}
