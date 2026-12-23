import { useEffect, useRef, useState } from 'react';
import { CATS, catColor, I } from '../config.js';
import Ic from './Icon.jsx';
import { searchCities } from '../lib/geocode.js';
import { fetchIdeas } from '../lib/suggest.js';
import { distance, fmtDist } from '../lib/geo.js';
import { errMsg, gmapsUrl, norm } from '../lib/utils.js';

/* « Ailleurs » : pour une ville, nos adresses d'abord, puis des idées publiques.
   `state` vit dans l'app pour retrouver la ville après avoir ouvert une fiche. */
export default function ExploreSheet({ state, setState, places, trips, isEditor, onPick, onAdd, onClose, toast }) {
  const { city } = state;
  const [q, setQ] = useState('');
  const [cities, setCities] = useState(null);
  const [ideas, setIdeas] = useState(null);
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const [picking, setPicking] = useState(null); // idée en attente du choix d'un voyage
  const ctrl = useRef(null);

  const search = async (e) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setErr('');
    try { setCities(await searchCities(q.trim())); } catch (er) { setErr(errMsg(er)); }
  };

  useEffect(() => {
    if (!city) return undefined;
    ctrl.current = new AbortController();
    setIdeas(null); setErr('');
    fetchIdeas(city, ctrl.current.signal).then(setIdeas).catch((e) => { if (e.name !== 'AbortError') { setIdeas([]); setErr(errMsg(e)); } });
    return () => ctrl.current.abort();
  }, [city, tries]);

  const ours = city ? places.map((p) => ({ ...p, far: distance(city, p) })).filter((p) => p.far <= 25000).sort((a, b) => a.far - b.far) : [];
  const known = new Set(ours.map((p) => norm(p.name)));
  const open = trips.filter((t) => !t.end || t.end >= new Date().toISOString().slice(0, 10));

  const add = async (idea, tripId) => {
    try { await onAdd(idea, tripId, city); setPicking(null); toast('Ajouté aux envies du voyage'); } catch (er) { toast(errMsg(er)); }
  };

  return (
    <div className="sheet" role="dialog" aria-label="Ailleurs">
      <div className="sheet-bar">
        <h2>Ailleurs</h2>
        <button className="circle" type="button" aria-label="Fermer" onClick={onClose}><Ic d={I.close} /></button>
      </div>
      <div className="content">
        <form className="searchrow" onSubmit={search}>
          <label className="search"><Ic d={I.search} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Une ville : Toronto, Boston…" aria-label="Chercher une ville" enterKeyHint="search" />
          </label>
          <button type="submit" className="chip">Chercher</button>
        </form>
        {cities && (cities.length ? (
          <ul className="list">
            {cities.map((c) => (
              <li key={c.id}><button type="button" className="lrow city" onClick={() => { setState({ city: c }); setCities(null); setQ(''); }}>
                <span><span className="lname">{c.name}</span><span className="lmeta">{c.sub}</span></span>
              </button></li>
            ))}
          </ul>
        ) : <p className="muted">Aucune ville trouvée.</p>)}

        {city && (<>
          <h3 className="h-sec">{city.name}</h3>
          <p className="lbl">Nos adresses</p>
          {ours.length ? (
            <ul className="list">
              {ours.map((p) => (
                <li key={p.id}><button type="button" className="lrow" onClick={() => onPick(p.id)}>
                  <span className="lthumb" style={{ '--c': catColor(p.cat) }}>{p.cover ? <img src={p.cover.thumb} alt="" loading="lazy" /> : <Ic d={I[p.cat]} size={24} />}</span>
                  <span><span className="lname">{p.name}</span><span className="lmeta">{(CATS[p.cat] || {}).label} · {fmtDist(p.far)} du centre</span></span>
                </button></li>
              ))}
            </ul>
          ) : <p className="muted" style={{ margin: 0 }}>Aucune adresse à nous ici pour l'instant.</p>}

          <p className="lbl">Des idées (pas testées par nous)</p>
          {ideas === null && <p className="muted">Recherche d'idées…</p>}
          {err && <p className="err">{err} <button type="button" className="link-btn" onClick={() => setTries(tries + 1)}>Réessayer</button></p>}
          {ideas && !ideas.length && !err && <p className="muted">Rien trouvé autour du centre.</p>}
          {ideas && ideas.length > 0 && (
            <ul className="list">
              {ideas.filter((x) => !known.has(norm(x.name))).map((x) => (
                <li key={x.id} className="idea">
                  <span className="lthumb" style={{ '--c': catColor(x.cat) }}><Ic d={I[x.cat]} size={24} /></span>
                  <span style={{ minWidth: 0 }}>
                    <span className="lname">{x.name}</span>
                    <span className="lmeta">{CATS[x.cat].label} · {fmtDist(distance(city, x))} du centre</span>
                    <span className="idea-btns">
                      <a className="link-btn" href={gmapsUrl(x)} target="_blank" rel="noreferrer">Itinéraire</a>
                      {isEditor && <button type="button" className="link-btn" onClick={() => setPicking(picking === x.id ? null : x.id)}>Ajouter à un voyage</button>}
                    </span>
                    {picking === x.id && (
                      <span className="opts">
                        {open.map((t) => <button type="button" key={t.id} className="chip" onClick={() => add(x, t.id)}>{t.title}</button>)}
                        <button type="button" className="chip" onClick={() => add(x, null)}>+ Nouveau : {city.name}</button>
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="muted" style={{ fontSize: 12 }}>Idées : © contributeurs OpenStreetMap.</p>
        </>)}
      </div>
    </div>
  );
}
