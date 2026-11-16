import { useState, useSyncExternalStore } from 'react';
import { ScrollText, Pencil, Plus, Trash2, ArrowUp, ArrowDown, Send, Eye } from 'lucide-react';
import { useStore } from '../store';
import { nowStamp, ME_NAME, CONTRACTORS } from '../data';
import { Btn, Card, Chip, Field, Text, Area, Modal, Note, Stat, Tabs, Empty } from '../ui';

/* Settings › Contractor agreement and rules (Supervisor only).
   LSP writes the contractor agreement and the health, safety and conduct rules here.
   New contractors read the current version when they join (Contractor portal › Join).
   Publishing a new version asks every contractor to read and accept it in their portal. Old versions are kept. */

export type TermsId = 'agreement' | 'rules';
export interface Section { h: string; t: string }
export interface Version { version: number; published: string; by: string; change: string; sections: Section[] }
export interface TermsDoc extends Version { id: TermsId; title: string; history: Version[] }

const AGREEMENT: Section[] = [
  { h: 'Jobs', t: 'LSP gives you jobs through this portal. Confirm each visit. You can hand a job back before you start it.' },
  { h: 'Pay', t: 'You are paid your agreed hourly rate, or the fixed price on the job, plus parts LSP agrees first. Rates are reviewed every January.' },
  { h: 'Invoices', t: 'Invoice Landlord Service Plans Limited from the job, with the photos. LSP pays approved invoices every Friday by bank transfer.' },
  { h: 'Extra work', t: 'Extra work is only paid when LSP agrees it first, as follow-up work.' },
  { h: 'Checks', t: 'Keep your public liability insurance (at least £2 million), trade registration and DBS check in date. If one ends, LSP pauses you.' },
  { h: 'Putting it right', t: 'If LSP sends work back, put it right at no extra cost.' },
  { h: 'Ending', t: "Either side can end this agreement with 30 days' notice. Jobs already started are finished and paid." },
];
const RULES: Section[] = [
  { h: 'Arriving', t: 'Carry photo ID and say you are from LSP. Be on time, or tell LSP before the visit.' },
  { h: 'Tenants', t: "Be polite. Only use a tenant's number for the visit, and never share their details." },
  { h: 'Keys', t: 'Return keys the same day. Never copy a key or give it to anyone else.' },
  { h: 'Photos', t: 'Take before and after photos of every job.' },
  { h: 'Making safe', t: 'Make anything unsafe safe straight away, label it, and tell the tenant and LSP. Gas appliances follow Gas Safe rules.' },
  { h: 'Leaving', t: 'Take your waste away and leave the home clean. No smoking in the home.' },
];
let state: Record<TermsId, TermsDoc> = {
  agreement: { id: 'agreement', title: 'Contractor agreement', version: 3, published: '1 Sep 2026, 09:00', by: 'Sarah Khan', change: 'Pay day is now every Friday.', sections: AGREEMENT,
    history: [{ version: 2, published: '20 Mar 2026, 11:00', by: 'Sarah Khan', change: 'DBS check added to the checks.', sections: AGREEMENT.map(x => x.h === 'Invoices' ? { ...x, t: 'Invoice Landlord Service Plans Limited from the job, with the photos. LSP pays approved invoices every other Friday.' } : x) },
      { version: 1, published: '2 Jan 2026, 10:00', by: 'Sarah Khan', change: 'First version.', sections: AGREEMENT.filter(x => x.h !== 'Checks') }] },
  rules: { id: 'rules', title: 'Health, safety and conduct rules', version: 2, published: '1 Sep 2026, 09:00', by: 'Sarah Khan', change: 'Added the rule on making gas appliances safe.', sections: RULES,
    history: [{ version: 1, published: '2 Jan 2026, 10:00', by: 'Sarah Khan', change: 'First version.', sections: RULES.filter(x => x.h !== 'Making safe') }] },
};
/** Which version each active contractor accepted (demo data). */
let accepted: Record<string, Record<TermsId, number>> = { C1: { agreement: 3, rules: 2 }, C2: { agreement: 3, rules: 2 }, C3: { agreement: 2, rules: 1 }, C4: { agreement: 3, rules: 2 }, C5: { agreement: 3, rules: 2 }, C6: { agreement: 2, rules: 2 }, C7: { agreement: 3, rules: 2 } };
const subs = new Set<() => void>(); let snap = { state, accepted };
const emit = () => { snap = { state, accepted }; subs.forEach(f => f()); };
export const useTerms = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => snap);
function publish(id: TermsId, sections: Section[], change: string) {
  const d = state[id];
  state = { ...state, [id]: { ...d, version: d.version + 1, published: nowStamp(), by: ME_NAME, change, sections, history: [{ version: d.version, published: d.published, by: d.by, change: d.change, sections: d.sections }, ...d.history] } };
  emit();
}

