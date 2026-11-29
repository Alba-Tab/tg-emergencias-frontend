import { useForm } from '@tanstack/react-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Input, Label, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { z } from 'zod'
import { mensajeDeError } from '../../shared/api/cliente'
import { comoDia, fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar, MensajeDeCampo, textoDeErrores } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import { OpcionElegible } from '../../shared/ui/OpcionElegible'
import { ConPanelLateral, PanelLateral } from '../../shared/ui/PanelLateral'
import { FilaTabla, Tabla, TablaVacia, type ColumnaTabla } from '../../shared/ui/Tabla'
import { BotonPrincipal } from '../../shared/ui/botones'
import { VolverAAjustes } from '../ajustes/VolverAAjustes'
import type { Tarifa, TipoServicio } from './api'
import { registrarTarifaMutation, tarifasQuery } from './queries'
import { bolivianos, TEXTO_TIPO_SERVICIO } from './textos'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

const COLUMNAS: ColumnaTabla[] = [
  { titulo: 'Servicio', ancho: 130 },
  { titulo: 'Monto', ancho: 140, alinearDerecha: true },
  { titulo: 'Rige desde', ancho: 200 },
  { titulo: 'Registró' },
  { titulo: 'Cuándo', ancho: 140, ocultarEnPantallaChica: true },
]

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** "1 dic 2026" a partir de "2026-12-01", sin pasar por la zona horaria. */
function dia(iso: string) {
  const [anio, mes, diaDelMes] = iso.split('-').map(Number)
  return `${diaDelMes} ${MESES[mes - 1]} ${anio}`
}

/**
 * PB-29: lo que se cobra de referencia por cada servicio. La tarifa solo orienta al cobrar: cada cobro guarda su propio
 * importe. Las tarifas no se corrigen ni se borran; una nueva rige desde su día.
 */
export function TarifasPage() {
  const tarifas = useQuery(tarifasQuery())
  const [nueva, setNueva] = useState(false)
  const hoy = comoDia(new Date())

  return (
    <>
      <VolverAAjustes />
      <EncabezadoPagina
        titulo="Tarifas"
        descripcion="Lo que se cobra de referencia por cada servicio. Cada cobro guarda su propio importe: cambiar la tarifa no toca lo ya cobrado."
        accion={
          <BotonPrincipal size="$4" onPress={() => setNueva(true)}>
            <Button.Text color="$accionSobre">Nueva tarifa</Button.Text>
          </BotonPrincipal>
        }
      />

      <ConPanelLateral panel={nueva ? <PanelNuevaTarifa onCerrar={() => setNueva(false)} /> : null}>
        {tarifas.isPending ? (
          <Cargando texto="Cargando las tarifas…" />
        ) : tarifas.isError ? (
          <ErrorAlCargar error={tarifas.error} onReintentar={() => tarifas.refetch()} />
        ) : (
          <YStack gap={16}>
            <XStack gap={12} flexWrap="wrap">
              {(['EMERGENCIA', 'TRASLADO'] as const).map((tipo) => (
                <Vigente
                  key={tipo}
                  tipo={tipo}
                  tarifa={tipo === 'EMERGENCIA' ? tarifas.data.emergencia : tarifas.data.traslado}
                  proxima={tarifas.data.historial.find((t) => t.tipoServicio === tipo && t.vigenteDesde > hoy) ?? null}
                />
              ))}
            </XStack>
            <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
              Las tarifas no se corrigen ni se borran. Si hay dos para el mismo día, rige la última que se registró.
            </Paragraph>
            <Tabla columnas={COLUMNAS}>
              {tarifas.data.historial.length === 0 ? (
                <TablaVacia>Todavía no se cargó ninguna tarifa.</TablaVacia>
              ) : (
                tarifas.data.historial.map((tarifa) => (
                  <FilaTabla key={tarifa.id} columnas={COLUMNAS} alto={52}>
                    <Text fontSize={14} color="$texto">
                      {TEXTO_TIPO_SERVICIO[tarifa.tipoServicio]}
                    </Text>
                    <Text fontFamily="$mono" fontSize={14} color="$texto" text="right">
                      {bolivianos(tarifa.monto)}
                    </Text>
                    <YStack gap={2}>
                      <Text fontSize={14} color="$texto">
                        {dia(tarifa.vigenteDesde)}
                      </Text>
                      {tarifa.vigenteDesde > hoy ? <Insignia tono="contorno">Todavía no rige</Insignia> : null}
                    </YStack>
                    <Text fontSize={14} color="$texto" numberOfLines={1}>
                      {tarifa.registradaPor}
                    </Text>
                    <Text fontSize={13} color="$textoSecundario">
                      {fechaHoraCorta(tarifa.fechaRegistro)}
                    </Text>
                  </FilaTabla>
                ))
              )}
            </Tabla>
          </YStack>
        )}
      </ConPanelLateral>
    </>
  )
}

