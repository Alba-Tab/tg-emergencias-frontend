import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Text, YStack } from 'tamagui'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { FilaTabla, Tabla, TablaVacia, type ColumnaTabla } from '../../shared/ui/Tabla'
import { DecisionDeCuenta } from './DecisionDeCuenta'
import { HistorialDeCiudadano } from './HistorialDeCiudadano'
import { ciudadanosConFalsasAlarmasQuery, historialDeCiudadanoQuery } from './queries'
import { Paginacion } from '../../shared/paginacion/Paginacion'
import { usePaginaLocal } from '../../shared/paginacion/usePaginaLocal'

const COLUMNAS: ColumnaTabla[] = [
  { titulo: 'Ciudadano', anchoMinimo: 180 },
  { titulo: 'Celular', ancho: 140 },
  { titulo: 'Falsas alarmas', ancho: 120, alinearDerecha: true },
  { titulo: 'La última', ancho: 150, ocultarEnPantallaChica: true },
  { titulo: 'Cuenta', ancho: 120 },
  { titulo: '', ancho: 128, alinearDerecha: true },
]

type Panel = { tipo: 'ver' | 'decidir'; id: number }

/**
 * PB-23: quiénes tienen falsas alarmas verificadas, los que más primero. Solo cuentan los casos que la central cerró
 * como falsa alarma con su fundamento: retirar un pedido no lo es.
 */
export function MalUsoPage() {
  const ciudadanos = useQuery(ciudadanosConFalsasAlarmasQuery())
  const paginado = usePaginaLocal(ciudadanos.data ?? [], 15)
  const [panel, setPanel] = useState<Panel | null>(null)
  const historial = useQuery({ ...historialDeCiudadanoQuery(panel?.id ?? 0), enabled: panel?.tipo === 'decidir' })

  const contenidoDelPanel =
    panel === null ? null : panel.tipo === 'decidir' && historial.data ? (
      <DecisionDeCuenta
        key={panel.id}
        ciudadano={historial.data}
        onListo={() => setPanel({ tipo: 'ver', id: panel.id })}
        onVolver={() => setPanel({ tipo: 'ver', id: panel.id })}
      />
    ) : (
      <HistorialDeCiudadano
        key={panel.id}
        ciudadanoId={panel.id}
        onDecidir={() => setPanel({ tipo: 'decidir', id: panel.id })}
        onCerrar={() => setPanel(null)}
      />
    )

  return (
    <ConPanelLateral panel={contenidoDelPanel}>
      <EncabezadoPagina
        titulo="Ciudadanos"
        descripcion="Solo aparecen quienes tienen al menos una falsa alarma verificada por la central. Abre uno para ver cómo se verificó cada una y decidir sobre su cuenta."
      />

      {ciudadanos.isPending ? (
        <Cargando texto="Cargando…" />
      ) : ciudadanos.isError ? (
        <ErrorAlCargar error={ciudadanos.error} onReintentar={() => ciudadanos.refetch()} />
      ) : (
        <YStack gap={16}>
          <Tabla columnas={COLUMNAS}>
            {ciudadanos.data.length === 0 ? (
              <TablaVacia>Nadie tiene falsas alarmas verificadas.</TablaVacia>
            ) : (
              paginado.visibles.map((ciudadano) => (
                <FilaTabla key={ciudadano.id} columnas={COLUMNAS} atenuada={!ciudadano.activo}>
                  <Text fontSize={14} fontWeight="500" color="$texto">
                    {ciudadano.nombre}
                  </Text>
                  <Text fontFamily="$mono" fontSize={13} color="$texto">
                    {ciudadano.telefono}
                  </Text>
                  <Text fontFamily="$mono" fontSize={14} fontWeight="600" color="$texto" text="right">
                    {ciudadano.falsasAlarmas}
                  </Text>
                  <Text fontSize={14} color="$textoSecundario">
                    {fechaHoraCorta(ciudadano.ultimaFalsaAlarma)}
                  </Text>
                  {ciudadano.activo ? <Insignia tono="contorno">Activa</Insignia> : <Insignia tono="gris">Desactivada</Insignia>}
                  <Button
                    size="$3"
                    variant="outlined"
                    aria-label={`Ver el historial de ${ciudadano.nombre}`}
                    onPress={() => setPanel({ tipo: 'ver', id: ciudadano.id })}
                  >
                    <Button.Text color="$texto">Ver historial</Button.Text>
                  </Button>
                </FilaTabla>
              ))
            )}
          </Tabla>
          <Paginacion
            pagina={paginado.pagina}
            totalPaginas={paginado.totalPaginas}
            totalElementos={paginado.totalElementos}
            enEstaPagina={paginado.visibles.length}
            desde={paginado.desde}
            nombre={['ciudadano', 'ciudadanos']}
            onIrA={paginado.irA}
          />
        </YStack>
      )}
    </ConPanelLateral>
  )
}
