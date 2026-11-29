import { useState } from 'react'
import { Button, Paragraph, Text, XStack, YStack } from 'tamagui'
import { BotonPrimario, BotonPrincipal } from '../../shared/ui/botones'
import type { TipoDeSuceso } from './api'
import { Campo, Desplegable, TextoBotonPrincipal } from './piezas'
import { codigoDesde, LIMITES, validarTipo, type ErroresDeTipo } from './reglas'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

type Props = {
  /** Null para un tipo nuevo. */
  tipo: TipoDeSuceso | null
  codigosOtros: string[]
  /** Si el tipo está en la versión vigente: quitarlo lo saca de la app al publicar. */
  estaVigente: boolean
  onAplicar: (tipo: TipoDeSuceso) => void
  onQuitar: () => void
  onCancelar: () => void
}

/** Crear o editar un tipo de suceso: cómo lo lee el ciudadano. El código sale del nombre y solo se ve en Avanzado. */
export function EditorDeTipo({ tipo, codigosOtros, estaVigente, onAplicar, onQuitar, onCancelar }: Props) {
  const [nombre, setNombre] = useState(tipo?.nombre ?? '')
  const [codigo, setCodigo] = useState(tipo?.codigo ?? '')
  const [codigoTocado, setCodigoTocado] = useState(tipo !== null)
  const [errores, setErrores] = useState<ErroresDeTipo>({})
  const [quitando, setQuitando] = useState(false)
  const codigoFinal = codigoTocado ? codigo : codigoDesde(nombre, codigosOtros)

  function aplicar() {
    const armado: TipoDeSuceso = { codigo: codigoFinal, nombre: nombre.trim(), condiciones: tipo?.condiciones ?? [] }
    const encontrados = validarTipo(armado, codigosOtros)
    setErrores(encontrados)
    if (Object.keys(encontrados).length === 0) {
      onAplicar(armado)
    }
  }


  return (
    <YStack gap={16}>
      <Campo
        etiqueta="Cómo lo lee el ciudadano"
        valor={nombre}
        onCambiar={setNombre}
        error={errores.nombre}
        maximo={LIMITES.nombre}
        placeholder="Ej. Dificultad para respirar"
        ayuda="Es el botón que ve en la app al pedir ayuda. Corto y con palabras de todos los días."
      />

      <YStack gap={6} p={14} rounded={14} borderWidth={1} borderColor="$bordeFuerte" bg="$fondo">
        <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
          Así aparece en la app
        </Text>
        <XStack self="flex-start" px={14} py={10} rounded={10} borderWidth={1} borderColor="$borde" bg="$superficie">
          <Text fontSize={14} fontWeight="500" color="$texto">
            {nombre.trim() || 'Sin nombre'}
          </Text>
        </XStack>
      </YStack>

      {tipo ? (
        <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
          {`Sus ${tipo.condiciones.length} reglas se editan en la columna de reglas.`}
        </Paragraph>
      ) : (
        <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
          Sin reglas, a este tipo siempre va una ambulancia. Después de crearlo puedes agregarle reglas.
        </Paragraph>
      )}

      <Desplegable titulo="Avanzado: código" abiertoAlInicio={Boolean(errores.codigo)}>
        <Campo
          etiqueta="Código"
          valor={codigoFinal}
          onCambiar={(valor) => {
            setCodigoTocado(true)
            setCodigo(valor.toUpperCase())
          }}
          error={errores.codigo}
          mono
          maximo={60}
          ayuda={
            tipo
              ? 'Con este código lo nombran la app y los casos. Cambiarlo hace que deje de ser el mismo tipo: hazlo solo si sabes por qué.'
              : 'Sale del nombre. La app y los casos lo nombran así.'
          }
        />
      </Desplegable>

      <XStack gap={8} flexWrap="wrap">
        <BotonPrincipal size="$3" onPress={aplicar}>
          <TextoBotonPrincipal>{tipo ? 'Aplicar al borrador' : 'Agregar al borrador'}</TextoBotonPrincipal>
        </BotonPrincipal>
        <Button size="$3" variant="outlined" onPress={onCancelar}>
          <Button.Text color="$texto">Cancelar</Button.Text>
        </Button>
        {tipo ? (
          <Button size="$3" variant="outlined" onPress={() => setQuitando(true)}>
            <Button.Text color="$primarioTinteTexto">Quitar este tipo</Button.Text>
          </Button>
        ) : null}
      </XStack>
      {quitando && tipo ? (
        <VentanaEmergente titulo={`¿Quitar «${tipo.nombre}»?`} onCerrar={() => setQuitando(false)}>
          <Paragraph fontSize={14} lineHeight={20} color="$texto">
            {`Se quita del borrador con ${tipo.condiciones.length === 1 ? 'su regla' : `sus ${tipo.condiciones.length} reglas`}.`}
          </Paragraph>
          <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
            {estaVigente
              ? 'Cuando publiques, la app deja de ofrecerlo a quien pide ayuda. Una alerta que llegue con este tipo sigue sin tipo, y los casos abiertos se quedan con su versión.'
              : 'Todavía no está publicado: no afecta a nadie.'}
          </Paragraph>
          <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
            Hasta que guardes el borrador, lo puedes deshacer.
          </Paragraph>
          <XStack gap={8} flexWrap="wrap" justify="flex-end">
            <Button size="$4" variant="outlined" onPress={() => setQuitando(false)}>
              <Button.Text color="$texto">No, volver</Button.Text>
            </Button>
            <BotonPrimario size="$4" onPress={onQuitar}>
              <Button.Text color="$primarioTexto">Quitar el tipo</Button.Text>
            </BotonPrimario>
          </XStack>
        </VentanaEmergente>
      ) : null}
    </YStack>
  )
}
