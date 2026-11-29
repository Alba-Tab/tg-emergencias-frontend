import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Paragraph, Text, YStack } from 'tamagui'
import { useAhora } from '../../shared/reloj/useAhora'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { derivacionesPorAtenderQuery } from '../coordinacion/queries'
import { usePanelDeDecisiones } from './contexto'
import { TarjetaDeDecision } from './TarjetaDeDecision'

/** Las decisiones pendientes al costado de la pantalla en la que esté el operador: responde sin perder lo que miraba. */
export function PanelDeDecisiones() {
  const { enfocada, cerrar } = usePanelDeDecisiones()
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const ahora = useAhora()

  return (
    <PanelLateral
      titulo="Decisiones"
      descripcion="El agente coordina solo. Aquí llega lo que necesita de una persona, primero lo más urgente."
      onCerrar={cerrar}
      enElMarco
    >
      {derivaciones.isPending ? (
        <Cargando texto="Cargando las decisiones…" />
      ) : derivaciones.isError ? (
        <ErrorAlCargar error={derivaciones.error} onReintentar={() => derivaciones.refetch()} />
      ) : derivaciones.data.length === 0 ? (
        <YStack p={24} rounded={12} borderWidth={1} borderStyle="dashed" borderColor="$bordeFuerte" items="center" gap={4}>
          <Text fontSize={14} fontWeight="600" color="$texto">
            Nada espera respuesta
          </Text>
          <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario" text="center">
            Cuando el agente necesite ayuda, aparece aquí y arriba de cualquier pantalla.
          </Paragraph>
        </YStack>
      ) : (
        <YStack gap={12}>
          {derivaciones.data.map((derivacion) => (
            <TarjetaDeDecision key={derivacion.id} derivacion={derivacion} ahora={ahora} enfocada={derivacion.id === enfocada} />
          ))}
        </YStack>
      )}
      <Link to="/decisiones" onClick={cerrar}>
        <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
          Ver todas y lo decidido hoy
        </Text>
      </Link>
    </PanelLateral>
  )
}
