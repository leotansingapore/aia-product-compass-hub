import { describe, expect, it } from 'vitest'
import { upstreamUrl } from '../../api/staging-proxy'

describe('staging proxy upstream url', () => {
  it('maps /staging and its paths onto the staging branch domain with the bypass key', () => {
    expect(upstreamUrl('/api/staging-proxy?path=', 'k')).toBe(
      'https://academy-staging.cmfas-exams-prep.com/?x-vercel-protection-bypass=k',
    )
    expect(upstreamUrl('/api/staging-proxy?path=assets/index-abc.js', 'k')).toBe(
      'https://academy-staging.cmfas-exams-prep.com/assets/index-abc.js?x-vercel-protection-bypass=k',
    )
  })

  it('keeps the page query string', () => {
    expect(upstreamUrl('/api/staging-proxy?path=auth&next=%2Flearning', 'k')).toBe(
      'https://academy-staging.cmfas-exams-prep.com/auth?next=%2Flearning&x-vercel-protection-bypass=k',
    )
  })

  it('refuses paths that climb out', () => {
    expect(upstreamUrl('/api/staging-proxy?path=../x', 'k')).toBeNull()
    expect(upstreamUrl('/api/staging-proxy?path=a/./b', 'k')).toBeNull()
  })
})