export function ContractorTerms() {
  const s = useStore(); const { state: st, accepted: acc } = useTerms();
  const [tab, setTab] = useState<TermsId>('agreement'); const [edit, setEdit] = useState(false); const [view, setView] = useState<Version | null>(null);
  const d = st[tab];
  const active = CONTRACTORS.filter(c => c.status !== 'Removed');
  const done = active.filter(c => (acc[c.id]?.[tab] ?? 0) >= d.version);
  return <Card title="Contractor agreement and rules" sub="What contractors agree to when they join LSP. Publish a new version and every contractor is asked to accept it."
    action={<Tabs value={tab} onChange={(v: TermsId) => { setTab(v); setEdit(false); }} items={[{ id: 'agreement', label: 'Agreement' }, { id: 'rules', label: 'Safety & conduct rules' }]} />}>
    <div className="grid g3">
      <Stat tone="brand" label="Current version" value={`Version ${d.version}`} sub={`${d.published} · ${d.by}`} />
      <Stat tone={done.length === active.length ? 'ok' : 'warn'} label="Contractors accepted it" value={`${done.length} of ${active.length}`} sub={done.length === active.length ? 'everyone' : `${active.length - done.length} still to accept`} />
      <Stat label="Last change" value={<span style={{ fontSize: 13, fontWeight: 600 }}>{d.change}</span>} />
    </div>
    {edit ? <Editor doc={d} onCancel={() => setEdit(false)} onPublish={(sections, change) => { publish(tab, sections, change); s.log(`Published ${d.title.toLowerCase()} version ${d.version + 1}: ${change}`, 'Settings'); s.toast(`Version ${d.version + 1} published. Contractors are asked to accept it.`); setEdit(false); }} />
      : <>
        <div className="terms">{d.sections.map((x, i) => <div key={x.h + i} className="terms-i"><span className="terms-n">{i + 1}</span><div className="stack"><b>{x.h}</b><span>{x.t}</span></div></div>)}</div>
        <div className="flex"><Btn icon={<Pencil size={16} />} onClick={() => setEdit(true)}>Edit and publish a new version</Btn></div>
      </>}
    <div className="grid g2">
      <div className="col" style={{ gap: 8 }}><b className="h2" style={{ fontSize: 13 }}>Earlier versions</b>
        {[{ version: d.version, published: d.published, by: d.by, change: d.change, sections: d.sections }, ...d.history].map(v => <div key={v.version} className="lrow"><span className="tile t-brand" style={{ width: 30, height: 30 }}><ScrollText size={14} /></span><div className="stack grow"><b>Version {v.version}{v.version === d.version ? ' · current' : ''}</b><span className="caption">{v.published.split(',')[0]} · {v.by} · {v.change}</span></div><Btn sm kind="ghost" icon={<Eye size={14} />} onClick={() => setView(v)}>View</Btn></div>)}
      </div>
      <div className="col" style={{ gap: 8 }}><b className="h2" style={{ fontSize: 13 }}>Contractors</b>
        <div className="tablewrap"><table className="t"><thead><tr><th>Contractor</th><th>Accepted</th></tr></thead><tbody>
          {active.map(c => { const v = acc[c.id]?.[tab] ?? 0; return <tr key={c.id} className="static" onClick={() => s.go('contractors', c.id)}><td><span className="stack"><b className="strong">{c.name}</b><span className="caption">{c.trade}</span></span></td><td>{v >= d.version ? <Chip tone="ok">Version {v}</Chip> : <Chip tone="warn">Waiting · has version {v}</Chip>}</td></tr>; })}
        </tbody></table></div>
      </div>
    </div>
    {view && <Modal wide title={`${d.title} · version ${view.version}`} sub={`Published ${view.published} by ${view.by}`} onClose={() => setView(null)} footer={<Btn onClick={() => setView(null)}>Close</Btn>}>
      <Note>What changed: {view.change}</Note>
      <div className="terms">{view.sections.map((x, i) => <div key={x.h + i} className="terms-i"><span className="terms-n">{i + 1}</span><div className="stack"><b>{x.h}</b><span>{x.t}</span></div></div>)}</div>
    </Modal>}
  </Card>;
}

