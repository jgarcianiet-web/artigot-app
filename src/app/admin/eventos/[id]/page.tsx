import Link from "next/link";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { notFound } from "next/navigation";
import {
  remindReviews,
  deleteEvent,
  duplicateEvent,
  inviteWorkers,
  removeAssignment,
  decideWithdrawal,
  saveTimesheet,
  setAssignmentStatus,
  setEventStatus,
} from "@/app/actions";
import { ConfirmButton, ListFilter, SelectAll, SubmitButton } from "@/components/client";
import { SaveTemplate } from "./SaveTemplate";
import { TeamAltas } from "./TeamAltas";
import { RedWarnings } from "../../altas/RedWarnings";
import { employmentWarnings } from "@/lib/autoAltas";
import { Groups } from "./Groups";
import { budgetRows, pctText } from "@/lib/budget";
import { AdminTransport } from "./Transport";
import { CoverageBar, NewBadge, ScoreBadge, StatusBadge } from "@/components/ui";
import { newcomers, newcomerText } from "@/lib/newcomers";
import { ADULT_AGE, ageOn } from "@/lib/minors";
import { requireAdmin } from "@/lib/auth";
import { getAutomation } from "@/lib/automation";
import { unreadCounts } from "@/lib/chat";
import { clockWindow, hhmm, radiusOf } from "@/lib/clockRules";
import { db } from "@/lib/db";
import {
  addDays,
  callTime,
  euro,
  EVENT_TYPE_LABEL,
  formatDate,
  isLeadRole,
  num,
  payable,
  rateFor,
  ROLE_LABEL,
  appUrl,
  type Role,
  ROLE_PLURAL,
  ROLES,
  costHours,
  today,
} from "@/lib/domain";
import { REVIEW_DAYS, reviewWindowOpen, teamOf } from "@/lib/reviews";
import { CRITERIA, explainScore, reviewAverage } from "@/lib/scoring";
import { SLOT_SHORT } from "@/lib/slots";
import { candidatesFor, coverage, englishShort, gaps, pickBest } from "@/lib/staffing";
import { englishCoverage, englishMinText } from "@/lib/languages";
import { EventDocs } from "./EventDocs";

function ClockTag({ distance, accuracy, manual, offline, reason }: { distance: number | null; accuracy: number | null; manual: boolean; offline: boolean; reason?: string | null }) {
  // Fichado fuera del horario normal: el motivo que escribió el trabajador
  const why = reason ? <div className="max-w-40 text-[11px] text-amber-800" title={reason}>⏰ {reason}</div> : null;
  if (manual) return <><div className="text-[11px] text-stone-500">✎ manual</div>{why}</>;
  if (distance == null) return why;
  return (
    <>
      <div className="text-[11px] text-emerald-700" title={`Precisión del GPS: ±${accuracy ?? "?"} m${offline ? ". Fichado sin cobertura y enviado después" : ""}`}>
        📍 {distance} m{offline && <span className="ml-1 text-amber-700">· sin cobertura</span>}
      </div>
      {why}
    </>
  );
}

const STATUS_ORDER: Record<string, number> = { CONFIRMADO: 0, CONVOCADO: 1, RECHAZADO: 2, CANCELADO: 3 };

