import { sharePath } from '../shared/share.ts'

// The renderer writes this digest after taking the picture. Vite dev has no version.
const version = document.querySelector<HTMLMetaElement>('meta[name="share-version"]')?.content
export function roomURL(room: string) {
  return location.origin + sharePath({ room, version })
}
