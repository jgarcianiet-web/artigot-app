export const ROLES = ["CAMARERO", "RESPONSABLE", "MAITRE", "MOZO"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  CAMARERO: "Camarero",
  RESPONSABLE: "Camarero responsable",
  MAITRE: "Maître",
  MOZO: "Mozo",
};

export const ROLE_PLURAL: Record<Role, string> = {
  CAMARERO: "Camareros",
  RESPONSABLE: "Responsables",
  MAITRE: "Maîtres",
  MOZO: "Mozos",
};

/** Puestos que dirigen el evento y valoran al equipo: el maître o, en eventos pequeños, el camarero responsable. */
export const LEAD_ROLES: readonly string[] = ["MAITRE", "RESPONSABLE"];
export const isLeadRole = (role: string) => LEAD_ROLES.includes(role);

export type Needs = { needCamareros: number; needResponsables: number; needMaitres: number; needMozos: number };

/** Puestos que puede desempeñar un trabajador (siempre incluye el principal). */
export const workerRoles = (w: { role: string; roles: string[] }) => [...new Set([w.role, ...w.roles])].filter(isRole);

export const EVENT_TYPES = ["BODA", "EVENTO", "OTRO"] as const;
export const EVENT_TYPE_LABEL: Record<string, string> = {
  BODA: "Boda",
  EVENTO: "Evento",
  OTRO: "Otro",
};

export const STATUS_LABEL: Record<string, string> = {
  CONVOCADO: "Pendiente",
  CONFIRMADO: "Confirmado",
  RECHAZADO: "Rechazado",
  CANCELADO: "Cancelado",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function needFor(event: Needs, role: Role) {
  if (role === "CAMARERO") return event.needCamareros;
  if (role === "RESPONSABLE") return event.needResponsables;
  if (role === "MAITRE") return event.needMaitres;
  return event.needMozos;
}

export type GroupTime = { callTime: string | null; endTime?: string | null } | null | undefined;

/**
 * Hora de citación: los mozos entran a la hora de descarga si está definida; en los eventos con grupos,
 * el resto entra a la hora de su grupo.
 */
export function callTime(event: { startTime: string; unloadTime: string | null }, role: string, group?: GroupTime) {
  if (role === "MOZO") return event.unloadTime || event.startTime;
  return group?.callTime || event.startTime;
}

/** Hora de salida: la del grupo si la tiene (los mozos no van en grupos), si no la de fin del evento. */
export function leaveTime(event: { endTime: string | null }, role: string, group?: GroupTime) {
  if (role === "MOZO") return event.endTime;
  return group?.endTime || event.endTime;
}

const TZ = "Europe/Madrid";

/** Fecha de hoy en Madrid como YYYY-MM-DD. */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

/** Hora actual en Madrid como HH:MM. */
export function nowTime() {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDate(date: string, opts: { long?: boolean } = {}) {
  const d = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "UTC",
    weekday: opts.long ? "long" : "short",
    day: "numeric",
    month: opts.long ? "long" : "short",
    year: opts.long ? "numeric" : undefined,
  }).format(d);
}

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Horas entre entrada y salida (admite salida pasada la medianoche), redondeadas a 0,25 h. */
export function hoursBetween(checkIn: string | null, checkOut: string | null) {
  if (!checkIn || !checkOut) return null;
  let diff = toMinutes(checkOut) - toMinutes(checkIn);
  if (diff < 0) diff += 24 * 60;
  return Math.round((diff / 60) * 4) / 4;
}

/** ¿Pasa de medianoche? (terminar justo a las 00:00 no cuenta: el trabajo acaba ese mismo día) */
export const passesMidnight = (start: string | null, end: string | null) => !!start && !!end && toMinutes(end) > 0 && toMinutes(end) < toMinutes(start);

/**
 * Reparte las horas de un servicio que pasa de medianoche entre su día y el siguiente: de 16:00 a 04:00 son 8 h
 * el día del servicio y 4 h el siguiente. `start`/`end` son la entrada y la salida (fichadas o previstas); si no se
 * saben, o no pasa de medianoche, todo va al día del servicio. Lo que se paga de más (mínimo de horas) va a ese día.
 */
