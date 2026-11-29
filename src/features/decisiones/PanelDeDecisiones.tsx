import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Paragraph, Text, YStack } from 'tamagui'
import { useAhora } from '../../shared/reloj/useAhora'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { derivacionesPorAtenderQuery } from '../coordinacion/queries'
import { usePanelDeDecisiones } from './contexto'
import { pendientesPorUrgencia } from './orden'
import { TarjetaDeDecision } from './TarjetaDeDecision'

/** Cuántas se muestran a la vez al costado: más que eso es un scroll largo que tapa la urgencia. */
const CUANTAS = 3

/** Las decisiones pendientes al costado de la pantalla en la que esté el operador: responde sin perder lo que miraba. */
export function PanelDeDecisiones() {
  const { enfocada, cerrar } = usePanelDeDecisiones()
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const ahora = useAhora()
  const pendientes = pendientesPorUrgencia(derivaciones.data ?? [])
  // Las más urgentes y, si la abrió desde una en particular, esa también: el resto está en la pantalla Decisiones.
  const visibles = pendientes.filter((derivacion, indice) => indice < CUANTAS || derivacion.id === enfocada)

  return (
    <PanelLateral
      titulo="Decisiones"
      descripcion="Las más urgentes primero: la emergencia de mayor prioridad y, entre iguales, la que vence antes."
      onCerrar={cerrar}
      enElMarco
    >
      {derivaciones.isPending ? (
        <Cargando texto="Cargando las decisiones…" />
      ) : derivaciones.isError ? (
        <ErrorAlCargar error={derivaciones.error} onReintentar={() => derivaciones.refetch()} />
      ) : pendientes.length === 0 ? (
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
          {visibles.map((derivacion) => (
            <TarjetaDeDecision key={derivacion.id} derivacion={derivacion} ahora={ahora} enfocada={derivacion.id === enfocada} />
          ))}
        </YStack>
      )}
      <Link to="/decisiones" onClick={cerrar}>
        <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
          {pendientes.length > visibles.length
            ? `Ver las ${pendientes.length} que esperan y lo decidido hoy`
            : 'Ver lo decidido hoy'}
        </Text>
      </Link>
    </PanelLateral>
  )
}
