import { useQuery } from '@tanstack/react-query'
import { Paragraph, YStack } from 'tamagui'
import { useAhora } from '../../shared/reloj/useAhora'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { derivacionesPorAtenderQuery } from '../coordinacion/queries'
import { TarjetaDeDecision } from './TarjetaDeDecision'

export function DecisionesPage() {
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const ahora = useAhora()

  return (
    <>
      <EncabezadoPagina
        titulo="Decisiones"
        descripcion="El agente coordina solo. Aquí llega lo que necesita de una persona, primero lo más urgente."
      />
      {derivaciones.isPending ? (
        <Cargando texto="Cargando las decisiones…" />
      ) : derivaciones.isError ? (
        <ErrorAlCargar error={derivaciones.error} onReintentar={() => derivaciones.refetch()} />
      ) : derivaciones.data.length === 0 ? (
        <Paragraph color="$textoSecundario" fontSize={14}>
          Nada espera respuesta.
        </Paragraph>
      ) : (
        <YStack gap={12} maxW={720}>
          {derivaciones.data.map((derivacion) => (
            <TarjetaDeDecision key={derivacion.id} derivacion={derivacion} ahora={ahora} />
          ))}
        </YStack>
      )}
    </>
  )
}
