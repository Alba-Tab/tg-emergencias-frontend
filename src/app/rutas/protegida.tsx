import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createRoute, Navigate, Outlet, redirect } from '@tanstack/react-router'
import { Button, Text, XStack, YStack } from 'tamagui'
import { BarraDeDecision } from '../../features/decisiones/BarraDeDecision'
import { usePanelDeDecisiones } from '../../features/decisiones/contexto'
import { ProveedorDeDecisiones } from '../../features/decisiones/ProveedorDeDecisiones'
import { PanelDeDecisiones } from '../../features/decisiones/PanelDeDecisiones'
import { cerrarSesion, sesionQuery } from '../../features/sesion/queries'
import { leerSesion } from '../../shared/sesion/almacen'
import { MarcaSga } from '../../shared/ui/MarcaSga'
import { Navegacion } from '../Navegacion'
import { rutaRaiz } from './raiz'

/**
 * Todo el panel cuelga de acá: sin sesión no se llega a ninguna pantalla ni se dispara ninguna consulta. No tiene
 * ruta propia, solo envuelve a las demás.
 */
export const rutaProtegida = createRoute({
  getParentRoute: () => rutaRaiz,
  id: 'protegida',
  beforeLoad: () => {
    // Antes de cargar nada: quien entra por la barra de direcciones sin sesión va derecho al login.
    if (!leerSesion()) {
      throw redirect({ to: '/login' })
    }
  },
  component: LayoutPanel,
})

function LayoutPanel() {
  const queryClient = useQueryClient()
  const sesion = useQuery(sesionQuery()).data

  // La sesión también se cierra desde afuera, cuando el servidor responde 401 a cualquier consulta.
  if (!sesion) {
    return <Navigate to="/login" replace />
  }

  // Por debajo de 1280 px el menú se pliega a una columna de íconos: con el menú entero, a 1024 px las tablas se
  // quedaban con 700 px y se cortaban. Los nombres de las secciones siguen en el `title` y en el lector de pantalla.
  return (
    <ProveedorDeDecisiones>
      <MarcoDelPanel nombre={sesion.nombreCompleto} correo={sesion.correo} onSalir={() => cerrarSesion(queryClient)} />
    </ProveedorDeDecisiones>
  )
}

function MarcoDelPanel({ nombre, correo, onSalir }: { nombre: string; correo: string; onSalir: () => void }) {
  return (
    // El marco mide justo la ventana: el menú y la barra de decisiones quedan quietos y solo scrollea lo de adentro.
    <XStack height="100vh" overflow="hidden" bg="$fondo">
      <YStack
        render="aside"
        width={248}
        shrink={0}
        overflowY="auto"
        px={16}
        py={20}
        gap={28}
        bg="$superficie"
        borderRightWidth={1}
        borderColor="$borde"
        $max-xl={{ width: 80, px: 12 }}
        $max-sm={{ width: 60, px: 6, py: 14 }}
      >
        <MarcaSga plegable />
        <Navegacion />

        <YStack flexGrow={1} shrink={0} justify="flex-end" gap={8}>
          <YStack px={8} gap={1} $max-xl={{ display: 'none' }}>
            <Text color="$texto" fontSize={13} fontWeight="500" numberOfLines={1}>
              {nombre}
            </Text>
            <Text color="$textoSecundario" fontSize={12} numberOfLines={1}>
              {correo}
            </Text>
          </YStack>
          <Button size="$3" variant="outlined" justify="flex-start" $max-xl={{ justify: 'center', px: 0 }} onPress={onSalir}>
            <Button.Text color="$texto" fontSize={13} fontWeight="500">
              Salir
            </Button.Text>
          </Button>
        </YStack>
      </YStack>
      <YStack render="main" flex={1} minW={0} minH={0}>
        <YStack shrink={0}>
          <BarraDeDecision />
        </YStack>
        <ContenidoConDecisiones />
      </YStack>
    </XStack>
  )
}

/**
 * La pantalla y, si está abierto, el panel de decisiones a su costado. El panel corre la pantalla a un lado: nunca
 * la tapa. Cada uno scrollea por su lado. El margen se achica con la pantalla: 40 px en monitores grandes, 32 en laptops y 24 con el menú plegado.
 */
function ContenidoConDecisiones() {
  const { abierto } = usePanelDeDecisiones()
  return (
    // Contenedor de consulta: los paneles laterales, este y los de cada pantalla, miden su alto con 100cqh para
    // scrollear solos sin pasarse de la ventana.
    <XStack flex={1} minH={0} style={{ containerType: 'size' }}>
      <YStack flexGrow={999} flexShrink={1} flexBasis={480} minW={0} overflowY="auto">
        <YStack px={40} py={32} gap={24} $max-xxl={{ px: 32 }} $max-xl={{ px: 24, py: 24 }} $max-sm={{ px: 14, py: 16 }}>
          <Outlet />
        </YStack>
      </YStack>
      {abierto ? <PanelDeDecisiones /> : null}
    </XStack>
  )
}
