import { sharePath } from '../shared/share.ts'

// Unfurlers can follow og:url. Keep the invite destination, without touching room storage.
export const onRequestGet: PagesFunction = async ({ request, next }) => {
  const params = new URL(request.url).searchParams
  const path = sharePath({
    room: params.get('raum'),
    debug: params.get('debug') === '1',
    version: params.get('v'),
  })
  const response = await next()
  if (path === '/' || response.status !== 200 || !response.headers.get('content-type')?.includes('text/html'))
    return response

  return new HTMLRewriter()
    .on('meta[property="og:url"]', {
      element(element) {
        const base = element.getAttribute('content')
        if (base) element.setAttribute('content', new URL(path, base).href)
      },
    })
    .transform(response)
}
