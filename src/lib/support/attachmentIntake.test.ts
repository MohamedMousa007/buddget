import { describe, expect, it } from 'vitest'
import { planIntake } from './attachmentIntake'
import { uploadProblem } from './uploadAttachment'

const img = { type: 'image/png' }
const vid = { type: 'video/mp4' }

describe('planIntake', () => {
  it('takes up to 4 in pick order and reports the rest once', () => {
    expect(planIntake([], [img, img, img, img, img, img])).toEqual({ accept: [0, 1, 2, 3], refused: 'count' })
    expect(planIntake([{ video: false }, { video: false }, { video: false }], [img, img])).toEqual({ accept: [0], refused: 'count' })
    expect(planIntake(Array.from({ length: 4 }, () => ({ video: false })), [img])).toEqual({ accept: [], refused: 'count' })
  })
  it('takes one video only, still filling the rest with photos', () => {
    expect(planIntake([], [vid, vid, img])).toEqual({ accept: [0, 2], refused: 'one_video' })
    expect(planIntake([{ video: true }], [vid, img])).toEqual({ accept: [1], refused: 'one_video' })
  })
  it('keeps the first reason', () => {
    expect(planIntake([{ video: true }, { video: false }, { video: false }], [vid, img, img])).toEqual({ accept: [1], refused: 'one_video' })
  })
  it('accepts everything that fits', () => {
    expect(planIntake([], [img, vid])).toEqual({ accept: [0, 1], refused: null })
  })
})

describe('uploadProblem', () => {
  it('maps the upload route answers to reasons the person can act on', () => {
    expect(uploadProblem(400, { problem: 'quota' })).toBe('quota')
    expect(uploadProblem(400, { problem: 'duration' })).toBe('duration')
    expect(uploadProblem(429, { error: 'Too many uploads' })).toBe('rate')
    expect(uploadProblem(500, null)).toBe('network')
    expect(uploadProblem(400, { problem: 'count' })).toBe('network')
  })
})
