import { useState } from 'react';
import { I } from '../config.js';
import Ic from './Icon.jsx';
import { errMsg, safeLink, today } from '../lib/utils.js';

/* Voyages de Matthieu et Azéline : programme, réservations, budget, envies. */

export const KINDS = { activite: 'Activité', repas: 'Repas', logement: 'Logement', transport: 'Transport', depense: 'Dépense' };

const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fmtDay = (s, opts) => parse(s).toLocaleDateString('fr-CA', opts || { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtTrip = (t) => {
  if (!t.start) return 'Pas encore de dates';
  const o = { day: 'numeric', month: 'short' };
  const end = fmtDay(t.end, { ...o, year: 'numeric' });
  return t.start === t.end ? end : 'Du ' + fmtDay(t.start, o) + ' au ' + end;
};
export const money = (v, currency) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency, maximumFractionDigits: v % 1 ? 2 : 0 }).format(v);
export const tripDays = (t) => {
  const out = [];
  if (!t.start) return out;
  for (const d = parse(t.start); iso(d) <= t.end && out.length < 60; d.setDate(d.getDate() + 1)) out.push(iso(d));
  return out;
};
export const emptyTrip = () => ({ title: '', city: '', start: '', end: '', currency: 'CAD', budget: '', note: '' });
const emptyItem = (tripId, patch) => ({ tripId, kind: 'activite', title: '', day: '', time: '', amount: '', booked: false, link: '', note: '', ...patch });

/* Formulaire commun : validation, envoi, suppression en deux temps */
function Form({ title, value, check, onSave, onDelete, onCancel, deleteLabel, children }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(errMsg(e)); setBusy(false); } };
  const submit = (e) => {
    e.preventDefault();
    const bad = check(value);
    if (bad) { setErr(bad); return; }
    run(() => onSave(value));
  };
  return (
    <form className="subbox" onSubmit={submit} noValidate>
      <p className="lbl" style={{ margin: 0 }}>{title}</p>
      {children}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="pill" type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      <button className="pill ghost" type="button" onClick={onCancel}>Annuler</button>
      {value.id && (confirm
        ? <button className="pill danger" type="button" disabled={busy} onClick={() => run(() => onDelete(value.id))}>Confirmer la suppression</button>
        : <button className="pill ghost" type="button" onClick={() => setConfirm(true)}><Ic d={I.trash} /> {deleteLabel}</button>)}
    </form>
  );
}

const Field = ({ label, children }) => <label className="field"><span className="lbl">{label}</span>{children}</label>;
const badAmount = (v) => v !== '' && v != null && !(Number(String(v).replace(',', '.')) >= 0);

function TripForm({ trip, onSave, onDelete, onCancel }) {
  const [f, setF] = useState({ ...trip, budget: trip.budget ?? '' });
  const set = (k, v) => setF((x) => {
    const n = { ...x, [k]: v };
    if (k === 'start' && (!v || n.end < v)) n.end = v;
    return n;
  });
  const check = (v) => (!v.title.trim() ? 'Donnez un nom au voyage.' : v.end < v.start ? 'Le retour doit être après le départ.' : badAmount(v.budget) ? 'Budget : un nombre positif.' : '');
  return (
    <Form title={f.id ? 'Modifier le voyage' : 'Nouveau voyage'} value={f} check={check} onSave={onSave} onDelete={onDelete} onCancel={onCancel} deleteLabel="Supprimer ce voyage">
      <Field label="Nom"><input type="text" value={f.title} placeholder="Ex. Road trip des fêtes" onChange={(e) => set('title', e.target.value)} /></Field>
      <Field label="Ville ou région"><input type="text" value={f.city} placeholder="Ex. Toronto" onChange={(e) => set('city', e.target.value)} /></Field>
      <div className="st-dates">
        <Field label="Départ"><input type="date" value={f.start} onChange={(e) => set('start', e.target.value)} /></Field>
        <Field label="Retour"><input type="date" value={f.end} min={f.start} disabled={!f.start} onChange={(e) => set('end', e.target.value)} /></Field>
      </div>
      <p className="muted" style={{ margin: 0 }}>Sans dates, le voyage est rangé dans vos envies.</p>
      <div className="st-dates">
        <Field label="Budget à deux"><input type="text" inputMode="decimal" value={f.budget} onChange={(e) => set('budget', e.target.value)} /></Field>
        <div className="field"><span className="lbl">Monnaie</span>
          <div className="opts">{['CAD', 'EUR', 'USD'].map((c) => <button type="button" key={c} className="chip" aria-pressed={f.currency === c} onClick={() => set('currency', c)}>{c}</button>)}</div>
        </div>
      </div>
      <Field label="Note"><textarea rows="2" value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
    </Form>
  );
}

