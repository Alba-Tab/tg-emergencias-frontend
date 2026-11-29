import { createRoute } from '@tanstack/react-router'
import { MalUsoPage } from '../../features/mal-uso/MalUsoPage'
import { rutaProtegida } from './protegida'

/** Ciudadanos con falsas alarmas. El historial de cada uno se abre al costado de la lista, sin ruta propia. */
export const rutaMalUso = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/mal-uso',
  component: MalUsoPage,
})
