import { createRoute } from '@tanstack/react-router'
import { NuevoTrasladoPage } from '../../features/traslados/NuevoTrasladoPage'
import { rutaProtegida } from './protegida'

/** Un traslado pedido por teléfono. Es una ruta fija: gana sobre `/traslados/$trasladoId`. */
export const rutaTrasladoNuevo = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/traslados/nuevo',
  component: NuevoTrasladoPage,
})
