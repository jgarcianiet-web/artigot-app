import { db } from "./db";
import { addDays, EXTRA_WHERE, formatDate, isFixed, today, workerRoles } from "./domain";
import { notify } from "./push";
import type { DayAnswer, Slot } from "./slots";

/**
 * Sondeos de disponibilidad: RRHH pregunta «¿qué días puedes trabajar?» antes de convocar.
 * - «No puedo» marca ese día como no disponible (así no se le convoca).
 * - «Puedo» le pone primero en la lista de candidatos de los eventos de ese día y en el autocompletar. Tiene que
 *   elegir la franja: todo el día, mañana o tarde; «solo mañana/tarde» queda también en su disponibilidad.
 */

export const POLL_REASON = "Sondeo";
export const MAX_POLL_DATES = 31;

/** Días entre dos fechas que caen en los días de la semana elegidos (0 = domingo … 6 = sábado). */
export function datesBetween(from: string, to: string, weekdays: number[]) {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < MAX_POLL_DATES; d = addDays(d, 1)) {
    if (!weekdays.length || weekdays.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) out.push(d);
  }
  return out;
}

/** Sondeos abiertos que le afectan a un trabajador (por puesto) con alguna fecha futura, y sus respuestas. */
export async function openPollsFor(worker: { id: string; role: string; roles: string[]; contractCode?: string | null; annualStart?: string | null; annualEnd?: string | null }) {
  // Los fijos (contrato indefinido) trabajan a tiempo completo: no se les pregunta la disponibilidad
  if (isFixed(worker)) return [];
  const t = today();
  const polls = await db.availabilityPoll.findMany({
    where: { closedAt: null },
    include: { answers: { where: { workerId: worker.id } } },
    orderBy: { createdAt: "desc" },
  });
  const mine = new Set(workerRoles(worker));
  return polls
    .filter((p) => !p.roles.length || p.roles.some((r) => mine.has(r as never)))
    .map((p) => ({ ...p, dates: p.dates.filter((d) => d >= t) }))
    .filter((p) => p.dates.length > 0);
}

/** Guarda la respuesta de un día (una franja o «NO») y actualiza su disponibilidad. */
export async function answerPoll(workerId: string, pollId: string, date: string, answer: DayAnswer) {
  const poll = await db.availabilityPoll.findUnique({ where: { id: pollId } });
  if (!poll || poll.closedAt || !poll.dates.includes(date) || date < today()) return false;
  const available = answer !== "NO";
  const slot = available ? answer : null;
  await db.pollAnswer.upsert({
    where: { pollId_workerId_date: { pollId, workerId, date } },
    create: { pollId, workerId, date, available, slot },
    update: { available, slot, answeredAt: new Date() },
  });
  // Solo se toca la disponibilidad que puso el propio sondeo (no la que marcó a mano en su calendario)
  const un = await db.unavailability.findUnique({ where: { workerId_date: { workerId, date } } });
  if (un && un.reason !== POLL_REASON) return true;
  if (answer === "DIA") {
    if (un) await db.unavailability.delete({ where: { id: un.id } });
  } else {
    const only = answer === "NO" ? null : answer;
    await db.unavailability.upsert({
      where: { workerId_date: { workerId, date } },
      create: { workerId, date, reason: POLL_REASON, only },
      update: { only },
    });
  }
  return true;
}

/** Quién ha dicho que puede trabajar ese día (en sondeos abiertos) y en qué franja. */
export async function availableOn(date: string) {
  const rows = await db.pollAnswer.findMany({ where: { date, available: true, poll: { closedAt: null } }, select: { workerId: true, slot: true } });
  return new Map(rows.map((r) => [r.workerId, (r.slot ?? "DIA") as Slot]));
}

/** Personal activo al que va dirigido un sondeo (por puesto; sin puestos = todos). Los fijos no: están a tiempo completo. */
export async function pollTargets(roles: string[]) {
  const workers = await db.worker.findMany({ where: { active: true, ...EXTRA_WHERE }, select: { id: true, role: true, roles: true, annualStart: true, annualEnd: true } });
  return workers.filter((w) => !isFixed(w) && (!roles.length || workerRoles(w).some((r) => roles.includes(r))));
}

type Defer = (job: () => Promise<unknown>) => void;
const now: Defer = (job) => void job().catch((e) => console.error("avisos del sondeo", e));

/** Crea el sondeo y avisa al personal (`defer`: p. ej. `after` para no esperar a los avisos en una petición). */
export async function sendPoll(data: { title: string; message: string | null; dates: string[]; roles: string[]; createdBy: string }, defer: Defer = now) {
  const poll = await db.availabilityPoll.create({
    data: { ...data, title: data.title || `Disponibilidad del ${formatDate(data.dates[0])} al ${formatDate(data.dates.at(-1)!)}` },
  });
  const people = await pollTargets(data.roles);
  defer(() => notify({
    workerIds: people.map((p) => p.id),
    workerUrl: "/app",
    title: "¿Qué días puedes trabajar?",
    body: `${poll.title}. Marca en la app los días que puedes (${data.dates.length} días).`,
    tag: `sondeo-${poll.id}`,
  }));
  return { poll, people: people.length };
}

/** Recordatorio a quien aún no ha contestado a un sondeo. Devuelve a cuántos. */
export async function remindPollPending(pollId: string, defer: Defer = now) {
  const poll = await db.availabilityPoll.findUniqueOrThrow({ where: { id: pollId }, include: { answers: { select: { workerId: true } } } });
  const answered = new Set(poll.answers.map((a) => a.workerId));
  const pending = (await pollTargets(poll.roles)).filter((w) => !answered.has(w.id));
  if (pending.length)
    defer(() => notify({ workerIds: pending.map((p) => p.id), workerUrl: "/app", title: "¿Qué días puedes trabajar?", body: `Aún no has respondido: ${poll.title}.`, tag: `sondeo-${pollId}` }));
  return { poll, pending: pending.length };
}
