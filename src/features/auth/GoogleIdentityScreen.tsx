import { ScrollView, Text, View } from 'react-native'
import { Shell, Banner } from './RegisterShell'
type BannerTone = 'info' | 'success' | 'error' | 'warning'
import { Button } from '@/components/ui/button'
import { ActivityIndicator } from 'react-native'
import { SvgXml } from 'react-native-svg'
const clockXml = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#605E64" stroke-width="1.5"><circle cx="10" cy="10" r="8"/><path d="M10 5.5V10l3 2"/></svg>'
const checkXml = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#3676E0" stroke-width="2"><path d="M3 10l4.5 4.5L17 5"/></svg>'

type Status = 'link' | 'linking' | 'linked' | 'linkerror' | 'external' | 'verifyWait' | 'verifySending' | 'verifyError' | 'verifyTransient' | 'verifyProgress' | 'verifySuccess' | 'verifyInvalid' | 'verifyExpired' | 'verifyUsed' | 'different'

type Copy = { title: string; intro?: string; banner: string; detail: string; tone: BannerTone; note?: string; action?: string; loading?: boolean }
function copy(status: Status, email?: string | null): Copy {
  const address = email || 'tu correo'
  switch (status) {
    case 'link': return { title: 'Tu cuenta, como siempre', intro: 'Google confirmó tu email. Continuá para vincular este acceso a tu cuenta de PadelCheck.', banner: 'Mismo email acreditado', detail: address, tone: 'info', note: 'Conservás tu perfil, clubes e historial. También podés seguir usando tu contraseña.', action: 'Vincular y continuar' }
    case 'linking': return { title: 'Estamos vinculando tu acceso…', intro: 'Conservamos tu cuenta y tu historial.', banner: 'Vinculación en curso', detail: 'Esperá a que terminemos. No hace falta volver a enviar la solicitud.', tone: 'info', loading: true }
    case 'linked': return { title: 'Ya podés entrar con Google', intro: 'Continuá al destino que tenías pendiente.', banner: 'Tu cuenta está vinculada', detail: 'Tu perfil, clubes e historial siguen en la misma cuenta.', tone: 'success', action: 'Continuar' }
    case 'linkerror': return { title: 'No pudimos vincular tu acceso', banner: 'Intentá de nuevo', detail: 'Conservamos tu intención de acceso. No se creó otra cuenta.', tone: 'error', action: 'Reintentar' }
    case 'external': return { title: 'Confirmá tu email', intro: 'Para continuar con esta cuenta de Google, necesitamos verificar tu correo.', banner: 'Un paso para cuidar tu cuenta', detail: `Enviaremos un enlace de un solo uso a ${address}.`, tone: 'info', note: 'La cuenta se vincula o activa después de verificar el enlace.', action: 'Enviar enlace' }
    case 'verifyWait': return { title: 'Revisá tu correo', banner: 'Te enviamos un enlace', detail: `Abrí el email enviado a ${address} para verificar que es tuyo.`, tone: 'info', note: 'Revisá también spam. Reenviar el enlace no verifica tu email.', action: 'Reenviar enlace' }
    case 'verifySending': return { title: 'Estamos enviando el enlace…', banner: 'Envío en curso', detail: 'Esperá un momento. No hace falta repetir la solicitud.', tone: 'info', loading: true }
    case 'verifyError': return { title: 'No pudimos enviar el enlace', banner: 'El envío no se completó', detail: 'Intentá nuevamente para verificar tu email y continuar.', tone: 'error', action: 'Reintentar envío' }
    case 'verifyTransient': return { title: 'No pudimos verificar el enlace', banner: 'Intentá de nuevo', detail: 'Revisá tu conexión y volvé a intentar.', tone: 'error', action: 'Reintentar' }
    case 'verifyProgress': return { title: 'Estamos verificando tu email…', banner: 'Verificación en curso', detail: 'Todavía no habilitamos el acceso a tu cuenta.', tone: 'info', loading: true }
    case 'verifySuccess': return { title: 'Email confirmado', banner: 'Ya comprobamos que es tuyo', detail: 'Ahora podemos completar la vinculación o activación de tu cuenta.', tone: 'success', action: 'Continuar' }
    case 'verifyInvalid': return { title: 'Este enlace no es válido', banner: 'Pedí otro enlace', detail: 'Para verificar tu email, usá un enlace nuevo enviado a tu correo.', tone: 'warning', note: 'Volvé al acceso e ingresá nuevamente con Google para solicitar otro enlace.', action: 'Enviar un nuevo enlace' }
    case 'verifyExpired': return { title: 'El enlace venció', banner: 'Tu email sigue pendiente', detail: 'Pedí otro enlace para verificar tu correo y continuar.', tone: 'warning', note: 'Volvé al acceso e ingresá nuevamente con Google para solicitar otro enlace.', action: 'Enviar un nuevo enlace' }
    case 'verifyUsed': return { title: 'Este enlace ya se usó', banner: 'Volvé al acceso', detail: 'Revisaremos el estado actual de tu cuenta al ingresar. Si falta verificar, podrás pedir otro enlace.', tone: 'info' }
    case 'different': return { title: 'Usá el email de tu cuenta', banner: 'Los emails no coinciden', detail: 'Volvé al acceso y elegí la cuenta de Google que corresponde al email de PadelCheck.', tone: 'warning', note: 'No vinculamos ni unimos cuentas con emails distintos.' }
  }
}
export function GoogleIdentityScreen({ status, email, onPrimary, onClose }: { status: Status; email?: string | null; onPrimary: () => void; onClose: () => void }) {
  const c = copy(status, email)
  return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className={`font-inter-600 text-2xl text-[#120F18] ${status === 'linking' ? 'max-w-[300px]' : ''}`}>{c.title}</Text>
    {c.intro && <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">{c.intro}</Text>}
    <View className="mt-5"><Banner title={c.banner} detail={c.detail} tone={c.tone} icon={status === 'link' || status === 'verifyUsed' ? <SvgXml xml={checkXml} /> : c.loading || ['external', 'verifyWait', 'verifyInvalid', 'verifyExpired', 'different'].includes(status) ? <SvgXml xml={clockXml} /> : undefined} /></View>
    {c.note && <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">{c.note}</Text>}
    {c.loading ? <View className="flex-1 items-center justify-center"><ActivityIndicator /></View>
      : <View className="mt-auto gap-2 pt-8">{c.action && <Button onPress={onPrimary} className="h-12"><Text>{c.action}</Text></Button>}
        {status !== 'linked' && status !== 'verifySuccess' && <Button variant={status === 'verifyUsed' || status === 'different' ? 'primary' : 'secondary'} className="h-12" onPress={onClose}><Text>Volver al acceso</Text></Button>}</View>}
  </ScrollView></Shell>
}
