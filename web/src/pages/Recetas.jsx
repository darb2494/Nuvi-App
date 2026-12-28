import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import { Search, Plus, Loader2, Bookmark, Flame, Beef, Droplets, Wheat, Sprout, Trash2, Edit3, AlertCircle, RefreshCw } from 'lucide-react'
import ModalCrearReceta from '../components/ModalCrearReceta'

// Calcula la fibra total de una receta usando recetas.fibra o, como respaldo para recetas antiguas,
// sumando proporcionalmente la fibra guardada en sus ingredientes JSONB.
function getRecetaFibra(receta) {
  const stored = parseFloat(receta?.fibra)
  if (Number.isFinite(stored) && stored > 0) {
    return Math.round(stored * 10) / 10
  }
  const ings = Array.isArray(receta?.ingredientes) ? receta.ingredientes : []
  const sum = ings.reduce((acc, ing) => {
    const baseFibra = parseFloat(ing?._fibra ?? ing?.fibra)
    if (Number.isFinite(baseFibra) && baseFibra > 0) {
      const cant = parseFloat(ing?.cantidad) || 0
      const base = parseFloat(ing?.porcion_base) || 100
      return acc + (baseFibra * (cant / base))
    }
    const scaledMacroFibra = parseFloat(ing?.macros?.fibra)
    if (Number.isFinite(scaledMacroFibra) && scaledMacroFibra > 0) {
      return acc + scaledMacroFibra
    }
    return acc
  }, 0)
  return Math.round(sum * 10) / 10
}

export default function Recetas({ tenantId }) {
  const [recetas, setRecetas] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [recetaEditando, setRecetaEditando] = useState(null)

  const handleOpenCreate = () => {
    setRecetaEditando(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (receta) => {
    setRecetaEditando(receta)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setRecetaEditando(null)
  }

  const fetchRecetas = useCallback(async () => {
    setLoading(true)
    setFetchError(null)
    try {
      const { data, error } = await supabase
        .from('recetas')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setRecetas(data || [])
    } catch (err) {
      console.error('Error fetching recetas:', err)
      setFetchError(err?.message || 'No se pudieron cargar las recetas.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRecetas()
  }, [fetchRecetas])

  const handleDelete = async (id) => {
    if (!window.confirm('¿Estás seguro de eliminar esta receta? Esta acción no se puede deshacer.')) return
    
    setDeleting(id)
    setFetchError(null)
    try {
      const { error } = await supabase.from('recetas').delete().eq('id', id)
      if (error) throw error
      setRecetas(prev => prev.filter(r => r.id !== id))
    } catch (err) {
      console.error('Error al eliminar:', err)
      setFetchError(err?.message || 'Hubo un error al eliminar la receta.')
    } finally {
      setDeleting(null)
    }
  }

  const term = (searchTerm || '').toLowerCase()
  const filteredRecetas = recetas.filter(r =>
    (r?.nombre || '').toLowerCase().includes(term) ||
    (r?.tipo_comida || '').toLowerCase().includes(term)
  )

  const mealColors = {
    desayuno: 'bg-amber-100 text-amber-700',
    media_manana: 'bg-orange-100 text-orange-700',
    almuerzo: 'bg-teal-100 text-teal-700',
    merienda: 'bg-emerald-100 text-emerald-700',
    merienda_1: 'bg-emerald-100 text-emerald-700',
    merienda_2: 'bg-emerald-100 text-emerald-700',
    cena: 'bg-indigo-100 text-indigo-700',
    merienda_noche: 'bg-indigo-100 text-indigo-700',
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">Mis Recetas</h1>
          <p className="text-slate-500 mt-1">Gestiona tus plantillas de comidas frecuentes.</p>
        </div>
        
        <button 
          onClick={handleOpenCreate}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-semibold transition-all shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Nueva Receta
        </button>
      </div>

      {/* Buscador */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Buscar por nombre o tipo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm"
          />
        </div>
      </div>

      {/* Banner de error visible */}
      {fetchError && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-red-700 font-medium">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={fetchRecetas}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reintentar
          </button>
        </div>
      )}

      {/* Grid de Recetas */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        </div>
      ) : filteredRecetas.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
            <Bookmark className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1">No se encontraron recetas</h3>
          <p className="text-slate-500 text-sm max-w-sm mx-auto">
            {searchTerm ? 'Intenta con otro término de búsqueda.' : 'Crea recetas desde el Plan Nutricional de cualquier paciente para tenerlas disponibles aquí.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRecetas.map(receta => {
            const ings = receta.ingredientes || []
            return (
              <div key={receta.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow group flex flex-col">
                <div className="p-5 flex-1">
                  <div className="flex justify-between items-start mb-3">
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${mealColors[receta?.tipo_comida] || 'bg-slate-100 text-slate-600'}`}>
                      {(receta?.tipo_comida || 'receta').replace(/_/g, ' ')}
                    </span>
                    
                    <div className="flex items-center gap-1 sm:opacity-60 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleOpenEdit(receta)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        title="Editar receta"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDelete(receta.id)}
                        disabled={deleting === receta.id}
                        className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        title="Eliminar receta"
                      >
                        {deleting === receta.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-tight mb-2 line-clamp-2">
                    {receta.nombre}
                  </h3>

                  <p className="text-sm text-slate-500 line-clamp-2 mb-4 h-10">
                    <span className="font-semibold">{ings.length} ingr:</span> {ings.map(i => i.nombre).join(', ')}
                  </p>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 pt-4 border-t border-slate-100">
                    <div className="flex flex-col items-center p-1.5 bg-orange-50 rounded-lg text-orange-700" title="Calorías">
                      <Flame className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                      <span className="text-xs font-black">{Math.round(receta.calorias || 0)}</span>
                      <span className="text-[9px] font-semibold uppercase opacity-75">kcal</span>
                    </div>
                    <div className="flex flex-col items-center p-1.5 bg-red-50 rounded-lg text-red-700" title="Proteínas">
                      <Beef className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                      <span className="text-xs font-black">{Math.round(receta.proteinas || 0)}g</span>
                      <span className="text-[9px] font-semibold uppercase opacity-75">Prot</span>
                    </div>
                    <div className="flex flex-col items-center p-1.5 bg-amber-50 rounded-lg text-amber-700" title="Grasas">
                      <Droplets className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                      <span className="text-xs font-black">{Math.round(receta.grasas || 0)}g</span>
                      <span className="text-[9px] font-semibold uppercase opacity-75">Grasas</span>
                    </div>
                    <div className="flex flex-col items-center p-1.5 bg-lime-50 rounded-lg text-lime-700" title="Carbohidratos">
                      <Wheat className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                      <span className="text-xs font-black">{Math.round(receta.carbohidratos || 0)}g</span>
                      <span className="text-[9px] font-semibold uppercase opacity-75">Carbos</span>
                    </div>
                    <div className="flex flex-col items-center p-1.5 bg-emerald-50 rounded-lg text-emerald-700" title="Fibra">
                      <Sprout className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                      <span className="text-xs font-black">{getRecetaFibra(receta)}g</span>
                      <span className="text-[9px] font-semibold uppercase opacity-75">Fibra</span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ModalCrearReceta
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        tenantId={tenantId}
        receta={recetaEditando}
        onSuccess={(updated) => {
          if (recetaEditando && updated) {
            // Edición: actualiza la tarjeta en pantalla sin duplicar ni recargar toda la lista
            setRecetas(prev => prev.map(r => (r.id === updated.id ? { ...r, ...updated } : r)))
          } else {
            fetchRecetas()
          }
          handleCloseModal()
        }}
      />
    </div>
  )
}
