// T15 – Resultado de la simulación (CU23): comparación con la situación real.
import { useMemo, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Aviso, Boton, Insignia, Seccion, Tabla } from '../../components/ui'
import { InsigniaPiso, InsigniaRiesgo } from '../../components/estados'
import MapaLotes, { Leyenda } from '../../components/MapaLotes'
import { num } from '../../utils/formato'

function Cifra({ etiqueta, real, simulado, unidad = '', decimales = 0 }) {
  const dif = simulado - real
  return (
    <div className="rounded-lg border border-linea bg-superficie p-4">
      <p className="text-sm text-tinta-2">{etiqueta}</p>
      <p className="cifra mt-1 text-3xl font-semibold">
        {num(simulado, decimales)}
        {unidad && <span className="text-base font-normal text-tenue"> {unidad}</span>}
      </p>
      <p className="text-xs text-tenue">
        Real: {num(real, decimales)} {unidad} · {dif === 0 ? 'sin cambio' : `${dif > 0 ? '+' : ''}${num(dif, decimales)}`}
      </p>
    </div>
  )
}

const TONO_CAMBIO = { Sube: 'bien', Baja: 'atencion', Igual: 'neutro', 'Sale del ranking': 'critico', 'Entra al ranking': 'lluvia' }

export function PanelResultadosSimulacion({ resultado, cargando = false }) {
  const [soloCambios, setSoloCambios] = useState(true)
  const [modoMapa, setModoMapa] = useState('piso')
  const [loteMapaId, setLoteMapaId] = useState(null)

  const r = resultado
  const s = r.resumen
  const umbralFuerte = r.umbrales?.lluvia_fuerte_min_mm ?? 35
  const movimientos = soloCambios ? r.movimientos.filter((m) => m.cambio !== 'Igual') : r.movimientos
  const supuestos = [
    ...r.supuestos.lluvias.map((l) => `${num(l.mm, 0)} mm en ${l.finca}`),
    ...(r.supuestos.pedido_organico ? ['pedido orgánico'] : []),
  ].join(' + ')

  const sinPiso = useMemo(() => new Set(r.quedarian_sin_piso.map((l) => l.id_unico)), [r.quedarian_sin_piso])
  const aAltoSet = useMemo(() => new Set(r.pasan_a_riesgo_alto.map((l) => l.id_unico)), [r.pasan_a_riesgo_alto])
  const lotesMapa = useMemo(
    () =>
      r.mapa.map((l) =>
        modoMapa === 'piso'
          ? { ...l, estado_piso: l.sin_piso_simulado ? 'Inhabilitado' : l.estado_piso }
          : {
              ...l,
              riesgo: l.riesgo_previo ?? l.riesgo,
              riesgo_justificacion: l.riesgo_previo_justificacion ?? l.riesgo_justificacion,
            },
      ),
    [r.mapa, modoMapa],
  )
  const loteMapa = useMemo(() => lotesMapa.find((l) => l.id_unico === loteMapaId) || null, [lotesMapa, loteMapaId])

  return (
    <div className={cargando ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <Aviso tono="info" className="mb-6" titulo={`Supuestos aplicados: ${supuestos}`}>
        {r.nota}
      </Aviso>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra etiqueta="Lotes en el ranking" real={s.lotes_ranking_real} simulado={s.lotes_ranking_simulado} />
        <div className="rounded-lg border border-linea bg-superficie p-4">
          <p className="text-sm text-tinta-2">Quedarían sin piso</p>
          <p className="cifra mt-1 text-3xl font-semibold text-critico-texto">{s.lotes_sin_piso}</p>
          <p className="text-xs text-tenue">
            {num(s.ha_sin_piso, 0)} ha netas
            {s.lotes_sin_piso > 0 && s.lotes_sin_piso_en_ranking != null && ` · ${s.lotes_sin_piso_en_ranking} estaban en el ranking`}
          </p>
        </div>
        <div className="rounded-lg border border-linea bg-superficie p-4">
          <p className="text-sm text-tinta-2">Pasan a riesgo alto</p>
          <p className="cifra mt-1 text-3xl font-semibold">{s.lotes_a_riesgo_alto}</p>
          <p className="text-xs text-tenue">
            conviene adelantar corte antes de la lluvia
            {(s.lotes_ya_riesgo_alto ?? 0) > 0 && ` · ${s.lotes_ya_riesgo_alto} ya estaban en riesgo alto`}
          </p>
        </div>
        <Cifra etiqueta="Reserva disponible" real={s.ha_reserva_real} simulado={s.ha_reserva_simulada} unidad="ha" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Seccion titulo="Quedarían sin piso" descripcion="Impacto si la lluvia llega a caer">
          <Tabla
            etiqueta="Lotes que quedarían sin piso"
            claveFila="id_unico"
            columnas={[
              {
                clave: 'nombre',
                titulo: 'Lote',
                render: (l) => (
                  <Link className="font-semibold hover:underline" to={`/tecnico/lotes/${l.id_unico}`}>
                    {l.nombre}
                  </Link>
                ),
              },
              { clave: 'finca', titulo: 'Finca' },
              { clave: 'drenaje_nombre', titulo: 'Drenaje' },
              { clave: 'lluvia_total_mm', titulo: 'Lluvia total', alinear: 'derecha', render: (l) => `${num(l.lluvia_total_mm, 0)} mm` },
              { clave: 'dias', titulo: 'Días sin piso', alinear: 'derecha' },
              {
                clave: 'en_ranking_real',
                titulo: 'En ranking',
                render: (l) =>
                  l.en_ranking_real === undefined ? (
                    '—'
                  ) : (
                    <Insignia tono={l.en_ranking_real ? 'cana' : 'neutro'}>{l.en_ranking_real ? 'Sí' : 'No'}</Insignia>
                  ),
              },
            ]}
            filas={r.quedarian_sin_piso}
            vacio={<p className="text-sm text-tinta-2">Ningún lote perdería el piso con estos supuestos.</p>}
          />
        </Seccion>

        <Seccion titulo="Pasan a riesgo alto" descripcion="Preventivo: conviene adelantar su corte antes de que llueva">
          <Tabla
            etiqueta="Lotes que pasan a riesgo alto"
            claveFila="id_unico"
            columnas={[
              {
                clave: 'nombre',
                titulo: 'Lote',
                render: (l) => (
                  <Link className="font-semibold hover:underline" to={`/tecnico/lotes/${l.id_unico}`}>
                    {l.nombre}
                  </Link>
                ),
              },
              { clave: 'finca', titulo: 'Finca' },
              { clave: 'drenaje_nombre', titulo: 'Drenaje' },
              { clave: 'brix', titulo: 'Brix', alinear: 'derecha', render: (l) => (l.brix != null ? num(l.brix, 1) : '—') },
              {
                clave: 'perderia_piso',
                titulo: 'Si llueve',
                render: (l) => (
                  <Insignia tono={l.perderia_piso ? 'critico' : 'neutro'}>
                    {l.perderia_piso ? `${l.dias_sin_piso} d sin piso` : 'Mantiene piso'}
                  </Insignia>
                ),
              },
              { clave: 'riesgo_justificacion', titulo: 'Motivo' },
            ]}
            filas={r.pasan_a_riesgo_alto}
            vacio={
              <p className="text-sm text-tinta-2">
                {(s.lotes_ya_riesgo_alto ?? 0) > 0
                  ? `Ningún lote nuevo cambia a riesgo alto (${s.lotes_ya_riesgo_alto} lotes de las fincas elegidas ya estaban en riesgo alto por el pronóstico real).`
                  : `Ningún lote cambia a riesgo alto con estos supuestos (aplica a drenaje imperfecto, o drenaje medio con lluvia fuerte > ${num(umbralFuerte, 0)} mm).`}
              </p>
            }
          />
        </Seccion>
      </div>

      <Seccion
        titulo="Cambios en el ranking"
        className="mt-6"
        acciones={
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-cana" checked={soloCambios} onChange={(e) => setSoloCambios(e.target.checked)} />
            Solo los que cambian
          </label>
        }
      >
        <Tabla
          etiqueta="Comparación del ranking real y simulado"
          claveFila="id_unico"
          columnas={[
            { clave: 'posicion_simulada', titulo: 'Simulado', alinear: 'derecha', render: (m) => <span className="cifra text-lg font-semibold">{m.posicion_simulada ?? '—'}</span> },
            { clave: 'posicion_real', titulo: 'Real', alinear: 'derecha', render: (m) => m.posicion_real ?? '—' },
            { clave: 'cambio', titulo: 'Cambio', render: (m) => <Insignia tono={TONO_CAMBIO[m.cambio]}>{m.cambio}{m.delta ? ` ${Math.abs(m.delta)}` : ''}</Insignia> },
            {
              clave: 'nombre',
              titulo: 'Lote',
              render: (m) => (
                <Link className="font-semibold hover:underline" to={`/tecnico/lotes/${m.id_unico}`}>
                  {m.nombre}
                </Link>
              ),
            },
            { clave: 'finca', titulo: 'Finca' },
            { clave: 'zona', titulo: 'Zona' },
            { clave: 'riesgo_simulado', titulo: 'Riesgo simulado', render: (m) => (m.riesgo_simulado ? <InsigniaRiesgo nivel={m.riesgo_simulado} /> : m.motivo || '—') },
          ]}
          filas={movimientos}
          vacio={<p className="text-sm text-tinta-2">El orden no cambia.</p>}
        />
      </Seccion>

      <Seccion
        titulo="Mapa simulado"
        descripcion={modoMapa === 'piso' ? 'Estado de piso si cae la lluvia simulada' : 'Riesgo previo antes de que caiga la lluvia simulada'}
        className="mt-6"
        acciones={
          <div className="flex gap-1.5" role="group" aria-label="Modo del mapa simulado">
            <Boton
              variante={modoMapa === 'piso' ? 'primario' : 'secundario'}
              className="min-h-9 px-3 text-xs"
              onClick={() => setModoMapa('piso')}
            >
              Estado de piso
            </Boton>
            <Boton
              variante={modoMapa === 'riesgo' ? 'primario' : 'secundario'}
              className="min-h-9 px-3 text-xs"
              onClick={() => setModoMapa('riesgo')}
            >
              Riesgo previo
            </Boton>
          </div>
        }
      >
        <MapaLotes
          lotes={lotesMapa}
          modo={modoMapa}
          alto="h-[55vh]"
          resaltar={modoMapa === 'piso' ? sinPiso : aAltoSet}
          alElegir={(l) => setLoteMapaId(l.id_unico)}
        />
        {loteMapa && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-linea bg-papel px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-semibold text-tinta">{loteMapa.nombre}</span>
              <span className="text-tinta-2">{loteMapa.finca}</span>
              {loteMapa.drenaje_nombre && <span className="text-xs text-tenue">· {loteMapa.drenaje_nombre}</span>}
              <InsigniaPiso estado={loteMapa.estado_piso} />
              <InsigniaRiesgo nivel={loteMapa.riesgo} justificacion={loteMapa.riesgo_justificacion} />
            </div>
            <div className="flex items-center gap-3">
              <Link className="font-semibold text-cana hover:underline" to={`/tecnico/lotes/${loteMapa.id_unico}`}>
                Ver ficha completa
              </Link>
              <Boton variante="fantasma" className="min-h-8 px-2.5 text-xs" onClick={() => setLoteMapaId(null)}>
                Cerrar
              </Boton>
            </div>
          </div>
        )}
        <div className="mt-3">
          <Leyenda modo={modoMapa} />
        </div>
      </Seccion>
    </div>
  )
}

export default function ResultadoSimulacion() {
  const { state } = useLocation()
  return <Navigate to="/tecnico/simulador" replace state={state} />
}
