import { claim } from "./reminderLog";
import { runAutomations } from "./automationJobs";
import { clockWindow, hhmm, madridTime, serviceSpan } from "./clockRules";
import { db } from "./db";
import { inviteExternal } from "./externalSign";
import { mailEnabled, sendMail } from "./mail";
import { addDays, appUrl, callTime, loginId, loginUrl, formatDate, isLeadRole, LEAD_ROLES, ROLE_LABEL, type Role } from "./domain";
import { notify } from "./push";
import { REVIEW_DAYS, teamOf } from "./reviews";
import { DOC_LABEL, DOC_WARN_DAYS } from "./staff";
import { generateTimeRecords, monthLabel, shiftMonth } from "./timeRecord";
import { audit } from "./audit";
import { GROUP_WITH_LEAD, groupLine } from "./groups";
import { incompleteWorkers, missingText, onlyPhoto } from "./completeness";
import { backupNow } from "./backup";
import { syncAutoEmployments } from "./autoAltas";
import { migrateFilesToStorage, sweepOrphanFiles } from "./files";
import { storageEnabled } from "./storage";
import { getConvocationSettings } from "./convocation";
import { autoReplace } from "./staffing";
import { getAutomation } from "./automation";
import { CANDIDATE_RETENTION_MONTHS, purgeOldCandidates } from "./candidates";
import { createDocRequests, requestTitle } from "./docRequests";

/**
 * Avisos automáticos. Se comprueban cada pocos minutos; cada aviso se registra en ReminderLog
 * con una clave única, así que nunca se envía dos veces (ni con varios servidores a la vez).
 */
export const REMINDERS = {
  /** Hora (Madrid) del día anterior a partir de la que se envía el recordatorio del evento */
  DAY_BEFORE_HOUR: "17:00",
  /** Minutos tras la citación sin fichar para avisar de un posible retraso */
  LATE_AFTER_MIN: 10,
  /** Minutos tras la hora de salida sin ficharla: aviso al trabajador (aún dentro del horario normal, sin tener que dar motivo) */
  NO_CHECKOUT_AFTER_MIN: 15,
  /** Minutos tras la hora de salida sin ficharla: aviso al maître o camarero responsable */
  NO_CHECKOUT_LEAD_AFTER_MIN: 45,
  /** Hora (Madrid) del día siguiente al evento para recordar las valoraciones pendientes */
  REVIEW_REMINDER_HOUR: "10:00",
  /** Hora (Madrid) del recordatorio de datos incompletos y cada cuántos días se repite */
  DATA_REMINDER_HOUR: "11:00",
  DATA_EVERY_DAYS: 3,
  /** Hora (Madrid) del resumen de documentos por revisar para RRHH */
  DOCS_DIGEST_HOUR: "09:00",
  /** Hora (Madrid) de la copia de seguridad nocturna */
  BACKUP_HOUR: "03:00",
  INTERVAL_MS: 5 * 60_000,
};

const madridDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(d);

