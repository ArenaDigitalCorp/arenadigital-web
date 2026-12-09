'use server'

import type { Database } from '@/types/supabase.types'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { requireAuthenticatedDbUser, assertArenaResourceAccess } from '@/lib/server-auth'
import { revalidatePath } from 'next/cache'
import { differenceInCalendarDays, format, parseISO, startOfMonth } from 'date-fns'
import {
  configureRateioSchema,
  removerParticipanteRateioSchema,
  registrarPagamentoSchema,
  lancarCreditoSchema,
  retirarCreditoSchema,
  setEncerramentoSchema,
  reajustarValorSchema,
  pausarPlanoSchema,
  removerPausaSchema,
  reajusteMesLoteSchema,
  competenciaSchema,
  uuidSchema,
} from '@/modules/mensalistas/schemas/mensalista.schema'
import {
  clampCreditoAbatimento,
  formatRecorrenciaLabel,
  montarSubcontas,
  type RecorrenciaParaRotulo,
} from '@/modules/mensalistas/credito-recorrencia'
import { somarCreditoGerado } from '@/modules/mensalistas/pagamento-rateio'
import type {
  AtrasoCompetencia,
  HistoricoCompetencia,
  CobrancaRow,
  CreditoComRecorrencia,
  CreditoRow,
  MensalidadeRow,
  MensalistaDetalhe,
  MensalistaResumo,
  MensalistasOverview,
  PagamentoComContexto,
  PagamentoRow,
  PausaRow,
  PlanoMensalistaComDetalhes,
  ReajusteRow,
  RecorrenciaResumo,
  ReajusteMesItemStatus,
  ReajusteMesLinha,
  ReajusteMesLoteResultado,
  ReajusteMesPreview,
  SituacaoPagamento,
  StatusPlano,
} from '@/modules/mensalistas/types/mensalista.types'

/** First day of the current real calendar month, as `YYYY-MM-DD`. */
function currentMonthStartISO(): string {
  return format(startOfMonth(new Date()), 'yyyy-MM-dd')
}

/** Today's real calendar date, as `YYYY-MM-DD`. */
function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

const PLANO_SELECT =
  '*, atleta:athlete_id(id, nome_perfil, telefone), sports:sport_id(id, name), court:court_id(id, name), blocos:planos_mensalista_blocos(id, court_id, dia_semana, horario_inicio, horario_fim, court:court_id(id, name))'

