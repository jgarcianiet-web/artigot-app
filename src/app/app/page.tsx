import Link from "next/link";
import { ClockButtons } from "@/components/ClockButtons";
import { PollCard } from "@/components/PollCard";
import { openPollsFor } from "@/lib/polls";
import { EventInfo } from "@/components/EventInfo";
import { requireWorker } from "@/lib/auth";
import { unreadCounts } from "@/lib/chat";
import { clockWindow, hhmm, radiusOf } from "@/lib/clockRules";
import { db } from "@/lib/db";
import { pendingReviews } from "@/lib/reviews";
import { requestTitle } from "@/lib/docRequests";
import { addDays, callTime, clocksIn, leaveTime, isFixed, isLeadRole, formatDate, num, ROLE_LABEL, today, workedHours, type Role } from "@/lib/domain";
import { Checklist } from "@/components/StaffForms";
import { AvailabilityCalendar } from "@/components/AvailabilityCalendar";
import { checklistFor, getUniform, lines } from "@/lib/staff";
import { respond, startPrivacySignature, setAvailability } from "./actions";
import { Onboarding } from "@/components/Onboarding";
import { incompleteWorkers } from "@/lib/completeness";
import { privacySignature } from "@/lib/privacy";
import { ensurePrlDocs, isPrl, PRL_DOCS } from "@/lib/prl";
import { workerUnread } from "@/lib/workerChat";
import { pushConfig } from "@/lib/push";
import { GROUP_WITH_LEAD } from "@/lib/groups";

/** Meses hacia delante que se pueden marcar en «Mi disponibilidad» */
const MONTHS_AHEAD = 6;

