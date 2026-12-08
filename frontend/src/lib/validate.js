export const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp']
export const ACCEPT_ATTRIBUTE = 'image/jpeg,image/png,image/webp'

export function validateImageFile(file, maxMb = 8) {
  if (!file) return 'Choose an image to classify.'
  if (!ACCEPTED_MIME.includes(file.type)) {
    return 'That file type is not supported. Use a JPG, PNG, or WEBP image.'
  }
  if (file.size === 0) return 'That file is empty. Try another image.'
  if (file.size > maxMb * 1024 * 1024) {
    return `That image is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The limit is ${maxMb} MB.`
  }
  return null
}
