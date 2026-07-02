# SEO & Content Brief — South Florida Patio

> Documento maestro para pasarle al agente de Replit que esta construyendo southfloridapatio.replit.app.
> Contiene: arquitectura de sitio, SEO on-page, palabras clave, FAQ completo, contenido de blog, Google Business Profile, directorios, redes, y checklist tecnico de lanzamiento.
> Todo esta basado en el analisis de 10 competidores reales en Florida (Miami Aluminum Pergola, Broward Aluminum Pergola, All Luxury Aluminum, HL Posey Builders, Valrose Premier Shade Structures, Pergola Plus Florida, Pergolas Insuladas, The Patio District, Pergolas & More) y en investigacion real de keywords (Google People Also Search, People Also Ask, Reddit, herramienta de sugerencia de contenido con IA).

---

## 0. Estado actual del sitio (southfloridapatio.replit.app)

Paginas existentes: `index.html` (hero en video, promesa de marca, features de ingenieria, 3 Design Packages, portafolio, formulario de cotizacion en 3 pasos), `packages.html` (detalle de los 3 paquetes de diseno: Essential $350-450, Signature $550-750, Master Plan $800-1000, con "How It Works" en 6 pasos), `store.html` (tienda "Patio Shopping", hoy sin productos cargados), `login.html` (area de cliente).

Pendientes conocidos (ver seccion 8 para el detalle completo):
- Aclarar en el copy si los Design Packages incluyen la construccion o son solo diseno (2D/3D/renders) — hoy puede confundir al usuario.
- Confirmar si el video del hero (`/videos/runway.mp4`) es un proyecto real o contenido generico/generado por IA; reemplazar por material propio antes del lanzamiento final.
- Cargar el catalogo real de productos en `store.html`.
- Revisar que los enlaces de telefono/correo en el footer usen los datos reales (la web anterior tenia el error de mostrar un numero/correo y enlazar a otro distinto — evitar que se repita en esta).
- Enlazar Facebook, YouTube, LinkedIn a los perfiles reales de la empresa (Instagram ya esta bien enlazado a instagram.com/southfloridapatio/).

---

## 1. Arquitectura de paginas recomendada

Ademas de las paginas ya existentes, crear:

### 1.1 Paginas de servicio (una por tipo de estructura)
- Pergolas de Aluminio
- Pergolas Louvered / Motorizadas (bioclimaticas)
- Pergolas Insuladas
- Pergolas Solares (**oportunidad detectada**: "solar pergola florida" aparece en busquedas relacionadas de Google y casi ningun competidor directo lo tiene como pagina propia, solo Pergola Plus Florida como parte de "Solar Patio Covers")
- Cocinas Exteriores (Outdoor Kitchens)
- Gazebos de Lujo
- Carports de Aluminio (si aplica al negocio)

### 1.2 Paginas por ciudad (SEO local programatico)
Crear una landing page por cada ciudad real de servicio (confirmar la lista exacta con el cliente — ver Formulario de Informacion, seccion F). Lista sugerida de partida, siguiendo el modelo de Pergola Plus Florida (20+ paginas) y Miami Aluminum Pergola (~19 paginas):

Miami, Miami Beach, Coral Gables, Doral, Aventura, Key Biscayne, Sunny Isles Beach, Pinecrest, Coconut Grove, South Miami, Hialeah, Fort Lauderdale, Hollywood, Coral Springs, Parkland, Weston, Pembroke Pines, Boca Raton, Delray Beach, Boynton Beach, West Palm Beach, Wellington, Jupiter, Naples (si el area de servicio llega a la costa oeste).

Cada pagina de ciudad debe tener: title unico ("Pergolas de Aluminio en [Ciudad] | South Florida Patio"), meta description propia, 300-500 palabras minimas de contenido (no solo cambiar el nombre de la ciudad), fotos de proyectos en esa ciudad si existen, y el mismo formulario de cotizacion.

