'use client'

import { formatPhone } from '@/lib/brasil-document'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addMonths, format, parseISO, subMonths } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock,
  MapPin,
  Minus,
  MoreVertical,
  Plus,
  Star,
  Trash2,
  TrendingUp,
  Wallet,
  CalendarX2,
  Repeat,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { arenaDataTable } from '@/lib/arena-data-table'
import {
  formatCurrency,
  formatCompetencia,
  formatCompetenciaShort,
  formatDate,
  toCompetencia,
} from '@/lib/format'
import { toast } from 'sonner'
import { cancelPlanoMensalistaAction } from '@/modules/bookings/actions/mensalistaActions'
import { removerParticipanteRateioAction } from '@/modules/mensalistas/actions/mensalistaActions'
import { RateioModal } from './RateioModal'
import { RegistrarPagamentoModal } from './RegistrarPagamentoModal'
import { LancarCreditoModal } from './LancarCreditoModal'
import { RetirarCreditoModal } from './RetirarCreditoModal'
import { EncerramentoModal } from './EncerramentoModal'
import { ReajustarValorModal } from './ReajustarValorModal'
import { PausarPlanoModal } from './PausarPlanoModal'
import { HistoricoCompetencias } from './HistoricoCompetencias'
import {
  podeRegistrarPagamento,
  quemRecebeOCredito,
  recebidoDoParticipante,
} from '@/modules/mensalistas/pagamento-rateio'
import {
  CREDITO_TIPO_LABEL,
  SUBCONTA_GERAL_LABEL,
  formatRecorrenciaLabel,
  type RecorrenciaParaRotulo,
} from '@/modules/mensalistas/credito-recorrencia'
import type {
  CobrancaRow,
  CreditoRow,
  MensalidadeRow,
  MensalistaDetalhe,
  PausaRow,
  RecorrenciaResumo,
} from '@/modules/mensalistas/types/mensalista.types'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/**
 * `booking_id` (reserva cancelada que gerou o crédito) é aditivo e ainda não
 * está em `supabase.types.ts` — regenerado no fim da Fase 2.
 */
function creditoBookingId(credito: CreditoRow): string | null {
  return (credito as CreditoRow & { booking_id?: string | null }).booking_id ?? null
}

interface Props {
  arenaId: string
  athleteId: string
  competencia: string
  detalhe: MensalistaDetalhe
  modosPagamento: { id: string; nome: string }[]
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub?: string
  color: string
}) {
  return (
    <Card className="border-none shadow-sm bg-white p-5 flex flex-col items-center text-center gap-3">
      <div
        className={cn(
          'h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0',
          color
        )}
      >
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div className="space-y-0.5">
        <p className="text-[10px] font-black uppercase text-arena-navy-800/40 tracking-wider">
          {label}
        </p>
        <p className="text-xl font-black text-arena-navy-800">{value}</p>
        {sub && (
          <p className="text-[10px] text-arena-navy-800/40 font-medium">{sub}</p>
        )}
      </div>
    </Card>
  )
}

