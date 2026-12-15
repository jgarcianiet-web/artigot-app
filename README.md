# Artigot Personal

Aplicación para que RRHH gestione de forma rápida el personal de **bodas y eventos**: camareros, maîtres y mozos (descarga). Cada evento tiene su propio **chat en tiempo real** con avisos en el móvil.

| Quién | Dónde |
|---|---|
| RRHH | Web desde el ordenador: `https://<tu-app>/login` |
| Camareros, maîtres y mozos | App Android (APK), app iPhone (TestFlight) o web app instalada en el móvil: `https://<tu-app>/entrar` |

## Qué hace

**RRHH**
- **Panel**: eventos de los próximos 30 días con su cobertura y aviso de los que en 7 días aún no tienen el personal completo.
- **Personal**: fichas con puesto, teléfono, valoración, zona, días no disponibles e historial. En cada ficha aparece su **código de acceso** a la app y en qué dispositivos tiene los avisos activos.
- **Dar de baja o borrar a varios a la vez** (Personal): casillas y «seleccionar a todos». Quien ya tiene pagos registrados no se borra (se da de baja) para no perder el histórico de nóminas.
- **Eventos y convocatoria**: número de camareros, maîtres y mozos necesarios y hora de descarga de los mozos. Las listas de disponibles salen sin nadie marcado; **⚡ Selección automática** marca a los mejores candidatos libres ese día como «recomendado» y RRHH decide a quién convoca con «Convocar seleccionados». Cada convocado **recibe un aviso en el móvil** y acepta o rechaza desde la app.
- **Chat del evento**: lo ven RRHH y el personal **confirmado** en ese evento. Quien rechaza o es cancelado deja de verlo. Los mensajes llegan al momento y quien no tiene la app abierta recibe una notificación push. El menú **Chats** reúne todos los chats, con los no leídos primero.
- **Calendario**: vista mensual con los eventos coloreados por cobertura (verde completo, ámbar faltan respuestas, rojo faltan personas), el personal libre de cada día y alta de un evento pulsando el día.
- **Importar desde Excel**: sube vuestra lista (.xlsx o CSV). Reconoce las columnas aunque se llamen distinto («Móvil», «Categoría», «Apellidos»…) y entiende «camarera», «metre» o «mozo de descarga». Muestra una vista previa con errores y duplicados antes de guardar. Se puede volver a importar sin duplicar a nadie (se identifica por teléfono). Hay plantilla descargable y **exportación de los códigos de acceso** a Excel para repartirlos.
- **Fichaje con geolocalización** (ver reglas abajo), liquidación y tarifas: horas por persona (admite turnos que pasan de medianoche) e importes con el mínimo de horas por puesto. Exportación a Excel.

**Gestión de RRHH**
- **Tarifas** (Ajustes → Tarifas):
  - €/hora general de cada puesto y, si es distinto, el de **boda**, **evento** u **otro**;
  - mínimo de horas y **plus por evento** (los camareros responsables cobran +10 € por servicio).
- **Tarifa propia por persona** (en su ficha, por tipo de evento): manda sobre la del puesto. También se importa con «Completar los datos que faltan con otro Excel» (columnas «Tarifa boda», «Tarifa evento», «Tarifa otro» o «Tarifa» para todos; opción para sustituir las que ya haya).
  - Todo se tiene en cuenta en la nómina, la remesa, el coste y el presupuesto de cada evento y la exportación a A3.
  - En A3 va una línea por precio y el plus en una línea aparte (concepto configurable).
- **Buscar al convocar**: en cada evento, buscador en la lista de disponibles (por nombre, zona o teléfono, sin importar tildes) para marcar a quien quieras y convocarlo.
- **Mensajes (chat interno de RRHH)**, tipo WhatsApp y solo para los usuarios de RRHH (el personal nunca lo ve).
  - Un grupo «Todo RRHH» con todos, chats privados entre dos personas y grupos con nombre.
  - Fotos, mensajes en tiempo real, ✓ enviado / ✓✓ leído (azul cuando lo han leído todos) y contador de no leídos en el menú.
  - Aviso al móvil a quien no lo está mirando.
