"use client"

import { Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DashboardPage, DashboardPageHeader } from "@/components/dashboard/DashboardPageShell"

export default function PlatformChampionshipsError({ reset }: { reset: () => void }) {
  return (
    <DashboardPage>
      <DashboardPageHeader title="Campeonatos das arenas" icon={Trophy} />
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <p role="alert">
          Não foi possível carregar os campeonatos. Verifique sua conexão e seu acesso administrativo.
        </p>
        <Button variant="outline" onClick={reset}>
          Tentar novamente
        </Button>
      </div>
    </DashboardPage>
  )
}
