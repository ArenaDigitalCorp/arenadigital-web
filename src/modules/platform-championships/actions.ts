"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { assertPlatformSuperAdminAccess } from "@/lib/server-auth"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import {
  PLATFORM_CHAMPIONSHIPS_PAGE_SIZE,
  platformBlockSchema,
  platformDetailSchema,
  platformErrorMessage,
  platformFiltersSchema,
  platformListSchema,
  platformNoteSchema,
  platformTicketFeeSchema,
  ticketFeeInputSchema,
  type PlatformActionResult,
  type PlatformChampionshipDetail,
  type PlatformChampionshipList,
  type PlatformFilters,
  type PlatformTicketFee,
  type PlatformTicketFeeResult,
} from "./model"

const ERROR_FEE_INPUT = "Informe uma taxa entre 0% e 100% ou um valor fixo de até R$ 1.000,00 por ingresso."

function revalidateChampionship(championshipId: string, arenaId: string | null) {
  revalidatePath("/admin/campeonatos")
  revalidatePath(`/admin/campeonatos/${championshipId}`)
  revalidatePath("/eventos")
  revalidatePath(`/eventos/${championshipId}`)
  if (arenaId) {
    revalidatePath(`/dashboard/campeonatos/${arenaId}`)
    revalidatePath(`/dashboard/campeonatos/${arenaId}/${championshipId}`)
  }
}

export async function listPlatformChampionships(filters: PlatformFilters): Promise<PlatformChampionshipList> {
  await assertPlatformSuperAdminAccess()
  const parsed = platformFiltersSchema.parse(filters)
  const client = await createSupabaseServerClient()
  const { data, error } = await client.rpc("platform_list_championships", {
    p_search: parsed.search || undefined,
    p_arena_id: parsed.arenaId,
    p_status: parsed.status,
    p_only_blocked: parsed.onlyBlocked,
    p_limit: PLATFORM_CHAMPIONSHIPS_PAGE_SIZE,
    p_offset: (parsed.page - 1) * PLATFORM_CHAMPIONSHIPS_PAGE_SIZE,
  })
  if (error || !data) throw new Error("Não foi possível carregar os campeonatos.")
  return platformListSchema.parse(data)
}

export async function getPlatformChampionship(championshipId: string): Promise<PlatformChampionshipDetail | null> {
  await assertPlatformSuperAdminAccess()
  const id = z.string().uuid().safeParse(championshipId)
  if (!id.success) return null
  const client = await createSupabaseServerClient()
  const { data, error } = await client.rpc("platform_get_championship", { p_championship_id: id.data })
  if (error?.code === "P0002") return null
  if (error || !data) throw new Error("Não foi possível carregar o campeonato.")
  return platformDetailSchema.parse(data)
}

export async function setChampionshipBlock(
  championshipId: string,
  action: string,
  reason: string,
): Promise<PlatformActionResult> {
  await assertPlatformSuperAdminAccess()
  const parsed = platformBlockSchema.safeParse({ championshipId, action, reason })
  if (!parsed.success) return { ok: false, message: "Informe o motivo do bloqueio com 5 a 500 caracteres." }
  const client = await createSupabaseServerClient()
  const { data, error } = await client.rpc("platform_set_championship_block", {
    p_championship_id: parsed.data.championshipId,
    p_action: parsed.data.action,
    p_reason: parsed.data.action === "block" ? parsed.data.reason : undefined,
  })
  if (error) return { ok: false, message: platformErrorMessage(error) }
  const detail = platformDetailSchema.safeParse(data)
  revalidateChampionship(parsed.data.championshipId, detail.success ? detail.data.arena.id : null)
  return {
    ok: true,
    message:
      parsed.data.action === "block"
        ? "Publicação bloqueada; a página pública saiu do ar."
        : "Bloqueio removido; a página pública volta ao ar.",
  }
}

export async function addChampionshipNote(championshipId: string, body: string): Promise<PlatformActionResult> {
  await assertPlatformSuperAdminAccess()
  const parsed = platformNoteSchema.safeParse({ championshipId, body })
  if (!parsed.success) return { ok: false, message: "A ocorrência deve ter de 3 a 1000 caracteres." }
  const client = await createSupabaseServerClient()
  const { error } = await client.rpc("platform_add_championship_note", {
    p_championship_id: parsed.data.championshipId,
    p_body: parsed.data.body,
  })
  if (error) return { ok: false, message: platformErrorMessage(error) }
  revalidatePath(`/admin/campeonatos/${parsed.data.championshipId}`)
  return { ok: true, message: "Ocorrência registrada." }
}

export async function getPlatformTicketFee(): Promise<PlatformTicketFee | null> {
  await assertPlatformSuperAdminAccess()
  const client = await createSupabaseServerClient()
  const { data, error } = await client.rpc("platform_get_championship_ticket_fee")
  if (error) throw new Error("Não foi possível carregar a taxa sobre ingressos.")
  const fee = platformTicketFeeSchema.safeParse(data)
  return fee.success ? fee.data : null
}

export async function setPlatformTicketFee(feeMode: string, feeValue: number): Promise<PlatformTicketFeeResult> {
  await assertPlatformSuperAdminAccess()
  const parsed = ticketFeeInputSchema.safeParse({ feeMode, feeValue })
  if (!parsed.success) return { ok: false, message: ERROR_FEE_INPUT }
  const client = await createSupabaseServerClient()
  const { data, error } = await client.rpc("platform_set_championship_ticket_fee", {
    p_fee_mode: parsed.data.feeMode,
    p_fee_value: parsed.data.feeValue,
  })
  if (error) return { ok: false, message: platformErrorMessage(error) }
  revalidatePath("/admin/campeonatos")
  revalidatePath("/eventos", "layout")
  const fee = platformTicketFeeSchema.safeParse(data)
  return { ok: true, message: "Taxa sobre ingressos atualizada.", fee: fee.success ? fee.data : undefined }
}
