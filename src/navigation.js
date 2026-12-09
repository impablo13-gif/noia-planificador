import {
  CalendarDays, Settings2, UploadCloud, MonitorPlay, Activity, CalendarCog, Medal, ShieldPlus, TrendingUp, CalendarSync, Package, BookHeart, Clapperboard, MessagesSquare, ArrowUpRight, ScanSearch, GitCompareArrows, Network, BookOpenCheck, Scale, Users, ShieldHalf, Sparkles, LayoutGrid, Bandage, BarChart3, ClipboardCheck, HeartPulse, Video, Compass,
  FolderKanban, Dumbbell, UserSearch, Gauge, Wrench, Settings, Wand2, Presentation, Timer, Bot, Trophy, NotebookPen, PieChart, ArrowLeftRight, FileBarChart, FolderOpen, Hand, Tablet, Inbox, Zap,
  CalendarRange, Library, Lightbulb, ClipboardList, Share2, MessageCircle, CalendarCheck2, Sun, Clock, Flag,
} from 'lucide-react'

// Menú lateral corto, agrupado por áreas. Las funciones de apoyo no ocupan
// una entrada propia: viven como pestañas dentro de su sección principal
// (SUBSECCIONES), para que el menú no crezca cada vez que se añade algo.
export const NAV_GROUPS = [
  {
    label: 'Operaciones',
    items: [
      { id: 'minexo', label: 'Mi Nexo', icon: Inbox },
      { id: 'calendario', label: 'Calendario', icon: CalendarDays },
      { id: 'herramientas', label: 'Herramientas', icon: Wrench },
    ],
  },
  {
    label: 'Equipo',
    items: [
      { id: 'plantilla', label: 'Plantilla', icon: Users },
      { id: 'asistencia', label: 'Asistencia', icon: ClipboardCheck },
      { id: 'mercado', label: 'Mercado', icon: UserSearch },
    ],
  },
  {
    label: 'Rendimiento y salud',
    items: [
      { id: 'bienestar', label: 'Bienestar y carga', icon: HeartPulse },
      { id: 'lesiones', label: 'Lesiones', icon: Bandage },
    ],
  },
  {
    label: 'Análisis',
    items: [
      { id: 'estadisticas', label: 'Estadísticas', icon: BarChart3 },
      { id: 'analisis', label: 'Vídeo', icon: Video },
      { id: 'clasificacion', label: 'Clasificación', icon: Trophy },
      { id: 'rivales', label: 'Rivales', icon: ShieldHalf },
      { id: 'informes', label: 'Informes', icon: FileBarChart },
    ],
  },
  {
    label: 'Metodología',
    items: [
      { id: 'modelo', label: 'Modelo de juego', icon: Compass },
      { id: 'playbook', label: 'Playbook', icon: FolderKanban },
      { id: 'tareas', label: 'Tareas', icon: Dumbbell },
      { id: 'plan-visual', label: 'Planificación', icon: CalendarRange },
    ],
  },
]