export default async function WorkerHome() {
  const me = await requireWorker();
  const t = today();
  const worker = await db.worker.findUniqueOrThrow({
    where: { id: me.id },
    include: {
      assignments: {
        where: { event: { date: { gte: addDays(t, -60) } } },
        include: { event: { include: { savedVenue: { select: { accessNotes: true } } } }, group: GROUP_WITH_LEAD },
        orderBy: { event: { date: "asc" } },
      },
      unavailabilities: { where: { date: { gte: t, lte: addDays(t, 31 * (MONTHS_AHEAD + 1)) } } },
    },
  });

  // Tarjeta de fichaje: el día del evento y, si pasa de medianoche, hasta que cierra la ventana de fichaje
  const now = new Date();
  // Los fijos que no fichan (p. ej. el maître fijo) no ven la tarjeta de fichaje
  const clockable = worker.assignments.filter(
    (a) =>
      clocksIn(worker) &&
      a.status === "CONFIRMADO" &&
      (a.event.date === t || (a.event.date === addDays(t, -1) && now <= clockWindow(a.event, a.role, a.group).lastAt)),
  );
  const pending = worker.assignments.filter((a) => a.status === "CONVOCADO" && a.event.date >= t);
  const upcoming = worker.assignments.filter((a) => a.status === "CONFIRMADO" && a.event.date >= t && !clockable.includes(a));
  const history = worker.assignments
    .filter((a) => a.status === "CONFIRMADO" && a.event.date < t && !clockable.includes(a))
    .reverse()
    .slice(0, 10);
  const unread = await unreadCounts(
    { kind: "worker", id: me.id, name: me.name, role: me.role },
    [...clockable, ...upcoming].map((a) => a.eventId),
  );

  // Documentos de prevención (PRL): se le preparan en cuanto firma la protección de datos
  if (await privacySignature(me.id)) await ensurePrlDocs(worker);
  const rrhhUnread = await workerUnread(me.id);
  const [uniform, toSign, polls] = await Promise.all([
    getUniform(),
    db.contract.findMany({
      where: { workerId: me.id, signedAt: null, OR: [{ assignment: { status: "CONFIRMADO" } }, { kind: { in: ["RGPD", "JORNADA", "DOCUMENTO", ...PRL_DOCS.map((d) => d.kind)] } }] },
      select: { id: true, title: true, kind: true },
      orderBy: { createdAt: "asc" },
    }),
    openPollsFor(worker),
  ]);
  const docRequests = await db.docRequest.findMany({ where: { workerId: me.id, status: "PENDIENTE" }, orderBy: { createdAt: "asc" } });
  const toReview = worker.assignments.some((a) => isLeadRole(a.role)) ? await pendingReviews(me.id) : [];
  // Bienvenida guiada: protección de datos, datos y documentos, avisos
  const [privacy, incomplete, devices] = await Promise.all([
    privacySignature(me.id),
    incompleteWorkers([me.id]),
    db.device.count({ where: { workerId: me.id } }),
  ]);
  const dataMissing = (incomplete[0]?.missing ?? []).filter((m) => m !== "firma de protección de datos" && m !== "foto de perfil");
  const steps = [
    {
      key: "foto",
      title: "Sube tu foto de perfil",
      // Obligatoria y la aprueba RRHH: hasta entonces no cuenta como hecha
      text: worker.photoStatus === "RECHAZADA"
        ? `Tu foto no vale (${worker.photoNote ?? "sube otra"}). Sube otra de frente, con la cara bien visible.`
        : worker.photoFileId && worker.photoStatus !== "ACEPTADA"
          ? "Ya la has subido: RRHH la está revisando. Te avisaremos cuando esté aprobada o si tienes que subir otra."
          : "De frente y con la cara bien visible. RRHH la revisa.",
      done: !!worker.photoFileId && worker.photoStatus === "ACEPTADA",
      waiting: !!worker.photoFileId && worker.photoStatus !== "ACEPTADA",
    },
    { key: "rgpd", title: "Firma la información de protección de datos", text: "Lee qué datos tratamos y para qué, y fírmalo con el dedo.", done: !!privacy },
    { key: "datos", title: "Completa tus datos y documentos", text: `Necesitamos tu DNI, Seguridad Social e IBAN con sus documentos para darte de alta y pagarte.${dataMissing.length ? ` Te falta: ${dataMissing.join(", ")}.` : ""}`, done: !!privacy && dataMissing.length === 0 },
    {
      key: "prl",
      title: "Firma los documentos de prevención de riesgos",
      text: "Entrega de la información de PRL, de tus EPIs y si quieres o no el reconocimiento médico. Se rellenan solos con tus datos: solo tienes que firmar.",
      done: !!privacy && !toSign.some((c) => isPrl(c.kind)),
      href: toSign.find((c) => isPrl(c.kind)) ? `/app/firmar/${toSign.find((c) => isPrl(c.kind))!.id}` : undefined,
    },
    { key: "avisos", title: "Activa los avisos", text: "Así te enteras al momento de convocatorias, cambios y mensajes del chat.", done: devices > 0 },
  ];
  const blocked = toReview.some((p) => p.overdue);

  const marks = Object.fromEntries(worker.unavailabilities.map((u) => [u.date, (u.only ?? "NO") as "NO" | "MANANA" | "TARDE"]));
  const busy = new Set(worker.assignments.filter((a) => ["CONVOCADO", "CONFIRMADO"].includes(a.status)).map((a) => a.event.date));

  const ChatLink = ({ eventId }: { eventId: string }) => {
    const n = unread.get(eventId) ?? 0;
    return (
      <Link href={`/app/eventos/${eventId}`} className="btn w-full">
        💬 Chat del evento
        {n > 0 && <span className="rounded-full bg-emerald-600 px-1.5 text-xs text-white">{n}</span>}
      </Link>
    );
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-stone-500">{ROLE_LABEL[worker.role as Role]}</p>
        <h1>Hola, {worker.name.split(" ")[0]}</h1>
      </header>

      {/* Lo primero: el servicio de hoy (fichar) y las convocatorias por contestar; los trámites, debajo */}
      {clockable.map((a) => (
        <section key={a.id} className="card space-y-3 border-brand-600 ring-2 ring-brand-100">
          <h2>Hoy trabajas</h2>
          <EventInfo event={a.event} role={a.role} group={a.group} />
          <Checklist id={a.id} {...checklistFor(uniform, a.role, a.event.checklist)} extra={lines(a.event.checklist)} />
          <ClockButtons
            assignmentId={a.id}
            checkIn={a.checkIn}
            checkOut={a.checkOut}
            windowText={(() => {
              const w = clockWindow(a.event, a.role, a.group);
              return `Ficha a menos de ${radiusOf(a.event)} m del evento. Horario normal: de ${hhmm(w.opensAt)} a ${hhmm(w.closesAt)}; si fichas fuera de ese horario, te pediremos el motivo.`;
            })()}
            rules={(() => {
              const w = clockWindow(a.event, a.role, a.group);
              return { opensAt: w.opensAt.toISOString(), closesAt: w.closesAt.toISOString(), firstAt: w.firstAt.toISOString(), lastAt: w.lastAt.toISOString(), lat: a.event.lat, lng: a.event.lng, radius: radiusOf(a.event) };
            })()}
          />
          <ChatLink eventId={a.eventId} />
          {isLeadRole(a.role) && (
            <Link href={`/app/eventos/${a.eventId}/equipo`} className="btn btn-primary w-full">👥 Panel del equipo e incidencias</Link>
          )}
        </section>
      ))}

      {pending.length > 0 && (
      <section className="space-y-3">
        <h2>Convocatorias pendientes {pending.length > 0 && <span className="text-amber-600">({pending.length})</span>}</h2>
        {pending.map((a) => {
          const busy = worker.assignments.filter((o) => o.id !== a.id && (o.status === "CONFIRMADO" || o.status === "CONVOCADO") && o.event.date === a.event.date);
          return (
          <div key={a.id} className="card space-y-3 border-amber-300">
            <EventInfo event={a.event} role={a.role} group={a.group} />
            {busy.length > 0 && (
              <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
                ⚠ Ojo: ese día también estás en {busy.map((o) => `${o.event.name} (${callTime(o.event, o.role, o.group)}${leaveTime(o.event, o.role, o.group) ? `–${leaveTime(o.event, o.role, o.group)}` : ""})`).join(" y ")}. Comprueba que te da tiempo a los dos.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <form action={respond.bind(null, a.id, true)}>
                <button className="btn btn-success w-full py-3" disabled={blocked} title={blocked ? "Completa antes tus valoraciones pendientes" : undefined}>
                  Acepto
                </button>
              </form>
              <form action={respond.bind(null, a.id, false)}>
                <button className="btn btn-danger w-full py-3">No puedo</button>
              </form>
            </div>
            <p className="text-xs text-stone-500">Al aceptar entras en el chat del evento con RRHH y el resto del equipo.</p>
          </div>
          );
        })}
      </section>
      )}


      {steps.some((st) => !st.done) && <Onboarding name={worker.name.split(" ")[0]} steps={steps} push={await pushConfig()} signAction={startPrivacySignature} />}

      {rrhhUnread > 0 && (
        <Link href="/app/rrhh" className="card flex items-center justify-between gap-2 border-emerald-300 bg-emerald-50">
          <span>💬 RRHH te ha escrito {rrhhUnread === 1 ? "un mensaje" : `${rrhhUnread} mensajes`}</span>
          <span className="text-sm font-medium">Leer ›</span>
        </Link>
      )}

      {polls.map((p) => <PollCard key={p.id} poll={p} busy={busy} />)}

      {docRequests.length > 0 && (
        <section className="card space-y-2 border-amber-300 bg-amber-50">
          <h2>📎 RRHH te pide {docRequests.length === 1 ? "un documento" : `${docRequests.length} documentos`}</h2>
          {docRequests.map((r) => (
            <Link key={r.id} href="/app/perfil#pedidos" className="btn w-full justify-between">
              <span className="truncate">{requestTitle(r)}</span>
              <span className="text-xs">{r.rejectReason ? "Súbelo de nuevo ›" : "Subir ›"}</span>
            </Link>
          ))}
        </section>
      )}

      {toSign.length > 0 && (
        <section className="card space-y-2 border-stone-300 bg-stone-100">
          <h2>✍️ Documentos para firmar</h2>
          {toSign.map((c) => (
            <Link key={c.id} href={`/app/firmar/${c.id}`} className="btn w-full justify-between">
              <span className="truncate">{c.title}</span>
              <span className="text-xs">Firmar ›</span>
            </Link>
          ))}
        </section>
      )}

      {toReview.length > 0 && (
        <section className={`card space-y-2 ${blocked ? "border-red-300 bg-red-50" : "border-amber-300 bg-amber-50"}`}>
          <h2>⭐ Valora a tu equipo</h2>
          <p className="text-sm">
            {blocked
              ? "Tienes valoraciones atrasadas. Hasta que las completes no podrás aceptar nuevas convocatorias."
              : "Como responsable del evento, puntúa al personal. RRHH lo usa para elegir los equipos."}
          </p>
          {toReview.map((p) => (
            <Link key={p.id} href={`/app/eventos/${p.id}/valorar`} className="btn w-full justify-between">
              <span>{p.name} · {formatDate(p.date)}</span>
              <span className="text-xs">{p.missing} de {p.total} pendientes</span>
            </Link>
          ))}
        </section>
      )}


      <section className="space-y-3">
        <h2>Próximos servicios confirmados</h2>
        {upcoming.length === 0 && <p className="text-sm text-stone-500">Ninguno por ahora.</p>}
        {upcoming.map((a) => {
          const n = unread.get(a.eventId) ?? 0;
          return (
            <Link key={a.id} href={`/app/eventos/${a.eventId}`} className="card flex items-center justify-between gap-2">
              <span>
                <span className="font-medium">{a.event.name}</span>
                <span className="block text-sm text-stone-500">
                  {formatDate(a.event.date)} · {callTime(a.event, a.role, a.group)} · {a.event.venue}
                </span>
              </span>
              {n > 0 ? (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white">{n}</span>
              ) : (
                <span className="text-stone-400">›</span>
              )}
            </Link>
          );
        })}
      </section>

      {/* Los fijos (contrato indefinido) están a tiempo completo: no se les pregunta la disponibilidad */}
      {!isFixed(worker) && (
      <section className="space-y-3">
        <h2>Mi disponibilidad</h2>
        <p className="text-sm text-stone-500">
          Toca un día para decir si puedes <strong>solo por la mañana</strong> (hasta las 15:00), <strong>solo por la tarde</strong> (desde las 15:00) o si{" "}
          <strong className="text-red-600">no puedes</strong>. Los días sin marcar puedes todo el día.
        </p>
        <AvailabilityCalendar
          today={t}
          monthsAhead={MONTHS_AHEAD}
          marks={marks}
          busy={[...busy]}
          save={setAvailability}
        />
      </section>
      )}

      {history.length > 0 && (
        <section className="space-y-2">
          <h2>Últimos servicios</h2>
          <ul className="card divide-y divide-stone-100 p-0 text-sm">
            {history.map((a) => {
              const h = workedHours(a);
              return (
                <li key={a.id} className="flex justify-between px-4 py-2">
                  <span>
                    {a.event.name} <span className="text-stone-500">· {formatDate(a.event.date)}</span>
                  </span>
                  <span>{h != null ? `${num(h)} h` : "—"}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
