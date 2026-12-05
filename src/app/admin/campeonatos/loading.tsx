import { Skeleton } from "@/components/ui/skeleton"

export default function LoadingPlatformChampionships() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Carregando campeonatos…</span>
      <Skeleton className="h-9 w-56" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}
