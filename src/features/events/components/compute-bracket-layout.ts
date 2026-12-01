import { bracketLayout, roundsFor, type FixtureMatch } from '@/features/club/events/match-fixture'
import {
  BRACKET_CARD_HEIGHT, BRACKET_COLUMN_WIDTH, BRACKET_CARD_WIDTH, BRACKET_MATCH_GAP,
} from './bracket-layout.constants'

export function computeBracketLayout(matches: FixtureMatch[]) {
  return bracketLayout(roundsFor(matches), {
    slotHeight: BRACKET_CARD_HEIGHT + BRACKET_MATCH_GAP,
    anchor: BRACKET_CARD_HEIGHT / 2,
    connectorWidth: BRACKET_COLUMN_WIDTH - BRACKET_CARD_WIDTH,
    cornerRadius: 16,
  })
}
