// T14 / T15 – Simular escenario (CU23, incluye CU13) con resultados y ajuste en la misma pantalla.
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import { useAvisos } from '../../context/AvisosContext'
import { Aviso, Boton, BotonLink, Campo, Encabezado, Seccion } from '../../components/ui'
import { PanelResultadosSimulacion } from './ResultadoSimulacion'

export const CLAVE_SIMULACION = 'ultima_simulacion_v2'

function leerResultadoInicial(state) {
  if (state) return state
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_SIMULACION) || 'null')
  } catch {
    return null
  }
}

export default function Simulador() {
  const { state } = useLocation()
  const { avisar } = useAvisos()
  const fincas = useApi('/fincas')
  const parametros = useApi('/parametros')

  const [resultado, setResultado] = useState(() => leerResultadoInicial(state))
  const [lluvias, setLluvias] = useState(() => {
    const inicial = leerResultadoInicial(state)
    return inicial?.supuestos?.lluvias?.length
      ? inicial.supuestos.lluvias.map((l) => ({ id_finca: l.id_finca, mm: String(l.mm) }))
      : [{ id_finca: '', mm: '' }]
  })
  const [organico, setOrganico] = useState(() => Boolean(leerResultadoInicial(state)?.supuestos?.pedido_organico))
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)

  const paramsMap = useMemo(
    () => Object.fromEntries((parametros.datos?.parametros || []).map((p) => [p.clave, p.valor])),
    [parametros.datos],
  )
  const pModMin = paramsMap.lluvia_moderada_min_mm ?? 15
  const pFuerteMin = paramsMap.lluvia_fuerte_min_mm ?? 35
  const dModBien = paramsMap.dias_sin_piso_moderada_bien ?? 0
  const dModMedio = paramsMap.dias_sin_piso_moderada_medio ?? 1
  const dModImp = paramsMap.dias_sin_piso_moderada_imperfecto ?? 2
  const dFuerteBien = paramsMap.dias_sin_piso_bien ?? 1
  const dFuerteMedio = paramsMap.dias_sin_piso_medio ?? 3
  const dFuerteImp = paramsMap.dias_sin_piso_imperfecto ?? 4

  const validarTodo = () => {
    const errs = {}
    const usadas = new Set()
    lluvias.forEach((l, i) => {
      const vacia = !l.id_finca && l.mm === ''
      if (vacia) return
      if (!l.id_finca) errs[`f${i}`] = 'Elegí la finca.'
      else if (usadas.has(l.id_finca)) errs[`f${i}`] = 'La finca ya está en otro supuesto.'
      usadas.add(l.id_finca)
      if (l.mm === '' || Number.isNaN(Number(l.mm))) errs[`m${i}`] = 'Ingresá los milímetros.'
      else if (Number(l.mm) <= 0) errs[`m${i}`] = 'Debe ser mayor a cero.'
      else if (Number(l.mm) > 500) errs[`m${i}`] = 'Máximo 500 mm.'
    })
    const validas = lluvias.filter((l) => l.id_finca || l.mm !== '')
    if (!validas.length && !organico) errs.general = 'Elegí al menos un supuesto: lluvia en una finca o pedido orgánico.'
    return errs
  }

  const cambiar = (i, campo, valor) => setLluvias((l) => l.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)))

  const limpiar = () => {
    setLluvias([{ id_finca: '', mm: '' }])
    setOrganico(false)
    setErrores({})
    setResultado(null)
    try {
      sessionStorage.removeItem(CLAVE_SIMULACION)
    } catch {
      // sin almacenamiento
    }
  }

  const simular = async (e) => {
    e.preventDefault()
    const errs = validarTodo()
    setErrores(errs)
    if (Object.keys(errs).length) return
    setEnviando(true)
    try {
      const r = await api.post('/simulaciones', {
        lluvias: lluvias.filter((l) => l.id_finca).map((l) => ({ id_finca: l.id_finca, mm: Number(l.mm) })),
        pedido_organico: organico,
      })
      try {
        sessionStorage.setItem(CLAVE_SIMULACION, JSON.stringify(r))
      } catch {
        // sin almacenamiento
      }
      setResultado(r)
    } catch (err) {
      avisar(err.message, 'error', 8000)
    } finally {
      setEnviando(false)
    }
  }

  const fincasLista = fincas.datos || []
  return (
    <>
      <Encabezado
        codigo="T14 / T15"
        titulo="Simular escenario"
        descripcion="Probá qué pasaría con el ranking, el riesgo y la reserva. Podés ajustar los supuestos y recalcular sin salir de esta pantalla; no modifica los datos reales."
        acciones={<BotonLink to="/tecnico/ranking">Ver ranking real</BotonLink>}
      />

      <form onSubmit={simular} noValidate className="flex flex-col gap-5">
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <Seccion titulo="¿Qué pasa si llueve?" descripcion="Milímetros previstos o caídos por finca">
            <div className="flex flex-col gap-4">
              {lluvias.map((l, i) => (
                <div key={i} className="grid items-start gap-3 sm:grid-cols-[1fr_9rem_auto]">
                  <Campo etiqueta="Finca" error={errores[`f${i}`]}>
                    {(a) => (
                      <select {...a} className="campo-entrada" value={l.id_finca} onChange={(e) => cambiar(i, 'id_finca', e.target.value)}>
                        <option value="">Elegí una finca</option>
                        {fincasLista.map((f) =>
                          f.lotes_en_produccion === 0 ? (
                            <option key={f.id} value={f.id} disabled>
                              {f.nombre} (sin lotes en producción)
                            </option>
                          ) : (
                            <option key={f.id} value={f.id}>
                              {f.nombre} · {f.drenajes?.join(', ') || 'sin drenaje'} ({f.lotes_en_produccion} lotes)
                            </option>
                          ),
                        )}
                      </select>
                    )}
                  </Campo>
                  <Campo etiqueta="Lluvia (mm)" error={errores[`m${i}`]}>
                    {(a) => <input {...a} type="number" min="1" max="500" step="1" inputMode="decimal" className="campo-entrada" value={l.mm} onChange={(e) => cambiar(i, 'mm', e.target.value)} />}
                  </Campo>
                  {lluvias.length > 1 && (
                    <Boton variante="fantasma" className="sm:mt-7" onClick={() => setLluvias((x) => x.filter((_, j) => j !== i))} aria-label={`Quitar supuesto ${i + 1}`}>
                      Quitar
                    </Boton>
                  )}
                </div>
              ))}
              {lluvias.length < 5 && (
                <div>
                  <Boton variante="secundario" icono="mas" onClick={() => setLluvias((x) => [...x, { id_finca: '', mm: '' }])}>
                    Agregar otra finca
                  </Boton>
                </div>
              )}
            </div>
          </Seccion>

          <Seccion titulo="Pedido orgánico y referencia">
            <div className="flex flex-col gap-4">
              <label className="flex min-h-11 items-start gap-3">
                <input type="checkbox" className="mt-0.5 h-5 w-5 accent-cana" checked={organico} onChange={(e) => setOrganico(e.target.checked)} />
                <span className="text-sm">
                  <span className="font-semibold">Simular un pedido orgánico</span>
                  <span className="block text-tinta-2">Los lotes orgánicos habilitados pasan primero, aunque no sea su zona de madurez.</span>
                </span>
              </label>

              <div className="rounded-md border border-linea bg-papel p-3 text-xs text-tinta-2">
                <p className="font-semibold text-tinta">Referencia de lluvia acumulada (lluvia previa + simulada):</p>
                <ul className="mt-1.5 space-y-1">
                  <li>
                    • Moderada ({pModMin}–{pFuerteMin} mm): bien {dModBien} d · medio {dModMedio} d · imperfecto {dModImp} d sin piso
                  </li>
                  <li>
                    • Fuerte (&gt; {pFuerteMin} mm): bien {dFuerteBien} d · medio {dFuerteMedio} d · imperfecto {dFuerteImp} d sin piso (escalan a riesgo alto)
                  </li>
                  <li>• Menos de {pModMin} mm: no quita piso; solo alerta riesgo alto en drenaje imperfecto.</li>
                </ul>
              </div>
            </div>
          </Seccion>
        </div>

        {errores.general && <Aviso tono="critico">{errores.general}</Aviso>}

        <div className="flex flex-wrap items-center gap-3">
          <Boton type="submit" cargando={enviando} icono="simular">
            {resultado ? 'Recalcular simulación' : 'Simular'}
          </Boton>
          {resultado && (
            <Boton variante="secundario" onClick={limpiar} disabled={enviando}>
              Limpiar
            </Boton>
          )}
        </div>
      </form>

      {resultado && (
        <div className="mt-8">
          <PanelResultadosSimulacion resultado={resultado} cargando={enviando} />
        </div>
      )}
    </>
  )
}
