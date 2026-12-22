import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { FiChevronDown, FiEye, FiLogOut, FiMenu, FiMoon, FiPlus, FiStar, FiSun, FiUser, FiVolume2, FiVolumeX, FiX } from "react-icons/fi";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { useTheme } from "../hooks/useTheme";
import NewNote, { openNewNote } from "./NewNote";
import { endGuest, useGuest } from "../lib/guest";
import PostItRain from "./PostItRain";
import { play, toggleSound, unlockAudio, useSoundEnabled } from "../lib/sound";
import logo from "../assets/img/logo3.png";
import logoWhite from "../assets/img/logo2.png";

// Clases reutilizadas. Llevan el prefijo tw: mientras convivamos con Bootstrap.
const focusRing =
  "tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-brand-500 tw:focus-visible:ring-offset-2 tw:dark:focus-visible:ring-accent-400 tw:dark:focus-visible:ring-offset-night-950";
// tw:motion-safe: solo anima si la persona no pidió reducir movimiento.
const pressable = "tw:motion-safe:transition tw:motion-safe:active:scale-95";
const btnBase = `tw:inline-flex tw:items-center tw:justify-center tw:gap-2 tw:min-h-11 tw:rounded-full tw:px-4 tw:text-[15px] tw:font-semibold tw:no-underline tw:cursor-pointer ${focusRing} ${pressable}`;
const btnPrimary = `${btnBase} tw:border-0 tw:bg-brand-700 tw:text-white tw:hover:bg-brand-900 tw:dark:bg-accent-400 tw:dark:text-gray-900 tw:dark:hover:bg-accent-500`;
const btnGhost = `${btnBase} tw:border tw:border-solid tw:border-slate-300 tw:bg-transparent tw:text-brand-700 tw:hover:bg-brand-50 tw:dark:border-slate-600 tw:dark:text-gray-100 tw:dark:hover:bg-night-800`;
const textLink = `tw:inline-flex tw:items-center tw:min-h-11 tw:rounded-full tw:px-3 tw:text-[15px] tw:font-medium tw:no-underline tw:text-gray-600 tw:hover:text-brand-700 tw:dark:text-gray-300 tw:dark:hover:text-white ${focusRing}`;
const iconBtn = `tw:inline-flex tw:items-center tw:justify-center tw:size-11 tw:rounded-full tw:border tw:border-solid tw:border-slate-300 tw:bg-transparent tw:text-brand-700 tw:cursor-pointer tw:hover:bg-brand-50 tw:dark:border-slate-600 tw:dark:text-gray-100 tw:dark:hover:bg-night-800 ${focusRing} ${pressable}`;

// Animaciones de Motion. Con <MotionConfig reducedMotion="user"> (main.jsx),
// quien tenga activado "reducir movimiento" solo verá el fundido, sin desplazamiento.
const dropIn = {
  initial: { opacity: 0, y: -8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.18, ease: "easeOut" },
};

// Cambio de tema con un círculo que se expande desde el botón.
//
// Usa la View Transitions API (la misma que la navegación entre una nota y su
// detalle): el navegador hace una "foto" de la página, cambiamos el tema y
// luego anima de la foto vieja a la página nueva. Nosotros sustituimos el
// fundido por defecto por un clip-path circular que crece desde el botón
// hasta cubrir la pantalla (el radio es la distancia a la esquina más lejana).
//
// - flushSync: React pinta el icono nuevo antes de la "foto" final.
// - La clase theme-switching en <html> quita el fundido normal solo durante
//   este cambio (ver tailwind.css); la navegación sigue igual.
// - Sin la API (navegadores antiguos) o con "reducir movimiento", el tema
//   cambia de golpe, como antes.
const switchThemeWithCircle = (event, toggleTheme) => {
  play("toggle");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) {
    toggleTheme();
    return;
  }
  const rect = event.currentTarget.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  root.classList.add("theme-switching");
  const transition = document.startViewTransition(() => {
    flushSync(toggleTheme);
  });
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 450, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    })
    .catch(() => {});
  transition.finished.finally(() => root.classList.remove("theme-switching"));
};