- **Varios usuarios de RRHH**, todos con acceso completo. Cada uno entra con su email y su contraseña (cifrada con scrypt; bloqueo tras 5 intentos) y aparece con su nombre en el chat. Se gestionan en Ajustes → Usuarios. Desactivar a alguien o cambiarle la contraseña cierra sus sesiones al momento.
- **Fincas guardadas**: dirección, punto de fichaje, contacto e **indicaciones de acceso**, que el personal ve en la app («Cómo llegar»). **Clientes guardados** con contacto y notas.
- **Plantillas de evento**: «Guardar como plantilla» en cualquier evento, y «Empezar desde una plantilla» al crear otro. Copian el personal, el horario, la finca y las notas.
- **Informes** por periodo: eventos, servicios, horas, coste, % de aceptación, tiempo medio de respuesta, coste por mes, desglose por evento y por trabajador (valoración media, rechazos, retiradas, retrasos, ausencias) e incidencias por tipo. Se exportan a Excel.

**Personal: documentación, turnos, nómina y material**
- **Mis datos**: DNI/NIE, Seguridad Social, IBAN, nacimiento, dirección y email. Los completa el trabajador desde su app (tras firmar la protección de datos) o RRHH desde la ficha. **DNI, Seguridad Social e IBAN van siempre con su documento adjunto** (foto o PDF del DNI, documento de afiliación a la Seguridad Social y certificado de titularidad de la cuenta); en la app son obligatorios. Desde la ficha, RRHH puede guardar lo que tenga sin adjuntar documentos ni rellenar teléfono o email: lo que falte se le sigue pidiendo al trabajador en la app. El DNI/NIE y el IBAN se validan con su dígito de control. El código de A3 solo lo ve y edita RRHH.
- **Protección de datos**: antes de subir su primer documento, el trabajador lee y **firma en la app la cláusula de protección de datos** (RGPD). El servidor rechaza cualquier subida sin firma. RRHH ve en la ficha quién la ha firmado y descarga el PDF. El texto y el email de contacto se editan en Ajustes → Empresa y contratos; si se publica una versión nueva, quien firmó la anterior recibe un aviso para volver a firmar.
- **Documentos**: DNI, documento de afiliación a la Seguridad Social, carnet de manipulador, cuenta bancaria, contrato… en foto o PDF y con fecha de caducidad. RRHH los revisa. **Aviso 30 días antes de caducar y el día que caducan**, al trabajador y a RRHH, y resumen en el panel. Solo los ven RRHH y el propio trabajador.
- **Nómina en la app**: servicios, horas e **importe neto** por quincena, con la **fecha prevista de pago** y el aviso cuando se paga. Mientras no hay neto definitivo se muestra el estimado (bruto − Seguridad Social − IRPF).
- **Uniforme y material**: el uniforme de cada puesto (Ajustes → Uniforme) más «Qué llevar» de cada evento forman una lista con casillas en la app. RRHH registra el **material prestado** (chaquetas, sacacorchos…) y su devolución, y el trabajador ve lo que tiene.

**Selección, contratos y nóminas**
- **Trabaja con nosotros**: formulario público (`/trabaja-con-nosotros`, enlazado desde la pantalla de acceso) solo para camareros y mozos: nombre, teléfono, email, localidad, si tiene coche, puesto, experiencia, disponibilidad y currículum (obligatorios email, coche y currículum), y consentimiento RGPD. Tiene protección contra bots y un límite de envíos por IP. RRHH recibe un aviso y gestiona las candidaturas en «Candidatos» (nuevo, contactado, entrevista, descartado) con notas. **Dar de alta** crea al trabajador con su código de acceso, o lo enlaza si ese teléfono ya existía.
- **Datos para el alta en la Seguridad Social**: Excel por evento con DNI, NSS, nacimiento, dirección, puesto y horario de cada confirmado, marcando lo que falta.
- **Exportación a A3**: en Liquidación, «Exportar a A3» (Excel o CSV con `;`). Genera una línea por trabajador y puesto con código de empresa, código de trabajador, NIF, concepto, unidades (horas), precio, importe y periodo. Los códigos se configuran en Ajustes → Nóminas A3, que además lista al personal sin código de A3.

