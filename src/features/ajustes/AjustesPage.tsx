import { Link } from '@tanstack/react-router'
import { H2, Text, YStack } from 'tamagui'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'

type Ajuste = {
  to: '/ajustes/reparto' | '/protocolo' | '/mediciones' | '/centros-salud' | '/tarifas'
  titulo: string
  detalle: string
}

const GRUPOS: { titulo: string; ajustes: Ajuste[] }[] = [
  {
    titulo: 'Cómo trabaja el agente',
    ajustes: [
      { to: '/ajustes/reparto', titulo: 'Reparto de emergencias', detalle: 'A qué ambulancia se le ofrece cada emergencia y cuánto se espera que acepte.' },
      { to: '/protocolo', titulo: 'Protocolo de respuesta', detalle: 'Qué se le pregunta a quien avisa y qué se manda en cada tipo de emergencia.' },
      { to: '/mediciones', titulo: 'Qué tan bien decide el agente', detalle: 'Pruebas del agente con casos cuya respuesta ya se conoce.' },
    ],
  },
  {
    titulo: 'Datos del servicio',
    ajustes: [
      { to: '/centros-salud', titulo: 'Centros de salud', detalle: 'A dónde se puede llevar a un paciente.' },
      { to: '/tarifas', titulo: 'Tarifas', detalle: 'Cuánto se cobra por cada servicio.' },
    ],
  },
]

/** Lo que se toca poco: cambia cómo trabaja toda la central. Lo de todos los días está en Operación. */
export function AjustesPage() {
  return (
    <>
      <EncabezadoPagina titulo="Ajustes" descripcion="Se tocan poco y cambian cómo trabaja toda la central. Lo de todos los días está en Operación." />
      {GRUPOS.map((grupo) => (
        <YStack key={grupo.titulo} gap={12}>
          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
            {grupo.titulo}
          </H2>
          <YStack gap={12} flexDirection="row" flexWrap="wrap">
            {grupo.ajustes.map((ajuste) => (
              <Link key={ajuste.to} to={ajuste.to} style={{ textDecoration: 'none', flexGrow: 1, flexBasis: 260, minWidth: 0 }}>
                <YStack gap={6} px={20} py={18} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" hoverStyle={{ borderColor: '$bordeFuerte' }}>
                  <Text fontSize={15} fontWeight="600" color="$texto">
                    {ajuste.titulo}
                  </Text>
                  <Text fontSize={13} lineHeight={18} color="$textoSecundario">
                    {ajuste.detalle}
                  </Text>
                </YStack>
              </Link>
            ))}
          </YStack>
        </YStack>
      ))}
    </>
  )
}