function Editor({ doc, onCancel, onPublish }: { doc: TermsDoc; onCancel: () => void; onPublish: (s: Section[], change: string) => void }) {
  const [list, setList] = useState<Section[]>(doc.sections.map(x => ({ ...x })));
  const [change, setChange] = useState(''); const [confirm, setConfirm] = useState(false);
  const set = (i: number, p: Partial<Section>) => setList(l => l.map((x, k) => k === i ? { ...x, ...p } : x));
  const move = (i: number, by: number) => setList(l => { const n = [...l]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); return n; });
  const same = JSON.stringify(list) === JSON.stringify(doc.sections);
  const ok = !same && change.trim() && list.length > 0 && list.every(x => x.h.trim() && x.t.trim());
  return <div className="col" style={{ gap: 12 }}>
    {list.map((x, i) => <div key={i} className="lrow" style={{ alignItems: 'flex-start', background: 'var(--bg-subtle)' }}>
      <span className="terms-n" style={{ marginTop: 26 }}>{i + 1}</span>
      <div className="col grow" style={{ gap: 8 }}><Field label="Heading"><Text value={x.h} onChange={v => set(i, { h: v })} /></Field><Field label="Text"><Area value={x.t} onChange={v => set(i, { t: v })} /></Field></div>
      <div className="col" style={{ gap: 4, marginTop: 22 }}>
        <Btn sm kind="ghost" icon={<ArrowUp size={14} />} disabled={i === 0} onClick={() => move(i, -1)} title="Move up">{''}</Btn>
        <Btn sm kind="ghost" icon={<ArrowDown size={14} />} disabled={i === list.length - 1} onClick={() => move(i, 1)} title="Move down">{''}</Btn>
        <Btn sm kind="ghost" icon={<Trash2 size={14} />} onClick={() => setList(l => l.filter((_, k) => k !== i))} title="Remove">{''}</Btn>
      </div>
    </div>)}
    {!list.length && <Empty>No sections. Add one.</Empty>}
    <div><Btn sm kind="outline" icon={<Plus size={14} />} onClick={() => setList(l => [...l, { h: '', t: '' }])}>Add a section</Btn></div>
    <Field label="What changed (contractors see this)"><Text value={change} onChange={setChange} placeholder="e.g. Parts over £50 need a receipt with the invoice" /></Field>
    <div className="flex"><Btn kind="outline" onClick={onCancel}>Cancel</Btn><Btn icon={<Send size={16} />} disabled={!ok} onClick={() => setConfirm(true)}>Publish version {doc.version + 1}</Btn></div>
    {confirm && <Modal title={`Publish version ${doc.version + 1}?`} sub="Every contractor is asked to read and accept it in their portal. New contractors see it when they join. The old version is kept." onClose={() => setConfirm(false)}
      footer={<><Btn kind="outline" onClick={() => setConfirm(false)}>Cancel</Btn><Btn icon={<Send size={16} />} onClick={() => onPublish(list.map(x => ({ h: x.h.trim(), t: x.t.trim() })), change.trim())}>Publish</Btn></>}>
      <Note>What changed: {change}</Note>
    </Modal>}
  </div>;
}
