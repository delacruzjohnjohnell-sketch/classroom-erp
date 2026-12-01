import { layoutDoc, looksNumeric, type PacketDoc } from "@/lib/aisDesk";

const INK = "#223548", MUTED = "#475E75", RULE = "#C4CBD3", NAVY = "#022879";
// A date or an amount must never break across two lines ("2027-01-" / "05"), or a student misreads it.
const atomic = (v: string) => looksNumeric(v) || /^\d{4}-\d{2}-\d{2}$/.test(v.trim());

/** One document of the packet drawn as a sheet of paper. Every label and value is exactly what the database holds; only the placement is paper-like. */
export default function DocumentSheet({ doc, company }: { doc: PacketDoc; company?: string }) {
  const l = layoutDoc(doc);
  const cols = l.head.length;
  const grid = { gridTemplateColumns: `repeat(${Math.max(cols, 1)}, minmax(0, 1fr))` };

  return (
    <article aria-label={doc.type} className="relative rounded-[3px] border bg-white px-5 pt-4 pb-5 text-[12.5px]"
      style={{ borderColor: RULE, color: INK, boxShadow: "0 1px 2px rgba(34,53,72,0.10), 0 6px 14px -8px rgba(34,53,72,0.18)" }}>
      {/* heading: who issued it, what it is, its number and date */}
      <div className="flex items-start justify-between gap-4 pb-3 border-b-2" style={{ borderColor: NAVY }}>
        <div className="min-w-0">
          {company && <div className="font-bold text-[14px] leading-tight">{company}</div>}
          {l.register && <div className="text-[11px] mt-0.5" style={{ color: MUTED }}>System printout</div>}
        </div>
        <div className="text-right shrink-0">
          <div className="font-bold text-[15px] uppercase tracking-[0.06em]" style={{ color: NAVY }}>{l.type}</div>
          {l.no && <div className="mt-1 text-[12px]"><span style={{ color: MUTED }}>{l.no[0]}</span> <b className="tabular-nums">{l.no[1]}</b></div>}
          {l.date && <div className="text-[12px]"><span style={{ color: MUTED }}>{l.date[0]}</span> <b className="tabular-nums">{l.date[1]}</b></div>}
        </div>
      </div>

      {l.party && (
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[11.5px] shrink-0" style={{ color: MUTED }}>{l.party[0]}:</span>
          <span className="font-semibold flex-1 border-b border-dotted pb-0.5" style={{ borderColor: RULE }}>{l.party[1]}</span>
        </div>
      )}

      {/* the small table: headings over one row of figures, like the body of an invoice */}
      {cols > 3 && (
        /* four or more columns do not fit side by side on a phone, so a wide record reads as labelled rows */
        <dl className="mt-3 border" style={{ borderColor: RULE }} aria-label={`${l.type} details`}>
          {l.head.map((h, i) => (
            <div key={h} className="grid grid-cols-[42%_1fr] border-b last:border-b-0" style={{ borderColor: RULE }}>
              <dt className="px-2.5 py-1.5 text-[11.5px] font-semibold" style={{ background: "#F5F6F7", color: MUTED }}>{h}</dt>
              <dd className="px-2.5 py-1.5 tabular-nums" style={{ fontWeight: looksNumeric(l.row[i]) ? 600 : 400, whiteSpace: atomic(l.row[i]) ? "nowrap" : "normal" }}>{l.row[i]}</dd>
            </div>
          ))}
        </dl>
      )}
      {cols > 0 && cols <= 3 && (
        <div className="mt-3 border" style={{ borderColor: RULE }} role="table" aria-label={`${l.type} details`}>
          <div className="grid" style={grid} role="row">
            {l.head.map((h, i) => (
              <div key={h} role="columnheader" className="px-2.5 py-1.5 text-[11.5px] font-semibold border-b" style={{ background: "#F5F6F7", color: MUTED, borderColor: RULE, borderLeft: i ? `1px solid ${RULE}` : undefined, textAlign: looksNumeric(l.row[i]) ? "right" : "left" }}>{h}</div>
            ))}
          </div>
          <div className="grid" style={grid} role="row">
            {l.row.map((v, i) => (
              <div key={i} role="cell" className="px-2.5 py-2 tabular-nums" style={{ borderLeft: i ? `1px solid ${RULE}` : undefined, textAlign: looksNumeric(v) ? "right" : "left", fontWeight: looksNumeric(v) ? 600 : 400, whiteSpace: atomic(v) ? "nowrap" : "normal" }}>{v}</div>
            ))}
          </div>
        </div>
      )}

      {l.totals.length > 0 && (
        <dl className="mt-2 ml-auto w-full sm:w-[62%] text-[12.5px]">
          {l.totals.map(([k, v], i) => (
            <div key={k} className="flex justify-between gap-3 py-1 border-b" style={{ borderColor: RULE, ...(i === l.totals.length - 1 ? { borderBottom: `3px double ${INK}`, fontWeight: 700 } : {}) }}>
              <dt style={{ color: i === l.totals.length - 1 ? INK : MUTED }}>{k}</dt><dd className="tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {l.notes.length > 0 && (
        <dl className="mt-3 text-[12px] flex flex-col gap-0.5">
          {l.notes.map(([k, v]) => (
            <div key={k} className="flex gap-2"><dt className="shrink-0" style={{ color: MUTED }}>{k}:</dt><dd className="tabular-nums">{v}</dd></div>
          ))}
        </dl>
      )}

      {/* signatures: the name sits on the line, the role under it */}
      {l.signs.length > 0 && (
        <div className="mt-5 grid gap-x-6 gap-y-4" style={{ gridTemplateColumns: `repeat(${Math.min(l.signs.length, 2)}, minmax(0, 1fr))` }}>
          {l.signs.map(([k, v]) => (
            <div key={k}>
              <div className="border-b px-1 pb-0.5 italic text-[13px] leading-snug" style={{ borderColor: INK }}>{v}</div>
              <div className="text-[11px] mt-0.5" style={{ color: MUTED }}>{k}</div>
            </div>
          ))}
        </div>
      )}

      {l.stamp && (
        <div className="mt-3 flex justify-end pr-2">
          <div className="-rotate-3 border-2 rounded-[3px] px-2.5 py-1 text-center" style={{ borderColor: NAVY, color: NAVY, opacity: 0.85 }} aria-label={`${l.stamp[0]}: ${l.stamp[1]}`}>
            <div className="text-[9.5px] uppercase tracking-[0.1em] leading-none">{l.stamp[0]}</div>
            <div className="text-[12.5px] font-bold uppercase leading-tight mt-0.5">{l.stamp[1]}</div>
          </div>
        </div>
      )}

      {l.extra.length > 0 && (
        <dl className="mt-3 pt-2 border-t border-dashed text-[12px] flex flex-col gap-0.5" style={{ borderColor: RULE }}>
          {l.extra.map(([k, v]) => (
            <div key={k} className="flex gap-2"><dt className="shrink-0" style={{ color: MUTED }}>{k}:</dt><dd>{v}</dd></div>
          ))}
        </dl>
      )}
    </article>
  );
}