/** Loyalty balance uses the arena virtual currency, rendered like the loyalty module ($ prefix). */
function formatLoyalty(value: number): string {
  return `$ ${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

/** Soma paga (dinheiro + crédito) pelas cobranças ativas informadas. */
function somaPaga(cobrancas: CobrancaRow[]): number {
  return cobrancas.reduce(
    (s, c) => s + Number(c.valor_pago) + Number(c.credito_aplicado),
    0
  )
}

/** Quanto falta da mensalidade como um todo — nunca da fatia individual, que
 *  com o rateio incremental deixou de somar necessariamente o valor_total. */
function restanteMensalidade(valorTotal: number, cobrancasAtivas: CobrancaRow[]): number {
  return Math.max(0, round2(valorTotal - somaPaga(cobrancasAtivas)))
}

/** Sem rateio a fatia única É o valor_total, então o status por cobrança
 *  ainda é significativo. Com rateio, o "devido" de uma fatia isolada não
 *  representa nada — o único status que importa é o da mensalidade inteira. */
function isQuitada(c: CobrancaRow): boolean {
  return (
    Number(c.valor_pago) + Number(c.credito_aplicado) + 0.01 >= Number(c.valor_devido)
  )
}

function cobrancaStatus(c: CobrancaRow): { label: string; className: string } {
  const pago = Number(c.valor_pago) + Number(c.credito_aplicado)
  if (isQuitada(c)) return { label: 'Pago', className: 'bg-emerald-100 text-emerald-700' }
  if (pago > 0) return { label: 'Parcial', className: 'bg-amber-100 text-amber-700' }
  return { label: 'Pendente', className: 'bg-red-100 text-red-700' }
}

type RecorrenciaPagamentoStatus = 'pago' | 'pendente' | null

/** Status agregado da mensalidade da recorrência: pendente enquanto a soma
 *  paga pelas cobranças ativas não cobrir o valor_total; null quando não há
 *  mensalidade gerada para o mês. */
function recorrenciaPagamentoStatus(rec: RecorrenciaResumo): RecorrenciaPagamentoStatus {
  const ativas = rec.cobrancas.filter((c) => c.ativo)
  if (!rec.mensalidade || ativas.length === 0) return null
  return restanteMensalidade(Number(rec.mensalidade.valor_total), ativas) <= 0.01
    ? 'pago'
    : 'pendente'
}

const STATUS_PAGAMENTO_STYLE: Record<'pago' | 'pendente', { label: string; className: string }> = {
  pago: { label: 'Pago', className: 'bg-emerald-100 text-emerald-700' },
  pendente: { label: 'Pendente', className: 'bg-red-100 text-red-700' },
}

/**
 * `planos_mensalista.status` só tem dois valores de verdade (`ativo`/`cancelado`) —
 * Pausado/Encerrando são selos à parte (pausa ativa, data de encerramento prevista),
 * não um terceiro valor deste campo. Mesma mecânica de chips do overview de
 * Mensalistas (`MensalistasOverviewClient.tsx`): o que está marcado é o que
 * aparece; Cancelado começa desmarcado (escondido) até o gestor clicar nele.
 */
type StatusPlanoFiltro = 'ativo' | 'cancelado'
const STATUS_PLANO_FILTRO_CHIPS: readonly StatusPlanoFiltro[] = ['ativo', 'cancelado']
const STATUS_PLANO_FILTRO_LABEL: Record<StatusPlanoFiltro, string> = {
  ativo: 'Ativo',
  cancelado: 'Cancelado',
}
const DEFAULT_STATUS_PLANO_FILTROS: StatusPlanoFiltro[] = ['ativo']

const PAGE_SIZE = 10

export function MensalistaDetailClient({
  arenaId,
  athleteId,
  competencia,
  detalhe,
  modosPagamento,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [page, setPage] = useState(1)
  const [cancelingId, setCancelingId] = useState<string | null>(null)
  const [removingCobrancaId, setRemovingCobrancaId] = useState<string | null>(null)
  const [expandedPlanoIds, setExpandedPlanoIds] = useState<Set<string>>(new Set())
  const [pagamentoFilter, setPagamentoFilter] = useState<'todos' | 'pendente' | 'pago'>(
    'todos'
  )
  const [statusPlanoFiltros, setStatusPlanoFiltros] = useState<Set<StatusPlanoFiltro>>(
    () => new Set(DEFAULT_STATUS_PLANO_FILTROS)
  )
  const [historicoOpen, setHistoricoOpen] = useState(false)
  const [creditosOpen, setCreditosOpen] = useState(false)

  const todosStatusPlanoSelecionados = STATUS_PLANO_FILTRO_CHIPS.every((s) => statusPlanoFiltros.has(s))

  function toggleStatusPlanoChip(status: StatusPlanoFiltro) {
    setStatusPlanoFiltros((prev) => {
      const next = new Set(prev)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  function selecionarTodosStatusPlano() {
    setStatusPlanoFiltros(new Set(STATUS_PLANO_FILTRO_CHIPS))
  }

  const togglePlanoExpanded = (planoId: string) => {
    setExpandedPlanoIds((prev) => {
      const next = new Set(prev)
      if (next.has(planoId)) next.delete(planoId)
      else next.add(planoId)
      return next
    })
  }

  const [rateioTarget, setRateioTarget] = useState<{
    mensalidade: MensalidadeRow
    cobrancas: CobrancaRow[]
    participantesSugeridos: { id: string; nome: string }[]
  } | null>(null)
  const [pagamentoTarget, setPagamentoTarget] = useState<{
    cobranca: CobrancaRow
    restanteMensalidade: number
  } | null>(null)
  const [encerramentoTarget, setEncerramentoTarget] = useState<{
    planoId: string
    label: string
    dataPrevista: string | null
    obs: string | null
  } | null>(null)
  const [reajusteTarget, setReajusteTarget] = useState<{
    planoId: string
    label: string
    valorAtual: number
    valorMesAtual: number | null
    /** Cobrança do mês visualizado sem rateio e ainda sem pagamento/crédito lançado. */
    creditoElegivel: boolean
  } | null>(null)
  const [pausaTarget, setPausaTarget] = useState<{
    planoId: string
    label: string
    pausaAtiva: PausaRow | null
  } | null>(null)
  const [creditoOpen, setCreditoOpen] = useState(false)
  const [retiradaOpen, setRetiradaOpen] = useState(false)

  const {
    resumo,
    recorrencias,
    atrasos,
    historicoPagamentos,
    creditos,
    creditoSaldo,
    fidelidade,
  } = detalhe
  const competenciaDate = parseISO(`${competencia}-01`)

  const goToMonth = (date: Date) => {
    startTransition(() => {
      router.push(
        `/dashboard/arenas/${arenaId}/mensalistas/${athleteId}?competencia=${toCompetencia(
          date
        )}`
      )
    })
  }

  const refresh = () => router.refresh()

  const handleCancelPlano = async (planoId: string, label: string) => {
    if (
      !window.confirm(
        `Cancelar definitivamente a recorrência "${label}"? Todas as reservas futuras (mesmo as já confirmadas) serão canceladas e o horário liberado na agenda. Valores já recebidos não são estornados automaticamente. Esta ação não pode ser desfeita.`
      )
    ) {
      return
    }
    setCancelingId(planoId)
    try {
      const res = await cancelPlanoMensalistaAction(arenaId, planoId)
      if (res.success) {
        toast.success('Recorrência cancelada.')
        refresh()
      } else {
        toast.error(res.error ?? 'Erro ao cancelar a recorrência')
      }
    } finally {
      setCancelingId(null)
    }
  }

  /** Exclui um participante do rateio e reverte o dinheiro/crédito lançados
   *  para ele — ação destrutiva (some do caixa da arena), por isso confirma. */
  const handleRemoverParticipante = async (c: CobrancaRow) => {
    const pago = Number(c.valor_pago) + Number(c.credito_aplicado)
    const aviso =
      pago > 0
        ? `Excluir "${c.nome}" do rateio e reverter ${formatCurrency(pago)} lançados para ela(e)? O dinheiro sai do caixa da arena e o crédito envolvido é desfeito. Esta ação não pode ser desfeita.`
        : `Excluir "${c.nome}" do rateio?`
    if (!window.confirm(aviso)) return

    setRemovingCobrancaId(c.id)
    try {
      const res = await removerParticipanteRateioAction({ arenaId, cobrancaId: c.id })
      if (res.success) {
        toast.success(
          pago > 0
            ? `Participante removido e ${formatCurrency(pago)} revertidos.`
            : 'Participante removido do rateio.'
        )
        refresh()
      } else {
        toast.error(res.error ?? 'Erro ao remover participante')
      }
    } finally {
      setRemovingCobrancaId(null)
    }
  }

  const atletasParaCredito = useMemo(() => {
    const map = new Map<string, string>()
    map.set(athleteId, resumo.nome)
    for (const rec of recorrencias) {
      for (const c of rec.cobrancas) {
        if (c.atleta_id) map.set(c.atleta_id, c.nome)
      }
    }
    return Array.from(map, ([id, nome]) => ({ id, nome }))
  }, [athleteId, resumo.nome, recorrencias])

  // Recorrências que podem receber o vínculo do crédito: as não canceladas,
  // com quem participa de cada uma (responsável + rateio do mês).
  const recorrenciasParaCredito = useMemo(
    () =>
      recorrencias
        .filter((rec) => rec.plano.status !== 'cancelado')
        .map((rec) => ({
          id: rec.plano.id,
          label: formatRecorrenciaLabel(rec.plano as unknown as RecorrenciaParaRotulo),
          atletaIds: [
            rec.plano.athlete_id,
            ...rec.cobrancas
              .map((c) => c.atleta_id)
              .filter((id): id is string => Boolean(id)),
          ],
        })),
    [recorrencias]
  )

  const recorrenciasOrdenadas = useMemo(() => {
    const rank = (s: RecorrenciaPagamentoStatus) => (s === 'pendente' ? 0 : s === 'pago' ? 1 : 2)
    return recorrencias
      .filter((rec) =>
        statusPlanoFiltros.has(rec.plano.status === 'cancelado' ? 'cancelado' : 'ativo')
      )
      .map((rec) => ({ rec, status: recorrenciaPagamentoStatus(rec) }))
      .filter(({ status }) => pagamentoFilter === 'todos' || status === pagamentoFilter)
      .sort((a, b) => rank(a.status) - rank(b.status))
  }, [recorrencias, pagamentoFilter, statusPlanoFiltros])

  const pagedHistorico = historicoPagamentos.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  )
  const totalPages = Math.max(1, Math.ceil(historicoPagamentos.length / PAGE_SIZE))
  const totalRecebidoHistorico = useMemo(
    () => historicoPagamentos.reduce((acc, pg) => acc + Number(pg.valor), 0),
    [historicoPagamentos]
  )

  return (
    <div className="space-y-8">
      <div>
        <button
          onClick={() =>
            router.push(
              `/dashboard/arenas/${arenaId}/mensalistas?competencia=${competencia}`
            )
          }
          className="flex items-center gap-1.5 text-sm font-medium text-arena-navy-800/60 hover:text-arena-navy-800"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-black text-arena-navy-800 tracking-tight">
              {resumo.nome}
            </h1>
            {resumo.statusPlano === 'encerrando' && (
              <Badge className="bg-orange-100 text-orange-700 border-none font-bold">
                Encerrando
              </Badge>
            )}
            {resumo.atrasoValor > 0 && (
              <Badge className="bg-red-100 text-red-700 border-none font-bold">
                Em atraso: {formatCurrency(resumo.atrasoValor)} · {resumo.atrasoMeses}{' '}
                {resumo.atrasoMeses === 1 ? 'mês' : 'meses'}
              </Badge>
            )}
          </div>
          <p className="text-arena-navy-800/60 font-medium">
            Competência de{' '}
            {format(competenciaDate, "MMMM 'de' yyyy", { locale: ptBR })}
            {resumo.telefone ? ` · ${formatPhone(resumo.telefone)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-gray-50 rounded-xl p-1 border border-arena-navy-800/5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={isPending}
              onClick={() => goToMonth(subMonths(competenciaDate, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="px-3 flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-arena-button" />
              <span className="text-xs font-black text-arena-navy-800 uppercase tracking-wider min-w-[120px] text-center">
                {format(competenciaDate, 'MMMM yyyy', { locale: ptBR })}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={isPending}
              onClick={() => goToMonth(addMonths(competenciaDate, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          {creditoSaldo > 0 && (
            <Button
              variant="outline"
              onClick={() => setRetiradaOpen(true)}
              className="font-bold gap-1.5 border-arena-navy-800/15"
            >
              <Minus className="h-4 w-4" /> Retirar crédito
            </Button>
          )}
          <Button
            onClick={() => setCreditoOpen(true)}
            className="bg-arena-button hover:bg-arena-button-hover text-white font-bold gap-1.5"
          >
            <Plus className="h-4 w-4" /> Lançar crédito
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          icon={TrendingUp}
          label="Total a receber"
          value={formatCurrency(resumo.valorMes)}
          color="bg-arena-navy-800"
        />
        <StatCard
          icon={Wallet}
          label="Recebido"
          value={formatCurrency(resumo.recebidoMes)}
          color="bg-emerald-500"
        />
        <StatCard
          icon={CircleDollarSign}
          label="Restante"
          value={formatCurrency(resumo.restanteMes)}
          color={resumo.restanteMes > 0 ? 'bg-amber-500' : 'bg-slate-400'}
        />
        <StatCard
          icon={Wallet}
          label="Crédito"
          value={formatCurrency(creditoSaldo)}
          color={creditoSaldo > 0 ? 'bg-sky-500' : 'bg-slate-400'}
        />
        <StatCard
          icon={Star}
          label={fidelidade.moeda ?? 'Pontos de fidelidade'}
          value={formatLoyalty(fidelidade.saldo)}
          sub="(Saldo Programa Fidelidade)"
          color={fidelidade.saldo > 0 ? 'bg-yellow-500' : 'bg-slate-400'}
        />
      </div>

      {/* Recorrências + mensalidade do mês */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black text-arena-navy-800">
            Recorrências e mensalidade do mês
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={selecionarTodosStatusPlano}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold transition-colors',
                todosStatusPlanoSelecionados
                  ? 'bg-arena-navy-800 text-white'
                  : 'bg-[#F1F5F9] text-arena-navy-800/60 hover:bg-arena-navy-800/10'
              )}
            >
              Todos
            </button>
            {STATUS_PLANO_FILTRO_CHIPS.map((f) => (
              <button
                key={f}
                onClick={() => toggleStatusPlanoChip(f)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold transition-colors',
                  statusPlanoFiltros.has(f)
                    ? 'bg-arena-navy-800 text-white'
                    : 'bg-[#F1F5F9] text-arena-navy-800/60 hover:bg-arena-navy-800/10'
                )}
              >
                {STATUS_PLANO_FILTRO_LABEL[f]}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-arena-navy-800/10" />
            {(['todos', 'pendente', 'pago'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setPagamentoFilter(f)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold transition-colors',
                  pagamentoFilter === f
                    ? 'bg-arena-button text-white'
                    : 'bg-[#F1F5F9] text-arena-navy-800/60 hover:bg-arena-navy-800/10'
                )}
              >
                {f === 'todos' ? 'Pagamento' : STATUS_PAGAMENTO_STYLE[f].label}
              </button>
            ))}
          </div>
        </div>

        {recorrenciasOrdenadas.length === 0 && (
          <p className="text-sm text-arena-navy-800/40 px-1">
            Nenhuma recorrência com esse status de pagamento.
          </p>
        )}

        {recorrenciasOrdenadas.map(({ rec, status }) => {
          const p = rec.plano
          const horario = `${p.horario_inicio.slice(0, 5)} às ${p.horario_fim.slice(0, 5)}`
          const blocos = [...(p.blocos ?? [])].sort(
            (a, b) =>
              a.dia_semana - b.dia_semana ||
              a.horario_inicio.localeCompare(b.horario_inicio)
          )
          const horasSemana = blocos.reduce((total, bloco) => {
            const [hi] = bloco.horario_inicio.split(':').map(Number)
            const [hf] = bloco.horario_fim.split(':').map(Number)
            return total + Math.max(0, hf - hi)
          }, 0)
          const m = rec.mensalidade
          const cobrancasAtivas = rec.cobrancas.filter((c) => c.ativo)
          const restanteMensalidadeAtual = m
            ? restanteMensalidade(Number(m.valor_total), cobrancasAtivas)
            : 0
          // Só vale abater crédito no reajuste quando a cobrança do mês é de UM
          // atleta só (sem rateio) e ainda não recebeu pagamento/crédito — as
          // mesmas condições que reajustar_plano_mensalista_atomic já exige para
          // não pular o mês.
          const creditoElegivelReajuste =
            !!m &&
            !m.rateio &&
            cobrancasAtivas.length === 1 &&
            Number(cobrancasAtivas[0].valor_pago) === 0 &&
            Number(cobrancasAtivas[0].credito_aplicado) === 0
          const isOpen = expandedPlanoIds.has(p.id)
          const valorMesAtual = m ? Number(m.valor_total) : Number(p.valor_mensal)
          const valorDiferenteDoPlano =
            !!m && Math.abs(valorMesAtual - Number(p.valor_mensal)) > 0.01
          // Valor do mês mudado por um ajuste "somente este mês" (individual ou
          // em lote, ex.: mês com 5 jogos) não é pró-rata: mostra "Ajustado".
          const ajusteDoMes = valorDiferenteDoPlano
            ? rec.reajustes.find(
                (r) => r.escopo === 'somente_mes' && r.competencia_vigencia.startsWith(competencia)
              ) ?? null
            : null
          const isProporcional = valorDiferenteDoPlano && !ajusteDoMes
          const pausaAtiva = rec.pausas.find((pa) => pa.status === 'ativa') ?? null
          const creditoVinculadoTotal = rec.creditoVinculado.reduce((total, c) => total + c.valor, 0)
          // Nome só aparece quando o crédito não é (só) do responsável desta tela.
          const creditoDeOutros = rec.creditoVinculado.some((c) => c.atletaId !== athleteId)
          return (
            <Card key={p.id} className="border-none shadow-sm bg-white overflow-hidden">
              <div
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                onClick={() => togglePlanoExpanded(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    togglePlanoExpanded(p.id)
                  }
                }}
                className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-5 cursor-pointer select-none"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-arena-navy-800/30 flex-shrink-0 transition-transform',
                      isOpen && 'rotate-180'
                    )}
                  />
                  {blocos.length > 1 ? (
                    /* Recorrência com várias faixas: o cabeçalho resume, e as
                       faixas aparecem uma a uma logo abaixo. Mostrar só
                       `p.dia_semana` esconderia o resto da agenda. */
                    <span className="flex items-center gap-1.5 font-bold text-arena-navy-800">
                      <Calendar className="h-4 w-4 text-arena-navy-800/30" />
                      {blocos.length} horários · {horasSemana}h por semana
                    </span>
                  ) : (
                    <>
                      <span className="flex items-center gap-1.5 font-bold text-arena-navy-800">
                        <MapPin className="h-4 w-4 text-arena-navy-800/30" />
                        {(p.court as { name?: string } | null)?.name ?? '—'}
                      </span>
                      <span className="flex items-center gap-1.5 text-arena-navy-800/70">
                        <Calendar className="h-4 w-4 text-arena-navy-800/30" />
                        {DIAS[p.dia_semana]}
                      </span>
                      <span className="flex items-center gap-1.5 text-arena-navy-800/70">
                        <Clock className="h-4 w-4 text-arena-navy-800/30" />
                        {horario}
                      </span>
                    </>
                  )}
                  <span className="font-bold text-arena-button">
                    {formatCurrency(valorMesAtual)}
                    {valorDiferenteDoPlano ? ' este mês' : '/mês'}
                  </span>
                  {m &&
                    restanteMensalidadeAtual > 0.005 &&
                    restanteMensalidadeAtual < valorMesAtual - 0.005 && (
                      <span
                        className="text-xs font-bold text-amber-700"
                        title="Parte deste mês já foi coberta por pagamento ou crédito — isto é o que ainda falta cobrar em dinheiro."
                      >
                        resta {formatCurrency(restanteMensalidadeAtual)}
                      </span>
                    )}
                  {ajusteDoMes && (
                    <>
                      <Badge className="bg-sky-100 text-sky-700 border-none font-bold text-[10px] uppercase">
                        Ajustado
                      </Badge>
                      <span className="text-arena-navy-800/40 text-xs font-medium">
                        valor do plano: {formatCurrency(p.valor_mensal)}/mês
                        {ajusteDoMes.ocorrencias_anterior != null &&
                          ajusteDoMes.ocorrencias_competencia != null &&
                          ` · ${ajusteDoMes.ocorrencias_anterior} → ${ajusteDoMes.ocorrencias_competencia} jogos`}
                      </span>
                    </>
                  )}
                  {isProporcional && (
                    <>
                      <Badge className="bg-amber-100 text-amber-700 border-none font-bold text-[10px] uppercase">
                        Proporcional
                      </Badge>
                      <span className="text-arena-navy-800/40 text-xs font-medium">
                        mês cheio: {formatCurrency(p.valor_mensal)}/mês
                      </span>
                    </>
                  )}
                  {status && (
                    <Badge
                      className={cn(
                        'border-none font-bold text-[10px] uppercase',
                        STATUS_PAGAMENTO_STYLE[status].className
                      )}
                    >
                      {STATUS_PAGAMENTO_STYLE[status].label}
                    </Badge>
                  )}
                  {pausaAtiva && (
                    <Badge className="bg-sky-100 text-sky-700 border-none font-bold text-[10px] uppercase">
                      Pausado
                    </Badge>
                  )}
                  {p.status !== 'ativo' && (
                    <Badge className="bg-gray-100 text-gray-500 border-none font-bold text-[10px] uppercase">
                      Cancelado
                    </Badge>
                  )}
                  {creditoVinculadoTotal > 0 && (
                    <span
                      className="flex items-center gap-1.5 text-xs font-semibold text-sky-700"
                      title={`Saldo do crédito desta recorrência — ${rec.creditoVinculado
                        .map((c) => `${c.nome}: ${formatCurrency(c.valor)}`)
                        .join(' · ')}. No pagamento da mensalidade, ele é usado antes do crédito geral.`}
                    >
                      <Wallet className="h-3.5 w-3.5 text-sky-500" />
                      Crédito {formatCurrency(creditoVinculadoTotal)}
                      {creditoDeOutros && (
                        <span className="font-medium text-sky-700/70">
                          ({rec.creditoVinculado.map((c) => c.nome.split(' ')[0]).join(', ')})
                        </span>
                      )}
                    </span>
                  )}
                </div>

                <div
                  className="flex items-center gap-2 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {m && (
                    <label className="flex items-center gap-2 text-xs font-bold text-arena-navy-800/60">
                      Rateio
                      <Switch
                        checked={m.rateio}
                        onCheckedChange={() =>
                          setRateioTarget({
                            mensalidade: m,
                            cobrancas: rec.cobrancas,
                            participantesSugeridos: rec.participantesSugeridos,
                          })
                        }
                      />
                    </label>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-arena-navy-800/50"
                      >
                        <span className="sr-only">Mais ações</span>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        disabled={p.status !== 'ativo'}
                        onClick={() =>
                          setEncerramentoTarget({
                            planoId: p.id,
                            label: `${(p.court as { name?: string } | null)?.name ?? ''} · ${DIAS[p.dia_semana]} ${horario}`,
                            dataPrevista: p.data_encerramento_prevista ?? null,
                            obs: p.encerramento_observacao ?? null,
                          })
                        }
                      >
                        {p.data_encerramento_prevista ? 'Editar encerramento' : 'Prever encerramento'}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={p.status !== 'ativo'}
                        onClick={() =>
                          setReajusteTarget({
                            planoId: p.id,
                            label: `${(p.court as { name?: string } | null)?.name ?? ''} · ${DIAS[p.dia_semana]} ${horario}`,
                            valorAtual: Number(p.valor_mensal) || 0,
                            valorMesAtual: m ? Number(m.valor_total) : null,
                            creditoElegivel: creditoElegivelReajuste,
                          })
                        }
                      >
                        Reajustar valor
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={p.status !== 'ativo'}
                        onClick={() =>
                          setPausaTarget({
                            planoId: p.id,
                            label: `${(p.court as { name?: string } | null)?.name ?? ''} · ${DIAS[p.dia_semana]} ${horario}`,
                            pausaAtiva,
                          })
                        }
                      >
                        {pausaAtiva ? 'Editar pausa' : 'Pausar plano'}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        disabled={p.status !== 'ativo' || cancelingId === p.id}
                        onClick={() =>
                          handleCancelPlano(
                            p.id,
                            `${(p.court as { name?: string } | null)?.name ?? ''} · ${DIAS[p.dia_semana]} ${horario}`
                          )
                        }
                        className="text-red-600 focus:text-red-600"
                      >
                        {cancelingId === p.id ? 'Cancelando…' : 'Cancelar plano'}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {isOpen && (
                <div className="px-5 pb-5 space-y-4 border-t border-arena-navy-800/5 pt-4">
                  {blocos.length > 1 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/40">
                        Horários da recorrência
                      </p>
                      {blocos.map((bloco) => (
                        <div
                          key={bloco.id}
                          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-arena-navy-800/10 bg-white px-3 py-2 text-sm"
                        >
                          <span className="flex items-center gap-1.5 font-bold text-arena-navy-800">
                            <MapPin className="h-4 w-4 text-arena-navy-800/30" />
                            {bloco.court?.name ?? '—'}
                          </span>
                          <span className="flex items-center gap-1.5 text-arena-navy-800/70">
                            <Calendar className="h-4 w-4 text-arena-navy-800/30" />
                            {DIAS[bloco.dia_semana]}
                          </span>
                          <span className="flex items-center gap-1.5 text-arena-navy-800/70">
                            <Clock className="h-4 w-4 text-arena-navy-800/30" />
                            {bloco.horario_inicio.slice(0, 5)} às{' '}
                            {bloco.horario_fim.slice(0, 5)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {p.data_encerramento_prevista && (
                    <div className="rounded-xl bg-orange-50 border border-orange-100 p-3 text-sm text-orange-700">
                      Encerra a partir de{' '}
                      <b>{formatCompetenciaShort(p.data_encerramento_prevista)}</b>
                      {p.encerramento_observacao ? ` — ${p.encerramento_observacao}` : ''}
                      .{' '}
                      {blocos.length > 1 ? (
                        <>
                          Horários liberados para revenda:{' '}
                          {blocos
                            .map(
                              (bloco) =>
                                `${bloco.court?.name ?? ''} ${DIAS[bloco.dia_semana]} ${bloco.horario_inicio.slice(0, 5)}–${bloco.horario_fim.slice(0, 5)}`
                            )
                            .join(' · ')}
                          .
                        </>
                      ) : (
                        <>
                          Horário liberado para revenda: {DIAS[p.dia_semana]} {horario}.
                        </>
                      )}
                    </div>
                  )}

                  {!m ? (
                    <p className="text-sm text-arena-navy-800/40">
                      Sem mensalidade gerada para este mês (plano inativo ou anterior
                      ao início).
                    </p>
                  ) : (
                    <>
                      {m.rateio && (
                        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-sm">
                          <span className="font-medium text-arena-navy-800/60">
                            Pago:{' '}
                            <span className="font-bold text-emerald-600">
                              {formatCurrency(somaPaga(rec.cobrancas.filter((c) => c.ativo)))}
                            </span>
                          </span>
                          <span className="font-medium text-arena-navy-800/60">
                            Falta:{' '}
                            <span
                              className={cn(
                                'font-bold',
                                restanteMensalidadeAtual > 0 ? 'text-amber-600' : 'text-slate-400'
                              )}
                            >
                              {formatCurrency(restanteMensalidadeAtual)}
                            </span>
                          </span>
                        </div>
                      )}
                      <div className="overflow-x-auto">
                      <table className={arenaDataTable.table}>
                        <thead>
                          <tr className={arenaDataTable.theadRow}>
                            {['Participante', 'Devido', 'Pago', 'Crédito', 'Pago em', 'Status', 'Ações'].map(
                              (h, i, arr) => (
                                <th
                                  key={h}
                                  className={
                                    i === arr.length - 1
                                      ? arenaDataTable.thRight
                                      : arenaDataTable.th
                                  }
                                >
                                  {h}
                                </th>
                              )
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {rec.cobrancas
                            .filter((c) => c.ativo)
                            .map((c) => {
                              // Sem rateio a fatia é o total: status por cobrança
                              // ainda é significativo. Com rateio, só a mensalidade
                              // como um todo tem um "quitado" que faça sentido.
                              const st = cobrancaStatus(c)
                              const liberado = podeRegistrarPagamento({
                                rateio: m.rateio,
                                mensalidadeStatus: m.status,
                                cobrancaQuitada: isQuitada(c),
                              })
                              const creditoGerado = rec.creditoGeradoPorCobranca[c.id] ?? 0
                              return (
                                <tr key={c.id} className={arenaDataTable.tbodyRow}>
                                  <td className={arenaDataTable.tdBold}>
                                    {c.nome}
                                    {!c.atleta_id && (
                                      <span className="ml-1.5 text-[10px] text-arena-navy-800/40">
                                        avulso
                                      </span>
                                    )}
                                  </td>
                                  <td className={arenaDataTable.td}>
                                    {m.rateio ? '—' : formatCurrency(c.valor_devido)}
                                  </td>
                                  <td className={cn(arenaDataTable.td, 'text-emerald-600 font-bold')}>
                                    {formatCurrency(
                                      recebidoDoParticipante(Number(c.valor_pago), creditoGerado)
                                    )}
                                    {creditoGerado > 0 && (
                                      <span className="block text-[10px] font-medium text-arena-navy-800/50">
                                        {formatCurrency(creditoGerado)} virou crédito (
                                        {quemRecebeOCredito(c, resumo.nome)})
                                      </span>
                                    )}
                                  </td>
                                  <td className={arenaDataTable.td}>
                                    {Number(c.credito_aplicado) > 0
                                      ? formatCurrency(c.credito_aplicado)
                                      : '—'}
                                  </td>
                                  <td className={arenaDataTable.td}>
                                    {c.pago_em ? formatDate(c.pago_em) : '—'}
                                  </td>
                                  <td className={arenaDataTable.td}>
                                    {m.rateio ? (
                                      '—'
                                    ) : (
                                      <Badge
                                        className={cn(
                                          'border-none font-bold text-[10px]',
                                          st.className
                                        )}
                                      >
                                        {st.label}
                                      </Badge>
                                    )}
                                  </td>
                                  <td className={arenaDataTable.tdRight}>
                                    <div className="flex items-center justify-end gap-1.5">
                                      <Button
                                        size="sm"
                                        disabled={!liberado}
                                        onClick={() =>
                                          setPagamentoTarget({
                                            cobranca: c,
                                            restanteMensalidade: restanteMensalidadeAtual,
                                          })
                                        }
                                        className="h-8 px-3 rounded-lg text-xs bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                                      >
                                        Registrar pagamento
                                      </Button>
                                      {m.rateio && (
                                        <button
                                          onClick={() => handleRemoverParticipante(c)}
                                          disabled={
                                            removingCobrancaId === c.id ||
                                            m.status === 'quitado'
                                          }
                                          title={
                                            m.status === 'quitado'
                                              ? 'Mensalidade já quitada'
                                              : 'Excluir participante e reverter o que foi lançado para ele'
                                          }
                                          className="h-8 w-8 flex items-center justify-center rounded-lg text-arena-navy-800/30 hover:text-red-500 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent flex-shrink-0"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                        </tbody>
                      </table>
                      </div>
                    </>
                  )}

                  {rec.reajustes.length > 0 && (
                    <details className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm">
                      <summary className="cursor-pointer select-none font-bold text-arena-navy-800/70">
                        Histórico de reajustes ({rec.reajustes.length})
                      </summary>
                      <ul className="mt-2 space-y-1.5">
                        {rec.reajustes.map((r) => (
                          <li key={r.id} className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                            <span className="text-arena-navy-800/50">
                              {formatDate(r.created_at)}
                            </span>
                            <span className="font-semibold text-arena-navy-800">
                              {formatCurrency(r.valor_anterior)} → {formatCurrency(r.valor_novo)}
                            </span>
                            <span className="text-arena-navy-800/50">
                              {r.escopo === 'somente_mes' ? 'somente' : 'a partir de'}{' '}
                              {formatCompetenciaShort(r.competencia_vigencia)}
                            </span>
                            {r.lote_id && (
                              <span
                                className="rounded-full bg-arena-button/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-arena-button"
                                title="Aplicado pelo Ajustar mensalidades do mês"
                              >
                                Em lote
                                {r.ocorrencias_anterior != null && r.ocorrencias_competencia != null &&
                                  ` · ${r.ocorrencias_anterior} → ${r.ocorrencias_competencia} jogos`}
                              </span>
                            )}
                            {r.observacao && (
                              <span className="text-arena-navy-800/45">— {r.observacao}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </Card>
          )
        })}
      </div>

      {/* Pendências de meses anteriores */}
      {atrasos.length > 0 && (
        <Card className="border border-red-200 shadow-sm bg-red-50/50 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-red-700">
              Pendências de meses anteriores
            </h2>
            <span className="text-sm font-bold text-red-700">
              {formatCurrency(resumo.atrasoValor)} em {atrasos.length}{' '}
              {atrasos.length === 1 ? 'mês' : 'meses'}
            </span>
          </div>
          <div className="space-y-4">
            {atrasos.map((a) => (
              <div
                key={a.mensalidadeId}
                className="rounded-xl bg-white border border-red-100 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-black text-arena-navy-800 capitalize">
                      {formatCompetencia(a.competencia)}
                    </span>
                    {a.quadra && (
                      <span className="text-xs text-arena-navy-800/50 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {a.quadra}
                      </span>
                    )}
                  </div>
                  <span className="text-sm font-bold text-red-600">
                    Falta {formatCurrency(a.restante)}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className={arenaDataTable.table}>
                    <thead>
                      <tr className={arenaDataTable.theadRow}>
                        {['Participante', 'Devido', 'Pago', 'Status', 'Ações'].map(
                          (h, i, arr) => (
                            <th
                              key={h}
                              className={
                                i === arr.length - 1
                                  ? arenaDataTable.thRight
                                  : arenaDataTable.th
                              }
                            >
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {a.cobrancas.map((c) => {
                        const st = cobrancaStatus(c)
                        const quitada = a.rateio ? a.restante <= 0.01 : isQuitada(c)
                        return (
                          <tr key={c.id} className={arenaDataTable.tbodyRow}>
                            <td className={arenaDataTable.tdBold}>{c.nome}</td>
                            <td className={arenaDataTable.td}>
                              {a.rateio ? '—' : formatCurrency(c.valor_devido)}
                            </td>
                            <td className={cn(arenaDataTable.td, 'text-emerald-600 font-bold')}>
                              {formatCurrency(
                                Number(c.valor_pago) + Number(c.credito_aplicado)
                              )}
                            </td>
                            <td className={arenaDataTable.td}>
                              {a.rateio ? (
                                '—'
                              ) : (
                                <Badge
                                  className={cn(
                                    'border-none font-bold text-[10px]',
                                    st.className
                                  )}
                                >
                                  {st.label}
                                </Badge>
                              )}
                            </td>
                            <td className={arenaDataTable.tdRight}>
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  disabled={quitada}
                                  onClick={() =>
                                    setPagamentoTarget({ cobranca: c, restanteMensalidade: a.restante })
                                  }
                                  className="h-8 px-3 rounded-lg text-xs bg-red-500 hover:bg-red-600 text-white font-bold"
                                >
                                  Registrar pagamento
                                </Button>
                                {a.rateio && (
                                  <button
                                    onClick={() => handleRemoverParticipante(c)}
                                    disabled={removingCobrancaId === c.id}
                                    title="Excluir participante e reverter o que foi lançado para ele"
                                    className="h-8 w-8 flex items-center justify-center rounded-lg text-arena-navy-800/30 hover:text-red-500 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent flex-shrink-0"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <HistoricoCompetencias meses={detalhe.historicoCompetencias ?? []} />

      {/* Histórico de pagamentos */}
      <Card className="border-none shadow-sm bg-white overflow-hidden">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={historicoOpen}
          onClick={() => setHistoricoOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setHistoricoOpen((v) => !v)
            }
          }}
          className="flex flex-wrap items-center justify-between gap-3 p-6 cursor-pointer select-none"
        >
          <div className="flex items-center gap-3">
            <ChevronDown
              className={cn(
                'h-4 w-4 text-arena-navy-800/30 flex-shrink-0 transition-transform',
                historicoOpen && 'rotate-180'
              )}
            />
            <h2 className="text-lg font-black text-arena-navy-800">
              Histórico de pagamentos
            </h2>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="font-bold text-arena-navy-800/60">
              {historicoPagamentos.length}{' '}
              {historicoPagamentos.length === 1 ? 'pagamento' : 'pagamentos'}
            </span>
            <span className="font-bold text-emerald-600">
              {formatCurrency(totalRecebidoHistorico)}
            </span>
          </div>
        </div>

        {historicoOpen && (
          <div className="px-6 pb-6 space-y-4 border-t border-arena-navy-800/5 pt-4">
            <div className="overflow-x-auto">
              <table className={arenaDataTable.table}>
                <thead>
                  <tr className={arenaDataTable.theadRow}>
                    {['Data', 'Competência', 'Participante', 'Dinheiro', 'Crédito', 'Observação'].map(
                      (h) => (
                        <th key={h} className={arenaDataTable.th}>
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {pagedHistorico.length === 0 && (
                    <tr>
                      <td colSpan={6} className={arenaDataTable.emptyCell}>
                        Nenhum pagamento registrado.
                      </td>
                    </tr>
                  )}
                  {pagedHistorico.map((pg) => (
                    <tr key={pg.id} className={arenaDataTable.tbodyRow}>
                      <td className={arenaDataTable.td}>
                        {formatDate(pg.data_pagamento)}
                      </td>
                      <td className={arenaDataTable.td}>
                        {pg.competencia
                          ? formatCompetenciaShort(pg.competencia)
                          : '—'}
                      </td>
                      <td className={arenaDataTable.tdBold}>{pg.cobrancaNome}</td>
                      <td className={cn(arenaDataTable.td, 'text-emerald-600 font-bold')}>
                        {formatCurrency(pg.valor)}
                      </td>
                      <td className={arenaDataTable.td}>
                        {Number(pg.credito_aplicado) > 0
                          ? formatCurrency(pg.credito_aplicado)
                          : '—'}
                      </td>
                      <td className={cn(arenaDataTable.td, 'text-arena-navy-800/60')}>
                        {pg.observacao ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-end gap-2">
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs font-bold text-arena-navy-800/60">
                  {page} / {totalPages}
                </span>
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Créditos */}
      <Card className="border-none shadow-sm bg-white overflow-hidden">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={creditosOpen}
          onClick={() => setCreditosOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setCreditosOpen((v) => !v)
            }
          }}
          className="flex flex-wrap items-center justify-between gap-3 p-6 cursor-pointer select-none"
        >
          <div className="flex items-center gap-3">
            <ChevronDown
              className={cn(
                'h-4 w-4 text-arena-navy-800/30 flex-shrink-0 transition-transform',
                creditosOpen && 'rotate-180'
              )}
            />
            <h2 className="text-lg font-black text-arena-navy-800">Créditos</h2>
          </div>
          <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm font-bold text-arena-navy-800">
              Saldo atual:{' '}
              <span
                className={
                  creditoSaldo > 0 ? 'text-sky-600' : 'text-arena-navy-800/40'
                }
              >
                {formatCurrency(creditoSaldo)}
              </span>
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCreditoOpen(true)}
              className="h-8 gap-1 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" /> Lançar
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={creditoSaldo <= 0}
              onClick={() => setRetiradaOpen(true)}
              className="h-8 gap-1 text-xs font-bold"
            >
              <Minus className="h-3.5 w-3.5" /> Retirar
            </Button>
          </div>
        </div>

        {creditosOpen && (
          <div className="px-6 pb-6 border-t border-arena-navy-800/5 pt-4">
            <div className="overflow-x-auto">
              <table className={arenaDataTable.table}>
                <thead>
                  <tr className={arenaDataTable.theadRow}>
                    {['Data', 'Tipo', 'Valor', 'Crédito de', 'Descrição'].map((h) => (
                      <th key={h} className={arenaDataTable.th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {creditos.length === 0 && (
                    <tr>
                      <td colSpan={5} className={arenaDataTable.emptyCell}>
                        Nenhum crédito lançado.
                      </td>
                    </tr>
                  )}
                  {creditos.map((c) => (
                    <tr key={c.id} className={arenaDataTable.tbodyRow}>
                      <td className={arenaDataTable.td}>{formatDate(c.created_at)}</td>
                      <td className={arenaDataTable.td}>{CREDITO_TIPO_LABEL[c.tipo] ?? c.tipo}</td>
                      <td
                        className={cn(
                          arenaDataTable.td,
                          'font-bold',
                          Number(c.valor) < 0 ? 'text-red-500' : 'text-emerald-600'
                        )}
                      >
                        {formatCurrency(c.valor)}
                      </td>
                      <td className={arenaDataTable.td}>
                        {c.recorrenciaLabel ? (
                          <span
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700"
                            title={
                              Number(c.valor) < 0
                                ? 'Saiu do crédito desta recorrência'
                                : 'Entrou no crédito desta recorrência'
                            }
                          >
                            <Repeat className="h-3 w-3" />
                            {c.recorrenciaLabel}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-arena-navy-800/40">
                            {SUBCONTA_GERAL_LABEL}
                          </span>
                        )}
                      </td>
                      <td className={cn(arenaDataTable.td, 'text-arena-navy-800/60')}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {creditoBookingId(c) && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700"
                              title="Crédito gerado pelo cancelamento de um jogo da recorrência"
                            >
                              <CalendarX2 className="h-3 w-3" />
                              Jogo cancelado
                            </span>
                          )}
                          <span>{c.descricao ?? '—'}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <RateioModal
        open={!!rateioTarget}
        onClose={() => setRateioTarget(null)}
        onSuccess={refresh}
        arenaId={arenaId}
        mensalidade={rateioTarget?.mensalidade ?? null}
        cobrancas={rateioTarget?.cobrancas ?? []}
        participantesSugeridos={rateioTarget?.participantesSugeridos ?? []}
        creditoSaldo={creditoSaldo}
        modosPagamento={modosPagamento}
        responsavelNome={resumo.nome}
      />
      <RegistrarPagamentoModal
        open={!!pagamentoTarget}
        onClose={() => setPagamentoTarget(null)}
        onSuccess={refresh}
        arenaId={arenaId}
        cobranca={pagamentoTarget?.cobranca ?? null}
        restanteMensalidade={pagamentoTarget?.restanteMensalidade ?? null}
        creditoSaldo={creditoSaldo}
        modosPagamento={modosPagamento}
        responsavelNome={resumo.nome}
      />
      <LancarCreditoModal
        open={creditoOpen}
        onClose={() => setCreditoOpen(false)}
        onSuccess={refresh}
        arenaId={arenaId}
        atletas={atletasParaCredito}
        defaultAtletaId={athleteId}
        recorrencias={recorrenciasParaCredito}
      />
      <RetirarCreditoModal
        open={retiradaOpen}
        onClose={() => setRetiradaOpen(false)}
        onSuccess={refresh}
        arenaId={arenaId}
        atletaId={athleteId}
        atletaNome={resumo.nome}
        saldo={creditoSaldo}
        subcontas={detalhe.creditoSubcontas}
      />
      <EncerramentoModal
        open={!!encerramentoTarget}
        onClose={() => setEncerramentoTarget(null)}
        onSuccess={refresh}
        arenaId={arenaId}
        planoId={encerramentoTarget?.planoId ?? ''}
        planoLabel={encerramentoTarget?.label ?? ''}
        currentDataPrevista={encerramentoTarget?.dataPrevista ?? null}
        currentObs={encerramentoTarget?.obs ?? null}
      />
      <ReajustarValorModal
        open={!!reajusteTarget}
        onClose={() => setReajusteTarget(null)}
        onSuccess={refresh}
        arenaId={arenaId}
        planoId={reajusteTarget?.planoId ?? ''}
        planoLabel={reajusteTarget?.label ?? ''}
        valorAtual={reajusteTarget?.valorAtual ?? 0}
        valorMesAtual={reajusteTarget?.valorMesAtual ?? null}
        competencia={`${competencia}-01`}
        creditoSubcontas={detalhe.creditoSubcontas}
        creditoElegivel={reajusteTarget?.creditoElegivel ?? false}
      />
      <PausarPlanoModal
        open={!!pausaTarget}
        onClose={() => setPausaTarget(null)}
        onSuccess={refresh}
        arenaId={arenaId}
        planoId={pausaTarget?.planoId ?? ''}
        planoLabel={pausaTarget?.label ?? ''}
        pausaAtiva={pausaTarget?.pausaAtiva ?? null}
      />
    </div>
  )
}
