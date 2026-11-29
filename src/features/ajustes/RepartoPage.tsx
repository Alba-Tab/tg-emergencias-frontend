import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, H2, Input, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { OpcionElegible } from '../../shared/ui/OpcionElegible'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import type { AjusteDeDespacho, ModoDeDespacho } from '../coordinacion/api'
import { ajusteDeDespachoQuery, cambiarAjusteDeDespachoMutation } from '../coordinacion/queries'
import { BotonPrincipal } from '../../shared/ui/botones'
import { AnimacionDeReparto } from './AnimacionDeReparto'
import { VolverAAjustes } from './VolverAAjustes'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

const MINIMO = 10
const MAXIMO = 300

const MODOS: Record<ModoDeDespacho, { titulo: string; detalle: string; queHacePasar: string[] }> = {
  ASIGNACION: {
    titulo: 'Asignación con confirmación',
    detalle: 'Se le ofrece a la ambulancia libre que llega antes y se espera que su tripulación acepte.',
    queHacePasar: [
      'Solo se ofrece a ambulancias libres que mandaron su posición hace poco.',
      'Si la tripulación no acepta a tiempo o dice que no puede, pasa a la siguiente más cercana.',
      'Si no queda ninguna, la emergencia se abre a todas las de turno y te llega la decisión «Falta una ambulancia».',
      'A una ambulancia que ya aceptó nunca se le quita el caso.',
    ],
  },
  DIFUSION: {
    titulo: 'Difusión',
    detalle: 'Se avisa a todas las ambulancias de turno a la vez y la toma la que quiera.',
    queHacePasar: [
      'El aviso llega primero al celular de los paramédicos más cercanos.',
      'No hay tiempo para aceptar: la toma la primera tripulación que responde.',
      'Si nadie la toma, sigue en En vivo como emergencia sin ambulancia. En este modo no llega una decisión por falta de ambulancia.',
    ],
  },
}

function textoDeEspera(segundos: number) {
  return segundos < 60 ? `${segundos} s` : `${Math.floor(segundos / 60)} min${segundos % 60 ? ` ${segundos % 60} s` : ''}`
}

/**
 * PB-33: cómo se reparte cada emergencia. Cualquier operador puede cambiarlo; rige desde la emergencia siguiente para
 * todos los turnos y queda anotado quién lo cambió.
 */
export function RepartoPage() {
  const ajuste = useQuery(ajusteDeDespachoQuery())

  return (
    <>
      <VolverAAjustes />
      <EncabezadoPagina
        titulo="Reparto de emergencias"
        descripcion="A qué ambulancia se le ofrece cada emergencia. Rige para todos los turnos y queda anotado quién lo cambió."
      />
      {ajuste.isPending ? (
        <Cargando texto="Cargando cómo se reparte…" />
      ) : ajuste.isError ? (
        <ErrorAlCargar error={ajuste.error} onReintentar={() => ajuste.refetch()} />
      ) : (
        // La clave rearma el formulario con lo guardado cada vez que cambia en el servidor.
        <FormularioDeReparto key={`${ajuste.data.modo}-${ajuste.data.segundosConfirmacion}`} ajuste={ajuste.data} />
      )}
    </>
  )
}

