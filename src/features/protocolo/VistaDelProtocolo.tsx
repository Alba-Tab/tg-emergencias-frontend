import { useState } from 'react'
import { H2, Paragraph, Text, XStack, YStack, useMedia } from 'tamagui'
import type { Protocolo } from './api'
import { ComoLoVeElTestigo, ListaDeTipos, TarjetaDeRegla } from './piezas'

/** Lo que ocupa el encabezado de la página cuando queda fijo arriba, con su acción. */
const ALTO_DEL_ENCABEZADO = 96

/** Una versión del protocolo para leer: los tipos en el orden de la app, sus reglas y lo que ve el testigo. */
export function VistaDelProtocolo({ protocolo }: { protocolo: Protocolo }) {
  const [elegido, setElegido] = useState<string | null>(protocolo.tipos[0]?.codigo ?? null)
  const tipo = protocolo.tipos.find((uno) => uno.codigo === elegido) ?? protocolo.tipos[0]
  const apilada = useMedia()['max-lg']

  if (!tipo) {
    return (
      <Paragraph color="$textoSecundario" fontSize={14}>
        Esta versión no tiene tipos de suceso.
      </Paragraph>
    )
  }

  return (
    <XStack gap={24} flexWrap="wrap" items="flex-start">
      {/* Los tipos y lo que ve el testigo juntos en una columna fija: se elige un tipo y se ve su pregunta sin
          bajar. Si la columna no entra en la ventana, scrollea sola. */}
      <YStack
        flexGrow={1}
        flexBasis={280}
        flexShrink={1}
        minW={0}
        gap={16}
        // Fija solo cuando va al costado de las reglas: apilada (tablet, celular) taparía lo que pasa por debajo.
        position={apilada ? 'relative' : 'sticky'}
        t={apilada ? undefined : ALTO_DEL_ENCABEZADO}
        overflowY={apilada ? undefined : 'auto'}
        maxW={apilada ? '100%' : 360}
        style={apilada ? undefined : { maxHeight: `calc(100cqh - ${ALTO_DEL_ENCABEZADO + 32}px)` }}
      >
        <YStack gap={8}>
          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
            Tipos de suceso
          </H2>
          <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
            En este orden se los muestra la app a quien pide ayuda.
          </Paragraph>
          <ListaDeTipos tipos={protocolo.tipos} elegido={tipo.codigo} onElegir={setElegido} />
        </YStack>
        <ComoLoVeElTestigo tipo={tipo} />
      </YStack>

      <YStack flexGrow={3} flexShrink={1} flexBasis={420} minW={0} gap={12}>
        <H2 color="$texto" fontSize={18} lineHeight={26} fontWeight="600">
          {tipo.nombre}
        </H2>
        {tipo.condiciones.length === 0 ? (
          <Paragraph fontSize={14} color="$textoSecundario">
            Sin reglas: va una ambulancia y no se le pregunta nada a quien avisa.
          </Paragraph>
        ) : (
          tipo.condiciones.map((condicion) => <TarjetaDeRegla key={condicion.codigo} condicion={condicion} />)
        )}
        <ComoSeAplica />
      </YStack>
    </XStack>
  )
}

/** Lo que vale para todo el protocolo, según cómo lo aplica el backend (`JuicioDelProtocolo.plan`). */
export function ComoSeAplica() {
  return (
    <YStack gap={6} p={14} rounded={12} bg="$fondo" borderWidth={1} borderColor="$borde">
      <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
        Cómo se aplican las reglas
      </Text>
      <Paragraph fontSize={13} lineHeight={19} color="$texto">
        Siempre va una ambulancia. Si se cumplen varias reglas no se suman: vale la que manda más ambulancias, el tipo
        más alto y la prioridad más urgente.
      </Paragraph>
      <Paragraph fontSize={13} lineHeight={19} color="$texto">
        Lo que un caso ya pidió solo sube. Los casos abiertos siguen con la versión con la que empezaron.
      </Paragraph>
    </YStack>
  )
}
