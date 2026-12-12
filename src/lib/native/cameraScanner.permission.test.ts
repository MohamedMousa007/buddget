import { beforeEach, describe, expect, it, vi } from 'vitest'

// BUD-138: the photo library never needs camera permission, and a camera that can't be used is its own error.
const cam = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  getPhoto: vi.fn(),
}))
vi.mock('@capacitor/camera', () => ({
  Camera: cam,
  CameraResultType: { DataUrl: 'dataUrl' },
  CameraSource: { Camera: 'CAMERA', Photos: 'PHOTOS' },
}))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => true }))
vi.mock('@/lib/native/appLockPolicy', () => ({ withNativeFlow: <T,>(f: () => T) => f() }))
vi.mock('@/lib/native/documentScanner', () => ({
  isDocumentScannerAvailable: async () => false,
  scanDocumentPages: vi.fn(),
  scannerSupportsGallery: () => false,
}))

import { CameraUnavailable, ReceiptCaptureCancelled, capturePhoto } from './cameraScanner'

beforeEach(() => {
  cam.checkPermissions.mockReset()
  cam.requestPermissions.mockReset()
  cam.getPhoto.mockReset()
})

describe('receipt capture permissions on a phone', () => {
  it('choosing from the library asks for no camera permission and opens the photo picker', async () => {
    cam.checkPermissions.mockResolvedValue({ camera: 'denied', photos: 'granted' })
    cam.getPhoto.mockRejectedValue(new Error('User cancelled photos app'))
    await expect(capturePhoto('gallery')).rejects.toBeInstanceOf(ReceiptCaptureCancelled)
    expect(cam.checkPermissions).not.toHaveBeenCalled()
    expect(cam.requestPermissions).not.toHaveBeenCalled()
    expect(cam.getPhoto).toHaveBeenCalledWith(expect.objectContaining({ source: 'PHOTOS' }))
  })

  it('a refused camera is CameraUnavailable, not a message with Android steps', async () => {
    cam.checkPermissions.mockResolvedValue({ camera: 'prompt' })
    cam.requestPermissions.mockResolvedValue({ camera: 'denied' })
    await expect(capturePhoto('camera')).rejects.toBeInstanceOf(CameraUnavailable)
    expect(cam.getPhoto).not.toHaveBeenCalled()
  })

  it('no camera on the device (the iOS simulator) is CameraUnavailable too', async () => {
    cam.checkPermissions.mockResolvedValue({ camera: 'granted' })
    cam.getPhoto.mockRejectedValue(new Error('Camera not available while running in Simulator'))
    await expect(capturePhoto('camera')).rejects.toBeInstanceOf(CameraUnavailable)
  })

  it('other camera failures pass through unchanged', async () => {
    cam.checkPermissions.mockResolvedValue({ camera: 'granted' })
    cam.getPhoto.mockRejectedValue(new Error('something else'))
    await expect(capturePhoto('camera')).rejects.toThrow('something else')
  })
})
