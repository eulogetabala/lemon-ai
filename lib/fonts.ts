import { Anybody, Instrument_Sans } from "next/font/google";

export const display = Anybody({
  variable: "--kp-display",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

export const body = Instrument_Sans({
  variable: "--kp-body",
  subsets: ["latin"],
  display: "swap",
});
