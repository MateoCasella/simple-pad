    const AUTOCORRECT_DICT = {
      // Existing core Spanish & English entries
      'tambien': 'también', 'despues': 'después', 'ademas': 'además',
      'codigo': 'código', 'codigos': 'códigos', 'numero': 'número', 'numeros': 'números',
      'pagina': 'página', 'paginas': 'páginas', 'rapido': 'rápido', 'rapida': 'rápida',
      'facil': 'fácil', 'dificil': 'difícil', 'informacion': 'información',
      'configuracion': 'configuración', 'aplicacion': 'aplicación', 'funcion': 'función',
      'version': 'versión', 'reunion': 'reunión',
      'tecnico': 'técnico', 'tecnica': 'técnica', 'grafico': 'gráfico', 'logica': 'lógica',
      'practica': 'práctica', 'analisis': 'análisis', 'sintesis': 'síntesis',
      'proximo': 'próximo', 'proxima': 'próxima', 'ultimo': 'último', 'ultima': 'última',
      'unico': 'único', 'unica': 'única', 'metodo': 'método', 'metodos': 'métodos',
      'modulo': 'módulo', 'modulos': 'módulos', 'titulo': 'título', 'titulos': 'títulos',
      'linea': 'línea', 'lineas': 'líneas', 'area': 'área', 'areas': 'áreas',
      'dia': 'día', 'dias': 'días', 'aqui': 'aquí', 'asi': 'así',
      'todavia': 'todavía', 'podria': 'podría', 'deberia': 'debería',
      'habia': 'había', 'tenia': 'tenía', 'seria': 'sería', 'estaria': 'estaría',
      'pestanias': 'pestañas', 'pestana': 'pestaña', 'compania': 'compañía',
      'boton': 'botón', 'opcion': 'opción', 'edicion': 'edición', 'busqueda': 'búsqueda',
      'estadistica': 'estadística', 'automatico': 'automático', 'automatica': 'automática',
      'basico': 'básico', 'basica': 'básica', 'publico': 'público', 'publica': 'pública',
      'valido': 'válido', 'invalido': 'inválido', 'estandar': 'estándar',
      'simbolo': 'símbolo', 'indice': 'índice',
      'minimo': 'mínimo', 'maximo': 'máximo', 'multiple': 'múltiple', 'multiples': 'múltiples',
      'qeu': 'que', 'porq': 'porque', 'exaustivo': 'exhaustivo', 'pizzara': 'pizarra',
      'remplazo': 'reemplazo', 'componete': 'componente', 'elminar': 'eliminar',
      'nesecito': 'necesito', 'grasias': 'gracias', 'porfavor': 'por favor',
      'teh': 'the', 'recieve': 'receive', 'seperate': 'separate', 'definately': 'definitely', 'writting': 'writing',

      // Adverbs, connectors, time/place & days
      'aca': 'acá', 'alla': 'allá', 'ahi': 'ahí', 'alli': 'allí',
      'atras': 'atrás', 'detras': 'detrás', 'jamas': 'jamás',
      'quizas': 'quizás', 'quiza': 'quizá', 'recien': 'recién',
      'algun': 'algún', 'ningun': 'ningún', 'segun': 'según', 'comun': 'común',
      'traves': 'través', 'demas': 'demás',
      'miercoles': 'miércoles', 'sabado': 'sábado', 'sabados': 'sábados',

      // Imperfects & conditionals
      'habias': 'habías', 'habian': 'habían', 'habiamos': 'habíamos',
      'habria': 'habría', 'habrias': 'habrías', 'habrian': 'habrían', 'habriamos': 'habríamos',
      'tenias': 'tenías', 'tenian': 'tenían', 'teniamos': 'teníamos',
      'tendria': 'tendría', 'tendrias': 'tendrías', 'tendrian': 'tendrían', 'tendriamos': 'tendríamos',
      'podia': 'podía', 'podias': 'podías', 'podian': 'podían', 'podiamos': 'podíamos',
      'podrias': 'podrías', 'podrian': 'podrían', 'podriamos': 'podríamos',
      'debia': 'debía', 'debias': 'debías', 'debian': 'debían', 'debiamos': 'debíamos',
      'deberias': 'deberías', 'deberian': 'deberían', 'deberiamos': 'deberíamos',
      'estarias': 'estarías', 'estarian': 'estarían', 'estariamos': 'estaríamos', 'estabamos': 'estábamos',
      'serian': 'serían', 'seriamos': 'seríamos', 'eramos': 'éramos', 'ibamos': 'íbamos',
      'queria': 'quería', 'querias': 'querías', 'querian': 'querían', 'queriamos': 'queríamos',
      'querria': 'querría', 'querrias': 'querrías', 'querrian': 'querrían', 'querriamos': 'querríamos',
      'sabian': 'sabían', 'sabiamos': 'sabíamos',
      'sabria': 'sabría', 'sabrias': 'sabrías', 'sabrian': 'sabrían', 'sabriamos': 'sabríamos',
      'haria': 'haría', 'harias': 'harías', 'harian': 'harían', 'hariamos': 'haríamos',
      'hacias': 'hacías', 'hacian': 'hacían', 'haciamos': 'hacíamos',
      'decia': 'decía', 'decias': 'decías', 'decian': 'decían', 'deciamos': 'decíamos',
      'diria': 'diría', 'dirias': 'dirías', 'dirian': 'dirían', 'diriamos': 'diríamos',
      'venian': 'venían', 'veniamos': 'veníamos',
      'vendria': 'vendría', 'vendrias': 'vendrías', 'vendrian': 'vendrían', 'vendriamos': 'vendríamos',
      'veia': 'veía', 'veias': 'veías', 'veian': 'veían', 'veiamos': 'veíamos',
      'daria': 'daría', 'darias': 'darías', 'darian': 'darían', 'dariamos': 'daríamos',
      'pondria': 'pondría', 'pondrian': 'pondrían', 'saldria': 'saldría', 'saldrian': 'saldrían',
      'gustaria': 'gustaría', 'gustarian': 'gustarían', 'faltaria': 'faltaría',
      'parecia': 'parecía', 'parecian': 'parecían', 'existia': 'existía', 'existian': 'existían',
      'seguia': 'seguía', 'seguian': 'seguían', 'pedia': 'pedía', 'pedian': 'pedían',
      'vivia': 'vivía', 'vivian': 'vivían', 'sentia': 'sentía', 'sentian': 'sentían',
      'conocia': 'conocía', 'conocian': 'conocían', 'creia': 'creía', 'creian': 'creían',
      'solia': 'solía', 'solian': 'solían',

      // Present están & futures
      'estan': 'están', 'estara': 'estará', 'estaran': 'estarán', 'seran': 'serán',
      'tendra': 'tendrá', 'tendran': 'tendrán', 'tendre': 'tendré', 'tendras': 'tendrás',
      'hara': 'hará', 'haran': 'harán', 'hare': 'haré', 'haras': 'harás',
      'podra': 'podrá', 'podran': 'podrán', 'podre': 'podré', 'podras': 'podrás',
      'debera': 'deberá', 'deberan': 'deberán', 'habra': 'habrá', 'habran': 'habrán',
      'dira': 'dirá', 'diran': 'dirán', 'dire': 'diré', 'daran': 'darán', 'dare': 'daré',
      'veran': 'verán', 'vere': 'veré',
      'vendra': 'vendrá', 'vendran': 'vendrán', 'vendre': 'vendré',
      'saldra': 'saldrá', 'saldran': 'saldrán', 'saldre': 'saldré',
      'pondra': 'pondrá', 'pondran': 'pondrán', 'pondre': 'pondré',
      'sabra': 'sabrá', 'sabran': 'sabrán', 'sabre': 'sabré',
      'querra': 'querrá', 'querran': 'querrán',
      'permitira': 'permitirá', 'permitiran': 'permitirán',
      'quedara': 'quedará', 'quedaran': 'quedarán',
      'mostrara': 'mostrará', 'mostraran': 'mostrarán',
      'seguira': 'seguirá', 'seguiran': 'seguirán',
      'existira': 'existirá', 'volvera': 'volverá', 'volveran': 'volverán',

      // Unambiguous -er/-ir preterites (-ió, -yó)
      'salio': 'salió', 'comio': 'comió', 'vivio': 'vivió', 'escribio': 'escribió',
      'recibio': 'recibió', 'volvio': 'volvió', 'pidio': 'pidió', 'abrio': 'abrió',
      'subio': 'subió', 'decidio': 'decidió', 'respondio': 'respondió', 'entendio': 'entendió',
      'aprendio': 'aprendió', 'perdio': 'perdió', 'ocurrio': 'ocurrió', 'permitio': 'permitió',
      'eligio': 'eligió', 'siguio': 'siguió', 'parecio': 'pareció', 'crecio': 'creció',
      'nacio': 'nació', 'murio': 'murió', 'conocio': 'conoció', 'aparecio': 'apareció',
      'desaparecio': 'desapareció', 'ofrecio': 'ofreció', 'cumplio': 'cumplió', 'definio': 'definió',
      'resolvio': 'resolvió', 'corrigio': 'corrigió', 'añadio': 'añadió', 'existio': 'existió',
      'insistio': 'insistió', 'consiguio': 'consiguió',
      'leyo': 'leyó', 'cayo': 'cayó', 'oyo': 'oyó',
      'construyo': 'construyó', 'incluyo': 'incluyó', 'destruyo': 'destruyó',
      'sustituyo': 'sustituyó', 'concluyo': 'concluyó', 'contribuyo': 'contribuyó', 'distribuyo': 'distribuyó',

      // Nouns in -sión, -ón & common -ción
      'sesion': 'sesión', 'conclusion': 'conclusión', 'conexion': 'conexión',
      'confusion': 'confusión', 'conversion': 'conversión', 'decision': 'decisión',
      'difusion': 'difusión', 'dimension': 'dimensión', 'discusion': 'discusión',
      'division': 'división', 'emision': 'emisión', 'exclusion': 'exclusión',
      'expansion': 'expansión', 'expresion': 'expresión', 'extension': 'extensión',
      'fusion': 'fusión', 'impresion': 'impresión', 'inclusion': 'inclusión',
      'inversion': 'inversión', 'mision': 'misión', 'ocasion': 'ocasión',
      'omision': 'omisión', 'opinion': 'opinión', 'pasion': 'pasión',
      'pension': 'pensión', 'posesion': 'posesión', 'precision': 'precisión',
      'presion': 'presión', 'profesion': 'profesión', 'progresion': 'progresión',
      'provision': 'provisión', 'recursion': 'recursión', 'reflexion': 'reflexión',
      'regresion': 'regresión', 'revision': 'revisión', 'sucesion': 'sucesión',
      'supervision': 'supervisión', 'suspension': 'suspensión', 'television': 'televisión',
      'tension': 'tensión', 'transmision': 'transmisión', 'union': 'unión',
      'vision': 'visión', 'gestion': 'gestión', 'cuestion': 'cuestión',
      'razon': 'razón', 'region': 'región', 'avion': 'avión', 'camion': 'camión',
      'corazon': 'corazón', 'raton': 'ratón', 'millon': 'millón', 'campeon': 'campeón',
      'rincon': 'rincón', 'cajon': 'cajón', 'salon': 'salón', 'balcon': 'balcón',
      'jabon': 'jabón', 'limon': 'limón', 'algodon': 'algodón', 'carbon': 'carbón',
      'carton': 'cartón', 'pantalon': 'pantalón', 'sillon': 'sillón', 'buzon': 'buzón',
      'pulmon': 'pulmón', 'leon': 'león',
      'accion': 'acción', 'solucion': 'solución', 'cancion': 'canción', 'seccion': 'sección',
      'direccion': 'dirección', 'correccion': 'corrección', 'atencion': 'atención',
      'descripcion': 'descripción', 'relacion': 'relación', 'condicion': 'condición',
      'posicion': 'posición', 'situacion': 'situación', 'operacion': 'operación',
      'creacion': 'creación', 'produccion': 'producción', 'educacion': 'educación',
      'comunicacion': 'comunicación', 'organizacion': 'organización',
      'investigacion': 'investigación', 'presentacion': 'presentación',
      'documentacion': 'documentación', 'programacion': 'programación',
      'implementacion': 'implementación', 'instalacion': 'instalación',
      'actualizacion': 'actualización', 'validacion': 'validación',
      'verificacion': 'verificación', 'notificacion': 'notificación',
      'modificacion': 'modificación', 'eliminacion': 'eliminación',
      'ubicacion': 'ubicación', 'seleccion': 'selección', 'coleccion': 'colección',
      'construccion': 'construcción', 'instruccion': 'instrucción',
      'introduccion': 'introducción', 'traduccion': 'traducción',
      'reduccion': 'reducción', 'proteccion': 'protección', 'reaccion': 'reacción',
      'redaccion': 'redacción', 'leccion': 'lección', 'fraccion': 'fracción',
      'ecuacion': 'ecuación', 'oracion': 'oración', 'estacion': 'estación',
      'habitacion': 'habitación', 'nacion': 'nación',

      // Esdrújulas, graves con tilde, hiatos & unambiguous ñ words
      'parrafo': 'párrafo', 'parrafos': 'párrafos',
      'mayuscula': 'mayúscula', 'mayusculas': 'mayúsculas',
      'minuscula': 'minúscula', 'minusculas': 'minúsculas',
      'caracter': 'carácter', 'subtitulo': 'subtítulo', 'subtitulos': 'subtítulos',
      'simbolos': 'símbolos', 'indices': 'índices',
      'parametro': 'parámetro', 'parametros': 'parámetros', 'estandares': 'estándares',
      'graficos': 'gráficos', 'grafica': 'gráfica', 'graficas': 'gráficas',
      'logico': 'lógico', 'logicos': 'lógicos', 'logicas': 'lógicas',
      'tecnicos': 'técnicos', 'tecnicas': 'técnicas',
      'basicos': 'básicos', 'basicas': 'básicas',
      'automaticos': 'automáticos', 'automaticas': 'automáticas',
      'dinamico': 'dinámico', 'dinamica': 'dinámica', 'dinamicos': 'dinámicos', 'dinamicas': 'dinámicas',
      'estatico': 'estático', 'estatica': 'estática', 'estaticos': 'estáticos', 'estaticas': 'estáticas',
      'sintetico': 'sintético', 'sintetica': 'sintética',
      'semantico': 'semántico', 'semantica': 'semántica',
      'jerarquico': 'jerárquico', 'jerarquica': 'jerárquica',
      'numerico': 'numérico', 'numerica': 'numérica', 'numericos': 'numéricos', 'numericas': 'numéricas',
      'alfabetico': 'alfabético', 'alfabetica': 'alfabética',
      'geometrico': 'geométrico', 'geometrica': 'geométrica',
      'simetrico': 'simétrico', 'simetrica': 'simétrica',
      'electrico': 'eléctrico', 'electrica': 'eléctrica', 'electricos': 'eléctricos', 'electricas': 'eléctricas',
      'electronico': 'electrónico', 'electronica': 'electrónica', 'electronicos': 'electrónicos', 'electronicas': 'electrónicas',
      'mecanico': 'mecánico', 'mecanica': 'mecánica',
      'quimico': 'químico', 'quimica': 'química', 'quimicos': 'químicos', 'quimicas': 'químicas',
      'fisico': 'físico', 'fisica': 'física', 'fisicos': 'físicos', 'fisicas': 'físicas',
      'matematico': 'matemático', 'matematica': 'matemática', 'matematicos': 'matemáticos', 'matematicas': 'matemáticas',
      'cientifico': 'científico', 'cientifica': 'científica', 'cientificos': 'científicos', 'cientificas': 'científicas',
      'estadistico': 'estadístico', 'estadisticos': 'estadísticos', 'estadisticas': 'estadísticas',
      'historico': 'histórico', 'historica': 'histórica', 'historicos': 'históricos', 'historicas': 'históricas',
      'economico': 'económico', 'economica': 'económica', 'economicos': 'económicos', 'economicas': 'económicas',
      'politico': 'político', 'politica': 'política', 'politicos': 'políticos', 'politicas': 'políticas',
      'academico': 'académico', 'academica': 'académica', 'academicos': 'académicos', 'academicas': 'académicas',
      'clasico': 'clásico', 'clasica': 'clásica', 'clasicos': 'clásicos', 'clasicas': 'clásicas',
      'tipico': 'típico', 'tipica': 'típica', 'tipicos': 'típicos', 'tipicas': 'típicas',
      'unicos': 'únicos', 'unicas': 'únicas', 'ultimos': 'últimos', 'ultimas': 'últimas',
      'proximos': 'próximos', 'proximas': 'próximas',
      'minima': 'mínima', 'minimos': 'mínimos', 'minimas': 'mínimas',
      'maxima': 'máxima', 'maximos': 'máximos', 'maximas': 'máximas',
      'optimo': 'óptimo', 'optima': 'óptima', 'optimos': 'óptimos', 'optimas': 'óptimas',
      'rapidos': 'rápidos', 'rapidas': 'rápidas',
      'invalida': 'inválida', 'invalidos': 'inválidos', 'invalidas': 'inválidas',
      'validos': 'válidos', 'validas': 'válidas',
      'publicos': 'públicos', 'practicos': 'prácticos', 'especificos': 'específicos',
      'faciles': 'fáciles', 'dificiles': 'difíciles',
      'util': 'útil', 'utiles': 'útiles', 'inutil': 'inútil', 'inutiles': 'inútiles',
      'agil': 'ágil', 'agiles': 'ágiles', 'fragil': 'frágil', 'fragiles': 'frágiles',
      'debil': 'débil', 'debiles': 'débiles', 'habil': 'hábil', 'habiles': 'hábiles',
      'movil': 'móvil', 'moviles': 'móviles', 'portatil': 'portátil', 'portatiles': 'portátiles',
      'versatil': 'versátil', 'versatiles': 'versátiles', 'fertil': 'fértil',
      'arbol': 'árbol', 'arboles': 'árboles', 'lapiz': 'lápiz', 'lapices': 'lápices',
      'azucar': 'azúcar', 'album': 'álbum', 'lider': 'líder', 'lideres': 'líderes',
      'cancer': 'cáncer', 'tunel': 'túnel', 'cesped': 'césped', 'huesped': 'huésped',
      'carcel': 'cárcel', 'angel': 'ángel', 'angeles': 'ángeles', 'futbol': 'fútbol',
      'dolar': 'dólar', 'dolares': 'dólares',
      'examenes': 'exámenes', 'resumenes': 'resúmenes', 'imagenes': 'imágenes',
      'origenes': 'orígenes', 'margenes': 'márgenes', 'ordenes': 'órdenes',
      'jovenes': 'jóvenes', 'volumenes': 'volúmenes', 'regimen': 'régimen', 'regimenes': 'regímenes',
      'guia': 'guía', 'guias': 'guías', 'via': 'vía', 'vias': 'vías', 'rio': 'río', 'rios': 'ríos',
      'frio': 'frío', 'fria': 'fría', 'frios': 'fríos', 'frias': 'frías',
      'vacio': 'vacío', 'vacia': 'vacía', 'vacios': 'vacíos', 'vacias': 'vacías',
      'envio': 'envío', 'envios': 'envíos', 'desvio': 'desvío', 'desvios': 'desvíos',
      'desafio': 'desafío', 'desafios': 'desafíos', 'pais': 'país', 'paises': 'países',
      'raiz': 'raíz', 'raices': 'raíces', 'maiz': 'maíz', 'baul': 'baúl',
      'oido': 'oído', 'oidos': 'oídos', 'caida': 'caída', 'caidas': 'caídas',
      'leido': 'leído', 'leida': 'leída', 'traido': 'traído', 'traida': 'traída',
      'creido': 'creído', 'reir': 'reír', 'oir': 'oír',
      'teoria': 'teoría', 'teorias': 'teorías', 'energia': 'energía', 'energias': 'energías',
      'categoria': 'categoría', 'categorias': 'categorías',
      'mayoria': 'mayoría', 'mayorias': 'mayorías', 'minoria': 'minoría', 'minorias': 'minorías',
      'bateria': 'batería', 'baterias': 'baterías', 'galeria': 'galería', 'galerias': 'galerías',
      'libreria': 'librería', 'librerias': 'librerías', 'papeleria': 'papelería', 'ingenieria': 'ingeniería',
      'tecnologia': 'tecnología', 'tecnologias': 'tecnologías',
      'metodologia': 'metodología', 'metodologias': 'metodologías',
      'biologia': 'biología', 'psicologia': 'psicología', 'filosofia': 'filosofía',
      'geografia': 'geografía', 'ortografia': 'ortografía', 'tipografia': 'tipografía',
      'fotografia': 'fotografía', 'fotografias': 'fotografías',
      'biografia': 'biografía', 'bibliografia': 'bibliografía',
      'economia': 'economía', 'autonomia': 'autonomía', 'anatomia': 'anatomía', 'astronomia': 'astronomía',
      'garantia': 'garantía', 'garantias': 'garantías', 'companias': 'compañías',
      'policia': 'policía', 'policias': 'policías', 'mercancia': 'mercancía', 'mercancias': 'mercancías',
      'cercania': 'cercanía', 'sabiduria': 'sabiduría', 'alegria': 'alegría', 'fantasia': 'fantasía',
      'poesia': 'poesía', 'melodia': 'melodía', 'armonia': 'armonía', 'ironia': 'ironía',
      'empatia': 'empatía', 'simpatia': 'simpatía',
      'telefono': 'teléfono', 'telefonos': 'teléfonos', 'microfono': 'micrófono', 'microfonos': 'micrófonos',
      'musica': 'música', 'pelicula': 'película', 'peliculas': 'películas',
      'articulo': 'artículo', 'articulos': 'artículos', 'vehiculo': 'vehículo', 'vehiculos': 'vehículos',
      'obstaculo': 'obstáculo', 'obstaculos': 'obstáculos', 'espectaculo': 'espectáculo', 'espectaculos': 'espectáculos',
      'vinculo': 'vínculo', 'vinculos': 'vínculos', 'circulo': 'círculo', 'circulos': 'círculos',
      'triangulo': 'triángulo', 'triangulos': 'triángulos', 'rectangulo': 'rectángulo', 'rectangulos': 'rectángulos',
      'angulo': 'ángulo', 'angulos': 'ángulos', 'calculos': 'cálculos',
      'capitulo': 'capítulo', 'capitulos': 'capítulos', 'proposito': 'propósito', 'propositos': 'propósitos',
      'depositos': 'depósitos', 'habitos': 'hábitos', 'exito': 'éxito', 'exitos': 'éxitos',
      'credito': 'crédito', 'creditos': 'créditos', 'debito': 'débito', 'debitos': 'débitos',
      'trafico': 'tráfico', 'catalogos': 'catálogos', 'dialogo': 'diálogo', 'dialogos': 'diálogos',
      'hipotesis': 'hipótesis', 'parentesis': 'paréntesis', 'enfasis': 'énfasis', 'busquedas': 'búsquedas',
      'camara': 'cámara', 'camaras': 'cámaras', 'lampara': 'lámpara', 'lamparas': 'lámparas',
      'maquina': 'máquina', 'maquinas': 'máquinas', 'lagrima': 'lágrima', 'lagrimas': 'lágrimas',
      'platano': 'plátano', 'platanos': 'plátanos', 'oceano': 'océano', 'oceanos': 'océanos',
      'oxigeno': 'oxígeno', 'hidrogeno': 'hidrógeno', 'nitrogeno': 'nitrógeno',
      'atomo': 'átomo', 'atomos': 'átomos', 'molecula': 'molécula', 'moleculas': 'moléculas',
      'celula': 'célula', 'celulas': 'células', 'organo': 'órgano', 'organos': 'órganos',
      'musculo': 'músculo', 'musculos': 'músculos', 'estomago': 'estómago', 'higado': 'hígado',
      'menu': 'menú', 'menus': 'menús', 'cafe': 'café', 'cafes': 'cafés', 'sofa': 'sofá',
      'interes': 'interés', 'ingles': 'inglés', 'frances': 'francés', 'portugues': 'portugués',
      'japones': 'japonés', 'aleman': 'alemán', 'catalan': 'catalán',
      'pestanas': 'pestañas', 'pestania': 'pestaña', 'espanol': 'español', 'espanola': 'española',
      'tamano': 'tamaño', 'tamanos': 'tamaños', 'diseno': 'diseño', 'disenos': 'diseños',
      'contrasena': 'contraseña', 'contrasenas': 'contraseñas',
      'pequeno': 'pequeño', 'pequena': 'pequeña', 'pequenos': 'pequeños', 'pequenas': 'pequeñas',
      'senal': 'señal', 'senales': 'señales', 'senalar': 'señalar', 'manana': 'mañana',
      'otono': 'otoño', 'sueno': 'sueño', 'suenos': 'sueños', 'dueno': 'dueño', 'duena': 'dueña',
      'ensenanza': 'enseñanza', 'companero': 'compañero', 'companera': 'compañera',
      'companeros': 'compañeros', 'cumpleanos': 'cumpleaños', 'desempeno': 'desempeño'
    };

    const SPANISH_CION_EXCLUSIONS = new Set(['scion', 'suspicion', 'coercion']);
    const SPANISH_INTERROGATIVES = {
      que: 'qué', como: 'cómo', cuando: 'cuándo', donde: 'dónde', adonde: 'adónde',
      cual: 'cuál', cuales: 'cuáles', quien: 'quién', quienes: 'quiénes',
      cuanto: 'cuánto', cuanta: 'cuánta', cuantos: 'cuántos', cuantas: 'cuántas'
    };
    const SPANISH_EXCLAMATIVES = {
      que: 'qué', como: 'cómo', quien: 'quién',
      cuanto: 'cuánto', cuanta: 'cuánta', cuantos: 'cuántos', cuantas: 'cuántas'
    };

    function preserveWordCase(original, replacement) {
      if (original === original.toUpperCase() && original !== original.toLowerCase()) {
        return replacement.toUpperCase();
      }
      if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
        return replacement[0].toUpperCase() + replacement.slice(1);
      }
      return replacement;
    }

    const ambiguousSpanishWords = new Set([
      'practica', 'seria', 'publico', 'publica', 'valido',
      'rio', 'rios', 'ingles', 'titulo', 'invalida', 'dialogo',
      'hablo', 'sabia', 'hacia', 'esta', 'estas'
    ]);
    const englishCorrections = new Set(['teh', 'recieve', 'seperate', 'definately', 'writting']);

    function isSpellingProseNode(node, editor) {
      if (!node || !editor || !editor.contains(node)) return false;
      const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      if (!el || el.closest('a, pre, code, .code-widget, .math-widget')) return false;
      const editableHost = el.closest('[contenteditable]');
      if (editableHost) {
        return editableHost.getAttribute('contenteditable') === 'true';
      }
      return true;
    }

    function syncSpellEditedHostState(node) {
      const el = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      const tbl = el?.closest?.('.table-widget');
      if (tbl && typeof saveTableStateFromDOM === 'function') {
        saveTableStateFromDOM(tbl);
        return;
      }
      const diagText = el?.closest?.('.diagram-shape-text');
      if (diagText) {
        if (appState.activeShapeContext?.textEl === diagText && typeof persistShapeTextIfActive === 'function') {
          persistShapeTextIfActive();
          return;
        }
        const shapeEl = diagText.closest('.diagram-shape');
        const diagWidget = shapeEl?.closest('.diagram-widget');
        const shapeId = shapeEl?.getAttribute('data-shape-id');
        if (diagWidget && shapeId && typeof parseDiagramState === 'function' && typeof saveDiagramState === 'function') {
          const st = parseDiagramState(diagWidget);
          const targetShape = (st.shapes || []).find(s => s.id === shapeId);
          if (targetShape) {
            targetShape.html = typeof sanitizeRichHtml === 'function' ? sanitizeRichHtml(diagText.innerHTML, 'shape') : diagText.innerHTML;
            targetShape.text = diagText.innerText || '';
            saveDiagramState(diagWidget, st);
          }
        }
      }
    }

    function tryAutocorrectAtCaret(editor, node, scanEndOffset, caretOffset) {
      if (!node || node.nodeType !== Node.TEXT_NODE || !isSpellingProseNode(node, editor)) return false;
      const match = node.data.slice(0, scanEndOffset).match(/(\p{L}[\p{L}\p{M}]*(?:[-'’][\p{L}\p{M}]+)*)([.,;:!?)”"»\]}’'—–…]*)$/u);
      if (!match) return false;
      const rawWord = match[1];
      const start = scanEndOffset - match[2].length - rawWord.length;
      let matched = false;
      let matchedStart = -1;
      let matchedEnd = -1;
      let matchedLineText = '';
      spellingTokens(editor, (word, first, last, tokenStart, tokenEnd, lineText) => {
        if (word === rawWord && first.node === node && last.node === node &&
            first.offset + tokenStart - first.start === start) {
          matched = true;
          matchedStart = tokenStart;
          matchedEnd = tokenEnd;
          matchedLineText = lineText;
          return true;
        }
        return false;
      }, { liveCaret: true });
      if (!matched) return false;
      const fixed = suggestedSpelling(rawWord, { lineText: matchedLineText, start: matchedStart, end: matchedEnd, tab: getTabForSpellingEditor(editor) });
      if (!fixed || fixed === rawWord) return false;
      const tab = getActiveTab();
      if (!tab) return false;
      const sel = window.getSelection();
      flushPendingHistory(tab.id);
      recordHistorySnapshotNow(tab.id, editor.innerHTML);
      node.replaceData(start, rawWord.length, fixed);
      if (sel) sel.collapse(node, caretOffset + fixed.length - rawWord.length);
      syncSpellEditedHostState(node);
      tab.html = editor.innerHTML;
      recordHistorySnapshotNow(tab.id, editor.innerHTML);
      return true;
    }

    function runAutocorrectOnWordBoundary(event) {
      if (appState.spellingMode !== 'correct' || event.isComposing || cmdPaletteState.open) return;
      if (event.inputType !== 'insertText') return;
      const data = event.data || '';
      const isSpace = /^[\s\u00A0]$/u.test(data);
      const isClosingPunct = /^[,;!?)\]\}”»—]$/u.test(data);
      if (!isSpace && !isClosingPunct) return;
      const editor = getActiveEditor();
      if (!editor) return;
      const validTarget = event.target === editor ||
        (event.target?.matches?.('td[contenteditable], th[contenteditable], .diagram-shape-text') && editor.contains(event.target));
      if (!validTarget) return;
      const sel = window.getSelection();
      if (!sel || !sel.isCollapsed || !sel.rangeCount) return;
      tryAutocorrectAtCaret(
        editor,
        sel.anchorNode,
        isSpace ? sel.anchorOffset - data.length : sel.anchorOffset,
        sel.anchorOffset
      );
    }

    function runAutocorrectBeforeLineBreak(event) {
      if (appState.spellingMode !== 'correct' || event.isComposing || cmdPaletteState.open) return;
      if (typeof wordAcState !== 'undefined' && wordAcState.open) return;
      if (event.inputType !== 'insertParagraph' && event.inputType !== 'insertLineBreak') return;
      const editor = getActiveEditor();
      if (!editor) return;
      const validTarget = event.target === editor ||
        (event.target?.matches?.('td[contenteditable], th[contenteditable], .diagram-shape-text') && editor.contains(event.target));
      if (!validTarget) return;
      const sel = window.getSelection();
      if (!sel || !sel.isCollapsed || !sel.rangeCount) return;
      tryAutocorrectAtCaret(editor, sel.anchorNode, sel.anchorOffset, sel.anchorOffset);
    }

    function runAutocorrectBeforeNavigationKey(event) {
      if (appState.spellingMode !== 'correct' || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (cmdPaletteState.open) return;
      if (typeof wordAcState !== 'undefined' && wordAcState.open) return;
      if (typeof sciAcState !== 'undefined' && sciAcState.open) return;
      const editor = getActiveEditor();
      if (!editor) return;
      if (event.target?.closest?.('.code-input-layer, .math-input-layer')) return;
      const isEnterInEditor = event.key === 'Enter' && editor.contains(event.target);
      const isTabInTableCell = event.key === 'Tab' && Boolean(event.target?.closest?.('td[contenteditable], th[contenteditable]')) && editor.contains(event.target);
      if (!isEnterInEditor && !isTabInTableCell) return;
      const sel = window.getSelection();
      if (!sel || !sel.isCollapsed || !sel.rangeCount) return;
      tryAutocorrectAtCaret(editor, sel.anchorNode, sel.anchorOffset, sel.anchorOffset);
    }

    document.addEventListener('input', runAutocorrectOnWordBoundary, true);
    document.addEventListener('beforeinput', runAutocorrectBeforeLineBreak, true);
    document.addEventListener('keydown', runAutocorrectBeforeNavigationKey, true);

    const spellingLabels = {
      es: { title: 'Autocorrector ortográfico', mode: 'Modo', off: 'Desactivado', suggest: 'Solo sugerir', correct: 'Corregir al escribir', dictionary: 'Mi diccionario', add: 'Agregar', remove: 'Quitar', close: 'Cerrar', addWord: 'Agregar a mi diccionario', ignoreInNote: 'Ignorar en esta nota', showUnderlines: 'Mostrar subrayados de corrección', ignoredInNoteTitle: 'Ignoradas en esta nota', invalid: 'Escribí una palabra.', added: 'Palabra agregada.', exists: 'La palabra ya está en tu diccionario.' },
      en: { title: 'Spellcheck & autocorrect', mode: 'Mode', off: 'Off', suggest: 'Suggest only', correct: 'Correct as I type', dictionary: 'My dictionary', add: 'Add', remove: 'Remove', close: 'Close', addWord: 'Add to my dictionary', ignoreInNote: 'Ignore in this note', showUnderlines: 'Show spelling underlines', ignoredInNoteTitle: 'Ignored in this note', invalid: 'Enter one word.', added: 'Word added.', exists: 'This word is already in your dictionary.' }
    };

    function getTabForSpellingEditor(editor) {
      return appState.tabs.find(t => t.id === editor?.dataset?.tabId) || getActiveTab();
    }

    function isWordIgnoredInTab(word, tab = getActiveTab()) {
      const normalized = normalizePersonalWord(word);
      if (!normalized || !tab || !Array.isArray(tab.ignoredWords)) return false;
      return tab.ignoredWords.includes(normalized);
    }

    function ignoreWordInTab(input, tab = getActiveTab()) {
      const word = normalizePersonalWord(input);
      if (!word || !tab) return 'invalid';
      if (Array.isArray(tab.ignoredWords) && tab.ignoredWords.includes(word)) return 'exists';
      tab.ignoredWords = [...(Array.isArray(tab.ignoredWords) ? tab.ignoredWords : []), word].sort();
      refreshSpellingPreferences();
      saveTabsToStorage();
      return 'ignored';
    }

    function unignoreWordInTab(input, tab = getActiveTab()) {
      const word = normalizePersonalWord(input);
      if (!word || !tab || !Array.isArray(tab.ignoredWords)) return;
      const next = tab.ignoredWords.filter(w => w !== word);
      if (next.length) tab.ignoredWords = next;
      else delete tab.ignoredWords;
      refreshSpellingPreferences();
      saveTabsToStorage();
    }

    function setSpellingUnderlines(show) {
      appState.showSpellingUnderlines = show !== false;
      refreshSpellingPreferences();
      saveTabsToStorage();
    }

    function toggleSpellingUnderlines() {
      setSpellingUnderlines(appState.showSpellingUnderlines === false);
    }

    function normalizePersonalWord(value) {
      if (typeof value !== 'string') return '';
      const word = value.trim().normalize('NFC').toLowerCase();
      return word.length <= 80 && /^\p{L}[\p{L}\p{M}]*(?:[-'’][\p{L}\p{M}]+)*$/u.test(word) ? word : '';
    }

    function suggestedSpelling(word, { allowAllCaps = false, lineText = '', start = -1, end = -1, tab = null } = {}) {
      if (typeof word !== 'string' || !word) return '';
      const norm = word.normalize('NFC');
      const low = norm.toLowerCase();
      const isAllCaps = norm.length > 1 && norm === norm.toUpperCase() && norm !== norm.toLowerCase();
      if (norm !== low && norm !== low[0]?.toUpperCase() + low.slice(1) && !(allowAllCaps && isAllCaps)) return '';
      if (appState.personalDictionary?.includes(low)) return '';
      if (tab && Array.isArray(tab.ignoredWords) && tab.ignoredWords.includes(low)) return '';
      if (Object.hasOwn(AUTOCORRECT_DICT, low) && !ambiguousSpanishWords.has(low)) {
        if (appState.lang === 'en' && !englishCorrections.has(low)) return '';
        return preserveWordCase(norm, AUTOCORRECT_DICT[low]);
      }
      if (appState.lang !== 'en') {
        if (!SPANISH_CION_EXCLUSIONS.has(low) && !/[áéíóú]/.test(low) && /^[a-zñ]{2,}(?:acion|icion|ucion|ccion|pcion|ncion|rcion)$/u.test(low)) {
          return preserveWordCase(norm, low.slice(0, -4) + 'ción');
        }
        if (lineText && start >= 0) {
          const before = lineText.slice(0, start);
          const after = lineText.slice(end >= 0 ? end : start + norm.length);
          if (Object.hasOwn(SPANISH_INTERROGATIVES, low) && /¿\s*(?:(?:por|para|de|a|en|con|sin|sobre|hasta|desde|hacia)\s+)?$/iu.test(before)) {
            return preserveWordCase(norm, SPANISH_INTERROGATIVES[low]);
          }
          if (Object.hasOwn(SPANISH_EXCLAMATIVES, low) && /¡\s*$/u.test(before)) {
            return preserveWordCase(norm, SPANISH_EXCLAMATIVES[low]);
          }
          if (low === 'estas' || low === 'esta') {
            if (low === 'estas') {
              const afterVerbEstas = /^\s*(?:$|[?!.,;)]|(?:hoy|ahora|ah[ií]|aqu[ií]|ac[aá]|all[aá]|bien|mal|mejor|peor|seguro|segura|listo|lista|disponible|ocupado|ocupada|trabajando|haciendo)\b)/iu.test(after);
              if (/¿\s*(?:c[oó]mo|d[oó]nde)\s+$/iu.test(before) && afterVerbEstas) {
                return preserveWordCase(norm, 'estás');
              }
            } else {
              const afterVerbEsta = /^\s*(?:$|[?!.,;)]|(?:el|la|los|las|un|una|mi|tu|su|nuestro|nuestra|este|ese|esa|todo|toda|alguien|algo|nadie|bien|mal|mejor|peor|aqu[ií]|ah[ií]|ac[aá]|all[aá]|listo|lista|abierto|abierta|cerrado|cerrada|disponible|activo|activa|en|con|sin|por|para|sobre|bajo|entre)\b)/iu.test(after);
              if (/¿\s*(?:c[oó]mo|d[oó]nde|qui[eé]n)\s+$/iu.test(before) && afterVerbEsta) {
                return preserveWordCase(norm, 'está');
              }
            }
          }
        }
      }
      return '';
    }

    function setSpellingMode(mode) {
      if (!['off','suggest','correct'].includes(mode)) return;
      appState.spellingMode = mode;
      appState.autocorrect = mode === 'correct';
      refreshSpellingPreferences();
      saveTabsToStorage();
    }

    function addPersonalWord(input) {
      const word = normalizePersonalWord(input);
      if (!word) return 'invalid';
      if (appState.personalDictionary?.includes(word)) return 'exists';
      appState.personalDictionary = [...(appState.personalDictionary || []), word].sort();
      refreshSpellingPreferences();
      saveTabsToStorage();
      return 'added';
    }

    function addSpellingInputWord() {
      const input = document.getElementById('personalWordInput');
      const result = addPersonalWord(input.value);
      document.getElementById('spellingFeedback').textContent = spellingLabels[appState.lang][result];
      if (result === 'added') input.value = '';
      input.focus();
    }

    function renderSpellingSettings() {
      const panel = document.getElementById('spellingSettings');
      const labels = spellingLabels[appState.lang];
      panel.querySelector('#spellingTitle').textContent = labels.title;
      panel.querySelector('label[for="spellingMode"]').textContent = labels.mode;
      panel.querySelector('label[for="personalWordInput"]').textContent = labels.dictionary;
      panel.querySelector('#addPersonalWord').textContent = labels.add;
      panel.querySelector('#spellingClose').textContent = labels.close;
      const ulToggle = panel.querySelector('#spellingUnderlinesToggle');
      if (ulToggle) ulToggle.checked = appState.showSpellingUnderlines !== false;
      const ulLabel = panel.querySelector('#spellingUnderlinesLabel');
      if (ulLabel) ulLabel.textContent = labels.showUnderlines;
      const select = panel.querySelector('select');
      for (const option of select.options) option.textContent = labels[option.value];
      select.value = appState.spellingMode;
      const list = panel.querySelector('#personalWordList');
      const dictFlip = window.spMotion
        ? window.spMotion.captureListFlip(list, 'li[data-word]', 'data-word')
        : null;
      list.replaceChildren();
      for (const word of appState.personalDictionary || []) {
        const row = document.createElement('li');
        row.dataset.word = word;
        row.className = 'flex items-center justify-between gap-2 py-1 px-2 rounded hover:bg-slate-100 dark:hover:bg-zinc-800/80 font-mono text-xs';
        row.append(document.createTextNode(word));
        const button = document.createElement('button');
        button.textContent = labels.remove;
        button.className = 'px-2 py-0.5 rounded border border-slate-300 dark:border-zinc-700 text-[11px] font-sans text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 transition';
        button.setAttribute('aria-label', labels.remove + ' ' + word);
        button.onclick = () => {
          appState.personalDictionary = appState.personalDictionary.filter(w => w !== word);
          refreshSpellingPreferences();
          saveTabsToStorage();
        };
        row.append(button);
        list.append(row);
      }
      if (dictFlip && window.spMotion) {
        window.spMotion.playListFlip(dictFlip, list, 'li[data-word]', 'data-word', { allowInitialInsert: true, enterY: -4 });
      }
      const ignoredSection = panel.querySelector('#noteIgnoredWordsSection');
      const ignoredTitle = panel.querySelector('#noteIgnoredWordsTitle');
      const ignoredList = panel.querySelector('#noteIgnoredWordList');
      const activeTab = getActiveTab();
      const ignoredWords = Array.isArray(activeTab?.ignoredWords) ? activeTab.ignoredWords : [];
      if (ignoredTitle) ignoredTitle.textContent = labels.ignoredInNoteTitle;
      if (ignoredList) {
        const ignoredFlip = window.spMotion
          ? window.spMotion.captureListFlip(ignoredList, 'li[data-word]', 'data-word')
          : null;
        ignoredList.replaceChildren();
        for (const word of ignoredWords) {
          const row = document.createElement('li');
          row.dataset.word = word;
          row.className = 'flex items-center justify-between gap-2 py-1 px-2 rounded hover:bg-slate-100 dark:hover:bg-zinc-800/80 font-mono text-xs';
          row.append(document.createTextNode(word));
          const button = document.createElement('button');
          button.textContent = labels.remove;
          button.className = 'px-2 py-0.5 rounded border border-slate-300 dark:border-zinc-700 text-[11px] font-sans text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 transition';
          button.setAttribute('aria-label', labels.remove + ' ' + word);
          button.onclick = () => unignoreWordInTab(word, activeTab);
          row.append(button);
          ignoredList.append(row);
        }
        if (ignoredFlip && window.spMotion) {
          window.spMotion.playListFlip(ignoredFlip, ignoredList, 'li[data-word]', 'data-word', { allowInitialInsert: true, enterY: -4 });
        }
      }
      if (ignoredSection) ignoredSection.classList.toggle('hidden', ignoredWords.length === 0);
    }

    function openSpellingSettings() {
      const selected = getSelection()?.toString() || '';
      renderSpellingSettings();
      document.getElementById('personalWordInput').value = normalizePersonalWord(selected) ? selected : '';
      document.getElementById('spellingFeedback').textContent = '';
      document.getElementById('spellingSettings').showModal();
    }

    let previousNativeSpelling = '';
    function shouldUseNativeSpellcheck() {
      return appState.spellingMode !== 'off' && appState.showSpellingUnderlines !== false && (!!window.simplePadDesktop?.isDesktop || !window.CSS?.highlights);
    }

    function refreshSpellingPreferences() {
      const useBrowser = shouldUseNativeSpellcheck();
      const menuCheck = document.getElementById('menuCheckSpellingUnderlines');
      if (menuCheck) menuCheck.textContent = appState.showSpellingUnderlines !== false ? '✓' : '';
      for (const editor of document.querySelectorAll('#liveSheetEditor, #splitSheetEditor')) {
        // Browser dictionaries cannot accept app-local exclusions. The offline checker
        // owns browser markings, while desktop also supports the system dictionaries.
        editor.spellcheck = useBrowser;
        editor.querySelectorAll('th[contenteditable], td[contenteditable], .diagram-shape-text[contenteditable]').forEach(cell => {
          cell.spellcheck = useBrowser;
        });
      }
      const globalWords = [...new Set(appState.personalDictionary || [])].sort();
      const config = { language: appState.lang, mode: appState.spellingMode, underlines: appState.showSpellingUnderlines !== false, words: globalWords };
      const signature = JSON.stringify(config);
      if (window.simplePadDesktop?.configureSpelling && previousNativeSpelling !== signature) {
        previousNativeSpelling = signature;
        window.simplePadDesktop.configureSpelling(config);
      }
      if (document.getElementById('spellingSettings').open) renderSpellingSettings();
      scheduleSpellingHighlights();
    }

    function isSpellingCodeLine(text) {
      const line = text.trim();
      if (/^(?:git\s+switch|python(?:3(?:\.\d+)?)?\s+-m)\s+\S/.test(line)) return true;
      if (/^(?:if|else\s+if|for|while|switch|catch)\s*\(/u.test(line)) return true;
      if (/^(?:async\s+)?(?:def|function|class|const|let|var)\s+[\p{L}_$][\w$]*\s*(?:$|[({=:[,<]|extends\b)/u.test(line)) return true;
      if (/^(?:import\s+[\w.*{]+|from\s+[\w.]+\s+import\b|return\s+[\w$.]+(?:[;(]|$))/.test(line)) return true;
      return /^(?:select\s+(?:distinct\s+)?(?:\*|[\w$.]+)(?:$|\s*,|\s+from\b|\s+as\b|\()|insert\s+into\b|delete\s+from\b|update\s+[\w.]+\s+set\b)/i.test(line);
    }

    function spellingTokens(editor, visit, options = {}) {
      const title = appState.tabs.find(tab => tab.id === editor.dataset.tabId)?.title || '';
      if (/\.(?:js|jsx|mjs|cjs|ts|tsx|py|c|cpp|h|java|cs|go|rs|sql|json|ya?ml|css|html|sh)$/i.test(title)) return;
      let fence = null;
      for (const line of collectSearchLines(editor)) {
        // Mounted widgets have their own editors; their text cannot open or close a Markdown fence.
        if (!line.segments.some(part => isSpellingProseNode(part.node, editor))) continue;
        const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line.text);
        if (fence) {
          if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
          continue;
        }
        if (marker && (marker[1][0] !== '`' || !marker[2].includes('`'))) {
          fence = marker[1];
          continue;
        }
        if (isSpellingCodeLine(line.text)) continue;
        let inlineDelimiter = 0;
        let segmentIndex = 0;
        const tokens = Array.from(line.text.matchAll(/\S+/gu));
        const hasClosingRunAfter = (fromTokIdx, len) => {
          for (let j = fromTokIdx + 1; j < tokens.length; j++) {
            const runs = tokens[j][0].match(/`+/g);
            if (runs && runs.some(r => r.length === len)) return true;
          }
          return false;
        };
        for (let tokIdx = 0; tokIdx < tokens.length; tokIdx++) {
          const token = tokens[tokIdx];
          const delimiters = token[0].match(/`+/g);
          if (delimiters) {
            for (let di = 0; di < delimiters.length; di++) {
              const run = delimiters[di];
              if (!inlineDelimiter) {
                const closesInSameToken = delimiters.slice(di + 1).some(r => r.length === run.length);
                const liveOpenToken = Boolean(options.liveCaret && /^`+\S/.test(token[0]) && (run.length >= 2 || tokIdx >= tokens.length - 2));
                if (closesInSameToken || hasClosingRunAfter(tokIdx, run.length) || liveOpenToken) {
                  inlineDelimiter = run.length;
                }
              } else if (inlineDelimiter === run.length) {
                inlineDelimiter = 0;
              }
            }
            continue;
          }
          if (inlineDelimiter) continue;
          const parts = token[0].match(/^([¿¡(“"«\[{‘'—–]*)(\p{L}[\p{L}\p{M}]*(?:[-'’][\p{L}\p{M}]+)*)([.,;:!?)”"»\]}’'—–…]*)$/u);
          if (!parts) continue;
          const word = parts[2], start = token.index + parts[1].length, end = start + word.length;
          while (segmentIndex < line.segments.length && line.segments[segmentIndex].end <= start) segmentIndex++;
          const first = line.segments[segmentIndex];
          let lastIndex = segmentIndex;
          while (lastIndex < line.segments.length && line.segments[lastIndex].end < end) lastIndex++;
          const last = line.segments[lastIndex];
          if (!first || !last || !isSpellingProseNode(first.node, editor)) continue;
          if (visit(word, first, last, start, end, line.text)) return;
        }
      }
    }

    function spellingRange(first, last, start, end) {
      const range = document.createRange();
      range.setStart(first.node, first.offset + start - first.start);
      range.setEnd(last.node, last.offset + end - last.start);
      return range;
    }

    let spellingHighlightTimer;
    function scheduleSpellingHighlights() {
      clearTimeout(spellingHighlightTimer);
      if (!window.CSS?.highlights || typeof Highlight === 'undefined') return;
      if (appState.spellingMode === 'off' || appState.showSpellingUnderlines === false) { CSS.highlights.delete('note-spelling'); return; }
      spellingHighlightTimer = setTimeout(() => {
        const highlight = new Highlight();
        for (const editor of document.querySelectorAll('#liveSheetEditor, #splitSheetEditor')) {
          if (!editor.getClientRects().length) continue;
          const tab = getTabForSpellingEditor(editor);
          spellingTokens(editor, (word, first, last, start, end, lineText) => {
            if (suggestedSpelling(word, { allowAllCaps: true, lineText, start, end, tab })) highlight.add(spellingRange(first,last,start,end));
          });
        }
        CSS.highlights.set('note-spelling', highlight);
      }, 120);
    }

    let contextSpelling = null;
    function spellingContextAt(x, y) {
      contextSpelling = null;
      const target = document.elementFromPoint(x, y);
      const editor = target?.closest('#liveSheetEditor, #splitSheetEditor');
      const context = { language: appState.lang, word: '', suggestion: '' };
      if (!editor || appState.spellingMode === 'off') return context;
      const tab = getTabForSpellingEditor(editor);
      const caret = document.caretPositionFromPoint?.(x,y);
      const range = caret ? null : document.caretRangeFromPoint?.(x,y);
      const node = caret?.offsetNode || range?.startContainer, offset = caret?.offset ?? range?.startOffset;
      if (!node || !editor.contains(node)) return context;
      spellingTokens(editor, (word, first, last, start, end, lineText) => {
        if (appState.personalDictionary?.includes(word.toLowerCase()) || isWordIgnoredInTab(word, tab)) return;
        const r = spellingRange(first,last,start,end);
        if (!r.isPointInRange(node,offset)) return;
        // caretPositionFromPoint also returns an end-of-line caret in empty margins.
        if (![...r.getClientRects()].some(rect => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)) return;
        context.word = word; context.suggestion = suggestedSpelling(word, { allowAllCaps: true, lineText, start, end, tab });
        contextSpelling = {editor, tabId: tab?.id || null, range:r, word};
        return true;
      });
      return context;
    }

    function applySpellingAction({ action, word, replacement }) {
      if (appState.spellingMode === 'off' || !contextSpelling || contextSpelling.word !== word) return;
      const {editor, range} = contextSpelling;
      if (!editor.contains(range.startContainer) || range.toString() !== word) return;
      if (action === 'add') { addPersonalWord(word); return; }
      if (action === 'ignore') {
        const tab = appState.tabs.find(t => t.id === contextSpelling.tabId) || getTabForSpellingEditor(editor);
        ignoreWordInTab(word, tab);
        return;
      }
      if (action !== 'replace' || typeof replacement !== 'string' || replacement.length > 100) return;
      selectEditingPane(editor.id === 'splitSheetEditor');
      const hostEl = (range.startContainer.nodeType === Node.TEXT_NODE ? range.startContainer.parentElement : range.startContainer)?.closest('[contenteditable="true"]') || editor;
      hostEl.focus();
      getSelection().removeAllRanges(); getSelection().addRange(range);
      flushPendingHistory();
      document.execCommand('insertText', false, replacement);
      syncSpellEditedHostState(hostEl);
      handleLiveSheetInput(true);
    }

    window.simplePadDesktop?.onSpellingAction?.(applySpellingAction);
    document.addEventListener('contextmenu', event => {
      if (window.simplePadDesktop?.isDesktop) return;
      const {word, suggestion} = spellingContextAt(event.clientX, event.clientY);
      if (!word || (!suggestion && getSelection().toString() !== word)) return;
      const menu = document.getElementById('browserSpellingMenu');
      if (!menu.showPopover) return; // Settings still accepts a selected word.
      event.preventDefault();
      menu.replaceChildren();
      function option(label, action) {
        const button = document.createElement('button'); button.textContent = label;
        button.className = action === 'replace'
          ? 'w-full px-2.5 py-1.5 rounded text-left text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition block'
          : 'w-full px-2.5 py-1.5 rounded text-left text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition block';
        button.onclick = () => { menu.hidePopover(); applySpellingAction({action,word,replacement:suggestion}); };
        menu.append(button);
      }
      if (suggestion) {
        option(suggestion,'replace');
        const sep = document.createElement('div');
        sep.className = 'my-1 border-t border-slate-200 dark:border-zinc-800';
        sep.setAttribute('role', 'separator');
        menu.append(sep);
      }
      option(spellingLabels[appState.lang].addWord,'add');
      option(spellingLabels[appState.lang].ignoreInNote,'ignore');
      menu.showPopover();
      menu.style.left = Math.max(0, Math.min(event.clientX, innerWidth-menu.offsetWidth)) + 'px';
      menu.style.top = Math.max(0, Math.min(event.clientY, innerHeight-menu.offsetHeight)) + 'px';
    });