**Pagos y altas**
- **Pagos por quincena vencida**: del 1 al 15 se paga el día 22 y del 16 a fin de mes, la primera semana del mes siguiente. Los días se configuran en Ajustes → Pagos y remesas; si caen en fin de semana pasan al lunes. En «Pagos» RRHH cambia la fecha prevista de cada quincena (y avisa al personal), revisa el bruto, la Seguridad Social, el IRPF y el neto de cada persona, y pone o **importa desde A3 el neto real**.
- **Remesa bancaria SEPA** (ISO 20022 pain.001.001.03, transferencias de nóminas): se genera desde la quincena y se sube en la banca online. Paga el neto definitivo (o el estimado) a quien tenga IBAN válido y avisa de quien no lo tiene. Al generarla, los importes quedan congelados. Después se marca como pagada y cada persona recibe un aviso con su importe. El IBAN de la empresa, el BIC (opcional) y el sufijo del ordenante se configuran en Ajustes → Pagos y remesas; la razón social y el CIF, en Empresa y contratos.
- **Altas y bajas en la Seguridad Social** (sustituye al Excel): cada alta con tipo de contrato, categoría, jornada, fecha de baja, motivo y si ya se ha comunicado por RED. Hay vistas «De alta ahora», «Movimientos del mes», «Sin comunicar» e histórico. Se importa el Excel que ya teníais (con vista previa, sin duplicar al reimportar) y se exporta a Excel. El panel y cada evento avisan de quién está convocado sin alta, y «Registrar altas» crea en un clic el alta eventual del día para el equipo del evento.
- **Altas y bajas automáticas** (Altas y bajas → «Día a día»): se generan solas con el personal confirmado.
  - Los días seguidos son un único periodo de fijo discontinuo: alta el primer día y baja el último (al día siguiente si el servicio pasa de medianoche).
  - Para cada día se ve quién es **ALTA**, quién **SIGUE** (trabaja también al día siguiente) y quién es **BAJA**, con su botón «✓ RED».
  - Si alguien se cae o se añade, se recalcula. Lo que no se había comunicado se corrige solo; lo ya comunicado a RED nunca se cambia sin avisar: aparece en «Revisar en RED».
  - Las altas puestas a mano (p. ej. un indefinido) mandan. Solo se generan periodos que terminan desde hace 3 días: lo anterior ya está tramitado.
- **Bajas del día para A3**: en «Día a día», «Excel de bajas para A3» rellena la plantilla «MB - Baja» de A3 (empresa, código, «APELLIDOS, NOMBRE», fecha y motivo, por defecto «Baja por pase a inactividad fijos discontinuos», configurable en Ajustes → Nóminas A3) para importarla en A3 y generar el SILTRA. Después, un botón marca todas las bajas del día como comunicadas.

**Alta del personal, datos y foto**
- **Importar el personal** (Personal → Importar) desde Excel o CSV, también listados exportados de otros programas (Nombre, Email, Teléfono, Rol…).
  - Quien no tiene teléfono, o lo tiene mal escrito, se importa con su email y **entra en la app con su email** y su código.
  - Las filas de RRHH («Admin») no se importan.
  - Se puede **enviar por email el código de acceso** a todos los nuevos.
- **Completar los datos que faltan con otro Excel** (Personal → Importar, o Ajustes → Nóminas A3 con la base de datos de A3).
  - Busca a cada persona por DNI, teléfono, email o nombre.
  - Rellena solo lo que falta: teléfono, DNI, NSS, IBAN, código y centro de A3, nacimiento, dirección, sexo, nacionalidad…
  - No cambia nada que ya esté puesto.
- **Lo que siga faltando se le pide al trabajador**: en la app (bienvenida y recordatorios) y, si aún no ha instalado la app, por email.
- **Foto de perfil obligatoria**.
  - El trabajador la hace o la sube desde su perfil; es el primer paso de la bienvenida.
  - «Datos completos» no cubre la foto: a quien no la tenga se le sigue pidiendo. Desde su ficha, RRHH puede **pedírsela** («📷 Pedir foto de perfil»): le llega un aviso (o un email si no tiene la app) que le lleva a hacérsela o elegirla.
  - RRHH la **acepta o la rechaza con un motivo** en Documentos (con contador) o en la ficha, y se le avisa para que suba otra.
  - RRHH también puede subirla directamente.
- **Trabaja con nosotros → Crear usuario**: un botón crea la ficha con su código de acceso y se lo **envía por email**. Desde la ficha se puede reenviar.

**Presupuesto y gasto de cada evento**
- Cada evento tiene su **comercial** y un **presupuesto de personal**. Si RRHH no lo pone, se calcula con el personal necesario, la tarifa de cada puesto y el horario previsto (de la citación al fin, con el mínimo de horas).
- Al cerrar las horas se compara con el **gasto real según los fichajes**: desviación en € y en % (rojo si está por encima, verde si está por debajo), con un comentario.
- **Informes → Presupuesto y gasto**: por periodo y por comercial, con totales por comercial. Exportación a **PDF** (también de un solo evento) y a **Excel**, con las columnas DIA, CLIENTE/EVENTO, COMERCIAL, MAITRE, PRESUPUESTADO, GASTO, DESVIACION, % DESVIACIÓN y COMENTARIO.

