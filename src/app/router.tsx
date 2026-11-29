import { createRouter } from '@tanstack/react-router'
import { queryClient } from './queryClient'
import { rutaAjustes } from './rutas/ajustes'
import { rutaCentroDeControl } from './rutas/centro-de-control'
import { rutaCentrosSalud } from './rutas/centros-salud'
import { rutaDecisiones } from './rutas/decisiones'
import { rutaFlota } from './rutas/flota'
import { rutaIncidente } from './rutas/incidente'
import { rutaIncidentes } from './rutas/incidentes'
import { rutaInicio } from './rutas/inicio'
import { rutaLogin } from './rutas/login'
import { rutaMediciones } from './rutas/mediciones'
import { rutaMalUso } from './rutas/mal-uso'
import { rutaPersonal } from './rutas/personal'
import { rutaProtegida } from './rutas/protegida'
import {
  rutaProtocolo,
  rutaProtocoloArchivo,
  rutaProtocoloBorrador,
  rutaProtocoloPublicar,
  rutaProtocoloRevision,
  rutaProtocoloVersion,
  rutaProtocoloVersiones,
} from './rutas/protocolo'
import { rutaReportes } from './rutas/reportes'
import { rutaTarifas } from './rutas/tarifas'
import { rutaRaiz } from './rutas/raiz'
import { rutaReparto } from './rutas/reparto'
import { rutaTraslado } from './rutas/traslado'
import { rutaTrasladoNuevo } from './rutas/traslado-nuevo'
import { rutaTraslados } from './rutas/traslados'

// Rutas por código: no dependen de un archivo generado al levantar el proyecto. Todo cuelga de la ruta protegida
// menos el login, que es lo único que se puede ver sin sesión.
const arbolDeRutas = rutaRaiz.addChildren([
  rutaLogin,
  rutaProtegida.addChildren([
    rutaInicio,
    rutaFlota,
    rutaPersonal,
    rutaIncidentes,
    rutaIncidente,
    rutaTraslados,
    rutaTraslado,
    rutaTrasladoNuevo,
    rutaCentroDeControl,
    rutaReparto,
    rutaDecisiones,
    rutaAjustes,
    rutaProtocolo,
    rutaProtocoloBorrador,
    rutaProtocoloPublicar,
    rutaProtocoloArchivo,
    rutaProtocoloVersiones,
    rutaProtocoloVersion,
    rutaProtocoloRevision,
    rutaMediciones,
    rutaCentrosSalud,
    rutaMalUso,
    rutaReportes,
    rutaTarifas,
  ]),
])

export const router = createRouter({
  routeTree: arbolDeRutas,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