function ItemForm({ item, trip, onSave, onDelete, onCancel }) {
  const [f, setF] = useState({ ...item, amount: item.amount ?? '' });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const days = tripDays(trip);
  const check = (v) => (!v.title.trim() ? 'Donnez un titre.' : badAmount(v.amount) ? 'Montant : un nombre positif.' : '');
  return (
    <Form title={f.id ? 'Modifier' : 'Ajouter au voyage'} value={f} check={check} onSave={onSave} onDelete={onDelete} onCancel={onCancel} deleteLabel="Supprimer">
      <div className="opts">{Object.entries(KINDS).map(([k, l]) => <button type="button" key={k} className="chip" aria-pressed={f.kind === k} onClick={() => set('kind', k)}>{l}</button>)}</div>
      <Field label="Titre"><input type="text" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
      {days.length > 0 && (
        <div className="st-dates">
          <Field label="Jour">
            <select value={f.day} onChange={(e) => set('day', e.target.value)}>
              <option value="">Pas encore placé</option>
              {f.day && !days.includes(f.day) && <option value={f.day}>{fmtDay(f.day)} (hors dates)</option>}
              {days.map((d) => <option key={d} value={d}>{fmtDay(d, { weekday: 'short', day: 'numeric', month: 'short' })}</option>)}
            </select>
          </Field>
          <Field label="Heure"><input type="time" value={f.time} disabled={!f.day} onChange={(e) => set('time', e.target.value)} /></Field>
        </div>
      )}
      <Field label={'Montant (' + trip.currency + ')'}><input type="text" inputMode="decimal" value={f.amount} onChange={(e) => set('amount', e.target.value)} /></Field>
      <label className="check"><input type="checkbox" checked={f.booked} onChange={(e) => set('booked', e.target.checked)} /> Réservé</label>
      <Field label="Lien (réservation, site)"><input type="text" value={f.link} onChange={(e) => set('link', e.target.value)} /></Field>
      <Field label="Note"><textarea rows="2" value={f.note} placeholder="Adresse, numéro de confirmation, heure d'arrivée…" onChange={(e) => set('note', e.target.value)} /></Field>
    </Form>
  );
}

function Items({ items, currency, onEdit, showDay }) {
  return (
    <ul className="stays">
      {items.map((it) => (
        <li key={it.id} className="titem">
          <button type="button" className="stay" onClick={() => onEdit(it)}>
            <span className={'stay-bar k-' + it.kind} />
            <span className="stay-body">
              <b>{it.title}</b>
              <small>{[showDay && it.day ? fmtDay(it.day, { day: 'numeric', month: 'short' }) : '', it.time, KINDS[it.kind], it.amount != null ? money(it.amount, currency) : '', it.booked ? '✓ réservé' : ''].filter(Boolean).join(' · ')}</small>
              {it.note && <span className="stay-note">{it.note}</span>}
            </span>
            <Ic d={I.edit} size={18} />
          </button>
          {safeLink(it.link) && <a className="link-btn" href={safeLink(it.link)} target="_blank" rel="noreferrer">Ouvrir le lien</a>}
        </li>
      ))}
    </ul>
  );
}

const byTime = (a, b) => (a.day || '9').localeCompare(b.day || '9') || (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title);

