import { useQuery } from '@tanstack/react-query'
import { Button, Text, XStack, YStack } from 'tamagui'
import { useAhora } from '../../shared/reloj/useAhora'
import { BotonPrimario } from '../../shared/ui/botones'
import { derivacionesPorAtenderQuery } from '../coordinacion/queries'
import { usePanelDeDecisiones } from './contexto'
import { asuntoDe, cuentaRegresiva, segundosParaVencer } from './textos'

/**
 * La franja de arriba de todas las pantallas. Callada cuando no hay nada que decidir; roja, con la cuenta regresiva
 * de la que vence primero, cuando el agente necesita a la central. El backend ya las manda en orden: primero la del
 * caso más urgente y, entre iguales, la que vence antes.
 */
export function BarraDeDecision() {
  const { abierto, abrir, cerrar } = usePanelDeDecisiones()
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const ahora = useAhora()

  if (derivaciones.isError) {
    return (
      <XStack role="status" items="center" gap={12} px={32} py={12} bg="$superficie" borderBottomWidth={1} borderColor="$borde" flexWrap="wrap" $max-xl={{ px: 24 }}>
        <Text flex={1} minW={240} fontSize={14} color="$texto">
          No se pudo revisar si hay decisiones pendientes.
        </Text>
        <Button size="$3" onPress={() => derivaciones.refetch()}>
          <Button.Text color="$texto">Reintentar</Button.Text>
        </Button>
      </XStack>
    )
  }

  const abiertas = (derivaciones.data ?? []).filter((derivacion) => derivacion.estado === 'ABIERTA')
  const vencidasSinVer = (derivaciones.data ?? []).filter((derivacion) => derivacion.estado === 'VENCIDA')

  if (abiertas.length === 0) {
    return (
      <XStack role="status" items="center" gap={10} px={32} py={14} bg="$superficie" borderBottomWidth={1} borderColor="$borde" flexWrap="wrap" $max-xl={{ px: 24 }}>
        <XStack width={8} height={8} rounded={999} bg={derivaciones.isPending ? '$fueraServicio' : '$disponible'} />
        <Text flex={1} minW={240} fontSize={14} color="$fueraServicioTexto">
          {derivaciones.isPending
            ? 'Revisando si hay decisiones pendientes…'
            : vencidasSinVer.length > 0
              ? `Nada espera respuesta. ${vencidasSinVer.length === 1 ? 'Una venció' : `${vencidasSinVer.length} vencieron`} sin que nadie la viera.`
              : 'Todo cubierto. El agente no necesita nada de ti.'}
        </Text>
        {vencidasSinVer.length > 0 ? (
          <Button size="$3" onPress={() => (abierto ? cerrar() : abrir())}>
            <Button.Text color="$texto">{abierto ? 'Ocultar' : 'Ver'}</Button.Text>
          </Button>
        ) : null}
      </XStack>
    )
  }

  const primera = abiertas[0]
  const segundos = segundosParaVencer(primera, ahora)

  return (
    <XStack
      render="section"
      aria-label="Decisión más urgente"
      items="center"
      gap={16}
      px={32}
      py={12}
      bg="$primarioTinte"
      borderBottomWidth={1}
      borderColor="$primario"
      flexWrap="wrap"
      $max-xl={{ px: 24 }}
    >
      <XStack px={10} py={6} rounded={6} bg={segundos <= 30 ? '$primario' : '$superficie'}>
        <Text fontFamily="$mono" fontSize={15} fontWeight="500" color={segundos <= 30 ? '$primarioTexto' : '$texto'}>
          {cuentaRegresiva(segundos)}
        </Text>
      </XStack>
      <YStack flex={1} minW={280} gap={2}>
        <Text fontSize={12} fontWeight="600" color="$primarioTinteTexto">
          {abiertas.length === 1 ? 'Una decisión espera tu respuesta' : `${abiertas.length} decisiones esperan tu respuesta · esta vence primero`}
        </Text>
        <Text fontSize={16} lineHeight={22} fontWeight="600" color="$texto">
          {asuntoDe(primera)}
        </Text>
      </YStack>
      {abierto ? (
        <Button size="$4" onPress={cerrar}>
          <Button.Text color="$texto">Ocultar decisiones</Button.Text>
        </Button>
      ) : (
        <BotonPrimario size="$4" onPress={() => abrir(primera.id)}>
          <Button.Text color="$primarioTexto">Responder ahora</Button.Text>
        </BotonPrimario>
      )}
    </XStack>
  )
}
