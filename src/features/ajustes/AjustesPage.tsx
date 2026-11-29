import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { H2, Paragraph, Text, XStack, YStack } from 'tamagui'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { centrosSaludTodosQuery } from '../centros-salud/queries'
import { tarifasQuery } from '../cobros/queries'
import { bolivianos } from '../cobros/textos'
import { ajusteDeDespachoQuery } from '../coordinacion/queries'
import { medicionesQuery } from '../medicion/queries'
import { resumenDe } from '../medicion/veredicto'
import { borradorDeProtocoloQuery, protocoloVigenteQuery } from '../protocolo/queries'

type Destino = '/ajustes/reparto' | '/protocolo' | '/mediciones' | '/centros-salud' | '/tarifas'

/** Lo que se toca poco: cambia cómo trabaja toda la central. Lo de todos los días está en Operación. */
export function AjustesPage() {
  return (
    <>
      <EncabezadoPagina
        titulo="Ajustes"
        descripcion="Se tocan poco y cambian cómo trabaja toda la central. Lo de todos los días está en Operación."
      />
      <Grupo titulo="Cómo trabaja el agente">
        <Mosaico to="/ajustes/reparto" titulo="Reparto de emergencias" detalle="A qué ambulancia se le ofrece cada emergencia.">
          <ValorDelReparto />
        </Mosaico>
        <Mosaico to="/protocolo" titulo="Protocolo de respuesta" detalle="Qué se pregunta a quien avisa y qué se manda en cada emergencia.">
          <ValorDelProtocolo />
        </Mosaico>
        <Mosaico to="/mediciones" titulo="Qué tan bien decide el agente" detalle="Pruebas con casos cuya respuesta ya se conoce.">
          <ValorDeLaCalidad />
        </Mosaico>
      </Grupo>
      <Grupo titulo="Datos del servicio">
        <Mosaico to="/centros-salud" titulo="Centros de salud" detalle="A dónde se puede llevar a un paciente.">
          <ValorDeLosCentros />
        </Mosaico>
        <Mosaico to="/tarifas" titulo="Tarifas" detalle="Cuánto se cobra de referencia por cada servicio.">
          <ValorDeLasTarifas />
        </Mosaico>
      </Grupo>
      <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
        Queda anotado quién cambió el reparto y quién cargó cada tarifa.
      </Paragraph>
    </>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <YStack gap={12}>
      <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
        {titulo}
      </H2>
      <XStack gap={12} flexWrap="wrap">
        {children}
      </XStack>
    </YStack>
  )
}

function Mosaico({ to, titulo, detalle, children }: { to: Destino; titulo: string; detalle: string; children: ReactNode }) {
  return (
    <Link to={to} style={{ textDecoration: 'none', flexGrow: 1, flexBasis: 260, minWidth: 0 }}>
      <YStack height="100%" gap={6} px={20} py={18} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" hoverStyle={{ borderColor: '$bordeFuerte' }}>
        <Text fontSize={15} fontWeight="600" color="$texto">
          {titulo}
        </Text>
        <Text fontSize={13} lineHeight={18} color="$textoSecundario">
          {detalle}
        </Text>
        <Text fontSize={13} lineHeight={18} fontWeight="500" color="$texto">
          {children}
        </Text>
      </YStack>
    </Link>
  )
}

function ValorDelReparto() {
  const ajuste = useQuery(ajusteDeDespachoQuery()).data
  if (!ajuste) {
    return '—'
  }
  return ajuste.modo === 'ASIGNACION' ? `Asignación con confirmación · ${ajuste.segundosConfirmacion} s para aceptar` : 'Difusión a todas las de turno'
}

function ValorDelProtocolo() {
  const vigente = useQuery(protocoloVigenteQuery()).data
  const borrador = useQuery(borradorDeProtocoloQuery()).data
  const base = vigente
    ? `Versión ${vigente.version} vigente${vigente.publicadoEn ? ` desde el ${fechaHoraCorta(vigente.publicadoEn)}` : ''}`
    : 'Sin versión publicada'
  return borrador ? `${base} · hay un borrador sin publicar` : base
}

function ValorDeLaCalidad() {
  const mediciones = useQuery(medicionesQuery()).data
  const ultima = mediciones?.find((medicion) => medicion.estado === 'HECHA')
  if (!mediciones) {
    return '—'
  }
  return ultima ? `Última prueba el ${fechaHoraCorta(ultima.creadaEn)} · ${resumenDe(ultima)?.toLowerCase()}` : 'Todavía no se probó'
}

function ValorDeLosCentros() {
  const centros = useQuery(centrosSaludTodosQuery()).data
  if (!centros) {
    return '—'
  }
  const activos = centros.filter((centro) => centro.activo).length
  return activos === 1 ? '1 centro activo' : `${activos} centros activos`
}

function ValorDeLasTarifas() {
  const tarifas = useQuery(tarifasQuery()).data
  if (!tarifas) {
    return '—'
  }
  const texto = (monto: number | undefined) => (monto === undefined ? 'sin tarifa' : bolivianos(monto))
  return `Emergencia ${texto(tarifas.emergencia?.monto)} · Traslado ${texto(tarifas.traslado?.monto)}`
}
