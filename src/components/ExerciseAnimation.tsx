import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Pause, Play } from 'lucide-react'
import type { ExerciseAnimationKind } from '../data/exerciseGuides'

function timing(count: number) {
  const keyTimes = Array.from({ length: count }, (_, i) =>
    (i / (count - 1)).toFixed(3),
  ).join(';')
  const keySplines = Array.from(
    { length: Math.max(count - 1, 1) },
    () => '0.42 0 0.25 1',
  ).join(';')
  return {
    calcMode: 'spline' as const,
    keyTimes,
    keySplines,
  }
}

function MotionPath({
  d,
  values,
  dur = '2.4s',
  className = 'anim-fig',
}: {
  d: string
  values: string[]
  dur?: string
  className?: string
}) {
  const vals = values.length > 1 ? values : [d, d]
  return (
    <path className={className} d={d}>
      <animate
        attributeName="d"
        values={vals.join(';')}
        dur={dur}
        repeatCount="indefinite"
        {...timing(vals.length)}
      />
    </path>
  )
}

function MotionCircle({
  cx,
  cy,
  r = 12,
  xValues,
  yValues,
  dur = '2.4s',
}: {
  cx: number
  cy: number
  r?: number
  xValues?: string[]
  yValues?: string[]
  dur?: string
}) {
  return (
    <circle className="anim-head" cx={cx} cy={cy} r={r}>
      {xValues && xValues.length > 1 && (
        <animate
          attributeName="cx"
          values={xValues.join(';')}
          dur={dur}
          repeatCount="indefinite"
          {...timing(xValues.length)}
        />
      )}
      {yValues && yValues.length > 1 && (
        <animate
          attributeName="cy"
          values={yValues.join(';')}
          dur={dur}
          repeatCount="indefinite"
          {...timing(yValues.length)}
        />
      )}
    </circle>
  )
}

function Translate({
  values,
  dur = '2.4s',
  children,
}: {
  values: string[]
  dur?: string
  children: ReactNode
}) {
  return (
    <g>
      <animateTransform
        attributeName="transform"
        type="translate"
        values={values.join(';')}
        dur={dur}
        repeatCount="indefinite"
        {...(values.length > 1 ? timing(values.length) : {})}
      />
      {children}
    </g>
  )
}

function Floor() {
  return <line className="anim-floor" x1="36" y1="194" x2="284" y2="194" />
}

function WaterScene({ children }: { children: ReactNode }) {
  const wave =
    'M-70 132 Q -52.5 124 -35 132 T 0 132 T 35 132 T 70 132 T 105 132 T 140 132 T 175 132 T 210 132 T 245 132 T 280 132 T 315 132 T 350 132 T 385 132'
  const wave2 =
    'M-70 152 Q -52.5 145 -35 152 T 0 152 T 35 152 T 70 152 T 105 152 T 140 152 T 175 152 T 210 152 T 245 152 T 280 152 T 315 152 T 350 152 T 385 152'
  return (
    <>
      <rect x="0" y="130" width="320" height="90" fill="rgba(76,201,240,0.10)" />
      <g>
        <animateTransform
          attributeName="transform"
          type="translate"
          values="0 0; -70 0"
          dur="3.6s"
          repeatCount="indefinite"
        />
        <path className="anim-wave" d={wave} />
      </g>
      <g>
        <animateTransform
          attributeName="transform"
          type="translate"
          values="0 0; 70 0"
          dur="5s"
          repeatCount="indefinite"
        />
        <path className="anim-wave soft" d={wave2} />
      </g>
      {children}
    </>
  )
}

function FreestyleScene({
  gear = 'none',
}: {
  gear?: 'none' | 'paddles' | 'fins'
}) {
  const armValues = [
    'M196 120 L214 128 L234 136',
    'M196 120 L196 138 L170 144',
    'M196 120 L172 124 L144 130',
    'M196 120 L184 88 L212 78',
    'M196 120 L214 128 L234 136',
  ]
  const legAValues = [
    'M128 126 L102 120 L76 118',
    'M128 126 L102 130 L76 138',
    'M128 126 L102 120 L76 118',
  ]
  const legBValues = [
    'M128 126 L102 132 L76 138',
    'M128 126 L102 122 L76 118',
    'M128 126 L102 132 L76 138',
  ]
  return (
    <WaterScene>
      <MotionCircle cx={216} cy={114} r={12} />
      <path className="anim-fig" d="M204 120 L124 126" />
      <MotionPath d={armValues[0]} values={armValues} dur="1.9s" />
      <MotionPath d={legAValues[0]} values={legAValues} dur="0.7s" />
      <MotionPath
        d={legBValues[0]}
        values={legBValues}
        dur="0.7s"
        className="anim-fig-soft"
      />
      {gear === 'paddles' && (
        <circle className="anim-equip-fill" cx="234" cy="136" r="10">
          <animate
            attributeName="cx"
            values="234;170;144;212;234"
            dur="1.9s"
            repeatCount="indefinite"
            {...timing(5)}
          />
          <animate
            attributeName="cy"
            values="136;144;130;78;136"
            dur="1.9s"
            repeatCount="indefinite"
            {...timing(5)}
          />
        </circle>
      )}
      {gear === 'fins' && (
        <>
          <MotionPath
            className="anim-equip"
            d="M76 118 L54 110"
            values={['M76 118 L54 110', 'M76 138 L54 150', 'M76 118 L54 110']}
            dur="0.7s"
          />
          <MotionPath
            className="anim-equip"
            d="M76 138 L54 150"
            values={['M76 138 L54 150', 'M76 118 L54 110', 'M76 138 L54 150']}
            dur="0.7s"
          />
        </>
      )}
    </WaterScene>
  )
}