export async function runReminders(now = new Date()) {
  const today = madridDate(now);
  const sent: string[] = [];
  const hours = (ms: number) => ms / 3_600_000;

  // 1. Convocatorias sin responder: recordatorio al trabajador, aviso a RRHH y, si sigue sin
  //    contestar, se da por rechazada y se convoca al siguiente (se cuenta desde la última convocatoria)
  const conv = await getConvocationSettings();
  const pending = await db.assignment.findMany({
    where: { status: "CONVOCADO", event: { date: { gte: today }, status: "ABIERTO" } },
    include: { event: true, worker: { select: { name: true } } },
  });
  for (const a of pending) {
    const since = a.noticeAt ?? a.createdAt;
    const key = `${a.id}:${since.getTime()}`;
    const waited = hours(now.getTime() - since.getTime());
    if (conv.replace && a.event.autoReplace && waited >= conv.replaceHours) {
      const r = await db.assignment.updateMany({
        where: { id: a.id, status: "CONVOCADO" },
        data: { status: "RECHAZADO", respondedAt: now, notes: `Sin respuesta en ${conv.replaceHours} h` },
      });
      if (r.count) {
        await notify({
          workerIds: [a.workerId],
          workerUrl: "/app",
          title: "Convocatoria caducada",
          body: `No contestaste a ${a.event.name} (${formatDate(a.event.date)}) y se ha convocado a otra persona.`,
          tag: `cad-${a.id}`,
        });
        await audit("Automático", "Sistema", "Convocatoria", "Sin respuesta", `${a.worker.name} no contestó a ${a.event.name} en ${conv.replaceHours} h: se pasa al siguiente`, { entityId: a.eventId });
        await autoReplace(a.eventId, a.role as Role, `${a.worker.name} (no contestó)`);
        sent.push(`sin-respuesta:${a.worker.name}`);
      }
      continue;
    }
    if (waited >= conv.remindHours && (await claim(`pendiente-trabajador:${key}`))) {
      await notify({
        workerIds: [a.workerId],
        workerUrl: `/app/eventos/${a.eventId}`,
        title: "Convocatoria pendiente",
        body: `Aún no has respondido a ${a.event.name} (${formatDate(a.event.date)}). ¿Puedes ir?${conv.replace && a.event.autoReplace ? ` Si no contestas, pasará a otra persona.` : ""}`,
        tag: `inv-${a.eventId}`,
        emailFallback: true,
      });
      sent.push(`pendiente-trabajador:${a.worker.name}`);
    }
    if (waited >= conv.rrhhHours && (await claim(`pendiente-rrhh:${key}`))) {
      await notify({
        admins: true,
        adminUrl: `/admin/eventos/${a.eventId}`,
        title: "Sin respuesta",
        body: `${a.worker.name} lleva ${Math.floor(waited)} h sin responder a ${a.event.name} (${formatDate(a.event.date)}).`,
        tag: `sinresp-${a.id}`,
      });
      sent.push(`pendiente-rrhh:${a.worker.name}`);
    }
  }

  // 2. Recordatorio el día anterior al equipo confirmado
  const tomorrow = addDays(today, 1);
  if (now >= madridTime(today, REMINDERS.DAY_BEFORE_HOUR)) {
    const team = await db.assignment.findMany({
      where: { status: "CONFIRMADO", event: { date: tomorrow, status: "ABIERTO" } },
      include: { event: true, group: GROUP_WITH_LEAD },
    });
    for (const a of team) {
      if (!(await claim(`dia-antes:${a.id}`))) continue;
      await notify({
        workerIds: [a.workerId],
        workerUrl: `/app/eventos/${a.eventId}`,
        title: `Mañana: ${a.event.name}`,
        body: `${a.group ? `${groupLine(a.group, a.event.startTime, a.role)}. ` : ""}Citación a las ${callTime(a.event, a.role, a.group)} en ${a.event.venue}.${a.event.meetingPoint ? ` Punto de encuentro: ${a.event.meetingPoint}${a.event.meetingTime ? ` a las ${a.event.meetingTime}` : ""}.` : ""}${a.event.notes ? " Revisa las notas del evento." : ""}`,
        tag: `manana-${a.eventId}`,
      });
      sent.push(`dia-antes:${a.id}`);
    }
  }

  // 3. Posible retraso: confirmado sin fichar pasados unos minutos de su citación
  const todays = await db.assignment.findMany({
    // Quien no ficha (fijo sin fichaje) no cuenta
    where: { status: "CONFIRMADO", checkIn: null, event: { date: { in: [today, addDays(today, -1)] } }, NOT: { worker: { noClock: true, contractCode: { in: ["100", "200"] } } } },
    include: { event: true, group: { select: { callTime: true, endTime: true } }, worker: { select: { name: true, phone: true } } },
  });
  for (const a of todays) {
    const call = madridTime(a.event.date, callTime(a.event, a.role, a.group));
    const lateFrom = new Date(call.getTime() + REMINDERS.LATE_AFTER_MIN * 60_000);
    if (now < lateFrom || now > clockWindow(a.event, a.role, a.group).closesAt) continue;
    if (!(await claim(`retraso:${a.id}`))) continue;
    const leads = await db.assignment.findMany({
      // Con grupos: el responsable de su grupo (y quien dirige el evento sin grupo)
      where: { eventId: a.eventId, status: "CONFIRMADO", role: { in: [...LEAD_ROLES] }, workerId: { not: a.workerId }, ...(a.groupId && { OR: [{ groupId: a.groupId }, { groupId: null }] }) },
      select: { workerId: true },
    });
    await notify({
      workerIds: [a.workerId],
      workerUrl: "/app",
      title: "¿Llegas tarde?",
      body: `Tu citación en ${a.event.name} era a las ${hhmm(call)} y no has fichado. Ficha al llegar o avisa por el chat.`,
      tag: `retraso-${a.id}`,
    });
    await notify({
      workerIds: leads.map((l) => l.workerId),
      workerUrl: `/app/eventos/${a.eventId}/equipo`,
      admins: true,
      adminUrl: `/admin/eventos/${a.eventId}/directo`,
      title: "⏰ Sin fichar",
      body: `${a.worker.name} (${ROLE_LABEL[a.role as Role]?.toLowerCase() ?? a.role}) no ha fichado en ${a.event.name}; citación a las ${hhmm(call)}. Tel. ${a.worker.phone}`,
      tag: `retraso-${a.id}`,
    });
    sent.push(`retraso:${a.worker.name}`);
  }

  // 3b. Salida sin fichar: con la entrada fichada y sin la salida, pasada su hora de salida (la de su grupo o la del evento)
  const open = await db.assignment.findMany({
    where: { status: "CONFIRMADO", checkIn: { not: null }, checkOut: null, event: { date: { in: [today, addDays(today, -1)] } } },
    include: { event: true, group: { select: { callTime: true, endTime: true } }, worker: { select: { name: true, phone: true } } },
  });
  for (const a of open) {
    const { end } = serviceSpan(a.event, a.role, a.group);
    // Pasado el límite ya no se puede fichar: lo corrige RRHH en la hoja del evento
    if (now > clockWindow(a.event, a.role, a.group).lastAt) continue;
    if (now >= new Date(end.getTime() + REMINDERS.NO_CHECKOUT_AFTER_MIN * 60_000) && (await claim(`salida:${a.id}`))) {
      await notify({
        workerIds: [a.workerId],
        workerUrl: "/app",
        title: "No has fichado la salida",
        body: `Tu salida en ${a.event.name} era a las ${hhmm(end)} y no la has fichado. Fíchala ahora desde la app.`,
        tag: `salida-${a.id}`,
      });
      sent.push(`salida:${a.worker.name}`);
    }
    if (now >= new Date(end.getTime() + REMINDERS.NO_CHECKOUT_LEAD_AFTER_MIN * 60_000) && (await claim(`salida-resp:${a.id}`))) {
      const leads = await db.assignment.findMany({
        // Con grupos: el responsable de su grupo (y quien dirige el evento sin grupo)
        where: { eventId: a.eventId, status: "CONFIRMADO", role: { in: [...LEAD_ROLES] }, workerId: { not: a.workerId }, ...(a.groupId && { OR: [{ groupId: a.groupId }, { groupId: null }] }) },
        select: { workerId: true },
      });
      if (leads.length) {
        await notify({
          workerIds: leads.map((l) => l.workerId),
          workerUrl: `/app/eventos/${a.eventId}/equipo`,
          title: "⏰ Salida sin fichar",
          body: `${a.worker.name} (${ROLE_LABEL[a.role as Role]?.toLowerCase() ?? a.role}) no ha fichado la salida en ${a.event.name}; salida a las ${hhmm(end)}. Recuérdaselo. Tel. ${a.worker.phone ?? "—"}`,
          tag: `salida-${a.id}`,
        });
      }
    }
  }

  // 4. Valoraciones pendientes: la mañana siguiente al evento, al maître / camarero responsable
  if (now >= madridTime(today, REMINDERS.REVIEW_REMINDER_HOUR)) {
    const leads = await db.assignment.findMany({
      where: {
        status: "CONFIRMADO",
        role: { in: [...LEAD_ROLES] },
        event: { date: { gte: addDays(today, -REVIEW_DAYS), lt: today } },
      },
      include: {
        event: {
          include: {
            assignments: { where: { status: "CONFIRMADO" }, select: { workerId: true, role: true, groupId: true } },
            reviews: { select: { workerId: true, reviewerId: true } },
          },
        },
      },
    });
    for (const l of leads) {
      const team = teamOf(l.event.assignments, l.workerId);
      const done = new Set(l.event.reviews.filter((r) => r.reviewerId === l.workerId).map((r) => r.workerId));
      const missing = team.filter((a) => !done.has(a.workerId)).length;
      if (!missing || !(await claim(`valorar:${l.id}`))) continue;
      await notify({
        workerIds: [l.workerId],
        workerUrl: `/app/eventos/${l.eventId}/valorar`,
        title: "Valora a tu equipo",
        body: `Te faltan ${missing} valoraciones de ${l.event.name}. Hasta completarlas no podrás aceptar nuevas convocatorias.`,
        tag: `rev-${l.eventId}`,
      });
      sent.push(`valorar:${l.id}`);
    }
  }

  // 5. Documentos que caducan: 30 días antes y el día que caducan. Al trabajador se le pide el nuevo (le sale en
  //    «RRHH te pide» hasta que lo sube y RRHH lo revisa) y a RRHH se le avisa.
  const docs = await db.workerDocument.findMany({
    where: { expiresAt: { not: null, lte: addDays(today, DOC_WARN_DAYS) }, worker: { active: true } },
    include: { worker: { select: { id: true, name: true } } },
  });
  for (const d of docs) {
    // Si ya ha subido uno más nuevo del mismo documento, este no cuenta
    const newer = await db.workerDocument.count({
      where: { workerId: d.workerId, type: d.type, label: d.label, id: { not: d.id }, OR: [{ expiresAt: null, createdAt: { gt: d.createdAt } }, { expiresAt: { gt: d.expiresAt! } }] },
    });
    if (newer) continue;
    const expired = d.expiresAt! <= today;
    const key = `${expired ? "doc-caducado" : "doc-caduca"}:${d.id}`;
    if (!(await claim(key))) continue;
    const what = d.label || DOC_LABEL[d.type] || "Un documento";
    const when = expired ? `caducó el ${formatDate(d.expiresAt!)}` : `caduca el ${formatDate(d.expiresAt!)}`;
    const asked = await createDocRequests([d.workerId], { type: d.type, label: d.label, message: `El que tenemos ${when}: sube el nuevo.` }, "Automático (caducidad)");
    if (!asked.created) {
      // Ya se le había pedido: solo se le recuerda
      await notify({
        workerIds: [d.workerId],
        workerUrl: "/app/perfil#pedidos",
        title: expired ? "Documento caducado" : "Documento a punto de caducar",
        body: `${what} ${when}. Sube el nuevo desde tu perfil.`,
        tag: `doc-${d.id}`,
        emailFallback: true,
      });
    }
    await notify({
      admins: true,
      adminUrl: `/admin/personal/${d.workerId}`,
      title: expired ? "Documento caducado" : "Documento a punto de caducar",
      body: `${d.worker.name}: ${what} ${when}. Se le ha pedido el nuevo.`,
      tag: `doc-${d.id}`,
    });
    sent.push(key);
  }

  // 6. Registro de jornada: el día 2 de cada mes (desde las 10:00) se envía a firmar el del mes anterior
  if (Number(today.slice(8)) >= 2 && now >= madridTime(today, REMINDERS.REVIEW_REMINDER_HOUR)) {
    const prev = shiftMonth(today.slice(0, 7), -1);
    if (await claim(`jornada:${prev}`)) {
      const r = await generateTimeRecords(prev, "Automático", { inRequest: false });
      if (r.total) {
        await notify({
          admins: true,
          adminUrl: `/admin/jornada?mes=${prev}`,
          title: "Registro de jornada enviado",
          body: `Se ha enviado a firmar el registro de jornada de ${monthLabel(prev)} a ${r.created} personas.`,
          tag: `jornada-${prev}`,
        });
      }
      sent.push(`jornada:${prev}`);
    }
  }

  // 10. Altas y bajas automáticas según el personal confirmado
  await syncAutoEmployments().catch((e) => console.error("altas automáticas", e));

  // 12. Documentos enviados a firmar: a los 2 días, un recordatorio a quien aún no ha firmado (una sola vez)
  const unsigned = await db.contract.findMany({
    where: { kind: "DOCUMENTO", signedAt: null, createdAt: { lt: new Date(now.getTime() - 2 * 864e5) } },
    select: { id: true, workerId: true, title: true, requestId: true },
  });
  for (const c of unsigned) {
    if (!(await claim(`firma-recordatorio:${c.id}`))) continue;
    await notify({
      workerIds: [c.workerId],
      workerUrl: `/app/firmar/${c.id}`,
      title: "✍️ Tienes un documento sin firmar",
      body: `Falta tu firma en «${c.title}». Ábrelo en la app y fírmalo.`,
      tag: `firma-${c.requestId}`,
      emailFallback: true,
    });
    sent.push(`firma-recordatorio:${c.id}`);
  }
  // Y a las personas de fuera que van por email (a las de WhatsApp se lo recuerda RRHH desde el envío)
  const externals = await db.externalSigner.findMany({
    where: { signedAt: null, channel: "EMAIL", expiresAt: { gt: now }, createdAt: { lt: new Date(now.getTime() - 2 * 864e5) } },
    include: { request: { select: { title: true, message: true, createdBy: true } } },
  });
  for (const x of externals) {
    if (!(await claim(`firma-recordatorio:${x.id}`))) continue;
    await inviteExternal(x, x.request, true).catch((e) => console.error("recordatorio firma externa", x.email, e));
    sent.push(`firma-recordatorio:${x.id}`);
  }

  // 13. Documentos pedidos por RRHH: a los 2 días (de pedirlo o de rechazar el que subió), un recordatorio si no lo ha subido
  const asked = await db.docRequest.findMany({ where: { status: "PENDIENTE", worker: { active: true } } });
  for (const r of asked) {
    const since = r.rejectReason && r.reviewedAt ? r.reviewedAt : r.createdAt;
    if (now.getTime() - since.getTime() < 2 * 864e5) continue;
    if (!(await claim(`doc-pedido:${r.id}:${since.getTime()}`))) continue;
    await notify({
      workerIds: [r.workerId],
      workerUrl: "/app/perfil#pedidos",
      title: "📎 Te falta subir un documento",
      body: `RRHH te pidió: ${requestTitle(r)}. Súbelo desde la app (foto o PDF).`,
      tag: "doc-pedido",
      emailFallback: true,
    });
    sent.push(`doc-pedido:${r.id}`);
  }

  // 11. Automatizaciones: convocatoria automática, disponibilidad semanal y email diario de A3
  sent.push(...(await runAutomations(now)));

  // 8. Datos incompletos: recordatorio al trabajador cada 3 días (cada día si tiene servicio en la próxima semana).
  // Se puede pausar en Ajustes → Automatizaciones (p. ej. mientras el personal aún no tiene su código de acceso).
  if (now >= madridTime(today, REMINDERS.DATA_REMINDER_HOUR) && (await getAutomation()).dataReminder.enabled) {
    const dayNumber = Math.floor(new Date(`${today}T12:00:00Z`).getTime() / 864e5);
    for (const w of await incompleteWorkers()) {
      const key = w.upcoming ? `datos:${w.id}:${today}` : `datos:${w.id}:c${Math.floor(dayNumber / REMINDERS.DATA_EVERY_DAYS)}`;
      if (!(await claim(key))) continue;
      // Si solo le falta la foto, el aviso habla solo de la foto
      const photo = onlyPhoto(w.missing);
      await notify({
        workerIds: [w.id],
        workerUrl: photo ? "/app/perfil#foto" : "/app/perfil",
        title: photo ? "Sube tu foto de perfil" : w.upcoming ? "Completa tus datos antes del servicio" : "Completa tus datos",
        body: photo
          ? "RRHH necesita tu foto de perfil: de frente y con la cara bien visible. Hazla o elígela desde tu perfil."
          : `Te falta: ${missingText(w.missing)}. Sin ello no podemos darte de alta ni pagarte. Complétalo en tu perfil.`,
        tag: "datos",
      });
      // Quien aún no ha entrado en la app no recibe avisos: se le escribe al email
      if (!w.devices && w.email && mailEnabled()) {
        await sendMail(
          w.email,
          photo ? "Sube tu foto de perfil en la app de Artigot" : "Completa tus datos en la app de Artigot",
          `Hola ${w.name.split(" ")[0]},\n\n${photo ? "RRHH necesita tu foto de perfil: de frente y con la cara bien visible." : `en la app de Artigot te falta: ${missingText(w.missing)}. Sin ello no podemos darte de alta ni pagarte.`}\nEntra con tu ${loginId(w)?.label ?? "DNI"} y tu código de acceso y complétalo en tu perfil. Si no tienes el código, pídeselo a RRHH.`,
          [],
          { button: { label: "Completar mis datos", url: loginUrl() } },
        ).catch((e) => console.error("email datos", w.id, e));
      }
      sent.push(key);
    }
  }

  // 9. Resumen diario a RRHH de los documentos por revisar
  if (now >= madridTime(today, REMINDERS.DOCS_DIGEST_HOUR)) {
    const pendingDocs = await db.workerDocument.count({ where: { verified: false, worker: { active: true } } });
    if (pendingDocs && (await claim(`docs-revisar:${today}`))) {
      await notify({
        admins: true,
        adminUrl: "/admin/documentos",
        title: "Documentos por revisar",
        body: `Hay ${pendingDocs} ${pendingDocs === 1 ? "documento" : "documentos"} del personal pendientes de revisar.`,
        tag: "docs-revisar",
      });
      sent.push(`docs-revisar:${today}`);
    }
  }

  // 7. Mantenimiento nocturno (desde las 03:00): archivos al almacén, copia de seguridad y limpieza
  if (now >= madridTime(today, REMINDERS.BACKUP_HOUR) && storageEnabled() && (await claim(`copia:${today}`))) {
    try {
      const m = await migrateFilesToStorage(50, 5 * 60_000);
      const b = await backupNow();
      const orphans = await sweepOrphanFiles();
      await audit("Copia automática", "Sistema", "Copias", "Copia nocturna", `Copia de seguridad ${b.key} (${Math.round(b.size / 1024)} KB)${m.moved ? `; ${m.moved} archivos movidos al almacén` : ""}${orphans ? `; ${orphans} archivos huérfanos borrados` : ""}`);
      sent.push(`copia:${b.key}`);
    } catch (e) {
      console.error("copia nocturna", e);
      await notify({ admins: true, adminUrl: "/admin/ajustes/copias", title: "⚠️ Copia de seguridad fallida", body: `La copia de esta noche no se ha podido hacer: ${(e as Error).message}`, tag: "copia" });
    }
  }

  // 8. Candidatos que no llegaron a trabajar con nosotros: sus datos se borran pasado el plazo (una vez al día)
  if (await claim(`candidatos:${today}`)) {
    const n = await purgeOldCandidates(now);
    if (n) {
      await audit("Borrado automático", "Sistema", "Candidatos", "Datos caducados", `${n} ${n === 1 ? "candidatura" : "candidaturas"} de más de ${CANDIDATE_RETENTION_MONTHS} meses borradas`);
      sent.push(`candidatos:${n}`);
    }
  }

  return sent;
}

let started = false;

/** Arranca la comprobación periódica (una vez por proceso). */
export function startReminderLoop() {
  if (started) return;
  started = true;
  const tick = () =>
    runReminders().catch((e) => console.error("avisos automáticos", e));
  setTimeout(tick, 30_000);
  setInterval(tick, REMINDERS.INTERVAL_MS).unref?.();
}
