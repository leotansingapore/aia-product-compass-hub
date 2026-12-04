import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Index from '@/pages/Index';
import LearningTrackIndex from './LearningTrackIndex';

// A Papers-taker whose tier lookup is still in flight must not be sent to the
// Explorer track just because the fallback tier reads "explorer".
const tierState = { tier: 'explorer', isLoading: true };
const access = { can: (f: string) => f === 'explorer-track', isAdminBypass: false, permissionsLoading: true };

vi.mock('@/hooks/useSimplifiedAuth', () => ({ useSimplifiedAuth: () => ({ user: { id: 'u1' }, loading: false }) }));
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin: false, loading: false }) }));
vi.mock('@/hooks/useUserTier', () => ({ useUserTier: () => tierState }));
vi.mock('@/hooks/useFeatureAccess', () => ({ useFeatureAccess: () => access }));
vi.mock('@/components/SkeletonLoader', () => ({ SkeletonLoader: () => <div>LOADING</div> }));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/learning-track" element={<LearningTrackIndex />} />
        <Route path="/learning-track/first-14-days" element={<div>EXPLORER TRACK</div>} />
        <Route path="/learning-track/pre-rnf" element={<div>PRE-RNF TRACK</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('tier landing redirects', () => {
  beforeEach(() => {
    Object.assign(tierState, { tier: 'explorer', isLoading: true });
    Object.assign(access, { can: (f: string) => f === 'explorer-track', permissionsLoading: true });
  });

  it('home waits for the tier instead of opening the Explorer track', () => {
    renderAt('/');
    expect(screen.queryByText('EXPLORER TRACK')).toBeNull();
    expect(screen.getByText('LOADING')).toBeTruthy();
  });

  it('home sends a loaded Papers-taker to the Pre-RNF track', () => {
    Object.assign(tierState, { tier: 'papers_taker', isLoading: false });
    renderAt('/');
    expect(screen.getByText('PRE-RNF TRACK')).toBeTruthy();
  });

  it('/learning-track waits for access instead of opening the Explorer track', () => {
    renderAt('/learning-track');
    expect(screen.queryByText('EXPLORER TRACK')).toBeNull();
    expect(screen.queryByText('PRE-RNF TRACK')).toBeNull();
  });

  it('/learning-track sends a loaded Papers-taker to the Pre-RNF track', () => {
    Object.assign(access, { can: () => true, permissionsLoading: false });
    renderAt('/learning-track');
    expect(screen.getByText('PRE-RNF TRACK')).toBeTruthy();
  });
});