**Integración con A3 y el banco**
- **Remesa igual que la de vuestro banco**: validada contra una remesa real de nóminas de la empresa. Identificador con CIF y fecha y hora, un apunte por transferencia, referencia de cada pago con el DNI, nombres en mayúsculas, código postal y localidad del trabajador, y concepto «ABONO NOMINA 01-15/09/2026». Valida contra el esquema oficial pain.001.001.03.
- **Tarifas netas** (Ajustes → Pagos y remesas): si las tarifas ya son lo que cobra el trabajador, como en vuestro Excel de extras, no se descuenta nada y la remesa paga el importe de los servicios tal cual.
- **Excel de extras** (Pagos → «Excel de extras»): el mismo formato que llevabais a mano.
  - Hoja «Relación altas-bajas»: una fila por servicio con fecha, horas, importe, DNI, «APELLIDOS, NOMBRE», código, NASS y centro. Alta en la S. S. con X si está comunicada; baja con «SIGUE» si trabaja el día siguiente o X; avisos de «FALTA CÓDIGO A3», «FALTA BANCO» y «FALTAN HORAS».
  - Hoja «tabla total»: importe e IBAN por persona.
- **Importar la base de datos de A3** (Ajustes → Nóminas A3): con la hoja «Base de Datos» (DNI, Nombre, CÓDIGO, NASS, CENTRO) se completan el código de A3, el NASS, el centro y los apellidos del personal que ya está en la app. Cada persona se busca por DNI o por nombre. No cambia nada que ya esté relleno y avisa de los códigos que no coinciden.
- **Alta masiva en A3** (Altas y bajas → Alta en A3): rellena la misma plantilla «Formato Alta masiva de trabajadores (Avanzada)» que exporta A3 (en `templates/`, sin datos personales).
  - Incluye a quien no tiene código, con códigos correlativos, la fecha de su próximo servicio como fecha de alta, nombre y apellidos separados, sexo, nacimiento, nacionalidad, NAF y la cuenta desglosada.
  - Los valores de la empresa (convenio, categoría, puesto, contrato 300 fijo discontinuo, grupo de tarifa, CNO por puesto…) se configuran en Ajustes → Nóminas A3.
  - El trabajador indica su sexo y nacionalidad en «Mis datos».

**Día a día y control**
- **Fichar sin cobertura**: si en la finca no hay señal, el fichaje (hora y ubicación por GPS, que funciona sin datos) se guarda en el móvil y se envía solo al recuperar la cobertura. El servidor aplica las mismas reglas (200 m, ±30 min) a la hora en que se fichó, y corrige el desfase del reloj del móvil. RRHH lo ve marcado como «sin cobertura». La app del personal se guarda en el móvil para poder abrirse sin señal si se ha abierto antes con cobertura.
- **Registro de jornada mensual** (art. 34.9 ET): entrada y salida de cada día trabajado, con su origen (GPS, sin cobertura, corregido por RRHH). El día 2 de cada mes se envía solo a firmar el del mes anterior (también a mano, desde «Registro de jornada»). El trabajador lo firma en la app con observaciones si no está conforme. PDF por persona, Excel del mes para la Inspección de Trabajo y aviso si las horas cambian después de firmar.
- **Transporte**: cada persona confirmada indica si va por su cuenta, si lleva coche (y cuántas plazas) o si necesita que la lleven, y puede apuntarse al coche de un compañero. RRHH fija el punto y la hora de encuentro (con aviso), reparte los coches a mano o automáticamente (primero por zona) y nunca por encima de las plazas. Si un conductor deja de llevar coche, se avisa a sus pasajeros.
- **Sondeos de disponibilidad**: RRHH pregunta qué días puede trabajar el personal (por fechas, días de la semana y puesto). «No puedo» marca el día como no disponible; «Puedo» pone a esa persona primero al convocar y en «Autocompletar». Resultados por día, recordatorio a quien falta y cierre.
- **Registro de cambios**: quién cambió qué y cuándo (horas con el antes y el después, netos, remesas, fechas de pago, altas y bajas, datos del personal con el IBAN enmascarado, eventos, convocatorias, transporte, sondeos, usuarios, accesos fallidos y ajustes). Filtros, búsqueda, exportación a Excel e historial desde la ficha de cada persona.

