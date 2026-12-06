import type { AllCurrencyCode } from '../../lib/currencyConversion';

interface CurrencyFlagProps {
  code: AllCurrencyCode;
  className?: string;
}

export function CurrencyFlag({ code, className = 'w-6 h-4 rounded-[3px] border border-line/70 shrink-0' }: CurrencyFlagProps) {
  switch (code) {
    case 'VND':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#DA251D" />
          <polygon points="12,3.2 13.3,7.1 17.4,7.1 14.1,9.5 15.3,13.4 12,11 8.7,13.4 9.9,9.5 6.6,7.1 10.7,7.1" fill="#FFFF00" />
        </svg>
      );
    case 'USD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="0" width="24" height="2.3" fill="#B22234" />
          <rect y="4.6" width="24" height="2.3" fill="#B22234" />
          <rect y="9.2" width="24" height="2.3" fill="#B22234" />
          <rect y="13.7" width="24" height="2.3" fill="#B22234" />
          <rect width="10.5" height="9.2" fill="#3C3B6E" />
          <circle cx="3" cy="2.5" r="0.7" fill="#FFFFFF" />
          <circle cx="7" cy="2.5" r="0.7" fill="#FFFFFF" />
          <circle cx="5" cy="4.6" r="0.7" fill="#FFFFFF" />
          <circle cx="3" cy="6.7" r="0.7" fill="#FFFFFF" />
          <circle cx="7" cy="6.7" r="0.7" fill="#FFFFFF" />
        </svg>
      );
    case 'EUR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#003399" />
          <circle cx="12" cy="3.2" r="0.7" fill="#FFCC00" />
          <circle cx="15.4" cy="4.6" r="0.7" fill="#FFCC00" />
          <circle cx="16.8" cy="8" r="0.7" fill="#FFCC00" />
          <circle cx="15.4" cy="11.4" r="0.7" fill="#FFCC00" />
          <circle cx="12" cy="12.8" r="0.7" fill="#FFCC00" />
          <circle cx="8.6" cy="11.4" r="0.7" fill="#FFCC00" />
          <circle cx="7.2" cy="8" r="0.7" fill="#FFCC00" />
          <circle cx="8.6" cy="4.6" r="0.7" fill="#FFCC00" />
        </svg>
      );
    case 'GBP':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#012169" />
          <line x1="0" y1="0" x2="24" y2="16" stroke="#FFFFFF" strokeWidth="2.8" />
          <line x1="24" y1="0" x2="0" y2="16" stroke="#FFFFFF" strokeWidth="2.8" />
          <line x1="0" y1="0" x2="24" y2="16" stroke="#C8102E" strokeWidth="1.2" />
          <line x1="24" y1="0" x2="0" y2="16" stroke="#C8102E" strokeWidth="1.2" />
          <rect x="9.5" width="5" height="16" fill="#FFFFFF" />
          <rect y="5.5" width="24" height="5" fill="#FFFFFF" />
          <rect x="10.5" width="3" height="16" fill="#C8102E" />
          <rect y="6.5" width="24" height="3" fill="#C8102E" />
        </svg>
      );
    case 'JPY':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.4" fill="#BC002D" />
        </svg>
      );
    case 'CNY':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#DE2910" />
          <polygon points="5.2,2.4 5.9,4.5 8.1,4.5 6.3,5.8 7,7.9 5.2,6.6 3.4,7.9 4.1,5.8 2.3,4.5 4.5,4.5" fill="#FFDE00" />
          <circle cx="9.6" cy="2.6" r="0.65" fill="#FFDE00" />
          <circle cx="10.8" cy="4.4" r="0.65" fill="#FFDE00" />
          <circle cx="10.8" cy="6.6" r="0.65" fill="#FFDE00" />
          <circle cx="9.6" cy="8.4" r="0.65" fill="#FFDE00" />
        </svg>
      );
    case 'KRW':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="3.6" fill="#CD2E3A" />
          <path d="M8.4,8 A3.6,3.6 0 0,0 15.6,8 A1.8,1.8 0 0,0 12,8 A1.8,1.8 0 0,1 8.4,8 Z" fill="#0047A0" />
          <line x1="4" y1="4.5" x2="6.5" y2="2.5" stroke="#000000" strokeWidth="1.2" />
          <line x1="17.5" y1="2.5" x2="20" y2="4.5" stroke="#000000" strokeWidth="1.2" />
          <line x1="4" y1="11.5" x2="6.5" y2="13.5" stroke="#000000" strokeWidth="1.2" />
          <line x1="17.5" y1="13.5" x2="20" y2="11.5" stroke="#000000" strokeWidth="1.2" />
        </svg>
      );
    case 'AUD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#012169" />
          <rect x="4.5" width="2" height="8" fill="#FFFFFF" />
          <rect y="3" width="11" height="2" fill="#FFFFFF" />
          <rect x="5" width="1" height="8" fill="#C8102E" />
          <rect y="3.5" width="11" height="1" fill="#C8102E" />
          <circle cx="18" cy="4.5" r="0.9" fill="#FFFFFF" />
          <circle cx="20.5" cy="7.5" r="0.8" fill="#FFFFFF" />
          <circle cx="17.5" cy="11.5" r="0.9" fill="#FFFFFF" />
          <circle cx="5.5" cy="12" r="1.2" fill="#FFFFFF" />
        </svg>
      );
    case 'CAD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect width="6" height="16" fill="#D80621" />
          <rect x="18" width="6" height="16" fill="#D80621" />
          <polygon points="12,3 13.1,6.2 16,5.6 14.2,8.4 16,10.2 12.8,10.2 12,13 11.2,10.2 8,10.2 9.8,8.4 8,5.6 10.9,6.2" fill="#D80621" />
        </svg>
      );
    case 'CHF':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#D52B1E" />
          <rect x="10.5" y="3.5" width="3" height="9" fill="#FFFFFF" />
          <rect x="7.5" y="6.5" width="9" height="3" fill="#FFFFFF" />
        </svg>
      );
    case 'SGD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="8" fill="#EF3340" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <circle cx="5.5" cy="4" r="2.4" fill="#FFFFFF" />
          <circle cx="6.4" cy="4" r="2" fill="#EF3340" />
          <circle cx="8.2" cy="2.6" r="0.55" fill="#FFFFFF" />
          <circle cx="9.6" cy="3.8" r="0.55" fill="#FFFFFF" />
          <circle cx="8.2" cy="5.2" r="0.55" fill="#FFFFFF" />
        </svg>
      );
    case 'HKD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#DE2910" />
          <circle cx="12" cy="6" r="1.4" fill="#FFFFFF" />
          <circle cx="14" cy="8" r="1.4" fill="#FFFFFF" />
          <circle cx="12" cy="10" r="1.4" fill="#FFFFFF" />
          <circle cx="10" cy="8" r="1.4" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="0.9" fill="#DE2910" />
        </svg>
      );
    case 'TWD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FE0000" />
          <rect width="12" height="8.5" fill="#000095" />
          <circle cx="6" cy="4.25" r="2.1" fill="#FFFFFF" />
        </svg>
      );
    case 'THB':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#A51931" />
          <rect y="2.6" width="24" height="10.8" fill="#FFFFFF" />
          <rect y="5.2" width="24" height="5.6" fill="#2D2A4A" />
        </svg>
      );
    case 'MYR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="0" width="24" height="2.3" fill="#CC0001" />
          <rect y="4.6" width="24" height="2.3" fill="#CC0001" />
          <rect y="9.2" width="24" height="2.3" fill="#CC0001" />
          <rect y="13.7" width="24" height="2.3" fill="#CC0001" />
          <rect width="12" height="9.2" fill="#010066" />
          <circle cx="5.2" cy="4.6" r="2.6" fill="#FFCC00" />
          <circle cx="6.2" cy="4.6" r="2.1" fill="#010066" />
          <circle cx="8.6" cy="4.6" r="1.4" fill="#FFCC00" />
        </svg>
      );
    case 'IDR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="8" fill="#CE1126" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
        </svg>
      );
    case 'PHP':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="8" fill="#0038A8" />
          <rect y="8" width="24" height="8" fill="#CE1126" />
          <polygon points="0,0 10,8 0,16" fill="#FFFFFF" />
          <circle cx="3.8" cy="8" r="1.6" fill="#FCD116" />
        </svg>
      );
    case 'INR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="5.3" fill="#FF9933" />
          <rect y="5.3" width="24" height="5.4" fill="#FFFFFF" />
          <rect y="10.7" width="24" height="5.3" fill="#138808" />
          <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.9" />
        </svg>
      );
    case 'NZD':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#00247D" />
          <rect x="4.5" width="2" height="8" fill="#FFFFFF" />
          <rect y="3" width="11" height="2" fill="#FFFFFF" />
          <rect x="5" width="1" height="8" fill="#CC142B" />
          <rect y="3.5" width="11" height="1" fill="#CC142B" />
          <circle cx="18" cy="4.2" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="20.2" cy="7.5" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="17.8" cy="11.8" r="1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
        </svg>
      );
    case 'KHR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#032EA1" />
          <rect y="4" width="24" height="8" fill="#E00025" />
          <rect x="8.5" y="6.2" width="7" height="3.6" fill="#FFFFFF" />
          <rect x="11" y="4.8" width="2" height="2" fill="#FFFFFF" />
        </svg>
      );
    case 'LAK':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#CE1126" />
          <rect y="4" width="24" height="8" fill="#002868" />
          <circle cx="12" cy="8" r="2.8" fill="#FFFFFF" />
        </svg>
      );
    case 'SEK':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#006AA7" />
          <rect x="7" width="3" height="16" fill="#FECC00" />
          <rect y="6.5" width="24" height="3" fill="#FECC00" />
        </svg>
      );
    case 'NOK':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#BA0C2F" />
          <rect x="6.5" width="4" height="16" fill="#FFFFFF" />
          <rect y="6" width="24" height="4" fill="#FFFFFF" />
          <rect x="7.5" width="2" height="16" fill="#00205B" />
          <rect y="7" width="24" height="2" fill="#00205B" />
        </svg>
      );
    case 'DKK':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#C8102E" />
          <rect x="7" width="2.8" height="16" fill="#FFFFFF" />
          <rect y="6.6" width="24" height="2.8" fill="#FFFFFF" />
        </svg>
      );
    case 'PLN':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="8" fill="#FFFFFF" />
          <rect y="8" width="24" height="8" fill="#DC143C" />
        </svg>
      );
    case 'CZK':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="8" fill="#FFFFFF" />
          <rect y="8" width="24" height="8" fill="#D7141A" />
          <polygon points="0,0 11,8 0,16" fill="#11457E" />
        </svg>
      );
    case 'HUF':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="5.3" fill="#CD2A3E" />
          <rect y="5.3" width="24" height="5.4" fill="#FFFFFF" />
          <rect y="10.7" width="24" height="5.3" fill="#436F4D" />
        </svg>
      );
    case 'RUB':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="5.3" fill="#FFFFFF" />
          <rect y="5.3" width="24" height="5.4" fill="#0039A6" />
          <rect y="10.7" width="24" height="5.3" fill="#D52B1E" />
        </svg>
      );
    case 'TRY':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#E30A17" />
          <circle cx="10" cy="8" r="4.2" fill="#FFFFFF" />
          <circle cx="11.2" cy="8" r="3.4" fill="#E30A17" />
          <polygon points="15.8,6.1 16.4,7.6 18,7.6 16.7,8.5 17.2,10 15.8,9.1 14.5,10 15,8.5 13.7,7.6 15.3,7.6" fill="#FFFFFF" />
        </svg>
      );
    case 'AED':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect x="6" width="18" height="5.3" fill="#00732F" />
          <rect x="6" y="5.3" width="18" height="5.4" fill="#FFFFFF" />
          <rect x="6" y="10.7" width="18" height="5.3" fill="#000000" />
          <rect width="6" height="16" fill="#FF0000" />
        </svg>
      );
    case 'SAR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#006C35" />
          <line x1="6" y1="10.5" x2="18" y2="10.5" stroke="#FFFFFF" strokeWidth="1.2" />
          <rect x="7" y="5" width="10" height="3" rx="1" fill="#FFFFFF" />
        </svg>
      );
    case 'ILS':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="1.8" width="24" height="2.2" fill="#0038B8" />
          <rect y="12" width="24" height="2.2" fill="#0038B8" />
          <polygon points="12,5 14.7,9.8 9.3,9.8" fill="none" stroke="#0038B8" strokeWidth="0.9" />
          <polygon points="12,11 14.7,6.2 9.3,6.2" fill="none" stroke="#0038B8" strokeWidth="0.9" />
        </svg>
      );
    case 'BRL':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="16" fill="#009C3B" />
          <polygon points="12,2.2 21,8 12,13.8 3,8" fill="#FFDF00" />
          <circle cx="12" cy="8" r="3" fill="#002776" />
        </svg>
      );
    case 'MXN':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="8" height="16" fill="#006847" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#CE1126" />
          <circle cx="12" cy="8" r="1.8" fill="#8C6239" />
        </svg>
      );
    case 'ZAR':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="24" height="8" fill="#E03C31" />
          <rect y="8" width="24" height="8" fill="#001489" />
          <polygon points="0,0 11,8 0,16" fill="#000000" />
          <polyline points="0,1.5 9.5,8 0,14.5" fill="none" stroke="#FFB81C" strokeWidth="1.4" />
          <path d="M0,0 L11,8 L24,8" fill="none" stroke="#007749" strokeWidth="3.2" />
          <path d="M0,16 L11,8" fill="none" stroke="#007749" strokeWidth="3.2" />
        </svg>
      );
    case 'NGN':
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true" className={className}>
          <rect width="8" height="16" fill="#008751" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#008751" />
        </svg>
      );
  }
}
