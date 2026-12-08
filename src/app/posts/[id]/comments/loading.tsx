import { Skeleton } from "@/components/ui/skeleton";

export default function CommentsLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-8" role="status" aria-label="Loading comments">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-9 w-4/5" />
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
