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

export const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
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
