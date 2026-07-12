import type { Metadata } from "next";

// Canonical lives here, not in the root layout — a layout-level canonical would point
// every page (login included) back at "/", which misleads crawlers.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export { default } from "@/views/Landing";
