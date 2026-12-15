import { beforeEach, describe, expect, it } from 'vitest'
import { parseChordSheetDocument } from '@/features/chord-sheets/utils/chordSheetContent'
import {
  buildPlaybackBlocks,
  getFontScalePercentage,
  PLAYBACK_FOCAL_RATIO,
  playbackSpeedToPixelsPerSecond,
  resolveActiveBlockIndex,
  resolveFocalY,
  sanitizePlaybackNavState,
  sanitizePlaybackReturnTo,
  type PlaybackBlockRect,
} from '@/features/chord-sheets/utils/playbackContent'
import {
  clearPlaybackDetailReturnState,
  peekPlaybackDetailReturnState,
  prunePlaybackDetailReturnState,
  setPlaybackDetailReturnState,
} from '@/features/chord-sheets/utils/playbackDetailHandoff'

describe('playbackContent & playbackDetailHandoff (Spec 010 FR-1..FR-7)', () => {
  beforeEach(() => {
    clearPlaybackDetailReturnState()
  })

  it('maps speed 1..10 via monotonic curve scaled by reading font percentage', () => {
    expect(PLAYBACK_FOCAL_RATIO).toBe(0.32)
    expect(playbackSpeedToPixelsPerSecond(1, 100)).toBeCloseTo(12, 2)
    expect(playbackSpeedToPixelsPerSecond(3, 100)).toBeCloseTo(32.05, 1)
    expect(playbackSpeedToPixelsPerSecond(5, 100)).toBeCloseTo(62, 1)
    expect(playbackSpeedToPixelsPerSecond(10, 100)).toBeCloseTo(180, 2)

    // Strictly monotonic across all half-steps
    let prev = 0
    for (let speed = 1; speed <= 10; speed += 0.5) {
      const rate = playbackSpeedToPixelsPerSecond(speed, 100)
      expect(rate).toBeGreaterThan(prev)
      prev = rate
    }

    // Scales proportionally with font scale and guards invalid inputs
    expect(playbackSpeedToPixelsPerSecond(1, 138)).toBeCloseTo(16.56, 2)
    expect(playbackSpeedToPixelsPerSecond(Number.NaN, 100)).toBeCloseTo(
      playbackSpeedToPixelsPerSecond(3, 100),
      5,
    )
    expect(playbackSpeedToPixelsPerSecond(5, 0)).toBeCloseTo(
      playbackSpeedToPixelsPerSecond(5, 100),
      5,
    )
    expect(getFontScalePercentage('sm')).toBe(88)
    expect(getFontScalePercentage('xl')).toBe(138)
  })

  it('pairs chords-only + lyric when chords are visible and leaves non-lyric followers unpaired', () => {
    const content = [
      '[Verso]',
      '[Em]     [Bm]',
      'Me quieren agitar',
      '',
      '[Am]     [G]',
      '[C]      [D]',
      '[G]Inline [D]chord line',
      'Plain lyric line',
    ].join('\n')

    const parsed = parseChordSheetDocument(content)
    const result = buildPlaybackBlocks(parsed, true)

    expect(result.hiddenChordsOnlySheet).toBe(false)
    expect(result.highlightableCount).toBe(5)
    expect(result.blocks.map((b) => [b.type, b.highlightIndex])).toEqual([
      ['section', null],
      ['chord-lyric-pair', 0],
      ['blank', null],
      ['chords-only', 1],
      ['chords-only', 2],
      ['chord-lyric', 3],
      ['lyric', 4],
    ])
  })

  it('omits chords-only lines while preserving original blank lines verbatim and flattening chord-lyric lines when showChords=false', () => {
    const content = [
      '[Verso]',
      '[Em]     [Bm]',
      '  Indented lyric',
      '',
      '[G]Inline   [D]spacing preserved',
      '',
      'Final lyric',
    ].join('\n')

    const parsed = parseChordSheetDocument(content)
    const result = buildPlaybackBlocks(parsed, false)

    expect(result.hiddenChordsOnlySheet).toBe(false)
    expect(result.highlightableCount).toBe(3)
    expect(result.blocks.map((b) => b.type)).toEqual([
      'section',
      'lyric',
      'blank',
      'lyric',
      'blank',
      'lyric',
    ])

    const lyricBlocks = result.blocks.filter((b) => b.type === 'lyric')
    expect(lyricBlocks.map((b) => b.text)).toEqual([
      '  Indented lyric',
      'Inline   spacing preserved',
      'Final lyric',
    ])
  })

  it('flags hiddenChordsOnlySheet strictly for instrumental chords-only sheets when chords are hidden, and NOT for sections-only sheets (EC-6, EC-15)', () => {
    const instrumental = parseChordSheetDocument('[Intro]\n[Am]  [G]\n[C]  [F]')
    const hiddenInstrumental = buildPlaybackBlocks(instrumental, false)
    expect(hiddenInstrumental.hiddenChordsOnlySheet).toBe(true)
    expect(hiddenInstrumental.highlightableCount).toBe(0)

    const visibleInstrumental = buildPlaybackBlocks(instrumental, true)
    expect(visibleInstrumental.hiddenChordsOnlySheet).toBe(false)
    expect(visibleInstrumental.highlightableCount).toBe(2)

    const sectionsOnly = parseChordSheetDocument('[Intro]\n\n[Verso]')
    const hiddenSectionsOnly = buildPlaybackBlocks(sectionsOnly, false)
    expect(hiddenSectionsOnly.hiddenChordsOnlySheet).toBe(false)
    expect(hiddenSectionsOnly.highlightableCount).toBe(0)
  })

  it('resolves active block index progressively from top line into 32% focal band, tie-breaking gaps toward entering block, and clamping bottom', () => {
    const rects: PlaybackBlockRect[] = [
      { index: 0, top: 20, bottom: 70 },
      { index: 1, top: 110, bottom: 160 },
      { index: 2, top: 260, bottom: 310 },
      { index: 3, top: 420, bottom: 470 },
    ]

    // Empty rects (EC-15)
    expect(resolveActiveBlockIndex([], 0, 0, 500, 20)).toBe(-1)

    // Top clamp -> always first block on open
    expect(resolveActiveBlockIndex(rects, 0, 400, 500, 20)).toBe(0)
    expect(resolveActiveBlockIndex(rects, 1, 400, 500, 20)).toBe(0)

    // Bottom clamp -> last block when maxScrollTop > 1
    expect(resolveActiveBlockIndex(rects, 400, 400, 500, 20)).toBe(3)

    // Exact hit inside block 1: clientHeight=500 -> targetFocal=160, contentTop=20, ramp=140
    // scrollTop=60 -> focalOffset=80, focalY=140 (inside [110, 160])
    expect(resolveFocalY(60, 500, 20)).toBe(140)
    expect(resolveActiveBlockIndex(rects, 60, 400, 500, 20)).toBe(1)

    // Exact midpoint gap tie-break between block 1 (bottom 160) and block 2 (top 260) -> midpoint 210
    // scrollTop=95 -> focalOffset=115, focalY=210 -> tie-breaks to entering/later block 2
    expect(resolveFocalY(95, 500, 20)).toBe(210)
    expect(resolveActiveBlockIndex(rects, 95, 400, 500, 20)).toBe(2)

    // After ramp (scrollTop >= 140): focalOffset stays locked at 160 (32%)
    // scrollTop=280 -> focalY=440 (inside block 3 [420, 470])
    expect(resolveFocalY(280, 500, 20)).toBe(440)
    expect(resolveActiveBlockIndex(rects, 280, 400, 500, 20)).toBe(3)
  })

  it('sanitizes router state & returnTo safely against open redirects and invalid inputs (EC-10)', () => {
    expect(sanitizePlaybackReturnTo('/chord-sheets?q=rock', '/fallback')).toBe(
      '/chord-sheets?q=rock',
    )
    expect(sanitizePlaybackReturnTo('https://evil.com', '/fallback')).toBe(
      '/fallback',
    )
    expect(sanitizePlaybackReturnTo('//evil.com/phish', '/fallback')).toBe(
      '/fallback',
    )

    expect(sanitizePlaybackNavState(null, 's1', 'guitar')).toEqual({
      returnTo: '/chord-sheets/s1',
      returnOrigin: undefined,
      fromSearch: undefined,
      transposeSemitones: 0,
      viewInstrument: 'guitar',
    })

    expect(
      sanitizePlaybackNavState(
        {
          returnTo: '//evil.com',
          returnOrigin: 'other',
          fromSearch: 'no-question-mark',
          transposeSemitones: 99,
          viewInstrument: 'banjo',
        },
        's1',
        'piano',
      ),
    ).toEqual({
      returnTo: '/chord-sheets/s1',
      returnOrigin: undefined,
      fromSearch: undefined,
      transposeSemitones: 11,
      viewInstrument: 'piano',
    })

    expect(
      sanitizePlaybackNavState(
        {
          returnTo: '/chord-sheets/s1',
          returnOrigin: 'detail',
          fromSearch: '?key=Em',
          transposeSemitones: -15,
          viewInstrument: 'piano',
        },
        's1',
        'guitar',
      ),
    ).toEqual({
      returnTo: '/chord-sheets/s1',
      returnOrigin: 'detail',
      fromSearch: '?key=Em',
      transposeSemitones: -11,
      viewInstrument: 'piano',
    })
  })

  it('preserves playbackDetailHandoff across multiple StrictMode peek calls and clears cleanly on clear()', () => {
    setPlaybackDetailReturnState({
      sheetId: 'song-1',
      transposeSemitones: 3,
      viewInstrument: 'piano',
    })

    // Repeated peeks return the exact same state (StrictMode safe)
    expect(peekPlaybackDetailReturnState('song-1')).toEqual({
      sheetId: 'song-1',
      transposeSemitones: 3,
      viewInstrument: 'piano',
    })
    expect(peekPlaybackDetailReturnState('song-1')).toEqual({
      sheetId: 'song-1',
      transposeSemitones: 3,
      viewInstrument: 'piano',
    })
    // Wrong sheetId returns null without clobbering
    expect(peekPlaybackDetailReturnState('song-2')).toBeNull()

    clearPlaybackDetailReturnState()
    expect(peekPlaybackDetailReturnState('song-1')).toBeNull()
  })

  it('prunes orphaned playbackDetailHandoff when pathname is neither target Detail nor Play route (v1.4.2 EC-10)', () => {
    // Safe no-op when empty
    prunePlaybackDetailReturnState('/settings')
    expect(peekPlaybackDetailReturnState('song-1')).toBeNull()

    setPlaybackDetailReturnState({
      sheetId: 'song-1',
      transposeSemitones: 0,
      viewInstrument: 'piano',
    })

    // Preserved on target song Play or Detail route
    prunePlaybackDetailReturnState('/chord-sheets/song-1/play')
    expect(peekPlaybackDetailReturnState('song-1')).not.toBeNull()
    prunePlaybackDetailReturnState('/chord-sheets/song-1')
    expect(peekPlaybackDetailReturnState('song-1')).not.toBeNull()

    // Cleared when landing on List, another song, Edit, or non-chord-sheets route
    prunePlaybackDetailReturnState('/chord-sheets')
    expect(peekPlaybackDetailReturnState('song-1')).toBeNull()

    setPlaybackDetailReturnState({
      sheetId: 'song-1',
      transposeSemitones: 2,
      viewInstrument: 'piano',
    })
    prunePlaybackDetailReturnState('/chord-sheets/song-2')
    expect(peekPlaybackDetailReturnState('song-1')).toBeNull()

    setPlaybackDetailReturnState({
      sheetId: 'song-1',
      transposeSemitones: 2,
      viewInstrument: 'piano',
    })
    prunePlaybackDetailReturnState('/settings')
    expect(peekPlaybackDetailReturnState('song-1')).toBeNull()
  })
})
