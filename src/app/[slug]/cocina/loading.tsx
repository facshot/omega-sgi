import { PageSkeleton } from '@/components/page-skeleton';

export default function Loading() {
  return (
    <div className="min-h-screen bg-neutral-950">
      <PageSkeleton rows={5} tone="dark" />
    </div>
  );
}
