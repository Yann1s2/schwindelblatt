import { memo, useId, useState } from 'react'

const forest = '#03391e',
  leaf = '#07562f',
  pink = '#ffb1a3',
  coral = '#f84052',
  lime = '#b6c500',
  cream = '#ffebc8'
type Pose = 'blend' | 'think' | 'smile' | 'watch'

function Eyes({ pose }: { pose: Pose }) {
  const think = pose === 'think'
  const smile = pose === 'smile'
  const lid = smile ? pink : lime
  const prefix = useId()
  return (
    <g className="eyes" stroke={forest} strokeWidth="3.3" strokeLinejoin="round">
      <defs>
        <clipPath id={prefix + 'near'}>
          <path d="M310 85Q348 81 391 103C386 143 308 142 310 85Z" />
        </clipPath>
        <clipPath id={prefix + 'far'}>
          <path d="M418 100Q436 85 466 89C474 136 423 141 418 100Z" />
        </clipPath>
      </defs>
      <path
        d="M310 86C316 49 390 48 391 102C368 124 330 121 310 86Z M418 101C410 62 455 56 466 89Q444 122 418 101Z"
        fill={lid}
      />
      <g className="blink">
        <path
          d="M310 85Q348 81 391 103C386 143 308 142 310 85Z M418 100Q436 85 466 89C474 136 423 141 418 100Z"
          fill={cream}
        />
        <g clipPath={'url(#' + prefix + 'near)'} stroke="none">
          <circle className="pupil" cx={think ? 361 : 324} cy={think ? 127 : 95} r="13.8" fill={forest} />
        </g>
        <g clipPath={'url(#' + prefix + 'far)'} stroke="none">
          <ellipse
            className="pupil"
            cx={think ? 450 : 428}
            cy={think ? 125 : 102}
            rx="10.6"
            ry="12.6"
            fill={forest}
          />
        </g>
      </g>
      <path d="M306 86Q344 79 392 103M417 101Q435 84 468 90" fill="none" strokeWidth="4" />
    </g>
  )
}

// This is one continuous ink pattern, clipped separately to the back, feet and tail.
const stripes =
  'M0 166Q112 160 134 234Q74 207 12 253ZM43 115Q105 126 136 214Q80 176 8 200ZM75 64Q143 99 144 202Q113 130 40 122ZM137 2Q123 95 161 164Q140 124 98 93Q81 34 137 2ZM236 0Q147 94 160 183Q122 77 179 3ZM276 16C257 56 215 145 206 239Q197 167 181 121Q196 61 258-8ZM309 89Q253 146 245 236L199 258C213 193 233 131 309 89ZM313 139Q282 181 306 232L250 215Q257 177 313 139ZM139 212L168 202Q182 253 160 294L117 281ZM46 217Q74 230 82 275Q56 241 18 261ZM147 260Q126 296 92 299Q124 284 121 235ZM15 284Q73 263 89 302Q54 278 7 315ZM101 302Q157 305 184 350L132 367Q137 330 101 302M101 308Q133 328 118 380H82Q107 340 101 308M85 306Q87 351 47 379L24 348Q66 342 85 306M151 230Q213 235 218 293L171 305ZM258 197Q316 244 359 227L369 267L300 278Z'
