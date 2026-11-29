import * as React from "react";

import { formatCountdown, msUntilNextDay } from "@/lib/daily";

export function useCountdown(): string {
  const [remaining, setRemaining] = React.useState(() => msUntilNextDay());

  React.useEffect(() => {
    const timer = window.setInterval(
      () => setRemaining(msUntilNextDay()),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);

  return formatCountdown(remaining);
}
