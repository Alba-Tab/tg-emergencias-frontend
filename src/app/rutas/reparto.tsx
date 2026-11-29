import { createRoute } from '@tanstack/react-router'
import { RepartoPage } from '../../features/ajustes/RepartoPage'
import { rutaProtegida } from './protegida'

export const rutaReparto = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/ajustes/reparto',
  component: RepartoPage,
})