function FormularioDeReparto({ ajuste }: { ajuste: AjusteDeDespacho }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const cambiar = useMutation(cambiarAjusteDeDespachoMutation(queryClient))
  const [modo, setModo] = useState<ModoDeDespacho>(ajuste.modo)
  const [segundos, setSegundos] = useState(String(ajuste.segundosConfirmacion))
  const [confirmando, setConfirmando] = useState(false)

  const espera = Number(segundos)
  const esperaValida = Number.isInteger(espera) && espera >= MINIMO && espera <= MAXIMO
  const sinCambios = ajuste.modo === modo && ajuste.segundosConfirmacion === espera
  const sumar = (delta: number) => setSegundos(String(Math.min(MAXIMO, Math.max(MINIMO, (esperaValida ? espera : ajuste.segundosConfirmacion) + delta))))

  function guardar() {
    cambiar.mutate(
      { modo, segundosConfirmacion: espera },
      {
        onSuccess: () => {
          setConfirmando(false)
          toast.show('Reparto guardado', { message: `${MODOS[modo].titulo}. Rige desde la próxima emergencia.` })
        },
        onError: (error) => toast.show('No se pudo guardar', { message: mensajeDeError(error) }),
      },
    )
  }

  const panel = confirmando ? (
    <VentanaEmergente
      titulo="Confirmar el cambio"
      descripcion="Cambia cómo trabaja toda la central."
      onCerrar={() => setConfirmando(false)}
    >
      <YStack gap={10}>
        <Dato etiqueta="Antes" valor={descripcionDe(ajuste.modo, ajuste.segundosConfirmacion)} />
        <Dato etiqueta="Después" valor={descripcionDe(modo, espera)} />
      </YStack>
      <YStack gap={4} p={12} rounded={10} bg="$fondo">
        <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
          Qué pasa después
        </Text>
        <Paragraph fontSize={14} lineHeight={21} color="$texto">
          Rige desde la próxima emergencia, para todos los turnos. Las que ya están abiertas siguen como empezaron.
        </Paragraph>
      </YStack>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrincipal
          size="$4"
          disabled={cambiar.isPending}
          icon={cambiar.isPending ? <Spinner color="$accionSobre" /> : undefined}
          onPress={guardar}
        >
          <Button.Text color="$accionSobre">Guardar el cambio</Button.Text>
        </BotonPrincipal>
        <Button size="$4" variant="outlined" disabled={cambiar.isPending} onPress={() => setConfirmando(false)}>
          <Button.Text color="$texto">Volver</Button.Text>
        </Button>
      </XStack>
    </VentanaEmergente>
  ) : null

  return (
    <ConPanelLateral panel={panel}>
      <YStack gap={16} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" maxW={760}>
        <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
          Cómo se reparte
        </H2>
        <XStack gap={12} flexWrap="wrap" role="radiogroup" aria-label="Cómo se reparte cada emergencia">
          {(['ASIGNACION', 'DIFUSION'] as const).map((opcion) => (
            <YStack key={opcion} flexGrow={1} flexBasis={260} minW={0}>
              <OpcionElegible
                titulo={MODOS[opcion].titulo}
                detalle={MODOS[opcion].detalle}
                elegida={modo === opcion}
                onElegir={() => setModo(opcion)}
              >
                <YStack pt={8}>
                  <AnimacionDeReparto modo={opcion} />
                </YStack>
              </OpcionElegible>
            </YStack>
          ))}
        </XStack>

        {modo === 'ASIGNACION' ? (
          <YStack gap={6}>
            <Text render="label" id="etiqueta-espera" fontSize={13} fontWeight="500" color="$texto">
              Tiempo para aceptar
            </Text>
            <XStack items="center" gap={8} role="group" aria-labelledby="etiqueta-espera">
              <Button size="$3" aria-label="Cinco segundos menos" disabled={esperaValida && espera <= MINIMO} onPress={() => sumar(-5)}>
                <Button.Text color="$texto">−</Button.Text>
              </Button>
              <Input
                size="$3"
                width={88}
                inputMode="numeric"
                aria-labelledby="etiqueta-espera"
                fontFamily="$mono"
                value={segundos}
                onChange={(evento) => setSegundos(evento.currentTarget.value)}
                borderColor={esperaValida ? '$bordeFuerte' : '$primario'}
              />
              <Button size="$3" aria-label="Cinco segundos más" disabled={esperaValida && espera >= MAXIMO} onPress={() => sumar(5)}>
                <Button.Text color="$texto">+</Button.Text>
              </Button>
              <Text fontSize={13} color="$fueraServicioTexto">
                {esperaValida ? `segundos (${textoDeEspera(espera)})` : 'segundos'}
              </Text>
            </XStack>
            <Paragraph fontSize={12} lineHeight={17} color={esperaValida ? '$textoSecundario' : '$primarioTinteTexto'}>
              Entre 10 segundos y 5 minutos.
            </Paragraph>
          </YStack>
        ) : null}

        <YStack gap={6} p={14} rounded={10} bg="$fondo">
          <Text fontSize={13} fontWeight="600" color="$texto">
            {modo === 'ASIGNACION' ? 'Qué pasa si no acepta a tiempo' : 'Qué pasa en difusión'}
          </Text>
          {MODOS[modo].queHacePasar.map((linea) => (
            <Paragraph key={linea} fontSize={14} lineHeight={21} color="$fueraServicioTexto">
              {`· ${linea}`}
            </Paragraph>
          ))}
        </YStack>

        <XStack items="center" gap={12} flexWrap="wrap">
          <BotonPrincipal
            size="$4"
            disabled={!esperaValida || sinCambios}
            opacity={!esperaValida || sinCambios ? 0.5 : 1}
            onPress={() => setConfirmando(true)}
          >
            <Button.Text color="$accionSobre">Guardar</Button.Text>
          </BotonPrincipal>
          <Text fontSize={12} color="$textoSecundario">
            {ajuste.actualizadoEn
              ? `Último cambio: ${fechaHoraCorta(ajuste.actualizadoEn)}${ajuste.actualizadoPor ? ` · ${ajuste.actualizadoPor}` : ''}`
              : 'Rige el valor de fábrica: nadie lo cambió todavía.'}
          </Text>
        </XStack>
      </YStack>
    </ConPanelLateral>
  )
}

function descripcionDe(modo: ModoDeDespacho, segundos: number) {
  return modo === 'ASIGNACION' ? `${MODOS.ASIGNACION.titulo}, ${textoDeEspera(segundos)} para aceptar` : MODOS.DIFUSION.titulo
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <YStack gap={2}>
      <Text fontSize={12} fontWeight="500" color="$textoSecundario">
        {etiqueta}
      </Text>
      <Text fontSize={14} color="$texto">
        {valor}
      </Text>
    </YStack>
  )
}
