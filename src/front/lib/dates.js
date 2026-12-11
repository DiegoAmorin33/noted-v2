// Fechas relativas ("hace 3 minutos") con la API estándar Intl del navegador,
// sin librerías. La fecha exacta se muestra al pasar el ratón (atributo title).

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

const UNITS = [
  ["year", 60 * 60 * 24 * 365],
  ["month", 60 * 60 * 24 * 30],
  ["week", 60 * 60 * 24 * 7],
  ["day", 60 * 60 * 24],
  ["hour", 60 * 60],
  ["minute", 60],
];

// La API guarda las fechas en UTC pero sin zona ("2026-12-11T18:27:08"). El
// navegador lee una fecha así como hora LOCAL, y en Uruguay (UTC-3) las notas
// salían "dentro de 3 horas". Si no trae zona, le añadimos "Z" (= UTC).
const NO_TIMEZONE = /T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

export const parseDate = (value) => {
  if (!value) return null;
  const text = typeof value === "string" && NO_TIMEZONE.test(value) ? `${value}Z` : value;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatRelative = (value, now = new Date()) => {
  const date = parseDate(value);
  if (!date) return "Fecha no disponible";
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  if (Math.abs(seconds) < 45) return "ahora mismo";
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return rtf.format(Math.round(seconds / 60), "minute");
};

export const formatExact = (value) => {
  const date = parseDate(value);
  if (!date) return "";
  return date.toLocaleString("es", { dateStyle: "long", timeStyle: "short" });
};
