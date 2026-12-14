import { useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { API_BASE } from '@/lib/constants'
import { createApiClient } from '@/lib/http-client'
import { parseResume, type Resume } from '@/features/club-onboarding/onboarding-model'
import { Banner, Shell } from './RegisterShell'

const client = createApiClient({ baseUrl: API_BASE, getToken: () => null })
export function ClubContinuation({ sessionId, token, onContinue, onClose, error }: { sessionId: string; token: string; onContinue: () => void; onClose: () => void; error?: string }) {
  const [snapshot, setSnapshot] = useState<Resume>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    void client.get<unknown>(`/onboarding/clubs/resume?sessionId=${encodeURIComponent(sessionId)}`, { signal: controller.signal, headers: { 'X-Onboarding-Continuation': token } }).then(value => {
      const parsed = parseResume(value)
      if (!parsed) throw new Error('Invalid onboarding progress')
      if (!controller.signal.aborted) setSnapshot(parsed)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [sessionId, token, attempt])
  const initial = snapshot?.step === 'CLUB'
  const label = snapshot?.step === 'PLAN' ? 'Continuar con el plan' : snapshot?.step === 'VENUE' ? 'Continuar con la sede' : snapshot?.step === 'DONE' ? 'Continuar' : 'Completar datos del club'
  return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">{snapshot && !initial ? 'Retomá donde quedaste' : 'Sigamos con tu club'}</Text>
    {snapshot ? <>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">{initial ? 'El siguiente paso es completar los datos del club.' : 'Conservamos los datos que ya guardaste. Los campos sin guardar pueden requerir que los completes de nuevo.'}</Text>
      <View className="mt-5"><Banner tone={initial ? 'success' : 'info'} title={initial ? 'Identidad y email confirmados' : snapshot.step === 'PLAN' ? 'Club guardado · Falta elegir plan' : snapshot.step === 'VENUE' ? 'Club y plan guardados · Falta configurar la sede' : 'Registro guardado'} detail={initial ? 'Tu cuenta y email están confirmados.' : snapshot.step === 'PLAN' ? 'Después vas a configurar la primera sede y al menos una cancha.' : undefined} /></View>
      {initial && <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Cuenta y email completos · Pendientes: club, plan y sede/canchas. Todavía no se creó un club.</Text>}
    </> : <Text accessibilityLiveRegion="polite" className="mt-5 font-sans text-base text-[#605E64]">{failed ? 'No pudimos recuperar el progreso. Intentá de nuevo.' : 'Consultando tu progreso…'}</Text>}
    {!!error && <View className="mt-4"><Banner title="No pudimos continuar" detail={error} /></View>}
    <View className="mt-auto gap-2 pt-8">
      {snapshot ? <Button className="h-12 rounded-lg" onPress={onContinue}><Text className="font-inter-500">{label}</Text></Button> : failed ? <Button className="h-12 rounded-lg" onPress={() => setAttempt(value => value + 1)}><Text className="font-inter-500">Reintentar</Text></Button> : null}
      <Button variant="secondary" className="h-12 rounded-lg" onPress={onClose}><Text className="font-inter-500">Volver</Text></Button>
    </View>
  </ScrollView></Shell>
}
