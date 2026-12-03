import { describe, expect, it } from 'vitest'
import { cleanTranscript } from './utils'

describe('cleanTranscript', () => {
  it('decodes entities once', () => {
    expect(cleanTranscript('he said, &quot;Hey, bro&quot; &amp; left')).toBe('he said, "Hey, bro" & left')
    expect(cleanTranscript('it&#39;s &lt;fine&gt;')).toBe("it's <fine>")
    expect(cleanTranscript('&amp;quot;')).toBe('&quot;')
  })
  it('drops only the leading export header', () => {
    const t = '# tactiq.io free youtube transcript\n# No title found\n# https://www.youtube.com/watch/x\n\n00:00:01 hello\n# not a header'
    expect(cleanTranscript(t)).toBe('00:00:01 hello\n# not a header')
    expect(cleanTranscript('00:00:01 plain')).toBe('00:00:01 plain')
  })
})
