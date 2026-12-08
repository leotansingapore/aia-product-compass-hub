import type { ReactNode } from 'react'
import { useSimplifiedAuth } from '@/hooks/useSimplifiedAuth'
import { isLeo } from '@/lib/leoOnly'
import NotFound from '@/pages/NotFound'

/** Leo's sign-ins see the page; everyone else gets the not-found page, so the
 *  route does not announce itself. Sits inside RequireAuth, so `user` is loaded. */
export function LeoOnly({ children }: { children: ReactNode }) {
  const { user } = useSimplifiedAuth()
  return isLeo(user?.id) ? <>{children}</> : <NotFound />
}
