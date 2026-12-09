import { assertPlatformSuperAdminAccess } from '@/lib/server-auth'
import { championshipsAvailable } from '@/lib/championships-availability'
import { supabaseEnvironment } from '@/lib/supabase-environment'
import { MaintenanceSection } from '@/modules/data-maintenance/components/MaintenanceSection'
import { getCleanupArenas } from '@/modules/data-maintenance/actions'

export default async function MaintenancePage({ searchParams }: {searchParams:Promise<{arena?:string}>}) {
  await assertPlatformSuperAdminAccess()
  const [{arena},result] = await Promise.all([searchParams,getCleanupArenas()])
  return <MaintenanceSection arenas={result.success?result.data:[]} initialArenaId={arena}
    environment={supabaseEnvironment()} championshipsAvailable={championshipsAvailable()} loadError={result.success?undefined:result.error}/>
}
