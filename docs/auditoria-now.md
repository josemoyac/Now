# Auditoría de NOW · Del radar al encuentro

Revisión de producto e implementación sobre la base `6c988ba`. Se han revisado las rutas de alta, preferencias, creación y retirada de intenciones, formación de grupos, propuesta, asistencia, chat y gestión de actividades. La tabla distingue las correcciones de lo que queda por comprobar antes de abrir un piloto.

## Hallazgos y cambios

| Prioridad | Problema observado | Corrección y comprobación |
| --- | --- | --- |
| Alta | Rechazar una propuesta podía dejar índices de ubicación en la intención. Al borrar una cuenta quedaba la zona temporal de avisos. | Se eliminan coordenadas e índices en la misma transacción, se limpian restos en el barrido y se apagan los avisos cercanos al retirar el permiso. Pruebas API de rechazo, revocación y baja. |
| Alta | El contrato de denuncias omitía el identificador de mensaje directo que necesitaba moderación. | El esquema acepta el UUID y conserva la validación de participantes. La prueba comprueba la referencia almacenada y rechaza mensajes ajenos. |
| Alta | Una petición retrasada podía traer mensajes al cambiar de conversación. Los borradores podían acabar en otro chat. | En la lista de chats web se descartan respuestas de la conversación anterior y se limpia el borrador al cambiar. El chat del encuentro se vuelve a crear al cambiar de grupo. |
| Alta | El proyecto no se instalaba con un árbol limpio y el esquema de Xcode fallaba al ejecutar un script. | Se retiran tres dependencias de Expo sin uso en la raíz y se restaura la correspondencia con el bloqueo. Instalación con npm ci, scripts ejecutables y pruebas nativas en la PR. |
| Media | Una persona con puntuación alta pero incompatible con todo el resto impedía formar tríos válidos. | Se descartan las elecciones sin suficientes parejas compatibles. El motor mantiene bloqueos, radios, visibilidad y solapamiento. Prueba de grupo alternativo. |
| Media | Los horarios que cruzaban la medianoche podían admitir un encuentro que terminaba tras el cierre. | Se comprueba toda la franja en la hora local del lugar. Se admite acabar justo al cierre. Pruebas de horario diurno, nocturno y apertura continua. |
| Media | La primera comunidad verificada se usaba automáticamente. La ubicación se pedía antes de completar el plan. | Web, Expo e iOS permiten elegir comunidad, horario y accesibilidad y revisar la búsqueda antes de usar la ubicación. Los avisos por intereses mantienen su propio flujo opcional. |
| Media | La navegación web móvil omitía avisos y seis botones desbordaban pantallas pequeñas. | Cinco destinos, avisos en cabecera, privacidad desde perfil y comprobaciones de ancho a 320 y 390 px. |
| Media | La web renovaba sesiones desde dos clientes distintos. Una caída de red durante la renovación podía borrar las credenciales de Expo. | Una instancia web compartida y pruebas del cliente con rechazo explícito, fallo temporal y cierre de sesión. |
| Media | El campus de prueba de iOS no registraba el permiso y las fechas con milisegundos podían aparecer en formato ISO. | Consentimiento antes del envío, lectura de las dos variantes de fecha y cuenta atrás en la propuesta. Prueba nativa del formato. |
| Media | El alta de actividades de operaciones siempre apuntaba al mismo identificador. | Campo de identificador y creación protegida frente a duplicados, con comprobación en la API. Se descartan cargas antiguas al cambiar de sección. |

## Criterios de producto

- El radar de portada ilustra ejemplos. No representa usuarios conectados, posiciones ni tiempos de espera inventados.
- El usuario puede revisar actividad, disponibilidad, comunidad y distancia antes de activar la búsqueda. Se ofrecen intervalos de 30, 60, 90, 120 y 240 minutos.
- La propuesta distingue aceptación individual y confirmación de grupo. El chat depende además de su ventana temporal, asistencia y configuración del servidor.
- La paleta conserva el verde y la lima del icono. La web emplea iconos vectoriales, controles de tamaño táctil, foco de teclado, contraste diferenciado y respeto a la preferencia de movimiento reducido.

## Verificación reproducible

1. Con Node 24, ejecutar `npm ci`, `npm run lint`, `npm run typecheck` y `npm test`.
2. Ejecutar `npm run build`, instalar Chromium con `npx playwright install --with-deps chromium` y lanzar `npm run test:e2e`. La prueba de administración usa una contraseña efímera si no se ha configurado una. La base E2E es temporal.
3. En macOS, ejecutar las pruebas de NOWTests desde el esquema NOW. El flujo de CI omite el arranque de la API local solo para estas pruebas unitarias. Consultar el resultado del último commit de la PR antes de integrar.
4. En dos dispositivos reales probar pérdida de conexión, denegación de GPS, regreso de segundo plano, cambio de chat con una respuesta pendiente, tipografía grande, VoiceOver y TalkBack. Verificar que pasar o salir de forma segura libera la plaza.

## Riesgos pendientes antes del piloto

- El algoritmo sigue siendo heurístico. No agota todas las combinaciones de grupo y lugar. Conviene medir cuántas búsquedas no terminan en propuesta por falta de un local apto.
- Las transacciones de PostgreSQL usan un bloqueo global. Medir latencia bajo carga y concurrencia antes de aumentar el número de usuarios.
- Las pruebas con cuentas ficticias no verifican entrega de correo, OAuth real, notificaciones push, edad reforzada ni funcionamiento en una red móvil. Mantener el modo abierto desactivado hasta validar esos servicios y la operación de moderación.
- Esta revisión no incluye una prueba de intrusión, certificación formal de accesibilidad, dictamen jurídico ni aprobación de las tiendas.
