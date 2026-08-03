"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "./button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";
import { LuxSignedImage } from "./lux-signed-image";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

const pinchDistance = (touches: TouchList) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

interface LuxPhotoLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string;
  alt: string;
}

export function LuxPhotoLightbox({
  open,
  onOpenChange,
  src,
  alt,
}: Readonly<LuxPhotoLightboxProps>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid h-[92vh] w-[96vw] max-w-none grid-rows-[minmax(0,1fr)_auto] gap-3 bg-neutral-900 p-4 [&>button]:text-white">
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <DialogDescription className="sr-only">
          Use a rolagem ou o gesto de pinça para ampliar a foto.
        </DialogDescription>
        <ZoomableImage src={src} alt={alt} />
      </DialogContent>
    </Dialog>
  );
}

function ZoomableImage({ src, alt }: Readonly<{ src: string; alt: string }>) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(MIN_ZOOM);
  const [zoom, setZoom] = useState(MIN_ZOOM);

  const applyZoom = useCallback((next: number) => {
    const clamped = clampZoom(next);
    zoomRef.current = clamped;
    setZoom(clamped);
  }, []);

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
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || startDistance === 0) return;
      event.preventDefault();
      applyZoom(startZoom * (pinchDistance(event.touches) / startDistance));
    };

    const endPinch = () => {
      startDistance = 0;
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    viewport.addEventListener("touchstart", handleTouchStart, { passive: true });
    viewport.addEventListener("touchmove", handleTouchMove, { passive: false });
    viewport.addEventListener("touchend", endPinch);
    viewport.addEventListener("touchcancel", endPinch);

    return () => {
      viewport.removeEventListener("wheel", handleWheel);
      viewport.removeEventListener("touchstart", handleTouchStart);
      viewport.removeEventListener("touchmove", handleTouchMove);
      viewport.removeEventListener("touchend", endPinch);
      viewport.removeEventListener("touchcancel", endPinch);
    };
  }, [applyZoom]);

  return (
    <>
      <div
        ref={viewportRef}
        className="flex min-h-0 touch-none items-center justify-center overflow-auto"
      >
        <LuxSignedImage
          src={src}
          alt={alt}
          className="max-h-full max-w-full origin-center object-contain"
          style={{ transform: `scale(${zoom})` }}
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
