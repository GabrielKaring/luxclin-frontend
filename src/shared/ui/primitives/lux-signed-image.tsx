"use client";

import type { CSSProperties, Ref } from "react";
import { cn } from "@/shared/lib/utils";

interface LuxSignedImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  imageRef?: Ref<HTMLImageElement>;
}

/**
 * Imagem servida por URL assinada de storage — único ponto do projeto que faz
 * essa escolha para esse tipo de URL.
 *
 * Usa `<img>` cru em vez de `next/image` de propósito. O otimizador precisaria
 * de `remotePatterns` para o host do storage, que muda entre ambientes; e,
 * quando a versão otimizada não está mais em cache, ele refaz o fetch da URL
 * original — que a essa altura pode ter a assinatura vencida, servindo imagem
 * quebrada. Quando o backend já entrega a imagem em mais de uma resolução,
 * também não há ganho de redimensionamento a capturar.
 */
export function LuxSignedImage({
  src,
  alt,
  className,
  style,
  onClick,
  imageRef,
}: Readonly<LuxSignedImageProps>) {
  if (!onClick) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        style={style}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "overflow-hidden rounded-md ring-offset-background transition-opacity hover:opacity-80",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        style={style}
        className="size-full object-cover"
      />
    </button>
  );
}
