import Link from "next/link";
import { privacySignature } from "@/lib/privacy";
import { incompleteWorkers } from "@/lib/completeness";
import { notFound } from "next/navigation";
import { accessText, mailEnabled } from "@/lib/mail";
import { EmailCode } from "./EmailCode";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { AdminPhotoUpload, RequestPhotoButton } from "./AdminPhoto";
import { PhotoReview } from "@/components/PhotoReview";
import { PHOTO_STATUS } from "@/lib/photo";
import {
  addLoan,
  adminUploadDocument,
  cancelDocRequest,
  remindDocRequest,
  requestDocumentFor,
  deleteDocument,
  deleteLoan,
  returnLoan,
  verifyDocument,
  addUnavailability,
  deleteWorker,
  regenerateAccessCode,
  removeUnavailability,
  toggleNewcomer,
  toggleDataComplete,
  toggleWorkerActive,
  testWorkerPush,
} from "@/app/actions";
import { newcomers, newcomerText } from "@/lib/newcomers";
import { minorStatus } from "@/lib/minors";
import { prlStatus } from "@/lib/prl";
import { AdminPushTest } from "@/components/PushTest";
import { ConfirmButton, CopyButton, SubmitButton } from "@/components/client";
import { Empty, NewBadge, RoleBadge, ScoreBadge, Stars, StatusBadge } from "@/components/ui";
import { computeScores, CRITERIA, reviewAverage, SCORING } from "@/lib/scoring";
import { DocumentUploadForm, RequestDocForm } from "@/components/StaffForms";
import { requestTitle } from "@/lib/docRequests";
import { DOC_LABEL, docState, formatIban } from "@/lib/staff";
import { db } from "@/lib/db";
import { annualText, CENTER_LABEL, CONTRACT_SHORT, euro, formatDate, isFixedContract, loginId, num, ownRatesText, today, workedHours } from "@/lib/domain";
import { getAutomation } from "@/lib/automation";
import { type Slot, SLOT_SHORT } from "@/lib/slots";
import { languagesText } from "@/lib/languages";

const DEVICE_LABEL: Record<string, string> = { web: "Navegador / web app", fcm: "App Android", apns: "App iPhone" };