**Documentos, copias y bienvenida**
- **Bandeja de documentos** (menú «Documentos», con contador): los subidos por el personal y sin revisar, agrupados por persona y con vista previa. **✓ Correcto**, **Todos correctos** o **Rechazar** con un motivo (ilegible, caducado, no es el documento…): el documento se borra y la persona recibe un aviso para subirlo de nuevo. Pestaña con los caducados o a punto de caducar.
- **Datos incompletos**: el panel y Personal (filtro «Datos incompletos») muestran quién no ha firmado la protección de datos o le falta DNI, Seguridad Social, IBAN o sus documentos, destacando a quien tiene un servicio en los próximos 7 días. Se le recuerda solo (ver tabla de recordatorios).
- **Bienvenida guiada**: la primera vez, la app del personal muestra tres pasos con barra de progreso: firmar la protección de datos, completar datos y documentos, y activar los avisos. Desaparece al terminar.
- **Archivos fuera de la base de datos y copias de seguridad** (Ajustes → Copias de seguridad): con un almacén compatible con S3 configurado, documentos, firmas, fotos y CV se guardan allí **cifrados** (AES-256-GCM) y la base de datos queda ligera. Cada noche se hace una **copia completa** de la base de datos, comprimida y cifrada, en el mismo almacén: se conservan 30 diarias y una por mes durante 12 meses. Desde Ajustes se puede pasar los archivos existentes al almacén, hacer una copia al momento y descargar cualquiera.
- **Colores de marca**: negro y piedra, como el logo. Icono y pantalla de inicio de las apps con el logo en blanco sobre negro.

**Personal (app)**
- Entra una sola vez con su **teléfono y el código de 6 cifras** que le da RRHH.
- Acepta o rechaza convocatorias, ficha entrada y salida y marca los días que no puede trabajar.
- Chat de cada evento confirmado, con avisos de mensajes, convocatorias, cambios de hora o lugar y cancelaciones.

**Puestos: camarero, camarero responsable, maître y mozo**

- El **camarero responsable** va a los eventos pequeños y cumple la función del maître. Cada evento indica cuántos necesita de cada puesto.
- Cada trabajador tiene un **puesto principal** y los **puestos que también puede hacer** (en su ficha). El puesto en cada evento se decide al convocar: un mismo camarero puede ir como responsable en un evento y como maître en otro.

**Valoraciones y selección automática**

- El **maître o camarero responsable** confirmado de cada evento valora a su equipo (camareros y mozos) desde el móvil, de 1 a 5 en cuatro criterios: puntualidad, imagen y uniforme, calidad del servicio, y actitud y equipo. Puede marcar «No se presentó» y dejar un comentario para RRHH. Solo lo ve RRHH.
- Puede valorar desde la hora de servicio hasta 7 días después. Al fichar la salida recibe un aviso, y RRHH puede enviarle un recordatorio desde el evento. **Si se retrasa más de un día, no puede aceptar nuevas convocatorias** hasta completarlas.
- Con esas valoraciones, cada trabajador tiene una **puntuación de 0 a 100** (`src/lib/scoring.ts`):

| Componente | Cálculo |
|---|---|
| Calidad | Media de las valoraciones; las recientes pesan más (una valoración pierde la mitad de su peso cada 180 días). Las estrellas que RRHH pone en la ficha cuentan como 2 valoraciones de partida. |
| Fiabilidad (12 meses) | −25 por cada ausencia, −8 por retirarse después de confirmar y −4 por fichar más de 10 min tarde. |
| Rotación | −2 por cada servicio de los últimos 30 días, para repartir el trabajo entre quienes están igualados. |

- En cada evento, **⚡ Selección automática** recomienda (marca en cada lista) a los mejor puntuados que estén libres ese día; no se convoca a nadie hasta pulsar «Convocar seleccionados». Cubre primero maître y responsable, y nunca recomienda a la misma persona para dos puestos.
- **Reposición automática** (activada por defecto en cada evento): si alguien rechaza, se retira o RRHH marca que «No puede», se convoca solo al siguiente mejor puntuado del mismo puesto y RRHH recibe un aviso con el nombre del sustituto, o de que no queda nadie libre. A quien rechazó no se le vuelve a convocar a ese evento. En la lista de candidatos, al pasar el ratón por la puntuación se ve su desglose. La ficha de cada trabajador muestra su puntuación, la media por criterio y todas sus valoraciones.

**El día del evento**

- **Recordatorios automáticos** (se comprueban cada 5 minutos y ninguno se envía dos veces):