function renderAnimation(kind: ExerciseAnimationKind) {
  switch (kind) {
    case 'press':
      return (
        <>
          <Floor />
          <rect
            className="anim-equip"
            x="82"
            y="152"
            width="174"
            height="10"
            rx="5"
            fill="rgba(57,212,196,0.12)"
          />
          <line className="anim-equip" x1="112" y1="162" x2="112" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="226" y1="162" x2="226" y2="194" strokeWidth={4} />
          <circle className="anim-head" cx="238" cy="128" r="12" />
          <path className="anim-fig" d="M226 134 L122 142 L86 142 L86 190 L72 190" />
          <MotionPath
            d="M204 136 L198 108 L198 82"
            values={[
              'M204 136 L198 108 L198 82',
              'M204 136 L190 118 L196 100',
              'M204 136 L198 108 L198 82',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '0 18', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="146" y1="82" x2="250" y2="82" strokeWidth={5} />
            <rect className="anim-equip-fill" x="140" y="68" width="10" height="28" rx="3" />
            <rect className="anim-equip-fill" x="246" y="68" width="10" height="28" rx="3" />
          </Translate>
        </>
      )

    case 'pushup':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="150" cy="192" rx="74" ry="4" />
          <line className="anim-fig-soft" x1="64" y1="184" x2="78" y2="182" />
          <MotionCircle cx={236} cy={96} yValues={['96', '112', '96']} dur="2.2s" />
          <MotionPath
            d="M76 180 L136 142 L204 112"
            values={[
              'M76 180 L136 142 L204 112',
              'M76 182 L136 156 L204 130',
              'M76 180 L136 142 L204 112',
            ]}
            dur="2.2s"
          />
          <MotionPath
            d="M204 112 L198 146 L208 182"
            values={[
              'M204 112 L198 146 L208 182',
              'M204 130 L178 140 L208 182',
              'M204 112 L198 146 L208 182',
            ]}
            dur="2.2s"
          />
        </>
      )

    case 'pullup':
      return (
        <>
          <line className="anim-equip" x1="62" y1="46" x2="258" y2="46" strokeWidth={5} />
          <line className="anim-equip" x1="72" y1="46" x2="72" y2="56" strokeWidth={4} />
          <line className="anim-equip" x1="248" y1="46" x2="248" y2="56" strokeWidth={4} />
          <MotionCircle cx={160} cy={74} yValues={['74', '98', '74']} dur="2.6s" />
          <MotionPath
            d="M160 88 L160 142"
            values={['M160 88 L160 142', 'M160 110 L160 158', 'M160 88 L160 142']}
            dur="2.6s"
          />
          <MotionPath
            d="M152 104 L122 82 L144 50"
            values={[
              'M152 104 L122 82 L144 50',
              'M152 122 L140 86 L144 50',
              'M152 104 L122 82 L144 50',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M168 104 L198 82 L176 50"
            values={[
              'M168 104 L198 82 L176 50',
              'M168 122 L180 86 L176 50',
              'M168 104 L198 82 L176 50',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M152 142 L132 156 L148 172"
            values={[
              'M152 142 L132 156 L148 172',
              'M152 158 L132 174 L148 192',
              'M152 142 L132 156 L148 172',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M168 142 L188 156 L172 172"
            values={[
              'M168 142 L188 156 L172 172',
              'M168 158 L188 174 L172 192',
              'M168 142 L188 156 L172 172',
            ]}
            dur="2.6s"
          />
        </>
      )

    case 'row':
      return (
        <>
          <Floor />
          <path className="anim-fig" d="M78 191 L98 191 L120 156 L136 114" />
          <path className="anim-fig" d="M136 114 L208 88" />
          <circle className="anim-head" cx="224" cy="76" r="12" />
          <MotionPath
            d="M208 90 L202 120 L198 146"
            values={[
              'M208 90 L202 120 L198 146',
              'M208 90 L184 100 L180 114',
              'M208 90 L202 120 L198 146',
            ]}
            dur="2.3s"
          />
          <Translate values={['0 0', '-16 -32', '0 0']} dur="2.3s">
            <line className="anim-equip" x1="148" y1="146" x2="248" y2="146" strokeWidth={5} />
            <rect className="anim-equip-fill" x="140" y="132" width="10" height="28" rx="3" />
            <rect className="anim-equip-fill" x="246" y="132" width="10" height="28" rx="3" />
          </Translate>
        </>
      )

    case 'hinge':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="156" cy="192" rx="66" ry="4" />
          <MotionCircle
            cx={162}
            cy={44}
            r={12}
            xValues={['162', '205', '162']}
            yValues={['44', '96', '44']}
            dur="2.8s"
          />
          <MotionPath
            d="M150 112 L156 60"
            values={['M150 112 L156 60', 'M140 128 L189 108', 'M150 112 L156 60']}
            dur="2.8s"
          />
          <MotionPath
            d="M150 112 L152 150 L146 186 L164 186"
            values={[
              'M150 112 L152 150 L146 186 L164 186',
              'M140 128 L158 158 L146 186 L164 186',
              'M150 112 L152 150 L146 186 L164 186',
            ]}
            dur="2.8s"
          />
          <MotionPath
            d="M156 64 L160 92 L164 122"
            values={[
              'M156 64 L160 92 L164 122',
              'M189 108 L190 138 L193 168',
              'M156 64 L160 92 L164 122',
            ]}
            dur="2.8s"
          />
          <Translate values={['0 0', '29 46', '0 0']} dur="2.8s">
            <line className="anim-equip" x1="142" y1="122" x2="258" y2="122" strokeWidth={5} />
            <rect className="anim-equip-fill" x="136" y="108" width="10" height="28" rx="3" />
            <rect className="anim-equip-fill" x="254" y="108" width="10" height="28" rx="3" />
          </Translate>
        </>
      )

    case 'squat':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="152" cy="192" rx="54" ry="4" />
          <MotionCircle
            cx={164}
            cy={42}
            r={12}
            xValues={['164', '174', '164']}
            yValues={['42', '76', '42']}
            dur="2.8s"
          />
          <MotionPath
            d="M150 110 L158 58"
            values={['M150 110 L158 58', 'M134 138 L162 92', 'M150 110 L158 58']}
            dur="2.8s"
          />
          <MotionPath
            d="M150 110 L152 150 L146 186 L164 186"
            values={[
              'M150 110 L152 150 L146 186 L164 186',
              'M134 138 L170 148 L146 186 L164 186',
              'M150 110 L152 150 L146 186 L164 186',
            ]}
            dur="2.8s"
          />
          <Translate values={['0 0', '2 34', '0 0']} dur="2.8s">
            <line className="anim-equip" x1="104" y1="60" x2="214" y2="60" strokeWidth={5} />
            <rect className="anim-equip-fill" x="98" y="46" width="10" height="28" rx="3" />
            <rect className="anim-equip-fill" x="210" y="46" width="10" height="28" rx="3" />
            <path className="anim-fig" d="M158 66 L146 86 L130 62" />
          </Translate>
        </>
      )

    case 'lunge':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="154" cy="192" rx="86" ry="4" />
          <MotionCircle cx={162} cy={40} yValues={['40', '62', '40']} dur="2.6s" />
          <MotionPath
            d="M150 108 L156 56"
            values={['M150 108 L156 56', 'M150 130 L158 78', 'M150 108 L156 56']}
            dur="2.6s"
          />
          <MotionPath
            d="M156 64 L152 92 L150 118"
            values={[
              'M156 64 L152 92 L150 118',
              'M158 86 L154 114 L152 140',
              'M156 64 L152 92 L150 118',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M150 108 L188 142 L202 186 L220 186"
            values={[
              'M150 108 L188 142 L202 186 L220 186',
              'M150 130 L198 150 L202 186 L220 186',
              'M150 108 L188 142 L202 186 L220 186',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M150 108 L120 148 L86 172 L70 186"
            values={[
              'M150 108 L120 148 L86 172 L70 186',
              'M150 130 L114 174 L84 178 L68 188',
              'M150 108 L120 148 L86 172 L70 186',
            ]}
            dur="2.6s"
          />
          <Translate values={['0 0', '0 22', '0 0']} dur="2.6s">
            <line className="anim-equip" x1="134" y1="118" x2="166" y2="118" strokeWidth={5} />
            <rect className="anim-equip-fill" x="128" y="110" width="7" height="16" rx="2" />
            <rect className="anim-equip-fill" x="166" y="110" width="7" height="16" rx="2" />
          </Translate>
        </>
      )

    case 'curl':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="164" cy="46" r="12" />
          <path className="anim-fig" d="M148 116 L156 64" />
          <path className="anim-fig" d="M148 116 L146 152 L140 188 L158 188" />
          <MotionPath
            d="M156 68 L160 94 L158 120"
            values={[
              'M156 68 L160 94 L158 120',
              'M156 68 L160 94 L184 84',
              'M156 68 L160 94 L158 120',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '26 -36', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="144" y1="120" x2="172" y2="120" strokeWidth={5} />
            <rect className="anim-equip-fill" x="140" y="110" width="8" height="20" rx="2" />
            <rect className="anim-equip-fill" x="168" y="110" width="8" height="20" rx="2" />
          </Translate>
        </>
      )

    case 'tricep':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="162" cy="48" r="12" />
          <path className="anim-fig" d="M150 116 L156 64" />
          <path className="anim-fig" d="M150 116 L148 152 L142 188 L160 188" />
          <MotionPath
            d="M156 68 L168 36 L186 18"
            values={[
              'M156 68 L168 36 L186 18',
              'M156 68 L168 36 L144 46',
              'M156 68 L168 36 L186 18',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '-42 28', '0 0']} dur="2.4s">
            <line className="anim-equip" x1="176" y1="18" x2="196" y2="18" strokeWidth={5} />
            <rect className="anim-equip-fill" x="172" y="8" width="7" height="20" rx="2" />
            <rect className="anim-equip-fill" x="193" y="8" width="7" height="20" rx="2" />
          </Translate>
        </>
      )

    case 'shoulderPress':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="164" cy="46" r="12" />
          <path className="anim-fig" d="M148 116 L156 64" />
          <path className="anim-fig" d="M148 116 L146 152 L140 188 L158 188" />
          <MotionPath
            d="M156 68 L184 88 L172 62"
            values={[
              'M156 68 L184 88 L172 62',
              'M156 68 L164 40 L170 14',
              'M156 68 L184 88 L172 62',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '0 -44', '0 0']} dur="2.4s">
            <line className="anim-equip" x1="134" y1="58" x2="210" y2="58" strokeWidth={5} />
            <rect className="anim-equip-fill" x="128" y="44" width="9" height="28" rx="3" />
            <rect className="anim-equip-fill" x="207" y="44" width="9" height="28" rx="3" />
          </Translate>
        </>
      )

    case 'lateralRaise':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="160" cy="44" r="13" />
          <path className="anim-fig" d="M160 64 L160 118" />
          <path className="anim-fig" d="M160 118 L144 154 L140 190" />
          <path className="anim-fig" d="M160 118 L176 154 L180 190" />
          <MotionPath
            d="M146 74 L132 112 L128 148"
            values={[
              'M146 74 L132 112 L128 148',
              'M146 74 L106 74 L66 74',
              'M146 74 L132 112 L128 148',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M174 74 L188 112 L192 148"
            values={[
              'M174 74 L188 112 L192 148',
              'M174 74 L214 74 L254 74',
              'M174 74 L188 112 L192 148',
            ]}
            dur="2.6s"
          />
          <Translate values={['0 0', '-62 -74', '0 0']} dur="2.6s">
            <circle className="anim-equip-fill" cx="128" cy="148" r="7" />
          </Translate>
          <Translate values={['0 0', '62 -74', '0 0']} dur="2.6s">
            <circle className="anim-equip-fill" cx="192" cy="148" r="7" />
          </Translate>
        </>
      )

    case 'plank':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="150" cy="192" rx="86" ry="4" />
          <Translate values={['0 0', '0 -2', '0 0']} dur="3.2s">
            <path className="anim-fig-soft" d="M74 180 L58 186" />
            <MotionCircle cx={232} cy={100} r={12} yValues={['100', '98', '100']} dur="3.2s" />
            <path className="anim-fig" d="M74 180 L136 144 L206 114" />
            <path className="anim-fig" d="M206 114 L196 160 L226 182" />
            <circle className="anim-core" cx="142" cy="146" r="14">
              <animate
                attributeName="opacity"
                values="0.2;0.55;0.2"
                dur="3.2s"
                repeatCount="indefinite"
                {...timing(3)}
              />
            </circle>
          </Translate>
        </>
      )

    case 'crunch':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="160" cy="190" rx="76" ry="4" />
          <MotionCircle
            cx={84}
            cy={154}
            xValues={['84', '106', '84']}
            yValues={['154', '114', '154']}
            dur="2.4s"
          />
          <MotionPath
            d="M100 160 L160 168"
            values={['M100 160 L160 168', 'M122 132 L160 168', 'M100 160 L160 168']}
            dur="2.4s"
          />
          <MotionPath
            d="M104 160 L78 144 L82 128"
            values={[
              'M104 160 L78 144 L82 128',
              'M124 132 L98 122 L102 104',
              'M104 160 L78 144 L82 128',
            ]}
            dur="2.4s"
          />
          <path className="anim-fig" d="M160 168 L190 138 L208 190 L224 190" />
        </>
      )

    case 'hangRaise':
      return (
        <>
          <line className="anim-equip" x1="84" y1="46" x2="236" y2="46" strokeWidth={5} />
          <line className="anim-equip" x1="92" y1="46" x2="92" y2="54" strokeWidth={4} />
          <line className="anim-equip" x1="228" y1="46" x2="228" y2="54" strokeWidth={4} />
          <MotionCircle cx={160} cy={94} r={12} />
          <path className="anim-fig" d="M144 112 L140 78 L146 46" />
          <path className="anim-fig" d="M176 112 L180 78 L174 46" />
          <path className="anim-fig" d="M160 108 L160 150" />
          <MotionPath
            d="M152 150 L150 178 L148 204"
            values={[
              'M152 150 L150 178 L148 204',
              'M152 150 L190 144 L226 136',
              'M152 150 L150 178 L148 204',
            ]}
            dur="2.6s"
          />
          <MotionPath
            d="M168 150 L170 178 L172 204"
            values={[
              'M168 150 L170 178 L172 204',
              'M168 150 L192 150 L226 144',
              'M168 150 L170 178 L172 204',
            ]}
            dur="2.6s"
          />
        </>
      )

    case 'run': {
      const legA = 'M148 108 L170 134 L164 166 L182 174'
      const legB = 'M148 108 L126 132 L106 148 L90 160'
      const armA = 'M152 74 L176 90 L166 106'
      const armB = 'M152 74 L128 92 L118 110'
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="40" y1="184" x2="284" y2="184" strokeWidth={5} />
          <line className="anim-belt" x1="52" y1="190" x2="272" y2="190" strokeWidth={4}>
            <animate
              attributeName="stroke-dashoffset"
              values="0; -48"
              dur="0.5s"
              repeatCount="indefinite"
            />
          </line>
          <line className="anim-equip" x1="276" y1="184" x2="276" y2="66" strokeWidth={4} />
          <line className="anim-equip" x1="276" y1="70" x2="252" y2="62" strokeWidth={4} />
          <Translate values={['0 0', '0 -3', '0 0']} dur="0.45s">
            <MotionCircle cx={150} cy={60} yValues={['60', '57', '60']} dur="0.45s" />
            <path className="anim-fig" d="M146 108 L152 72" />
            <MotionPath d={legA} values={[legA, legB, legA]} dur="0.9s" />
            <MotionPath d={legB} values={[legB, legA, legB]} dur="0.9s" className="anim-fig-soft" />
            <MotionPath d={armA} values={[armA, armB, armA]} dur="0.9s" />
            <MotionPath d={armB} values={[armB, armA, armB]} dur="0.9s" className="anim-fig-soft" />
          </Translate>
        </>
      )
    }

    case 'cycle': {
      const legA = 'M140 118 L172 124 L186 140'
      const legB = 'M140 118 L164 138 L148 166'
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="86" y1="190" x2="248" y2="190" strokeWidth={5} />
          <circle className="anim-equip" cx="118" cy="160" r="22" fill="rgba(57,212,196,0.10)" />
          <circle className="anim-equip" cx="214" cy="164" r="16" fill="rgba(57,212,196,0.10)" />
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="0 214 164; 360 214 164"
              dur="1.2s"
              repeatCount="indefinite"
            />
            <line className="anim-equip" x1="198" y1="164" x2="230" y2="164" strokeWidth={3} />
            <line className="anim-equip" x1="214" y1="148" x2="214" y2="180" strokeWidth={3} />
          </g>
          <path className="anim-equip" d="M118 160 L150 118 L214 164" strokeWidth={4} />
          <line className="anim-equip" x1="130" y1="116" x2="170" y2="116" strokeWidth={5} />
          <path className="anim-equip" d="M214 164 L206 96 L228 96" strokeWidth={4} />
          <circle className="anim-head" cx="188" cy="58" r="12" />
          <path className="anim-fig" d="M140 118 L176 74" />
          <path className="anim-fig" d="M176 78 L194 94 L216 96" />
          <MotionPath d={legA} values={[legA, legB, legA]} dur="1.3s" />
          <MotionPath
            d={legB}
            values={[legB, legA, legB]}
            dur="1.3s"
            className="anim-fig-soft"
          />
        </>
      )
    }

    case 'jumpRope':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="160" cy="192" rx="54" ry="4" />
          <path className="anim-rope" d="M96 116 Q160 264 224 116">
            <animate
              attributeName="stroke-dashoffset"
              values="0; -30"
              dur="0.6s"
              repeatCount="indefinite"
            />
          </path>
          <Translate values={['0 0', '0 -14', '0 0']} dur="0.75s">
            <MotionCircle cx={160} cy={68} r={13} yValues={['68', '54', '68']} dur="0.75s" />
            <path className="anim-fig" d="M160 86 L160 136" />
            <path className="anim-fig" d="M160 92 L128 112 L100 118" />
            <path className="anim-fig" d="M160 92 L192 112 L220 118" />
            <path className="anim-fig" d="M160 136 L144 164 L136 186" />
            <path className="anim-fig" d="M160 136 L176 164 L184 186" />
            <line className="anim-equip" x1="92" y1="118" x2="108" y2="114" strokeWidth={4} />
            <line className="anim-equip" x1="212" y1="114" x2="228" y2="118" strokeWidth={4} />
          </Translate>
        </>
      )

    case 'swimFreestyle':
      return <FreestyleScene />
    case 'swimPaddles':
      return <FreestyleScene gear="paddles" />
    case 'swimFins':
      return <FreestyleScene gear="fins" />

    case 'swimBreaststroke':
      return (
        <WaterScene>
          <Translate values={['0 0', '0 -3', '0 0']} dur="2.2s">
            <MotionCircle cx={212} cy={112} r={12} />
            <path className="anim-fig" d="M200 118 L126 124" />
            <MotionPath
              d="M196 120 L216 130 L238 128"
              values={[
                'M196 120 L216 130 L238 128',
                'M196 120 L182 136 L158 142',
                'M196 120 L178 128 L156 118',
                'M196 120 L216 130 L238 128',
              ]}
              dur="2.2s"
            />
            <MotionPath
              d="M130 124 L100 128 L72 130"
              values={[
                'M130 124 L100 128 L72 130',
                'M130 124 L98 108 L78 130',
                'M130 124 L98 108 L78 130',
                'M130 124 L100 128 L72 130',
              ]}
              dur="2.2s"
            />
          </Translate>
        </WaterScene>
      )

    case 'swimBackstroke':
      return (
        <WaterScene>
          <MotionCircle cx={214} cy={126} r={12} />
          <path className="anim-fig" d="M202 130 L122 132" />
          <MotionPath
            d="M196 130 L214 136 L234 140"
            values={[
              'M196 130 L214 136 L234 140',
              'M196 130 L190 142 L164 146',
              'M196 130 L180 118 L152 112',
              'M196 130 L202 94 L228 76',
              'M196 130 L214 136 L234 140',
            ]}
            dur="1.8s"
          />
          <MotionPath
            d="M126 132 L100 128 L74 126"
            values={[
              'M126 132 L100 128 L74 126',
              'M126 132 L100 138 L74 146',
              'M126 132 L100 128 L74 126',
            ]}
            dur="0.7s"
          />
          <MotionPath
            d="M126 132 L100 138 L74 146"
            values={[
              'M126 132 L100 138 L74 146',
              'M126 132 L100 128 L74 126',
              'M126 132 L100 138 L74 146',
            ]}
            dur="0.7s"
            className="anim-fig-soft"
          />
        </WaterScene>
      )

    case 'swimButterfly':
      return (
        <WaterScene>
          <Translate values={['0 0', '0 -4', '0 0']} dur="1.4s">
            <MotionCircle cx={214} cy={112} r={12} />
            <path className="anim-fig" d="M202 118 L122 124" />
            <MotionPath
              d="M198 118 L216 128 L238 134"
              values={[
                'M198 118 L216 128 L238 134',
                'M198 118 L184 136 L158 140',
                'M198 118 L170 120 L144 126',
                'M198 118 L184 90 L210 76',
                'M198 118 L216 128 L238 134',
              ]}
              dur="1.9s"
            />
            <MotionPath
              d="M126 124 L102 116 L78 110"
              values={[
                'M126 124 L102 116 L78 110',
                'M126 124 L102 136 L78 142',
                'M126 124 L102 116 L78 110',
              ]}
              dur="1.2s"
            />
          </Translate>
        </WaterScene>
      )

    case 'swimKick':
      return (
        <WaterScene>
          <MotionCircle cx={202} cy={112} r={12} />
          <path className="anim-fig" d="M192 118 L120 126" />
          <path className="anim-fig" d="M190 120 L210 128 L226 122" />
          <rect className="anim-equip-fill" x="222" y="108" width="48" height="16" rx="6" />
          <MotionPath
            d="M126 126 L102 120 L76 118"
            values={[
              'M126 126 L102 120 L76 118',
              'M126 126 L102 130 L76 138',
              'M126 126 L102 120 L76 118',
            ]}
            dur="0.7s"
          />
          <MotionPath
            d="M126 126 L102 132 L76 138"
            values={[
              'M126 126 L102 132 L76 138',
              'M126 126 L102 122 L76 118',
              'M126 126 L102 132 L76 138',
            ]}
            dur="0.7s"
            className="anim-fig-soft"
          />
        </WaterScene>
      )

    case 'swimAqua':
      return (
        <WaterScene>
          <Translate values={['0 0', '0 -5', '0 0']} dur="1.2s">
            <MotionCircle cx={160} cy={66} r={13} />
            <path className="anim-fig" d="M160 84 L160 148" />
            <MotionPath
              d="M146 92 L128 122 L116 148"
              values={[
                'M146 92 L128 122 L116 148',
                'M146 92 L108 88 L70 76',
                'M146 92 L128 122 L116 148',
              ]}
              dur="1.8s"
            />
            <MotionPath
              d="M174 92 L192 122 L204 148"
              values={[
                'M174 92 L192 122 L204 148',
                'M174 92 L212 88 L250 76',
                'M174 92 L192 122 L204 148',
              ]}
              dur="1.8s"
            />
          </Translate>
        </WaterScene>
      )

    case 'stretch':
      return (
        <>
          <Floor />
          <path className="anim-fig" d="M150 112 L148 150 L142 190 L160 190" />
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="0 150 112; 62 150 112; 0 150 112"
              dur="3.2s"
              repeatCount="indefinite"
              {...timing(3)}
            />
            <circle className="anim-head" cx="150" cy="44" r="12" />
            <path className="anim-fig" d="M150 112 L152 60" />
            <path className="anim-fig" d="M152 70 L154 96 L156 120" />
          </g>
        </>
      )

    case 'dumbbellPress':
      return (
        <>
          <Floor />
          <rect className="anim-equip" x="82" y="152" width="174" height="10" rx="5" fill="rgba(57,212,196,0.12)" />
          <line className="anim-equip" x1="112" y1="162" x2="112" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="226" y1="162" x2="226" y2="194" strokeWidth={4} />
          <circle className="anim-head" cx="238" cy="128" r="12" />
          <path className="anim-fig" d="M226 134 L122 142 L86 142 L86 190 L72 190" />
          <MotionPath
            className="anim-fig-soft"
            d="M210 136 L204 110 L204 86"
            values={[
              'M210 136 L204 110 L204 86',
              'M210 136 L196 120 L202 102',
              'M210 136 L204 110 L204 86',
            ]}
            dur="2.2s"
          />
          <MotionPath
            d="M204 136 L198 108 L198 82"
            values={[
              'M204 136 L198 108 L198 82',
              'M204 136 L190 118 L196 100',
              'M204 136 L198 108 L198 82',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '0 18', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="178" y1="82" x2="218" y2="82" strokeWidth={5} />
            <rect className="anim-equip-fill" x="172" y="68" width="10" height="28" rx="3" />
            <rect className="anim-equip-fill" x="214" y="68" width="10" height="28" rx="3" />
          </Translate>
        </>
      )

    case 'machinePress':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="64" y1="190" x2="246" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="72" y1="100" x2="72" y2="190" strokeWidth={4} />
          <rect className="anim-equip" x="64" y="74" width="16" height="44" rx="4" fill="rgba(57,212,196,0.14)" strokeWidth={3.5} />
          <line className="anim-pad" x1="86" y1="92" x2="86" y2="160" />
          <line className="anim-pad" x1="104" y1="156" x2="178" y2="156" />
          <line className="anim-equip" x1="150" y1="166" x2="150" y2="190" strokeWidth={4} />
          <circle className="anim-head" cx="130" cy="72" r="12" />
          <path className="anim-fig" d="M140 144 L128 90" />
          <path className="anim-fig" d="M140 144 L186 150 L190 188 L208 188" />
          <MotionPath
            d="M130 94 L156 112 L176 102"
            values={[
              'M130 94 L156 112 L176 102',
              'M130 94 L152 96 L196 98',
              'M130 94 L156 112 L176 102',
            ]}
            dur="2.3s"
          />
          <Translate values={['0 0', '18 -2', '0 0']} dur="2.3s">
            <line className="anim-equip" x1="180" y1="86" x2="180" y2="118" strokeWidth={5} />
          </Translate>
        </>
      )

    case 'fly':
      return (
        <>
          <rect className="anim-pad" x="132" y="38" width="56" height="158" rx="12" strokeWidth={10} />
          <circle className="anim-head" cx="160" cy="58" r="13" />
          <path className="anim-fig" d="M160 74 L160 146" />
          <path className="anim-fig-soft" d="M160 146 L146 186" />
          <path className="anim-fig-soft" d="M160 146 L174 186" />
          <MotionPath
            d="M148 92 L142 102 L140 112"
            values={[
              'M148 92 L142 102 L140 112',
              'M148 92 L116 96 L82 102',
              'M148 92 L142 102 L140 112',
            ]}
            dur="2.4s"
          />
          <MotionPath
            d="M172 92 L178 102 L180 112"
            values={[
              'M172 92 L178 102 L180 112',
              'M172 92 L204 96 L238 102',
              'M172 92 L178 102 L180 112',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '-58 -10', '0 0']} dur="2.4s">
            <line className="anim-equip" x1="128" y1="112" x2="152" y2="112" strokeWidth={5} />
            <rect className="anim-equip-fill" x="124" y="102" width="7" height="20" rx="2" />
            <rect className="anim-equip-fill" x="149" y="102" width="7" height="20" rx="2" />
          </Translate>
          <Translate values={['0 0', '58 -10', '0 0']} dur="2.4s">
            <line className="anim-equip" x1="168" y1="112" x2="192" y2="112" strokeWidth={5} />
            <rect className="anim-equip-fill" x="164" y="102" width="7" height="20" rx="2" />
            <rect className="anim-equip-fill" x="189" y="102" width="7" height="20" rx="2" />
          </Translate>
        </>
      )

    case 'crossover':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="54" y1="70" x2="54" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="266" y1="70" x2="266" y2="190" strokeWidth={4} />
          <circle className="anim-equip-fill" cx="62" cy="68" r="7" />
          <circle className="anim-equip-fill" cx="258" cy="68" r="7" />
          <circle className="anim-head" cx="160" cy="48" r="13" />
          <path className="anim-fig" d="M160 68 L160 126" />
          <path className="anim-fig" d="M160 126 L142 160 L136 190" />
          <path className="anim-fig" d="M160 126 L178 160 L184 190" />
          <MotionPath
            d="M146 78 L104 82 L66 86"
            values={[
              'M146 78 L104 82 L66 86',
              'M146 78 L140 98 L152 110',
              'M146 78 L104 82 L66 86',
            ]}
            dur="2.4s"
          />
          <MotionPath
            d="M174 78 L216 82 L254 86"
            values={[
              'M174 78 L216 82 L254 86',
              'M174 78 L180 98 L168 110',
              'M174 78 L216 82 L254 86',
            ]}
            dur="2.4s"
          />
          <MotionPath
            className="anim-cable"
            d="M62 68 L66 86"
            values={['M62 68 L66 86', 'M62 68 L152 110', 'M62 68 L66 86']}
            dur="2.4s"
          />
          <MotionPath
            className="anim-cable"
            d="M258 68 L254 86"
            values={['M258 68 L254 86', 'M258 68 L168 110', 'M258 68 L254 86']}
            dur="2.4s"
          />
          <Translate values={['0 0', '86 24', '0 0']} dur="2.4s">
            <circle className="anim-equip-fill" cx="66" cy="86" r="5" />
          </Translate>
          <Translate values={['0 0', '-86 24', '0 0']} dur="2.4s">
            <circle className="anim-equip-fill" cx="254" cy="86" r="5" />
          </Translate>
        </>
      )

    case 'dips':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="88" y1="190" x2="232" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="104" y1="140" x2="104" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="216" y1="140" x2="216" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="96" y1="140" x2="138" y2="140" strokeWidth={5} />
          <line className="anim-equip" x1="182" y1="140" x2="224" y2="140" strokeWidth={5} />
          <Translate values={['0 0', '0 18', '0 0']} dur="2.2s">
            <MotionCircle cx={160} cy={74} r={12} />
            <path className="anim-fig" d="M160 92 L160 146" />
            <path className="anim-fig" d="M154 146 L140 168 L150 182" />
            <path className="anim-fig" d="M166 146 L180 168 L170 182" />
          </Translate>
          <MotionPath
            d="M146 98 L132 118 L120 140"
            values={[
              'M146 98 L132 118 L120 140',
              'M146 116 L120 124 L120 140',
              'M146 98 L132 118 L120 140',
            ]}
            dur="2.2s"
          />
          <MotionPath
            d="M174 98 L188 118 L200 140"
            values={[
              'M174 98 L188 118 L200 140',
              'M174 116 L200 124 L200 140',
              'M174 98 L188 118 L200 140',
            ]}
            dur="2.2s"
          />
        </>
      )

    case 'backExtension':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="94" y1="136" x2="208" y2="136" />
          <line className="anim-equip" x1="112" y1="142" x2="112" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="200" y1="142" x2="200" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="62" y1="146" x2="96" y2="146" strokeWidth={5} />
          <circle className="anim-equip-fill" cx="88" cy="146" r="7" />
          <path className="anim-fig-soft" d="M150 132 L122 140 L96 148" />
          <MotionCircle
            cx={226}
            cy={94}
            xValues={['226', '222', '226']}
            yValues={['94', '164', '94']}
            dur="2.6s"
          />
          <MotionPath
            d="M150 130 L208 106"
            values={['M150 130 L208 106', 'M150 130 L202 158', 'M150 130 L208 106']}
            dur="2.6s"
          />
          <MotionPath
            d="M202 110 L192 122 L206 124"
            values={[
              'M202 110 L192 122 L206 124',
              'M198 154 L186 162 L200 166',
              'M202 110 L192 122 L206 124',
            ]}
            dur="2.6s"
          />
        </>
      )

    case 'oneArmRow':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="92" y1="148" x2="220" y2="148" />
          <line className="anim-equip" x1="108" y1="154" x2="108" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="204" y1="154" x2="204" y2="190" strokeWidth={4} />
          <path className="anim-fig-soft" d="M118 132 L114 144 L86 164 L74 160" />
          <path className="anim-fig" d="M118 132 L112 162 L100 190 L116 190" />
          <path className="anim-fig" d="M118 132 L202 112" />
          <circle className="anim-head" cx="218" cy="102" r="12" />
          <path className="anim-fig-soft" d="M202 114 L214 130 L210 144" />
          <MotionPath
            d="M202 116 L204 142 L202 168"
            values={[
              'M202 116 L204 142 L202 168',
              'M202 116 L226 124 L208 138',
              'M202 116 L204 142 L202 168',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '6 -30', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="186" y1="168" x2="218" y2="168" strokeWidth={5} />
            <rect className="anim-equip-fill" x="182" y="156" width="8" height="24" rx="2" />
            <rect className="anim-equip-fill" x="214" y="156" width="8" height="24" rx="2" />
          </Translate>
        </>
      )

    case 'latPulldown':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="250" y1="52" x2="250" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="250" y1="52" x2="238" y2="52" strokeWidth={4} />
          <circle className="anim-equip-fill" cx="238" cy="52" r="7" />
          <line className="anim-pad" x1="108" y1="152" x2="190" y2="152" />
          <line className="anim-equip" x1="150" y1="160" x2="150" y2="190" strokeWidth={4} />
          <rect className="anim-equip" x="238" y="130" width="14" height="34" rx="4" fill="rgba(57,212,196,0.14)" strokeWidth={3} />
          <circle className="anim-head" cx="138" cy="74" r="12" />
          <path className="anim-fig" d="M144 142 L138 92" />
          <path className="anim-fig" d="M144 142 L188 148 L192 186 L210 186" />
          <MotionPath
            d="M138 94 L166 72 L190 64"
            values={[
              'M138 94 L166 72 L190 64',
              'M138 94 L172 96 L178 114',
              'M138 94 L166 72 L190 64',
            ]}
            dur="2.3s"
          />
          <MotionPath
            className="anim-cable"
            d="M238 52 L190 64"
            values={['M238 52 L190 64', 'M238 52 L178 114', 'M238 52 L190 64']}
            dur="2.3s"
          />
          <Translate values={['0 0', '-12 50', '0 0']} dur="2.3s">
            <line className="anim-equip" x1="162" y1="64" x2="220" y2="64" strokeWidth={5} />
          </Translate>
        </>
      )

    case 'seatedRow':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="94" y1="168" x2="180" y2="168" />
          <line className="anim-equip" x1="238" y1="168" x2="238" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="212" y1="146" x2="212" y2="190" strokeWidth={5} />
          <circle className="anim-equip-fill" cx="248" cy="164" r="7" />
          <circle className="anim-head" cx="126" cy="92" r="12" />
          <path className="anim-fig" d="M120 158 L126 110" />
          <path className="anim-fig" d="M120 158 L174 150 L202 174 L214 176" />
          <MotionPath
            d="M126 112 L158 132 L190 146"
            values={[
              'M126 112 L158 132 L190 146',
              'M126 112 L104 128 L140 138',
              'M126 112 L158 132 L190 146',
            ]}
            dur="2.3s"
          />
          <MotionPath
            className="anim-cable"
            d="M248 164 L190 146"
            values={['M248 164 L190 146', 'M248 164 L140 138', 'M248 164 L190 146']}
            dur="2.3s"
          />
          <Translate values={['0 0', '-50 -8', '0 0']} dur="2.3s">
            <line className="anim-equip" x1="190" y1="132" x2="190" y2="160" strokeWidth={5} />
          </Translate>
        </>
      )

    case 'rower':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="52" y1="178" x2="280" y2="178" strokeWidth={5} />
          <line className="anim-equip" x1="88" y1="178" x2="88" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="236" y1="172" x2="236" y2="194" strokeWidth={4} />
          <circle className="anim-equip" cx="252" cy="152" r="18" fill="rgba(57,212,196,0.10)" />
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 252 152; 360 252 152" dur="1s" repeatCount="indefinite" />
            <line className="anim-equip" x1="236" y1="152" x2="268" y2="152" strokeWidth={3} />
            <line className="anim-equip" x1="252" y1="136" x2="252" y2="168" strokeWidth={3} />
          </g>
          <line className="anim-equip" x1="212" y1="144" x2="212" y2="180" strokeWidth={4} />
          <Translate values={['0 0', '-40 0', '0 0']} dur="2s">
            <rect className="anim-pad" x="146" y="152" width="44" height="8" rx="4" strokeWidth={8} />
          </Translate>
          <MotionCircle cx={178} cy={90} xValues={['178', '110', '178']} yValues={['90', '92', '90']} dur="2s" />
          <MotionPath
            d="M166 150 L158 104"
            values={['M166 150 L158 104', 'M126 150 L118 108', 'M166 150 L158 104']}
            dur="2s"
          />
          <MotionPath
            d="M158 108 L196 118 L230 130"
            values={[
              'M158 108 L196 118 L230 130',
              'M118 112 L100 130 L132 136',
              'M158 108 L196 118 L230 130',
            ]}
            dur="2s"
          />
          <MotionPath
            d="M166 150 L192 112 L210 156 L224 162"
            values={[
              'M166 150 L192 112 L210 156 L224 162',
              'M126 150 L170 150 L208 158 L224 162',
              'M166 150 L192 112 L210 156 L224 162',
            ]}
            dur="2s"
          />
          <MotionPath
            className="anim-cable"
            d="M248 152 L230 130"
            values={['M248 152 L230 130', 'M248 152 L134 136', 'M248 152 L230 130']}
            dur="2s"
          />
          <Translate values={['0 0', '-96 6', '0 0']} dur="2s">
            <line className="anim-equip" x1="230" y1="118" x2="230" y2="142" strokeWidth={5} />
          </Translate>
        </>
      )

    case 'smithSquat':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="100" y1="34" x2="100" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="220" y1="34" x2="220" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="96" y1="44" x2="112" y2="44" strokeWidth={3} />
          <line className="anim-equip" x1="208" y1="44" x2="224" y2="44" strokeWidth={3} />
          <ellipse className="anim-shadow" cx="152" cy="192" rx="54" ry="4" />
          <MotionCircle cx={164} cy={42} xValues={['164', '174', '164']} yValues={['42', '76', '42']} dur="2.8s" />
          <MotionPath
            d="M150 110 L158 58"
            values={['M150 110 L158 58', 'M134 138 L162 92', 'M150 110 L158 58']}
            dur="2.8s"
          />
          <MotionPath
            d="M150 110 L152 150 L146 186 L164 186"
            values={[
              'M150 110 L152 150 L146 186 L164 186',
              'M134 138 L170 148 L146 186 L164 186',
              'M150 110 L152 150 L146 186 L164 186',
            ]}
            dur="2.8s"
          />
          <Translate values={['0 0', '2 34', '0 0']} dur="2.8s">
            <line className="anim-equip" x1="100" y1="60" x2="220" y2="60" strokeWidth={5} />
            <rect className="anim-equip-fill" x="92" y="46" width="10" height="28" rx="3" />
            <rect className="anim-equip-fill" x="218" y="46" width="10" height="28" rx="3" />
            <path className="anim-fig" d="M158 66 L146 86 L130 62" />
          </Translate>
        </>
      )

    case 'legPress':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="66" y1="174" x2="126" y2="104" />
          <line className="anim-pad" x1="84" y1="172" x2="146" y2="172" />
          <line className="anim-equip" x1="70" y1="182" x2="70" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="140" y1="182" x2="140" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="160" y1="174" x2="266" y2="84" strokeWidth={3} />
          <circle className="anim-head" cx="82" cy="110" r="12" />
          <path className="anim-fig" d="M104 160 L84 124" />
          <path className="anim-fig-soft" d="M84 128 L104 146 L122 162" />
          <MotionPath
            d="M104 160 L152 116 L188 132"
            values={[
              'M104 160 L152 116 L188 132',
              'M104 160 L172 128 L218 105',
              'M104 160 L152 116 L188 132',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '32 -27', '0 0']} dur="2.4s">
            <line className="anim-pad" x1="196" y1="94" x2="196" y2="156" />
          </Translate>
        </>
      )

    case 'legExtension':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="84" y1="84" x2="84" y2="152" />
          <line className="anim-pad" x1="108" y1="152" x2="196" y2="152" />
          <line className="anim-equip" x1="100" y1="162" x2="100" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="222" y1="126" x2="222" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="222" y1="126" x2="206" y2="126" strokeWidth={4} />
          <circle className="anim-head" cx="122" cy="66" r="12" />
          <path className="anim-fig" d="M136 142 L126 86" />
          <path className="anim-fig-soft" d="M126 92 L112 112 L116 138" />
          <circle className="anim-equip-fill" cx="190" cy="144" r="6" />
          <MotionPath
            d="M136 142 L190 144 L194 182"
            values={[
              'M136 142 L190 144 L194 182',
              'M136 142 L190 144 L236 128',
              'M136 142 L190 144 L194 182',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '42 -54', '0 0']} dur="2.2s">
            <circle className="anim-equip-fill" cx="194" cy="182" r="8" />
          </Translate>
        </>
      )

    case 'legCurl':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="82" y1="140" x2="244" y2="140" />
          <line className="anim-equip" x1="104" y1="148" x2="104" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="222" y1="148" x2="222" y2="194" strokeWidth={4} />
          <circle className="anim-head" cx="230" cy="120" r="12" />
          <path className="anim-fig" d="M218 126 L150 134" />
          <path className="anim-fig" d="M210 128 L192 120 L182 126" />
          <MotionPath
            d="M150 134 L102 138 L60 142"
            values={[
              'M150 134 L102 138 L60 142',
              'M150 134 L102 138 L68 98',
              'M150 134 L102 138 L60 142',
            ]}
            dur="2.2s"
          />
          <MotionPath
            className="anim-fig-soft"
            d="M150 134 L102 140 L62 148"
            values={[
              'M150 134 L102 140 L62 148',
              'M150 134 L102 140 L68 104',
              'M150 134 L102 140 L62 148',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '8 -44', '0 0']} dur="2.2s">
            <circle className="anim-equip-fill" cx="60" cy="142" r="8" />
          </Translate>
        </>
      )

    case 'calfRaise':
      return (
        <>
          <Floor />
          <rect className="anim-equip" x="120" y="178" width="76" height="14" rx="4" fill="rgba(57,212,196,0.12)" />
          <Translate values={['0 0', '0 -10', '0 0']} dur="2s">
            <circle className="anim-head" cx="160" cy="46" r="12" />
            <path className="anim-fig" d="M148 116 L156 64" />
            <path className="anim-fig" d="M156 68 L160 94 L158 120" />
          </Translate>
          <MotionPath
            d="M148 116 L150 152 L144 178 L174 178"
            values={[
              'M148 116 L150 152 L144 178 L174 178',
              'M148 106 L150 144 L140 166 L174 178',
              'M148 116 L150 152 L144 178 L174 178',
            ]}
            dur="2s"
          />
        </>
      )

    case 'seatedShoulderPress':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="100" y1="86" x2="100" y2="152" />
          <line className="anim-pad" x1="118" y1="152" x2="196" y2="152" />
          <line className="anim-equip" x1="112" y1="162" x2="112" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="184" y1="162" x2="184" y2="194" strokeWidth={4} />
          <circle className="anim-head" cx="128" cy="74" r="12" />
          <path className="anim-fig" d="M140 142 L128 90" />
          <path className="anim-fig" d="M140 142 L188 148 L190 186 L208 186" />
          <MotionPath
            d="M128 92 L160 108 L150 84"
            values={[
              'M128 92 L160 108 L150 84',
              'M128 92 L148 66 L152 38',
              'M128 92 L160 108 L150 84',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '2 -46', '0 0']} dur="2.4s">
            <line className="anim-equip" x1="136" y1="84" x2="164" y2="84" strokeWidth={5} />
            <rect className="anim-equip-fill" x="132" y="74" width="7" height="20" rx="2" />
            <rect className="anim-equip-fill" x="161" y="74" width="7" height="20" rx="2" />
          </Translate>
        </>
      )

    case 'uprightRow':
      return (
        <>
          <Floor />
          <MotionCircle cx={160} cy={48} r={13} />
          <path className="anim-fig" d="M160 68 L160 126" />
          <path className="anim-fig" d="M160 126 L142 160 L136 190" />
          <path className="anim-fig" d="M160 126 L178 160 L184 190" />
          <MotionPath
            d="M146 78 L136 100 L140 120"
            values={[
              'M146 78 L136 100 L140 120',
              'M146 78 L114 70 L142 64',
              'M146 78 L136 100 L140 120',
            ]}
            dur="2.4s"
          />
          <MotionPath
            d="M174 78 L184 100 L180 120"
            values={[
              'M174 78 L184 100 L180 120',
              'M174 78 L206 70 L178 64',
              'M174 78 L184 100 L180 120',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '0 -56', '0 0']} dur="2.4s">
            <line className="anim-equip" x1="126" y1="120" x2="194" y2="120" strokeWidth={5} />
            <rect className="anim-equip-fill" x="120" y="108" width="8" height="24" rx="2" />
            <rect className="anim-equip-fill" x="192" y="108" width="8" height="24" rx="2" />
          </Translate>
        </>
      )

    case 'reverseFly':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="124" y1="142" x2="196" y2="142" />
          <line className="anim-equip" x1="118" y1="150" x2="118" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="202" y1="150" x2="202" y2="194" strokeWidth={4} />
          <circle className="anim-head" cx="160" cy="62" r="13" />
          <path className="anim-fig" d="M160 82 L160 136" />
          <path className="anim-fig" d="M154 138 L140 166 L136 190" />
          <path className="anim-fig" d="M166 138 L180 166 L184 190" />
          <MotionPath
            d="M146 88 L148 100 L146 110"
            values={[
              'M146 88 L148 100 L146 110',
              'M146 88 L112 92 L76 96',
              'M146 88 L148 100 L146 110',
            ]}
            dur="2.4s"
          />
          <MotionPath
            d="M174 88 L172 100 L174 110"
            values={[
              'M174 88 L172 100 L174 110',
              'M174 88 L208 92 L244 96',
              'M174 88 L172 100 L174 110',
            ]}
            dur="2.4s"
          />
          <Translate values={['0 0', '-70 -14', '0 0']} dur="2.4s">
            <rect className="anim-equip-fill" x="140" y="100" width="12" height="20" rx="4" />
          </Translate>
          <Translate values={['0 0', '70 -14', '0 0']} dur="2.4s">
            <rect className="anim-equip-fill" x="168" y="100" width="12" height="20" rx="4" />
          </Translate>
        </>
      )

    case 'shrug':
      return (
        <>
          <Floor />
          <MotionCircle cx={160} cy={46} r={13} />
          <path className="anim-fig" d="M160 66 L160 132" />
          <path className="anim-fig" d="M160 132 L144 160 L136 190" />
          <path className="anim-fig" d="M160 132 L176 160 L184 190" />
          <Translate values={['0 0', '0 -14', '0 0']} dur="1.8s">
            <path className="anim-fig" d="M146 76 L140 106 L138 136" />
            <path className="anim-fig" d="M174 76 L180 106 L182 136" />
            <circle className="anim-equip-fill" cx="136" cy="136" r="8" />
            <circle className="anim-equip-fill" cx="184" cy="136" r="8" />
          </Translate>
        </>
      )

    case 'barbellCurl':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="164" cy="46" r="12" />
          <path className="anim-fig" d="M148 116 L156 64" />
          <path className="anim-fig" d="M148 116 L146 152 L140 188 L158 188" />
          <MotionPath
            d="M156 68 L160 94 L158 120"
            values={[
              'M156 68 L160 94 L158 120',
              'M156 68 L160 94 L184 84',
              'M156 68 L160 94 L158 120',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '26 -36', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="112" y1="120" x2="230" y2="120" strokeWidth={5} />
            <rect className="anim-equip-fill" x="104" y="102" width="10" height="36" rx="3" />
            <rect className="anim-equip-fill" x="228" y="102" width="10" height="36" rx="3" />
          </Translate>
        </>
      )

    case 'hammerCurl':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="164" cy="46" r="12" />
          <path className="anim-fig" d="M148 116 L156 64" />
          <path className="anim-fig" d="M148 116 L146 152 L140 188 L158 188" />
          <MotionPath
            d="M156 68 L158 96 L158 120"
            values={[
              'M156 68 L158 96 L158 120',
              'M156 68 L160 96 L182 86',
              'M156 68 L158 96 L158 120',
            ]}
            dur="2.2s"
          />
          <Translate values={['0 0', '24 -34', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="158" y1="106" x2="158" y2="134" strokeWidth={5} />
            <rect className="anim-equip-fill" x="148" y="102" width="20" height="8" rx="2" />
            <rect className="anim-equip-fill" x="148" y="130" width="20" height="8" rx="2" />
          </Translate>
        </>
      )

    case 'pushdown':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="250" y1="52" x2="250" y2="190" strokeWidth={4} />
          <line className="anim-equip" x1="250" y1="52" x2="238" y2="52" strokeWidth={4} />
          <circle className="anim-equip-fill" cx="238" cy="52" r="7" />
          <rect className="anim-equip" x="240" y="140" width="14" height="36" rx="4" fill="rgba(57,212,196,0.14)" strokeWidth={3} />
          <circle className="anim-head" cx="140" cy="50" r="12" />
          <path className="anim-fig" d="M130 112 L140 68" />
          <path className="anim-fig" d="M130 112 L132 150 L126 188 L144 188" />
          <MotionPath
            d="M140 72 L146 102 L172 78"
            values={[
              'M140 72 L146 102 L172 78',
              'M140 72 L146 102 L168 130',
              'M140 72 L146 102 L172 78',
            ]}
            dur="2.2s"
          />
          <MotionPath
            className="anim-cable"
            d="M238 52 L172 78"
            values={['M238 52 L172 78', 'M238 52 L168 130', 'M238 52 L172 78']}
            dur="2.2s"
          />
          <Translate values={['0 0', '-4 52', '0 0']} dur="2.2s">
            <line className="anim-equip" x1="160" y1="78" x2="184" y2="78" strokeWidth={5} />
          </Translate>
        </>
      )

    case 'bicycleCrunch':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="164" cy="190" rx="78" ry="4" />
          <MotionCircle cx={84} cy={154} xValues={['84', '96', '84']} yValues={['154', '132', '154']} dur="1.4s" />
          <MotionPath
            d="M100 160 L160 168"
            values={['M100 160 L160 168', 'M112 142 L160 168', 'M100 160 L160 168']}
            dur="1.4s"
          />
          <MotionPath
            d="M104 160 L78 144 L82 128"
            values={[
              'M104 160 L78 144 L82 128',
              'M114 142 L94 134 L100 118',
              'M104 160 L78 144 L82 128',
            ]}
            dur="1.4s"
          />
          <MotionPath
            d="M160 168 L198 138 L222 160"
            values={[
              'M160 168 L198 138 L222 160',
              'M160 168 L196 164 L236 172',
              'M160 168 L198 138 L222 160',
            ]}
            dur="1.4s"
          />
          <MotionPath
            className="anim-fig-soft"
            d="M160 168 L198 164 L236 176"
            values={[
              'M160 168 L198 164 L236 176',
              'M160 168 L198 140 L224 164',
              'M160 168 L198 164 L236 176',
            ]}
            dur="1.4s"
          />
        </>
      )

    case 'russianTwist':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="160" cy="192" rx="64" ry="4" />
          <path className="anim-fig" d="M160 162 L128 158 L120 190 L136 190" />
          <path className="anim-fig" d="M160 162 L192 158 L200 190 L184 190" />
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-16 160 162; 16 160 162; -16 160 162"
              dur="2.4s"
              repeatCount="indefinite"
              {...timing(3)}
            />
            <MotionCircle cx={160} cy={86} r={13} />
            <path className="anim-fig" d="M160 162 L160 102" />
            <path className="anim-fig" d="M146 118 L160 140 L174 118" />
            <circle className="anim-equip-fill" cx="160" cy="144" r="14" />
          </g>
        </>
      )

    case 'machineCrunch':
      return (
        <>
          <Floor />
          <line className="anim-pad" x1="108" y1="158" x2="190" y2="158" />
          <line className="anim-equip" x1="126" y1="166" x2="126" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="216" y1="86" x2="216" y2="194" strokeWidth={4} />
          <line className="anim-equip" x1="216" y1="86" x2="196" y2="86" strokeWidth={4} />
          <rect className="anim-equip" x="210" y="116" width="14" height="36" rx="4" fill="rgba(57,212,196,0.14)" strokeWidth={3} />
          <path className="anim-fig" d="M132 154 L186 144 L190 190 L208 190" />
          <MotionCircle cx={122} cy={84} xValues={['122', '176', '122']} yValues={['84', '112', '84']} dur="2.4s" />
          <MotionPath
            d="M132 154 L122 98"
            values={['M132 154 L122 98', 'M132 154 L172 128', 'M132 154 L122 98']}
            dur="2.4s"
          />
          <MotionPath
            d="M124 102 L146 116 L170 108"
            values={[
              'M124 102 L146 116 L170 108',
              'M170 130 L182 142 L202 138',
              'M124 102 L146 116 L170 108',
            ]}
            dur="2.4s"
          />
        </>
      )

    case 'elliptical':
      return (
        <>
          <Floor />
          <line className="anim-equip" x1="86" y1="190" x2="272" y2="190" strokeWidth={5} />
          <line className="anim-equip" x1="242" y1="162" x2="232" y2="84" strokeWidth={4} />
          <circle className="anim-equip" cx="244" cy="162" r="18" fill="rgba(57,212,196,0.10)" />
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 244 162; 360 244 162" dur="1.1s" repeatCount="indefinite" />
            <line className="anim-equip" x1="228" y1="162" x2="260" y2="162" strokeWidth={3} />
            <line className="anim-equip" x1="244" y1="146" x2="244" y2="178" strokeWidth={3} />
          </g>
          <circle className="anim-head" cx="150" cy="56" r="12" />
          <path className="anim-fig" d="M146 104 L154 68" />
          <MotionPath
            className="anim-equip"
            d="M232 88 L212 102"
            values={['M232 88 L212 102', 'M232 88 L184 112', 'M232 88 L212 102']}
            dur="1.4s"
          />
          <MotionPath
            d="M154 72 L178 86 L212 102"
            values={['M154 72 L178 86 L212 102', 'M154 72 L178 86 L184 112', 'M154 72 L178 86 L212 102']}
            dur="1.4s"
          />
          <MotionPath
            d="M146 104 L182 116 L196 148"
            values={['M146 104 L182 116 L196 148', 'M146 104 L166 138 L150 174', 'M146 104 L182 116 L196 148']}
            dur="1.4s"
          />
          <MotionPath
            className="anim-fig-soft"
            d="M146 104 L182 118 L198 152"
            values={['M146 104 L166 138 L150 174', 'M146 104 L182 116 L196 148', 'M146 104 L166 138 L150 174']}
            dur="1.4s"
          />
          <MotionPath
            className="anim-equip"
            d="M182 154 L208 154"
            values={['M182 154 L208 154', 'M136 180 L162 180', 'M182 154 L208 154']}
            dur="1.4s"
          />
          <MotionPath
            className="anim-equip"
            d="M136 180 L162 180"
            values={['M136 180 L162 180', 'M182 154 L208 154', 'M136 180 L162 180']}
            dur="1.4s"
          />
        </>
      )

    case 'burpee': {
      const standHeadX = '160'
      const squatHeadX = '196'
      const plankHeadX = '234'
      const jumpHeadX = '160'
      const seqHeadX = [standHeadX, squatHeadX, plankHeadX, squatHeadX, jumpHeadX, standHeadX]
      const seqHeadY = ['46', '102', '114', '102', '24', '46']
      const torsoStand = 'M158 112 L156 62'
      const torsoSquat = 'M152 142 L190 108'
      const torsoPlank = 'M222 120 L142 146'
      const torsoJump = 'M158 90 L156 40'
      const armStand = 'M156 66 L154 94 L152 120'
      const armSquat = 'M190 108 L192 144 L190 180'
      const armPlank = 'M222 120 L214 156 L224 184'
      const armJump = 'M156 44 L170 22 L188 6'
      const legStand = 'M158 112 L154 152 L146 186 L164 186'
      const legSquat = 'M152 142 L180 148 L150 186 L168 186'
      const legPlank = 'M142 146 L110 162 L78 180 L60 188'
      const legJump = 'M158 90 L172 122 L148 150 L166 158'
      const dur = '4.2s'
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="164" cy="190" rx="84" ry="4" />
          <MotionCircle cx={160} cy={46} xValues={seqHeadX} yValues={seqHeadY} dur={dur} />
          <MotionPath
            d={torsoStand}
            values={[torsoStand, torsoSquat, torsoPlank, torsoSquat, torsoJump, torsoStand]}
            dur={dur}
          />
          <MotionPath
            d={armStand}
            values={[armStand, armSquat, armPlank, armSquat, armJump, armStand]}
            dur={dur}
          />
          <MotionPath
            d={legStand}
            values={[legStand, legSquat, legPlank, legSquat, legJump, legStand]}
            dur={dur}
          />
        </>
      )
    }

    case 'thruster':
      return (
        <>
          <Floor />
          <MotionCircle cx={160} cy={54} yValues={['54', '82', '54', '54']} dur="2.8s" />
          <MotionPath
            d="M160 74 L160 122"
            values={['M160 74 L160 122', 'M160 104 L160 150', 'M160 74 L160 120', 'M160 74 L160 122']}
            dur="2.8s"
          />
          <MotionPath
            d="M160 122 L146 156 L140 190"
            values={[
              'M160 122 L146 156 L140 190',
              'M160 150 L132 160 L134 190',
              'M160 122 L146 156 L140 190',
              'M160 122 L146 156 L140 190',
            ]}
            dur="2.8s"
          />
          <MotionPath
            d="M160 122 L174 156 L180 190"
            values={[
              'M160 122 L174 156 L180 190',
              'M160 150 L188 160 L186 190',
              'M160 122 L174 156 L180 190',
              'M160 122 L174 156 L180 190',
            ]}
            dur="2.8s"
          />
          <MotionPath
            d="M146 78 L128 104 L144 96"
            values={[
              'M146 78 L128 104 L144 96',
              'M146 108 L128 134 L144 126',
              'M146 78 L132 46 L140 18',
              'M146 78 L128 104 L144 96',
            ]}
            dur="2.8s"
          />
          <MotionPath
            d="M174 78 L192 104 L176 96"
            values={[
              'M174 78 L192 104 L176 96',
              'M174 108 L192 134 L176 126',
              'M174 78 L188 46 L180 18',
              'M174 78 L192 104 L176 96',
            ]}
            dur="2.8s"
          />
          <MotionPath
            className="anim-equip"
            d="M126 96 L194 96 M126 88 L126 104 M194 88 L194 104"
            values={[
              'M126 96 L194 96 M126 88 L126 104 M194 88 L194 104',
              'M126 126 L194 126 M126 118 L126 134 M194 118 L194 134',
              'M122 18 L198 18 M122 10 L122 26 M198 10 L198 26',
              'M126 96 L194 96 M126 88 L126 104 M194 88 L194 104',
            ]}
            dur="2.8s"
          />
        </>
      )

    case 'swimWarmup':
      return (
        <WaterScene>
          <Translate values={['0 0', '0 -3', '0 0']} dur="2.4s">
            <MotionCircle cx={160} cy={62} r={13} />
            <path className="anim-fig" d="M160 80 L160 142" />
            <MotionPath
              d="M146 88 L120 110 L110 136"
              values={[
                'M146 88 L120 110 L110 136',
                'M146 88 L114 66 L82 48',
                'M146 88 L120 110 L110 136',
              ]}
              dur="2.4s"
            />
            <MotionPath
              d="M174 88 L200 66 L232 48"
              values={[
                'M174 88 L200 66 L232 48',
                'M174 88 L200 110 L210 136',
                'M174 88 L200 66 L232 48',
              ]}
              dur="2.4s"
            />
          </Translate>
        </WaterScene>
      )

    case 'swimBreathing':
      return (
        <WaterScene>
          <MotionCircle cx={160} cy={62} r={12} xValues={['160', '198', '160']} yValues={['62', '116', '62']} dur="3s" />
          <MotionPath
            d="M150 146 L154 78"
            values={['M150 146 L154 78', 'M150 146 L188 108', 'M150 146 L154 78']}
            dur="3s"
          />
          <MotionPath
            d="M154 84 L184 94 L212 94"
            values={[
              'M154 84 L184 94 L212 94',
              'M188 112 L204 110 L216 98',
              'M154 84 L184 94 L212 94',
            ]}
            dur="3s"
          />
          <circle className="anim-equip-fill" cx="218" cy="126" r="4">
            <animate attributeName="cy" values="128;96;128" dur="3s" repeatCount="indefinite" {...timing(3)} />
            <animate attributeName="opacity" values="0;0.9;0" dur="3s" repeatCount="indefinite" {...timing(3)} />
          </circle>
          <circle className="anim-equip-fill" cx="230" cy="126" r="3">
            <animate attributeName="cy" values="128;88;128" dur="3s" repeatCount="indefinite" {...timing(3)} />
            <animate attributeName="opacity" values="0;0.7;0" dur="3s" repeatCount="indefinite" {...timing(3)} />
          </circle>
        </WaterScene>
      )

    case 'swimCooldown':
      return (
        <WaterScene>
          <Translate values={['0 0', '0 -4', '0 0']} dur="4s">
            <MotionCircle cx={160} cy={62} r={13} />
            <path className="anim-fig" d="M160 80 L160 144" />
            <MotionPath
              d="M146 88 L116 106 L90 120"
              values={[
                'M146 88 L116 106 L90 120',
                'M146 88 L124 56 L142 28',
                'M146 88 L116 106 L90 120',
              ]}
              dur="4s"
            />
            <MotionPath
              d="M174 88 L204 106 L230 120"
              values={[
                'M174 88 L204 106 L230 120',
                'M174 88 L196 56 L178 28',
                'M174 88 L204 106 L230 120',
              ]}
              dur="4s"
            />
          </Translate>
        </WaterScene>
      )

    case 'quadStretch':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="146" cy="192" rx="48" ry="4" />
          <path className="anim-fig" d="M150 112 L148 154 L144 190 L162 190" />
          <circle className="anim-head" cx="160" cy="46" r="12" />
          <path className="anim-fig" d="M150 112 L154 62" />
          <path className="anim-fig" d="M154 68 L182 84 L204 92" />
          <MotionPath
            d="M150 112 L144 148 L116 130"
            values={[
              'M150 112 L144 148 L116 130',
              'M150 112 L144 148 L104 114',
              'M150 112 L144 148 L116 130',
            ]}
            dur="3s"
          />
          <MotionPath
            d="M154 70 L136 98 L118 128"
            values={[
              'M154 70 L136 98 L118 128',
              'M154 70 L132 92 L106 112',
              'M154 70 L136 98 L118 128',
            ]}
            dur="3s"
          />
        </>
      )

    case 'shoulderStretch':
      return (
        <>
          <Floor />
          <circle className="anim-head" cx="160" cy="48" r="13" />
          <path className="anim-fig" d="M160 68 L160 122" />
          <path className="anim-fig" d="M160 122 L144 156 L140 190" />
          <path className="anim-fig" d="M160 122 L176 156 L180 190" />
          <MotionPath
            d="M174 96 L148 106 L108 102"
            values={[
              'M174 96 L148 106 L108 102',
              'M174 96 L146 104 L98 100',
              'M174 96 L148 106 L108 102',
            ]}
            dur="3s"
          />
          <MotionPath
            d="M146 96 L118 124 L116 108"
            values={[
              'M146 96 L118 124 L116 108',
              'M146 96 L112 126 L108 108',
              'M146 96 L118 124 L116 108',
            ]}
            dur="3s"
          />
        </>
      )

    case 'catCow':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="170" cy="190" rx="86" ry="4" />
          <path className="anim-fig" d="M118 144 L114 186 L94 188" />
          <path className="anim-fig-soft" d="M124 144 L120 186 L100 188" />
          <path className="anim-fig" d="M214 142 L218 166 L230 188" />
          <path className="anim-fig-soft" d="M206 142 L210 166 L222 188" />
          <MotionPath
            d="M118 142 Q166 168 214 142"
            values={[
              'M118 142 Q166 168 214 142',
              'M118 140 Q166 100 214 142',
              'M118 142 Q166 168 214 142',
            ]}
            dur="3s"
          />
          <MotionCircle
            cx={232}
            cy={124}
            xValues={['232', '240', '232']}
            yValues={['124', '148', '124']}
            dur="3s"
          />
        </>
      )

    case 'lyingTwist':
      return (
        <>
          <rect
            x="116"
            y="38"
            width="88"
            height="166"
            rx="18"
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2"
          />
          <circle className="anim-head" cx="160" cy="54" r="13" />
          <path className="anim-fig" d="M160 70 L160 124" />
          <path className="anim-fig" d="M160 84 L120 84 L80 84" />
          <path className="anim-fig" d="M160 84 L200 84 L240 84" />
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-32 160 124; 32 160 124; -32 160 124"
              dur="3.4s"
              repeatCount="indefinite"
              {...timing(3)}
            />
            <path className="anim-fig" d="M156 124 L150 160 L152 192" />
            <path className="anim-fig" d="M164 124 L170 160 L168 192" />
          </g>
        </>
      )

    case 'gluteStretch':
      return (
        <>
          <Floor />
          <ellipse className="anim-shadow" cx="160" cy="190" rx="82" ry="4" />
          <circle className="anim-head" cx="82" cy="150" r="12" />
          <path className="anim-fig" d="M96 158 L160 166" />
          <path className="anim-fig" d="M160 166 L206 168 L236 170" />
          <MotionPath
            d="M160 166 L170 124 L142 138"
            values={[
              'M160 166 L170 124 L142 138',
              'M160 166 L162 112 L132 126',
              'M160 166 L170 124 L142 138',
            ]}
            dur="3s"
          />
          <MotionPath
            d="M104 156 L130 144 L160 128"
            values={[
              'M104 156 L130 144 L160 128',
              'M104 156 L124 136 L154 118',
              'M104 156 L130 144 L160 128',
            ]}
            dur="3s"
          />
        </>
      )

    default:
      return null
  }
}

export function ExerciseAnimation({ kind }: { kind: ExerciseAnimationKind }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setPaused(true)
    }
  }, [])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    if (paused) svg.pauseAnimations()
    else svg.unpauseAnimations()
  }, [paused, kind])

  return (
    <div className="anim-stage">
      <svg
        ref={svgRef}
        viewBox="0 0 320 220"
        role="img"
        aria-label="Анимация правильной техники выполнения упражнения"
      >
        {renderAnimation(kind)}
      </svg>
      <button
        type="button"
        className="anim-pause"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? 'Запустить анимацию' : 'Поставить на паузу'}
        title={paused ? 'Запустить анимацию' : 'Пауза'}
      >
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
      <span className="anim-caption">Схема движения</span>
    </div>
  )
}
