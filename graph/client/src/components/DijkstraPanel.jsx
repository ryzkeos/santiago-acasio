const vertexName = (id) => (id === 'YOU' ? 'You' : id);

export default function DijkstraPanel({ search }) {
  const d = search?.dijkstra;
  const g = search?.graph;
  const nearestId = search?.nearest ? `S${search.nearest.sellerId}` : null;
  return (
    <section className="card card--pad" aria-labelledby="dijkstra-heading">
      <div className="card-head card-head--flush">
        <h2 id="dijkstra-heading" className="section-heading mono-heading">dijkstra()</h2>
        {d && <span className="muted mono small">source: You</span>}
      </div>

      {!d ? (
        <p className="empty empty--plain">Run Find sellers to see the algorithm's visit order.</p>
      ) : (
        <>
          <div className="field-label">Visit order</div>
          <ol className="chips">
            {d.visitOrder.map((id) => (
              <li
                key={id}
                className={`chip mono${id === 'YOU' ? ' chip--you' : id === nearestId ? ' chip--nearest' : ''}`}
              >
                {vertexName(id)}
              </li>
            ))}
          </ol>

          <table className="table table--mono">
            <thead>
              <tr>
                <th scope="col">vertex</th>
                <th scope="col" className="num">dist (km)</th>
                <th scope="col">prev</th>
              </tr>
            </thead>
            <tbody>
              {g.vertices.map(({ id }) => (
                <tr key={id} className={id === nearestId ? 'row--nearest' : ''}>
                  <td>{vertexName(id)}</td>
                  <td className="num">{d.distances[id] === null ? '∞' : d.distances[id].toFixed(1)}</td>
                  <td>{d.previous[id] === null ? '—' : vertexName(d.previous[id])}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mono small muted panel-foot">
            V = {g.vertices.length} · E = {g.edges.length} ({g.edges.filter((e) => e.temporary).length} temporary) · O(V² + E)
          </p>
        </>
      )}
    </section>
  );
}
