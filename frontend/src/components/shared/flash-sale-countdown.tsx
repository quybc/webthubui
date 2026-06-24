"use client";

import { useEffect, useMemo, useState } from "react";

type FlashSaleCountdownProps = {
  initialSeconds?: number;
};

const formatClock = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const hh = Math.floor(safe / 3600);
  const mm = Math.floor((safe % 3600) / 60);
  const ss = safe % 60;
  return [hh, mm, ss].map((value) => String(value).padStart(2, "0")).join(":");
};

export default function FlashSaleCountdown({ initialSeconds = 3 * 3600 + 15 * 60 + 40 }: FlashSaleCountdownProps) {
  const [remaining, setRemaining] = useState(initialSeconds);

  useEffect(() => {
    setRemaining(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining((value) => (value <= 1 ? initialSeconds : value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [initialSeconds]);

  const countdownLabel = useMemo(() => formatClock(remaining), [remaining]);

  return <h2 className="text-2xl font-bold">Kết thúc sau {countdownLabel}</h2>;
}