### 1.3 Otras paginas
- Portafolio / Galeria (ya existe como seccion, considerar pagina propia con filtros por tipo de proyecto)
- Resenas (con enlace real a Google/Yelp, nunca testimonios sin fuente verificable)
- Sobre Nosotros (licencia DBPR, anos de experiencia, equipo, afiliaciones)
- Blog (ver seccion 5 para los temas)
- FAQ (ver seccion 4, seccion propia ademas de bloques distribuidos en paginas de servicio)
- Contacto (con direccion fisica real, mapa embebido, horario)
- Politica de Privacidad y Terminos de Servicio (obligatorios: el sitio recoge datos en formularios, store y login de cliente)

---

## 2. SEO on-page (reglas para todas las paginas)

- **Title tag**: empezar con ciudad o servicio + marca. Ejemplo: `Pergolas de Aluminio en Doral | South Florida Patio`. Nunca dejar un title generico de plantilla.
- **Meta description**: 150-160 caracteres, con la propuesta de valor y una llamada a la accion implicita.
- **H1 unico por pagina** con la keyword principal; H2/H3 para subtemas.
- **URLs limpias** que coincidan con el contenido real (evitar reusar slugs de otra categoria, ej. no usar `/services/residential-interior-design` para una pagina de pergolas).
- **Alt text en ingles**, descriptivo, en cada imagen de proyecto (ej. `aluminum louvered pergola installation Miami Beach`), nunca dejarlo vacio o en otro idioma.
- **Schema.org markup**:
  - `LocalBusiness` (o `HomeAndConstructionBusiness`) en todas las paginas, con NAP (nombre, direccion, telefono) identico al resto del sitio y a Google Business Profile.
  - `FAQPage` en la seccion de FAQ (ver seccion 4) para habilitar resultados enriquecidos/expandibles en Google.
  - `Review` / `AggregateRating` si se muestran resenas reales verificables.
  - `Product` en cada item de la tienda (`store.html`) una vez tenga catalogo real.
- **Sitemap.xml** actualizado con todas las paginas nuevas, enviado a Google Search Console.
- **robots.txt** sin bloquear paginas que deban indexarse.
- **Velocidad de carga**: optimizar el video del hero (compresion, lazy-load) y las imagenes del portafolio.
- **Mobile-first**: confirmar que el formulario de 3 pasos y el checkout de la tienda funcionen bien en movil.
- **HTTPS** en todo el sitio, incluido el dominio final cuando se conecte (no solo en el subdominio de Replit).
- **Enlaces de contacto funcionales**: verificar que cada `tel:` y `mailto:` visible coincida exactamente con el numero/correo real (error critico detectado en la web anterior).
- **Hreflang / version en espanol**: el sitio ya tiene selector de idioma (ES/EN); asegurarse de que ambas versiones tengan su propio title/meta y que se declare `hreflang="es"` / `hreflang="en"` correctamente para que Google no las trate como contenido duplicado.

---

## 3. Palabras clave objetivo

### 3.1 Patron principal (ciudad + material/tipo)
Combinar cada ciudad de la seccion 1.2 con cada uno de estos terminos, verificados como busquedas reales (Google "la gente tambien busca" para "pergola florida"):

- pergola florida prices / precio de pergola en florida
- wood pergola florida / wooden pergola florida (pergola de madera)
- aluminum pergola florida / **aluminium** pergola florida (usar ambas ortografias al menos una vez por pagina, "aluminium" tambien se busca)
- metal pergola florida
- solar pergola florida (oportunidad de contenido, ver seccion 1.1)
- pergola Miami / pergola + [ciudad]

### 3.2 Ideas de contenido sugeridas por herramienta de IA (rueda de 50 ideas)
Estos son clusters de contenido reales sugeridos para la marca, agrupados por tema — usarlos como pilares de blog, cada uno con sub-keywords asociadas:

- **Custom pergola ideas florida** → pergola ideas florida, backyard pergola miami
- **Outdoor kitchen design guide** → outdoor kitchen miami, backyard kitchen ideas florida
- **Pergola vs gazebo comparison** → pergola vs gazebo, gazebo or pergola backyard
- **How to finance outdoor renovation** → finance outdoor kitchen, hearth home financing
- **Best materials for florida outdoor [structures]** → outdoor pergola materials florida, weather resistant patio materials
- **Outdoor living space return on investment** → pergola roi home resale, outdoor kitchen home value
- **Miami backyard transformation [ideas]** → small patio makeover miami, miami backyard ideas
- **Pergola vs patio cover options** → attached pergola ideas, pergola vs patio cover
- **Hiring outdoor contractor florida [guide]** → pergola builder florida, outdoor living contractor miami
- **Outdoor entertaining space [setup]** → backyard party setup miami, outdoor entertaining ideas florida

### 3.3 Keywords adicionales encontradas en investigacion real de usuarios (Reddit / Perplexity)
- "es justo el precio de mi cotizacion" / "pergola quote reasonable" (r/Miami, r/Broward — la gente literalmente pregunta esto con su presupuesto en mano)
- "pergola attached vs freestanding"
- "pergola permit florida" / "permiso para pergola" + [ciudad]
- "pergola HOA approval"
- "pergola wind rating mph" / "hurricane rated pergola"
- "gazebo comprado en tienda permiso ciudad" (relevante para la seccion Patio Shopping)
- nombres de marca que la gente compara antes de decidir: StruXure, PERGOLUX, Backyard Discovery, Hansø, Erommy — considerar contenido tipo "como se compara [marca] con una instalacion a medida" para capturar esa busqueda comparativa.

---

## 4. FAQ completo (para seccion propia + marcado FAQPage schema)

Cada pregunta debe ir como H3 literal (o el texto mas parecido posible a como la busca la gente), con la respuesta comenzando por una frase directa que conteste la pregunta (para optar a fragmentos destacados de Google).

### 4.1 Costos y presupuesto
- ¿Cuanto cuesta instalar una pergola de aluminio en Florida?
- ¿Es normal el precio que me cotizaron? / ¿Cual es el precio por pie cuadrado?
- ¿Que diferencia de precio hay entre pergola de madera y de aluminio?
- ¿Ofrecen financiamiento?
- ¿Que incluye cada paquete de diseno (Essential/Signature/Master Plan)? ¿Es solo diseno o tambien construccion?
- ¿Cuanto cuesta el mantenimiento a largo plazo?

### 4.2 Permisos, HOA y regulacion
- ¿Necesito permiso para construir una pergola en Florida?
- ¿Cual es la diferencia entre pergola attached (pegada a la casa) y freestanding (independiente)? (se considera "attached" si al menos 20% de su perimetro toca la estructura principal, y eso cambia los requisitos de permiso)
- ¿Hay un limite de tamano para pergolas freestanding? (varia por ciudad, ej. 200 pies² en algunas jurisdicciones para vivienda unifamiliar)
- ¿Mi HOA puede exigir cambios en el diseno aunque el condado ya lo haya aprobado?
- ¿Ustedes tramitan el permiso por mi?
- ¿Cuanto tarda el proceso de permiso y la construccion?
- ¿Necesito planos firmados y sellados por un ingeniero?
- ¿Un gazebo o pergola comprado ya armado pasa la inspeccion de la ciudad? (relevante para la seccion Patio Shopping)

### 4.3 Materiales y tipos de estructura
- ¿Que diferencia hay entre aluminio, madera y vinilo?
- ¿Que es una pergola louvered o motorizada (bioclimatica)?
- ¿Que es una pergola insulada y en que se diferencia de una abierta?
- ¿Tienen opcion de pergola solar?
- ¿El aluminio se oxida con el aire salado de la costa?
- ¿Puedo elegir un acabado que imite madera?
- ¿Cual es la diferencia entre pergola y gazebo?

### 4.4 Clima y resistencia
- ¿Las pergolas de aluminio resisten huracanes?
- ¿A cuantas millas por hora (mph) de viento estan certificadas?
- ¿Hay filtraciones cuando llueve?
- ¿Debo hacer algo antes de una tormenta?

