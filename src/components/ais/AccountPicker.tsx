"use client";

import { useMemo, useState } from "react";

type Acct = { code: string; name: string };

/**
 * Pick an account by its title ("Accounts receivable"), the way a journal entry is written.
 * The code stays the stored value (`value`), shown small under the title. Typing a code still works.
 * While the text matches no account, `onChange` receives the raw text so the Post button can explain why it is not ready.
 */
export default function AccountPicker({ accounts, value, onChange, onFocus }: {
  accounts: Acct[];
  value: string;
  onChange: (code: string) => void;
  onFocus?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [q, setQ] = useState("");
  const current = accounts.find((a) => a.code === value);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return accounts.slice(0, 8);
    const starts = accounts.filter((a) => a.name.toLowerCase().startsWith(t) || a.code.startsWith(t));
    const rest = accounts.filter((a) => !starts.includes(a) && a.name.toLowerCase().includes(t));
    return [...starts, ...rest].slice(0, 8);
  }, [accounts, q]);

  const pick = (a: Acct) => { onChange(a.code); setEditing(false); setQ(""); };

  const finish = () => {
    const t = q.trim();
    setEditing(false);
    if (!t) return;                                    // nothing typed: keep what was there
    const byCode = accounts.find((a) => a.code === t);
    const byName = accounts.filter((a) => a.name.toLowerCase() === t.toLowerCase());
    const loose = accounts.filter((a) => a.name.toLowerCase().includes(t.toLowerCase()));
    const hit = byCode ?? (byName.length === 1 ? byName[0] : loose.length === 1 ? loose[0] : null);
    if (hit) onChange(hit.code); else onChange(t);     // unknown text is kept so the hint can say so
    setQ("");
  };

  const shown = editing ? q : (current ? current.name : value);

  return (
    <div className="relative">
      <input
        className="input"
        role="combobox"
        aria-expanded={editing}
        aria-autocomplete="list"
        autoComplete="off"
        value={shown}
        placeholder="Type an account name, e.g. Cash"
        onFocus={() => { setEditing(true); setQ(""); onFocus?.(); }}
        onChange={(e) => { setEditing(true); setQ(e.target.value); }}
        onBlur={finish}
        onKeyDown={(e) => { if (e.key === "Enter" && editing && matches[0]) { e.preventDefault(); pick(matches[0]); } }}
      />
      {editing && matches.length > 0 && (
        <ul role="listbox" className="absolute z-20 left-0 right-0 mt-1 max-h-64 overflow-auto rounded-md border border-hairline bg-panel shadow-lg">
          {matches.map((a) => (
            <li key={a.code} role="option" aria-selected={a.code === value}>
              {/* onMouseDown keeps the input from blurring before the pick lands */}
              <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(a); }}
                className="w-full flex items-baseline gap-2 text-left px-2.5 py-2 text-[13px] hover:bg-[#EBF8FF]">
                <span className="truncate flex-1">{a.name}</span>
                <span className="text-[11px] text-[#475E75] tabular-nums">{a.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!editing && value && (current
        ? <div className="text-[10.5px] text-[#475E75] mt-0.5 tabular-nums">Account code {current.code}</div>
        : <div className="text-[10.5px] mt-0.5" style={{ color: "#A35F00" }}>No account has that name. Type a few letters and pick from the list.</div>)}
    </div>
  );
}
