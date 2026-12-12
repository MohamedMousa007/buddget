'use client'

import { isNative } from '@/lib/native/isNative'
import { withNativeFlow } from '@/lib/native/appLockPolicy'
import { dataUrlToBytes } from '@/lib/utils/dataUrl'
import {
  isDocumentScannerAvailable,
  scanDocumentPages,
  scannerSupportsGallery,
} from '@/lib/native/documentScanner'

export interface CapturedImage {
  /** Browser-native File suitable for FormData. */
  file: File
  /** Same data as a `data:` URL (used for preview). */
  dataUrl: string
}

/**
 * Thrown when the user backs out of the camera / picker without capturing a
 * photo. Callers treat this as a silent no-op (no "couldn't read" error) —
 * cancelling is intentional, not a failure.
 */
export class ReceiptCaptureCancelled extends Error {
  constructor() {
    super('Capture cancelled')
    this.name = 'ReceiptCaptureCancelled'
  }
}

/**
 * Thrown when the camera can't be used: permission refused, or no camera (the iOS simulator). The photo library
 * still works, so callers offer it beside the message.
 */
export class CameraUnavailable extends Error {
  constructor() {
    super('Camera unavailable')
    this.name = 'CameraUnavailable'
  }
}

/** Matches the varied cancel messages Capacitor Camera throws across platforms. */
function isCaptureCancellation(e: unknown): boolean {
  const m = String(e instanceof Error ? e.message : e).toLowerCase()
  return /cancel/.test(m) || /no image/.test(m) || m.includes('user cancelled')
}

/** Matches the plugin's "no camera on this device" rejections (iOS simulator, devices without one). */
function isNoCamera(e: unknown): boolean {
  const m = String(e instanceof Error ? e.message : e).toLowerCase()
  return m.includes('camera') && (m.includes('not available') || m.includes('unavailable') || m.includes('simulator'))
}

/**
 * Captures a single receipt image. Prefers the Capacitor Camera plugin (true
 * native camera, edge-detect on Android, document mode on iOS); falls back to
 * a hidden `<input type="file" capture="environment">` on the web.
 */
/** Legacy helper — uses camera on native, file input on web. */
export async function captureReceiptPhoto(): Promise<CapturedImage> {
  return capturePhoto('camera')
}

/** Capture from a specific source — 'camera' or 'gallery'. */
export async function capturePhoto(source: 'camera' | 'gallery'): Promise<CapturedImage> {
  if (isNative()) return captureNative(source)
  return captureWeb(source)
}

/**
 * Scans a receipt with the native document scanner (iOS VisionKit / Android
 * ML Kit) — auto edge-detect, perspective correction, manual crop, multi-page.
 * Returns one {@link CapturedImage} per page. Falls back to {@link capturePhoto}
 * (single image) on web, on iOS gallery requests, and on devices where the
 * scanner isn't available.
 */
export async function scanDocument(source: 'camera' | 'gallery'): Promise<CapturedImage[]> {
  const galleryFallback = source === 'gallery' && !scannerSupportsGallery()
  if (!galleryFallback && (await isDocumentScannerAvailable())) {
    try {
      const pages = await scanDocumentPages(source)
      if (pages.length === 0) throw new ReceiptCaptureCancelled()
      return Promise.all(
        pages.map((b64, i) =>
          downscaleCaptured(`data:image/jpeg;base64,${b64}`, `receipt-${Date.now()}-${i}.jpg`),
        ),
      )
    } catch (e) {
      if (e instanceof ReceiptCaptureCancelled) throw e
      if (String(e instanceof Error ? e.message : e).toLowerCase().includes('cancel')) {
        throw new ReceiptCaptureCancelled()
      }
      // 'unsupported' or a runtime scanner failure → fall back to the plain camera.
    }
  }
  return [await capturePhoto(source)]
}

