interface MyDayHeaderProps {
  greeting: string;
  subtitle: string;
}

export function MyDayHeader({ greeting, subtitle }: Readonly<MyDayHeaderProps>) {
  return (
    <header className="mb-6 rounded-panel bg-blush p-5 sm:p-6">
      <h1 className="text-hero break-words">{greeting}</h1>
      <p className="text-body-sm text-neutral-600 mt-1">{subtitle}</p>
    </header>
  );
}