export function splitAtMidnight(total: number, start: string | null, end: string | null) {
  if (!start || !end || toMinutes(end) >= toMinutes(start)) return { day: total, next: 0 };
  const next = Math.min(total, Math.round((toMinutes(end) / 60) * 4) / 4);
  return { day: Math.round((total - next) * 100) / 100, next };
}

export function workedHours(a: {
  checkIn: string | null;
  checkOut: string | null;
  hoursOverride: number | null;
}) {
  return a.hoursOverride ?? hoursBetween(a.checkIn, a.checkOut);
}

type RateRow = { role: string; hourlyRate: number; minHours: number; eventBonus: number; typeRates: unknown };
const num_ = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

/** Puestos con tarifa propia aparte: cuando la persona va de maître cobra su tarifa de maître. */
export const OWN_RATE_ROLES = ["MAITRE"] as const;
/** Clave de la tarifa propia: «BODA» (camarero, responsable o mozo) o «MAITRE:BODA». */
export const ownRateKey = (role: string, eventType: string) => ((OWN_RATE_ROLES as readonly string[]).includes(role) ? `${role}:${eventType}` : eventType);

/** «Boda 14 €/h · Maître boda 18 €/h» */
export function ownRatesText(workerRates: unknown) {
  return Object.entries((workerRates ?? {}) as Record<string, number>)
    .map(([k, v]) => {
      const [a, b] = k.split(":");
      const label = b ? `${ROLE_LABEL[a as Role] ?? a} ${(EVENT_TYPE_LABEL[b] ?? b).toLowerCase()}` : (EVENT_TYPE_LABEL[a] ?? a);
      return `${label} ${String(v).replace(".", ",")} €/h`;
    })
    .join(" · ");
}

/**
 * Tarifa de un servicio: el €/hora es el propio de la persona para ese puesto y tipo de evento si lo
 * tiene (de maître, su tarifa de maître; en el resto de puestos, su tarifa general); si no, el del
 * puesto para ese tipo de evento (boda, evento…); y si no, el general del puesto.
 * El mínimo de horas y el plus por evento son siempre los del puesto.
 */
export function rateFor(rates: RateRow[], role: string, eventType: string, workerRates?: unknown) {
  const r = rates.find((x) => x.role === role);
  if (!r) return undefined;
  const own = num_((workerRates as Record<string, unknown> | null | undefined)?.[ownRateKey(role, eventType)]);
  const byType = num_((r.typeRates as Record<string, unknown> | null)?.[eventType]);
  return { hourlyRate: own ?? byType ?? r.hourlyRate, minHours: r.minHours, eventBonus: r.eventBonus, custom: own != null };
}

/** Importe de un servicio: horas (con el mínimo) × €/hora + el plus fijo del puesto (p. ej. responsable). */
export function payable(hours: number | null, rate: { hourlyRate: number; minHours: number; eventBonus?: number } | undefined) {
  if (hours == null || !rate) return { billedHours: hours, amount: 0, bonus: 0 };
  const billedHours = Math.max(hours, rate.minHours);
  const bonus = rate.eventBonus ?? 0;
  return { billedHours, amount: Math.round((billedHours * rate.hourlyRate + bonus) * 100) / 100, bonus };
}

export const euro = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n);

export const num = (n: number) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(n);

/**
 * Dirección pública de la app (la que va en los mensajes). Sale de APP_URL; si no está puesta, de la
 * dirección que Railway da al servicio (RAILWAY_PUBLIC_DOMAIN).
 */
