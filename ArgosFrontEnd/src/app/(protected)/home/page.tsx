
import Home from "@/app/(protected)/home/_components/Home";
import { fetchInspectionReports } from "@/app/(protected)/reportes-inspeccion/data/reportes-inspeccion.data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
    const latestReports = await fetchInspectionReports({ limit: 1, page: 1 });

    return (
        <Home
            latestReport={latestReports.reports[0] ?? null}
            latestReportUnavailable={Boolean(latestReports.loadError)}
        />
    );
}
