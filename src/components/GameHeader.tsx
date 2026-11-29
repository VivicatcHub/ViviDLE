import * as React from "react";

interface GameHeaderProps {
  title: string;
  description: React.ReactNode;
  icon: React.ReactNode;
}

export function GameHeader({ title, description, icon }: GameHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          {icon}
        </div>
        <div>
          <h1 className="font-display text-xl leading-tight sm:text-2xl">
            {title}
          </h1>
          <p className="text-muted-foreground mt-0.5 max-w-prose text-sm">
            {description}
          </p>
        </div>
      </div>
    </header>
  );
}
