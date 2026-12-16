// The ONLY place that knows where the backend lives.
// Local static server (port 5173) talks to backend on 8081; Vercel Services uses the current origin (/api/...).
const isLocalStatic = typeof location !== 'undefined'
  && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
  && location.port === '5173';
const origin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
  ? location.origin
  : '';
export const API_BASE = isLocalStatic ? 'http://localhost:8081' : origin;
