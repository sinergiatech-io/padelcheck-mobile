import { Pressable, ScrollView, Text, View } from 'react-native'
import { Banner, Shell } from './RegisterShell'

export function GoogleEntryStatus({ status, close, retry }: { status: 'opening' | 'network' | 'incomplete' | 'expired'; close: () => void; retry: () => void }) {
  const opening = status === 'opening'
  const incomplete = status === 'incomplete'
  const expired = status === 'expired'
  return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">{opening ? 'Estamos abriendo Google…' : expired ? 'Volvé a iniciar el acceso' : incomplete ? 'Volvé a PadelCheck para continuar' : 'No pudimos completar el acceso'}</Text>
    <View className="mt-5"><Banner tone={opening ? 'info' : expired ? 'warning' : 'error'} title={opening ? 'Continuá en Google' : expired ? 'El acceso venció' : incomplete ? 'El acceso no se completó' : 'Intentá de nuevo'} detail={opening ? 'Elegí tu cuenta. Al volver retomaremos este acceso.' : expired ? 'Ingresá nuevamente para continuar de forma segura. Conservamos únicamente los datos ya guardados.' : incomplete ? 'Si ya volviste de Google y el acceso no avanzó, podés intentarlo nuevamente.' : 'No pudimos completar el acceso con Google. Revisá tu conexión e intentá otra vez.'}/></View>
    <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">{opening ? 'Tu intención y el destino pendiente se conservan.' : expired ? '' : incomplete ? 'Cancelar en Google vuelve al origen sin mostrar un error. No se repite un alta.' : 'Conservamos la actividad y el destino que elegiste.'}</Text>
    <View className="mt-auto gap-2 pt-8">{!opening && !expired && <Pressable accessibilityRole="button" onPress={retry} className="h-12 items-center justify-center rounded-lg bg-[#C9CF38]"><Text className="font-inter-500 text-sm">Reintentar</Text></Pressable>}<Pressable accessibilityRole="button" onPress={close} className={`h-12 items-center justify-center rounded-lg ${!opening && !expired ? 'border border-[#929195]' : ''}`}><Text className="font-inter-500 text-sm">{opening ? 'Cancelar' : expired ? 'Iniciar sesión' : 'Volver al acceso'}</Text></Pressable></View>
  </ScrollView></Shell>
}
