"use client";

import type { CSSProperties, Ref } from "react";
import { cn } from "@/shared/lib/utils";

interface LuxSignedImageBaseProps {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  style?: CSSProperties;
  imageRef?: Ref<HTMLImageElement>;
}

type LuxSignedImageProps = LuxSignedImageBaseProps &
  ({ onClick: () => void; label?: string } | { onClick?: undefined; label?: never });

export function LuxSignedImage({
  src,
  alt,
  className,
  imageClassName,
  label,
  style,
  onClick,
  imageRef,
}: Readonly<LuxSignedImageProps>) {
  if (!onClick) {
    return (
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        style={style}
        className={cn("object-cover", className, imageClassName)}
      />
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "overflow-hidden rounded-md ring-offset-background transition-opacity hover:opacity-80",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className
      )}
    >
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        style={style}
        className={cn("size-full object-cover", imageClassName)}
      />
    </button>
  );
}
