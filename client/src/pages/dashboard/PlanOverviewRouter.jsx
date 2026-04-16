import Overview from './Overview';
import GrowthOverview from './GrowthOverview';
import StarterOverview from './StarterOverview';
import ScaleOverview from './ScaleOverview';
import { useWorkspace } from '../../hooks/useApi';

export default function PlanOverviewRouter() {
  const { data: workspace, isLoading } = useWorkspace();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-7 w-56 animate-pulse rounded-md bg-main" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-xl border border-border bg-white" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-border bg-white" />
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
