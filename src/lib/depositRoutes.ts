export const depositCustomersPath = '/deposit-customers';
export const pledgePath = (id: number | null = null) => id === null ? '/pledges' : `/pledges/${id}`;
export const isPledgePath = (path: string) => /^\/pledges(?:\/\d+)?\/?$/i.test(path);
