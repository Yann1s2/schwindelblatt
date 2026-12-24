/** Only public game state belongs in a social link. Never propagate the whole query string. */
export function sharePath({
  room,
  debug,
  version,
}: {
  room?: string | null
  debug?: boolean
  version?: string | null
}) {
  const params = new URLSearchParams()
  if (debug) params.set('debug', '1')
  else if (room && /^[a-z2-9]{5}$/i.test(room)) params.set('raum', room.toUpperCase())
  if (version && /^[a-f0-9]{12}$/.test(version)) params.set('v', version)
  const query = params.toString()
  return query ? '/?' + query : '/'
}
