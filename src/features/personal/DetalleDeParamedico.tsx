import type { ReactNode } from 'react'
import { H3, Paragraph, Text, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { HistorialDeAsignaciones } from '../asignaciones/HistorialDeAsignaciones'
import { Accion } from '../flota/DetalleDeAmbulancia'
import type { Paramedico } from './api'
import { EstadoDeLaApp } from './EstadoDeLaApp'

export type AccionDeParamedico = 'editar' | 'asignar' | 'codigo' | 'cerrarTurno' | 'quitar' | 'baja' | 'alta'

type Props = {
  paramedico: Paramedico
  /** Si su ambulancia está atendiendo: con una salida en curso no se le puede cerrar el turno. */
  ambulanciaAtendiendo: boolean
  onAccion: (accion: AccionDeParamedico) => void
  onCerrar: () => void
}

const EN_TURNO = 'Está de turno: primero hay que cerrarle el turno.'

/** El detalle de un paramédico con solo lo que se puede hacer hoy; lo demás, apagado con el porqué. */
export function DetalleDeParamedico({ paramedico, ambulanciaAtendiendo, onAccion, onCerrar }: Props) {
  const asignacion = paramedico.asignacionVigente
  const enTurno = paramedico.enTurno ? EN_TURNO : null

  return (
    <PanelLateral titulo={paramedico.nombreCompleto} descripcion={`Celular ${paramedico.telefono}`} onCerrar={onCerrar}>
      {!paramedico.activo ? (
        <Bloque titulo="Dado de baja">
          <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
            No puede entrar a su app ni abrir turno. Su ambulancia asignada y su historial se conservan.
          </Paragraph>
          <Accion
            etiqueta="Volver a dar de alta"
            ayuda="Si mientras tanto otro paramédico activo tomó su celular, no se va a poder."
            onPress={() => onAccion('alta')}
          />
        </Bloque>
      ) : null}

      <Bloque titulo="Datos">
        {paramedico.activo ? <Accion etiqueta="Corregir nombre y celular" onPress={() => onAccion('editar')} /> : null}
      </Bloque>

      <Bloque titulo="Ambulancia">
        <Text fontSize={14} color="$texto">
          {asignacion
            ? `${nombreDeAmbulancia(asignacion.placa)}, desde el ${fechaHoraCorta(asignacion.fechaInicio)}.`
            : 'No tiene ambulancia: sin una no puede abrir turno ni recibir avisos.'}
        </Text>
        {paramedico.activo ? (
          <>
            <Accion etiqueta={asignacion ? 'Cambiar de ambulancia' : 'Asignar a una ambulancia'} motivo={enTurno} onPress={() => onAccion('asignar')} />
            {asignacion ? <Accion etiqueta="Quitar de la ambulancia" peligro motivo={enTurno} onPress={() => onAccion('quitar')} /> : null}
          </>
        ) : null}
      </Bloque>

      <Bloque titulo="Turno">
        <Text fontSize={14} color="$texto">
          {paramedico.enTurno ? `De turno en la ${nombreDeAmbulancia(asignacion?.placa ?? '')}.` : 'Fuera de turno.'}
        </Text>
        {paramedico.enTurno ? (
          <Accion
            etiqueta="Cerrar turno olvidado"
            ayuda="Para quien se fue sin cerrarlo desde su app."
            motivo={ambulanciaAtendiendo ? 'Su ambulancia está atendiendo: no se le puede cerrar el turno a mitad de una salida.' : null}
            onPress={() => onAccion('cerrarTurno')}
          />
        ) : null}
      </Bloque>

      <Bloque titulo="App del paramédico">
        <EstadoDeLaApp paramedico={paramedico} />
        <Accion
          etiqueta="Generar código de activación"
          ayuda="Para activar la app la primera vez, en un teléfono nuevo o con el PIN olvidado o bloqueado."
          motivo={!paramedico.activo ? 'Está dado de baja: primero hay que darlo de alta.' : enTurno}
          onPress={() => onAccion('codigo')}
        />
      </Bloque>

      {paramedico.activo ? (
        <Bloque titulo="Dar de baja">
          <Accion etiqueta="Dar de baja" peligro motivo={enTurno} onPress={() => onAccion('baja')} />
        </Bloque>
      ) : null}

      <Bloque titulo="Ambulancias en las que estuvo">
        <HistorialDeAsignaciones sujeto={{ tipo: 'paramedico', id: paramedico.id }} />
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
