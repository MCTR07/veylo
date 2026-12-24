import { useEffect, useRef, useState } from "react";
type Provider = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Provider;
  }
}
export const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
export default function Challenge({ token }: { token: (s: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, error] = useState(false);
  useEffect(() => {
    let id: string | undefined;
    const fail = () => {
      token("");
      error(true);
    };
    const render = () => {
      if (ref.current && window.turnstile)
        id = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          size: "flexible",
          callback: (value: string) => {
            error(false);
            token(value);
          },
          "expired-callback": () => token(""),
          "error-callback": fail,
        });
    };
    if (window.turnstile) render();
    const script =
      document.querySelector<HTMLScriptElement>("script[data-verification]") ||
      document.createElement("script");
    script.addEventListener("load", render);
    script.addEventListener("error", fail);
    if (!script.src && !window.turnstile) {
      script.dataset.verification = "true";
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      document.head.appendChild(script);
    }
    return () => {
      script.removeEventListener("load", render);
      script.removeEventListener("error", fail);
      if (id) window.turnstile?.remove(id);
    };
  }, [token]);
  return (
    <>
      <div ref={ref} />
      {failed && (
        <p role="alert">Verification unavailable. Reload to try again.</p>
      )}
    </>
  );
}
