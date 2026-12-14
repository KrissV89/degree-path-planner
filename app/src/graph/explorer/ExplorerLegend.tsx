/** Color key shown under the explorer. */
export function ExplorerLegend() {
  return (
    <div className="ex-foot">
      <span>
        <i className="ex-dot approved" /> Aprobada
      </span>
      <span>
        <i className="ex-dot failed" /> Perdida
      </span>
      <span>
        <i className="ex-dot pending" /> Sin cursar
      </span>
      <span>
        <i className="ex-dash" /> Alternativa o correquisito
      </span>
      <span className="ex-hint">Arrastra para moverte · rueda para acercar</span>
    </div>
  );
}
