export function AccountGreeting({ greeting, fullName }: { greeting: string; fullName?: string | null }) {
  const name = fullName?.trim();
  const salutation = greeting === 'Chào bạn' ? 'Chào ' : greeting + ', ';

  return (
    <p className="min-w-0 text-balance text-lg font-medium leading-snug tracking-tight text-ink [overflow-wrap:anywhere] sm:text-xl print:hidden">
      {name ? <>{salutation}<strong className="font-semibold text-accent">{name}</strong></> : greeting}!
    </p>
  );
}
