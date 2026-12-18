import { createHmac, timingSafeEqual } from 'node:crypto';

export const resultIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const accessLifetime = 30 * 24 * 60 * 60;
const accessName = id => '__Secure-assessment-' + id;

function sign(id, expires, secret) {
  return createHmac('sha256', secret).update('assessment-result:v1:' + id + ':' + expires).digest('hex');
}

export function resultCookie(id, secret) {
  const expires = Math.floor(Date.now() / 1000) + accessLifetime;
  return accessName(id) + '=' + expires + '.' + sign(id, expires, secret)
    + '; Path=/api/assessment-result; Max-Age=' + accessLifetime + '; Secure; HttpOnly; SameSite=Strict';
}

export function canReadResult(request, id, secret) {
  if (!secret) return false;
  const prefix = accessName(id) + '=';
  const cookie = request.headers.get('cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(prefix))?.slice(prefix.length);
  const match = /^(\d{1,12})\.([a-f0-9]{64})$/.exec(cookie ?? '');
  if (!match || Number(match[1]) <= Date.now() / 1000) return false;
  return timingSafeEqual(Buffer.from(match[2], 'hex'), Buffer.from(sign(id, match[1], secret), 'hex'));
}