function Vigente({ tipo, tarifa, proxima }: { tipo: TipoServicio; tarifa: Tarifa | null; proxima: Tarifa | null }) {
  return (
    <YStack flexGrow={1} flexBasis={240} minW={0} gap={4} p={16} rounded={12} bg="$superficie" borderWidth={1} borderColor="$borde">
      <Text fontSize={13} color="$textoSecundario">
        {`${TEXTO_TIPO_SERVICIO[tipo]}, hoy`}
      </Text>
      <Text fontSize={28} lineHeight={36} fontWeight="600" color={tarifa ? '$texto' : '$textoSecundario'}>
        {tarifa ? bolivianos(tarifa.monto) : 'Sin tarifa'}
      </Text>
      <Text fontSize={13} color="$textoSecundario">
        {tarifa ? `Rige desde el ${dia(tarifa.vigenteDesde)} · la cargó ${tarifa.registradaPor}` : 'Carga una para tenerla de referencia al cobrar.'}
      </Text>
      {proxima ? (
        <Text fontSize={13} color="$texto">
          {`Desde el ${dia(proxima.vigenteDesde)} pasa a ${bolivianos(proxima.monto)}.`}
        </Text>
      ) : null}
    </YStack>
  )
}

const esquema = z.object({
  tipoServicio: z.enum(['EMERGENCIA', 'TRASLADO'], { message: 'Elige el servicio.' }),
  monto: z
    .string()
    .trim()
    .regex(/^\d{1,8}([.,]\d{1,2})?$/, 'Escribe el monto en bolivianos, con dos decimales como mucho.'),
  vigenteDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige desde qué día rige.'),
})

type Pedido = { tipoServicio: TipoServicio; monto: number; vigenteDesde: string }

