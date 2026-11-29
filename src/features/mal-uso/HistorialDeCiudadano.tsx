import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button, H3, Paragraph, Text, XStack, YStack } from 'tamagui'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { BotonPrimario } from '../../shared/ui/botones'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { BotonPrincipal } from '../../shared/ui/botones'
import { TEXTO_ESTADO_ALERTA, TEXTO_ESTADO_INCIDENTE, TEXTO_MOTIVO_CANCELACION_ALERTA } from '../incidentes/textos'
import type { OtraAlerta } from './api'
import { historialDeCiudadanoQuery } from './queries'

type Props = {
  ciudadanoId: number
  onDecidir: () => void
  onCerrar: () => void
}

/** PB-23: lo que la central revisa antes de decidir sobre una cuenta, al costado de la lista. */
export function HistorialDeCiudadano({ ciudadanoId, onDecidir, onCerrar }: Props) {
  const consulta = useQuery(historialDeCiudadanoQuery(ciudadanoId))

  if (consulta.isPending || consulta.isError) {
    return (
      <PanelLateral titulo="Historial" onCerrar={onCerrar}>
        {consulta.isPending ? (
          <Cargando texto="Cargando el historial…" />
        ) : (
          <ErrorAlCargar error={consulta.error} onReintentar={() => consulta.refetch()} />
        )}
      </PanelLateral>
    )
  }

  const ciudadano = consulta.data
  return (
    <PanelLateral
      titulo={ciudadano.nombre}
      descripcion={`Celular ${ciudadano.telefono} · cuenta ${ciudadano.activo ? 'activa' : 'desactivada'}`}
      onCerrar={onCerrar}
    >
      {ciudadano.activo ? (
        <BotonPrimario size="$4" self="flex-start" onPress={onDecidir}>
          <Button.Text color="$primarioTexto">Desactivar la cuenta</Button.Text>
        </BotonPrimario>
      ) : (
        <BotonPrincipal size="$4" self="flex-start" onPress={onDecidir}>
          <Button.Text color="$accionSobre">Reactivar la cuenta</Button.Text>
        </BotonPrincipal>
      )}

      <Seccion titulo={`Falsas alarmas verificadas (${ciudadano.falsasAlarmas.length})`}>
        {ciudadano.falsasAlarmas.length === 0 ? (
          <Vacio>Ninguna.</Vacio>
        ) : (
          ciudadano.falsasAlarmas.map((falsa) => (
            <Renglon key={falsa.alertaId}>
              <XStack gap={10} items="center" flexWrap="wrap">
                <Text fontSize={14} fontWeight="600" color="$texto">
                  {fechaHoraCorta(falsa.fechaHora)}
                </Text>
                <EnlaceAlCaso id={falsa.incidenteId} />
              </XStack>
              <Paragraph fontSize={14} lineHeight={20} color="$texto">
                {falsa.fundamento ?? 'Sin fundamento escrito.'}
              </Paragraph>
              <Text fontSize={12} lineHeight={16} color="$textoSecundario">
                {`Verificó ${falsa.verificadaPor}${falsa.fechaCierre ? ` · ${fechaHoraCorta(falsa.fechaCierre)}` : ''}`}
                {falsa.retiradaComo ? ` · además la retiró: ${TEXTO_MOTIVO_CANCELACION_ALERTA[falsa.retiradaComo].toLowerCase()}` : ''}
              </Text>
            </Renglon>
          ))
        )}
      </Seccion>

      <Seccion titulo={`Otras alertas (${ciudadano.otrasAlertas.length})`} ayuda="Atendidas, retiradas por él o cerradas por otra causa. No cuentan como falsa alarma.">
        {ciudadano.otrasAlertas.length === 0 ? (
          <Vacio>Ninguna.</Vacio>
        ) : (
          ciudadano.otrasAlertas.map((alerta) => (
            <Renglon key={alerta.alertaId}>
              <XStack gap={10} items="center" flexWrap="wrap">
                <Text fontSize={14} fontWeight="600" color="$texto">
                  {fechaHoraCorta(alerta.fechaHora)}
                </Text>
                <EnlaceAlCaso id={alerta.incidenteId} />
              </XStack>
              <Text fontSize={13} lineHeight={18} color="$textoSecundario">
                {queFueDeLaAlerta(alerta)}
              </Text>
            </Renglon>
          ))
        )}
      </Seccion>

      <Seccion titulo="Historial de la cuenta">
        {ciudadano.sanciones.length === 0 ? (
          <Vacio>Nunca se desactivó.</Vacio>
        ) : (
          ciudadano.sanciones.map((sancion, i) => (
            <Renglon key={`${sancion.fechaHora}-${i}`}>
              <XStack gap={10} items="center" flexWrap="wrap">
                <Insignia tono={sancion.tipo === 'DESACTIVACION' ? 'gris' : 'contorno'}>
                  {sancion.tipo === 'DESACTIVACION' ? 'Desactivada' : 'Reactivada'}
                </Insignia>
                <Text fontSize={12} color="$textoSecundario">
                  {`${fechaHoraCorta(sancion.fechaHora)} · ${sancion.administrador}`}
                </Text>
              </XStack>
              <Paragraph fontSize={14} lineHeight={20} color="$texto">
                {sancion.motivo}
              </Paragraph>
            </Renglon>
          ))
        )}
      </Seccion>
    </PanelLateral>
  )
}

function queFueDeLaAlerta(alerta: OtraAlerta) {
  const caso = `El caso terminó: ${TEXTO_ESTADO_INCIDENTE[alerta.estadoIncidente].toLowerCase()}.`
  return alerta.motivoRetiro
    ? `La retiró: ${TEXTO_MOTIVO_CANCELACION_ALERTA[alerta.motivoRetiro].toLowerCase()}. ${caso}`
    : `Alerta ${TEXTO_ESTADO_ALERTA[alerta.estado].toLowerCase()}. ${caso}`
}

function EnlaceAlCaso({ id }: { id: number }) {
  return (
    <Link to="/incidentes/$incidenteId" params={{ incidenteId: id }} search={{}}>
      <Text fontSize={13} fontWeight="500" color="$texto" textDecorationLine="underline">
        Ver el caso
      </Text>
    </Link>
  )
}

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) {
  return (
    <YStack gap={4}>
      <H3 color="$texto" fontSize={14} lineHeight={20} fontWeight="600">
        {titulo}
      </H3>
      {ayuda ? (
        <Text fontSize={12} lineHeight={16} color="$textoSecundario">
          {ayuda}
        </Text>
      ) : null}
      <YStack>{children}</YStack>
    </YStack>
  )
}

function Renglon({ children }: { children: ReactNode }) {
  return (
    <YStack gap={4} py={10} borderTopWidth={1} borderColor="$borde">
      {children}
    </YStack>
  )
}

function Vacio({ children }: { children: ReactNode }) {
  return (
    <Text fontSize={13} color="$textoSecundario">
      {children}
    </Text>
  )
}
