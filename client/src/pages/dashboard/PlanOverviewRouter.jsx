import Overview from './Overview';
import GrowthOverview from './GrowthOverview';
import StarterOverview from './StarterOverview';
import ScaleOverview from './ScaleOverview';
import { useWorkspace } from '../../hooks/useApi';
import { OverviewPageSkeleton } from '../../components/ui/Skeleton';

export default function PlanOverviewRouter() {
  const { data: workspace, isLoading } = useWorkspace();

  if (isLoading) {
    return <OverviewPageSkeleton />;
  }

  const plan = workspace?.plan === 'pro' ? 'scale' : (workspace?.plan || 'starter');

  if (plan === 'starter') return <StarterOverview />;
  if (plan === 'scale') return <ScaleOverview />;
  if (plan === 'growth') return <GrowthOverview />;
  return <Overview />;
}
