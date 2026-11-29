import { Link } from '@tanstack/react-router'
import { useId, useState, type ReactNode } from 'react'
import { Button, Input, Label, Paragraph, Text, TextArea, XStack, YStack } from 'tamagui'
import type { Condicion, TipoDeSuceso } from './api'
import { comoSeDecide, fraseDeLaRegla, type Cambio } from './reglas'

export function TextoBotonPrincipal({ children }: { children: ReactNode }) {
  return <Button.Text color="$accionSobre">{children}</Button.Text>
}

export function Volver({ a, texto }: { a: '/ajustes' | '/protocolo' | '/protocolo/borrador' | '/protocolo/versiones'; texto: string }) {
  return (
    <Link to={a} style={{ alignSelf: 'flex-start' }}>
      <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
        {`← ${texto}`}
      </Text>
    </Link>
  )
}

export type MarcaDeCambio = 'Nuevo' | 'Cambiado' | 'Cambiada' | 'Nueva'

export function Marca({ texto }: { texto: MarcaDeCambio }) {
  const nuevo = texto === 'Nuevo' || texto === 'Nueva'
  return (
    <XStack self="flex-start" items="center" height={22} px={8} rounded={6} borderWidth={1} borderColor="$texto" bg={nuevo ? '$texto' : '$superficie'}>
      <Text fontSize={12} fontWeight="600" color={nuevo ? '$superficie' : '$texto'}>
        {texto}
      </Text>
    </XStack>
  )
}

function Etiqueta({ children }: { children: ReactNode }) {
  return (
    <XStack self="flex-start" items="center" minH={24} px={10} rounded={999} bg="$fueraServicioTinte">
      <Text fontSize={12} fontWeight="500" color="$fueraServicioTexto">
        {children}
      </Text>
    </XStack>
  )
}

type PropsRegla = {
  condicion: Condicion
  marca?: MarcaDeCambio | null
  /** Botones de la regla (editar, quitar, mover); sin ellos la tarjeta es de solo lectura. */
  acciones?: ReactNode
}

/** Una condición del protocolo dicha como regla: qué se evalúa, qué se manda, quién decide y cómo se sabe. */
export function TarjetaDeRegla({ condicion, marca, acciones }: PropsRegla) {
  return (
    <YStack gap={10} p={16} rounded={12} borderWidth={1} borderColor={marca ? '$texto' : '$borde'} borderStyle={marca ? 'dashed' : 'solid'} bg="$superficie">
      <XStack gap={10} items="flex-start" justify="space-between">
        <Text flex={1} minW={0} fontSize={15} lineHeight={22} fontWeight="600" color="$texto">
          {fraseDeLaRegla(condicion)}
        </Text>
        {marca ? <Marca texto={marca} /> : null}
      </XStack>
      <XStack gap={6} flexWrap="wrap">
        <Etiqueta>{condicion.derivaAPersona ? 'Además lo ve una persona de la central' : 'Lo aplica el sistema solo'}</Etiqueta>
        {condicion.afectadosDesde != null ? <Etiqueta>Se decide por la cantidad declarada</Etiqueta> : null}
        {condicion.pregunta ? <Etiqueta>Se le pregunta a quien avisa</Etiqueta> : null}
      </XStack>
      <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
        {comoSeDecide(condicion)}
      </Paragraph>
      {condicion.pregunta ? (
        <Paragraph fontSize={13} lineHeight={19} color="$texto">{`Se le pregunta: «${condicion.pregunta}»`}</Paragraph>
      ) : null}
      {condicion.cita ? (
        <Paragraph fontSize={12} lineHeight={17} color="$textoSecundario">{`De dónde sale: ${condicion.cita}`}</Paragraph>
      ) : null}
      {acciones ? (
        <XStack gap={8} flexWrap="wrap">
          {acciones}
        </XStack>
      ) : null}
    </YStack>
  )
}

