import localFont from "next/font/local";

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-sans",
  weight: "400 700",
});

const jetBrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-mono",
  weight: "400 500",
});

export const fontVariables = `${plusJakartaSans.variable} ${jetBrainsMono.variable}`;
