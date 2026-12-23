import { ApiError } from './api'; import { T } from './i18n'; import { Denied } from './files';
export const say = (e: unknown) => (e instanceof Denied ? T.err.camera : e instanceof ApiError ? (e.code === 0 ? T.err.offline : e.code === 502 ? T.err.ai : e.code === 429 ? T.err.ip : e.code === 503 ? T.err.busy : T.err.other) : T.err.other);
export const limited = (e: unknown) => e instanceof ApiError && e.code === 402;
