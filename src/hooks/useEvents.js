import { useCallback, useEffect, useRef, useState } from 'react';
import { getEvents } from '../services/eventService';
import { isAbortError } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';

export function useEvents(scope = 'public') {
  const { user, role } = useAuth();
  const userId = scope === 'public' ? undefined : user?.id;
  const includeOwned = scope === 'staff' && role === 'organizer';
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestSeqRef = useRef(0);
  const abortRef = useRef(null);
  const previousRef = useRef(null);

  const fetchEvents = useCallback(async ({ silent = false } = {}) => {
    if (scope !== 'public' && !userId) {
      setEvents([]);
      setLoading(false);
      setError(null);
      return;
    }
    const seq = ++requestSeqRef.current;
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (!silent) {
      setLoading(true);
    }

    try {
      const data = await getEvents({
        signal: controller.signal, scope, userId, includeOwned,
        previous: silent ? previousRef.current : null,
      });
      if (seq !== requestSeqRef.current) return;
      previousRef.current = Array.isArray(data) ? data : [];
      setEvents(previousRef.current);
      setError(null);
    } catch (err) {
      if (isAbortError(err) || seq !== requestSeqRef.current) return;
      setError(err);
    } finally {
      if (seq === requestSeqRef.current && !silent) {
        setLoading(false);
      }
    }
  }, [scope, userId, includeOwned]);

  useEffect(() => {
    previousRef.current = null;
    setEvents([]);
    fetchEvents();
    return () => {
      requestSeqRef.current += 1;
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchEvents]);

  return { events, loading, error, refetch: fetchEvents };
}