// Botón de luna/sol. El icono gira y entra con un pequeño fundido al cambiar.
const ThemeToggle = () => {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? "Activar modo claro" : "Activar modo oscuro";
  return (
    <button type="button" onClick={(e) => switchThemeWithCircle(e, toggleTheme)} aria-label={label} title={label} className={iconBtn}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "sun" : "moon"}
          initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
          transition={{ duration: 0.2 }}
          className="tw:flex"
          aria-hidden="true"
        >
          {isDark ? <FiSun size={20} /> : <FiMoon size={20} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

// Logo de Noted. Al pulsarlo da un saltito, como un post-it que alguien toca:
// se encoge, rebota y se inclina un poco. Si ya estás en el inicio, además
// sube suave al principio del tablero (el enlace no haría nada visible).
//
// Huevo de Pascua: cinco clics seguidos (sin pararse más de 600 ms entre uno
// y otro) y cae una lluvia de post-its. Con "reducir movimiento" no hay
// saltito ni lluvia: el logo solo lleva al inicio.
const RAIN_CLICKS = 5;
const RAIN_GAP_MS = 600;

const Logo = () => {
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  const { pathname } = useLocation();
  const clicks = useRef({ count: 0, last: 0 });
  const [raining, setRaining] = useState(false);

  const handleClick = () => {
    if (pathname === "/") window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    if (reduce) return;
    animate(
      scope.current,
      { scale: [1, 0.86, 1.08, 1], rotate: [0, -6, 3, 0] },
      { duration: 0.45, ease: "easeOut" }
    );
    const now = Date.now();
    const c = clicks.current;
    c.count = now - c.last < RAIN_GAP_MS ? c.count + 1 : 1;
    c.last = now;
    if (c.count >= RAIN_CLICKS) {
      c.count = 0;
      setRaining(true);
    }
  };

  return (
    <>
      <Link to="/" onClick={handleClick} aria-label="Noted, ir al inicio" className={`tw:flex tw:rounded-md ${focusRing}`}>
        {/* Versión de color en claro y blanca en noche */}
        <span ref={scope} className="tw:flex tw:origin-bottom-left">
          <img src={logo} alt="" className="tw:h-8 tw:w-auto tw:dark:hidden tw:sm:h-9" />
          <img src={logoWhite} alt="" className="tw:hidden tw:h-8 tw:w-auto tw:dark:block tw:sm:h-9" />
        </span>
      </Link>
      {raining && <PostItRain onDone={() => setRaining(false)} />}
    </>
  );
};

// Botón de altavoz: activa o silencia los sonidos (también con la tecla M).
// aria-pressed="true" significa "silenciado": el nombre del botón no cambia
// ("Silenciar sonidos") y el lector de pantalla dice si está pulsado o no.
// Al activarlo suena un "ploc" de prueba, para saber a qué volumen está.
const SoundToggle = () => {
  const on = useSoundEnabled();
  const label = on ? "Silenciar sonidos" : "Activar sonidos";
  const handleClick = () => {
    toggleSound();
    if (!on) {
      unlockAudio();
      play("stick");
    }
  };
  return (
    <button type="button" onClick={handleClick} aria-pressed={!on} aria-label="Silenciar sonidos" title={label} className={iconBtn}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={on ? "on" : "off"}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.15 }}
          className="tw:flex"
          aria-hidden="true"
        >
          {on ? <FiVolume2 size={20} /> : <FiVolumeX size={20} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

// Botón "Nueva nota": abre el modal de NewNote (un <dialog> nativo).
const NewNoteButton = ({ className = "" }) => (
  <button
    type="button"
    onClick={openNewNote}
    className={`${btnPrimary} ${className}`}
  >
    <FiPlus size={18} aria-hidden="true" />
    Nueva nota
  </button>
);

// Menú de favoritos para escritorio: se cierra al hacer clic fuera o con Escape.
const FavoritesMenu = ({ favorites }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="tw:relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="favorites-menu"
        className={btnGhost}
      >
        <FiStar size={18} aria-hidden="true" />
        Favoritos
        <span className="tw:rounded-full tw:bg-brand-50 tw:px-2 tw:text-xs tw:text-brand-700 tw:dark:bg-night-800 tw:dark:text-gray-100">
          {favorites.length}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.18 }} className="tw:flex" aria-hidden="true">
          <FiChevronDown size={16} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id="favorites-menu"
            {...dropIn}
            className="tw:absolute tw:right-0 tw:z-50 tw:mt-2 tw:w-72 tw:overflow-hidden tw:rounded-xl tw:border tw:border-solid tw:border-slate-200 tw:bg-white tw:shadow-xl tw:dark:border-night-800 tw:dark:bg-night-900"
          >
            <ul className="tw:m-0 tw:max-h-72 tw:list-none tw:overflow-y-auto tw:p-2">
              {favorites.length === 0 && (
                <li className="tw:px-3 tw:py-2 tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">
                  Aún no tienes favoritos
                </li>
              )}
              {favorites.map((note) => (
                <li key={note.note_id}>
                  <Link
                    to={`/noteDetail/${note.note_id}`}
                    onClick={() => setOpen(false)}
                    className={`tw:block tw:truncate tw:rounded-lg tw:px-3 tw:py-2 tw:text-sm tw:no-underline tw:text-gray-800 tw:hover:bg-brand-50 tw:dark:text-gray-100 tw:dark:hover:bg-night-800 ${focusRing}`}
                  >
                    {note.title || "Sin título"}
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              to="/favorites"
              onClick={() => setOpen(false)}
              className={`tw:block tw:border-0 tw:border-t tw:border-solid tw:border-slate-200 tw:px-5 tw:py-3 tw:text-sm tw:font-semibold tw:no-underline tw:text-brand-700 tw:hover:bg-brand-50 tw:dark:border-night-800 tw:dark:text-accent-400 tw:dark:hover:bg-night-800 ${focusRing}`}
            >
              Ver todos mis favoritos
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Insignia "Modo invitado": deja claro por qué no hay botones de publicar.
const GuestBadge = () => (
  <span
    title="Puedes leer notas y perfiles. Para votar, comentar o publicar, crea una cuenta."
    className="tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-full tw:bg-amber-100 tw:px-3 tw:py-1.5 tw:text-sm tw:font-semibold tw:text-amber-900 tw:dark:bg-amber-950 tw:dark:text-amber-200"
  >
    <FiEye size={16} aria-hidden="true" />
    Modo invitado
  </span>
);

export const Navbar = () => {
  const { store, actions } = useGlobalReducer();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isLoggedIn = Boolean(store.token);
  const guest = useGuest() && !isLoggedIn;
  const username = store.user?.username;

  // Al recargar la página hay token pero no usuario: lo pedimos para mostrar
  // el nombre (en la v1 aparecía "Hola ..." para siempre).
  useEffect(() => {
    if (store.token && !store.user) actions.getUser(store.token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.token, store.user]);

  // El menú móvil se cierra al cambiar de página.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleExitGuest = () => {
    endGuest();
    setMenuOpen(false);
    navigate("/login");
  };

  const handleLogout = () => {
    actions.logout();
    setMenuOpen(false);
    navigate("/");
  };

  return (
    <>
    <header className="site-header ui-v2 tw:sticky tw:top-0 tw:z-40 tw:border-0 tw:border-b tw:border-solid tw:border-slate-200 tw:bg-white/90 tw:font-sans tw:backdrop-blur tw:dark:border-night-800 tw:dark:bg-night-950">
      <div className="tw:mx-auto tw:flex tw:max-w-[1600px] tw:items-center tw:justify-between tw:gap-3 tw:px-4 tw:py-3 tw:sm:px-6">
        <Logo />

        {/* Escritorio */}
        <nav aria-label="Principal" className="tw:hidden tw:items-center tw:gap-2 tw:md:flex">
          {isLoggedIn ? (
            <>
              <FavoritesMenu favorites={store.favorites} />
              <NavLink to="/profile" className={btnGhost}>
                <FiUser size={18} aria-hidden="true" />
                {username || "Mi perfil"}
              </NavLink>
              <NewNoteButton />
              <button type="button" onClick={handleLogout} aria-label="Cerrar sesión" title="Cerrar sesión" className={iconBtn}>
                <FiLogOut size={19} aria-hidden="true" />
              </button>
            </>
          ) : guest ? (
            <>
              <GuestBadge />
              <button type="button" onClick={handleExitGuest} className={btnGhost}>Salir</button>
              <Link to="/RegisterForm" className={btnPrimary}>Crear cuenta</Link>
            </>
          ) : (
            <>
              <NavLink to="/about" className={textLink}>Sobre nosotros</NavLink>
              <Link to="/login" className={btnGhost}>Iniciar sesión</Link>
              <Link to="/RegisterForm" className={btnPrimary}>Crear cuenta</Link>
            </>
          )}
          <SoundToggle />
          <ThemeToggle />
        </nav>

        {/* Móvil: luna + botón de menú */}
        <div className="tw:flex tw:items-center tw:gap-2 tw:md:hidden">
          <SoundToggle />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            className={iconBtn}
          >
            {menuOpen ? <FiX size={20} aria-hidden="true" /> : <FiMenu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Panel del menú móvil: se despliega con altura y fundido */}
      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.nav
            id="mobile-menu"
            aria-label="Principal"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="tw:overflow-hidden tw:border-0 tw:border-t tw:border-solid tw:border-slate-200 tw:md:hidden tw:dark:border-night-800"
          >
            <div className="tw:flex tw:flex-col tw:gap-2 tw:px-4 tw:py-4">
              {isLoggedIn ? (
                <>
                  <p className="tw:m-0 tw:px-1 tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">
                    Sesión iniciada como <strong className="tw:text-gray-900 tw:dark:text-white">{username || "…"}</strong>
                  </p>
                  <NewNoteButton className="tw:w-full" />
                  <Link to="/favorites" className={`${btnGhost} tw:w-full`}>
                    <FiStar size={18} aria-hidden="true" />
                    Favoritos ({store.favorites.length})
                  </Link>
                  <Link to="/profile" className={`${btnGhost} tw:w-full`}>
                    <FiUser size={18} aria-hidden="true" />
                    Mi perfil
                  </Link>
                  <button type="button" onClick={handleLogout} className={`${btnGhost} tw:w-full`}>
                    <FiLogOut size={18} aria-hidden="true" />
                    Cerrar sesión
                  </button>
                </>
              ) : guest ? (
                <>
                  <p className="tw:m-0 tw:px-1 tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">
                    Estás como <strong className="tw:text-gray-900 tw:dark:text-white">invitado</strong>: puedes leer notas y perfiles.
                  </p>
                  <Link to="/RegisterForm" className={`${btnPrimary} tw:w-full`}>Crear cuenta</Link>
                  <button type="button" onClick={handleExitGuest} className={`${btnGhost} tw:w-full`}>Salir del modo invitado</button>
                  <Link to="/about" className={`${btnGhost} tw:w-full`}>Sobre nosotros</Link>
                </>
              ) : (
                <>
                  <Link to="/RegisterForm" className={`${btnPrimary} tw:w-full`}>Crear cuenta</Link>
                  <Link to="/login" className={`${btnGhost} tw:w-full`}>Iniciar sesión</Link>
                  <Link to="/about" className={`${btnGhost} tw:w-full`}>Sobre nosotros</Link>
                </>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

    </header>

    {/* Un único modal de "Nueva nota" para toda la página. Va fuera del
        <header>: su desenfoque de fondo (backdrop-blur) haría que el modal,
        que usa position: fixed, se colocara respecto al header y no a la ventana. */}
    {isLoggedIn && <NewNote />}
    </>
  );
};
