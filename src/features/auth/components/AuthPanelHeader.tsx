interface AuthPanelHeaderProps {
  eyebrow: string;
  title: string;
  lead?: React.ReactNode;
}

export function AuthPanelHeader({ eyebrow, title, lead }: Readonly<AuthPanelHeaderProps>) {
  return (
    <div>
      <p className="text-eyebrow mb-2.5">{eyebrow}</p>
      <h1 className="text-display">{title}</h1>
      {lead && <p className="text-lead mt-2 text-pretty text-neutral-600">{lead}</p>}
    </div>
  );
}
