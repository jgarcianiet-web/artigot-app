import { db } from "./db";
import { addDays, today } from "./domain";
import { IDENTITY_DOCS } from "./identityDocs";
import { getPrivacy } from "./privacy";

/**
 * Qué le falta a cada persona para tener la ficha completa:
 * protección de datos firmada (versión vigente), foto de perfil, teléfono, DNI, nº de la Seguridad Social e IBAN,
 * cada uno con su documento, email y nivel de inglés.
 * Si RRHH lo ha marcado como «datos completos» (ya los tiene, p. ej. un fijo), no le falta nada.
 */

const LABEL: Record<string, string> = { dni: "DNI", nss: "nº de la Seguridad Social", iban: "IBAN" };
const DOC_NAME: Record<string, string> = { DNI: "foto del DNI", NSS: "documento de afiliación a la Seguridad Social", CUENTA: "certificado de la cuenta" };

export type Incomplete = { id: string; name: string; phone: string | null; email: string | null; dni: string | null; devices: number; missing: string[]; upcoming: boolean };

export async function incompleteWorkers(workerIds?: string[]): Promise<Incomplete[]> {
  const t = today();
  const { version } = await getPrivacy();
  const workers = await db.worker.findMany({
    where: { active: true, ...(workerIds && { id: { in: workerIds } }) },
    select: {
      id: true, name: true, phone: true, email: true, dni: true, nss: true, iban: true, englishLevel: true, dataCompleteAt: true, photoStatus: true, photoFileId: true,
      _count: { select: { devices: true } },
      documents: { where: { type: { in: IDENTITY_DOCS.map((d) => d.type) } }, select: { type: true } },
      contracts: { where: { kind: "RGPD", version, signedAt: { not: null } }, select: { id: true }, take: 1 },
      assignments: { where: { status: { in: ["CONVOCADO", "CONFIRMADO"] }, event: { date: { gte: t, lte: addDays(t, 7) } } }, select: { id: true }, take: 1 },
    },
    orderBy: { name: "asc" },
  });
  const out: Incomplete[] = [];
  for (const w of workers) {
    // La foto pendiente de revisar no cuenta como falta: ya la ha subido
    const noPhoto = !w.photoFileId || w.photoStatus === "RECHAZADA";
    const row = { id: w.id, name: w.name, phone: w.phone, email: w.email, dni: w.dni, devices: w._count.devices, upcoming: w.assignments.length > 0 };
    // «Datos completos»: RRHH ya tiene sus datos y no se le piden, pero la foto de perfil sí (no la cubre)
    if (w.dataCompleteAt) {
      if (noPhoto) out.push({ ...row, missing: [PHOTO_MISSING] });
      continue;
    }
    const missing: string[] = [];
    if (!w.contracts.length) missing.push("firma de protección de datos");
    if (noPhoto) missing.push(PHOTO_MISSING);
    if (!w.phone) missing.push("teléfono");
    const docs = new Set(w.documents.map((d) => d.type));
    for (const d of IDENTITY_DOCS) {
      if (!w[d.field]) missing.push(LABEL[d.field]);
      else if (!docs.has(d.type)) missing.push(DOC_NAME[d.type]);
    }
    if (!w.email) missing.push("email");
    if (!w.englishLevel) missing.push(ENGLISH_MISSING);
    if (missing.length) out.push({ ...row, missing });
  }
  return out;
}

export const PHOTO_MISSING = "foto de perfil";
/** Solo le falta la foto (no impide el alta ni pagarle). */
export const onlyPhoto = (m: string[]) => m.length === 1 && m[0] === PHOTO_MISSING;
/** Lo que falta sin contar el inglés (que no impide el alta ni pagarle). */
export const ENGLISH_MISSING = "nivel de inglés";
export const mainMissing = (m: string[]) => m.filter((x) => x !== ENGLISH_MISSING);

export const missingText = (m: string[]) => (m.length <= 2 ? m.join(" y ") : `${m.slice(0, -1).join(", ")} y ${m.at(-1)}`);
