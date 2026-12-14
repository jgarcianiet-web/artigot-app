# Instrucciones del proyecto Artigot Personal

## Qué es la app

Artigot Personal es la app de RRHH de Artigot Catering para gestionar al personal de bodas y eventos: camareros, maîtres y mozos de descarga. Rama principal: `main`.

- **Tecnología**: Next.js 16 con Prisma 6 (base de datos con migraciones en `prisma/`). La app móvil del personal es la misma web empaquetada con Capacitor 8 (Android e iPhone).
- **Accesos**: RRHH trabaja desde la web del ordenador (`/login`); el personal entra desde la app o la web móvil (`/entrar`) con su código de acceso.
- **Qué cubre**: eventos y convocatorias con aceptación desde el móvil, chat por evento, calendario, fichaje con geolocalización, liquidación y tarifas, nóminas por quincena con remesa SEPA, altas y bajas en la Seguridad Social (incluido el «Día a día» con ALTA, SIGUE y BAJA), exportación a A3, documentación del personal con caducidades, firma RGPD, candidatos de «Trabaja con nosotros», presupuesto y gasto por evento, e informes.
- **Tipos de personal**: extras (fijos discontinuos que se dan de alta por servicio), fijos, y contratos 100/200 (indefinidos). Los extras «300» pueden tener un alta anual.
- El `README.md` describe todas las funciones con detalle: léelo antes de proponer cambios.

## Cómo trabaja Jesús

Escribe siempre en español, con frases claras y sin tecnicismos innecesarios.

1. **Propuesta antes de tocar nada**: ante cada petición, explica primero qué vas a cambiar y cómo lo verá RRHH o el personal. No cambies código hasta que Jesús dé el visto bueno.
2. **Una rama y un PR por cambio**: cada cambio va en su propia rama y su propio PR contra `main`, con un título en español que diga qué cambia para el usuario (por ejemplo «Ficha: con contrato 100 o 200 no se exigen teléfono, email, DNI, banco ni documentos»).
3. **Fusionar sin volver a preguntar** (regla del 10-12-2026): cuando un PR esté listo, se fusiona directamente, sin pedir otra confirmación.
4. **Comprobar en pruebas**: antes de dar algo por terminado, revisa el despliegue de prueba que Railway crea para el PR.
5. **Avisar de lo pendiente**: si algo queda por probar con datos reales, dilo claramente.

## Despliegue y entorno

La app se despliega en Railway con el `Dockerfile` del repositorio. No hay CI en GitHub: no esperes comprobaciones automáticas en los PR.

- **Cada PR tiene su entorno de pruebas**: Railway despliega el PR y deja un comentario del bot con el enlace. Solo despliega si cambian los archivos de `watchPatterns` en `railway.json` (código, `prisma/`, `public/`, dependencias o `Dockerfile`).
- **Migraciones al arrancar**: el contenedor ejecuta `prisma migrate deploy` al iniciar. Una migración nueva se aplica sola al desplegar, tanto en pruebas como en producción, así que debe ser segura sobre datos reales.
- **Producción** se actualiza al fusionar en `main`. La comprobación de salud es la página `/entrar`.
- **App móvil**: los cambios de la web llegan solos a la app (es la misma web); solo hace falta publicar una versión nueva de Android o iPhone si cambia algo nativo de Capacitor.

## Pendiente conocido

- Probar el PR #88 (documentos del evento en Excel y CSV, y hora de salida por grupo) en producción con datos reales.

El historial de cambios está en los commits de `main`.

## Herramientas relacionadas

- Cada lunes por la mañana se genera un resumen en español de los cambios fusionados y los PR abiertos de la última semana (tarea programada en la cuenta de empresa).
- Skills que se usan junto a la app, para lo que se hace fuera de ella con el Excel quincenal de EXTRAS:
  - **a3-altas-bajas**: Excel de importación de A3 Nómina («MA - Alta sucesiva», «MB - Baja» y «Alta masiva de trabajadores»).
  - **alta-extra-a3innuva**: alta y baja en a3innuva Nómina de un camarero extra (fechas, jornada, líquido pactado, baja y finiquito).
- La app ya genera por su cuenta el Excel «MB - Baja» del día (Altas y bajas, «Día a día»).