| Cuándo | A quién |
|---|---|
| 12 h sin responder a una convocatoria | Al trabajador |
| 24 h sin responder | A RRHH |
| El día anterior, desde las 17:00 | Al equipo confirmado: «Mañana: evento, citación y lugar» |
| 10 min después de la citación sin haber fichado | Al trabajador, al maître o responsable y a RRHH |
| 15 min después de su hora de salida (la de su grupo o la del evento) con la entrada fichada y sin la salida | Al trabajador |
| 45 min después de su hora de salida, si sigue sin ficharla | Al maître o responsable (el de su grupo) |
| La mañana siguiente (10:00), si faltan valoraciones | Al maître o responsable |
| 30 días antes de que caduque un documento y el día que caduca | Al trabajador y a RRHH |
| Datos o documentos sin completar (11:00): cada día si tiene un servicio en los próximos 7 días, si no cada 3 días | Al trabajador, con lo que le falta |
| Documentos por revisar (09:00) | A RRHH, un resumen |
| Copia de seguridad nocturna (03:00), si falla | A RRHH |

  Los tiempos están en `REMINDERS` (`src/lib/reminders.ts`). Con `REMINDERS=off` se desactivan.
- **Panel en directo** para el maître o camarero responsable (en la app) y para RRHH (botón «🔴 En directo» del evento). Muestra quién trabaja, quién no ha fichado (en rojo, con botón para llamar) y quién ha salido, y se actualiza cada 30 s. El responsable puede **marcar la llegada y la salida** de alguien de su equipo que no puede fichar, por ejemplo si se ha quedado sin batería; queda como fichaje manual con su nombre.
- **Incidencias** (roturas, quejas, accidentes, personal) con hasta 5 fotos y la persona implicada. Las registra el responsable desde el móvil o RRHH. RRHH recibe un aviso, las ve en el evento y en el menú «Incidencias», y las marca como resueltas.
- **Chat con fotos y ubicación**: botones 📷 y 📍. Las fotos se reducen en el móvil antes de enviarse y solo las ven RRHH y el personal confirmado del evento. Las fotos de incidencias solo las ven RRHH y el responsable.

**Reglas del fichaje**

| Regla | Detalle |
|---|---|
| Distancia | A **200 m como máximo** del punto del evento, que RRHH fija en el mapa al crearlo: buscando la dirección, pegando un enlace de Google Maps o con «Estoy aquí». Configurable con `CLOCK_RADIUS_M`. |
| Horario | Desde **30 min antes de la citación** del puesto (para los mozos, la hora de descarga) hasta **30 min después de la hora de fin** del evento. Los eventos que pasan de medianoche y los cambios de hora se calculan bien. |
| Precisión | Si el GPS da una precisión peor de ±200 m, pide repetir con mejor señal. |
| Quién decide | El **servidor**, con su propia hora: cambiar la hora del móvil no sirve. Se guardan la distancia y la precisión de cada fichaje, y RRHH las ve (📍 89 m). |
| Correcciones | RRHH puede corregir horas en la hoja del evento; quedan marcadas como **✎ manual**. |

Sin ubicación fijada, el evento muestra un aviso y el personal no puede fichar. Aviso: como cualquier sistema basado en GPS, un móvil manipulado con apps de «ubicación falsa» podría engañarlo. La distancia registrada y las correcciones manuales permiten revisar los casos dudosos.

**Avisos que se envían**

| Cuándo | A quién |
|---|---|
| Se convoca a alguien (a mano o con Autocompletar) | Al trabajador |
| Un trabajador acepta, rechaza o se da de baja de un evento | A RRHH |
| Mensaje en el chat | A todos los del chat, menos a quien lo escribe |
| Cambia la fecha, la hora, la descarga o el lugar de un evento | A convocados y confirmados |
| RRHH cancela a alguien o elimina el evento | A los afectados |

## Arquitectura

```
                 ┌──────────────────────── Railway ────────────────────────┐
 Ordenador RRHH ─┤  Next.js (web + API + chat en tiempo real por SSE)       │
 Web app móvil  ─┤          │                                               │
 App Android    ─┤          └── PostgreSQL                                  │
 App iPhone     ─┤                                                          │
                 └──────┬──────────────┬──────────────────┬────────────────┘
                   Web Push (VAPID)   Firebase (FCM)     Apple (APNs)
                   navegador/web app  app Android        app iPhone
```

- Las apps de Android e iOS (Capacitor) **cargan la web desplegada**, así que cualquier mejora llega a las apps sin publicar una versión nueva. Solo hace falta recompilarlas si cambia la parte nativa (icono, permisos, plugins).
- El tiempo real usa Server-Sent Events con un canal en memoria. Por eso el servicio debe tener **una sola instancia** (así está configurado `railway.json`).

