import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Sem `globals: true`, o Testing Library não desmonta sozinho o que cada teste renderizou.
afterEach(cleanup);
