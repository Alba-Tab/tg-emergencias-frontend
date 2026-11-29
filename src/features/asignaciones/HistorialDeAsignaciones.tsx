import { useQuery } from '@tanstack/react-query'
import { Text, XStack, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import { historialDeAmbulanciaQuery, historialDeParamedicoQuery } from './queries'

export type SujetoHistorial = { tipo: 'ambulancia'; id: number } | { tipo: 'paramedico'; id: number }

/**
 * PB-01 CA-04: quiénes estuvieron asignados a una ambulancia, o en qué ambulancias estuvo un paramédico. Va dentro del
 * panel de detalle, en renglones y no en tabla: el panel mide 380 px.
 */
export function HistorialDeAsignaciones({ sujeto }: { sujeto: SujetoHistorial }) {
  const esAmbulancia = sujeto.tipo === 'ambulancia'
  const deAmbulancia = useQuery({ ...historialDeAmbulanciaQuery(sujeto.id), enabled: esAmbulancia })
  const deParamedico = useQuery({ ...historialDeParamedicoQuery(sujeto.id), enabled: !esAmbulancia })
  const consulta = esAmbulancia ? deAmbulancia : deParamedico

  if (consulta.isPending) {
    return <Cargando texto="Cargando el historial…" />
  }
  if (consulta.isError) {
    return <ErrorAlCargar error={consulta.error} onReintentar={() => consulta.refetch()} />
  }
  if (consulta.data.length === 0) {
    return (
      <Text fontSize={13} color="$textoSecundario">
        {esAmbulancia ? 'Nadie estuvo asignado todavía.' : 'Todavía no estuvo en ninguna ambulancia.'}
      </Text>
    )
  }
  return (
    <YStack>
      {consulta.data.map((asignacion) => (
        <XStack key={asignacion.id} items="center" justify="space-between" gap={12} py={10} borderTopWidth={1} borderColor="$borde">
          <YStack flex={1} minW={0} gap={2}>
            <Text fontSize={14} fontWeight="500" color="$texto">
              {esAmbulancia ? asignacion.paramedicoNombre : nombreDeAmbulancia(asignacion.placa)}
            </Text>
            <Text fontSize={12} lineHeight={16} color="$textoSecundario">
              {`Desde ${fechaHoraCorta(asignacion.fechaInicio)}${asignacion.fechaFin ? ` hasta ${fechaHoraCorta(asignacion.fechaFin)}` : ''}`}
            </Text>
          </YStack>
          {asignacion.vigente ? <Insignia tono="contorno">Ahora</Insignia> : null}
        </XStack>
      ))}
    </YStack>
  )
}
