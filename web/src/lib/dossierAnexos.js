import { supabase } from './supabaseClient'

export const STORAGE_BUCKET_ANEXOS = 'recursos_profesionales'

export const EMPTY_DOSSIER_ANEXOS = {
  informe_antropometrico_urls: [],
  recomendaciones_generales: '',
  _loaded: false,
}

export function normalizeDossierAnexos(row) {
  const urls = Array.isArray(row?.informe_antropometrico_urls)
    ? row.informe_antropometrico_urls.filter((u) => typeof u === 'string' && u.trim().length > 0)
    : []
  const recs = typeof row?.recomendaciones_generales === 'string'
    ? row.recomendaciones_generales
    : ''
  return {
    informe_antropometrico_urls: urls,
    recomendaciones_generales: recs,
    _loaded: true,
  }
}

export async function resolveTenantIdForPaciente(tenantIdProp, pacienteId = null) {
  if (tenantIdProp) return tenantIdProp
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (user?.id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .maybeSingle()
      if (prof?.tenant_id) return prof.tenant_id
    }
    if (pacienteId) {
      const { data: pac } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', pacienteId)
        .maybeSingle()
      if (pac?.tenant_id) return pac.tenant_id
    }
  } catch (err) {
    console.warn('No se pudo resolver tenant_id:', err)
  }
  return null
}

export async function fetchDossierAnexosPaciente(pacienteId) {
  if (!pacienteId) return { ...EMPTY_DOSSIER_ANEXOS, _loaded: true }
  const { data, error } = await supabase
    .from('dossier_anexos_paciente')
    .select('id, informe_antropometrico_urls, recomendaciones_generales, updated_at')
    .eq('paciente_id', pacienteId)
    .maybeSingle()

  if (error) throw error
  return normalizeDossierAnexos(data)
}

/**
 * Actualiza solo una columna de dossier_anexos_paciente mediante UPDATE si el registro
 * ya existe, o UPSERT si se crea por primera vez, preservando el resto de anexos.
 */
async function upsertCampoDossierAnexos(pacienteId, tenantIdProp, patch) {
  if (!pacienteId) {
    throw new Error('Falta el identificador del paciente.')
  }

  const { data: existing, error: readErr } = await supabase
    .from('dossier_anexos_paciente')
    .select('id, tenant_id, informe_antropometrico_urls, recomendaciones_generales')
    .eq('paciente_id', pacienteId)
    .maybeSingle()

  if (readErr) throw readErr

  if (existing?.id) {
    const { data, error } = await supabase
      .from('dossier_anexos_paciente')
      .update(patch)
      .eq('paciente_id', pacienteId)
      .select('id, informe_antropometrico_urls, recomendaciones_generales, updated_at')
      .single()
    if (error) throw error
    return normalizeDossierAnexos(data)
  }

  const resolvedTenantId = await resolveTenantIdForPaciente(tenantIdProp, pacienteId)
  if (!resolvedTenantId) {
    throw new Error('No se pudo determinar el consultorio (tenant_id) para guardar los anexos.')
  }

  const insertPayload = {
    tenant_id: resolvedTenantId,
    paciente_id: pacienteId,
    informe_antropometrico_urls: [],
    recomendaciones_generales: '',
    ...patch,
  }

  const { data, error } = await supabase
    .from('dossier_anexos_paciente')
    .upsert(insertPayload, { onConflict: 'paciente_id' })
    .select('id, informe_antropometrico_urls, recomendaciones_generales, updated_at')
    .single()

  if (error) throw error
  return normalizeDossierAnexos(data)
}

export async function saveInformeAntropometricoUrls(pacienteId, tenantId, urls) {
  const cleanUrls = Array.isArray(urls)
    ? urls.filter((u) => typeof u === 'string' && u.trim().length > 0)
    : []
  return upsertCampoDossierAnexos(pacienteId, tenantId, {
    informe_antropometrico_urls: cleanUrls,
  })
}

export async function saveRecomendacionesGenerales(pacienteId, tenantId, texto) {
  return upsertCampoDossierAnexos(pacienteId, tenantId, {
    recomendaciones_generales: typeof texto === 'string' ? texto : '',
  })
}

export function extractStoragePathFromPublicUrl(publicUrl, bucket = STORAGE_BUCKET_ANEXOS) {
  if (!publicUrl || typeof publicUrl !== 'string') return null
  const marker = `/storage/v1/object/public/${bucket}/`
  const idx = publicUrl.indexOf(marker)
  if (idx === -1) return null
  const rawPath = publicUrl.slice(idx + marker.length).split('?')[0]
  try {
    return decodeURIComponent(rawPath)
  } catch {
    return rawPath
  }
}