function TripView({ trip, onEditTrip, onSaveItem, onDeleteItem }) {
  const [tab, setTab] = useState('plan');
  const [form, setForm] = useState(null);
  const days = tripDays(trip);
  const items = trip.items.slice().sort(byTime);
  const spent = items.reduce((s, x) => s + Math.round((x.amount || 0) * 100), 0) / 100;
  const bookings = items.filter((x) => x.kind === 'logement' || x.kind === 'transport' || x.booked);
  const ideas = items.filter((x) => !days.includes(x.day) && !['logement', 'transport', 'depense'].includes(x.kind));
  const add = (patch) => setForm(emptyItem(trip.id, patch));

  if (form) {
    return <ItemForm item={form} trip={trip} onCancel={() => setForm(null)}
      onSave={async (it) => { await onSaveItem(it); setForm(null); }} onDelete={async (id) => { await onDeleteItem(id); setForm(null); }} />;
  }
  return (
    <>
      <p className="muted" style={{ margin: 0 }}>{[trip.city, fmtTrip(trip)].filter(Boolean).join(' · ')}</p>
      {trip.note && <p className="desc">{trip.note}</p>}
      <button type="button" className="link-btn" onClick={onEditTrip}>Modifier le voyage</button>
      <div className="tabs" role="tablist">
        {[['plan', 'Programme'], ['resa', 'Résas'], ['budget', 'Budget'], ['envies', 'Envies']].map(([k, l]) => (
          <button type="button" role="tab" key={k} aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'plan' && (days.length ? days.map((d, i) => (
        <section key={d} className="tday">
          <p className="lbl">Jour {i + 1} · {fmtDay(d)}</p>
          <Items items={items.filter((x) => x.day === d && x.kind !== 'depense')} currency={trip.currency} onEdit={setForm} />
          <button type="button" className="link-btn" onClick={() => add({ day: d })}>+ Ajouter à ce jour</button>
        </section>
      )) : <p className="muted">Ajoutez des dates au voyage pour construire le programme jour par jour.</p>)}

      {tab === 'resa' && (<>
        {bookings.length ? <Items items={bookings} currency={trip.currency} onEdit={setForm} showDay /> : <p className="muted">Aucun logement ni transport pour l'instant.</p>}
        <button type="button" className="pill" onClick={() => add({ kind: 'logement' })}><Ic d={I.plus} /> Ajouter une réservation</button>
      </>)}

      {tab === 'budget' && (<>
        <div className="box">
          <div className="big">{money(spent, trip.currency)}</div>
          <p className="small">{trip.budget == null ? 'Aucun budget fixé'
            : spent <= trip.budget ? 'sur ' + money(trip.budget, trip.currency) + ' · reste ' + money(Math.round((trip.budget - spent) * 100) / 100, trip.currency)
            : 'sur ' + money(trip.budget, trip.currency) + ' · dépassé de ' + money(Math.round((spent - trip.budget) * 100) / 100, trip.currency)}</p>
        </div>
        <dl className="facts">
          {Object.entries(KINDS).map(([k, l]) => {
            const s = items.filter((x) => x.kind === k).reduce((a, x) => a + (x.amount || 0), 0);
            return s > 0 ? <div key={k} style={{ display: 'contents' }}><dt>{l}</dt><dd>{money(Math.round(s * 100) / 100, trip.currency)}</dd></div> : null;
          })}
        </dl>
        <Items items={items.filter((x) => x.amount != null)} currency={trip.currency} onEdit={setForm} showDay />
        <button type="button" className="pill" onClick={() => add({ kind: 'depense' })}><Ic d={I.plus} /> Ajouter une dépense</button>
      </>)}

      {tab === 'envies' && (<>
        {ideas.length ? <Items items={ideas} currency={trip.currency} onEdit={setForm} /> : <p className="muted">Notez ici les idées pas encore placées dans le programme.</p>}
        <button type="button" className="pill" onClick={() => add({})}><Ic d={I.plus} /> Ajouter une envie</button>
      </>)}
    </>
  );
}

export default function TripsSheet({ data, openId, setOpenId, onClose, onSaveTrip, onDeleteTrip, onSaveItem, onDeleteItem, onExplore }) {
  const [form, setForm] = useState(null);
  const trip = data.trips.find((t) => t.id === openId);
  const now = today();
  const groups = [
    ['À venir', data.trips.filter((t) => t.start && t.end >= now)],
    ['Envies', data.trips.filter((t) => !t.start)],
    ['Passés', data.trips.filter((t) => t.start && t.end < now).reverse()],
  ];
  return (
    <div className="sheet" role="dialog" aria-label="Voyages">
      <div className="sheet-bar">
        {trip && !form && <button className="circle" type="button" aria-label="Retour aux voyages" onClick={() => setOpenId(null)}><Ic d={I.back} /></button>}
        <h2 className="grow">{trip ? trip.title : 'Voyages'}</h2>
        <button className="circle" type="button" aria-label="Fermer" onClick={onClose}><Ic d={I.close} /></button>
      </div>
      <div className="content">
        {!data.available ? <p className="err">Les voyages ne sont pas encore activés : exécutez supabase/migrations/008_voyages.sql dans Supabase.</p>
          : form ? (
            <TripForm trip={form} onCancel={() => setForm(null)}
              onSave={async (t) => { const id = await onSaveTrip(t); setForm(null); setOpenId(id); }}
              onDelete={async (id) => { await onDeleteTrip(id); setForm(null); setOpenId(null); }} />
          ) : trip ? (
            <TripView key={trip.id} trip={trip} onEditTrip={() => setForm(trip)} onSaveItem={onSaveItem} onDeleteItem={onDeleteItem} />
          ) : (<>
            <p className="muted" style={{ margin: 0 }}><Ic d={I.lock} size={14} /> Visible seulement par Matthieu et Azéline.</p>
            {data.error && <p className="err">{errMsg(data.error)}</p>}
            <button className="pill" type="button" onClick={() => setForm(emptyTrip())}><Ic d={I.plus} /> Nouveau voyage</button>
            <button className="pill ghost" type="button" onClick={onExplore}>Trouver des idées dans une ville</button>
            {data.loading && !data.trips.length && <p className="muted">Chargement…</p>}
            {groups.filter((g) => g[1].length).map(([label, list]) => (
              <section key={label}>
                <p className="lbl">{label}</p>
                <ul className="stays">
                  {list.map((t) => (
                    <li key={t.id}>
                      <button type="button" className="stay" onClick={() => setOpenId(t.id)}>
                        <span className="stay-bar k-activite" />
                        <span className="stay-body"><b>{t.title}</b><small>{[t.city, fmtTrip(t)].filter(Boolean).join(' · ')}</small></span>
                        <span className="go"><Ic d={I.back} size={18} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>)}
      </div>
    </div>
  );
}
