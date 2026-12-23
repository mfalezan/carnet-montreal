import { useCallback, useEffect, useState } from 'react';
import { fetchTrips } from '../lib/api.js';

/* Voyages. Chargés seulement pour un éditeur, sans cache local (infos privées). */
export function useTrips(enabled) {
  const [trips, setTrips] = useState([]);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchTrips();
      setError(null);
      if (data === null) { setAvailable(false); setTrips([]); return; }
      setAvailable(true);
      setTrips(data);
    } catch (e) { setError(e); throw e; } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (enabled) reload().catch(() => {});
    else setTrips([]);
  }, [enabled, reload]);

  return { trips, available, loading, error, reload };
}
