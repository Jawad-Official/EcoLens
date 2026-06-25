import { EarthDashboard } from "@/components/earth-dashboard";
import { QueryProvider } from "@/components/query-provider";

export default function Home() {
  return (
    <QueryProvider>
      <EarthDashboard />
    </QueryProvider>
  );
}

