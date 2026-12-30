import { Card } from "@/components/ui/card";

export default function AdminDepartmentsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading department management">
      <div className="space-y-2">
        <div className="h-7 w-60 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded-md bg-muted" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="space-y-2 p-4">
            <div className="h-4 w-28 animate-pulse rounded-md bg-muted" />
            <div className="h-7 w-12 animate-pulse rounded-md bg-muted" />
          </Card>
        ))}
      </div>

      <Card className="space-y-3 p-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-16 animate-pulse rounded-md bg-muted" />
        ))}
      </Card>
    </div>
  );
}
