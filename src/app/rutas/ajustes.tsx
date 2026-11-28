import { createRoute } from '@tanstack/react-router'
import { AjustesPage } from '../../features/ajustes/AjustesPage'
import { rutaProtegida } from './protegida'

export const rutaAjustes = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/ajustes',
  component: AjustesPage,
})