export function appUrl() {
  const url = process.env.APP_URL?.trim() || (process.env.RAILWAY_PUBLIC_DOMAIN && `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) || "http://localhost:3000";
  return url.replace(/\/(entrar|admin|app|login)?\/?$/, "");
}

/**
 * Con qué entra cada trabajador en la app: su DNI (el usuario de todos). Mientras no tengamos su DNI, con su
 * teléfono o su email.
 */
export function loginId(w: { dni?: string | null; phone: string | null; email: string | null }) {
  if (w.dni) return { label: "DNI", value: w.dni };
  if (w.phone) return { label: "teléfono", value: w.phone };
  if (w.email) return { label: "email", value: w.email };
  return null;
}

/** Página donde entran los trabajadores con su teléfono (o email) y su código. */
export const loginUrl = () => `${appUrl()}/entrar`;

// ---------- Tipo de contrato ----------

/** Contratos de A3: 300 = extra (fijo discontinuo, por horas); 100 y 200 = fijos con nómina mensual. */
export const CONTRACT_LABEL: Record<string, string> = {
  "300": "Extra · 300 fijo discontinuo (por horas, altas y bajas por actividad)",
  "100": "Fijo · 100 indefinido a tiempo completo (nómina mensual)",
  "200": "Fijo · 200 indefinido a tiempo parcial (nómina mensual)",
};
export const CONTRACT_SHORT: Record<string, string> = { "300": "Extra", "100": "Fijo 100", "200": "Fijo 200" };
/** «Alta anual del 1 ene al 31 dic» (o null si no la tiene). */
const shortDay = (d: string) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
export const annualText = (w: ContractInfo) => (w.annualStart && w.annualEnd && !isFixedContract(w) ? `Alta anual del ${shortDay(w.annualStart)} al ${shortDay(w.annualEnd)}` : null);
type ContractInfo = { contractCode?: string | null; noClock?: boolean | null; annualStart?: string | null; annualEnd?: string | null };
/** Contrato fijo 100 o 200. */
export const isFixedContract = (w: ContractInfo) => w.contractCode === "100" || w.contractCode === "200";
/** 300 con alta anual ese día: alta todo el periodo (sin altas y bajas por evento), nómina mensual y ficha. */
export const annualOn = (w: ContractInfo, date: string) =>
  !isFixedContract(w) && !!w.annualStart && !!w.annualEnd && w.annualStart <= date && date <= w.annualEnd;
/** ¿Su alta anual toca algún día entre estas fechas? */
export const annualOverlaps = (w: ContractInfo, from: string, to: string) =>
  !isFixedContract(w) && !!w.annualStart && !!w.annualEnd && w.annualStart <= to && w.annualEnd >= from;
/**
 * Con nómina mensual (contrato 100 o 200, o un 300 con alta anual ese día): no se le paga por horas
 * ni lleva altas por actividad.
 */
export const isFixed = (w: ContractInfo, date = today()) => isFixedContract(w) || annualOn(w, date);
/** Ficha en la app: todos menos los fijos marcados como «no ficha» (p. ej. el maître fijo). Los de alta anual fichan siempre. */
export const clocksIn = (w: ContractInfo) => !(isFixedContract(w) && w.noClock);
/** Campos que hacen falta para saber si alguien va con nómina (para los `select` de Prisma). */
export const CONTRACT_SELECT = { contractCode: true, noClock: true, annualStart: true, annualEnd: true } as const;
/** Filtro de Prisma: solo extras (contrato 300 o sin indicar). */
export const EXTRA_WHERE = { OR: [{ contractCode: null }, { contractCode: { notIn: ["100", "200"] } }] };
/** Código de contrato a partir de lo que pone A3 («300 - PARA LA REALIZACION…», «100», «Fijo discontinuo»…). */
export function parseContract(v: string): string | null {
  const s = v.trim();
  const n = s.match(/^\s*(\d)\d\d/);
  if (n) return n[1] === "1" ? "100" : n[1] === "2" ? "200" : n[1] === "3" ? "300" : null;
  const t = s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/discontinu|extra/.test(t)) return "300";
  if (/parcial/.test(t)) return "200";
  if (/indefinid|fijo/.test(t)) return "100";
  return null;
}
/** Horas previstas del servicio (para el coste de quien no ficha). */
export const plannedHours = (e: { startTime: string; endTime: string | null }) => hoursBetween(e.startTime, e.endTime);
/** Horas para el coste: las fichadas o corregidas; si no ficha, las previstas del evento (con la entrada y salida de su grupo). */
export const costHours = (
  a: Parameters<typeof workedHours>[0] & { group?: GroupTime },
  w: ContractInfo,
  e: { startTime: string; endTime: string | null },
) => workedHours(a) ?? (clocksIn(w) ? null : plannedHours({ startTime: a.group?.callTime || e.startTime, endTime: a.group?.endTime || e.endTime }));

/** Centros de la empresa en A3 (cada uno con su convenio) */
export const CENTER_LABEL: Record<string, string> = { "1": "1 · Madrid", "2": "2 · Segovia" };

/** Icono de un documento según su tipo: PDF, foto u hoja de cálculo. */
export const docIcon = (mime: string) => (mime === "application/pdf" ? "📄" : mime.startsWith("image/") ? "🖼" : "📊");