export default async function WorkerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ email?: string }> }) {
  const emailResult = (await searchParams).email;
  const t = today();
  const worker = await db.worker.findUnique({
    where: { id: (await params).id },
    include: {
      devices: { orderBy: { createdAt: "desc" } },
      unavailabilities: { where: { date: { gte: t } }, orderBy: { date: "asc" } },
      assignments: { include: { event: true }, orderBy: { event: { date: "desc" } }, take: 50 },
      documents: { orderBy: { createdAt: "desc" } },
      docRequests: { where: { status: { in: ["PENDIENTE", "ENTREGADO"] } }, orderBy: { createdAt: "asc" } },
      employments: { orderBy: { startDate: "desc" }, take: 20 },
      loans: { orderBy: [{ returnedAt: "asc" }, { deliveredAt: "desc" }] },
      reviews: {
        include: { event: { select: { id: true, name: true, date: true } }, reviewer: { select: { name: true } } },
        orderBy: { event: { date: "desc" } },
        take: 30,
      },
    },
  });
  if (!worker) notFound();
  const privacy = await privacySignature(worker.id);
  const minor = await minorStatus(worker);
  const prl = await prlStatus(worker.id);
  // Documentos que RRHH le ha enviado a firmar
  const sent = await db.contract.findMany({ where: { workerId: worker.id, kind: "DOCUMENTO" }, select: { id: true, title: true, signedAt: true, createdAt: true }, orderBy: { createdAt: "desc" } });
  // Con «datos completos» lo que no está en la app no es una falta (RRHH ya lo tiene)
  const Missing = () => (worker.dataCompleteAt ? <span className="text-stone-400">—</span> : <span className="text-amber-700">Falta</span>);
  const missing = worker.active ? ((await incompleteWorkers([worker.id]))[0]?.missing ?? []) : [];

  const instructions = accessText(worker);
  // Entra con su DNI/NIE (el usuario de todos); mientras no lo tengamos, con su teléfono o su email
  const login = loginId(worker);
  const dataReminderOn = (await getAutomation()).dataReminder.enabled;
  const score = (await computeScores([worker.id], today())).get(worker.id)!;
  const isNew = (await newcomers(today(), [worker.id])).get(worker.id);
  const criteriaAvg = CRITERIA.map((c) => {
    const vals = worker.reviews.map((r) => r[c.key]).filter((v): v is number => v != null);
    return { ...c, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
  });
  const fmt = (n: number) => n.toFixed(1).replace(".", ",");
  const deviceKinds = [...new Set(worker.devices.map((d) => DEVICE_LABEL[d.kind] ?? d.kind))];

  return (
    <div className="space-y-6">
      {emailResult && (
        <p className={`rounded-lg p-3 text-sm ${emailResult === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
          {emailResult === "ok" ? `✓ Usuario creado y código de acceso enviado a ${worker.email}.` : `Usuario creado. ${emailResult}`}
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-4">
          <div className="shrink-0 space-y-1 text-center">
            {worker.photoFileId ? (
              <a href={`/api/files/${worker.photoFileId}`} target="_blank">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/files/${worker.photoFileId}`} alt={`Foto de ${worker.name}`} className="size-20 rounded-full object-cover" />
              </a>
            ) : (
              <div className="flex size-20 items-center justify-center rounded-full bg-stone-200 text-3xl" title="Sin foto">👤</div>
            )}
            {worker.photoStatus && (
              <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${PHOTO_STATUS[worker.photoStatus]?.cls ?? ""}`}>{PHOTO_STATUS[worker.photoStatus]?.label}</span>
            )}
          </div>
        <div>
          <h1>{worker.name}</h1>
          {isNew && <p className="text-xs text-lime-800">{newcomerText(isNew)}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-600">
            <span className="inline-flex items-center">
              <RoleBadge role={worker.role} />
              {isNew && <NewBadge title={newcomerText(isNew)} />}
            </span>
            {worker.roles.filter((r) => r !== worker.role).map((r) => (
              <span key={r} className="opacity-70"><RoleBadge role={r} /></span>
            ))}
            <Stars value={worker.rating} />
            {worker.phone ? <a href={`tel:${worker.phone}`}>{worker.phone}</a> : <span className="text-amber-700">Sin teléfono (entra con su email)</span>}
            {worker.email && <span>· {worker.email}</span>}
            {worker.zone && <span>· {worker.zone}</span>}
            {languagesText(worker) ? <span>· 🗣 {languagesText(worker)}</span> : <span className="text-amber-700">· Sin nivel de inglés</span>}
            {!worker.active && <span className="font-medium text-red-600">· Inactivo</span>}
          </div>
          {worker.notes && <p className="mt-2 max-w-xl text-sm whitespace-pre-line text-stone-600">{worker.notes}</p>}
          <div className="mt-2 space-y-2">
            {worker.photoStatus === "PENDIENTE" && worker.photoFileId && <PhotoReview workerId={worker.id} />}
            {worker.photoStatus === "RECHAZADA" && worker.photoNote && <p className="text-xs text-red-700">Foto rechazada: {worker.photoNote}. Se le ha pedido otra.</p>}
            {(!worker.photoFileId || worker.photoStatus === "RECHAZADA") && worker.active && <RequestPhotoButton id={worker.id} />}
            <AdminPhotoUpload id={worker.id} />
          </div>
        </div>
          </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/mensajes/personal/${worker.id}`} className="btn">💬 Mensaje</Link>
          <Link href={`/admin/documentos/firmar/nuevo?trabajador=${worker.id}`} className="btn">✍️ Enviar documento</Link>
          <Link href={`/admin/personal/${worker.id}/editar`} className="btn">Editar</Link>
          <form action={toggleNewcomer.bind(null, worker.id)}>
            <SubmitButton className="btn">{isNew ? "Quitar «Nuevo»" : "Marcar como nuevo"}</SubmitButton>
          </form>
          <form action={toggleWorkerActive.bind(null, worker.id)}>
            <SubmitButton className="btn">{worker.active ? "Dar de baja" : "Reactivar"}</SubmitButton>
          </form>
          <form action={deleteWorker.bind(null, worker.id)}>
            <ConfirmButton message="¿Eliminar definitivamente este trabajador y todo su historial?">Eliminar</ConfirmButton>
          </form>
        </div>
      </div>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Puntuación para la selección automática</h2>
          <span className="text-3xl"><ScoreBadge score={score.score} /></span>
        </div>
        <div className="grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <div className="text-xs text-stone-500">Calidad (valoraciones)</div>
            <div className="font-medium">{fmt(score.quality)} <span className="text-stone-500">· media {fmt(score.average)}/5 · {score.reviewCount} valoraciones</span></div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Fiabilidad (12 meses)</div>
            <div className={score.penalties.reliability ? "font-medium text-red-700" : "font-medium text-emerald-700"}>
              {score.penalties.reliability ? `−${score.penalties.reliability}` : "Sin incidencias"}
            </div>
            <div className="text-xs text-stone-500">{score.noShows} ausencias · {score.withdrawals + score.lateWithdrawals} bajas{score.lateWithdrawals ? ` (${score.lateWithdrawals} a última hora)` : ""} · {score.lates} retrasos</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Rotación (30 días)</div>
            <div className="font-medium">{score.penalties.rotation ? `−${score.penalties.rotation}` : "0"}</div>
            <div className="text-xs text-stone-500">{score.recentEvents} servicios recientes</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Por criterio</div>
            {criteriaAvg.map((c) => (
              <div key={c.key} className="flex justify-between text-xs">
                <span>{c.label}</span>
                <span className="font-medium">{c.avg == null ? "—" : fmt(c.avg)}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-stone-500">
          Las estrellas de RRHH ({worker.rating}/5) cuentan como {SCORING.PRIOR_WEIGHT} valoraciones de partida. Cada ausencia resta {SCORING.NO_SHOW_PENALTY},
          cada baja tras confirmar {SCORING.WITHDRAWAL_PENALTY} si es con más de 24 h y {SCORING.LATE_WITHDRAWAL_PENALTY} si es a última hora (menos de 24 h), y cada
          retraso de más de {SCORING.LATE_GRACE_MIN} min {SCORING.LATE_PENALTY}.
        </p>
        {worker.reviews.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm font-medium text-brand-700">Ver valoraciones ({worker.reviews.length})</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>Maître</th>
                    <th className="text-center">Media</th>
                    <th>Comentario</th>
                  </tr>
                </thead>
                <tbody>
                  {worker.reviews.map((r) => {
                    const avg = reviewAverage(r);
                    return (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap">
                          <Link href={`/admin/eventos/${r.event.id}`} className="link">{r.event.name}</Link>
                          <div className="text-xs text-stone-500">{formatDate(r.event.date)}</div>
                        </td>
                        <td>{r.reviewer.name}</td>
                        <td className="text-center font-semibold">
                          {r.noShow ? <span className="text-red-700">No se presentó</span> : avg != null && fmt(avg)}
                        </td>
                        <td className="text-sm text-stone-600">{r.comment}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <section className="card space-y-3">
        <h2>Acceso a la app</h2>
        <div className="flex flex-wrap items-end gap-6">
          <div>
            <div className="text-xs text-stone-500">Usuario{login ? ` (${login.label})` : ""}</div>
            <div className="font-mono text-lg font-medium">{login ? login.value : <span className="font-sans text-sm text-amber-700">Falta el DNI/NIE para que pueda entrar</span>}</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Código de acceso</div>
            <div className="font-mono text-2xl tracking-[0.3em]">{worker.accessCode}</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Avisos activos en</div>
            <div className="text-sm">{deviceKinds.length ? deviceKinds.join(", ") : <span className="text-amber-700">ningún dispositivo todavía</span>}</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">En la app</div>
            <div className="text-sm">
              {worker.firstLoginAt ? (
                `Entró por primera vez el ${formatDate(worker.firstLoginAt.toISOString().slice(0, 10))}`
              ) : (
                <span className="text-amber-700">
                  Aún no ha entrado
                  {worker.accessEmailedAt && ` · datos de acceso enviados por email el ${formatDate(worker.accessEmailedAt.toISOString().slice(0, 10))}${worker.accessEmails > 1 ? ` (${worker.accessEmails} veces)` : ""}`}
                </span>
              )}
            </div>
          </div>
        </div>
        {worker.lockedUntil && worker.lockedUntil > new Date() && (
          <p className="text-sm text-red-600">Bloqueado por intentos fallidos. Genera un código nuevo para desbloquearlo.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <CopyButton text={instructions} label="Copiar instrucciones de acceso" />
          <WhatsAppButton phone={worker.phone} text={instructions}>💬 Enviar por WhatsApp</WhatsAppButton>
          {worker.email && mailEnabled() && <EmailCode id={worker.id} email={worker.email} />}
          <form action={regenerateAccessCode.bind(null, worker.id)}>
            <ConfirmButton className="btn btn-sm" message="Se cerrará su sesión en todos sus dispositivos y tendrá que entrar con el código nuevo. ¿Continuar?">
              Generar código nuevo
            </ConfirmButton>
          </form>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Datos laborales</h2>
            <form action={toggleDataComplete.bind(null, worker.id)}>
              <SubmitButton className={`btn btn-sm ${worker.dataCompleteAt ? "" : "btn-success"}`}>
                {worker.dataCompleteAt ? "Volver a pedirle los datos" : "✓ Marcar datos completos"}
              </SubmitButton>
            </form>
          </div>
          {worker.dataCompleteAt && (
            <p className="rounded bg-emerald-50 p-2 text-sm text-emerald-800">
              ✓ Datos completos desde el {formatDate(worker.dataCompleteAt.toISOString().slice(0, 10))}: ya los tenemos, no se le piden en la app ni cuenta como datos incompletos.
            </p>
          )}
          {missing.length > 0 && (
            <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">
              Falta: {missing.join(", ")}.{" "}
              {dataReminderOn ? "Se le recuerda automáticamente." : "El recordatorio automático está en pausa (Ajustes → Automatizaciones)."}
            </p>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-stone-500">Protección de datos</dt>
            <dd>
              {privacy ? (
                <span className="text-emerald-700">✓ Firmada el {formatDate(privacy.signedAt!.toISOString().slice(0, 10))} · <a href={`/api/contracts/${privacy.id}/pdf`} target="_blank" className="link">PDF</a></span>
              ) : (
                <span className="text-amber-700">Sin firmar (se le pide al subir documentos)</span>
              )}
            </dd>
            <dt className="text-stone-500">Prevención (PRL)</dt>
            <dd className="space-y-0.5">
              {prl.map((d) => (
                <div key={d.kind}>
                  {d.doc?.signedAt ? (
                    <span className="text-emerald-700">
                      ✓ {d.title.split(" · ")[1]}
                      {d.kind === "PRL_RECONOCIMIENTO" && (d.doc.data as { choice?: string } | null)?.choice && ` (${(d.doc.data as { choice?: string }).choice === "SI" ? "sí desea" : "no desea"} reconocimiento)`} ·{" "}
                      <a href={`/api/contracts/${d.doc.id}/pdf`} target="_blank" className="link">PDF</a>
                    </span>
                  ) : (
                    <span className="text-amber-700">{d.title.split(" · ")[1]}: {d.doc ? "pendiente de firmar" : "se le pedirá al firmar la protección de datos"}</span>
                  )}
                </div>
              ))}
            </dd>
            {sent.length > 0 && (
              <>
                <dt className="text-stone-500">Documentos enviados</dt>
                <dd className="space-y-0.5">
                  {sent.map((d) => (
                    <div key={d.id}>
                      {d.signedAt ? (
                        <span className="text-emerald-700">✓ {d.title} · firmado el {formatDate(d.signedAt.toISOString().slice(0, 10))} · <a href={`/api/contracts/${d.id}/pdf`} target="_blank" className="link">PDF</a></span>
                      ) : (
                        <span className="text-amber-700">{d.title}: pendiente de firmar</span>
                      )}
                    </div>
                  ))}
                </dd>
              </>
            )}
            <dt className="text-stone-500">DNI / NIE</dt><dd>{worker.dni ?? <Missing />}</dd>
            <dt className="text-stone-500">Seguridad Social</dt><dd>{worker.nss ?? <Missing />}</dd>
            <dt className="text-stone-500">IBAN</dt><dd className="font-mono text-xs">{worker.iban ? formatIban(worker.iban) : <Missing />}</dd>
            <dt className="text-stone-500">Nacimiento</dt><dd>{worker.birthDate ? formatDate(worker.birthDate, { long: true }) : <Missing />}</dd>
            {minor && (
              <>
                <dt className="text-stone-500">Menor de edad</dt>
                <dd>
                  {minor.state === "authorized" ? (
                    <span className="text-emerald-700">
                      {minor.age} años · ✓ Autorizado por {minor.contract!.signerName} ({(minor.contract!.data as { relation?: string; tutorDni?: string } | null)?.relation?.toLowerCase()}, {(minor.contract!.data as { tutorDni?: string } | null)?.tutorDni}) ·{" "}
                      <a href={`/api/contracts/${minor.contract!.id}/pdf`} target="_blank" className="link">PDF</a>
                    </span>
                  ) : minor.state === "needs-tutor" ? (
                    <span className="text-amber-700">{minor.age} años · Falta la autorización de su padre, madre o tutor: la app se la pide y no le deja seguir sin ella.</span>
                  ) : (
                    <span className="text-red-700">{minor.age} años · Menor de 16: no puede trabajar (revisa la fecha).</span>
                  )}
                  <div className="text-xs text-stone-500">Menor de 18: no puede trabajar de noche (22:00–6:00) ni hacer horas extra.</div>
                </dd>
              </>
            )}
            <dt className="text-stone-500">Dirección</dt><dd>{worker.address ?? <Missing />}</dd>
            <dt className="text-stone-500">Avisos</dt>
            <dd className="space-y-1">
              {worker.devices.length === 0 ? (
                <span className="text-amber-700">🔕 Sin activar en ningún móvil: no le llegan las convocatorias</span>
              ) : (
                <ul className="text-xs">
                  {worker.devices.map((d) => (
                    <li key={d.id}>
                      {d.label ?? (d.kind === "web" ? "Navegador" : d.kind)}
                      {d.lastError ? (
                        <span className="text-red-700"> · ✗ último aviso falló: {d.lastError}</span>
                      ) : d.lastOkAt ? (
                        <span className="text-emerald-700"> · ✓ último aviso enviado {formatDate(d.lastOkAt.toISOString().slice(0, 10))}</span>
                      ) : (
                        <span className="text-stone-500"> · activado, aún sin avisos</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <AdminPushTest action={testWorkerPush.bind(null, worker.id)} />
            </dd>
            <dt className="text-stone-500">Contrato</dt>
            <dd>
              {CONTRACT_SHORT[worker.contractCode ?? "300"]}
              {isFixedContract(worker) && (worker.noClock ? " · no ficha" : " · ficha")}
              {annualText(worker) && ` · ${annualText(worker)} (ficha)`}
              {(isFixedContract(worker) || annualText(worker)) && worker.monthlySalary != null && ` · nómina ${euro(worker.monthlySalary)}`}
            </dd>
            <dt className="text-stone-500">Código A3</dt><dd>{worker.a3Code ?? <Missing />}</dd>
            <dt className="text-stone-500">Centro A3</dt>
            <dd>{worker.a3Center ? (CENTER_LABEL[worker.a3Center] ?? worker.a3Center) : <span className="text-amber-700">Sin indicar (se usa el 1 · Madrid)</span>}</dd>
            <dt className="text-stone-500">Tarifa propia</dt>
            <dd>
              {ownRatesText(worker.customRates) || <span className="text-stone-400">la de su puesto</span>}
            </dd>
          </dl>
          <p className="pt-1 text-xs"><Link href={`/admin/registro?id=${worker.id}`} className="link">Historial de cambios de esta ficha</Link></p>
          <h3 className="pt-2 font-semibold">Altas y bajas</h3>
          {worker.employments.length === 0 ? (
            <p className="text-sm text-stone-500">Sin altas registradas. <Link href="/admin/altas" className="link">Registrar</Link></p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {worker.employments.map((e) => (
                <li key={e.id} className="flex justify-between gap-2 py-1.5">
                  <span>{formatDate(e.startDate)} → {e.endDate ? formatDate(e.endDate) : "sin baja"}</span>
                  <span className="text-xs text-stone-500">{e.contractType}{e.startReported ? "" : " · alta sin comunicar"}</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="pt-2 font-semibold">Documentos</h3>
          {worker.docRequests.length > 0 && (
            <ul className="divide-y divide-amber-100 rounded-lg bg-amber-50 px-3 text-sm">
              {worker.docRequests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">📎 Pedido: {requestTitle(r)}</div>
                    <div className="text-xs text-stone-600">
                      {r.status === "ENTREGADO" ? (
                        <span className="font-medium text-amber-800">Subido, por revisar</span>
                      ) : r.rejectReason ? (
                        <span className="text-red-700">Rechazado ({r.rejectReason}): pendiente de que lo suba de nuevo</span>
                      ) : (
                        "Pendiente de que lo suba"
                      )}
                      {" · "}pedido por {r.requestedBy} el {formatDate(r.createdAt.toISOString().slice(0, 10))}
                    </div>
                  </div>
                  {r.status === "ENTREGADO" ? (
                    <Link href="/admin/documentos" className="btn btn-sm">Revisar</Link>
                  ) : (
                    <form action={remindDocRequest.bind(null, r.id)}><SubmitButton className="btn btn-sm">Recordar</SubmitButton></form>
                  )}
                  <form action={cancelDocRequest.bind(null, r.id)}>
                    <ConfirmButton className="btn btn-sm btn-danger" message="¿Anular esta petición? Ya no le aparecerá en la app.">Anular</ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {worker.documents.length === 0 && <p className="text-sm text-stone-500">Sin documentos.</p>}
          <ul className="divide-y divide-stone-100 text-sm">
            {worker.documents.map((d) => {
              const st = docState(d.expiresAt, t);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{DOC_LABEL[d.type] ?? d.type}{d.label && ` · ${d.label}`}</div>
                    <div className="text-xs text-stone-500">
                      {d.expiresAt && (
                        <span className={st === "caducado" ? "font-medium text-red-700" : st === "caduca-pronto" ? "font-medium text-amber-700" : ""}>
                          {st === "caducado" ? "Caducado" : "Caduca"} el {formatDate(d.expiresAt)} ·{" "}
                        </span>
                      )}
                      subido por {d.uploadedBy}
                    </div>
                  </div>
                  {d.fileId && <a href={`/api/files/${d.fileId}`} target="_blank" className="btn btn-sm">Ver</a>}
                  {d.verified ? (
                    <span className="text-xs text-emerald-700">✓ Revisado</span>
                  ) : (
                    <form action={verifyDocument.bind(null, d.id)}><button className="btn btn-sm btn-success">Marcar revisado</button></form>
                  )}
                  <form action={deleteDocument.bind(null, d.id)}>
                    <ConfirmButton className="btn btn-sm btn-danger" message="¿Eliminar este documento?">✕</ConfirmButton>
                  </form>
                </li>
              );
            })}
          </ul>
          <RequestDocForm action={requestDocumentFor.bind(null, worker.id)} />
          <details className="text-sm">
            <summary className="cursor-pointer text-stone-600">¿Ya lo tienes tú? Súbelo directamente</summary>
            <div className="pt-2"><DocumentUploadForm action={adminUploadDocument.bind(null, worker.id)} title="Añadir documento" /></div>
          </details>
        </section>

        <section className="card space-y-3">
          <h2>Material prestado</h2>
          {worker.loans.length === 0 && <p className="text-sm text-stone-500">No tiene material de la empresa.</p>}
          <ul className="divide-y divide-stone-100 text-sm">
            {worker.loans.map((l) => (
              <li key={l.id} className={`flex flex-wrap items-center gap-2 py-2 ${l.returnedAt ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{l.quantity > 1 && `${l.quantity} × `}{l.item}</div>
                  <div className="text-xs text-stone-500">
                    Entregado el {formatDate(l.deliveredAt)}
                    {l.returnedAt && ` · devuelto el ${formatDate(l.returnedAt)}`}
                    {l.notes && ` · ${l.notes}`}
                  </div>
                </div>
                {!l.returnedAt && (
                  <form action={returnLoan.bind(null, l.id)}><button className="btn btn-sm">Devuelto</button></form>
                )}
                <form action={deleteLoan.bind(null, l.id)}>
                  <ConfirmButton className="btn btn-sm btn-danger" message="¿Borrar este registro?">✕</ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
          <form action={addLoan.bind(null, worker.id)} className="grid grid-cols-[1fr_4rem] gap-2">
            <input name="item" className="input" placeholder="Material (p. ej. chaqueta negra)" required />
            <input name="quantity" type="number" min={1} defaultValue={1} className="input" aria-label="Cantidad" />
            <input name="deliveredAt" type="date" defaultValue={t} className="input" required aria-label="Fecha de entrega" />
            <SubmitButton className="btn">Registrar</SubmitButton>
            <input name="notes" className="input col-span-2" placeholder="Notas (talla, fianza…)" />
          </form>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <section className="card space-y-3">
          <h2>Días no disponibles</h2>
          <form action={addUnavailability.bind(null, worker.id)} className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Desde</label>
              <input type="date" name="from" min={t} className="input" required />
            </div>
            <div>
              <label className="label">Hasta (opcional)</label>
              <input type="date" name="to" min={t} className="input" />
            </div>
            <input name="reason" placeholder="Motivo (opcional)" className="input col-span-2" />
            <SubmitButton className="btn col-span-2">Añadir</SubmitButton>
          </form>
          {worker.unavailabilities.length === 0 ? (
            <p className="text-sm text-stone-500">Disponible todos los días próximos.</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {worker.unavailabilities.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-1.5">
                  <span>
                    {formatDate(u.date)}
                    {u.only && <span className="text-amber-800"> · {SLOT_SHORT[u.only as Slot]}</span>}
                    {u.reason && <span className="text-stone-500"> · {u.reason}</span>}
                  </span>
                  <form action={removeUnavailability.bind(null, u.id)}>
                    <button className="text-xs text-red-600 hover:underline">Quitar</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card space-y-3">
          <h2>Historial de servicios</h2>
          {worker.assignments.length === 0 ? (
            <Empty>Todavía no ha sido convocado a ningún evento.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Evento</th>
                    <th>Estado</th>
                    <th className="text-right">Horas</th>
                  </tr>
                </thead>
                <tbody>
                  {worker.assignments.map((a) => {
                    const h = workedHours(a);
                    return (
                      <tr key={a.id}>
                        <td className="whitespace-nowrap">{formatDate(a.event.date)}</td>
                        <td><Link href={`/admin/eventos/${a.eventId}`} className="link">{a.event.name}</Link></td>
                        <td><StatusBadge status={a.status} /></td>
                        <td className="text-right">{h != null ? num(h) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