/** La tarifa nueva se carga y después se confirma: cambia la referencia de todos los cobros desde ese día. */
function PanelNuevaTarifa({ onCerrar }: { onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const registrar = useMutation(registrarTarifaMutation(queryClient))
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const hoy = comoDia(new Date())

  const form = useForm({
    defaultValues: { tipoServicio: '' as TipoServicio, monto: '', vigenteDesde: hoy },
    validators: { onSubmit: esquema },
    onSubmit: ({ value }) => {
      const v = esquema.parse(value)
      setPedido({ tipoServicio: v.tipoServicio, monto: Number(v.monto.replace(',', '.')), vigenteDesde: v.vigenteDesde })
    },
  })

  function confirmar(p: Pedido) {
    registrar.mutate(p, {
      onSuccess: () => {
        toast.show('Tarifa registrada', {
          message: `${TEXTO_TIPO_SERVICIO[p.tipoServicio]}: ${bolivianos(p.monto)} desde el ${dia(p.vigenteDesde)}.`,
        })
        onCerrar()
      },
      onError: (error) => toast.show('No se pudo registrar la tarifa', { message: mensajeDeError(error) }),
    })
  }

  // La confirmación flota encima del formulario, que queda atrás con lo cargado.
  function confirmacion() {
    if (!pedido) {
      return null
    }
    return (
      <VentanaEmergente titulo="Confirmar la nueva tarifa" onCerrar={() => setPedido(null)} bloqueada={registrar.isPending}>
        <YStack gap={4}>
          <Text fontSize={13} color="$textoSecundario">
            {TEXTO_TIPO_SERVICIO[pedido.tipoServicio]}
          </Text>
          <Text fontSize={26} lineHeight={32} fontWeight="600" color="$texto">
            {bolivianos(pedido.monto)}
          </Text>
          <Text fontSize={14} color="$texto">{`Rige desde el ${dia(pedido.vigenteDesde)}`}</Text>
        </YStack>
        <YStack gap={4} p={12} rounded={10} bg="$fondo">
          <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
            Qué pasa después
          </Text>
          <Paragraph fontSize={14} lineHeight={21} color="$texto">
            {pedido.vigenteDesde < hoy
              ? 'Es una fecha pasada: los servicios de esos días la van a mostrar como referencia cuando se cobren. Lo que ya se cobró no cambia.'
              : 'Los servicios desde ese día la muestran como referencia al cobrar. Lo que ya se cobró no cambia.'}
          </Paragraph>
          <Paragraph fontSize={14} lineHeight={21} color="$texto">
            No se puede corregir ni borrar: si te equivocas, carga otra para el mismo día.
          </Paragraph>
        </YStack>
        <XStack gap={8} flexWrap="wrap">
          <BotonPrincipal
            size="$4"
            disabled={registrar.isPending}
            icon={registrar.isPending ? <Spinner color="$accionSobre" /> : undefined}
            onPress={() => confirmar(pedido)}
          >
            <Button.Text color="$accionSobre">Registrar la tarifa</Button.Text>
          </BotonPrincipal>
          <Button size="$4" variant="outlined" disabled={registrar.isPending} onPress={() => setPedido(null)}>
            <Button.Text color="$texto">Volver</Button.Text>
          </Button>
        </XStack>
      </VentanaEmergente>
    )
  }

  return (
    <>
      <PanelLateral titulo="Nueva tarifa" descripcion="No reemplaza a la anterior: rige desde el día que elijas." onCerrar={onCerrar}>
        <form.Field name="tipoServicio">
          {(campo) => (
            <YStack gap={6}>
              <Text fontSize={13} fontWeight="500" color="$texto">
                Servicio
              </Text>
              <YStack role="radiogroup" aria-label="Servicio" gap={8}>
                {(['EMERGENCIA', 'TRASLADO'] as const).map((tipo) => (
                  <OpcionElegible
                    key={tipo}
                    titulo={TEXTO_TIPO_SERVICIO[tipo]}
                    elegida={campo.state.value === tipo}
                    onElegir={() => campo.handleChange(tipo)}
                  />
                ))}
              </YStack>
              <MensajeDeCampo texto={textoDeErrores(campo.state.meta.errors)} />
            </YStack>
          )}
        </form.Field>

        <form.Field name="monto">
          {(campo) => (
            <YStack gap={6}>
              <Label htmlFor="monto-tarifa" color="$texto" fontSize={13} fontWeight="500">
                Monto en bolivianos
              </Label>
              <Input
                id="monto-tarifa"
                size="$4"
                fontFamily="$mono"
                inputMode="decimal"
                placeholder="350,00"
                value={campo.state.value}
                onChange={(e) => campo.handleChange(e.currentTarget.value)}
                onBlur={campo.handleBlur}
                borderColor={campo.state.meta.isValid ? '$bordeFuerte' : '$primario'}
              />
              <MensajeDeCampo texto={textoDeErrores(campo.state.meta.errors)} />
            </YStack>
          )}
        </form.Field>

        <form.Field name="vigenteDesde">
          {(campo) => (
            <YStack gap={6}>
              <Label htmlFor="vigente-desde" color="$texto" fontSize={13} fontWeight="500">
                Rige desde
              </Label>
              <input
                id="vigente-desde"
                type="date"
                value={campo.state.value}
                onChange={(e) => campo.handleChange(e.currentTarget.value)}
                style={{
                  height: 44,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid var(--bordeFuerte)',
                  background: 'var(--superficie)',
                  color: 'var(--texto)',
                  font: 'inherit',
                  fontSize: 14,
                }}
              />
              <Text fontSize={12} lineHeight={16} color="$textoSecundario">
                Puede ser hoy, una fecha futura o una pasada.
              </Text>
              <MensajeDeCampo texto={textoDeErrores(campo.state.meta.errors)} />
            </YStack>
          )}
        </form.Field>

        <XStack gap={8} flexWrap="wrap">
          <BotonPrincipal size="$4" onPress={() => form.handleSubmit().catch(() => {})}>
            <Button.Text color="$accionSobre">Revisar</Button.Text>
          </BotonPrincipal>
          <Button size="$4" variant="outlined" onPress={onCerrar}>
            <Button.Text color="$texto">Cancelar</Button.Text>
          </Button>
        </XStack>
      </PanelLateral>
      {confirmacion()}
    </>
  )
}