---

## 1. Desplegar en Railway (≈ 15 min)

1. Sube este repositorio a GitHub (ya lo está si lees esto allí).
2. En [railway.com](https://railway.com): **New Project → Deploy from GitHub repo** y elige el repositorio. Detecta el `Dockerfile` automáticamente.
3. En el mismo proyecto: **New → Database → PostgreSQL**.
4. En el servicio de la app, pestaña **Variables**, añade:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referencia a la base de datos) |
   | `ADMIN_PASSWORD` | clave de instalación: solo sirve para crear el primer usuario de RRHH en `/login` |
   | `SESSION_SECRET` | una cadena aleatoria de 40+ caracteres |
   | `APP_URL` | la URL pública (paso 5), p. ej. `https://portal-artigot.artigotcatering.com` |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | ejecuta `npm run vapid` en tu ordenador y copia las dos claves |
   | `VAPID_SUBJECT` | `mailto:` + un email de contacto de la empresa |

   | `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | almacén de archivos y copias (ver abajo) |
   | `S3_ENDPOINT`, `S3_REGION` | URL del almacén (vacío para Amazon S3) y región (`auto` en R2) |
   | `FILES_ENCRYPTION_KEY` | clave de cifrado de archivos y copias: `openssl rand -base64 32`. **Guárdala aparte**: sin ella no se pueden leer las copias |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | envío de emails (códigos de acceso y recordatorios). Con Gmail o Google Workspace: `smtp.gmail.com`, `587` y una «contraseña de aplicación» |
   | `BREVO_API_KEY`, `MAIL_FROM` | envío de emails por la API de Brevo (va por HTTPS; úsalo si Railway bloquea el SMTP, como en sus planes Free, Trial y Hobby). `MAIL_FROM` = «Artigot RRHH <rrhh@artigot.com>», con ese remitente verificado en Brevo. Si está, tiene prioridad sobre el SMTP |

5. **Settings → Networking → Generate Domain** para obtener la URL pública, o conecta un dominio propio. Pon esa URL en `APP_URL`.
6. Al desplegar se aplican las migraciones solas y se crean las tarifas por defecto. Entra en `/login`: la primera vez pide la clave de instalación para crear tu usuario. Después da de alta al resto de RRHH en Ajustes → Usuarios, importa al personal y dales su teléfono y código (botón **Copiar instrucciones de acceso** en cada ficha o **Exportar códigos**).

**Almacén de archivos y copias de seguridad.** Sin las variables `S3_*` todo funciona, pero los archivos se guardan en la base de datos y no hay copias automáticas. Sirve cualquier almacén compatible con S3: un *Bucket* de Railway (**New → Bucket**, y copia sus credenciales), Cloudflare R2 o Backblaze B2. Tras configurarlo, entra en Ajustes → Copias de seguridad y pulsa «Pasar archivos al almacén» (también se hace solo cada noche).

**Restaurar una copia** (borra los datos actuales): con las mismas variables `DATABASE_URL`, `S3_*` y `FILES_ENCRYPTION_KEY`, ejecuta `npx tsx scripts/restore.ts --latest --yes`, o pasa el nombre de la copia o un fichero descargado en lugar de `--latest`.

Con esto ya funcionan la web de RRHH, la web app del personal y los **avisos en navegador y en la web app**. En iPhone, los avisos web exigen iOS 16.4 o superior y añadir la web a la pantalla de inicio.

## 2. App Android (APK)

**Compilar:** en GitHub → **Settings → Secrets and variables → Actions → Variables** crea `APP_URL` con la URL de Railway. Después, en **Actions → App Android (APK) → Run workflow**. En unos 10 minutos aparece el APK en **Releases** y en los artefactos de la ejecución. También se recompila solo cuando cambia la parte nativa en `main`.

**Avisos push en Android (Firebase, gratis):**
1. En [console.firebase.google.com](https://console.firebase.google.com) crea un proyecto y añade una app **Android** con el paquete `es.artigot.personal`.
2. Descarga `google-services.json` y guarda su contenido completo como secreto de GitHub `GOOGLE_SERVICES_JSON`.
3. En Firebase: **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada**. Pega el JSON descargado en la variable `FCM_SERVICE_ACCOUNT` de Railway.
4. Vuelve a lanzar el workflow de Android.

**Firma (recomendado antes de repartir el APK):** sin keystore se genera un APK de depuración. Sirve para probar, pero cada instalación nueva con otra firma obliga a desinstalar la anterior. Para firmar siempre con la misma clave:
```bash
keytool -genkeypair -v -keystore artigot.keystore -alias artigot -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 artigot.keystore   # → secreto ANDROID_KEYSTORE_BASE64
```
Añade también `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`artigot`) y `ANDROID_KEY_PASSWORD`. **Guarda el keystore en un lugar seguro**: sin él no se pueden publicar actualizaciones.

