import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { ErrorApi, codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { Cargando, ErrorAlCargar, MensajeDeCampo } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { TIPO_UNIDAD_CORTO } from '../flota/api'
import { BotonPrincipal } from '../../shared/ui/botones'
import { PanelConfirmacion } from '../flota/PanelConfirmacion'
import { ambulanciasQuery } from '../flota/queries'
import type { Paramedico } from '../personal/api'
import type { ContextoReasignacion } from './api'
import { asignarParamedicoMutation } from './queries'

type Props = {
  paramedico: Paramedico
  onListo: () => void
  onCerrar: () => void
}

/**
 * PB-01 CA-04 a CA-06. Si ya tiene una ambulancia, el backend responde 409 `REASIGNACION_REQUIERE_CONFIRMACION` sin
 * cambiar nada; el panel pide confirmar el cambio y reintenta confirmando.
 */
export function AsignarAmbulancia({ paramedico, onListo, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const ambulancias = useQuery(ambulanciasQuery())
  const asignar = useMutation(asignarParamedicoMutation(queryClient))
  const [seleccionada, setSeleccionada] = useState<number | null>(null)
  const [porConfirmar, setPorConfirmar] = useState<{ contexto: ContextoReasignacion; ambulanciaId: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const activas = (ambulancias.data ?? []).filter((ambulancia) => ambulancia.activa)
  const placaDe = (id: number) => activas.find((ambulancia) => ambulancia.id === id)?.placa ?? ''

  function enviar(ambulanciaId: number, confirmarReasignacion: boolean) {
    setError(null)
    asignar.mutate(
      { paramedicoId: paramedico.id, ambulanciaId, confirmarReasignacion },
      {
        onSuccess: (asignacion) => {
          toast.show('Asignación registrada', {
            message: `${paramedico.nombreCompleto} va en la ${nombreDeAmbulancia(asignacion.placa)}.`,
          })
          onListo()
        },
        onError: (falla) => {
          if (codigoDeError(falla) === 'REASIGNACION_REQUIERE_CONFIRMACION' && falla instanceof ErrorApi) {
            setPorConfirmar({ contexto: falla.cuerpo as unknown as ContextoReasignacion, ambulanciaId })
            return
          }
          setPorConfirmar(null)
          setError(mensajeDeError(falla))
        },
      },
    )
  }

  // La confirmación flota encima del panel, que queda atrás con lo que se estaba cargando.
  function confirmacion() {
    if (!(porConfirmar)) {
      return null
    }
    const actual = porConfirmar.contexto.asignacionVigente
    return (
      <PanelConfirmacion
        titulo="¿Cambiar de ambulancia?"
        descripcion={`${paramedico.nombreCompleto} está en la ${nombreDeAmbulancia(actual.placa)} desde el ${fechaHoraCorta(actual.fechaInicio)}.`}
        despues={[
          `Esa asignación se cierra y empieza una nueva en la ${nombreDeAmbulancia(placaDe(porConfirmar.ambulanciaId))}.`,
          'Su próximo turno lo abre en la ambulancia nueva.',
        ]}
        textoConfirmar="Cambiar de ambulancia"
        pendiente={asignar.isPending}
        onVolver={() => setPorConfirmar(null)}
        onConfirmar={() => enviar(porConfirmar.ambulanciaId, true)}
      />
    )
  }

  return (
    <>
      <PanelLateral
        titulo={paramedico.asignacionVigente ? 'Cambiar de ambulancia' : 'Asignar a una ambulancia'}
        descripcion={
          paramedico.asignacionVigente
            ? `${paramedico.nombreCompleto} está hoy en la ${nombreDeAmbulancia(paramedico.asignacionVigente.placa)}.`
            : `${paramedico.nombreCompleto} no tiene ambulancia: sin una no puede abrir turno.`
        }
        onCerrar={onCerrar}
      >
        {ambulancias.isPending ? (
          <Cargando texto="Cargando las ambulancias…" />
        ) : ambulancias.isError ? (
          <ErrorAlCargar error={ambulancias.error} onReintentar={() => ambulancias.refetch()} />
        ) : activas.length === 0 ? (
          <Paragraph color="$textoSecundario" fontSize={14}>
            No hay ambulancias activas.
          </Paragraph>
        ) : (
          <YStack role="radiogroup" aria-label="Ambulancia" gap={8}>
            {activas.map((ambulancia) => {
              const elegida = seleccionada === ambulancia.id
              const actual = paramedico.asignacionVigente?.ambulanciaId === ambulancia.id
              return (
                <XStack
                  key={ambulancia.id}
                  role="radio"
                  aria-checked={elegida}
                  tabIndex={0}
                  items="center"
                  gap={12}
                  px={14}
                  py={12}
                  rounded={10}
                  borderWidth={1}
                  borderColor={elegida ? '$texto' : '$borde'}
                  bg="$superficie"
                  cursor="pointer"
                  hoverStyle={{ borderColor: elegida ? '$texto' : '$bordeFuerte' }}
                  onPress={() => setSeleccionada(ambulancia.id)}
                >
                  <XStack width={16} height={16} rounded={999} borderWidth={elegida ? 5 : 1.5} borderColor={elegida ? '$texto' : '$bordeFuerte'} />
                  <YStack flex={1} minW={0}>
                    <Text fontSize={14} fontWeight="500" color="$texto">
                      {nombreDeAmbulancia(ambulancia.placa)}
                    </Text>
                    <Text fontSize={12} color="$textoSecundario">
                      {TIPO_UNIDAD_CORTO[ambulancia.tipoUnidad]}
                    </Text>
                  </YStack>
                  {actual ? <Insignia tono="contorno">Ahora</Insignia> : null}
                </XStack>
              )
            })}
          </YStack>
        )}

        <MensajeDeCampo texto={error} />

        <XStack gap={8} flexWrap="wrap">
          <BotonPrincipal
            size="$4"
            disabled={asignar.isPending || seleccionada === null}
            opacity={seleccionada === null ? 0.6 : 1}
            icon={asignar.isPending ? <Spinner size="small" color="$accionSobre" /> : undefined}
            onPress={() => (seleccionada === null ? undefined : enviar(seleccionada, false))}
          >
            <Button.Text color="$accionSobre">Asignar</Button.Text>
          </BotonPrincipal>
          <Button size="$4" variant="outlined" disabled={asignar.isPending} onPress={onCerrar}>
            <Button.Text color="$texto">Cancelar</Button.Text>
          </Button>
        </XStack>
      </PanelLateral>
      {confirmacion()}
    </>
  )
}
