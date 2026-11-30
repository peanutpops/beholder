import { useEffect, useState } from 'react';
import { fetchHealth } from '../services/api';

type PageStatus = 'loading' | 'ok' | 'db-down' | 'api-down';

const MESSAGES: Record<PageStatus, string> = {
  loading: 'Verificando… (o Render pode levar até 1 minuto para acordar)',
  ok: 'API OK · Banco OK',
  'db-down': 'API OK · Banco fora do ar',
  'api-down': 'API fora do ar',
};

export default function Health() {
  const [status, setStatus] = useState<PageStatus>('loading');

  useEffect(() => {
    fetchHealth()
      .then(setStatus)
      .catch(() => setStatus('api-down'));
  }, []);

  return <p>{MESSAGES[status]}</p>;
}
