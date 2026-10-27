import localFont from "next/font/local";

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-sans",
  weight: "400 700",
});

export const fontVariables = plusJakartaSans.variable;
