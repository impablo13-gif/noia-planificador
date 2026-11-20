import {
  CalendarDays, Users, ShieldHalf, Sparkles, LayoutGrid, Bandage, BarChart3, ClipboardCheck, HeartPulse, Video, Compass,
  FolderKanban, Dumbbell, UserSearch, PenTool, Gauge, Wrench, Search, Settings, Wand2, Presentation, Timer, Bot,
} from 'lucide-react'

// Navegación agrupada por áreas de trabajo del cuerpo técnico, en vez de una
// lista plana de 14 pestañas: cada profesional encuentra "lo suyo" sin
// recorrer todo el menú.
export const NAV_GROUPS = [
  {
    label: 'Operaciones',
    items: [
      { id: 'hoy', label: 'Centro de operaciones', icon: Gauge },
      { id: 'asistentes', label: 'Cuerpo técnico virtual', icon: Bot },
      { id: 'calendario', label: 'Calendario', icon: CalendarDays },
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
      { id: 'evaluaciones', label: 'Evaluaciones físicas', icon: Timer },
      { id: 'lesiones', label: 'Lesiones', icon: Bandage },
    ],
  },
  {
    label: 'Análisis',
    items: [
      { id: 'estadisticas', label: 'Estadísticas', icon: BarChart3 },
      { id: 'analisis', label: 'Vídeo', icon: Video },
      { id: 'rivales', label: 'Rivales', icon: ShieldHalf },
    ],
  },
  {
    label: 'Metodología',
    items: [
      { id: 'modelo', label: 'Modelo de juego', icon: Compass },
      { id: 'playbook', label: 'Playbook', icon: FolderKanban },
      { id: 'tareas', label: 'Tareas', icon: Dumbbell },
      { id: 'mesociclos', label: 'Mesociclos', icon: LayoutGrid },
    ],
  },
  {
    label: 'Herramientas',
    items: [
      { id: 'herramientas', label: 'Todas las herramientas', icon: Wrench },
      { id: 'pizarra', label: 'Pizarra táctica', icon: Presentation },
      { id: 'generador', label: 'Generador de tareas', icon: Wand2 },
      { id: 'asistente', label: 'Asistente general', icon: Sparkles },
    ],
  },
]

export const ALL_SECTIONS = [...NAV_GROUPS.flatMap((g) => g.items), { id: 'ajustes', label: 'Ajustes', icon: Settings }]
