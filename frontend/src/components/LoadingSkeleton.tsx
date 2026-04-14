type LoadingSkeletonProps = {
  className?: string;
  lines?: number;
};

export function LoadingSkeleton({ className = "", lines = 3 }: LoadingSkeletonProps) {
  return (
    <div className={`glass-card animate-pulse p-6 ${className}`}>
      <div className="space-y-3">
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className={`h-4 rounded-full bg-slate-200 ${index === 0 ? "w-2/3" : "w-full"}`}
          />
        ))}
      </div>
    </div>
  );
}
