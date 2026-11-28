import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import type { ComponentType } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { derivacionesPorAtenderQuery } from '../features/coordinacion/queries'
import {
  IconoAjustes,
  IconoAmbulancia,
  IconoDecisiones,
  IconoIncidentes,
  IconoMalUso,
  IconoMonitoreo,
  IconoReportes,
  IconoTraslados,
  type PropsIcono,
} from '../shared/ui/iconos'

type Destino =
  | '/decisiones'
  | '/centro-de-control'
  | '/incidentes'
  | '/traslados'
  | '/flota'
  | '/reportes'
  | '/mal-uso'
  | '/ajustes'

type Seccion = {
  to: Destino
  etiqueta: string
  Icono: ComponentType<PropsIcono>
  /** Las rutas que cuentan como esta sección: el detalle de un caso marca Emergencias, el protocolo marca Ajustes. */
  incluye: string[]
}

/** El menú sigue el orden de una emergencia: lo que pasa ahora, los recursos, la gestión y lo que se toca poco. */
const GRUPOS: { titulo: string; secciones: Seccion[] }[] = [
  {
    titulo: 'Operación',
    secciones: [
      { to: '/centro-de-control', etiqueta: 'En vivo', Icono: IconoMonitoreo, incluye: ['/centro-de-control'] },
      { to: '/incidentes', etiqueta: 'Emergencias', Icono: IconoIncidentes, incluye: ['/incidentes'] },
      { to: '/traslados', etiqueta: 'Traslados', Icono: IconoTraslados, incluye: ['/traslados'] },
    ],
  },
  {
    titulo: 'Recursos',
    secciones: [{ to: '/flota', etiqueta: 'Ambulancias y personal', Icono: IconoAmbulancia, incluye: ['/flota', '/personal'] }],
  },
  {
    titulo: 'Gestión',
    secciones: [
      { to: '/reportes', etiqueta: 'Reportes', Icono: IconoReportes, incluye: ['/reportes'] },
      { to: '/mal-uso', etiqueta: 'Ciudadanos', Icono: IconoMalUso, incluye: ['/mal-uso'] },
    ],
  },
  {
    titulo: 'Configuración',
    secciones: [
      {
        to: '/ajustes',
        etiqueta: 'Ajustes',
        Icono: IconoAjustes,
        incluye: ['/ajustes', '/coordinacion', '/protocolo', '/mediciones', '/centros-salud', '/tarifas'],
      },
    ],
  },
]

function estaEn(ruta: string, prefijos: string[]) {
  return prefijos.some((prefijo) => ruta === prefijo || ruta.startsWith(`${prefijo}/`))
}

export function Navegacion() {
  const ruta = useRouterState({ select: (estado) => estado.location.pathname })
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const pendientes = (derivaciones.data ?? []).filter((derivacion) => derivacion.estado === 'ABIERTA').length

  return (
    <YStack render="nav" aria-label="Secciones del panel" gap={20}>
      {/* Decisiones va sola y arriba: es lo único que puede pedir algo a la central en cualquier momento. */}
      <EntradaDelMenu
        to="/decisiones"
        etiqueta={pendientes > 0 ? `Decisiones, ${pendientes} esperan respuesta` : 'Decisiones'}
        texto="Decisiones"
        Icono={IconoDecisiones}
        activa={estaEn(ruta, ['/decisiones'])}
        alerta={pendientes > 0}
        contador={pendientes}
      />
      {GRUPOS.map((grupo) => (
        <YStack key={grupo.titulo} gap={2}>
          <Text px={12} pb={4} fontSize={12} fontWeight="500" color="$textoSecundario" $max-xl={{ display: 'none' }}>
            {grupo.titulo}
          </Text>
          {grupo.secciones.map((seccion) => (
            <EntradaDelMenu
              key={seccion.to}
              to={seccion.to}
              etiqueta={seccion.etiqueta}
              texto={seccion.etiqueta}
              Icono={seccion.Icono}
              activa={estaEn(ruta, seccion.incluye)}
            />
          ))}
        </YStack>
      ))}
    </YStack>
  )
}

type PropsEntrada = {
  to: Destino
  etiqueta: string
  texto: string
  Icono: ComponentType<PropsIcono>
  activa: boolean
  alerta?: boolean
  contador?: number
}

/** Con el menú plegado queda el ícono (y el contador): el nombre sigue en `title` y en `aria-label`. */
function EntradaDelMenu({ to, etiqueta, texto, Icono, activa, alerta = false, contador = 0 }: PropsEntrada) {
  const colorTexto = activa || alerta ? '$primarioTinteTexto' : '$texto'
  return (
    <Link to={to} title={texto} aria-label={etiqueta} style={{ textDecoration: 'none' }}>
      <XStack
        items="center"
        gap={10}
        height={40}
        px={12}
        rounded={8}
        borderWidth={1}
        borderColor={alerta ? '$primario' : 'transparent'}
        bg={activa ? '$primarioTinte' : 'transparent'}
        hoverStyle={{ bg: activa ? '$primarioTinte' : '$fondo' }}
        $max-xl={{ justify: 'center', px: 0, gap: 6 }}
      >
        <Icono size={18} color={activa || alerta ? 'var(--primarioTinteTexto)' : 'var(--textoSecundario)'} />
        <Text flex={1} fontSize={14} fontWeight={activa || alerta ? '600' : '500'} color={colorTexto} $max-xl={{ display: 'none' }}>
          {texto}
        </Text>
        {contador > 0 ? (
          <XStack minW={22} height={22} px={6} rounded={999} bg="$primario" items="center" justify="center">
            <Text fontSize={12} fontWeight="600" color="$primarioTexto">
              {contador}
            </Text>
          </XStack>
        ) : null}
      </XStack>
    </Link>
  )
}
