import { useQuery } from '@tanstack/react-query'
import { Button, Paragraph, XStack } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { Cargando } from '../../shared/ui/EstadosDeCarga'
import type { AlertaDeIncidente } from '../incidentes/api'
import { useAvisoDeResumen } from './avisos'
import { EvidenciasDelIncidente } from './EvidenciasDelIncidente'
import { LoQueSeSabe } from './LoQueSeSabe'
import { resumenDelIncidenteQuery } from './queries'

type Props = {
  incidenteId: number
  alertas: AlertaDeIncidente[]
}

/**
 * La pestaña "Lo que se sabe" del caso: lo que arma la IA con lo que mandaron quienes avisaron. Se mantiene al día
 * sola: cuando Firebase avisa que hay una versión nueva, se vuelve a pedir.
 */
export function LoQueSeSabeDelIncidente({ incidenteId, alertas }: Props) {
  const consulta = useQuery(resumenDelIncidenteQuery(incidenteId))
  useAvisoDeResumen(incidenteId, consulta.data?.version)

  if (consulta.isPending) {
    return <Cargando texto="Cargando lo que se sabe…" />
  }
  if (consulta.isError) {
    return <ErrorDelResumen error={consulta.error} onReintentar={() => consulta.refetch()} />
  }

  const datos = consulta.data
  if (datos.resumen === null || datos.version === null) {
    const analizando = datos.evidencias.some((evidencia) => evidencia.estado === 'SUBIDA')
    return (
      <Paragraph fontSize={14} lineHeight={20} color="$textoSecundario">
        {analizando
          ? 'Todavía no hay resumen: se están analizando las fotos y audios, y aparece acá apenas esté.'
          : 'Todavía no hay resumen. Lo que contó cada persona está en "Quiénes avisaron".'}
      </Paragraph>
    )
  }
  return <LoQueSeSabe datos={{ ...datos, resumen: datos.resumen, version: datos.version }} alertas={alertas} />
}

/** La pestaña "Fotos y audios": los archivos tal cual, no solo a través del resumen. */
export function FotosYAudiosDelIncidente({ incidenteId, alertas }: Props) {
  const consulta = useQuery(resumenDelIncidenteQuery(incidenteId))

  if (consulta.isPending) {
    return <Cargando texto="Cargando las fotos y audios…" />
  }
  if (consulta.isError) {
    return <ErrorDelResumen error={consulta.error} onReintentar={() => consulta.refetch()} />
  }
  if (consulta.data.evidencias.length === 0) {
    return (
      <Paragraph fontSize={14} lineHeight={20} color="$textoSecundario">
        Nadie mandó fotos ni audios de este caso.
      </Paragraph>
    )
  }
  return (
    <EvidenciasDelIncidente evidencias={consulta.data.evidencias} usadas={consulta.data.evidenciasUsadas} alertas={alertas} />
  )
}

function ErrorDelResumen({ error, onReintentar }: { error: unknown; onReintentar: () => void }) {
  return (
    <XStack items="center" justify="space-between" gap={16} flexWrap="wrap">
      <Paragraph fontSize={14} lineHeight={20} color="$texto">
        No se pudo cargar. {mensajeDeError(error)}
      </Paragraph>
      <Button size="$3" variant="outlined" onPress={onReintentar}>
        Reintentar
      </Button>
    </XStack>
  )
}