type PropsLista = {
  tipos: TipoDeSuceso[]
  elegido: string | null
  onElegir: (codigo: string) => void
  marcaDe?: (tipo: TipoDeSuceso) => MarcaDeCambio | null
  /** Lo que va al lado de cada tipo (las flechas para moverlo, en el borrador). */
  extra?: (tipo: TipoDeSuceso, indice: number) => ReactNode
}

/**
 * Los tipos de suceso en el orden en que la app se los muestra al ciudadano. Tiene un ancho mínimo fijo: si no entra
 * al lado de las reglas, baja arriba de ellas en vez de apretar los nombres.
 */
export function ListaDeTipos({ tipos, elegido, onElegir, marcaDe, extra }: PropsLista) {
  return (
    <YStack role="list" aria-label="Tipos de suceso" gap={4}>
      {tipos.map((tipo, indice) => {
        const marca = marcaDe?.(tipo) ?? null
        const activo = tipo.codigo === elegido
        return (
          <XStack key={tipo.codigo} role="listitem" gap={4} items="center">
            <XStack
              render="button"
              aria-pressed={activo}
              onPress={() => onElegir(tipo.codigo)}
              flex={1}
              minW={0}
              minH={44}
              px={12}
              py={8}
              gap={8}
              items="center"
              rounded={10}
              cursor="pointer"
              borderWidth={1}
              borderColor={activo ? '$texto' : 'transparent'}
              bg={activo ? '$superficie' : 'transparent'}
              hoverStyle={{ bg: '$superficie' }}
              focusVisibleStyle={{ outlineWidth: 2, outlineStyle: 'solid', outlineColor: '$texto' }}
            >
              <Text flex={1} minW={0} fontSize={14} fontWeight={activo ? '600' : '500'} color="$texto" text="left">
                {`${indice + 1}. ${tipo.nombre || 'Sin nombre'}`}
              </Text>
              {marca ? <Marca texto={marca} /> : null}
              <Text fontSize={12} color="$textoSecundario">
                {tipo.condiciones.length === 1 ? '1 regla' : `${tipo.condiciones.length} reglas`}
              </Text>
            </XStack>
            {extra?.(tipo, indice)}
          </XStack>
        )
      })}
    </YStack>
  )
}

/** Cómo le llegan las preguntas del tipo a quien avisa, en la app del ciudadano. */
export function ComoLoVeElTestigo({ tipo }: { tipo: TipoDeSuceso }) {
  const preguntas = tipo.condiciones.filter((condicion) => condicion.pregunta)
  return (
    <YStack gap={10} p={16} rounded={16} borderWidth={1} borderColor="$bordeFuerte" bg="$fondo" aria-label="Así lo ve el testigo en la app">
      <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
        Así lo ve el testigo en la app
      </Text>
      <Text fontSize={15} fontWeight="600" color="$texto">
        {tipo.nombre || 'Sin nombre'}
      </Text>
      {preguntas.length === 0 ? (
        <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
          No se le pregunta nada: las reglas de este tipo se deciden por la cantidad o por lo que manda.
        </Paragraph>
      ) : (
        preguntas.map((condicion) => (
          <YStack key={condicion.codigo} gap={6} p={10} rounded={10} bg="$superficie" borderWidth={1} borderColor="$borde">
            <Text fontSize={13} lineHeight={18} color="$texto">
              {condicion.pregunta}
            </Text>
            <Text fontSize={12} color="$textoSecundario">
              Sí · No · No sé
            </Text>
          </YStack>
        ))
      )}
    </YStack>
  )
}

const TEXTO_DE_CLASE: Record<Cambio['clase'], MarcaDeCambio | 'Quitado'> = { agregado: 'Nuevo', cambiado: 'Cambiado', quitado: 'Quitado' }

