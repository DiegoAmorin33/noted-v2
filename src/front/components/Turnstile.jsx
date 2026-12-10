import React, { useEffect, useRef } from "react";
import PropTypes from "prop-types";

// Captcha de Cloudflare Turnstile ("¿eres humano?").
//
// Cómo funciona:
// 1. Cargamos el script de Cloudflare una sola vez (modo "explicit").
// 2. turnstile.render() dibuja el widget y, cuando la persona lo supera,
//    llama a onToken(token).
// 3. Ese token se manda con el registro y Flask lo comprueba con la API de
//    Cloudflare (siteverify). Comprobarlo solo en el navegador no serviría:
//    un bot se saltaría el navegador y llamaría a la API directamente.
//
// Documentación: https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise = null;

const loadScript = () => {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("No se pudo cargar el captcha"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
};

// La clave del sitio es pública (va en el navegador). La secreta solo la
// tiene Flask, en TURNSTILE_SECRET_KEY.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";

export const Turnstile = ({ onToken, onError, resetKey = 0 }) => {
  const container = useRef(null);
  const widgetId = useRef(null);
  const handlers = useRef({ onToken, onError });
  handlers.current = { onToken, onError };

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    let cancelled = false;
    loadScript()
      .then((turnstile) => {
        if (cancelled || !container.current) return;
        const dark = document.documentElement.classList.contains("dark");
        widgetId.current = turnstile.render(container.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: dark ? "dark" : "light",
          callback: (token) => handlers.current.onToken(token),
          "error-callback": () => {
            handlers.current.onToken("");
            handlers.current.onError?.("No se pudo verificar que eres humano. Recarga la página.");
          },
        });
      })
      .catch((err) => handlers.current.onError?.(err.message));
    return () => {
      cancelled = true;
      if (widgetId.current !== null && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  // Cada token sirve una sola vez y caduca a los 5 minutos: si el registro
  // falla, el formulario sube resetKey y pedimos uno nuevo.
  useEffect(() => {
    if (resetKey > 0 && widgetId.current !== null && window.turnstile) {
      handlers.current.onToken("");
      window.turnstile.reset(widgetId.current);
    }
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={container} className="mb-3 d-flex justify-content-center" />;
};

Turnstile.propTypes = {
  onToken: PropTypes.func.isRequired,
  onError: PropTypes.func,
  resetKey: PropTypes.number,
};

export default Turnstile;