### 4.5 Diseno, instalacion y personalizacion
- ¿Se adapta a un patio pequeno o de forma irregular?
- ¿Incluye iluminacion LED integrada?
- ¿Puedo agregar mosquiteros o cortinas retractiles?
- ¿Tambien hacen cocinas exteriores y gazebos?
- ¿Se puede controlar con una app o control remoto?
- ¿Se ancla sobre pavers o necesito una losa de concreto? ¿Que tan profundas deben ser las zapatas?
- ¿Instalan pergolas compradas por internet o de otra marca (StruXure, PERGOLUX, etc.)?

### 4.6 Proceso y tiempos
- ¿Cuanto tarda todo el proceso, desde la cotizacion hasta la instalacion?
- ¿Como es el proceso de diseno (planos 2D, renders 3D)?
- ¿Cuantas rondas de revision incluye cada paquete?
- ¿Tengo que estar en casa durante la instalacion?

### 4.7 Garantia y confianza
- ¿Que garantia tienen los materiales y la instalacion?
- ¿Como se limpia y mantiene una pergola de aluminio?
- ¿Que pasa si no quedo satisfecho con el resultado?
- ¿Estan licenciados y asegurados? (numero de licencia DBPR visible)
- ¿Cuantos anos de experiencia / proyectos tienen?
- ¿Vale la pena la inversion? ¿Aumenta el valor de reventa de mi casa?

### 4.8 Area de servicio
- ¿En que ciudades trabajan?
- ¿Cubren Broward y Palm Beach ademas de Miami-Dade?

### 4.9 Tienda "Patio Shopping"
- ¿Ustedes instalan los productos (grills, accesorios) que venden en la tienda?
- ¿Tienen garantia los productos de la tienda?
- ¿Hacen envios o solo entrega/instalacion local?
- ¿Cobran impuesto de venta (sales tax)?

---

## 5. Temas de blog sugeridos

Priorizar los de mayor volumen de busqueda / mayor friccion de decision primero:

1. Cuanto cuesta una pergola de aluminio en Florida (guia de precios por tamano)
2. Pergola de madera vs. aluminio: cual conviene en el clima de Florida
3. Guia de permisos para pergolas por condado (Miami-Dade, Broward, Palm Beach) — enlazar a cada pagina de ciudad
4. Pergola vs. gazebo: diferencias y cual elegir
5. Pergolas resistentes a huracanes: que significa la certificacion de viento (mph)
6. Que es una pergola bioclimatica / louvered motorizada
7. Ideas de cocinas exteriores para patios en Miami
8. Como aumenta una pergola el valor de reventa de tu casa
9. Guia de mantenimiento de pergolas de aluminio en clima humedo
10. Pergolas solares: ahorro energetico + sombra en un solo proyecto
11. Como financiar la remodelacion de tu patio (Design Packages + financiamiento)
12. Transformaciones de patios pequenos en Miami (antes/despues)
13. Que preguntarle a un contratista de pergolas antes de contratar
14. Attached vs. freestanding: como elegir segun tu HOA y tu patio

---

## 6. Google Business Profile

- **Categoria principal**: usar la misma que la competencia mejor posicionada, "Carport and pergola builder" o "Patio enclosure supplier" (verificar cual describe mejor el servicio principal una vez definido).
- **Categorias secundarias**: Outdoor kitchen, Gazebo builder, Deck builder.
- **NAP identico** en la ficha, en la web y en todos los directorios de la seccion 7 — nunca usar direcciones distintas entre plataformas (error detectado en un competidor: Yelp vs. Facebook con direcciones diferentes).
- **Horario real**, igual al de la web.
- **Fotos**: minimo 15-20 de proyectos reales, nombres de archivo descriptivos antes de subir.
- **Posts** cada 1-2 semanas (proyectos terminados, promociones).
- **Preguntas y respuestas**: completar de antemano con las FAQ mas buscadas de la seccion 4.
- **Resenas**: pedir resena por WhatsApp/SMS apenas se termina cada instalacion; responder todas.

---

## 7. Directorios y citaciones (registro del negocio)

