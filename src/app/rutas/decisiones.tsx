import { createRoute } from '@tanstack/react-router'
import { DecisionesPage } from '../../features/decisiones/DecisionesPage'
import { rutaProtegida } from './protegida'

export const rutaDecisiones = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/decisiones',
  component: DecisionesPage,
})
