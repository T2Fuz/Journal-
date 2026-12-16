import { uploadToCloudinary } from './cloudinary.js'
import { insertBlockAtEnd } from './editorSetup.js'

const IMG = /\.(png|jpe?g|gif|webp|bmp|svg|heic|heif|avif)$/i
const AUD = /\.(mp3|m4a|m4b|wav|aac|ogg|oga|opus|flac|amr|wma|aif|aiff|caf)$/i

// What kind of file is it? (phones sometimes give no type, so we also look at the name)
export function kindOf(file) {
  const t = file.type || ''
  if (t.startsWith('image/') || IMG.test(file.name)) return 'image'
  if (t.startsWith('audio/') || AUD.test(file.name)) return 'audio'
  return 'file'
}

export function prettySize(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// Upload one file and put it in the page: a picture, an audio player, or a file card.
export async function uploadAndInsert(editor, file) {
  const kind = kindOf(file)
  if (kind === 'image') {
    const src = await uploadToCloudinary(file, 'image')
    insertBlockAtEnd(editor, { type: 'image', attrs: { src } })
  } else if (kind === 'audio') {
    const src = await uploadToCloudinary(file, 'video') // Cloudinary keeps audio under "video"
    insertBlockAtEnd(editor, { type: 'audio', attrs: { src } })
  } else {
    const src = await uploadToCloudinary(file, 'raw')
    insertBlockAtEnd(editor, { type: 'attachment', attrs: { src, name: file.name, size: prettySize(file.size) } })
  }
}

export async function uploadAndInsertMany(editor, files, setNotice) {
  const list = [...files]
  try {
    for (let i = 0; i < list.length; i++) {
      setNotice(`Upload hocche${list.length > 1 ? ` (${i + 1}/${list.length})` : ''}: ${list[i].name}`)
      await uploadAndInsert(editor, list[i])
    }
    setNotice('')
  } catch (err) {
    setNotice(err.message)
  }
}
