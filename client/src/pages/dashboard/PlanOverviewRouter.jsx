import Overview from './Overview';
import GrowthOverview from './GrowthOverview';
import StarterOverview from './StarterOverview';
import ScaleOverview from './ScaleOverview';
import { useWorkspace } from '../../hooks/useApi';

export default function PlanOverviewRouter() {
  const { data: workspace, isLoading } = useWorkspace();

  if (isLoading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center rounded-xl border border-border bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-text-primary border-t-transparent" />
      </div>
    );
  }

  const plan = workspace?.plan === 'pro' ? 'scale' : (workspace?.plan || 'starter');

  if (plan === 'starter') {
    return <StarterOverview />;
  }

  if (plan === 'scale') {
    return <ScaleOverview />;
  }

  if (plan === 'growth') {
    return <GrowthOverview />;
  }

  return <Overview />;
}
