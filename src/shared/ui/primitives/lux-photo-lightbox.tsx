"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "./button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";
import { LuxSignedImage } from "./lux-signed-image";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

const PAN_KEY_STEP: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: 40, y: 0 },
  ArrowRight: { x: -40, y: 0 },
  ArrowUp: { x: 0, y: 40 },
  ArrowDown: { x: 0, y: -40 },
};

const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

const pinchDistance = (touches: TouchList) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

interface LuxPhotoLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string;
  alt: string;
  photoId?: string;
}

export function LuxPhotoLightbox({
  open,
  onOpenChange,
  src,
  alt,
  photoId,
}: Readonly<LuxPhotoLightboxProps>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        motion="fade"
        className="grid h-[92vh] w-[96vw] max-w-none grid-rows-[minmax(0,1fr)_auto] gap-3 bg-neutral-900 p-4 [&>button]:text-white">
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <DialogDescription className="sr-only">
          Use a rolagem ou o gesto de pinça para ampliar a foto. Com ela ampliada,
          arraste ou use as setas do teclado para alcançar as bordas.
        </DialogDescription>
        <ZoomableImage src={src} alt={alt} photoId={photoId ?? src} />
      </DialogContent>
    </Dialog>
  );
}

function ZoomableImage({
  src,
  alt,
  photoId,
}: Readonly<{ src: string; alt: string; photoId: string }>) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const zoomRef = useRef(MIN_ZOOM);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    zoomRef.current = MIN_ZOOM;
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });
  }, [photoId]);

  /**
   * Quanto a foto pode ser deslocada em cada eixo: metade do que sobra dela para
   * fora do viewport. O `scale` não altera a caixa de layout, então o container
   * nunca ganha barra de rolagem — sem este deslocamento, as bordas da foto ficam
   * inalcançáveis a partir de qualquer zoom acima de 100%.
   */
  const clampOffset = useCallback((next: { x: number; y: number }, scale: number) => {
    const viewport = viewportRef.current;
    const image = imageRef.current;
    if (!viewport || !image) return { x: 0, y: 0 };

    const limitX = Math.max(0, (image.offsetWidth * scale - viewport.clientWidth) / 2);
    const limitY = Math.max(0, (image.offsetHeight * scale - viewport.clientHeight) / 2);

    return {
      x: Math.min(limitX, Math.max(-limitX, next.x)),
      y: Math.min(limitY, Math.max(-limitY, next.y)),
    };
  }, []);

  const applyZoom = useCallback(
    (next: number) => {
      const clamped = clampZoom(next);
      zoomRef.current = clamped;
      setZoom(clamped);
      // Reduzir o zoom encolhe o limite: sem reclampar, a foto ficaria descentrada.
      setOffset((current) => clampOffset(current, clamped));
    },
    [clampOffset]
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    let startDistance = 0;
    let startZoom = MIN_ZOOM;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      applyZoom(zoomRef.current - Math.sign(event.deltaY) * ZOOM_STEP);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      startDistance = pinchDistance(event.touches);
      startZoom = zoomRef.current;

      const drag = dragRef.current;
      dragRef.current = null;
      if (drag && viewport.hasPointerCapture(drag.pointerId)) {
        viewport.releasePointerCapture(drag.pointerId);
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || startDistance === 0) return;
      event.preventDefault();
      applyZoom(startZoom * (pinchDistance(event.touches) / startDistance));
    };

    const endPinch = () => {
      startDistance = 0;
    };

    // `isPrimary` descarta o segundo dedo da pinça, que também emite `pointerdown`
    // e sobrescreveria o arraste em curso. `button === 0` mantém o arraste no
    // botão principal do mouse.
    const handlePointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      if (startDistance !== 0 || zoomRef.current === MIN_ZOOM) return;

      event.preventDefault();
      dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      viewport.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== event.pointerId) return;

      const deltaX = event.clientX - drag.x;
      const deltaY = event.clientY - drag.y;
      dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      setOffset((current) =>
        clampOffset({ x: current.x + deltaX, y: current.y + deltaY }, zoomRef.current)
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const step = PAN_KEY_STEP[event.key];
      if (!step || zoomRef.current === MIN_ZOOM) return;

      event.preventDefault();
      setOffset((current) =>
        clampOffset({ x: current.x + step.x, y: current.y + step.y }, zoomRef.current)
      );
    };

    const endDrag = (event: PointerEvent) => {
      if (dragRef.current?.pointerId !== event.pointerId) return;
      dragRef.current = null;
      if (viewport.hasPointerCapture(event.pointerId)) {
        viewport.releasePointerCapture(event.pointerId);
      }
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    viewport.addEventListener("touchstart", handleTouchStart, { passive: true });
    viewport.addEventListener("touchmove", handleTouchMove, { passive: false });
    viewport.addEventListener("touchend", endPinch);
    viewport.addEventListener("touchcancel", endPinch);
    viewport.addEventListener("pointerdown", handlePointerDown);
    viewport.addEventListener("pointermove", handlePointerMove);
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointercancel", endDrag);
    // No documento, e não no viewport: o lightbox só existe montado enquanto está
    // aberto, e assim as setas deslocam sem exigir que se chegue à foto por Tab.
    document.addEventListener("keydown", handleKeyDown);
    // A janela pode encolher com o zoom ativo e deixar o offset acima do limite novo.
    const reclamp = () => setOffset((current) => clampOffset(current, zoomRef.current));
    window.addEventListener("resize", reclamp);

    return () => {
      window.removeEventListener("resize", reclamp);
      document.removeEventListener("keydown", handleKeyDown);
      viewport.removeEventListener("wheel", handleWheel);
      viewport.removeEventListener("touchstart", handleTouchStart);
      viewport.removeEventListener("touchmove", handleTouchMove);
      viewport.removeEventListener("touchend", endPinch);
      viewport.removeEventListener("touchcancel", endPinch);
      viewport.removeEventListener("pointerdown", handlePointerDown);
      viewport.removeEventListener("pointermove", handlePointerMove);
      viewport.removeEventListener("pointerup", endDrag);
      viewport.removeEventListener("pointercancel", endDrag);
    };
  }, [applyZoom, clampOffset]);

  return (
    <>
      <div
        ref={viewportRef}
        className={cn(
          "flex min-h-0 touch-none items-center justify-center overflow-hidden",
          zoom > MIN_ZOOM && "cursor-grab active:cursor-grabbing"
        )}
      >
        <LuxSignedImage
          imageRef={imageRef}
          src={src}
          alt={alt}
          className="max-h-full max-w-full origin-center object-contain"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
        />
      </div>

      <div className="flex items-center justify-center gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label="Reduzir zoom"
          disabled={zoom <= MIN_ZOOM}
          onClick={() => applyZoom(zoom - ZOOM_STEP)}
        >
          <Minus className="size-4" />
        </Button>
        <span className="lux-num min-w-14 text-center text-body-sm text-white">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="outline"
          size="sm"
          aria-label="Ampliar zoom"
          disabled={zoom >= MAX_ZOOM}
          onClick={() => applyZoom(zoom + ZOOM_STEP)}
        >
          <Plus className="size-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label="Redefinir zoom"
          disabled={zoom === MIN_ZOOM}
          onClick={() => applyZoom(MIN_ZOOM)}
        >
          <RotateCcw className="size-4" />
        </Button>
      </div>
    </>
  );
}