**Imprescindibles**: Google Business Profile, Bing Places for Business, Apple Business Connect, Yelp, Better Business Bureau (BBB, idealmente acreditado), Angi (antes HomeAdvisor), Houzz, Porch.

**Recomendados**: Camara de Comercio local, Thumbtack, Nextdoor (pagina de negocio), Facebook Business Page, BuildZoom, eLocal, DexKnows.

**Regla de oro**: copiar y pegar siempre el mismo nombre legal, misma direccion (mismo formato) y mismo telefono en cada uno.

---

## 8. Redes sociales

- **Instagram**: ya enlazada (@southfloridapatio) — publicar antes/despues de cada proyecto.
- **Facebook Business Page**: crear o confirmar que exista, con direccion y horario identicos al resto.
- **YouTube**: videos de instalacion y testimoniales.
- **Pinterest**: buen trafico para busquedas de inspiracion ("outdoor living ideas").
- **TikTok**: oportunidad de diferenciacion (solo un competidor del grupo, Pergola Plus Florida, lo usa activamente).
- Enlazar siempre el perfil real desde el sitio, nunca la home generica de la red social (error detectado y corregido en la version anterior de esta misma web).

---

## 9. Legal, licencias y registros (info a confirmar con el cliente)

- **Sunbiz**: nombre legal exacto, numero de documento, tipo de entidad (LLC/Corp), direccion registrada.
- **Licencia DBPR**: Specialty Structure Contractor o Aluminum/Screen Enclosures Specialty Contractor — mostrar el numero en el footer (genera confianza, como hace HL Posey Builders con su CBC#).
- **Business Tax Receipt** del condado/ciudad (antes "occupational license").
- **Seguro de responsabilidad civil y bond** — mostrar sello "Licensed & Insured".
- **Certificado de registro de impuesto sobre ventas** (Florida Dept. of Revenue, Form DR-11) — **obligatorio** porque `store.html` va a vender productos fisicos.
- **Politica de Privacidad y Terminos de Servicio** — obligatorios por los formularios, la tienda y el login de cliente.
- **Correo del negocio con dominio propio** (no Gmail/Yahoo genericos): contacto@ o info@ para cotizaciones, ventas@ para la tienda, soporte@ para el area de cliente, no-reply@ para notificaciones automaticas.

---

## 10. Checklist tecnico de lanzamiento

1. Sitemap.xml enviado a Google Search Console.
2. Verificar dominio final en Search Console y Google Analytics.
3. Redirecciones 301 desde las URLs de la web anterior (southfloridapatio.com) hacia sus equivalentes en el sitio nuevo, para no perder autoridad ya indexada.
4. No cambiar el NAP en Google Business Profile en el mismo momento del lanzamiento (puede disparar una revision manual y suspender la ficha); lanzar primero, actualizar datos de la ficha por separado unos dias despues si hace falta.
5. Actualizar el enlace de "sitio web" en cada directorio de la seccion 7 al dominio nuevo.
6. Revisar en Search Console que las paginas nuevas se indexen sin errores 404 masivos durante las primeras 4-6 semanas.
7. Confirmar HTTPS, favicon, Core Web Vitals (velocidad de carga, especialmente por el video del hero).

---

## 11. Resumen de la competencia (contexto rapido)

10 competidores analizados en Florida. Los tres aprendizajes mas importantes:

- **Google Business Profile pesa mas que la web en el paquete de mapas**: dos competidores (All Luxury Aluminum, Pergolas Insuladas) lideran o aparecen bien posicionados casi sin depender de su sitio, solo con categoria exacta, resenas 5 estrellas y ficha activa.
- **El SEO local programatico (una pagina por ciudad) es el patron dominante** entre los competidores con web fuerte: Miami Aluminum Pergola (~19 paginas), HL Posey Builders (~17) y Pergola Plus Florida (20+).
- **Los errores tecnicos bajan la confianza rapido**: enlaces de contacto rotos, redes sociales sin configurar, testimonios sin fuente verificable y contadores que no cargan son los fallos mas comunes detectados (incluida la version anterior de esta misma web) — evitarlos todos en el sitio nuevo es una ventaja competitiva inmediata.