async function captureNative(source: 'camera' | 'gallery'): Promise<CapturedImage> {
  const cam = await import('@capacitor/camera')
  const { Camera, CameraResultType, CameraSource } = cam

  // Camera only: ask before opening it, so a refusal is a clear message, not a silent failure. The photo library
  // never needs camera permission (iOS's picker needs none, and the plugin asks for photos itself where it must).
  if (source === 'camera') {
    const permCheck = await Camera.checkPermissions()
    if (permCheck.camera !== 'granted') {
      const req = await withNativeFlow(() => Camera.requestPermissions({ permissions: ['camera'] }))
      if (req.camera !== 'granted') throw new CameraUnavailable()
    }
  }

  let photo
  try {
    photo = await withNativeFlow(() => Camera.getPhoto({
      quality: 80,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      correctOrientation: true,
      saveToGallery: false,
    }))
  } catch (e) {
    // User backed out of the camera/picker — silent cancel, not a failure.
    if (isCaptureCancellation(e)) throw new ReceiptCaptureCancelled()
    // No camera on this device (the iOS simulator): same as a refusal, the library still works.
    if (source === 'camera' && isNoCamera(e)) throw new CameraUnavailable()
    throw e
  }

  const dataUrl = photo.dataUrl
  if (!dataUrl) throw new Error('Camera returned no image')

  return downscaleCaptured(dataUrl, `receipt-${Date.now()}.jpg`)
}

async function captureWeb(source: 'camera' | 'gallery' = 'camera'): Promise<CapturedImage> {
  if (typeof document === 'undefined') {
    throw new Error('Receipt scan is only available in the browser or app')
  }

  return await new Promise<CapturedImage>((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    if (source === 'camera') input.capture = 'environment'
    input.style.position = 'fixed'
    input.style.left = '-9999px'

    // Mutable ref so onChange and onCancel can share a cleanup without forward-ref TS errors.
    let detach = () => {}
    const onChange = async () => {
      const file = input.files?.[0]
      if (!file) { detach(); reject(new ReceiptCaptureCancelled()); return }
      try {
        const dataUrl = await fileToDataUrl(file)
        detach()
        resolve(await downscaleCaptured(dataUrl, `receipt-${Date.now()}.jpg`))
      } catch (err) { detach(); reject(err) }
    }
    const onCancel = () => { detach(); reject(new ReceiptCaptureCancelled()) }
    detach = () => {
      input.removeEventListener('change', onChange)
      input.removeEventListener('cancel', onCancel)
      if (input.parentNode) document.body.removeChild(input)
    }

    input.addEventListener('change', onChange)
    input.addEventListener('cancel', onCancel)
    document.body.appendChild(input)
    input.click()
  })
}

// 1800px keeps Arabic item lines legible inside Gemini's 768px tiles — 1600px
// left dense receipt text too small to OCR reliably (misread Arabic, missed lines).
const MAX_EDGE = 1800
const JPEG_QUALITY = 0.8

/**
 * Downscales a captured image to a JPEG with its longest edge ≤ {@link MAX_EDGE}.
 * Normalizes large photos and HEIC/PNG captures into a small, Gemini-friendly JPEG
 * (keeps a five-page scan under the 4 MB body cap and improves OCR reliability).
 * Falls back to the original data URL if canvas decoding fails.
 */
async function downscaleCaptured(dataUrl: string, filename: string): Promise<CapturedImage> {
  try {
    const img = await loadImage(dataUrl)
    const longest = Math.max(img.naturalWidth, img.naturalHeight)
    const scale = longest > MAX_EDGE ? MAX_EDGE / longest : 1
    const width = Math.round(img.naturalWidth * scale)
    const height = Math.round(img.naturalHeight * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    ctx.drawImage(img, 0, 0, width, height)

    const jpegUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
    const file = await dataUrlToFile(jpegUrl, filename)
    return { file, dataUrl: jpegUrl }
  } catch {
    const file = await dataUrlToFile(dataUrl, filename)
    return { file, dataUrl }
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to decode image'))
    img.src = src
  })
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
  const { mime, bytes } = dataUrlToBytes(dataUrl)
  return new File([bytes], filename, { type: mime })
}
