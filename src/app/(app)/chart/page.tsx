import { Suspense } from "react";
import ChartPage from "@/views/Chart";

// useSearchParams() (inside ChartPage) needs a Suspense boundary above it.
export default function Page() {
  return (
    <Suspense>
      <ChartPage />
    </Suspense>
  );
}
