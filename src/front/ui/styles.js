// Clases de Tailwind compartidas por todas las páginas del rediseño.
// Tenerlas en un sitio evita que cada página "invente" su propio botón y
// garantiza el mismo foco, colores y animación al pulsar en toda la app.
// Van escritas completas porque Tailwind solo genera las clases que lee tal
// cual en el código.

export const focusRing =
  "tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-brand-500 tw:focus-visible:ring-offset-2 tw:dark:focus-visible:ring-accent-400 tw:dark:focus-visible:ring-offset-night-950";

const pressable = "tw:motion-safe:transition tw:motion-safe:active:scale-95";

const btnBase = `tw:inline-flex tw:items-center tw:justify-center tw:gap-2 tw:min-h-11 tw:rounded-full tw:px-5 tw:text-[15px] tw:font-semibold tw:no-underline tw:cursor-pointer tw:disabled:cursor-not-allowed tw:disabled:opacity-60 ${focusRing} ${pressable}`;

export const btnPrimary = `${btnBase} tw:border-0 tw:bg-brand-700 tw:text-white tw:hover:bg-brand-900 tw:dark:bg-accent-400 tw:dark:text-gray-900 tw:dark:hover:bg-accent-500`;

export const btnGhost = `${btnBase} tw:border tw:border-solid tw:border-slate-300 tw:bg-transparent tw:text-brand-700 tw:hover:bg-brand-50 tw:dark:border-slate-600 tw:dark:text-gray-100 tw:dark:hover:bg-night-800`;

export const btnDanger = `${btnBase} tw:border-0 tw:bg-red-700 tw:text-white tw:hover:bg-red-800 tw:dark:bg-red-500 tw:dark:text-gray-950 tw:dark:hover:bg-red-400`;

export const textLink = `tw:rounded tw:font-semibold tw:text-brand-700 tw:underline tw:underline-offset-2 tw:dark:text-accent-400 ${focusRing}`;

export const iconBtn = `tw:inline-flex tw:items-center tw:justify-center tw:size-11 tw:rounded-full tw:border-0 tw:bg-transparent tw:text-current tw:cursor-pointer tw:hover:bg-black/5 tw:dark:hover:bg-white/10 ${focusRing} ${pressable}`;

export const inputClass = `tw:block tw:h-12 tw:w-full tw:rounded-xl tw:border tw:border-solid tw:border-gray-300 tw:bg-white tw:px-4 tw:text-[15px] tw:text-gray-900 tw:placeholder:text-gray-500 tw:dark:border-night-800 tw:dark:bg-night-900 tw:dark:text-gray-100 tw:dark:placeholder:text-gray-400 ${focusRing}`;

export const textareaClass = `tw:block tw:w-full tw:rounded-xl tw:border tw:border-solid tw:border-gray-300 tw:bg-white tw:p-4 tw:text-[15px] tw:leading-relaxed tw:text-gray-900 tw:placeholder:text-gray-500 tw:dark:border-night-800 tw:dark:bg-night-900 tw:dark:text-gray-100 tw:dark:placeholder:text-gray-400 ${focusRing}`;

export const labelClass = "tw:mb-1.5 tw:block tw:text-sm tw:font-semibold tw:text-gray-800 tw:dark:text-gray-200";

export const cardClass = "tw:rounded-2xl tw:border tw:border-solid tw:border-gray-200 tw:bg-white tw:shadow-sm tw:dark:border-night-800 tw:dark:bg-night-900";

// Fondo y fuente de cada página rediseñada.
export const pageClass = "ui-v2 tw:min-h-[70vh] tw:bg-white tw:font-sans tw:text-gray-900 tw:dark:bg-night-950 tw:dark:text-gray-100";

export const headingClass = "tw:m-0 tw:font-display tw:font-bold tw:text-brand-700 tw:dark:text-white";
