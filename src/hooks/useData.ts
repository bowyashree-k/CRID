import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Incident, Profile } from '../types';

export function useIncidents() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('incidents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setIncidents((data as Incident[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadIncidents();

    const channel = supabase.channel('incidents-realtime');
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => {
      loadIncidents();
    }).subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadIncidents]);

  return { incidents, loading, error, reload: loadIncidents };
}

export function useProfiles() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setProfiles((data as Profile[]) ?? []);
        setLoading(false);
      });
  }, []);

  return { profiles, loading };
}

export function useCategories() {
  const [categories, setCategories] = useState<{ id: string; name: string; default_severity: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .order('name', { ascending: true })
      .then(({ data }) => {
        setCategories(data ?? []);
        setLoading(false);
      });
  }, []);

  return { categories, loading };
}

export function useDepartments() {
  const [departments, setDepartments] = useState<{ id: string; name: string; description: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('departments')
      .select('*')
      .order('name', { ascending: true })
      .then(({ data }) => {
        setDepartments(data ?? []);
        setLoading(false);
      });
  }, []);

  return { departments, loading };
}
