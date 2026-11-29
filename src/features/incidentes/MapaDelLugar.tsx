import { AdvancedMarker, APIProvider, ColorScheme, Map } from '@vis.gl/react-google-maps'
import { Anchor, YStack } from 'tamagui'
import type { Ubicacion } from './api'

const CLAVE_MAPA = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
const ID_MAPA = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined

/** El enlace que abre el punto en Google Maps, en otra pestaña. */
export function EnlaceMapa({ ubicacion, texto = 'Abrir en Google Maps' }: { ubicacion: Ubicacion; texto?: string }) {
  return (
    <Anchor
      href={`https://www.google.com/maps/search/?api=1&query=${ubicacion.latitud},${ubicacion.longitud}`}
      target="_blank"
      rel="noopener noreferrer"
      fontSize={13}
      lineHeight={20}
      fontWeight="500"
      color="$texto"
      textDecorationLine="underline"
    >
      {texto}
    </Anchor>
  )
}

/**
 * Dónde es el caso. El backend solo guarda coordenadas, así que el lugar se muestra en un mapa chico y no como una
 * dirección. Sin la clave de Google queda solo el enlace.
 */
export function MapaDelLugar({ ubicacion }: { ubicacion: Ubicacion }) {
  const punto = { lat: ubicacion.latitud, lng: ubicacion.longitud }
  return (
    <YStack gap={8}>
      {CLAVE_MAPA && ID_MAPA ? (
        <YStack height={180} rounded={10} overflow="hidden" borderWidth={1} borderColor="$borde" position="relative">
          <APIProvider apiKey={CLAVE_MAPA}>
            <Map
              mapId={ID_MAPA}
              style={{ position: 'absolute', inset: 0 }}
              defaultCenter={punto}
              defaultZoom={15}
              colorScheme={ColorScheme.FOLLOW_SYSTEM}
              clickableIcons={false}
              disableDefaultUI
            >
              <AdvancedMarker position={punto} title="Lugar del caso" />
            </Map>
          </APIProvider>
        </YStack>
      ) : null}
      <EnlaceMapa ubicacion={ubicacion} />
    </YStack>
  )
}
