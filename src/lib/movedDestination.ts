import { redirects } from '../../vercel.json';

interface LocationParts {
  pathname: string;
  search: string;
  hash: string;
}

export function movedDestination({ pathname, search, hash }: LocationParts) {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(search);
  const rule = redirects.find(entry => entry.source === path &&
    (!entry.has || entry.has.every(({ key, value }) => params.get(key) === value)));
  if (rule) return rule.destination + search + hash;
  const user = pathname.match(/^\/admin\/users\/([^/]+)\/*$/i);
  const legacy = redirects.find(entry => entry.source === '/admin/users/:userId');
  return user && legacy ? legacy.destination.replace(':userId', () => user[1]) + search + hash : null;
}
