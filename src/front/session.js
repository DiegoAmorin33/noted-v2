// Gestión de la sesión caducada en un solo sitio.
//
// La API responde 401 con code "token_expired" o "token_invalid" cuando el
// token JWT ya no sirve. En vez de tratarlo en cada fetch de cada página,
// este "interceptor" envuelve window.fetch una sola vez (en main.jsx): si
// una respuesta de nuestra API trae uno de esos códigos, borra el token y
// lleva al login con un aviso. Es la misma idea que los interceptores de axios.

const SESSION_ERROR_CODES = ["token_expired", "token_invalid"];

export function installSessionInterceptor() {
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (...args) => {
    const response = await originalFetch(...args);

    if (response.status === 401) {
      // clone(): el cuerpo de una respuesta solo se puede leer una vez, y
      // la página que hizo el fetch tiene que poder leerlo también.
      const body = await response.clone().json().catch(() => null);
      if (body && SESSION_ERROR_CODES.includes(body.code)) {
        localStorage.removeItem("token");
        if (window.location.pathname !== "/login") {
          window.location.assign("/login?expired=1");
        }
      }
    }

    return response;
  };
}
