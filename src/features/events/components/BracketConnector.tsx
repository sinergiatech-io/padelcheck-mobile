import Svg, { Path } from 'react-native-svg'

import { BRACKET_CARD_WIDTH, BRACKET_COLUMN_WIDTH } from './bracket-layout.constants'

export function BracketConnector({ paths, width, height, left }: {
  paths: string[]
  width: number
  height: number
  left: number
}) {
  return (
    <Svg pointerEvents="none" width={width} height={height} style={{ position: 'absolute', left, top: 0 }}
      viewBox={`0 0 ${BRACKET_COLUMN_WIDTH - BRACKET_CARD_WIDTH} ${height}`} preserveAspectRatio="none" fill="none">
      {paths.map(path => <Path key={path} d={path} stroke="#676767" />)}
    </Svg>
  )
}