// Pestañas dentro de una sección principal. La primera es la propia sección.
export const SUBSECCIONES = {
  // Mi Nexo, por grupos: lo de cada día, la organización del curso y la reflexión.
  minexo: [
    { id: 'minexo', label: 'Mi Nexo', icon: Inbox, grupo: 'Hoy' },
    { id: 'solo-hoy', label: 'Solo lo de hoy', icon: Sun, grupo: 'Hoy' },
    { id: 'lunes', label: 'Rutina del lunes', icon: CalendarCheck2, grupo: 'Hoy' },
    { id: 'hoy', label: 'Estado del equipo', icon: Gauge, grupo: 'Hoy' },
    { id: 'jornada', label: 'Jornada de partido', icon: Trophy, grupo: 'Hoy' },
    { id: 'segundo', label: 'Segundo entrenador', icon: ClipboardCheck, grupo: 'Hoy' },
    { id: 'pista', label: 'Modo pista', icon: Tablet, grupo: 'Hoy' },
    { id: 'proyectos', label: 'Proyectos', icon: FolderKanban, grupo: 'Organización' },
    { id: 'seleccion', label: 'Selección', icon: Flag, grupo: 'Organización' },
    { id: 'asistentes', label: 'Cuerpo técnico virtual', icon: Bot, grupo: 'Organización' },
    { id: 'automatizaciones', label: 'Automatizaciones', icon: Zap, grupo: 'Organización' },
    { id: 'diario', label: 'Diario', icon: BookHeart, grupo: 'Reflexión' },
    { id: 'revision', label: 'Revisión semanal', icon: CalendarSync, grupo: 'Reflexión' },
    { id: 'tiempo', label: 'Dónde se va tu tiempo', icon: Clock, grupo: 'Reflexión' },
  ],
  analisis: [
    { id: 'analisis', label: 'Vídeo', icon: Video },
    { id: 'clips', label: 'Clips para la charla', icon: Clapperboard },
    { id: 'juego', label: 'Análisis de juego', icon: Activity },
    { id: 'video-partido', label: 'Vídeo del partido', icon: MonitorPlay },
  ],
  rivales: [
    { id: 'rivales', label: 'Rivales', icon: ShieldHalf },
    { id: 'rival-ficha', label: 'Ficha automática', icon: ScanSearch },
    { id: 'tendencias', label: 'Tendencias de la liga', icon: TrendingUp },
  ],
  clasificacion: [
    { id: 'clasificacion', label: 'Clasificación y jornada', icon: Trophy },
    { id: 'liga', label: 'Liga y objetivos', icon: Trophy },
    { id: 'actas', label: 'Actas de la liga', icon: ClipboardList },
  ],
  bienestar: [
    { id: 'bienestar', label: 'Bienestar y carga', icon: HeartPulse },
    { id: 'evaluaciones', label: 'Evaluaciones físicas', icon: Timer },
    { id: 'pf', label: 'Preparación física', icon: Dumbbell },

    { id: 'carga', label: 'Semáforo de carga', icon: Gauge },
    { id: 'prevencion', label: 'Prevención y readaptación', icon: ShieldPlus },
  ],
  informes: [
    { id: 'informes', label: 'Constructor', icon: FileBarChart },
    { id: 'informes-periodo', label: 'Resumen de periodo', icon: CalendarDays },
    { id: 'informe-grupal', label: 'Informe grupal', icon: Users },
    { id: 'relaciones', label: 'Trabajo y resultados', icon: Network },
    { id: 'memoria', label: 'Memoria de temporada', icon: BookOpenCheck },
  ],
  plantilla: [
    { id: 'plantilla', label: 'Plantilla', icon: Users },
    { id: 'plantilla-gestion', label: 'Gestión y datos', icon: Settings2 },
    { id: 'comparar', label: 'Comparar', icon: Scale },
    { id: 'cesiones', label: '¿Ceder o subir?', icon: ArrowUpRight },
    { id: 'reparto', label: 'Reparto de minutos', icon: PieChart },
    { id: 'competencias', label: 'Competencias', icon: Medal },
    { id: 'portal', label: 'Portal del jugador', icon: Share2 },
    { id: 'movimientos', label: 'Movimientos entre equipos', icon: ArrowLeftRight },
    { id: 'porteros', label: 'Porteros', icon: Hand },
  ],
  tareas: [
    { id: 'tareas', label: 'Biblioteca de tareas', icon: Dumbbell },
    { id: 'banco', label: 'Banco inteligente', icon: Library },
    { id: 'sesiones', label: 'Sesiones', icon: NotebookPen },
    { id: 'problema', label: 'Del problema a la sesión', icon: Lightbulb },
  ],
  // Planificación: de lo previsto (microciclo tipo, semana, mesociclo) a lo hecho (contenidos, plan vs hecho).
  'plan-visual': [
    { id: 'plan-visual', label: 'Semana y mesociclo', icon: CalendarRange },
    { id: 'microciclo', label: 'Microciclo tipo', icon: CalendarCog },
    { id: 'mesociclos', label: 'Mesociclo con IA', icon: LayoutGrid },
    { id: 'contenidos', label: 'Control de contenidos', icon: PieChart },
    { id: 'plan-real', label: 'Plan vs hecho', icon: GitCompareArrows },
  ],
  herramientas: [
    { id: 'herramientas', label: 'Todas', icon: Wrench },
    { id: 'pizarra', label: 'Pizarra táctica', icon: Presentation },
    { id: 'generador', label: 'Generador de tareas', icon: Wand2 },
    { id: 'cronometro', label: 'Cronómetro', icon: Timer },
    { id: 'documentos', label: 'Documentos', icon: FolderOpen },
    { id: 'importar-docs', label: 'Importar documentación', icon: UploadCloud },
    { id: 'mensajes', label: 'Mensajes al grupo', icon: MessagesSquare },
    { id: 'textos', label: 'Textos listos', icon: MessageCircle },
    { id: 'material', label: 'Material y gastos', icon: Package },
    { id: 'asistente', label: 'Asistente general', icon: Sparkles },
  ],
}

// Sección principal a la que pertenece cada pestaña (para marcar el menú).
export const PADRE = Object.fromEntries(
  Object.entries(SUBSECCIONES).flatMap(([padre, hijos]) => hijos.map((h) => [h.id, padre])),
)

const principales = NAV_GROUPS.flatMap((g) => g.items)
const hijas = Object.values(SUBSECCIONES).flat().filter((h) => !principales.some((p) => p.id === h.id))
export const ALL_SECTIONS = [...principales, ...hijas, { id: 'ajustes', label: 'Ajustes', icon: Settings }]
