import { useEffect, useState } from 'react';
import Overview from './Overview';
import GrowthOverview from './GrowthOverview';
import StarterOverview from './StarterOverview';
import ScaleOverview from './ScaleOverview';
import { useWorkspace } from '../../hooks/useApi';
import { OverviewPageSkeleton } from '../../components/ui/Skeleton';
import { useAuthStore } from '../../store/authStore';

export default function PlanOverviewRouter() {
  const { data: workspace, isLoading } = useWorkspace();
  const workspaceFromStore = useAuthStore((state) => state.workspace);
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setLoadingTimedOut(false);
      return;
    }

    const timer = setTimeout(() => {
      setLoadingTimedOut(true);
    }, 4500);

    return () => clearTimeout(timer);
  }, [isLoading]);

  const resolvedWorkspace = workspace || workspaceFromStore;

  if (isLoading && !resolvedWorkspace && !loadingTimedOut) {
    return <OverviewPageSkeleton />;
  }

  const plan = resolvedWorkspace?.plan === 'pro' ? 'scale' : (resolvedWorkspace?.plan || 'starter');

  if (plan === 'starter') return <StarterOverview />;
  if (plan === 'scale') return <ScaleOverview />;
  if (plan === 'growth') return <GrowthOverview />;
  return <Overview />;
}
