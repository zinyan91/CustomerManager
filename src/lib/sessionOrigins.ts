export const crmOrigin = 'https://crm.felixhome.tech';
export const sessionKey = 'felix-auth-v1';
export const sessionClients = new Set(
  ['office', 'docs', 'tracuu', 'reports'].map(name => 'https://' + name + '.felixhome.tech')
);
