import { CyclingForecastApp } from "@/components/CyclingForecastApp";
import { siteDescription, siteTitle } from "@/lib/site";

export default function Home() {
  return (
    <main
      className="min-h-full flex-1 bg-zinc-50 dark:bg-zinc-950"
      aria-labelledby="app-heading"
    >
      <h1 id="app-heading" className="sr-only">
        {siteTitle}
      </h1>
      <p className="sr-only">{siteDescription}</p>
      <CyclingForecastApp />
    </main>
  );
}