**Repartir el APK:** si el repositorio es privado, las Releases solo las pueden descargar miembros del repositorio. Sube el APK a una carpeta compartida (Drive, etc.) y pon ese enlace en la variable `ANDROID_APK_URL` de Railway. Así aparecerá en las instrucciones de acceso que copia RRHH.

## 3. App iPhone (TestFlight, sin Mac)

La compila un Mac de GitHub Actions y la sube a TestFlight.

1. **App Store Connect → Apps → +** para crear la app con el bundle ID `es.artigot.personal`. Si no aparece, créalo antes en developer.apple.com → Identifiers, con la capacidad **Push Notifications** activada.
2. **App Store Connect → Usuarios y acceso → Integraciones → API de App Store Connect**: crea una clave con rol **Admin** y descarga el `.p8`.
3. Secretos de GitHub:

   | Secreto | Dónde se encuentra |
   |---|---|
   | `APPLE_TEAM_ID` | developer.apple.com → Membership |
   | `ASC_KEY_ID` | ID de la clave del paso 2 |
   | `ASC_ISSUER_ID` | «Issuer ID» en la misma pantalla |
   | `ASC_KEY_P8` | contenido completo del archivo `.p8` |

4. **Actions → App iOS (TestFlight) → Run workflow**. Tras la subida, Apple procesa la build (10-30 min) y aparece en TestFlight. Añade a los probadores en **TestFlight → Pruebas internas/externas**. Las externas requieren una revisión rápida de Apple la primera vez.

**Avisos push en iPhone (APNs):**
1. developer.apple.com → **Keys → +** → marca **Apple Push Notifications service (APNs)** y descarga el `.p8`.
2. Variables en Railway: `APNS_KEY` (contenido del `.p8`), `APNS_KEY_ID`, `APNS_TEAM_ID` y `APNS_BUNDLE_ID=es.artigot.personal`.

   Las builds de TestFlight usan el entorno de producción de APNs. Si alguna vez compilas desde Xcode en modo depuración, añade `APNS_SANDBOX=1`.

## Desarrollo local

Requisitos: Node.js 20+ y PostgreSQL.

```bash
npm install
cp .env.example .env     # rellena DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET, APP_URL y las claves VAPID (npm run vapid)
npm run setup            # migraciones + tarifas + datos de ejemplo
npm run dev              # http://localhost:3000
```

Para abrir las apps nativas en Android Studio o Xcode apuntando a tu servidor: `CAP_SERVER_URL=http://<ip-de-tu-ordenador>:3000 npm run cap:android` (o `cap:ios`, en un Mac).

## Seguridad

- **RRHH** entra con una contraseña compartida y su nombre, que aparece en el chat como «Marta (RRHH)». Cada intento fallido se retrasa para frenar ataques.
- **Personal:** teléfono + código de 6 cifras. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos. **Generar código nuevo** en la ficha cierra la sesión en todos sus dispositivos. Dar de baja a alguien le quita el acceso y los avisos.
- El chat de un evento solo lo pueden leer y escribir RRHH y los confirmados de ese evento; se comprueba en el servidor en cada petición.
- Usa siempre HTTPS (Railway lo da por defecto).

## Tecnología

Next.js 16 (App Router, Server Actions, SSE), React 19, Prisma 6 + PostgreSQL, Tailwind CSS 4, Capacitor 8 y web-push.

```
prisma/schema.prisma            Modelo de datos
src/lib/auth.ts                 Sesiones de RRHH y del personal, acceso con teléfono + código
src/lib/chat.ts, bus.ts         Chat: permisos, mensajes, no leídos y canal en tiempo real
src/lib/push.ts                 Envío de avisos: Web Push, FCM (Android) y APNs (iOS)
src/app/api/chat/…              Stream SSE, envío y lectura de mensajes
src/app/admin/                  Pantallas de RRHH
src/app/app/                    App del personal
src/components/Chat.tsx         Chat (web y apps)
src/components/PushSetup.tsx    Activación de avisos en navegador y apps nativas
android/, ios/                  Proyectos nativos (Capacitor)
.github/workflows/              Compilación del APK y subida a TestFlight
Dockerfile, railway.json        Despliegue
```
