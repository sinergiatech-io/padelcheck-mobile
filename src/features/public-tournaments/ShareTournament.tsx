import { useState } from 'react'
import { Share, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { tournamentUrl } from './api'

export function ShareTournament({ id, title }: { id: string; title: string }) {
  const [error, setError] = useState(false)
  async function share() {
    setError(false)
    try {
      const url = tournamentUrl(id)
      await Share.share({ title, message: url }, { dialogTitle: title })
    } catch {
      setError(true)
    }
  }

  return <View>
    <Button variant="ghost" onPress={() => void share()}>Compartir</Button>
    {error && <Text accessibilityRole="alert" className="font-sans text-sm">No pudimos compartir el enlace. Volvé a intentar.</Text>}
  </View>
}
