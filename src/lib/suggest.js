/* Idées à faire dans une ville, tirées d'OpenStreetMap (service Overpass, gratuit et sans clé).
   On ne garde que les lieux documentés (fiche Wikidata) pour éviter le bruit. */
const ENDPOINT = 'https://overpass-api.de/api/interpreter';

const kindOf = (t) => {
  if (t.tourism === 'museum' || t.tourism === 'gallery' || t.historic) return 'culture';
  if (t.tourism === 'viewpoint') return 'vues';
  if (t.leisure === 'park' || t.leisure === 'garden') return 'parcs';
  return 'sorties';
};

const cache = new Map();

export async function fetchIdeas({ lat, lng }, signal) {
  const key = lat.toFixed(3) + ',' + lng.toFixed(3);
  if (cache.has(key)) return cache.get(key);
  const around = '(around:8000,' + lat + ',' + lng + ')["name"]["wikidata"];';
  const query = '[out:json][timeout:25];('
    + 'nwr["tourism"~"^(museum|gallery|viewpoint|attraction|zoo|aquarium|theme_park)$"]' + around
    + 'nwr["leisure"~"^(park|garden)$"]' + around
    + 'nwr["historic"~"^(castle|fort|monument)$"]' + around
    + ');out center 150;';
  const res = await fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ data: query }), signal });
  if (!res.ok) throw new Error('Le service de suggestions est occupé, réessayez dans un instant.');
  const data = await res.json();
  const seen = new Set();
  const ideas = (data.elements || []).map((e) => {
    const t = e.tags || {}, pos = e.center || e;
    return { id: e.type + e.id, name: t['name:fr'] || t.name, cat: kindOf(t), lat: pos.lat, lng: pos.lon,
      // les lieux décrits dans Wikipédia sont en général les plus connus
      score: (t.wikipedia ? 2 : 0) + (t.tourism ? 1 : 0) };
  }).filter((x) => x.name && !seen.has(x.name) && seen.add(x.name))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 40);
  cache.set(key, ideas);
  return ideas;
}
