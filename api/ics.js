const PRIVATE = /^(localhost|.*\.local|.*\.internal|\d{1,3}(\.\d{1,3}){3}|\[.*\])$/i;

export async function GET(request) {
  const raw = new URL(request.url).searchParams.get('url') ?? '';
  let target;
  try {
    target = new URL(raw.replace(/^webcal:\/\//i, 'https://'));
  } catch {
    return new Response('Ongeldige link', { status: 400 });
  }
  if (target.protocol !== 'https:' || PRIVATE.test(target.hostname)) {
    return new Response('Alleen openbare https-links', { status: 400 });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(target, { signal: ctrl.signal, redirect: 'follow', headers: { accept: 'text/calendar, text/plain, */*' } });
    if (!res.ok) return new Response('Agenda gaf een fout', { status: 502 });
    const text = await res.text();
    if (text.length > 8_000_000 || !text.includes('BEGIN:VCALENDAR')) return new Response('Geen iCal-agenda', { status: 422 });
    return new Response(text, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' } });
  } catch {
    return new Response('Agenda niet bereikbaar', { status: 504 });
  } finally {
    clearTimeout(timer);
  }
}