function revalidateMensalistaPaths(arenaId: string, athleteId?: string) {
  revalidatePath(`/dashboard/arenas/${arenaId}/mensalistas`)
  if (athleteId) {
    revalidatePath(`/dashboard/arenas/${arenaId}/mensalistas/${athleteId}`)
  }
  revalidatePath(`/dashboard/finance/${arenaId}`)
  revalidatePath(`/dashboard/reports/${arenaId}/status-pagamentos`)
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function derivePlanoStatus(
  planos: PlanoMensalistaComDetalhes[],
  pausaAtivaPlanoIds: Set<string> = new Set()
): StatusPlano {
  const naoCancelados = planos.filter((p) => p.status !== 'cancelado')
  if (naoCancelados.length === 0) return 'cancelado'
  if (naoCancelados.some((p) => p.data_encerramento_prevista)) return 'encerrando'
  if (naoCancelados.some((p) => pausaAtivaPlanoIds.has(p.id))) return 'pausado'
  return 'ativo'
}

function deriveSituacao(
  valorMes: number,
  recebidoMes: number
): SituacaoPagamento {
  if (valorMes <= 0) return 'quitado'
  if (recebidoMes + 0.01 >= valorMes) return 'quitado'
  if (recebidoMes > 0) return 'parcial'
  return 'pendente'
}

/** Overview grouped by responsible athlete for one competência (`YYYY-MM`). */
export async function getMensalistasOverviewAction(
  arenaId: string,
  competencia: string
): Promise<{ success: boolean; data?: MensalistasOverview; error?: string }> {
  try {
    await assertArenaResourceAccess(arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()
    const parsedArena = uuidSchema.parse(arenaId)
    const parsedComp = competenciaSchema.parse(competencia)
    const competenciaDate = `${parsedComp}-01`

    const supabase = getSupabaseAdmin()

    const { error: genError } = await supabase.rpc(
      'preparar_mensalista_competencias',
      {
        p_arena_id: parsedArena,
        p_competencia: competenciaDate,
        p_registered_by: dbUserId,
      }
    )
    if (genError) throw new Error(genError.message)

    const mesCorrenteISO = currentMonthStartISO()

    const [
      { data: planosData, error: planosError },
      { data: mensalidadesData, error: mensError },
      { data: atrasoMensData, error: atrasoError },
      { data: saldoData, error: saldoError },
      { data: pausasAtivasData, error: pausasAtivasError },
    ] = await Promise.all([
      supabase
        .from('planos_mensalista')
        .select(PLANO_SELECT)
        .eq('arena_id', parsedArena)
        .order('created_at', { ascending: true }),
      supabase
        .from('mensalista_mensalidades')
        .select('*')
        .eq('arena_id', parsedArena)
        .eq('competencia', competenciaDate),
      supabase
        .from('mensalista_mensalidades')
        .select('*')
        .eq('arena_id', parsedArena)
        .lt('competencia', mesCorrenteISO)
        .in('status', ['aberto', 'parcial']),
      supabase
        .from('mensalista_credito_saldo')
        .select('atleta_id, saldo')
        .eq('arena_id', parsedArena),
      supabase
        .from('planos_mensalista_pausas')
        .select('plano_id')
        .eq('arena_id', parsedArena)
        .eq('status', 'ativa'),
    ])

    if (planosError) throw new Error(planosError.message)
    if (mensError) throw new Error(mensError.message)
    if (atrasoError) throw new Error(atrasoError.message)
    if (saldoError) throw new Error(saldoError.message)
    if (pausasAtivasError) throw new Error(pausasAtivasError.message)

    const pausaAtivaPlanoIds = new Set(
      ((pausasAtivasData ?? []) as { plano_id: string }[]).map((p) => p.plano_id)
    )

    const planos = (planosData ?? []) as unknown as PlanoMensalistaComDetalhes[]
    const mensalidades = (mensalidadesData ?? []) as MensalidadeRow[]
    const atrasoMensalidades = (atrasoMensData ?? []) as MensalidadeRow[]

    const allMensalidadeIds = Array.from(
      new Set([
        ...mensalidades.map((m) => m.id),
        ...atrasoMensalidades.map((m) => m.id),
      ])
    )
    let cobrancas: CobrancaRow[] = []
    if (allMensalidadeIds.length > 0) {
      const { data: cobrData, error: cobrError } = await supabase
        .from('mensalista_cobrancas')
        .select('*')
        .in('mensalidade_id', allMensalidadeIds)
      if (cobrError) throw new Error(cobrError.message)
      cobrancas = (cobrData ?? []) as CobrancaRow[]
    }

    const saldoByAthlete = new Map<string, number>()
    for (const row of (saldoData ?? []) as { atleta_id: string | null; saldo: number | null }[]) {
      if (row.atleta_id) saldoByAthlete.set(row.atleta_id, Number(row.saldo ?? 0))
    }

    const mensalidadesByAthlete = new Map<string, MensalidadeRow[]>()
    for (const m of mensalidades) {
      const list = mensalidadesByAthlete.get(m.athlete_id) ?? []
      list.push(m)
      mensalidadesByAthlete.set(m.athlete_id, list)
    }
    const cobrancasByMensalidade = new Map<string, CobrancaRow[]>()
    for (const c of cobrancas) {
      const list = cobrancasByMensalidade.get(c.mensalidade_id) ?? []
      list.push(c)
      cobrancasByMensalidade.set(c.mensalidade_id, list)
    }

    const planosByAthlete = new Map<string, PlanoMensalistaComDetalhes[]>()
    for (const p of planos) {
      const list = planosByAthlete.get(p.athlete_id) ?? []
      list.push(p)
      planosByAthlete.set(p.athlete_id, list)
    }

    // Past-due (competências anteriores ao mês corrente ainda em aberto/parcial).
    const atrasoByAthlete = new Map<string, { valor: number; meses: number }>()
    for (const m of atrasoMensalidades) {
      // O restante e sempre em relacao ao valor_total da mensalidade, nunca a
      // soma de valor_devido das cobrancas: com rateio incremental essa soma
      // deixou de ser garantidamente igual ao total (participantes podem
      // entrar sem um valor pre-declarado).
      const cbs = (cobrancasByMensalidade.get(m.id) ?? []).filter((c) => c.ativo)
      const pago = cbs.reduce(
        (s, c) => s + Number(c.valor_pago) + Number(c.credito_aplicado),
        0
      )
      const restante = round2(Math.max(0, Number(m.valor_total) - pago))
      if (restante <= 0.01) continue
      const cur = atrasoByAthlete.get(m.athlete_id) ?? { valor: 0, meses: 0 }
      atrasoByAthlete.set(m.athlete_id, {
        valor: round2(cur.valor + restante),
        meses: cur.meses + 1,
      })
    }

    const resumos: MensalistaResumo[] = []
    for (const [athleteId, athletePlanos] of planosByAthlete) {
      const athleteMensalidades = mensalidadesByAthlete.get(athleteId) ?? []
      const ativas = athleteMensalidades.filter((m) => m.status !== 'cancelado')

      const valorMes = round2(
        ativas.reduce((acc, m) => acc + Number(m.valor_total), 0)
      )
      const recebidoMes = round2(
        ativas.reduce((acc, m) => {
          const cbs = (cobrancasByMensalidade.get(m.id) ?? []).filter((c) => c.ativo)
          return (
            acc +
            cbs.reduce(
              (s, c) => s + Number(c.valor_pago) + Number(c.credito_aplicado),
              0
            )
          )
        }, 0)
      )

      const primary = athletePlanos[0]
      const nome = primary.atleta?.nome_perfil ?? primary.athlete_name
      const inicio = athletePlanos
        .map((p) => p.data_inicio)
        .sort()[0]
      const encerramentos = athletePlanos
        .filter((p) => p.status !== 'cancelado' && p.data_encerramento_prevista)
        .map((p) => p.data_encerramento_prevista as string)
        .sort()
      const planoComEncerramento = athletePlanos.find(
        (p) => p.data_encerramento_prevista === encerramentos[0]
      )

      const atraso = atrasoByAthlete.get(athleteId) ?? { valor: 0, meses: 0 }

      resumos.push({
        athleteId,
        nome,
        telefone: primary.atleta?.telefone ?? null,
        statusPlano: derivePlanoStatus(athletePlanos, pausaAtivaPlanoIds),
        recorrenciasCount: athletePlanos.filter((p) => p.status !== 'cancelado').length,
        inicio,
        encerramentoPrevisto: encerramentos[0] ?? null,
        encerramentoObs: planoComEncerramento?.encerramento_observacao ?? null,
        valorMes,
        recebidoMes,
        restanteMes: round2(Math.max(0, valorMes - recebidoMes)),
        situacao: deriveSituacao(valorMes, recebidoMes),
        creditoSaldo: round2(saldoByAthlete.get(athleteId) ?? 0),
        atrasoValor: atraso.valor,
        atrasoMeses: atraso.meses,
      })
    }

    resumos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

    const hoje = new Date()
    const totais = {
      aReceber: round2(resumos.reduce((a, r) => a + r.valorMes, 0)),
      recebido: round2(resumos.reduce((a, r) => a + r.recebidoMes, 0)),
      restante: round2(resumos.reduce((a, r) => a + r.restanteMes, 0)),
      atrasoTotal: round2(resumos.reduce((a, r) => a + r.atrasoValor, 0)),
      atrasoMensalistas: resumos.filter((r) => r.atrasoValor > 0).length,
      encerrandoEmBreve: resumos.filter(
        (r) =>
          r.encerramentoPrevisto &&
          differenceInCalendarDays(parseISO(r.encerramentoPrevisto), hoje) <= 60
      ).length,
    }

    return {
      success: true,
      data: { competencia: parsedComp, resumos, totais },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao carregar mensalistas'
    return { success: false, error: message }
  }
}

/** Full detail of one responsible athlete for a competência. */
export async function getMensalistaDetailAction(
  arenaId: string,
  athleteId: string,
  competencia: string
): Promise<{ success: boolean; data?: MensalistaDetalhe; error?: string }> {
  try {
    await assertArenaResourceAccess(arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()
    const parsedArena = uuidSchema.parse(arenaId)
    const parsedAthlete = uuidSchema.parse(athleteId)
    const parsedComp = competenciaSchema.parse(competencia)
    const competenciaDate = `${parsedComp}-01`

    const supabase = getSupabaseAdmin()

    const { error: genError } = await supabase.rpc(
      'preparar_mensalista_competencias',
      {
        p_arena_id: parsedArena,
        p_competencia: competenciaDate,
        p_registered_by: dbUserId,
      }
    )
    if (genError) throw new Error(genError.message)

    const [
      { data: planosData, error: planosError },
      { data: mensalidadesData, error: mensError },
      { data: creditosData, error: creditosError },
      { data: saldoData },
      { data: arenaData },
      { data: fidelidadeData },
    ] = await Promise.all([
      supabase
        .from('planos_mensalista')
        .select(PLANO_SELECT)
        .eq('arena_id', parsedArena)
        .eq('athlete_id', parsedAthlete)
        .order('created_at', { ascending: true }),
      supabase
        .from('mensalista_mensalidades')
        .select('*')
        .eq('arena_id', parsedArena)
        .eq('athlete_id', parsedAthlete)
        .eq('competencia', competenciaDate),
      supabase
        .from('mensalista_creditos')
        .select('*')
        .eq('arena_id', parsedArena)
        .eq('atleta_id', parsedAthlete)
        .order('created_at', { ascending: false }),
      supabase
        .from('mensalista_credito_saldo')
        .select('saldo')
        .eq('arena_id', parsedArena)
        .eq('atleta_id', parsedAthlete)
        .maybeSingle(),
      supabase
        .from('arenas')
        .select('nome_moeda_virtual')
        .eq('id', parsedArena)
        .maybeSingle(),
      supabase
        .from('athlete_loyalty_balance')
        .select('balance')
        .eq('id_arena', parsedArena)
        .eq('id_atleta', parsedAthlete)
        .maybeSingle(),
    ])

    if (planosError) throw new Error(planosError.message)
    if (mensError) throw new Error(mensError.message)
    if (creditosError) throw new Error(creditosError.message)

    const planos = (planosData ?? []) as unknown as PlanoMensalistaComDetalhes[]
    if (planos.length === 0) {
      return { success: false, error: 'Mensalista não encontrado' }
    }
    const mensalidades = (mensalidadesData ?? []) as MensalidadeRow[]
    const creditosRaw = (creditosData ?? []) as CreditoRow[]

    // Crédito vinculado a uma recorrência mostra qual é ("Quadra 04 · Qua ·
    // 20:00 às 21:00"). Quase sempre é um plano deste responsável (já
    // carregado); o vínculo a um plano de outro responsável (o atleta é
    // participante do rateio de lá) é buscado à parte.
    const recorrenciaLabelByPlano = new Map<string, string>(
      planos.map((p) => [p.id, formatRecorrenciaLabel(p as unknown as RecorrenciaParaRotulo)])
    )
    const planoIdsDeFora = [
      ...new Set(
        creditosRaw
          .map((c) => c.plano_id)
          .filter((id): id is string => Boolean(id) && !recorrenciaLabelByPlano.has(id as string))
      ),
    ]
    if (planoIdsDeFora.length > 0) {
      const { data: planosDeFora, error: planosDeForaError } = await supabase
        .from('planos_mensalista')
        .select(PLANO_SELECT)
        .in('id', planoIdsDeFora)
      if (planosDeForaError) throw new Error(planosDeForaError.message)
      for (const p of (planosDeFora ?? []) as unknown as (RecorrenciaParaRotulo & { id: string })[]) {
        recorrenciaLabelByPlano.set(p.id, formatRecorrenciaLabel(p))
      }
    }
    const creditos: CreditoComRecorrencia[] = creditosRaw.map((c) => ({
      ...c,
      recorrenciaLabel: c.plano_id ? recorrenciaLabelByPlano.get(c.plano_id) ?? null : null,
    }))

    // Subcontas do crédito (geral + uma por recorrência), direto do banco: cada
    // movimento grava a sua e nenhuma fica negativa. As do responsável vão
    // para a retirada; as vinculadas a planos dele — inclusive de quem só
    // participa do rateio — viram o selo de crédito no cabeçalho da recorrência.
    const [{ data: subcontasData, error: subcontasError }, { data: deOutrosData, error: deOutrosError }] =
      await Promise.all([
        supabase
          .from('mensalista_credito_saldo_recorrencia')
          .select('plano_id, saldo')
          .eq('arena_id', parsedArena)
          .eq('atleta_id', parsedAthlete),
        supabase
          .from('mensalista_credito_saldo_recorrencia')
          .select('atleta_id, plano_id, saldo')
          .eq('arena_id', parsedArena)
          .in('plano_id', planos.map((p) => p.id))
          .neq('atleta_id', parsedAthlete)
          .gt('saldo', 0),
      ])
    if (subcontasError) throw new Error(subcontasError.message)
    if (deOutrosError) throw new Error(deOutrosError.message)

    const creditoSubcontas = montarSubcontas(subcontasData ?? [], (id) => recorrenciaLabelByPlano.get(id))

    const creditoPorRecorrencia = new Map<string, { atletaId: string; valor: number }[]>()
    for (const s of creditoSubcontas) {
      if (s.planoId) creditoPorRecorrencia.set(s.planoId, [{ atletaId: parsedAthlete, valor: s.saldo }])
    }
    const deOutros = (deOutrosData ?? []).filter(
      (s): s is { atleta_id: string; plano_id: string; saldo: number } =>
        Boolean(s.atleta_id && s.plano_id) && Number(s.saldo) >= 0.01
    )
    for (const s of deOutros) {
      const lista = creditoPorRecorrencia.get(s.plano_id) ?? []
      lista.push({ atletaId: s.atleta_id, valor: round2(Number(s.saldo)) })
      creditoPorRecorrencia.set(s.plano_id, lista)
    }
    const nomeDoAtleta = new Map<string, string>()
    if (deOutros.length > 0) {
      const { data: atletasData, error: atletasError } = await supabase
        .from('atleta')
        .select('id, nome_perfil')
        .in('id', [...new Set(deOutros.map((s) => s.atleta_id))])
      if (atletasError) throw new Error(atletasError.message)
      for (const a of atletasData ?? []) nomeDoAtleta.set(a.id, a.nome_perfil)
    }

    let cobrancas: CobrancaRow[] = []
    if (mensalidades.length > 0) {
      const { data: cobrData, error: cobrError } = await supabase
        .from('mensalista_cobrancas')
        .select('*')
        .in(
          'mensalidade_id',
          mensalidades.map((m) => m.id)
        )
        .order('created_at', { ascending: true })
      if (cobrError) throw new Error(cobrError.message)
      cobrancas = (cobrData ?? []) as CobrancaRow[]
    }

    let creditoGeradoPorCobranca = new Map<string, number>()
    if (cobrancas.length > 0) {
      const { data: lancamentosData, error: lancamentosError } = await supabase
        .from('mensalista_creditos')
        .select('cobranca_id, valor')
        .eq('arena_id', parsedArena)
        .eq('tipo', 'lancamento')
        .in(
          'cobranca_id',
          cobrancas.map((c) => c.id)
        )
      if (lancamentosError) throw new Error(lancamentosError.message)
      creditoGeradoPorCobranca = somarCreditoGerado(lancamentosData ?? [])
    }

    const { data: pagamentosData, error: pagError } = await supabase
      .from('mensalista_pagamentos')
      .select(
        '*, cobranca:mensalista_cobrancas!inner(nome, mensalidade:mensalista_mensalidades!inner(competencia, athlete_id))'
      )
      .eq('arena_id', parsedArena)
      .eq('cobranca.mensalidade.athlete_id', parsedAthlete)
      .order('created_at', { ascending: false })
      .limit(300)
    if (pagError) throw new Error(pagError.message)

    type PagamentoWithContext = PagamentoRow & {
      cobranca: {
        nome: string
        mensalidade: { competencia: string; athlete_id: string } | null
      } | null
    }
    const historicoPagamentos: PagamentoComContexto[] = (
      (pagamentosData ?? []) as unknown as PagamentoWithContext[]
    ).map((row) => ({
      ...row,
      cobrancaNome: row.cobranca?.nome ?? '—',
      competencia: row.cobranca?.mensalidade?.competencia ?? '',
    }))

    const cobrancasByMensalidade = new Map<string, CobrancaRow[]>()
    for (const c of cobrancas) {
      const list = cobrancasByMensalidade.get(c.mensalidade_id) ?? []
      list.push(c)
      cobrancasByMensalidade.set(c.mensalidade_id, list)
    }
    const mensalidadeByPlano = new Map<string, MensalidadeRow>()
    for (const m of mensalidades) mensalidadeByPlano.set(m.plano_id, m)

    // Past-due months (before the current calendar month, other than the one
    // being viewed) still open/partial for this responsible.
    const mesCorrenteISO = currentMonthStartISO()
    const { data: atrasoMensData, error: atrasoErr } = await supabase
      .from('mensalista_mensalidades')
      .select('*')
      .eq('arena_id', parsedArena)
      .eq('athlete_id', parsedAthlete)
      .lt('competencia', mesCorrenteISO)
      .neq('competencia', competenciaDate)
      .in('status', ['aberto', 'parcial'])
      .order('competencia', { ascending: true })
    if (atrasoErr) throw new Error(atrasoErr.message)

    const atrasoMensalidades = (atrasoMensData ?? []) as MensalidadeRow[]
    let atrasos: AtrasoCompetencia[] = []
    if (atrasoMensalidades.length > 0) {
      const { data: atrasoCobrData, error: atrasoCobrErr } = await supabase
        .from('mensalista_cobrancas')
        .select('*')
        .in(
          'mensalidade_id',
          atrasoMensalidades.map((m) => m.id)
        )
        .order('created_at', { ascending: true })
      if (atrasoCobrErr) throw new Error(atrasoCobrErr.message)

      const atrasoCobrByMens = new Map<string, CobrancaRow[]>()
      for (const c of (atrasoCobrData ?? []) as CobrancaRow[]) {
        const list = atrasoCobrByMens.get(c.mensalidade_id) ?? []
        list.push(c)
        atrasoCobrByMens.set(c.mensalidade_id, list)
      }
      const planoById = new Map(planos.map((p) => [p.id, p]))

      atrasos = atrasoMensalidades
        .map((m) => {
          // Mesmo criterio do resumo: devido/restante em relacao ao
          // valor_total da mensalidade, nao a soma de valor_devido das
          // cobrancas (nao mais garantidamente igual ao total).
          const cbs = (atrasoCobrByMens.get(m.id) ?? []).filter((c) => c.ativo)
          const valorDevido = round2(Number(m.valor_total))
          const valorPago = round2(
            cbs.reduce(
              (s, c) => s + Number(c.valor_pago) + Number(c.credito_aplicado),
              0
            )
          )
          const plano = planoById.get(m.plano_id)
          return {
            competencia: m.competencia.slice(0, 7),
            mensalidadeId: m.id,
            planoId: m.plano_id,
            quadra:
              (plano?.court as { name?: string } | null)?.name ?? null,
            valorDevido,
            valorPago,
            restante: round2(Math.max(0, valorDevido - valorPago)),
            rateio: m.rateio,
            cobrancas: cbs,
          } satisfies AtrasoCompetencia
        })
        .filter((a) => a.restante > 0.01)
    }

    const { data: reajustesData, error: reajustesErr } = await supabase
      .from('planos_mensalista_reajustes')
      .select('*')
      .eq('arena_id', parsedArena)
      .in('plano_id', planos.map((p) => p.id))
      .order('created_at', { ascending: false })
    if (reajustesErr) throw new Error(reajustesErr.message)
    const reajustesByPlano = new Map<string, ReajusteRow[]>()
    for (const r of (reajustesData ?? []) as unknown as ReajusteRow[]) {
      const list = reajustesByPlano.get(r.plano_id) ?? []
      list.push(r)
      reajustesByPlano.set(r.plano_id, list)
    }

    const { data: pausasData, error: pausasErr } = await supabase
      .from('planos_mensalista_pausas')
      .select('*')
      .eq('arena_id', parsedArena)
      .in('plano_id', planos.map((p) => p.id))
      .order('created_at', { ascending: false })
    if (pausasErr) throw new Error(pausasErr.message)
    const pausasByPlano = new Map<string, PausaRow[]>()
    for (const pa of (pausasData ?? []) as unknown as PausaRow[]) {
      const list = pausasByPlano.get(pa.plano_id) ?? []
      list.push(pa)
      pausasByPlano.set(pa.plano_id, list)
    }
    const pausaAtivaDetailPlanoIds = new Set(
      ((pausasData ?? []) as unknown as PausaRow[])
        .filter((pa) => pa.status === 'ativa')
        .map((pa) => pa.plano_id)
    )

    // Convidados vinculados às reservas do plano na criação: sugestão de
    // participantes do rateio enquanto ele ainda não foi configurado.
    const { data: guestsData, error: guestsErr } = await supabase
      .from('booking_participants')
      .select(
        'atleta_id, atleta:atleta_id(nome_perfil), booking:bookings!inner(plano_mensalista_id)'
      )
      .eq('funcao', 'convidado')
      .in(
        'booking.plano_mensalista_id',
        planos.map((p) => p.id)
      )
    if (guestsErr) throw new Error(guestsErr.message)

    type GuestRow = {
      atleta_id: string
      atleta: { nome_perfil: string } | null
      booking: { plano_mensalista_id: string | null } | null
    }
    const participantesSugeridosByPlano = new Map<
      string,
      { id: string; nome: string }[]
    >()
    for (const row of (guestsData ?? []) as unknown as GuestRow[]) {
      const planoId = row.booking?.plano_mensalista_id
      if (!planoId || !row.atleta?.nome_perfil) continue
      const list = participantesSugeridosByPlano.get(planoId) ?? []
      if (!list.some((p) => p.id === row.atleta_id)) {
        list.push({ id: row.atleta_id, nome: row.atleta.nome_perfil })
      }
      participantesSugeridosByPlano.set(planoId, list)
    }

    const recorrencias: RecorrenciaResumo[] = planos.map((plano) => {
      const mensalidade = mensalidadeByPlano.get(plano.id) ?? null
      const cobrancasDoMes = mensalidade
        ? cobrancasByMensalidade.get(mensalidade.id) ?? []
        : []
      return {
        plano,
        mensalidade,
        cobrancas: cobrancasDoMes,
        creditoGeradoPorCobranca: Object.fromEntries(
          cobrancasDoMes.flatMap((c) => {
            const gerado = creditoGeradoPorCobranca.get(c.id)
            return gerado ? [[c.id, gerado]] : []
          })
        ),
        reajustes: reajustesByPlano.get(plano.id) ?? [],
        pausas: pausasByPlano.get(plano.id) ?? [],
        participantesSugeridos: participantesSugeridosByPlano.get(plano.id) ?? [],
        // O responsável primeiro; depois quem participa, pelo nome.
        creditoVinculado: (creditoPorRecorrencia.get(plano.id) ?? [])
          .map(({ atletaId, valor }) => ({
            atletaId,
            nome:
              atletaId === parsedAthlete
                ? plano.atleta?.nome_perfil ?? plano.athlete_name
                : nomeDoAtleta.get(atletaId) ?? 'Participante',
            valor: round2(valor),
          }))
          .sort(
            (a, b) =>
              Number(a.atletaId !== parsedAthlete) - Number(b.atletaId !== parsedAthlete) ||
              a.nome.localeCompare(b.nome, 'pt-BR')
          ),
      }
    })

    const ativas = mensalidades.filter((m) => m.status !== 'cancelado')
    const valorMes = round2(
      ativas.reduce((acc, m) => acc + Number(m.valor_total), 0)
    )
    const recebidoMes = round2(
      ativas.reduce((acc, m) => {
        const cbs = (cobrancasByMensalidade.get(m.id) ?? []).filter((c) => c.ativo)
        return (
          acc +
          cbs.reduce(
            (s, c) => s + Number(c.valor_pago) + Number(c.credito_aplicado),
            0
          )
        )
      }, 0)
    )

    const primary = planos[0]
    const encerramentos = planos
      .filter((p) => p.status !== 'cancelado' && p.data_encerramento_prevista)
      .map((p) => p.data_encerramento_prevista as string)
      .sort()
    const creditoSaldo = round2(
      Number((saldoData as { saldo: number | null } | null)?.saldo ?? 0)
    )
    const fidelidade = {
      moeda:
        ((arenaData as { nome_moeda_virtual: string | null } | null)
          ?.nome_moeda_virtual ?? null) || null,
      saldo: round2(
        Number(
          (fidelidadeData as { balance: number | null } | null)?.balance ?? 0
        )
      ),
    }

    const resumo: MensalistaResumo = {
      athleteId: parsedAthlete,
      nome: primary.atleta?.nome_perfil ?? primary.athlete_name,
      telefone: primary.atleta?.telefone ?? null,
      statusPlano: derivePlanoStatus(planos, pausaAtivaDetailPlanoIds),
      recorrenciasCount: planos.filter((p) => p.status !== 'cancelado').length,
      inicio: planos.map((p) => p.data_inicio).sort()[0],
      encerramentoPrevisto: encerramentos[0] ?? null,
      encerramentoObs:
        planos.find((p) => p.data_encerramento_prevista === encerramentos[0])
          ?.encerramento_observacao ?? null,
      valorMes,
      recebidoMes,
      restanteMes: round2(Math.max(0, valorMes - recebidoMes)),
      situacao: deriveSituacao(valorMes, recebidoMes),
      creditoSaldo,
      atrasoValor: round2(atrasos.reduce((s, a) => s + a.restante, 0)),
      atrasoMeses: atrasos.length,
    }

    const { data: historicoCompetencias, error: historicoError } = await supabase.rpc('mensalista_historico_competencias', {
      p_arena_id: parsedArena, p_athlete_id: parsedAthlete,
    })
    if (historicoError) throw new Error(historicoError.message)

    return {
      success: true,
      data: {
        competencia: parsedComp,
        resumo,
        recorrencias,
        atrasos,
        historicoPagamentos,
        historicoCompetencias: (historicoCompetencias ?? []) as unknown as HistoricoCompetencia[],
        creditos,
        creditoSaldo,
        creditoSubcontas,
        fidelidade,
      },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao carregar mensalista'
    return { success: false, error: message }
  }
}

export async function configureRateioAction(
  input: unknown
): Promise<{ success: boolean; data?: { cobrancas: CobrancaRow[] }; error?: string }> {
  try {
    const parsed = configureRateioSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const supabase = getSupabaseAdmin()
    const { error } = await supabase.rpc('configure_mensalista_rateio_atomic', {
      p_arena_id: parsed.arenaId,
      p_mensalidade_id: parsed.mensalidadeId,
      p_rateio: parsed.rateio,
      p_participantes: parsed.participantes,
      p_registered_by: dbUserId,
    })
    if (error) throw new Error(error.message)

    // Participantes podem entrar 1 a 1 ao longo do mes (rateio incremental):
    // devolve a lista atualizada para a UI seguir trabalhando sem precisar
    // de um refresh de pagina inteiro a cada adicao.
    const { data: cobrancas, error: cobrancasErr } = await supabase
      .from('mensalista_cobrancas')
      .select('*')
      .eq('mensalidade_id', parsed.mensalidadeId)
      .order('created_at', { ascending: true })
    if (cobrancasErr) throw new Error(cobrancasErr.message)

    revalidateMensalistaPaths(parsed.arenaId)
    return { success: true, data: { cobrancas: (cobrancas ?? []) as CobrancaRow[] } }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao configurar rateio'
    return { success: false, error: message }
  }
}

export interface RemoverParticipanteRateioResult {
  valorRevertido: number
  creditoRevertido: number
  status: string
  cobrancas: CobrancaRow[]
}

/** Tira um participante do rateio revertendo tudo o que havia sido lançado
 *  para ele: dinheiro (some do caixa da arena) e crédito (consumido ou
 *  excedente lançado). Bloqueado quando a mensalidade já está quitada. */
export async function removerParticipanteRateioAction(
  input: unknown
): Promise<{ success: boolean; data?: RemoverParticipanteRateioResult; error?: string }> {
  try {
    const parsed = removerParticipanteRateioSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { data, error } = await getSupabaseAdmin().rpc(
      'remove_mensalista_rateio_participante_atomic',
      {
        p_arena_id: parsed.arenaId,
        p_cobranca_id: parsed.cobrancaId,
        p_registered_by: dbUserId,
      }
    )
    if (error) throw new Error(error.message)

    const row = (data ?? {}) as Record<string, unknown>
    revalidateMensalistaPaths(parsed.arenaId)
    return {
      success: true,
      data: {
        valorRevertido: Number(row.valor_revertido ?? 0),
        creditoRevertido: Number(row.credito_revertido ?? 0),
        status: String(row.status ?? ''),
        cobrancas: (row.cobrancas as CobrancaRow[] | undefined) ?? [],
      },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao remover participante do rateio'
    return { success: false, error: message }
  }
}

export interface RegistrarPagamentoResult {
  excedente: number
  creditoExcedenteLancado: boolean
  status: string
  creditoSaldo: number | null
}

export async function registrarPagamentoAction(
  input: unknown
): Promise<{ success: boolean; data?: RegistrarPagamentoResult; error?: string }> {
  try {
    const parsed = registrarPagamentoSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { data, error } = await getSupabaseAdmin().rpc(
      'register_mensalista_payment_atomic',
      {
        p_operation_id: parsed.operationId,
        p_arena_id: parsed.arenaId,
        p_cobranca_id: parsed.cobrancaId,
        p_valor: parsed.valor,
        p_credito_aplicado: parsed.creditoAplicado,
        p_data: parsed.data,
        p_modo_pagamento_id: parsed.modoPagamentoId,
        p_observacao: parsed.observacao,
        p_registered_by: dbUserId,
        p_lancar_excedente_credito: parsed.lancarExcedenteCredito,
      }
    )
    if (error) throw new Error(error.message)

    const row = (data ?? {}) as Record<string, unknown>
    revalidateMensalistaPaths(parsed.arenaId)
    return {
      success: true,
      data: {
        excedente: Number(row.excedente ?? 0),
        creditoExcedenteLancado: Boolean(row.credito_excedente_lancado ?? false),
        status: String(row.status ?? ''),
        creditoSaldo:
          row.credito_saldo == null ? null : Number(row.credito_saldo),
      },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao registrar pagamento'
    return { success: false, error: message }
  }
}

export async function lancarCreditoAction(
  input: unknown
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = lancarCreditoSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { error } = await getSupabaseAdmin().rpc(
      'launch_mensalista_credit_atomic',
      {
        p_operation_id: parsed.operationId,
        p_arena_id: parsed.arenaId,
        p_atleta_id: parsed.atletaId,
        p_valor: parsed.valor,
        p_descricao: parsed.descricao,
        p_registered_by: dbUserId,
        // Omitido (undefined) = sem vínculo: o RPC usa o DEFAULT NULL.
        p_plano_id: parsed.planoId ?? undefined,
      }
    )
    if (error) throw new Error(error.message)

    revalidateMensalistaPaths(parsed.arenaId)
    return { success: true }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao lançar crédito'
    return { success: false, error: message }
  }
}

export async function retirarCreditoAction(
  input: unknown
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = retirarCreditoSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { error } = await getSupabaseAdmin().rpc(
      'withdraw_mensalista_credit_atomic',
      {
        p_operation_id: parsed.operationId,
        p_arena_id: parsed.arenaId,
        p_atleta_id: parsed.atletaId,
        p_valor: parsed.valor,
        p_descricao: parsed.descricao,
        p_registered_by: dbUserId,
        // Omitido (undefined) = subconta geral: o RPC usa o DEFAULT NULL.
        p_plano_id: parsed.planoId ?? undefined,
      }
    )
    if (error) throw new Error(error.message)

    revalidateMensalistaPaths(parsed.arenaId)
    return { success: true }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao retirar crédito'
    return { success: false, error: message }
  }
}

export async function setEncerramentoAction(
  input: unknown
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = setEncerramentoSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { error } = await getSupabaseAdmin().rpc(
      'set_mensalista_termination_atomic',
      {
        p_arena_id: parsed.arenaId,
        p_plan_id: parsed.planoId,
        p_data_prevista: parsed.dataPrevista,
        p_observacao: parsed.observacao,
        p_registered_by: dbUserId,
      }
    )
    if (error) throw new Error(error.message)

    revalidateMensalistaPaths(parsed.arenaId)
    return { success: true }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao registrar encerramento'
    return { success: false, error: message }
  }
}

export interface ReajustarValorResult {
  /** Escopo efetivamente aplicado, para a tela poder narrar o que aconteceu. */
  escopo: string
  competenciaVigencia: string
  valorAnterior: number
  valorNovo: number
  mensalidadesAtualizadas: number
  ignoradasRateio: number
  ignoradasPagamento: number
  idempotent: boolean
  /** Quanto de crédito o gestor pediu para abater (0 se não pediu). */
  creditoSolicitado: number
  /** Quanto efetivamente foi abatido da cobrança do mês âncora. */
  creditoAplicado: number
  /** Por que `creditoAplicado` ficou abaixo do solicitado (ou zero), quando houver. */
  creditoNaoAplicadoMotivo: string | null
}

/**
 * Abate crédito do atleta na cobrança do mês âncora do reajuste, reaproveitando
 * `register_mensalista_payment_atomic` (mesma RPC do "Registrar pagamento") com
 * `p_valor = 0`. Roda DEPOIS do reajuste já ter atualizado `valor_devido` — nunca
 * antes, porque uma cobrança com `credito_aplicado > 0` é pulada pelo próprio
 * reajuste. Nunca lança exceção: o reajuste já foi persistido, então uma falha
 * aqui só é reportada como aviso, não como erro da operação toda.
 */
async function abaterCreditoDoReajuste(args: {
  arenaId: string
  planoId: string
  competencia: string
  creditoSolicitado: number
  creditoOperationId: string
  observacao: string | null
  registeredBy: string
}): Promise<{ aplicado: number; motivo: string | null }> {
  const admin = getSupabaseAdmin()
  try {
    const { data: mensalidade, error: mensError } = await admin
      .from('mensalista_mensalidades')
      .select('id, rateio, status')
      .eq('arena_id', args.arenaId)
      .eq('plano_id', args.planoId)
      .eq('competencia', args.competencia)
      .maybeSingle()
    if (mensError) throw new Error(mensError.message)
    if (!mensalidade) {
      return { aplicado: 0, motivo: 'Mensalidade do mês não encontrada' }
    }
    if (mensalidade.rateio) {
      return { aplicado: 0, motivo: 'Mês com rateio ativo — aplique o crédito pela fatia do participante' }
    }
    if (mensalidade.status === 'quitado' || mensalidade.status === 'cancelado') {
      return { aplicado: 0, motivo: 'Mês já quitado ou cancelado — não há valor a abater' }
    }

    const { data: cobrancasAtivas, error: cobrError } = await admin
      .from('mensalista_cobrancas')
      .select('id, valor_devido, valor_pago, credito_aplicado, atleta_id')
      .eq('mensalidade_id', mensalidade.id)
      .eq('ativo', true)
    if (cobrError) throw new Error(cobrError.message)
    if (!cobrancasAtivas || cobrancasAtivas.length !== 1) {
      return { aplicado: 0, motivo: 'Cobrança do mês dividida ou não encontrada' }
    }
    const cobranca = cobrancasAtivas[0]
    if (!cobranca.atleta_id) {
      return { aplicado: 0, motivo: 'Cobrança sem atleta vinculado' }
    }

    const restante = round2(
      Number(cobranca.valor_devido) - Number(cobranca.valor_pago) - Number(cobranca.credito_aplicado)
    )
    if (restante <= 0) {
      return {
        aplicado: 0,
        motivo: 'Cobrança do mês já está em R$ 0,00 com este reajuste — não há valor a abater',
      }
    }

    const { data: saldoRow } = await admin
      .from('mensalista_credito_saldo')
      .select('saldo')
      .eq('arena_id', args.arenaId)
      .eq('atleta_id', cobranca.atleta_id)
      .maybeSingle()
    const saldoAtleta = Number(saldoRow?.saldo ?? 0)

    const aplicavel = clampCreditoAbatimento(args.creditoSolicitado, restante, saldoAtleta)
    if (aplicavel <= 0) {
      return { aplicado: 0, motivo: 'Saldo de crédito insuficiente' }
    }

    const { error: pagError } = await admin.rpc('register_mensalista_payment_atomic', {
      p_operation_id: args.creditoOperationId,
      p_arena_id: args.arenaId,
      p_cobranca_id: cobranca.id,
      p_valor: 0,
      p_credito_aplicado: aplicavel,
      p_data: todayISO(),
      p_modo_pagamento_id: null,
      p_observacao: args.observacao ?? 'Crédito aplicado durante reajuste de valor',
      p_registered_by: args.registeredBy,
    })
    if (pagError) throw new Error(pagError.message)

    return { aplicado: aplicavel, motivo: aplicavel < args.creditoSolicitado ? 'Só parte do crédito pedido coube na cobrança' : null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao aplicar o crédito'
    return { aplicado: 0, motivo: message }
  }
}

export async function reajustarValorPlanoAction(
  input: unknown
): Promise<{ success: boolean; data?: ReajustarValorResult; error?: string }> {
  try {
    const parsed = reajustarValorSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { data, error } = await getSupabaseAdmin().rpc(
      'reajustar_plano_mensalista_atomic',
      {
        p_operation_id: parsed.operationId,
        p_arena_id: parsed.arenaId,
        p_plano_id: parsed.planoId,
        p_novo_valor: parsed.novoValor,
        p_escopo: parsed.escopo,
        p_competencia: parsed.competencia,
        p_observacao: parsed.observacao,
        p_registered_by: dbUserId,
      }
    )
    if (error) throw new Error(error.message)

    const row = (data ?? {}) as Record<string, unknown>

    let creditoAplicado = 0
    let creditoNaoAplicadoMotivo: string | null = null
    if (parsed.creditoAplicado > 0 && parsed.creditoOperationId) {
      const resultado = await abaterCreditoDoReajuste({
        arenaId: parsed.arenaId,
        planoId: parsed.planoId,
        competencia: parsed.competencia,
        creditoSolicitado: parsed.creditoAplicado,
        creditoOperationId: parsed.creditoOperationId,
        observacao: parsed.observacao,
        registeredBy: dbUserId,
      })
      creditoAplicado = resultado.aplicado
      creditoNaoAplicadoMotivo = resultado.motivo
    }

    revalidateMensalistaPaths(parsed.arenaId)
    return {
      success: true,
      data: {
        escopo: String(row.escopo ?? parsed.escopo),
        competenciaVigencia: String(row.competencia_vigencia ?? ''),
        valorAnterior: Number(row.valor_anterior ?? 0),
        valorNovo: Number(row.valor_novo ?? parsed.novoValor),
        mensalidadesAtualizadas: Number(row.mensalidades_atualizadas ?? 0),
        ignoradasRateio: Number(row.mensalidades_com_rateio_ignoradas ?? 0),
        ignoradasPagamento: Number(row.mensalidades_com_pagamento_ignoradas ?? 0),
        idempotent: Boolean(row.idempotent ?? false),
        creditoSolicitado: parsed.creditoAplicado,
        creditoAplicado,
        creditoNaoAplicadoMotivo,
      },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao reajustar o valor do plano'
    return { success: false, error: message }
  }
}

export interface PausarPlanoResult {
  pausaId: string
  pausaInicio: string
  pausaFim: string
  mensalidadesAjustadas: number
  ignoradasRateio: number
  ignoradasPagamento: number
  bookingsLiberados: number
  idempotent: boolean
}

export async function pausarPlanoMensalistaAction(
  input: unknown
): Promise<{ success: boolean; data?: PausarPlanoResult; error?: string }> {
  try {
    const parsed = pausarPlanoSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { data, error } = await getSupabaseAdmin().rpc(
      'pausar_plano_mensalista_atomic',
      {
        p_operation_id: parsed.operationId,
        p_arena_id: parsed.arenaId,
        p_plano_id: parsed.planoId,
        p_pausa_inicio: parsed.pausaInicio,
        p_pausa_fim: parsed.pausaFim,
        p_cobranca_modo: parsed.cobrancaModo,
        p_bookings_acao: parsed.bookingsAcao,
        p_observacao: parsed.observacao,
        p_registered_by: dbUserId,
      }
    )
    if (error) throw new Error(error.message)

    const row = (data ?? {}) as Record<string, unknown>
    revalidateMensalistaPaths(parsed.arenaId)
    return {
      success: true,
      data: {
        pausaId: String(row.pausa_id ?? parsed.operationId),
        pausaInicio: String(row.pausa_inicio ?? parsed.pausaInicio),
        pausaFim: String(row.pausa_fim ?? parsed.pausaFim),
        mensalidadesAjustadas: Number(row.mensalidades_ajustadas ?? 0),
        ignoradasRateio: Number(row.mensalidades_com_rateio_ignoradas ?? 0),
        ignoradasPagamento: Number(row.mensalidades_com_pagamento_ignoradas ?? 0),
        bookingsLiberados: Number(row.bookings_liberados ?? 0),
        idempotent: Boolean(row.idempotent ?? false),
      },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao pausar o plano'
    return { success: false, error: message }
  }
}

export async function removerPausaMensalistaAction(
  input: unknown
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = removerPausaSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { error } = await getSupabaseAdmin().rpc(
      'remover_pausa_mensalista_atomic',
      {
        p_arena_id: parsed.arenaId,
        p_plano_id: parsed.planoId,
        p_pausa_id: parsed.pausaId,
        p_registered_by: dbUserId,
      }
    )
    if (error) throw new Error(error.message)

    revalidateMensalistaPaths(parsed.arenaId)
    return { success: true }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao remover a pausa'
    return { success: false, error: message }
  }
}

/**
 * Prévia do "Ajustar mensalidades do mês": cada recorrência ativa com os jogos
 * do mês anterior e deste, o valor atual e o sugerido. Materializa a
 * competência antes (como a tela de Mensalistas já faz ao abrir um mês), para
 * o gestor poder preparar o mês seguinte antes da virada.
 */
export async function getReajusteMesPreviewAction(
  arenaId: string,
  competencia: string
): Promise<{ success: boolean; data?: ReajusteMesPreview; error?: string }> {
  try {
    await assertArenaResourceAccess(arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()
    const parsedArena = uuidSchema.parse(arenaId)
    const parsedComp = competenciaSchema.parse(competencia)
    const competenciaDate = `${parsedComp}-01`
    const supabase = getSupabaseAdmin()

    const { error: genError } = await supabase.rpc('preparar_mensalista_competencias', {
      p_arena_id: parsedArena,
      p_competencia: competenciaDate,
      p_registered_by: dbUserId,
    })
    if (genError) throw new Error(genError.message)

    const { data, error } = await supabase.rpc('mensalista_reajuste_mes_preview_v2', {
      p_arena_id: parsedArena,
      p_competencia: competenciaDate,
    })
    if (error) throw new Error(error.message)

    type PreviewRow = Database['public']['Functions']['mensalista_reajuste_mes_preview']['Returns'][number] & {
      calendario?: { revisao: number; revisado_em: string | null; agenda_status: 'pendente' | 'preparada' | 'conflito'; agenda_erro: string | null; cobranca_erro?: string | null } | null
    }
    const rows = (Array.isArray(data) ? data : []) as unknown as PreviewRow[]
    const linhas: ReajusteMesLinha[] = rows.map((row) => ({
      calendario: row.calendario ? {
        revisao: row.calendario.revisao,
        revisadoEm: row.calendario.revisado_em,
        agendaStatus: row.calendario.agenda_status,
        agendaErro: row.calendario.agenda_erro,
        cobrancaErro: row.calendario.cobranca_erro,
      } : undefined,
      planoId: row.plano_id,
      athleteId: row.athlete_id,
      atleta: row.athlete_name,
      recorrencia: formatRecorrenciaLabel({
        dia_semana: row.dia_semana,
        horario_inicio: row.horario_inicio,
        horario_fim: row.horario_fim,
        court: { name: row.court_name },
      }),
      porBlocos: row.por_blocos,
      valorMensal: Number(row.valor_mensal),
      sessoesPorMes: row.sessoes_por_mes,
      valorPorJogo: row.valor_por_jogo == null ? null : Number(row.valor_por_jogo),
      jogosAnterior: row.jogos_anterior,
      valorAnterior: row.valor_anterior == null ? null : Number(row.valor_anterior),
      jogos: row.jogos,
      jogosEmPausa: row.jogos_em_pausa,
      jogosLiquidos: row.jogos_liquidos,
      estreia: row.estreia,
      encerra: row.encerra,
      mensalidadeId: row.mensalidade_id,
      mensalidadeStatus: row.mensalidade_status,
      rateio: row.rateio,
      valorAtual: Number(row.valor_atual),
      valorPago: Number(row.valor_pago),
      valorSugerido: row.valor_sugerido == null ? null : Number(row.valor_sugerido),
    }))

    return { success: true, data: { competencia: parsedComp, linhas } }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao carregar as mensalidades do mês'
    return { success: false, error: message }
  }
}

/**
 * Aplica o que o gestor confirmou no "Ajustar mensalidades do mês": ajusta a
 * cobrança e completa as reservas daquela competência (o contrato não muda). O `operationId`
 * vem do cliente: reenviar o mesmo lote não reaplica nada.
 */
export async function aplicarReajusteMesLoteAction(
  input: unknown
): Promise<{ success: boolean; data?: ReajusteMesLoteResultado; error?: string }> {
  try {
    const parsed = reajusteMesLoteSchema.parse(input)
    await assertArenaResourceAccess(parsed.arenaId, 'bookings.recurring')
    const { dbUserId } = await requireAuthenticatedDbUser()

    const { data, error } = await getSupabaseAdmin().rpc(
      'reajustar_mensalidades_mes_lote_atomic',
      {
        p_operation_id: parsed.operationId,
        p_arena_id: parsed.arenaId,
        p_competencia: `${parsed.competencia}-01`,
        p_itens: parsed.itens.map((item) => ({
          plano_id: item.planoId,
          novo_valor: item.novoValor,
          valor_esperado: item.valorEsperado,
          revisao_esperada: item.revisaoEsperada,
        })),
        p_observacao: parsed.observacao,
        p_registered_by: dbUserId,
      }
    )
    if (error) throw new Error(error.message)

    const row = (data ?? {}) as Record<string, unknown>
    const itens = (Array.isArray(row.itens) ? row.itens : []) as Record<string, unknown>[]
    revalidateMensalistaPaths(parsed.arenaId)
    revalidatePath(`/dashboard/arenas/${parsed.arenaId}`)
    revalidatePath(`/dashboard/arenas/${parsed.arenaId}/courts`)
    return {
      success: true,
      data: {
        loteId: String(row.lote_id ?? parsed.operationId),
        competencia: String(row.competencia ?? parsed.competencia),
        aplicados: Number(row.aplicados ?? 0),
        ignorados: Number(row.ignorados ?? 0),
        impacto: Number(row.impacto ?? 0),
        itens: itens.map((item) => ({
          planoId: String(item.plano_id),
          status: String(item.status) as ReajusteMesItemStatus,
          valorAnterior: item.valor_anterior == null ? null : Number(item.valor_anterior),
          valorNovo: item.valor_novo == null ? null : Number(item.valor_novo),
          reservasCriadas: Number(item.reservas_criadas ?? 0),
        })),
        idempotent: Boolean(row.idempotent ?? false),
      },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao ajustar as mensalidades do mês'
    return { success: false, error: message }
  }
}