const TABS = [
  { key: "equipo", label: "Equipo" },
  { key: "grupos", label: "Grupos" },
  { key: "horas", label: "Horas y coste" },
  { key: "ss", label: "Seguridad Social" },
  { key: "transporte", label: "Transporte" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function EventDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; sugerir?: string }> }) {
  const adminName = await requireAdmin();
  const event = await db.event.findUnique({
    where: { id: (await params).id },
    include: {
      assignments: { include: { worker: { include: { _count: { select: { devices: true } } } }, group: true }, orderBy: { worker: { name: "asc" } } },
      groups: { orderBy: { position: "asc" } },
    },
  });
  if (!event) notFound();
  const { tab: asked, sugerir } = await searchParams;
  // Por defecto: el equipo hasta el día del evento; desde ese día, las horas
  const tab: Tab = TABS.some((t) => t.key === asked) ? (asked as Tab) : event.date <= today() ? "horas" : "equipo";

  const [candidates, reviews, rates, unread] = await Promise.all([
    candidatesFor(event),
    db.review.findMany({ where: { eventId: event.id }, include: { reviewer: { select: { name: true } } } }),
    db.rate.findMany(),
    unreadCounts({ kind: "admin", name: adminName }, [event.id]),
  ]);
  const unreadChat = unread.get(event.id) ?? 0;
  // Personal nuevo (de Candidatos) entre los convocados y los disponibles
  const fresh = await newcomers(today(), [...event.assignments.map((a) => a.workerId), ...Object.values(candidates).flat().map((c) => c.id)]);
  // Menores de 18 (no pueden trabajar de noche, de 22:00 a 6:00)
  const minors = new Map(
    (await db.worker.findMany({
      where: { id: { in: [...event.assignments.map((a) => a.workerId), ...Object.values(candidates).flat().map((c) => c.id)] }, birthDate: { not: null } },
      select: { id: true, birthDate: true },
    }))
      .map((w) => [w.id, ageOn(w.birthDate!, event.date)] as const)
      .filter(([, age]) => age < ADULT_AGE),
  );
  const night = !event.endTime || event.endTime > "22:00" || event.endTime < event.startTime;
  const MinorBadge = ({ id }: { id: string }) =>
    minors.has(id) ? (
      <span className={`ml-1 rounded px-1.5 text-[11px] ${night ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`} title="Menor de 18: no puede trabajar de noche (22:00–6:00) ni hacer horas extra">
        Menor ({minors.get(id)}){night ? " · no de noche" : ""}
      </span>
    ) : null;
  // Quien ese día también va a otro evento (mañana y tarde): se puede, pero se avisa
  const otherSameDay = new Map<string, string[]>();
  for (const o of await db.assignment.findMany({
    where: { workerId: { in: event.assignments.map((a) => a.workerId) }, eventId: { not: event.id }, status: { in: ["CONVOCADO", "CONFIRMADO"] }, event: { date: event.date } },
    select: { workerId: true, event: { select: { name: true, startTime: true, endTime: true } } },
  })) otherSameDay.set(o.workerId, [...(otherSameDay.get(o.workerId) ?? []), `${o.event.name} ${o.event.startTime}${o.event.endTime ? `–${o.event.endTime}` : ""}`]);
  const [budget] = await budgetRows({ eventId: event.id });
  const cov = coverage(event, event.assignments);
  const eng = englishCoverage(event, event.assignments.map((a) => ({ role: a.role, status: a.status, englishLevel: a.worker.englishLevel })));
  const missing = gaps(event, event.assignments);
  const totalMissing = ROLES.reduce((s, r) => s + missing[r], 0);
  const fillable = ROLES.reduce((s, r) => s + Math.min(missing[r], candidates[r].length), 0);
  // «Selección automática»: solo recomienda (marca a los mejores en cada lista); convoca RRHH con «Convocar seleccionados»
  const suggesting = sugerir === "1";
  const suggested = new Set(
    suggesting ? pickBest(missing, candidates, await englishShort(event)).map((p) => `${p.role}:${p.c.id}`) : [],
  );
  const confirmed = event.assignments.filter((a) => a.status === "CONFIRMADO");
  const withdrawRequests = confirmed.filter((a) => a.withdrawRequestedAt);
  const when = (d: Date) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
  const inviteText = (name: string, role: string) =>
    `Hola ${name.split(" ")[0]}, te convocamos para ${event.name} el ${formatDate(event.date, { long: true })} a las ${callTime(event, role)} en ${event.venue} (${ROLE_LABEL[role as Role]?.toLowerCase() ?? role}). Acepta o rechaza en la app: ${appUrl()}/app`;
  const pendingNoPush = event.assignments.filter((a) => a.status === "CONVOCADO" && a.worker._count.devices === 0);
  const maitres = confirmed.filter((a) => isLeadRole(a.role)); // maître o camarero responsable
  // Lista de comprobación antes de cerrar el evento
  const openIncidents = await db.incident.count({ where: { eventId: event.id, resolved: false } });
  // Altas ya comunicadas de gente de este evento que hay que anular o corregir en RED (p. ej. al aprobar que no venga)
  const redWarnings = await employmentWarnings((await db.assignment.findMany({ where: { eventId: event.id }, select: { workerId: true } })).map((a) => a.workerId));
  const noHours = confirmed.filter((a) => costHours(a, a.worker, event) == null);
  const stillPending = event.assignments.filter((a) => a.status === "CONVOCADO");
  const closeChecks = [
    event.date > today() && "el evento aún no se ha celebrado",
    noHours.length && `${noHours.length} ${noHours.length === 1 ? "persona sin horas" : "personas sin horas"} (${noHours.slice(0, 5).map((a) => a.worker.name).join(", ")}${noHours.length > 5 ? "…" : ""}): no se le pagará hasta tenerlas`,
    openIncidents && `${openIncidents} ${openIncidents === 1 ? "incidencia abierta" : "incidencias abiertas"}`,
    stillPending.length && `${stillPending.length} ${stillPending.length === 1 ? "convocado sin contestar" : "convocados sin contestar"}`,
  ].filter((x): x is string => typeof x === "string");
  // Cada maître o responsable valora a su equipo (con grupos, a su grupo)
  const pendingReviewCount = maitres.reduce((n, m) => {
    const done = new Set(reviews.filter((r) => r.reviewerId === m.workerId).map((r) => r.workerId));
    return n + teamOf(confirmed, m.workerId).filter((a) => !done.has(a.workerId)).length;
  }, 0);
  if (pendingReviewCount > 0 && event.date <= today()) closeChecks.push(`${pendingReviewCount} valoraciones del equipo sin hacer`);


  let totalHours = 0;
  let totalCost = 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">
            {EVENT_TYPE_LABEL[event.type]} {event.status === "CERRADO" && "· Cerrado"}
          </div>
          <h1>{event.name}</h1>
          <p className="text-sm text-stone-600">
            <span className="inline-block first-letter:uppercase">{formatDate(event.date, { long: true })}</span> · Servicio {event.startTime}
            {event.endTime && `–${event.endTime}`}
            {event.unloadTime && ` · Descarga ${event.unloadTime}`}
          </p>
          <p className="text-sm text-stone-600">
            {event.venue}
            {event.client && ` · Cliente: ${event.client}`}
            {event.salesRep && ` · Comercial: ${event.salesRep}`}
          </p>
          {event.lat == null && (
            <p className="mt-1 text-sm font-medium text-amber-700">
              ⚠ Sin ubicación: el personal no podrá fichar.{" "}
              <Link href={`/admin/eventos/${event.id}/editar`} className="underline">Fijar en el mapa</Link>
            </p>
          )}
          {event.notes && <p className="mt-2 max-w-2xl text-sm whitespace-pre-line text-stone-600">{event.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/eventos/${event.id}/chat`} className="btn btn-primary">
            💬 Chat del evento
            {unreadChat > 0 && <span className="rounded-full bg-white px-1.5 text-xs text-brand-700">{unreadChat}</span>}
          </Link>
          <Link href={`/admin/eventos/${event.id}/directo`} className="btn">🔴 En directo</Link>
          <Link href={`/admin/eventos/${event.id}/editar`} className="btn">Editar</Link>
          <form action={setEventStatus.bind(null, event.id, event.status === "CERRADO" ? "ABIERTO" : "CERRADO")}>
            {event.status === "CERRADO" ? (
              <SubmitButton className="btn">Reabrir</SubmitButton>
            ) : (
              <ConfirmButton
                className="btn"
                message={
                  closeChecks.length
                    ? `Antes de cerrar el evento, queda pendiente:\n\n${closeChecks.map((c) => `• ${c}`).join("\n")}\n\n¿Cerrarlo igualmente?`
                    : "Todo listo: horas cerradas, sin incidencias abiertas ni respuestas pendientes. ¿Cerrar el evento?"
                }
              >
                Cerrar evento{closeChecks.length > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-xs text-amber-900">{closeChecks.length}</span>}
              </ConfirmButton>
            )}
          </form>
          <details className="relative">
            <summary className="btn cursor-pointer list-none">Más ▾</summary>
            <div className="absolute right-0 z-20 mt-1 flex w-56 flex-col gap-2 rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
          <SaveTemplate eventId={event.id} suggestion={`${EVENT_TYPE_LABEL[event.type]} ${event.needCamareros + event.needMaitres + event.needResponsables + event.needMozos} personas`} />
          <Link href={`/admin/cuadrante/copiar?k=evento&id=${event.id}`} className="btn" title="Copiar a otro día (o varias semanas) como borrador del cuadrante">⧉ Copiar como borrador</Link>
          <form action={duplicateEvent.bind(null, event.id)}>
            <SubmitButton className="btn w-full">Duplicar</SubmitButton>
          </form>
          <form action={deleteEvent.bind(null, event.id)}>
            <ConfirmButton message="¿Eliminar este evento y todas sus convocatorias?" className="btn btn-danger w-full">Eliminar</ConfirmButton>
          </form>
            </div>
          </details>
        </div>
      </div>

      {tab === "horas" && (() => {
        const b = budget;
        const color = b.deviation == null ? "" : b.deviation > 0 ? "text-red-700" : "text-emerald-700";
        return (
          <section className="card grid gap-3 sm:grid-cols-5 sm:items-center">
            <div><div className="text-xs text-stone-500">Presupuesto de personal{b.estimated && " (calculado)"}</div><div className="text-lg font-semibold tabular-nums">{euro(b.budget)}</div></div>
            <div>
              <div className="text-xs text-stone-500">Gasto según fichajes</div>
              <div className="text-lg font-semibold tabular-nums">{b.cost || b.done ? euro(b.cost) : "—"}</div>
              {b.pending > 0 && <div className="text-xs text-amber-700">{b.pending} sin horas</div>}
            </div>
            <div><div className="text-xs text-stone-500">Desviación</div><div className={`text-lg font-semibold tabular-nums ${color}`}>{b.deviation == null ? "—" : `${b.deviation > 0 ? "+" : ""}${euro(b.deviation)}`}</div></div>
            <div><div className="text-xs text-stone-500">%</div><div className={`text-lg font-semibold tabular-nums ${color}`}>{pctText(b.pct)}</div></div>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <a href={`/admin/informes/presupuestos/pdf?evento=${event.id}`} className="btn btn-sm" target="_blank">PDF</a>
              <Link href={`/admin/eventos/${event.id}/editar`} className="btn btn-sm">Cambiar</Link>
            </div>
            {b.note && <p className="text-sm text-stone-600 sm:col-span-5">{b.note}</p>}
          </section>
        );
      })()}

      <RedWarnings warnings={redWarnings} title="⚠️ Alta ya comunicada a la Seguridad Social: revisar en RED" />

      {/* Solicitudes de no asistencia a menos de 24 h: las aprueba RRHH */}
      {withdrawRequests.length > 0 && (
        <section className="card space-y-2 border-amber-300 bg-amber-50">
          <h2 className="text-base">⚠ {withdrawRequests.length === 1 ? "1 persona pide" : `${withdrawRequests.length} personas piden`} no ir (a menos de 24 h)</h2>
          <p className="text-xs text-amber-900">Hasta que lo apruebes siguen confirmados. Si lo apruebas, deja su sitio y, si está activada la reposición automática, se convoca a otra persona.</p>
          <ul className="divide-y divide-amber-200">
            {withdrawRequests.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="mr-auto">
                  <Link href={`/admin/personal/${a.workerId}`} className="link font-medium">{a.worker.name}</Link>
                  <span className="text-stone-600"> · {ROLE_LABEL[a.role as Role]} · lo pidió {when(a.withdrawRequestedAt!)}</span>
                  <span className="block text-amber-900">Motivo: {a.withdrawReason}</span>
                </span>
                <form action={decideWithdrawal.bind(null, a.id, true)}>
                  <SubmitButton className="btn btn-sm btn-primary">Aprobar</SubmitButton>
                </form>
                <form action={decideWithdrawal.bind(null, a.id, false)}>
                  <SubmitButton className="btn btn-sm">No aprobar</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <EventDocs eventId={event.id} leads={event.assignments.filter((a) => a.status === "CONFIRMADO" && isLeadRole(a.role)).map((a) => a.worker.name)} />

      {/* Cobertura */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>Cobertura</h2>
          {totalMissing > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-stone-500">
                Faltan {totalMissing} · {fillable} candidatos disponibles
              </span>
              <Link href={`/admin/eventos/${event.id}?tab=equipo&sugerir=1`} scroll={false} className="btn btn-primary">⚡ Selección automática</Link>
            </div>
          )}
        </div>
        {eng && (
          <p className={`rounded-lg p-2 text-sm ${eng.confirmed + eng.pending < eng.need ? "bg-red-50 text-red-800" : eng.confirmed < eng.need ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-800"}`}>
            🗣 {englishMinText(eng.min)}: <b>{eng.confirmed}</b> de {eng.need}{eng.all ? " (todos)" : ""} confirmados{eng.pending > 0 && ` y ${eng.pending} convocados`}
            {eng.confirmed + eng.pending < eng.need && ` · faltan ${eng.need - eng.confirmed - eng.pending}: al convocar salen primero los que tienen ese nivel`}
          </p>
        )}
        {pendingNoPush.length > 0 && (
          <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
            🔕 {pendingNoPush.length} {pendingNoPush.length === 1 ? "convocado no tiene" : "convocados no tienen"} los avisos de la app activados y no se enteran de la convocatoria:{" "}
            {pendingNoPush.map((a) => a.worker.name).join(", ")}. Usa el botón «WhatsApp» de cada uno (abajo) para mandársela.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          {cov.map((c) => (
            <div key={c.role} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{ROLE_PLURAL[c.role]}</span>
                <span>
                  <span className="text-emerald-700">{c.confirmed}</span>
                  {c.pending > 0 && <span className="text-amber-600"> + {c.pending} pend.</span>} / {c.need}
                </span>
              </div>
              <CoverageBar {...c} />
            </div>
          ))}
        </div>
        {event.autoConvokeDays != null && event.status === "ABIERTO" && (
          <p className="rounded-lg bg-sky-50 p-2 text-sm text-sky-900">
            🤖{" "}
            {event.autoConvokedAt
              ? `Convocatoria automática hecha el ${formatDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(event.autoConvokedAt))} a las ${hhmm(event.autoConvokedAt)}. Si subes el personal necesario, se convoca solo lo que falte.`
              : `Convocatoria automática el ${formatDate(addDays(event.date, -event.autoConvokeDays))} a partir de las ${(await getAutomation()).convoke.hour}: se convocará solo a los mejor puntuados libres hasta cubrir el personal necesario.`}
          </p>
        )}
        {suggesting && tab === "equipo" && (
          <p className="rounded-lg bg-sky-50 p-2 text-sm text-sky-900">
            ⚡ {suggested.size > 0
              ? <>Revisa las recomendaciones: quita o añade a quien quieras y pulsa <b>Convocar seleccionados</b> en cada puesto. Hasta entonces no se convoca a nadie.</>
              : "No hay nadie libre que recomendar para los huecos que faltan."}{" "}
            <Link href={`/admin/eventos/${event.id}?tab=equipo`} scroll={false} className="underline">Quitar recomendaciones</Link>
          </p>
        )}
        <p className="text-xs text-stone-500">
          «Selección automática» recomienda a quienes tienen mejor puntuación entre los libres ese día y los marca en cada lista; no se convoca a nadie hasta que pulsas «Convocar seleccionados». La puntuación (0-100) sale de las valoraciones de maîtres y camareros responsables, resta por ausencias, retiradas y retrasos, y reparte el trabajo entre quienes están igualados. Cada convocado recibe un aviso en el móvil para aceptar o rechazar; al aceptar entra en el chat del evento.{" "}
          {event.autoReplace
            ? "Reposición automática activada: si alguien rechaza o se retira, se convoca solo al siguiente mejor puntuado del mismo puesto."
            : "Reposición automática desactivada para este evento."}
        </p>
      </section>

      <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-stone-200 px-4 lg:mx-0 lg:px-0" aria-label="Secciones del evento">
        {TABS.map((t) => {
          const n =
            t.key === "grupos" ? event.groups.length : t.key === "equipo" ? event.assignments.filter((a) => a.status === "CONVOCADO" || a.status === "CONFIRMADO").length : 0;
          return (
            <Link
              key={t.key}
              href={`/admin/eventos/${event.id}?tab=${t.key}`}
              scroll={false}
              aria-current={tab === t.key ? "page" : undefined}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap ${tab === t.key ? "border-stone-900 font-semibold text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"}`}
            >
              {t.label}
              {n > 0 && <span className="ml-1 text-xs text-stone-400">{n}</span>}
            </Link>
          );
        })}
      </nav>

      {tab === "grupos" && <Groups event={event} groups={event.groups} members={event.assignments} />}

      {/* Por puesto */}
      {tab === "equipo" && ROLES.filter((role) => cov.find((c) => c.role === role)!.need > 0 || event.assignments.some((a) => a.role === role)).map((role) => {
        const assigned = event.assignments
          .filter((a) => a.role === role)
          .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
        const free = candidates[role];
        return (
          <section key={role} className="grid gap-4 lg:grid-cols-2">
            <div className="card space-y-2">
              <h2>
                {ROLE_PLURAL[role]} convocados{" "}
                <span className="text-sm font-normal text-stone-500">
                  · citación {role !== "MOZO" && event.groups.length ? "la de su grupo" : callTime(event, role)}
                </span>
                {(() => {
                  const n = assigned.filter((a) => fresh.has(a.workerId) && (a.status === "CONFIRMADO" || a.status === "CONVOCADO")).length;
                  return n > 0 && <span className="ml-2 rounded-full bg-lime-100 px-2 py-0.5 text-xs font-medium text-lime-800">{n} {n === 1 ? "nuevo" : "nuevos"}</span>;
                })()}
              </h2>
              {assigned.length === 0 && <p className="text-sm text-stone-500">Nadie convocado todavía.</p>}
              <ul className="divide-y divide-stone-100">
                {assigned.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="mr-auto">
                      <Link href={`/admin/personal/${a.workerId}`} className="link">{a.worker.name}</Link>
                      {fresh.has(a.workerId) && <NewBadge title={newcomerText(fresh.get(a.workerId)!)} />}
                      <MinorBadge id={a.workerId} />
                      {a.group && (
                        <Link href={`/admin/eventos/${event.id}?tab=grupos`} className="ml-1 rounded bg-stone-100 px-1.5 text-[11px] text-stone-700" title={`Entrada ${a.group.callTime ?? event.startTime}${a.group.endTime ? ` · salida ${a.group.endTime}` : ""}`}>
                          {a.group.name}
                        </Link>
                      )}
                      {otherSameDay.has(a.workerId) && (a.status === "CONVOCADO" || a.status === "CONFIRMADO") && (
                        <span className="ml-1 rounded bg-amber-100 px-1.5 text-[11px] text-amber-900" title="Ese día también trabaja en otro evento">
                          ⚠ también en {otherSameDay.get(a.workerId)!.join(", ")}
                        </span>
                      )}
                      {a.worker._count.devices === 0 && !a.notice && (
                        <span className="ml-1 text-xs text-amber-700" title="No ha activado los avisos de la app en ningún móvil: no le llegan las notificaciones">🔕 sin avisos</span>
                      )}
                      {a.withdrawRequestedAt && a.status === "CONFIRMADO" && (
                        <span className="ml-1 rounded bg-amber-100 px-1.5 text-[11px] text-amber-900" title={`Motivo: ${a.withdrawReason ?? ""}`}>⏳ pide no ir</span>
                      )}
                      {a.withdrew && a.withdrawReason && a.status !== "CONFIRMADO" && (
                        <span className="block text-xs text-stone-500">No va: {a.withdrawReason}</span>
                      )}
                      {a.notice && a.status !== "CONFIRMADO" && (
                        <span className={`block text-xs ${a.noticeOk ? "text-emerald-700" : "text-amber-700"}`} title="Resultado del aviso de la convocatoria">{a.notice}</span>
                      )}
                    </span>
                    {a.status === "CONVOCADO" && (
                      <WhatsAppButton phone={a.worker.phone} text={inviteText(a.worker.name, a.role)} className="btn btn-sm border-emerald-300 text-emerald-800" title="Abre WhatsApp con la convocatoria ya escrita">WhatsApp</WhatsAppButton>
                    )}
                    <StatusBadge status={a.status} />
                    {a.status !== "CONFIRMADO" && (
                      <form action={setAssignmentStatus.bind(null, a.id, "CONFIRMADO")}>
                        <button className="btn btn-sm" title="Marcar como confirmado (p. ej. confirmó por teléfono)">✓</button>
                      </form>
                    )}
                    {a.status === "CONVOCADO" && (
                      <form action={setAssignmentStatus.bind(null, a.id, "RECHAZADO")}>
                        <button className="btn btn-sm" title="Avisó de que no puede ir: se marca como rechazado y, si está activada, se convoca a un sustituto">
                          No puede
                        </button>
                      </form>
                    )}
                    {a.status === "CONFIRMADO" && (
                      <form action={setAssignmentStatus.bind(null, a.id, "CANCELADO")}>
                        <button className="btn btn-sm" title="Cancelar su participación">Cancelar</button>
                      </form>
                    )}
                    {(a.status === "RECHAZADO" || a.status === "CANCELADO") && (
                      <form action={setAssignmentStatus.bind(null, a.id, "CONVOCADO")}>
                        <button className="btn btn-sm" title="Volver a convocar">↺</button>
                      </form>
                    )}
                    <form action={removeAssignment.bind(null, a.id)}>
                      <button className="btn btn-sm btn-danger" title="Quitar de la lista">✕</button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>

            <form key={suggesting ? "sugerir" : "vacio"} action={inviteWorkers.bind(null, event.id, role)} className="card space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2>
                  {ROLE_PLURAL[role]} disponibles <span className="text-sm font-normal text-stone-500">({free.length})</span>
                </h2>
                {free.length > 0 && <SubmitButton className="btn btn-sm btn-primary">Convocar seleccionados</SubmitButton>}
              </div>
              {free.length === 0 ? (
                <p className="text-sm text-stone-500">No quedan {ROLE_PLURAL[role].toLowerCase()} libres ese día.</p>
              ) : (
                <>
                <ListFilter name="workerId" />
                <div className="max-h-96 overflow-y-auto">
                  <table className="table">
                    <thead className="sticky top-0 z-10 bg-white">
                      <tr>
                        <th className="w-8"><SelectAll name="workerId" /></th>
                        <th>Nombre</th>
                        <th>Puntuación</th>
                        <th className="text-right" title="Servicios en los últimos 30 días">30 d</th>
                      </tr>
                    </thead>
                    <tbody>
                      {free.map((c) => (
                        <tr key={c.id} data-search={`${c.name} ${c.zone ?? ""} ${c.phone ?? ""} ${(c.phone ?? "").replace(/\D/g, "")}`}>
                          <td>
                            <input
                              type="checkbox"
                              name="workerId"
                              value={c.id}
                              className="size-4"
                              defaultChecked={suggested.has(`${role}:${c.id}`)}
                            />
                          </td>
                          <td>
                            {c.name}
                            {suggested.has(`${role}:${c.id}`) && <span className="ml-1.5 rounded bg-sky-100 px-1.5 text-[11px] text-sky-800">⚡ recomendado</span>}
                            {fresh.has(c.id) && <NewBadge title={newcomerText(fresh.get(c.id)!)} />}
                            <MinorBadge id={c.id} />
                            {c.available && <span className="ml-1.5 rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-800" title="Ha dicho en un sondeo que puede trabajar este día">✓ disponible</span>}
                            {event.englishMin && c.role !== "MOZO" && (c.speaksEnglish
                              ? <span className="ml-1.5 rounded bg-indigo-100 px-1.5 text-[11px] text-indigo-800">🗣 inglés {c.englishLevel?.toLowerCase()}</span>
                              : <span className="ml-1.5 text-[11px] text-stone-400">{c.englishLevel ? `inglés ${c.englishLevel.toLowerCase()}` : "inglés sin indicar"}</span>)}
                            {c.slot && c.slot !== "DIA" && !c.slotConflict && <span className="ml-1.5 rounded bg-sky-100 px-1.5 text-[11px] text-sky-800">{SLOT_SHORT[c.slot]}</span>}
                            {c.busyWith && <div className="text-xs text-amber-800">⚠ Ese día ya está en {c.busyWith}</div>}
                            {c.slotConflict && <div className="text-xs text-amber-800">⚠ Ese día {SLOT_SHORT[c.slot!]} ({c.slot === "MANANA" ? "hasta" : "desde"} las 15:00)</div>}
                            {c.zone && <div className="text-xs text-stone-500">{c.zone}</div>}
                            {c.mainRole !== role && (
                              <div className="text-xs text-stone-500">Puesto principal: {ROLE_LABEL[c.mainRole as keyof typeof ROLE_LABEL]?.toLowerCase()}</div>
                            )}
                          </td>
                          <td><ScoreBadge score={c.score.score} title={explainScore(c.score)} /></td>
                          <td className="text-right">{c.recentEvents}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </form>
          </section>
        );
      })}

      {/* Valoraciones del maître / camarero responsable */}
      {tab === "horas" && event.date <= today() && confirmed.some((a) => !isLeadRole(a.role)) && (
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Valoraciones del equipo</h2>
            {maitres.length > 0 && pendingReviewCount > 0 && reviewWindowOpen(event) && (
              <form action={remindReviews.bind(null, event.id)}>
                <SubmitButton className="btn btn-sm">🔔 Recordar al responsable ({pendingReviewCount} pendientes)</SubmitButton>
              </form>
            )}
          </div>
          {maitres.length === 0 ? (
            <p className="text-sm text-amber-700">Este evento no tiene maître ni camarero responsable confirmado: nadie valorará al equipo.</p>
          ) : (
            <p className="text-xs text-stone-500">
              Valora {maitres.map((m) => `${m.worker.name} (${ROLE_LABEL[m.role as keyof typeof ROLE_LABEL].toLowerCase()})`).join(" y ")}: desde el inicio del servicio hasta {REVIEW_DAYS} días después. Si
              se retrasa más de un día, no puede aceptar nuevas convocatorias hasta completarlas.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  {CRITERIA.map((c) => (
                    <th key={c.key} className="text-center">{c.label}</th>
                  ))}
                  <th className="text-center">Media</th>
                  <th>Comentario</th>
                </tr>
              </thead>
              <tbody>
                {confirmed
                  .filter((a) => !isLeadRole(a.role))
                  .map((a) => {
                    const rs = reviews.filter((r) => r.workerId === a.workerId);
                    if (!rs.length) {
                      return (
                        <tr key={a.id}>
                          <td>{a.worker.name}</td>
                          <td colSpan={CRITERIA.length + 2} className="text-sm text-stone-400">Pendiente de valorar</td>
                        </tr>
                      );
                    }
                    return rs.map((r) => {
                      const avg = reviewAverage(r);
                      return (
                        <tr key={r.id}>
                          <td>
                            {a.worker.name}
                            {rs.length > 1 && <div className="text-xs text-stone-500">por {r.reviewer.name}</div>}
                          </td>
                          {r.noShow ? (
                            <td colSpan={CRITERIA.length + 1} className="text-center font-medium text-red-700">No se presentó</td>
                          ) : (
                            <>
                              {CRITERIA.map((c) => (
                                <td key={c.key} className="text-center">{r[c.key]}</td>
                              ))}
                              <td className="text-center font-semibold">{avg?.toFixed(1).replace(".", ",")}</td>
                            </>
                          )}
                          <td className="max-w-xs text-sm text-stone-600">{r.comment}</td>
                        </tr>
                      );
                    });
                  })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "transporte" && confirmed.length > 0 && <AdminTransport eventId={event.id} meetingPoint={event.meetingPoint} meetingTime={event.meetingTime} />}

      {tab === "ss" && confirmed.length > 0 && <TeamAltas eventId={event.id} eventDate={event.date} confirmed={confirmed} />}

      {(tab === "transporte" || tab === "ss" || tab === "horas") && confirmed.length === 0 && (
        <p className="card text-sm text-stone-500">Aún no hay personal confirmado.</p>
      )}

      {/* Fichaje */}
      {tab === "horas" && confirmed.length > 0 && (
        <form action={saveTimesheet.bind(null, event.id)} className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Fichaje y horas</h2>
            <SubmitButton>Guardar horas</SubmitButton>
          </div>
          <p className="text-xs text-stone-500">
            El personal ficha desde la app con su ubicación (a menos de {radiusOf(event)} m). Horario normal de {hhmm(clockWindow(event, "CAMARERO").opensAt)} a{" "}
            {hhmm(clockWindow(event, "CAMARERO").closesAt)} (los mozos desde {hhmm(clockWindow(event, "MOZO").opensAt)}{event.groups.length > 0 && "; en los grupos, según su hora de entrada y de salida"}); fuera de ese horario puede fichar, pero tiene que
            escribir el motivo (⏰) y RRHH recibe un aviso. 📍 = distancia
            al evento al fichar. ✎ = hora corregida por RRHH. «Sin cobertura» = fichado sin señal con la hora del momento y enviado después. Las horas manuales tienen prioridad.
          </p>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Puesto</th>
                  {event.groups.length > 0 && <th>Grupo</th>}
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Horas manuales</th>
                  <th className="text-right">Horas</th>
                  <th className="text-right">Importe</th>
                </tr>
              </thead>
              <tbody>
                {[...confirmed].sort((x, y) => (x.group?.position ?? 999) - (y.group?.position ?? 999)).map((a) => {
                  const h = costHours(a, a.worker, event);
                  const { billedHours, amount } = payable(h, rateFor(rates, a.role, event.type, a.worker.customRates));
                  totalHours += billedHours ?? 0;
                  totalCost += amount;
                  return (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap">{a.worker.name}</td>
                      <td>{ROLE_LABEL[a.role as keyof typeof ROLE_LABEL]}</td>
                      {event.groups.length > 0 && (
                        <td className="text-sm whitespace-nowrap">{a.group ? `${a.group.name} · ${a.group.callTime ?? event.startTime}–${a.group.endTime ?? event.endTime ?? "…"}` : "—"}</td>
                      )}
                      <td>
                        <input type="time" name={`in_${a.id}`} defaultValue={a.checkIn ?? ""} className="input w-28" />
                        <ClockTag distance={a.checkInDistance} accuracy={a.checkInAccuracy} manual={a.checkInManual} offline={a.checkInOffline} reason={a.checkInReason} />
                      </td>
                      <td>
                        <input type="time" name={`out_${a.id}`} defaultValue={a.checkOut ?? ""} className="input w-28" />
                        <ClockTag distance={a.checkOutDistance} accuracy={a.checkOutAccuracy} manual={a.checkOutManual} offline={a.checkOutOffline} reason={a.checkOutReason} />
                      </td>
                      <td>
                        <input
                          name={`hours_${a.id}`}
                          inputMode="decimal"
                          defaultValue={a.hoursOverride ?? ""}
                          placeholder="—"
                          className="input w-20"
                        />
                      </td>
                      <td className="text-right">{billedHours != null ? num(billedHours) : <span className="text-stone-400">sin fichar</span>}</td>
                      <td className="text-right">{billedHours != null ? euro(amount) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td colSpan={event.groups.length > 0 ? 6 : 5}>Total</td>
                  <td className="px-3 py-2 text-right">{num(totalHours)}</td>
                  <td className="px-3 py-2 text-right">{euro(totalCost)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </form>
      )}
    </div>
  );
}