export function ListaDeCambios({ cambios }: { cambios: Cambio[] }) {
  if (cambios.length === 0) {
    return (
      <Paragraph fontSize={14} color="$textoSecundario">
        No hay cambios respecto de la versión vigente.
      </Paragraph>
    )
  }
  return (
    <YStack render="ul" gap={0} m={0} p={0}>
      {cambios.map((cambio, indice) => (
        <XStack key={indice} render="li" gap={10} py={10} items="flex-start" borderTopWidth={indice === 0 ? 0 : 1} borderColor="$borde" flexWrap="wrap">
          <XStack width={84} shrink={0}>
            {cambio.clase === 'quitado' ? (
              <XStack items="center" height={22} px={8} rounded={6} borderWidth={1} borderStyle="dashed" borderColor="$fueraServicioTexto">
                <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
                  Quitado
                </Text>
              </XStack>
            ) : (
              <Marca texto={TEXTO_DE_CLASE[cambio.clase] as MarcaDeCambio} />
            )}
          </XStack>
          <YStack flex={1} minW={200} gap={2}>
            <Text fontSize={14} fontWeight="500" color="$texto">
              {cambio.condicion ? `${cambio.tipo} › ${cambio.condicion}` : cambio.tipo}
            </Text>
            <Text fontSize={13} color="$fueraServicioTexto">
              {cambio.detalle}
            </Text>
          </YStack>
        </XStack>
      ))}
    </YStack>
  )
}

/** Una sección que arranca cerrada, como "Avanzado". */
export function Desplegable({ titulo, children, abiertoAlInicio = false }: { titulo: string; children: ReactNode; abiertoAlInicio?: boolean }) {
  const [abierto, setAbierto] = useState(abiertoAlInicio)
  const id = useId()
  return (
    <YStack gap={10}>
      <XStack
        render="button"
        aria-expanded={abierto}
        aria-controls={id}
        onPress={() => setAbierto(!abierto)}
        cursor="pointer"
        self="flex-start"
        items="center"
        gap={6}
        minH={32}
        bg="transparent"
        focusVisibleStyle={{ outlineWidth: 2, outlineStyle: 'solid', outlineColor: '$texto' }}
      >
        <Text fontSize={13} color="$fueraServicioTexto" aria-hidden>
          {abierto ? '▾' : '▸'}
        </Text>
        <Text fontSize={13} fontWeight="600" color="$texto">
          {titulo}
        </Text>
      </XStack>
      {abierto ? (
        <YStack id={id} gap={12}>
          {children}
        </YStack>
      ) : null}
    </YStack>
  )
}

type PropsCampo = {
  etiqueta: string
  valor: string
  onCambiar: (valor: string) => void
  error?: string | null
  ayuda?: string
  multilinea?: boolean
  mono?: boolean
  maximo?: number
  placeholder?: string
  opcional?: boolean
}

/** Un campo con su etiqueta, su ayuda y su error, enlazados para el lector de pantalla. */
export function Campo({ etiqueta, valor, onCambiar, error, ayuda, multilinea = false, mono = false, maximo, placeholder, opcional = false }: PropsCampo) {
  const id = useId()
  const describe = [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null].filter(Boolean).join(' ') || undefined
  const comunes = {
    id,
    value: valor,
    placeholder,
    maxLength: maximo,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describe,
    borderColor: error ? '$primario' : '$bordeFuerte',
    fontFamily: mono ? '$mono' : undefined,
    onChangeText: onCambiar,
  } as const
  return (
    <YStack gap={6} minW={0}>
      <Label htmlFor={id} color="$texto" fontSize={13} fontWeight="500" lineHeight={18}>
        {opcional ? `${etiqueta} (opcional)` : etiqueta}
      </Label>
      {multilinea ? <TextArea size="$3" minH={84} {...comunes} /> : <Input size="$3" {...comunes} />}
      {error ? (
        <Text id={`${id}-error`} fontSize={12} lineHeight={16} color="$primarioTinteTexto">
          {error}
        </Text>
      ) : null}
      {ayuda ? (
        <Text id={`${id}-ayuda`} fontSize={12} lineHeight={16} color="$textoSecundario">
          {ayuda}
        </Text>
      ) : null}
    </YStack>
  )
}
