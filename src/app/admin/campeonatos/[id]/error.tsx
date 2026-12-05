"use client"

import Link from "next/link"
import { Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DashboardPage, DashboardPageHeader } from "@/components/dashboard/DashboardPageShell"

export default function PlatformChampionshipError({ reset }: { reset: () => void }) {
  return (
    <DashboardPage>
      <DashboardPageHeader title="Campeonato" icon={Trophy} />
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <p role="alert">
          Não foi possível carregar o campeonato. Verifique sua conexão e seu acesso administrativo.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={reset}>
            Tentar novamente
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/admin/campeonatos">Voltar para a lista</Link>
          </Button>
        </div>
      </div>
    </DashboardPage>
  )
}
