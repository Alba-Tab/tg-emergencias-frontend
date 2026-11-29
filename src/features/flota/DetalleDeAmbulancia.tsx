import type { ReactNode } from 'react'
import { Button, H3, Paragraph, Text, XStack, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { Insignia } from '../../shared/ui/Insignia'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { HistorialDeAsignaciones } from '../asignaciones/HistorialDeAsignaciones'
import type { Paramedico } from '../personal/api'
import { DETALLE_TIPO_UNIDAD, TEXTO_TIPO_UNIDAD, type Ambulancia } from './api'
import { EstadoAmbulancia } from './EstadoAmbulancia'
import { BotonSecundario } from '../../shared/ui/botones'

export type AccionDeAmbulancia = 'fuera' | 'servicio' | 'baja' | 'alta'

/** Qué significa cada estado para el operador, en una frase. */
const QUE_SIGNIFICA = {
  SIN_TURNO: 'Está sana pero nadie abrió turno en ella: no recibe emergencias ni traslados.',
  DISPONIBLE: 'Tiene gente de turno y está libre. Si se le está ofreciendo un caso, sigue disponible hasta que acepte.',
  EN_ATENCION: 'Está atendiendo una emergencia o un traslado.',
  FUERA_DE_SERVICIO: 'Está parada por una avería o un control. No recibe nada hasta volver a servicio.',
} as const

type Props = {
  ambulancia: Ambulancia
  tripulacion: Paramedico[]
  onEditar: () => void
  onAccion: (accion: AccionDeAmbulancia) => void
  onCerrar: () => void
}

/** El detalle de una ambulancia con solo las acciones que su estado permite; las otras, con el porqué. */
export function DetalleDeAmbulancia({ ambulancia, tripulacion, onEditar, onAccion, onCerrar }: Props) {
  const atendiendo = ambulancia.estado === 'EN_ATENCION'
  const motivoBaja = atendiendo
    ? 'Para darla de baja no puede estar atendiendo.'
    : ambulancia.tripulantesEnTurno > 0
      ? 'Para darla de baja no puede haber nadie de turno adentro: ciérrales el turno en Personal.'
      : null

  return (
    <PanelLateral titulo={nombreDeAmbulancia(ambulancia.placa)} descripcion={TEXTO_TIPO_UNIDAD[ambulancia.tipoUnidad]} onCerrar={onCerrar}>
      <Bloque titulo="Estado">
        <XStack gap={8} flexWrap="wrap">
          <EstadoAmbulancia estado={ambulancia.estado} />
          {ambulancia.activa ? null : <Insignia tono="contorno">Dada de baja</Insignia>}
        </XStack>
        <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
          {ambulancia.activa
            ? QUE_SIGNIFICA[ambulancia.estado]
            : 'No se ofrece para la operación. Sus asignaciones y atenciones se conservan.'}
        </Paragraph>
      </Bloque>

      <Bloque titulo="Qué puede hacer">
        <Paragraph fontSize={13} lineHeight={19} color="$texto">
          {DETALLE_TIPO_UNIDAD[ambulancia.tipoUnidad]}
        </Paragraph>
      </Bloque>

      <Bloque titulo="Tripulación asignada">
        {tripulacion.length === 0 ? (
          <Text fontSize={13} color="$textoSecundario">
            Nadie asignado. Se asigna desde Personal.
          </Text>
        ) : (
          tripulacion.map((paramedico) => (
            <XStack key={paramedico.id} items="center" justify="space-between" gap={8}>
              <Text fontSize={14} color="$texto">
                {paramedico.nombreCompleto}
              </Text>
              <Text fontSize={12} color="$textoSecundario">
                {paramedico.enTurno ? 'De turno' : 'Fuera de turno'}
              </Text>
            </XStack>
          ))
        )}
      </Bloque>

      <Bloque titulo="Acciones">
        {ambulancia.activa ? (
          <YStack gap={8}>
            <Accion etiqueta="Corregir placa y tipo" onPress={onEditar} />
            {ambulancia.estado === 'FUERA_DE_SERVICIO' ? (
              <Accion
                etiqueta="Volver a servicio"
                ayuda="También la puede volver a servicio su tripulación desde la app."
                onPress={() => onAccion('servicio')}
              />
            ) : (
              <Accion
                etiqueta="Marcar fuera de servicio"
                peligro
                motivo={atendiendo ? 'Está atendiendo: primero tiene que terminar o cancelar esa salida.' : null}
                onPress={() => onAccion('fuera')}
              />
            )}
            <Accion etiqueta="Dar de baja" peligro motivo={motivoBaja} onPress={() => onAccion('baja')} />
          </YStack>
        ) : (
          <Accion etiqueta="Volver a activar" ayuda="Vuelve con el estado que tenía al darla de baja." onPress={() => onAccion('alta')} />
        )}
      </Bloque>

      <Bloque titulo="Quiénes estuvieron asignados">
        <HistorialDeAsignaciones sujeto={{ tipo: 'ambulancia', id: ambulancia.id }} />
      </Bloque>
    </PanelLateral>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <YStack gap={8}>
      <H3 color="$texto" fontSize={14} lineHeight={20} fontWeight="600">
        {titulo}
      </H3>
      {children}
    </YStack>
  )
}

/** Una acción del panel. Si no se puede ahora, queda apagada con el porqué y cómo destrabarla. */
export function Accion({
  etiqueta,
  ayuda,
  motivo = null,
  peligro = false,
  onPress,
}: {
  etiqueta: string
  ayuda?: string
  motivo?: string | null
  /** Dar de baja, sacar de servicio: contorno con texto rojo, porque la confirmación que sigue es una decisión. */
  peligro?: boolean
  onPress: () => void
}) {
  const bloqueada = motivo !== null
  return (
    <YStack gap={4}>
      {peligro || bloqueada ? (
        <Button size="$4" justify="flex-start" variant="outlined" disabled={bloqueada} opacity={bloqueada ? 0.55 : 1} onPress={onPress}>
          <Button.Text color={peligro && !bloqueada ? '$primarioTinteTexto' : '$texto'}>{etiqueta}</Button.Text>
        </Button>
      ) : (
        <BotonSecundario size="$4" justify="flex-start" onPress={onPress}>
          <Button.Text color="$accionTexto">{etiqueta}</Button.Text>
        </BotonSecundario>
      )}
      {motivo || ayuda ? (
        <Paragraph fontSize={12} lineHeight={16} color="$textoSecundario">
          {motivo ?? ayuda}
        </Paragraph>
      ) : null}
    </YStack>
  )
}
