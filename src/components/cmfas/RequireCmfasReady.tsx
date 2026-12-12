import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SkeletonLoader } from '@/components/SkeletonLoader';
import { useChecklistProgress } from '@/hooks/useChecklistProgress';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { LockedSectionView } from './workspace-views/LockedSectionView';
import { READY_STEP_IDS } from './workspace-views/getReadyData';
import { useHeldLoading } from "@/hooks/useHeldLoading";

/** Paper pages hold the lecture videos, so they wait for Get ready like the Lecture videos tab does.
 *  Locks in place rather than redirecting, so the same link opens once Get ready is done. */
export function RequireCmfasReady({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { moduleId } = useParams<{ moduleId: string }>();
  const { isItemCompleted, hasHydrated } = useChecklistProgress();
  const { isAdminBypass, permissionsLoading } = useFeatureAccess();

  const showLoader = useHeldLoading(!hasHydrated || permissionsLoading);
  if (moduleId?.toLowerCase() === 'onboarding') return <>{children}</>;
  // Before both load every step reads as not done, and an admin reads as a learner.
  if (showLoader) return <SkeletonLoader type="card" />;
  if (isAdminBypass || READY_STEP_IDS.every((id) => isItemCompleted(id))) return <>{children}</>;

  return (
    <div className="px-4 py-12">
      <LockedSectionView
        section="lecture-videos"
        isStepDone={isItemCompleted}
        onContinue={() => navigate('/cmfas-exams/today')}
      />
    </div>
  );
}
