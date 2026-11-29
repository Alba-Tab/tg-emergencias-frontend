import { createRoute } from '@tanstack/react-router'
import { ArchivoPage } from '../../features/protocolo/ArchivoPage'
import { BorradorPage } from '../../features/protocolo/BorradorPage'
import { validarBusquedaBorrador } from '../../features/protocolo/busqueda'
import { ProtocoloPage } from '../../features/protocolo/ProtocoloPage'
import { PublicarPage } from '../../features/protocolo/PublicarPage'
import { RevisionPage } from '../../features/protocolo/RevisionPage'
import { VersionesPage, VersionPage } from '../../features/protocolo/VersionesPage'
import { rutaProtegida } from './protegida'

// Todo el protocolo cuelga de /protocolo: así el menú deja marcado Ajustes en cada paso.

/** El protocolo vigente, para leer. */
export const rutaProtocolo = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo',
  component: ProtocoloPage,
})

export const rutaProtocoloBorrador = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo/borrador',
  validateSearch: validarBusquedaBorrador,
  component: BorradorPage,
})

export const rutaProtocoloPublicar = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo/publicar',
  component: PublicarPage,
})

export const rutaProtocoloArchivo = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo/archivo',
  component: ArchivoPage,
})

export const rutaProtocoloVersiones = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo/versiones',
  component: VersionesPage,
})

export const rutaProtocoloVersion = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo/versiones/$protocoloId',
  params: {
    parse: ({ protocoloId }) => ({ protocoloId: Number(protocoloId) }),
    stringify: ({ protocoloId }) => ({ protocoloId: String(protocoloId) }),
  },
  component: VersionPage,
})

export const rutaProtocoloRevision = createRoute({
  getParentRoute: () => rutaProtegida,
  path: '/protocolo/revision',
  component: RevisionPage,
})
