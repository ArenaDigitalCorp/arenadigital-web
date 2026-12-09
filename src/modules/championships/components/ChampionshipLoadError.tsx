export function ChampionshipLoadError({ title, message, retryHref }: { title: string; message: string; retryHref: string }) {
  return (
    <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
      <p className="font-semibold">{title}</p>
      <p>{message}</p>
      <a href={retryHref} className="inline-block font-semibold underline">
        Tentar novamente
      </a>
    </div>
  )
}