function Scales() {
  // Small asymmetric spines follow the ridge up to the casque.
  return (
    <path
      fill={lime}
      stroke={forest}
      strokeLinejoin="round"
      strokeWidth="2.6"
      d="M7 221L2 220L9 208L4 207L12 196L7 194L16 184L12 182L21 171L17 169L27 159L22 156L34 147L29 144L41 135L37 131L49 123L45 119L58 112L54 108L68 101L64 97L79 90L75 86L91 81L87 76L103 72L100 67L116 63L114 58L131 56L128 50L146 50L144 44L159 45L157 39L173 41L171 35L187 38L186 32L201 36L201 30L216 36L216 30L231 37L232 31L246 41L248 35L262 46L265 40L277 55L282 48L294 66L224 120L44 234Z"
    />
  )
}
export const Chameleon = memo(function Chameleon({ pose = 'blend' }: { pose?: Pose }) {
  const key = useId()
  const [disguise, setDisguise] = useState(false)
  const happy = pose === 'smile' || disguise
  const think = pose === 'think' && !disguise
  const printed = pose === 'blend' || happy
  const skin = happy ? pink : lime
  const ink = happy ? forest : pose === 'blend' ? '#174319' : forest
  const paint = 'url(#' + key + 'pattern)'
  const body =
    'M7 221C18 157 64 82 146 50C190 33 240 25 294 66Q293 39 286 15C284 6 288 4 296 5Q368 8 403 55C452 54 459 99 453 129Q467 139 459 151C439 173 383 196 326 185C289 215 179 244 87 236L54 289Q0 282 7 221Z'
  const tail =
    'M7 221C-5 280 24 372 102 362C171 353 182 264 126 242C86 226 37 260 65 309C76 327 100 331 111 314C122 294 107 281 96 288C87 292 91 303 98 302'
  const rear =
    'M55 203C83 158 142 135 160 182C168 204 155 223 153 240C187 234 218 243 229 263C236 277 226 288 212 285C205 302 187 299 183 285C179 269 139 265 117 260Q108 258 114 242Q125 214 121 205'
  const front =
    'M258 139C257 166 221 202 231 222C239 241 278 237 290 256Q296 279 309 276Q318 276 319 266C332 268 338 258 333 245Q324 219 293 215Q272 212 277 199L303 154'
  return (
    <svg
      className={'lizard ' + pose + (happy ? ' hiding' : '')}
      viewBox="0 -4 510 381"
      aria-hidden="true"
      onClick={() => {
        setDisguise(true)
        setTimeout(() => setDisguise(false), 1400)
      }}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <pattern id={key + 'pattern'} width="520" height="410" patternUnits="userSpaceOnUse" x="0" y="0">
          <path fill={lime} d="M0 0H520V410H0Z" />
          {printed && (
            <g className={happy ? 'camouflage' : ''}>
              <path
                fill={pink}
                d={
                  happy
                    ? 'M0 0H520V410H0Z'
                    : 'M0 0H267L197 126Q226 110 292 94Q248 141 239 174Q268 143 306 139Q284 182 306 215L373 278H253L186 323L172 396H0Z'
                }
              />
              <path fill={coral} d={stripes} />
              {happy && (
                <path
                  fill={coral}
                  d="M286 0Q338 9 379 64Q314 15 282 35Z M301 72Q350 31 416 69Q354 50 323 112Z M307 175Q373 126 454 129Q383 142 369 194Z"
                />
              )}
            </g>
          )}
        </pattern>
        <clipPath id={key + 'body'}>
          <path d={body} />
        </clipPath>
        <pattern
          id={key + 'dots'}
          width="6"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-18)"
        >
          <circle r=".9" cx="1" cy="2" fill={forest} />
          <circle r=".65" cx="4" cy="4" fill={forest} />
        </pattern>
      </defs>
      <g className="twig">
        <path
          fill={forest}
          d="M-750 359Q-175 350 10 308C115 281 181 252 265 231C361 208 400 225 512 174Q566 150 596 150Q565 171 509 207C429 253 386 242 291 274C208 302 193 317 111 334Q-146 410-750 430Z"
        />
        <path
          fill={leaf}
          d="M-250 394Q99 308 230 264Q154 298-250 408M332 254Q434 228 498 202Q421 238 332 254"
        />
        <path
          fill={leaf}
          d="M482 208Q540 178 572 232Q535 236 482 208Z M506 184Q528 120 575 111Q556 161 506 184Z"
        />
      </g>
      <g className="body-art" stroke={ink} strokeWidth="3.4" fill={skin}>
        {!think && (
          <path
            fill={skin}
            d="M323 163Q307 201 326 215Q354 215 350 240C347 258 366 263 370 247C388 251 390 220 372 212L346 202L367 170Z"
          />
        )}
        {!think && <path fill="none" d="M370 248Q375 228 360 221" />}
        <path d="M95 185Q81 223 131 240L183 239Q195 246 196 263L211 268Q228 259 222 240L175 194Z" />
        <Scales />
        <path fill={paint} d={body} />
        <g clipPath={'url(#' + key + 'body)'} stroke="none">
          <path
            fill={forest}
            opacity=".82"
            d="M42 234Q128 197 183 170Q164 211 214 213Q229 175 257 141Q242 185 281 190L313 180Q344 195 422 169L323 243L64 283Z"
          />
          <path
            fill={'url(#' + key + 'dots)'}
            opacity=".65"
            d="M6 240Q57 154 139 145L163 195Q228 165 260 137Q248 172 273 184L312 158C337 177 397 179 457 143L421 189L51 262Z"
          />
        </g>
        <path d={tail + 'L71 243L27 218Z'} stroke="none" fill={paint} />
        <path d={tail} fill="none" strokeWidth="4.3" />
        <path fill="none" strokeWidth="3" d="M296 172Q314 183 339 186M448 122l6 7" />
        <path d={rear} fill={paint} />
        <path d="M212 285Q214 264 200 258M121 206Q118 217 109 227" fill="none" />
        <path d={front} fill={paint} />
        <path fill="none" d="M319 266Q319 245 305 240M276 205Q279 197 288 186" />
        <g className="face">
          <Eyes pose={happy ? 'smile' : pose} />
          <path
            fill="none"
            strokeWidth="3.5"
            d={
              happy
                ? 'M332 145Q359 174 396 149Q423 137 461 145'
                : think
                  ? 'M340 157Q359 146 408 151L459 147'
                  : 'M331 160Q380 134 461 147'
            }
          />
          {happy && <path d="M328 148l7-7" fill="none" />}
          <path d="M441 136l3-1" strokeWidth="2.7" />
        </g>
        {think && (
          <g fill={lime} className="chin">
            <path d="M345 186Q360 208 355 227L339 249Q326 268 348 275Q358 278 371 265L407 231Q442 196 405 181Q372 166 364 176C357 185 373 191 392 194C374 187 363 202 378 211C365 213 367 225 378 231L365 241L370 232Q383 218 376 210L365 189" />
            <path d="M378 211Q387 205 394 210M339 250Q346 242 355 237" fill={lime} />
          </g>
        )}
      </g>
    </svg>
  )
})

