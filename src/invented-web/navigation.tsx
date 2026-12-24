// Links between the invented pages. Nothing here is a real link: the player's own browser must never leave the game.

import { createContext, type ReactNode, useContext } from "react";

export interface Navigation {
  readonly address: string;
  readonly go: (address: string) => void;
  /** Where the player has been. Links to these pages look visited. */
  readonly visited: ReadonlySet<string>;
}

export const NavigationContext = createContext<Navigation | null>(null);

export function useNavigation(): Navigation {
  const navigation = useContext(NavigationContext);
  if (!navigation) {
    throw new Error("This component is not inside a page of the invented web.");
  }
  return navigation;
}

interface LinkProps {
  readonly to: string;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

export function Link({ to, className, children }: LinkProps) {
  const { go, visited } = useNavigation();
  return (
    <a
      href="#"
      title={to}
      data-address={to}
      data-visited={visited.has(to) || undefined}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        go(to);
      }}
      onAuxClick={(event) => event.preventDefault()}
    >
      {children}
    </a>
  );
}
