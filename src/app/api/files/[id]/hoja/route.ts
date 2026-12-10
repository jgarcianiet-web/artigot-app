import { currentViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { canReadFile, isSheet, readStoredFile } from "@/lib/files";
import { sheetPreview } from "@/lib/sheetPreview";

/** Contenido de una hoja de cálculo como tabla, para verla dentro de la app (mismos permisos que el archivo). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await currentViewer();
  if (!viewer) return new Response("No autorizado", { status: 401 });
  const meta = await db.storedFile.findUnique({ where: { id }, select: { id: true, scope: true, eventId: true, workerId: true, groupId: true, mime: true } });
  if (!meta || !isSheet(meta.mime) || !(await canReadFile(viewer, meta))) return new Response("No encontrado", { status: 404 });
  const file = await db.storedFile.findUniqueOrThrow({ where: { id }, select: { data: true, storageKey: true } });
  try {
    const sheets = await sheetPreview(await readStoredFile(file), meta.mime);
    return Response.json({ sheets }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("hoja", id, e);
    return Response.json({ sheets: null }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