// Curved, asymmetric cut-paper fronds. Each one is placed separately around the playing area.
const blades = [
  'M0 0C22-83 110-135 163-70Q100-92 0 0Z',
  'M-2 2C-6-88 30-157 105-143Q40-104-2 2Z',
  'M0 1C-54-78-53-141 11-164Q-9-112 0 1Z',
  'M-1 0C-17-87-75-146-134-113Q-65-100-1 0Z',
  'M1 1C-31-59-109-108-157-34Q-93-72 1 1Z',
  'M0 1Q-104-40-152 58Q-107 22 0 1Z',
  'M0 1Q94-96 164 5Q91-30 0 1Z',
]
export function Leaves() {
  return (
    <div className="foliage" aria-hidden="true">
      {['north-west', 'north', 'north-east', 'west', 'east', 'south-west', 'south', 'south-east'].map(
        (cls, i) => (
          <svg key={cls} viewBox="-160 -165 330 225" className={'frond ' + cls} fill={coral}>
            {blades.map((d, k) => (
              <path key={k} d={d} fill={(i % 2 === 0 ? [3, 6] : [1, 5]).includes(k) ? leaf : coral} />
            ))}
          </svg>
        ),
      )}
    </div>
  )
}
export function Avatar({ index, size = 40 }: { index: number; size?: number }) {
  const hue = [lime, coral, cream, '#f77b60', '#70bd7b', pink, '#efbf49', '#9fd3aa'][index % 8]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill={hue}
      stroke={forest}
      strokeWidth="2.3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <g transform={'rotate(' + [-6, 6, -6, 9, 0, -6, 8, 2][index % 8] + ' 24 24)'}>
        <path d="M6 27Q6 16 17 11L14 3Q26 4 30 10Q42 11 43 23Q49 32 40 38Q28 48 12 40Q4 38 6 27Z" />
        <g fill={cream}>
          <circle cx="18" cy="22" r="8" />
          <circle cx="35" cy="21" r="7" />
        </g>
        {[18, 35].map((x, i) => (
          <circle
            key={x}
            cx={x + [-3, 1, 3, 2, -1, -3, 1, 3][index % 8]}
            cy={i === 0 ? 22 : 21}
            r="3"
            stroke="none"
            fill={forest}
          />
        ))}
        <path
          d={
            [
              'M17 34q8 8 20-2',
              'M17 35q6-3 17 1',
              'M19 35h13',
              'M18 33q8 12 17-1',
              'M17 37q6-6 15-2',
              'M15 33q12 11 22 0',
              'M20 33q8 9 15 1',
              'M18 34q10 6 17-2',
            ][index % 8]
          }
          fill="none"
        />
        {index % 2 === 0 && <path d="M10 19Q18 15 26 23Q17 10 10 19M28 20Q36 17 42 21Q37 10 28 20" />}
      </g>
    </svg>
  )
}
