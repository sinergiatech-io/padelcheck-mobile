import { StatusBar } from 'expo-status-bar'
import { CircleHelp, MapPin, Mail, MessageSquareWarning } from 'lucide-react-native'
import { useState } from 'react'
import { Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { router, usePathname } from 'expo-router'
import Constants from 'expo-constants'
import * as Picker from 'expo-image-picker'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { address, diagnostic, hint, questions, topics, useClubs, useReport } from './support'

const icons = new Map([
  ['Preguntas frecuentes', CircleHelp], ['Contactar al club', MapPin],
  ['Contactar a PadelCheck', Mail], ['Reportar un problema', MessageSquareWarning],
])
function SectionIcon({ title }: { title: string }) {
  const Icon = icons.get(title)
  return Icon ? <View className="mr-3 rounded-full bg-[#eef0c1] p-2"><Icon color="#120f18" size={18} /></View> : null
}

function Clubs() {
  const { search, setSearch, status, rows, global } = useClubs()
  return <View style={{ gap: 12 }}>
    <Text>Para cambios, resultados o pagos de inscripción, buscá el torneo y abrí el contacto de su organizador.</Text>
    <Input maxLength={100} value={search} onChangeText={setSearch} placeholder="Nombre del torneo" accessibilityLabel="Nombre del torneo" />
    {!!status && <Text accessibilityLiveRegion="polite">{status}</Text>}
    {rows.map(event => <Pressable key={event.id} accessibilityRole="link" className="py-3" onPress={() =>
      router.push({ pathname: '/clubs/[clubId]/public', params: { clubId: event.club.id } })}>
      <Text className="font-inter-500 underline">{event.title} · {event.club.name}</Text>
    </Pressable>)}
    {global.isError ? <Button onPress={() => void global.refetch()}>Reintentar</Button> :
      global.hasNextPage && <Button disabled={global.isFetching} onPress={() => void global.fetchNextPage()}>Ver más</Button>}
    <Text>Si el club no publicó sus datos, escribinos con el nombre del torneo.</Text>
  </View>
}

function Contact() {
  const [failed, setFailed] = useState(false)
  return <View>
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('mailto:' + address).catch(() => setFailed(true))}>
      <Text selectable className="py-3 font-inter-500 underline">{address}</Text>
    </Pressable>
    {failed && <Text>Copiá la dirección y escribinos desde tu correo.</Text>}
  </View>
}

export function HelpScreen({ close }: { close?: () => void }) {
  const insets = useSafeAreaInsets()
  const path = usePathname()
  const [details] = useState(() => close ? diagnostic(Constants.expoConfig?.version ?? '1.0.0', Platform.OS + ' ' + Platform.Version, path) : '')
  const [section, setSection] = useState(close ? 'Reportar un problema' : '')
  const [expanded, setExpanded] = useState('')
  const [files, setFiles] = useState<Picker.ImagePickerAsset[]>([])
  const report = useReport(details)

  async function attach() {
    try {
      const result = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 })
      if (result.canceled) return
      const file = result.assets[0]
      if (!['image/png', 'image/jpeg'].includes(file.mimeType ?? '') || (file.fileSize ?? 0) > 3145728)
        return report.setError(hint)
      report.setError('')
      setFiles(prev => [...prev, file].slice(0, 2))
    } catch { report.setError('No pudimos abrir la foto. Revisá los permisos e intentá de nuevo.') }
  }
  function send() {
    const data = new FormData()
    for (const file of files) data.append('screenshots', {
      uri: file.uri, type: file.mimeType, name: file.mimeType === 'image/png' ? 'captura.png' : 'captura.jpg',
    } as unknown as Blob)
    void report.submit(data)
  }
  return <View style={{ flex: 1, backgroundColor: '#f6f6f6', paddingTop: insets.top }}>
    <StatusBar style="dark" />
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f6f6' }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
    contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 16 }}>
    <Pressable accessibilityRole="button" className="self-start py-3" onPress={close ?? (() => router.canGoBack() ? router.back() : router.replace('/login'))}>
      <Text className="font-inter-500">← Volver</Text>
    </Pressable>
    <Text accessibilityRole="header" className="font-inter-700 text-2xl text-[#120f18]">Ayuda y soporte</Text>
    {(close ? ['Reportar un problema'] : ['Preguntas frecuentes', 'Contactar al club', 'Contactar a PadelCheck', 'Reportar un problema']).map(title =>
      <View key={title} className="rounded-xl bg-white">
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: title === section }} className="flex-row items-center justify-between px-4 py-3" onPress={() => setSection(section === title ? '' : title)}>
          <SectionIcon title={title} />
          <Text className="flex-1 font-inter-600 text-base">{title}</Text><Text>{section === title ? '−' : '+'}</Text>
        </Pressable>
        {section === title && <View style={{ gap: 14, paddingHorizontal: 20, paddingBottom: 20 }}>
          {title === 'Preguntas frecuentes' && questions.map(([topic, question, answer]) => <View key={topic}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: expanded === topic }} onPress={() => setExpanded(expanded === topic ? '' : topic)}>
              <Text className="py-2 font-inter-500 leading-5">{topic} · {question}</Text>
            </Pressable>
            {expanded === topic && <Text className="leading-5">{answer}</Text>}
          </View>)}
          {title === 'Contactar al club' && <Clubs />}
          {title === 'Contactar a PadelCheck' && <><Text>Consultas técnicas, administrativas o de privacidad</Text><Contact /></>}
          {title === 'Reportar un problema' && (report.sent ? <Text accessibilityLiveRegion="polite">Enviamos tu reporte a PadelCheck. Te responderemos por correo.</Text> :
            <View style={{ gap: 12 }} pointerEvents={report.busy ? 'none' : 'auto'}>
              <Text className="font-inter-500">Categoría</Text>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {topics.map(topic => <Pressable key={topic} accessibilityRole="radio" accessibilityState={{ checked: topic === report.category }}
                  className="rounded-lg px-3 py-3" style={{ backgroundColor: topic === report.category ? '#C9CF38' : '#f1f1f2' }} onPress={() => report.setCategory(topic)}>
                  <Text>{topic}</Text>
                </Pressable>)}
              </View>
              <Text>Correo de respuesta</Text>
              <Input accessibilityLabel="Correo de respuesta" maxLength={254} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={report.email} onChangeText={report.setEmail} />
              <Text>¿Qué pasó?</Text>
              <TextInput accessibilityLabel="¿Qué pasó?" multiline maxLength={2000} textAlignVertical="top" className="min-h-28 rounded-lg border border-[#ccc] p-3 text-[#120f18]" value={report.description} onChangeText={report.setDescription} />
              <Text>{hint}</Text>
              {files.length < 2 && <Button variant="ghost" onPress={() => void attach()}>Adjuntar captura (opcional)</Button>}
              {files.map((file, i) => <Pressable accessibilityRole="button" key={i} onPress={() => setFiles(files.filter((_, n) => n !== i))}>
                <Text className="py-2 underline">Quitar {file.fileName || 'captura ' + (i + 1)}</Text>
              </Pressable>)}
              {!!details && <Text>Datos que enviaremos · {details}</Text>}
              {!!report.error && <><Text accessibilityRole="alert">{report.error}</Text><Contact /></>}
              <Button disabled={report.busy} loading={report.busy} loadingLabel="Enviando" onPress={send}>Enviar reporte</Button>
            </View>)}
        </View>}
      </View>)}
    </ScrollView>
  </View>
}
