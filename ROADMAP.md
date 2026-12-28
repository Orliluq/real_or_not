# 🔬 REAL OR NOT? — Hoja de ruta y próximos pasos

> **Can we trust what we see?**  
> **Don't just look. Investigate.**  
> `AI · Digital Forensics · Content Authenticity`

![Estado](https://img.shields.io/badge/Estado-Roadmap_2027%2B-0F1E36?style=flat-square)
![Base actual](https://img.shields.io/badge/Base-Laboratorio_v1.1-2EC4B6?style=flat-square)
![Enfoque](https://img.shields.io/badge/Filosofía-Evidencias%2C_no_veredictos-FF6B6B?style=flat-square)
![Privacidad](https://img.shields.io/badge/Principio-Privacy_by_design-1E293B?style=flat-square)

> Este documento complementa el README principal del proyecto. Describe posibles líneas de evolución de producto, investigación, tecnología, seguridad y negocio. **No significa que estas funcionalidades estén implementadas, financiadas, validadas o desplegadas.** Son propuestas para priorizar según capacidad, presupuesto y necesidades reales de los usuarios.

---

## 1. Visión del producto

**REAL OR NOT?** es un laboratorio experimental de análisis forense digital y procedencia de contenido. Su propósito es ayudar a las personas a investigar las evidencias técnicas disponibles sobre una imagen, comprender qué significa cada señal y reconocer qué aspectos siguen siendo inciertos.

La oportunidad a largo plazo es mucho mayor que construir otro detector de imágenes generadas por IA. REAL OR NOT? podría evolucionar hacia una **plataforma de investigación de evidencias y confianza digital** para creadores, periodistas, medios de comunicación, educadores, investigadores, organizaciones y usuarios de Internet.

El producto no debería convertirse en un oráculo que decida qué es verdad. Debería ser una herramienta que haga la investigación más accesible, reproducible y transparente.

### La promesa del producto

- **Investigar, no sentenciar.** Presentar evidencias y contexto, no un veredicto absoluto de real o falso.
- **Explicar cada señal.** Indicar qué se comprobó, cómo se comprobó y qué no puede demostrar el resultado.
- **Mantener independientes las evidencias.** Procedencia, metadatos, integridad criptográfica y clasificación mediante IA responden preguntas distintas. No deben mezclarse en una puntuación arbitraria de autenticidad.
- **Privacidad desde el diseño.** Minimizar la recolección de datos, solicitar consentimiento para procesamiento externo y eliminar los archivos fuente por defecto.
- **Ser transparentes ante la incertidumbre.** «No concluyente» y «no disponible» son resultados válidos.
- **Construir para interoperar.** Priorizar estándares abiertos, evidencias exportables y APIs documentadas.

### La pregunta que guía el proyecto

> **¿Qué podemos verificar realmente sobre este archivo y qué no podemos demostrar?**

---

## 2. Punto de partida: qué contempla la versión actual

El README principal describe **Laboratorio v1.1**, con un flujo centrado en imágenes y cinco áreas independientes de análisis:

| Área | Base actual descrita en el README | Límite importante |
|---|---|---|
| Carga de imágenes | JPEG, PNG y WebP; hasta 10 MiB / 40 MP | Todavía no incluye análisis de video o audio |
| Metadatos | EXIF, XMP, IPTC y propiedades del archivo | Los metadatos pueden faltar, modificarse o falsificarse |
| Content Credentials | Validación C2PA mediante `c2patool` | Las credenciales verifican propiedades de procedencia e integridad, no la verdad de la escena representada |
| Integridad | SHA-256 sobre los bytes originales cargados | El hash identifica una secuencia de bytes; no demuestra quién creó el archivo ni si su contenido es verdadero |
| Detección de IA | Clasificador experimental de Hugging Face, opcional y sujeto a consentimiento | La salida del modelo no es una probabilidad universal de autenticidad |
| Trust Report | Resumen determinístico, telemetría visual y exportación JSON | No utiliza una puntuación global de confianza de 0 a 100 |
| Privacidad | Procesamiento temporal, redacción de metadatos sensibles y eliminación del archivo fuente | La eliminación y la retención deben seguir probándose operativamente |
| Interfaz | EN/ES, modo claro/oscuro y panel adaptable | Debe conservar accesibilidad y explicaciones claras al añadir funciones |

**Antes de comenzar nuevas funcionalidades:** ejecutar las pruebas existentes, inspeccionar el estado real del repositorio y del despliegue, y actualizar esta línea base si la implementación cambió. El README describe el proyecto, pero no sustituye una auditoría de release.

---

## 3. Oportunidad estratégica: de un verificador de imágenes a una plataforma de evidencias

El proyecto puede evolucionar en seis líneas conectadas:

1. **Profundidad forense:** mejorar el análisis de imágenes, comparar versiones y hacer que las evidencias sean reproducibles.
2. **Expansión de medios:** incorporar video y audio con pipelines específicos para cada formato.
3. **Creación de procedencia:** ayudar a los creadores a adjuntar y preservar información de procedencia, no solamente inspeccionarla.
4. **Flujos de investigación:** soportar casos, colecciones de evidencias, notas de revisión y reportes exportables.
5. **Distribución:** ofrecer análisis mediante extensión de navegador, aplicación móvil, API e integraciones profesionales.
6. **Confianza e investigación:** mantener benchmarks, publicar limitaciones, realizar pruebas independientes y construir alianzas.

No conviene implementar estas líneas al mismo tiempo. El orden recomendado es establecer primero la fiabilidad, luego ampliar los tipos de medios y finalmente construir distribución y capacidades comerciales.

---

# 4. Hoja de ruta recomendada

## Fase 0 — Consolidar una base confiable

**Prioridad: P0 · Antes de invertir fuertemente en nuevas modalidades**

La mejor inversión inmediata quizá no sea añadir otra funcionalidad. Puede ser demostrar que los cinco módulos actuales se comportan de forma consistente y que el producto comunica correctamente sus límites.

### 4.1 Ingeniería de releases y observabilidad

- [ ] Crear etiquetas de release y un changelog explícito (`v1.1.0`, `v1.2.0`, etc.).
- [ ] Incluir en cada reporte un manifiesto de versiones: aplicación, worker, herramienta C2PA, ID/revisión del modelo y fecha de análisis.
- [ ] Añadir logs estructurados y seguros para la privacidad, con identificadores de correlación para carga, análisis y limpieza.
- [ ] Monitorizar antigüedad de mensajes en la cola, duración del procesamiento, fallos, reintentos, mensajes en DLQ y errores de limpieza.
- [ ] Crear alarmas para crecimiento inesperado de almacenamiento, errores repetidos de inferencia y análisis atascados.
- [ ] Documentar rollback de despliegues y revisión de cambios de infraestructura.
- [ ] Incorporar análisis de dependencias, secretos, contenedores y una SBOM para las imágenes del backend/worker.
- [ ] Probar respaldo y recuperación de configuración y registros que no contengan archivos multimedia.

### 4.2 Verificar la privacidad y la eliminación en la práctica

- [ ] Demostrar que los archivos originales se eliminan después del procesamiento, incluidos trabajos fallidos, expirados y abandonados.
- [ ] Probar el ciclo de vida de S3 como respaldo, sin depender exclusivamente del código del worker.
- [ ] Confirmar que los archivos temporales se eliminan ante éxito, excepción, timeout y terminación inesperada de Lambda.
- [ ] Revisar el TTL de DynamoDB y documentar que la eliminación por TTL es asíncrona, no una garantía de borrado inmediato.
- [ ] Añadir confirmación visible de eliminación y un evento de auditoría backend que no contenga el archivo ni información sensible.
- [ ] Revisar logs, trazas y errores para evitar nombres de archivos, GPS, seriales, tokens o datos sensibles derivados de imágenes.
- [ ] Documentar regiones de datos, proveedores externos, destinos de inferencia y reglas de retención.
- [ ] Registrar el consentimiento explícito para cada operación opcional de procesamiento externo.

### 4.3 Fortalecer la evaluación del detector de imágenes

El detector actual debe tratarse como una señal experimental hasta que se mida sobre un conjunto de evaluación representativo y versionado.

Construir un sistema reproducible de evaluación con conjuntos separados para desarrollo y prueba final. Evitar que imágenes casi duplicadas o resultados del mismo origen aparezcan en particiones distintas.

Evaluar, como mínimo, estas categorías:

- [ ] Fotografías de cámara con procedencia conocida.
- [ ] Imágenes generadas por IA de distintas familias y versiones de modelos.
- [ ] Fotografías muy editadas, composiciones e inpainting.
- [ ] Imágenes recortadas, redimensionadas, recomprimidas o capturadas como screenshot.
- [ ] Imágenes que pasaron por procesos de carga y descarga de redes sociales.
- [ ] Imágenes de baja resolución, con ruido, oscuras o desenfocadas.
- [ ] Imágenes de generadores que no se utilizaron para seleccionar ni ajustar el detector.
- [ ] Flujos mixtos: fotografía real con relleno generativo, fondo sintético con sujeto real o varias etapas de edición.

Publicar métricas por categoría, no solamente un número agregado:

- Precisión (precision) y exhaustividad (recall).
- Tasas de falsos positivos y falsos negativos.
- ROC-AUC / PR-AUC cuando corresponda.
- Evaluación de calibración cuando se interprete una puntuación como probabilidad.
- Rendimiento después de compresión, redimensionamiento y recorte.
- Intervalos de confianza y tamaño de muestra.
- Ejemplos de fallos y puntos ciegos conocidos.

**Decisión de producto:** mantener las salidas crudas del modelo separadas del resumen de evidencias del Trust Report. Si dos detectores discrepan, mostrar la discrepancia; no promediar sus puntuaciones para fabricar certeza.

### 4.4 Calidad de la validación C2PA

- [ ] Mantener una versión de `c2patool` fijada y reproducible; probar cada actualización antes de adoptarla.
- [ ] Validar el parser contra fixtures oficiales C2PA y archivos conocidos como válidos e inválidos.
- [ ] Probar configuración de trust anchors, expiración de certificados, validación de timestamps, firmantes no confiables y manifiestos parciales.
- [ ] Mostrar la diferencia entre validez criptográfica de la firma y estado de confianza del firmante.
- [ ] Presentar advertencias y errores de validación con explicaciones comprensibles.
- [ ] Añadir pruebas de regresión para manifiestos embebidos y flujos sidecar compatibles, cuando corresponda.
- [ ] Seguir los cambios de la especificación C2PA y de su programa de conformidad.
- [ ] No afirmar conformidad C2PA hasta haber completado el proceso de conformidad aplicable.

**Por qué importa:** el ecosistema C2PA cuenta con un programa formal de conformidad para generadores, validadores y autoridades certificadoras. La conformidad y el estado de confianza son conceptos distintos de simplemente leer un manifiesto. Consultar [C2PA Conformance](https://c2pa.org/conformance/) y la [guía de Trust Lists](https://opensource.contentauthenticity.org/docs/conformance/trust-lists/).

### Criterios para cerrar la Fase 0

- Los flujos actuales pasan pruebas repetibles de backend, frontend y extremo a extremo.
- Cada resultado incluye versiones de herramientas/modelos y limitaciones claras.
- La eliminación del archivo fuente está probada para rutas exitosas y fallidas.
- El rendimiento del detector está medido sobre un conjunto holdout documentado.
- No se confunden validez de firma C2PA y confianza del firmante.
- Existe un procedimiento documentado de despliegue y rollback.

---

## Fase 1 — REAL OR NOT? Image Forensics 2.0

**Prioridad: P1 · Siguiente release recomendado**

Ampliar la profundidad de la investigación de imágenes antes de saltar directamente al video.

### 5.1 Comparación de dos imágenes o versiones

Permitir que una persona cargue una imagen original y una copia que sospecha que fue editada.

Funcionalidades posibles:

- [ ] Calcular SHA-256 de ambos archivos.
- [ ] Comparar campos de metadatos y cambios entre ellos.
- [ ] Comparar manifiestos C2PA y relaciones de ingredientes cuando existan.
- [ ] Calcular hashes perceptuales para encontrar versiones visualmente similares.
- [ ] Mostrar diferencias de dimensiones, recortes, relación de aspecto y recompresión.
- [ ] Generar una comparación visual lado a lado.
- [ ] Ofrecer un mapa de diferencias opcional, explicando que las diferencias visuales no identifican intención ni prueban manipulación.
- [ ] Crear un reporte comparativo que identifique exactamente los archivos y pruebas ejecutadas.

**Valor para el usuario:** en lugar de preguntar solamente «¿esta imagen es falsa?», podrá preguntar «¿qué cambió entre estos dos archivos?».

### 5.2 Búsqueda de similitud y duplicados

Considerar hashes perceptuales (pHash, dHash o equivalentes) para identificar archivos visualmente parecidos aunque sus bytes sean distintos.

Posibles extensiones:

- [ ] Encontrar duplicados dentro de una colección de evidencias del usuario.
- [ ] Agrupar recortes y versiones redimensionadas de una misma imagen.
- [ ] Identificar posibles capturas de pantalla o copias recomprimidas como versiones relacionadas, no como prueba de manipulación.
- [ ] Añadir búsqueda inversa de imágenes mediante un proveedor o API con licencia.
- [ ] Presentar coincidencias candidatas con URL de origen, hora de captura y fecha de consulta.

**Importante:** la búsqueda inversa es una ayuda para descubrir información. No encontrar coincidencias no demuestra originalidad; encontrar una coincidencia tampoco establece automáticamente cuál versión apareció primero.

### 5.3 Herramientas localizadas de análisis forense de imágenes

Posibles módulos de investigación:

- [ ] Error Level Analysis (ELA) como visualización educativa únicamente.
- [ ] Análisis de ruido y remuestreo.
- [ ] Exploración de anomalías por regiones de la imagen.
- [ ] Análisis de regiones duplicadas o copy-move.
- [ ] Investigación de inpainting y eliminación de objetos.
- [ ] OCR para extraer texto visible y compararlo con la afirmación proporcionada por el usuario.
- [ ] Análisis de perfiles de color y compresión.

Cada técnica debe explicar sus supuestos, formatos compatibles, casos de fallo y presentar etiquetas como «indicador experimental». No mostrar ELA ni un mapa de calor como detector definitivo de manipulación.

### 5.4 Cuaderno de evidencias

Introducir un cuaderno de investigación opcional y local-first:

- [ ] Añadir notas a un análisis.
- [ ] Registrar la URL de origen proporcionada por el usuario y cómo obtuvo el archivo.
- [ ] Registrar fecha, hora y zona horaria de recepción.
- [ ] Añadir observaciones y preguntas del analista.
- [ ] Adjuntar hashes de archivos relacionados.
- [ ] Exportar las notas junto con el reporte.

El cuaderno no debe convertir silenciosamente las declaraciones del usuario en hechos verificados. Separar **hallazgos técnicos**, **contexto aportado por el usuario** e **interpretación del analista**.

### Criterios para cerrar la Fase 1

- El usuario puede comparar dos versiones y comprender las diferencias.
- La búsqueda de similitud está claramente separada de las afirmaciones de autenticidad.
- Las visualizaciones forenses experimentales se describen como indicadores, no como pruebas.
- Se puede exportar un caso completo sin retener por defecto la imagen original.

---

## Fase 2 — Video Forensics

**Prioridad: P2 · Alto valor para usuarios, mayor costo de ingeniería y cómputo**

El video probablemente sea la expansión más visible, porque los clips deepfake, los fragmentos fuera de contexto y las declaraciones editadas pueden tener un impacto considerable. También es mucho más costoso de procesar que una imagen estática.

### 6.1 Alcance inicial recomendado

Comenzar con una beta controlada, no con cargas ilimitadas:

- [ ] MP4 y MOV primero; validar contenedor y códecs por separado.
- [ ] Límite de duración configurable para la primera beta.
- [ ] Límite de tamaño configurable.
- [ ] Extracción de fotogramas a una frecuencia documentada.
- [ ] Selección de keyframes para evitar tratar cada fotograma como una muestra independiente.
- [ ] Extracción de pista de audio solo con consentimiento separado.
- [ ] Inspección de manifiestos C2PA en formatos de video compatibles.
- [ ] Línea de tiempo que relacione cada hallazgo con un timestamp o intervalo de fotogramas.

### 6.2 Módulos de análisis de video

| Módulo | Qué podría investigar | Limitación importante |
|---|---|---|
| Contenedor y metadatos | Códec, duración, FPS, resolución, metadatos de creación y streams | Los metadatos pueden eliminarse o modificarse |
| C2PA | Manifiesto, firma, acciones, ingredientes y procedencia de medios en vivo cuando sea compatible | La procedencia no demuestra que la escena sea verdadera |
| Señales de IA por fotograma | Fotogramas seleccionados evaluados por detectores específicos | El resultado de un fotograma no establece el estado del clip completo |
| Consistencia temporal | Transiciones, continuidad de escenas y anomalías visuales seleccionadas | Compresión, edición y movimiento normal pueden producir artefactos |
| Sincronización audio/video | Indicadores de alineación entre movimiento labial y audio | La desincronización puede deberse a codificación, latencia o edición ordinaria |
| Línea de edición | Cortes de escena, transiciones abruptas y cambios de metadatos | Editar un video no implica necesariamente engaño |
| Continuidad de procedencia | Comparación de credenciales embebidas e información por segmentos cuando sea compatible | La falta de procedencia no demuestra falsedad |

### 6.3 Análisis de audio y clonación de voz

Un pipeline de audio independiente podría investigar:

- [ ] Metadatos, duración, sample rate y códec.
- [ ] Procedencia C2PA de audio cuando exista soporte.
- [ ] Visualizaciones de waveform y espectrograma.
- [ ] Detección de voz sintética mediante uno o varios modelos evaluados.
- [ ] Transcripción opcional para facilitar accesibilidad y revisión.
- [ ] Timestamps de segmentos asociados a los hallazgos del modelo.
- [ ] Comparación de dos grabaciones aportadas por el usuario, solo con consentimiento apropiado y sin afirmar que se ha verificado la identidad del hablante.

**No incorporar herramientas para clonar voces o generar rostros a este producto.** Su propósito es investigación y transparencia, no suplantación.

### 6.4 Implicaciones de arquitectura

No forzar trabajos largos de video o GPU dentro del worker Lambda actual, pensado para análisis de imágenes.

Arquitectura potencial:

```mermaid
flowchart TD
    A[Subida de video a S3 privado] --> B[Validación y cuarentena]
    B --> C[Workflow de Step Functions]
    C --> D[Inspección de medios y metadatos]
    C --> E[Extracción de keyframes]
    C --> F[Extracción de audio, solo con opt-in]
    D --> G[Comprobaciones C2PA y procedencia]
    E --> H[Workers de análisis de fotogramas]
    F --> I[Workers de análisis de audio]
    G --> J[Agregador de evidencias]
    H --> J
    I --> J
    J --> K[Línea de tiempo y reporte]
    K --> L[Limpieza por retención]
```

Servicios AWS que convendría evaluar:

- **AWS Step Functions:** orquestación, reintentos y ramas paralelas.
- **Amazon S3:** almacenamiento privado y temporal de fuentes y derivados.
- **AWS Elemental MediaConvert:** transcodificación o normalización cuando sea necesaria.
- **AWS Batch, ECS/Fargate o infraestructura GPU dedicada:** cargas que superen los límites adecuados de Lambda.
- **Amazon SQS:** control de presión y distribución de trabajos.
- **DynamoDB:** estado de trabajos y metadatos compactos de evidencias.
- **CloudWatch:** métricas, logs y alarmas.

Elegir el servicio más simple que cubra la carga medida. AWS documenta patrones de video bajo demanda que combinan S3, Step Functions, Lambda, MediaConvert, DynamoDB y CloudWatch; consultar [AWS Video on Demand — Architecture Overview](https://docs.aws.amazon.com/solutions/latest/video-on-demand-on-aws/architecture-overview.html).

### 6.5 Salvaguardas para la beta de video

- [ ] Validar archivos y evaluar análisis antimalware cuando corresponda.
- [ ] Limitar duración, dimensiones, FPS, cantidad de pistas y tamaño descomprimido.
- [ ] Aplicar límites de CPU, memoria y tiempo de ejecución.
- [ ] Prevenir bombas de contenedor/archivo y explotar vulnerabilidades de parsers multimedia.
- [ ] Mantener fotogramas y pistas de audio extraídas como datos temporales.
- [ ] Solicitar consentimiento antes de inferencia externa de audio o video.
- [ ] Explicar el muestreo: el sistema puede analizar fotogramas seleccionados, no todos.
- [ ] Mostrar por separado subanálisis no disponibles, omitidos y fallidos.
- [ ] Nunca emitir un veredicto definitivo de «video falso» a partir de un solo modelo.

### Criterios para cerrar la Fase 2

- El procesamiento de video es asíncrono y tolera fallos parciales.
- Los resultados tienen timestamps y trazabilidad hacia fotogramas o segmentos.
- Cada modelo se evalúa con datos específicos de video.
- El procesamiento de audio tiene consentimiento y retención propios.
- El sistema explica qué partes fueron analizadas y cuáles no.

---

## Fase 3 — Provenance Creator: ayudar a los creadores a documentar sus propios medios

**Prioridad: P2/P3 · Diferenciación estratégica**

Actualmente, el laboratorio inspecciona principalmente contenido. Una evolución interesante sería ayudar a las personas a crear contenido con mejor información de procedencia desde el principio.

### 7.1 Flujo para creadores

Una persona podría:

1. Cargar o exportar una imagen original.
2. Elegir qué detalles de procedencia está dispuesta a compartir.
3. Añadir una descripción veraz del proceso de creación y edición.
4. Generar un manifiesto C2PA mediante un flujo de firma correctamente configurado.
5. Descargar el archivo y un resumen de procedencia legible.
6. Volver a analizar el resultado en REAL OR NOT?.

Funcionalidades potenciales:

- [ ] Flujo «Crear Content Credentials».
- [ ] Elección clara entre no firmar, firma local/de pruebas y un flujo de firma de producción confiable.
- [ ] Nombre o identidad de creador/organización opcional.
- [ ] Divulgación de creación con IA cuando sea exacta y esté soportada.
- [ ] Declaración de acciones de edición.
- [ ] Enlaces a ingredientes o archivos fuente cuando el estándar lo permita.
- [ ] Código QR o página compartible de verificación.
- [ ] Herramienta para comprobar si procesos comunes de exportación o redes sociales eliminan las credenciales.

### 7.2 Firmar y ser confiable no son lo mismo

Un manifiesto autofirmado o firmado de forma privada puede servir para experimentos y flujos internos, pero no debe presentarse como equivalente a un firmante de producción confiable.

Un servicio de firma confiable requiere gestión de claves, política de certificados, revisión de seguridad, controles operativos y compatibilidad con el ecosistema de confianza C2PA. Revisar el [C2PA Conformance Program](https://c2pa.org/conformance/) y las [FAQ de C2PA](https://c2pa.org/faqs/) antes de diseñar un servicio comercial de firma.

### 7.3 Aplicación complementaria de captura

A más largo plazo, explorar una aplicación móvil de captura que pueda:

- [ ] Capturar una fotografía o video dentro de la aplicación.
- [ ] Generar un registro de procedencia en el momento de captura.
- [ ] Proteger claves de firma mediante almacenamiento seguro de la plataforma cuando sea posible.
- [ ] Explicar qué metadatos se adjuntarán antes de compartir.
- [ ] Preservar un original y un derivado editado con su historial documentado.

Este es un producto de ingeniería móvil, seguridad y experiencia de usuario considerable. Debería venir después de validar un prototipo de firma para creadores, no antes.

---

## Fase 4 — Espacio de investigación y reportes profesionales

**Prioridad: P3 · Convierte un análisis aislado en un flujo de trabajo repetible**

Una edición profesional podría permitir gestionar múltiples análisis relacionados dentro de un mismo caso.

### 8.1 Espacio de trabajo por caso

- [ ] Crear un caso con identificador aleatorio.
- [ ] Añadir varias imágenes, videos y archivos de audio.
- [ ] Relacionar archivos mediante hash, similitud perceptual, relación C2PA de ingredientes o contexto aportado por el usuario.
- [ ] Añadir notas y anotaciones del analista.
- [ ] Construir una línea de tiempo de recepción y análisis.
- [ ] Registrar quién accedió o modificó un caso.
- [ ] Exportar un paquete completo de evidencias.

### 8.2 Soporte de cadena de custodia

Para una revisión profesional, registrar:

- Hash del archivo original al recibirlo.
- Fuente de adquisición tal como fue aportada por el usuario.
- Fecha, hora y zona horaria de recepción.
- Versión del sistema y de las herramientas.
- Eventos de análisis y sus timestamps.
- Archivos derivados y sus hashes.
- Fecha de generación del reporte y firma del mismo, si se implementa.
- Transformaciones realizadas por la plataforma.

No afirmar admisibilidad legal ni certificación forense solo porque existan estos campos. Los requisitos de cadena de custodia varían según jurisdicción, caso de uso y organización. Consultar especialistas forenses y legales antes de comercializar esta función para tribunales o fuerzas de seguridad.

### 8.3 Formatos de reporte

- [ ] JSON para evidencias legibles por máquina.
- [ ] PDF para revisión humana.
- [ ] CSV para inventarios de evidencias por lotes.
- [ ] HTML autocontenido para revisión offline.
- [ ] Manifiesto criptográfico para archivos y adjuntos del reporte.
- [ ] Exportaciones firmadas opcionales, identificando claramente firmante y estado de confianza.

Los reportes deben distinguir siempre:

- **Observación del sistema:** dato extraído o verificado directamente por una herramienta.
- **Salida del modelo:** predicción o puntuación de un modelo específico.
- **Contexto aportado por el usuario:** información introducida por quien envía el archivo.
- **Interpretación del analista:** explicación humana que no es un hecho verificado por máquina.

---

## Fase 5 — Llegar a donde se comparte el contenido

**Prioridad: P3 · Distribución y adopción**

### 9.1 Extensión de navegador

Una extensión podría permitir analizar una imagen sin descargarla manualmente.

Flujo posible:

- [ ] Clic derecho sobre una imagen y opción «Investigar con REAL OR NOT?».
- [ ] Mostrar si la imagen está accesible para la extensión o requiere consentimiento para subirla.
- [ ] Obtener solamente lo necesario y respetar restricciones cross-origin.
- [ ] Mostrar un resumen compacto de procedencia cuando exista.
- [ ] Abrir el reporte completo en la aplicación web.
- [ ] No subir contenido de páginas o imágenes en segundo plano sin una acción explícita.

### 9.2 Aplicación móvil

- [ ] Integración con el menú Compartir de Android.
- [ ] Share Extension de iOS.
- [ ] Importación desde la galería mediante selección explícita.
- [ ] Metadatos y hash en el dispositivo cuando sea posible.
- [ ] Análisis en la nube opcional con aviso claro.
- [ ] Historial local que el usuario pueda borrar.
- [ ] Accesibilidad y funcionamiento con conectividad limitada.

### 9.3 Integraciones con mensajería y comunidades

A futuro se podrían evaluar un bot de Telegram, un flujo de WhatsApp Business o una interfaz de moderación comunitaria. Solo deberían considerarse después de revisar privacidad, políticas de plataforma, consentimiento, retención y costos.

Una alternativa inicial más sencilla y segura sería un **enlace o código QR de análisis compartible**, que apunte a un reporte aprobado por el usuario sin exponer el archivo original.

---

## Fase 6 — API e integraciones profesionales

**Prioridad: P3/P4 · Posible camino comercial**

Ofrecer REAL OR NOT? como API para sistemas que necesiten un flujo de evidencias documentado.

### 10.1 Capacidades de API

- [ ] API keys u OAuth client credentials.
- [ ] Autorización de carga y creación de trabajos asíncronos.
- [ ] Consulta de estado y recuperación del reporte.
- [ ] Webhooks para análisis completados o fallidos.
- [ ] Análisis por lotes.
- [ ] Esquemas de respuesta versionados.
- [ ] Cuotas de uso y límites de solicitudes.
- [ ] Claves de idempotencia.
- [ ] Payloads de webhook firmados.
- [ ] Sandbox para desarrolladores y archivos de prueba.
- [ ] SDKs para Python y TypeScript.

### 10.2 Casos de uso profesionales

| Audiencia | Flujo posible | Qué debería aportar REAL OR NOT? |
|---|---|---|
| Medios y verificadores de datos | Clasificar y revisar fotos y clips enviados por usuarios | Procedencia, metadatos, comparación de versiones y notas de investigación |
| Educación y universidades | Enseñar alfabetización sobre medios sintéticos | Ejemplos guiados, explicaciones y ejercicios reproducibles |
| ONG y sociedad civil | Revisar contenido que documenta acontecimientos de interés público | Inspección de evidencias con privacidad y reportes exportables |
| Creadores y editoriales | Preservar procedencia y explicar ediciones | Flujo de creadores y soporte de Content Credentials |
| Equipos de protección de marca | Investigar medios sospechosos que usan una marca o identidad | Búsqueda de similitud, gestión de casos y referencias autorizadas |
| Comercio electrónico y marketplaces | Revisar imágenes sospechosas de productos o publicaciones duplicadas | Similitud de imágenes y flujo de evidencias, no un veredicto general de autenticidad |
| Equipos de investigación | Evaluar detectores de contenido sintético | Datasets versionados, métricas, model cards y ejecuciones reproducibles |

Evitar comercializar el producto como verificación definitiva de identidad, evidencia legal o árbitro de desinformación salvo que esas capacidades hayan sido validadas independientemente y revisadas profesionalmente.

### 10.3 Funciones para organizaciones

- [ ] Arquitectura multi-tenant.
- [ ] Control de acceso basado en roles.
- [ ] SSO mediante OIDC o SAML cuando sea necesario.
- [ ] Políticas de retención por organización.
- [ ] Eventos de auditoría.
- [ ] Panel de uso y costos.
- [ ] Espacios de trabajo privados.
- [ ] Controles de región y procesamiento de datos cuando sea viable técnica y comercialmente.

---

## Fase 7 — Investigación, alianzas y validación independiente

**Prioridad: Continua · Esencial para la credibilidad**

REAL OR NOT? debe ser transparente sobre lo que puede y no puede hacer. Esa credibilidad será más importante que la cantidad de modelos integrados.

### 11.1 Programa público de evaluación

- [ ] Publicar la metodología de evaluación.
- [ ] Documentar origen, licencia y consentimiento de los datasets.
- [ ] Mantener un conjunto holdout que no se utilice para ajustar modelos.
- [ ] Evaluar diferentes generadores, dispositivos, herramientas de edición, formatos y niveles de compresión.
- [ ] Incluir casos de falsos positivos.
- [ ] Publicar comparaciones entre versiones.
- [ ] Registrar fechas de retiro y motivos de sustitución de modelos.
- [ ] Invitar a investigadores externos a reproducir los resultados.

Referencias útiles incluyen el informe NIST [AI 100-4 sobre enfoques técnicos para la transparencia de contenido sintético](https://www.nist.gov/publications/reducing-risks-posed-synthetic-content-overview-technical-approaches-digital-content) y el [NIST Open Media Forensics Challenge](https://mfc.nist.gov/). Revisar el estado actual del programa, acceso y licencias de datasets antes de planificar su uso; no asumir que los datasets históricos están disponibles públicamente.

### 11.2 Alianzas que vale la pena explorar

- Comunidades C2PA y Content Authenticity Initiative.
- Universidades y grupos de investigación en análisis forense digital.
- Medios de comunicación y organizaciones de verificación de datos.
- Organizaciones de derechos digitales y alfabetización mediática.
- Proveedores de cloud e IA para créditos, inferencia y revisiones de seguridad.
- Ecosistemas de cámaras, edición de contenido y publicación.

### 11.3 Estrategia open source

Posibles contribuciones de código abierto:

- [ ] Un pequeño corpus de pruebas C2PA con licencias y resultados esperados.
- [ ] Un esquema JSON para reportes basados en evidencias.
- [ ] Un entorno de evaluación de modelos.
- [ ] Una utilidad de SHA-256 y metadatos ejecutable en navegador.
- [ ] Pipelines de ejemplo y plantillas de despliegue.
- [ ] Notebooks educativos que demuestren fallos de detectores.

No incluir medios privados, protegidos por copyright o no consentidos en datasets públicos. Utilizar material con licencia o creado expresamente para benchmarks.

---

# 5. Funcionalidades según valor, esfuerzo y costo

Esta tabla es una hipótesis de priorización, no una promesa de entrega.

| Funcionalidad | Valor para el usuario | Esfuerzo de ingeniería | Impacto en costos | Recomendación |
|---|---|---:|---:|---|
| Mejor benchmark del detector | Muy alto | Medio | Bajo–medio | Primero |
| Registro de modelos y versiones | Alto | Bajo–medio | Bajo | Primero |
| Comparar dos imágenes | Muy alto | Medio | Bajo–medio | Siguiente |
| Similitud mediante hash perceptual | Alto | Medio | Bajo | Siguiente |
| Cuaderno forense | Alto | Medio | Bajo–medio | Piloto con investigadores |
| Mejoras de validación y confianza C2PA | Muy alto | Medio | Bajo–medio | Continuo |
| Reporte PDF | Alto | Bajo–medio | Bajo | Primera función profesional |
| Extensión de navegador | Alto | Medio–alto | Medio | Después de estabilizar la API |
| Análisis de video | Muy alto | Muy alto | Alto | Beta de investigación financiada |
| Análisis de audio/voz sintética | Alto | Muy alto | Alto | Línea de investigación separada |
| Firma C2PA para creadores | Alto | Alto | Medio–alto | Diferenciador estratégico |
| Aplicación móvil de captura | Alto | Muy alto | Alto | Más adelante |
| SSO y multi-tenancy empresarial | Alto para organizaciones | Alto | Medio–alto | Solo con demanda validada |
| Verificación de medios en vivo | Especializado / alto potencial | Muy alto | Muy alto | Alianza de investigación |

---

# 6. Secuencia de entregas sugerida

## Primeros 30 días — Hacer confiable la v1.1

- [ ] Auditar la implementación actual contra este documento.
- [ ] Verificar eliminación, consentimiento y configuración de confianza C2PA.
- [ ] Añadir versiones del modelo y herramientas a cada reporte.
- [ ] Crear un conjunto reproducible para evaluar el detector de imágenes.
- [ ] Añadir controles CI para backend, frontend, seguridad y build.
- [ ] Publicar limitaciones conocidas y una plantilla de issues.

## Días 31–60 — Construir las bases de Image Forensics 2.0

- [ ] Implementar comparación entre dos imágenes.
- [ ] Añadir similitud perceptual y búsqueda de duplicados dentro de una sesión.
- [ ] Añadir cuaderno de evidencias con URL de origen y notas.
- [ ] Mejorar exportación de reportes PDF/HTML.
- [ ] Mejorar fixtures de regresión para C2PA.
- [ ] Publicar los primeros resultados de evaluación del modelo, incluidos fallos.

## Días 61–90 — Validar demanda antes de escalar

- [ ] Reclutar un grupo pequeño de periodistas, educadores, creadores o investigadores para pruebas de usabilidad.
- [ ] Realizar una revisión de seguridad y privacidad.
- [ ] Medir costo real por análisis y latencia de procesamiento.
- [ ] Probar un prototipo de extensión de navegador o sandbox API con un grupo piloto.
- [ ] Definir el alcance técnico de una prueba de concepto de video.
- [ ] Decidir si el siguiente release prioriza video, procedencia para creadores o gestión profesional de casos según los comentarios del piloto.

## 6–12 meses — Elegir una expansión principal

Elegir una expansión prioritaria, no intentar lanzar todas a la vez:

**Opción A — Video Forensics:** adecuada si la audiencia principal son medios, investigadores y verificadores de datos.  
**Opción B — Creator Provenance:** adecuada si la audiencia principal son creadores, editoriales y organizaciones de medios.  
**Opción C — Espacio profesional y API:** adecuada si las organizaciones demuestran disposición a pagar por flujos de trabajo repetibles.

---

# 7. Escenarios de presupuesto: qué habilitaría una inversión adicional

Estos escenarios sirven para planificar, no son cotizaciones ni estimaciones garantizadas de proveedores. Los costos reales dependen de ubicación del equipo, salarios, volumen de trabajo, proveedor de inferencia, duración de medios, almacenamiento, tráfico, requisitos de seguridad y compromisos de soporte.

## Escenario A — Laboratorio de investigación comunitario

**Objetivo:** mejorar la credibilidad sin cambiar el alcance del producto.

Invertir en:
- Tiempo de investigación para evaluar detectores.
- Mejores fixtures y pruebas de regresión.
- Revisión UX y accesibilidad.
- Revisión de seguridad del flujo de carga, eliminación y consentimiento.
- Sesiones pequeñas de usabilidad con creadores y educadores.

Evitar por ahora:
- Flota GPU.
- Cargas ilimitadas de video.
- Aplicaciones móviles para dos plataformas.
- SSO empresarial.

## Escenario B — Producto financiado de análisis forense de imágenes

**Objetivo:** convertirse en una herramienta confiable para investigar imágenes y generar reportes repetibles.

Invertir en:
- Un perfil de ingeniería ML/evaluación, parcial o completo.
- Un perfil backend para comparación y gestión de casos.
- Diseño de producto y accesibilidad.
- Pruebas de seguridad independientes.
- Proveedor licenciado de búsqueda inversa de imágenes, si la demanda y la revisión legal lo justifican.
- Piloto de API y extensión de navegador.

## Escenario C — Beta de investigación multimedia

**Objetivo:** soportar investigaciones controladas de video y audio.

Invertir en:
- Ingeniería especializada en procesamiento multimedia.
- Capacidad de inferencia GPU o proveedor administrado.
- Datasets de prueba de video/audio con derechos documentados.
- Orquestación asíncrona e infraestructura multimedia.
- Evaluación de modelos con distintos códecs, dispositivos de grabación y flujos de edición.
- Asesoría de privacidad/legal para procesamiento de medios y datos cercanos a biometría.

## Escenario D — Plataforma profesional de evidencias

**Objetivo:** soportar organizaciones e investigaciones repetibles.

Invertir en:
- Arquitectura multi-tenant y gestión de accesos.
- Logs de auditoría y espacios de trabajo por caso.
- Programa de seguridad y privacidad.
- Ingeniería de confiabilidad y operaciones de soporte.
- Evaluación formal de conformidad C2PA si se pretende ofrecer comercialmente un producto con ese nivel de conformidad.
- Alianzas con medios, universidades o grupos de investigación.

### Distribución sugerida de un futuro presupuesto de desarrollo

Utilizar como punto de conversación y ajustar después del discovery:

| Área de inversión | Distribución ilustrativa |
|---|---:|
| Producto e ingeniería de software | 30% |
| Investigación ML, evaluación y datasets | 20% |
| Seguridad, privacidad y revisión independiente | 15% |
| Cloud, inferencia y observabilidad | 15% |
| UX, accesibilidad e investigación de usuarios | 10% |
| Documentación, alianzas y operaciones | 10% |

Para estimar AWS, calcular el uso real con [AWS Pricing Calculator](https://calculator.aws/) y revisar la [página de precios de AWS Lambda](https://aws.amazon.com/lambda/pricing/). Video, inferencia GPU, transferencia de datos y retención prolongada pueden convertirse en los mayores costos; medir antes de comprometerse con una arquitectura permanente.

---

# 8. Control de costos y arquitectura sostenible

El proyecto debe seguir siendo asequible mientras sea un laboratorio experimental.

### Mantener eficiente el flujo serverless de imágenes

- [ ] Usar reglas de ciclo de vida de S3 para objetos abandonados y artefactos temporales.
- [ ] Limitar concurrencia de inferencia externa.
- [ ] Configurar timeouts y cuotas de solicitudes al modelo.
- [ ] Limitar tamaño, dimensiones y duración del procesamiento.
- [ ] Evitar almacenar duplicados de archivos fuente y derivados salvo que una función lo requiera.
- [ ] Medir costo por análisis completado y costo por análisis fallido.
- [ ] Aplicar límites de tasa de API y cuotas de carga.
- [ ] Añadir alarmas de presupuesto y paneles de uso.

### Incorporar cómputo especializado solo cuando esté justificado

Un pipeline futuro de video o modelos de alto volumen podría necesitar workers con GPU o cómputo batch. No reservar GPUs permanentemente antes de medir demanda. Evaluar primero inferencia administrada, capacidad batch bajo demanda y opciones que puedan escalar a cero.

### Métricas de costo

- Costo por análisis de imagen.
- Costo por minuto de video procesado.
- Costo por minuto de audio procesado.
- Costo por inferencia de IA completada.
- Costo de almacenamiento por reporte y artefacto retenido.
- Costo de transferencia de datos por análisis.
- Costo de reintentos y fallos.
- Latencia promedio y p95 de procesamiento.

---

# 9. Seguridad, privacidad y uso responsable

Un producto que investiga identidades y medios sintéticos podría convertirse en un procesador de datos sensibles. La seguridad y privacidad deben evolucionar junto con sus funcionalidades.

### Controles de seguridad a considerar

- [ ] IAM de mínimo privilegio y separación de roles entre API y workers.
- [ ] S3 Block Public Access y cifrado en reposo.
- [ ] TLS para transporte de red.
- [ ] Claves administradas por AWS KMS cuando el control de claves o los requisitos lo justifiquen.
- [ ] Secrets Manager o un almacén de parámetros cifrado apropiado.
- [ ] CORS estricto y Content Security Policy.
- [ ] WAF y controles de abuso/tasa para endpoints públicos.
- [ ] Validación de malware y formato antes de pasar archivos a parsers complejos.
- [ ] Escaneo de dependencias, contenedores e infraestructura.
- [ ] Pruebas de seguridad para abuso de URLs prefirmadas, filtración de tokens, IDOR y replay.
- [ ] Proceso de respuesta a incidentes y divulgación de vulnerabilidades.

### Requisitos de privacidad

- [ ] Consentimiento explícito para cada proveedor externo que reciba medios originales.
- [ ] Lista clara de procesadores, región de procesamiento y retención.
- [ ] No entrenar modelos con contenido cargado por usuarios por defecto.
- [ ] No compartir públicamente por defecto.
- [ ] No crear URLs públicas permanentes para imágenes.
- [ ] Ocultar GPS y seriales de cámara en vistas e informes por defecto.
- [ ] Ofrecer un modo local-only o de privacidad reforzada cuando sea técnicamente viable.
- [ ] Proporcionar controles de eliminación y explicar excepciones de retención de backups o logs.
- [ ] Realizar una evaluación de impacto de privacidad antes de funciones relacionadas con rostros, voz o identidad.

### Límites de uso responsable

- No construir reconocimiento facial ni identificación de personas desconocidas como parte de la hoja de ruta predeterminada.
- No afirmar que el sistema puede demostrar que una persona dijo o hizo algo.
- No utilizar resultados de detectores para tomar decisiones de alto impacto sin revisión humana cualificada.
- No presentar puntuaciones de medios sintéticos como prueba de conducta criminal, fraude o intención.
- No generar contenido de suplantación ni ofrecer herramientas para replicar voces o rostros sin autorización.
- Incorporar un proceso de reporte de abuso y soporte si se habilitan cargas públicas o reportes compartibles.

---

# 10. Métricas de producto: medir confianza, no solo viralidad

### Uso del producto

- Análisis completados correctamente.
- Tasa de finalización desde la carga hasta el reporte.
- Abandono por etapa del flujo.
- Uso recurrente.
- Uso de exportación PDF/JSON.
- Activación de extensión de navegador o API, si se implementan.

### Calidad técnica

- Latencia p50 y p95.
- Tasa de fallos por módulo.
- Antigüedad de mensajes SQS y volumen de DLQ.
- Tasa de errores del parser/validador C2PA.
- Disponibilidad y timeouts del modelo.
- Tasa de éxito de limpieza.
- Costo por análisis completado.

### Calidad del modelo

- Falsos positivos y negativos por categoría de prueba.
- Rendimiento frente a generadores no vistos.
- Rendimiento después de compresión y redimensionamiento de plataformas.
- Calibración y comportamiento ante incertidumbre.
- Discrepancia entre modelos.
- Regresiones entre versiones.

### Confianza y comprensión

- Porcentaje de usuarios que entiende que «no hay credenciales C2PA» no significa «es falso».
- Porcentaje que entiende que la puntuación de un modelo no es una prueba.
- Porcentaje de reportes donde cada módulo está correctamente marcado como completado, omitido, no disponible o fallido.
- Confusión reportada por usuarios sobre los resultados.
- Solicitudes de eliminación completadas y verificadas.

**Un buen resultado no es simplemente que más archivos reciban una etiqueta. Es que las personas comprendan mejor las evidencias y sus límites.**

---

# 11. Registro de decisiones técnicas

Para cada elección importante de arquitectura o modelo, registrar:

| Campo | Qué documentar |
|---|---|
| Decisión | Qué se seleccionó o descartó |
| Contexto | Qué necesidad o restricción motivó la decisión |
| Alternativas | Otras herramientas, modelos o arquitecturas evaluadas |
| Evidencia | Benchmarks, pruebas, comparaciones de costo o compatibilidad |
| Riesgos | Modos de fallo, privacidad y operación |
| Condición de revisión | Qué cambio futuro debería hacer revisar la decisión |

Primeras decisiones que conviene documentar:

- Por qué se seleccionó el modelo Hugging Face actual.
- Qué evidencia respalda su tarea prevista y licencia.
- Por qué la configuración de confianza C2PA actual es adecuada.
- Por qué las imágenes se procesan de forma asíncrona.
- Por qué los medios fuente se eliminan por defecto.
- Qué condiciones justifican mover video fuera de Lambda.
- Qué condiciones justifican adoptar un servicio de inferencia GPU administrado.

---

# 12. Qué NO conviene construir todavía

Estas ideas pueden sonar atractivas, pero podrían dañar la confianza o consumir presupuesto antes de que las bases estén listas.

- **Una puntuación universal REAL/FAKE:** engañosa porque los módulos miden cosas distintas.
- **Una única insignia «detector de IA»:** oculta limitaciones del modelo y fomenta exceso de confianza.
- **Análisis de video ilimitado:** puede crear costos impredecibles de cómputo, almacenamiento y abuso.
- **Almacenamiento permanente por defecto:** contradice el principio de privacidad del proyecto.
- **Reconocimiento facial o afirmaciones de identidad por voz:** introducen riesgos sensibles y requieren otro modelo de gobernanza.
- **Una blockchain solo por marketing:** no añadir un ledger sin una necesidad concreta de verificación entre múltiples partes.
- **Un ranking público de «personas falsas» o creadores sospechosos:** alto riesgo de acusaciones erróneas y uso indebido.
- **Afirmaciones de certificación legal o forense:** no hacerlas sin validación independiente y revisión profesional cualificada.
- **Una reescritura a microservicios de gran escala:** mantener la arquitectura sencilla hasta que el volumen o los límites del equipo lo justifiquen.

---

# 13. Definition of Done para cada nueva funcionalidad

Una función no está terminada solo porque aparece en la interfaz.

Cada nuevo módulo debe incluir:

1. Una pregunta claramente definida que intenta responder.
2. Un método y una versión documentados.
3. Fixtures conocidos como válidos e inválidos cuando corresponda.
4. Pruebas unitarias y de integración.
5. Estados de fallo y timeout.
6. Revisión de privacidad y retención.
7. Explicación de limitaciones para el usuario.
8. Observabilidad sin filtración de datos sensibles.
9. Estimación o medición de costos.
10. Documentación y procedimiento de rollback.

Cada módulo de IA debe incluir además:

- Revisión de model card y licencia.
- Revisión de procedencia y permisos del dataset.
- Resultados de benchmark versionados.
- Análisis de falsos positivos y falsos negativos.
- Diferenciación clara entre salida cruda y probabilidad calibrada.
- Proceso para sustituir o retirar el modelo.

---

# 14. Etiquetas sugeridas para GitHub Issues

Usar etiquetas consistentes para mantener la hoja de ruta accionable:

| Etiqueta | Significado |
|---|---|
| `P0-critical` | Necesario para seguridad, corrección o preparación de release |
| `P1-next` | Funcionalidad de mayor valor para el siguiente release |
| `P2-research` | Requiere experimento o validación técnica |
| `P3-funded` | Valioso, pero necesita presupuesto o capacidad dedicada |
| `ml-evaluation` | Trabajo de datasets, modelos, métricas o reproducibilidad |
| `c2pa-provenance` | Content Credentials y procedencia |
| `video-audio` | Procesamiento multimedia |
| `privacy-security` | Seguridad, privacidad y prevención de abuso |
| `cloud-cost` | Costos y escalabilidad de infraestructura |
| `ux-accessibility` | Experiencia de usuario y diseño inclusivo |
| `good-first-issue` | Contribución acotada para nuevas personas colaboradoras |

### Milestones sugeridos en GitHub

- `v1.2 — Image Forensics 2.0`
- `v1.3 — Evidence Notebook & Reports`
- `v2.0 — Video Research Beta`
- `v2.1 — Audio Research Beta`
- `v2.2 — Creator Provenance`
- `v3.0 — Professional Workspace & API`

Los milestones son marcadores de planificación. Definir fechas solo después de estimar el trabajo y confirmar presupuesto.

---

# 15. Evolución de la arquitectura de referencia

El flujo actual de imágenes puede seguir siendo sencillo mientras se incorporan cargas especializadas solo cuando haga falta.

```mermaid
flowchart TB
    U[Web / Mobile / Extension / API] --> G[API Gateway / Capa API]
    G --> AUTH[Autenticación, consentimiento y cuotas]
    AUTH --> UP[Carga privada en S3]
    UP --> Q[SQS / Enrutamiento de eventos]
    Q --> IMG[Worker de imágenes]
    Q --> WF[Step Functions para trabajos multimedia]
    IMG --> META[Metadatos + SHA-256 + C2PA]
    IMG --> AI[Inferencia opcional de modelo de imagen]
    WF --> VID[Workers de video y fotogramas]
    WF --> AUD[Workers de audio opcionales]
    META --> AGG[Agregador de evidencias]
    AI --> AGG
    VID --> AGG
    AUD --> AGG
    AGG --> DB[Almacén de reportes y casos]
    DB --> OUT[JSON / PDF / HTML / API / Webhook]
    UP --> CLEAN[Controles de retención y eliminación]
    DB --> CLEAN
```

Reglas de arquitectura:

- Mantener el flujo serverless de imágenes mientras siga siendo confiable y rentable.
- Usar un workflow separado para trabajos largos de video/audio.
- Separar los bytes de los medios de los metadatos del reporte.
- Tratar fotogramas, miniaturas y pistas de audio derivadas como datos sensibles temporales.
- Hacer que cada módulo sea ejecutable y reportable de forma independiente.
- Versionar esquemas API y reportes para que los análisis históricos sigan siendo interpretables tras actualizar los modelos.

---

# 16. Fuentes y estándares para seguir

Los siguientes recursos deben revisarse al implementar la hoja de ruta. Consultar versiones nuevas antes de fijar dependencias o hacer afirmaciones de conformidad.

1. **C2PA Specification 2.5** — [Especificación técnica](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html). La serie 2.5 amplía formatos soportados e incorpora trabajo sobre procedencia en medios en vivo. También enfatiza que C2PA proporciona señales verificables de procedencia, no un juicio de valor sobre si el contenido representado es verdadero.
2. **C2PA Conformance Program** — [Descripción del programa](https://c2pa.org/conformance/). Relevante si REAL OR NOT? pretende declarar conformidad formal como validador o, en el futuro, como generador.
3. **C2PA Trust Lists** — [Guía de listas de confianza](https://opensource.contentauthenticity.org/docs/conformance/trust-lists/). Importante para comprender autoridades raíz de confianza y autoridades de timestamp.
4. **NIST AI 100-4** — [Reducing Risks Posed by Synthetic Content](https://www.nist.gov/publications/reducing-risks-posed-synthetic-content-overview-technical-approaches-digital-content). Marco útil para considerar procedencia, marcas de agua, detección, pruebas y auditoría como enfoques complementarios.
5. **NIST Open Media Forensics Challenge** — [OpenMFC](https://mfc.nist.gov/). Referencia para tareas de evaluación forense multimedia. Verificar estado actual del programa y acceso a datasets antes de depender de él.
6. **AWS Video on Demand** — [Resumen de arquitectura](https://docs.aws.amazon.com/solutions/latest/video-on-demand-on-aws/architecture-overview.html). Patrón de referencia para orquestar ingesta, procesamiento, almacenamiento, notificaciones y distribución.
7. **AWS Step Functions** — [Casos de uso y patrones](https://aws.amazon.com/step-functions/use-cases/). Útil para evaluar flujos paralelos y trabajos largos.
8. **AWS Pricing Calculator** — [Modelado de costos](https://calculator.aws/). Usar antes de desplegar cargas GPU, procesamiento de video o retención profesional.

---

# 17. Dirección final del producto

REAL OR NOT? debería crecer cuidadosamente desde un laboratorio enfocado en imágenes hacia una plataforma confiable de evidencias.

El futuro más valioso no es un sitio que prometa detectar cada falsificación. Es un producto que pueda:

- inspeccionar procedencia e integridad;
- explicar los metadatos y sus limitaciones;
- evaluar señales de contenido sintético con honestidad;
- comparar versiones y revelar qué cambió;
- analizar video y audio con evidencias vinculadas a timestamps;
- ayudar a los creadores a preservar procedencia;
- ayudar a profesionales a organizar investigaciones;
- ofrecer una API documentada a desarrolladores;
- y enseñar a las personas a cuestionar lo que ven sin desconfiar automáticamente de todo.

> **El objetivo no es automatizar la verdad. Es hacer que las evidencias sean más fáciles de investigar.**

**REAL OR NOT?**  
*Can we trust what we see?*  
**Don't just look. Investigate.**

---

<p align="center">
  <strong>© 2026 REAL OR NOT? · Orli Dun</strong><br />
  <em>Code with heart — Create with soul.</em>
</p>
