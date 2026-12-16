import { describe, expect, it } from 'vitest';
import { movedDestination } from '../movedDestination';

describe('Liên kết cũ trong CRM', () => {
  it.each([
    ['/dispatches', 'office', '/dispatches'],
    ['/hub/storage', 'office', '/storage'],
    ['/reference/blog', 'office', '/blog'],
    ['/reference/templates', 'docs', '/'],
    ['/hub/documents', 'docs', '/'],
    ['/hub/card-fees', 'tracuu', '/card-policies'],
    ['/hub/mdsdv', 'tracuu', '/mdsdv'],
    ['/tools/rate-quote', 'tracuu', '/rate-quote'],
    ['/tools/cost-of-funds', 'tracuu', '/cof'],
    ['/reference/service-fees', 'tracuu', '/service-fees'],
    ['/reference/quiz', 'tracuu', '/quiz-bank'],
    ['/loan-progress', 'reports', '/loan-progress'],
    ['/team-kpi', 'reports', '/team-kpi'],
    ['/tools/reports', 'reports', '/hub/reports'],
    ['/department-dashboard', 'reports', '/dashboard'],
    ['/admin', 'reports', '/admin'],
    ['/admin/storage', 'reports', '/admin/storage'],
    ['/admin/users/AbC', 'reports', '/admin/users/AbC'],
    ['/admin/teams', 'reports', '/admin/teams'],
    ['/admin/officers', 'reports', '/admin/business'],
    ['/admin/users', 'reports', '/admin/transactions'],
    ['/admin/kpi/rbo', 'reports', '/admin/kpi/rbo'],
  ])('chuyển %s và giữ tham số', (path, host, dest) => {
    const search = '?tab=transactions&id=12';
    expect(movedDestination({ pathname: path + '/', search, hash: '#row' }))
      .toBe('https://' + host + '.felixhome.tech' + dest + search + '#row');
  });
  it.each(['/dashboard', '/kpi-forecast', '/hub/toi', '/dispatches-other'])('giữ %s trong CRM', pathname => {
    expect(movedDestination({ pathname, search: '?tab=users', hash: '' })).toBeNull();
  });
});
