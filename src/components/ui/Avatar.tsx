"use client";

import React, { useState } from "react";

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-16 w-16 text-xl",
};

export function Avatar({
  src,
  name,
  size = "md",
  className = "",
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const sizeCls = SIZE_CLASSES[size];

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-saffron-400 to-turmeric-600 font-display font-bold text-white shadow-sm ${sizeCls} ${className}`}
      >
        {initials || "?"}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover ring-2 ring-white/80 dark:ring-stone-800 ${sizeCls} ${className}`}
    />
  );
}
