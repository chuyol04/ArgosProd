'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { ArrowRight, ClipboardCheck, FileText, RefreshCw } from 'lucide-react';
import Category from '@/app/(protected)/sitemap/_components/Category';
import { toggleFavoriteRoute } from '@/app/(protected)/favorite-routes/actions/favorite-routes.actions';
import { getFavoriteRoutes } from '@/app/(protected)/favorite-routes/data/favorite-routes.data';
import { getVisibleCategories } from '@/app/(protected)/sitemap/data/sitemapData';
import type { IDataLoadError, IInspectionReport } from '@/app/(protected)/reportes-inspeccion/types/reportes-inspeccion.types';
import { useUser } from '@/contexts/users/userContext';
import PageContainer from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/button';
import { isInspectorOnly } from '@/lib/constants/roles';
import { formatDateDisplay } from '@/lib/dateTimeUtils';

const WORKFLOW = [
    ['Reporte', 'Selecciona la instrucción de trabajo y crea el reporte.'],
    ['Detalle', 'Captura cajas, piezas y defectos del reporte.'],
    ['Revisión', 'Comprueba las cantidades y evidencias capturadas.'],
    ['Resultado', 'Consulta el resultado del reporte seleccionado.'],
    ['Excel', 'Descarga el archivo desde el reporte.'],
];

type Props = {
    latestReport: IInspectionReport | null;
    latestReportError: IDataLoadError | null;
};

export default function Home({ latestReport, latestReportError }: Props) {
    const router = useRouter();
    const { user } = useUser();
    const [favoriteRouteIds, setFavoriteRouteIds] = useState<string[]>([]);
    const [favoritesLoading, setFavoritesLoading] = useState(true);
    const [favoriteError, setFavoriteError] = useState('');
    const [favoriteStatus, setFavoriteStatus] = useState('');
    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        if (!user) return;
        let active = true;
        setFavoritesLoading(true);
        setFavoriteRouteIds([]);
        setFavoriteError('');
        getFavoriteRoutes()
            .then((favorites) => { if (active) setFavoriteRouteIds(favorites.map((favorite) => favorite.route_id)); })
            .catch(() => { if (active) setFavoriteError('No pudimos cargar tus favoritos. Puedes usar el menú o el mapa del sitio.'); })
            .finally(() => { if (active) setFavoritesLoading(false); });
        return () => { active = false; };
    }, [user]);

    const categories = user ? getVisibleCategories(user.roles) : [];
    const favoritesByCategory = categories
        .map((category) => ({ ...category, routes: category.routes.filter((route) => favoriteRouteIds.includes(route.path)) }))
        .filter((category) => category.routes.length > 0);

    const handleRemoveFavorite = (routeId: string) => {
        if (isPending || favoritesLoading) return;
        const previousFavorites = favoriteRouteIds;
        setFavoriteError('');
        setFavoriteStatus('');
        setFavoriteRouteIds((current) => current.filter((id) => id !== routeId));
        startTransition(async () => {
            try {
                const result = await toggleFavoriteRoute(routeId);
                if (!result.success) throw new Error('favorite');
                setFavoriteStatus('Favorito eliminado.');
            } catch {
                setFavoriteRouteIds(previousFavorites);
                setFavoriteError('No se guardó el cambio. Tu favorito se ha conservado; intenta de nuevo.');
            }
        });
    };

    if (!user) return null;

    const inspectorView = isInspectorOnly(user.roles);
    const latestReportUrl = latestReport ? `/reportes-inspeccion?report_id=${latestReport.id}` : '/reportes-inspeccion?new_report=1';
    const reportTotalsAvailable = latestReport?.total_inspected_pieces != null && latestReport.total_rejected_pieces != null;
    const hasPrimaryReportAction = Boolean(latestReport || latestReportError);

    return (
        <PageContainer className="space-y-8">
            {inspectorView ? (
                <section aria-labelledby="inspector-home-heading" className="space-y-5">
                    <div>
                        <p className="text-sm font-medium text-muted-foreground">Hola, {user.name || 'bienvenido'}</p>
                        <h1 id="inspector-home-heading" className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                            Mi trabajo de inspección
                        </h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                            Abre el reporte más reciente o inicia el trabajo que tu supervisor ya preparó.
                        </p>
                    </div>

                    <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.8fr)]">
                        {latestReport ? (
                            <div className="flex min-w-0 flex-col rounded-2xl bg-slate-900 p-5 text-white sm:p-6">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-slate-300">
                                    <span>Reporte más reciente</span>
                                    <span>IT #{latestReport.work_instruction_id} · Reporte #{latestReport.id}</span>
                                </div>
                                <h2 className="mt-5 break-words text-xl font-bold tracking-tight sm:text-2xl">{latestReport.part_name}</h2>
                                <p className="mt-2 break-words text-sm text-slate-300">{latestReport.client_name} · {latestReport.service_name}</p>
                                <p className="mt-1 text-sm text-slate-300">Fecha inicial: {formatDateDisplay(latestReport.start_date)}</p>
                                {reportTotalsAvailable && (
                                    <p className="mt-4 text-sm font-medium text-slate-100">
                                        Totales del reporte: {latestReport.total_inspected_pieces!.toLocaleString('es-MX')} inspeccionadas · {latestReport.total_rejected_pieces!.toLocaleString('es-MX')} rechazadas
                                    </p>
                                )}
                                <Button asChild size="lg" className="mt-6 min-h-11 w-full justify-between sm:w-auto sm:self-start">
                                    <Link href={latestReportUrl}>Abrir reporte<ArrowRight aria-hidden="true" /></Link>
                                </Button>
                            </div>
                        ) : latestReportError ? (
                            <div role="alert" className="flex flex-col justify-between rounded-2xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6">
                                <div>
                                    <h2 className="text-lg font-semibold text-foreground">No pudimos cargar el reporte más reciente</h2>
                                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{latestReportError.message}</p>
                                    {latestReportError.status === 403 && <p className="mt-2 text-sm text-muted-foreground">Solicita a tu supervisor que revise tu acceso al cliente.</p>}
                                </div>
                                {latestReportError.status === 401 ? (
                                    <Button asChild className="mt-5 min-h-11 w-full sm:w-auto sm:self-start"><Link href="/login">Iniciar sesión de nuevo</Link></Button>
                                ) : latestReportError.status !== 403 ? (
                                    <Button type="button" className="mt-5 min-h-11 w-full sm:w-auto sm:self-start" onClick={() => router.refresh()}>
                                        <RefreshCw aria-hidden="true" />Reintentar
                                    </Button>
                                ) : null}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed bg-muted/20 p-5 sm:p-6">
                                <h2 className="text-lg font-semibold text-foreground">Aún no hay reportes disponibles</h2>
                                <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground">Selecciona una instrucción de trabajo preparada para crear el primer reporte.</p>
                            </div>
                        )}

                        <aside className="flex min-w-0 flex-col justify-between rounded-2xl border bg-card p-5 sm:p-6" aria-label="Acciones de inspección">
                            <div>
                                <h2 className="text-lg font-semibold text-foreground">Iniciar otro trabajo</h2>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground">Selecciona una instrucción autorizada, confirma su contexto y continúa con la captura.</p>
                            </div>
                            <div className="mt-6 grid gap-3">
                                <Button asChild variant={hasPrimaryReportAction ? 'outline' : 'default'} size="lg" className="min-h-11 w-full justify-between">
                                    <Link href="/reportes-inspeccion?new_report=1"><ClipboardCheck aria-hidden="true" />Iniciar trabajo preparado<ArrowRight aria-hidden="true" /></Link>
                                </Button>
                                <Button asChild variant="ghost" size="lg" className="min-h-11 w-full justify-between">
                                    <Link href="/reportes-inspeccion"><FileText aria-hidden="true" />Ver todos los reportes<ArrowRight aria-hidden="true" /></Link>
                                </Button>
                            </div>
                        </aside>
                    </div>
                </section>
            ) : (
                <section className="grid overflow-hidden rounded-2xl border bg-card lg:grid-cols-2">
                    <div className="min-w-0 p-6 sm:p-8">
                        <p className="text-sm font-medium text-muted-foreground">Hola, {user.name || 'bienvenido'}</p>
                        <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Preparación y seguimiento</h1>
                        <p className="mt-3 max-w-prose text-pretty text-base leading-7 text-muted-foreground">Prepara las instrucciones de trabajo y consulta el avance de las inspecciones.</p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <Button asChild size="lg" className="min-h-11">
                                <Link href="/instrucciones-trabajo"><ClipboardCheck aria-hidden="true" />Preparar instrucciones</Link>
                            </Button>
                            <Button asChild variant="outline" size="lg" className="min-h-11">
                                <Link href="/reportes-inspeccion"><FileText aria-hidden="true" />Ver reportes activos</Link>
                            </Button>
                        </div>
                    </div>
                    <div className="relative aspect-[1917/821] self-center bg-slate-900">
                        <Image src="/images/bannerozcabinspeccion.png" alt="Equipo de inspección de OZCAB" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain" priority />
                    </div>
                </section>
            )}

            <section aria-labelledby="favorites-heading" aria-busy={favoritesLoading || isPending}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 id="favorites-heading" className="text-xl font-semibold">Tus favoritos</h2>
                    <Button asChild variant="outline" size="sm"><Link href="/sitemap">Organizar favoritos</Link></Button>
                </div>
                {favoriteError && <p role="alert" className="mb-3 text-sm text-destructive">{favoriteError}</p>}
                <p role="status" className="text-sm text-muted-foreground">{favoritesLoading ? 'Cargando favoritos…' : isPending ? 'Guardando favorito…' : favoriteStatus}</p>
                {favoritesByCategory.length > 0 ? (
                    <div className="mt-3 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {favoritesByCategory.map((category) => <Category key={category.name} {...category} favorites={favoriteRouteIds} onToggleFavorite={handleRemoveFavorite} disabled={isPending || favoritesLoading} />)}
                    </div>
                ) : !favoritesLoading && !favoriteError && !isPending && (
                    <p className="text-sm text-muted-foreground">Agrega tus pantallas más usadas con la estrella del mapa del sitio.</p>
                )}
            </section>

            {inspectorView ? (
                <details className="rounded-xl border bg-card p-4 sm:p-5">
                    <summary className="cursor-pointer rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                        Consulta y referencia
                    </summary>
                    <p className="mt-2 text-sm text-muted-foreground">Consulta instrucciones, clientes, servicios, piezas y defectos sin modificar su configuración.</p>
                    <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
                        {categories.filter((category) => category.name !== 'Operación').map((category) => <Category key={category.name} {...category} showStars={false} />)}
                    </div>
                </details>
            ) : (
                <div className="grid items-start gap-6 lg:grid-cols-2">
                    {categories.filter((category) => category.name !== 'Operación').map((category) => <Category key={category.name} {...category} showStars={false} />)}
                </div>
            )}

            <details className="rounded-xl border bg-card p-4 sm:p-5">
                <summary className="cursor-pointer rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">¿Cómo se completa una inspección?</summary>
                <ol className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    {WORKFLOW.map(([title, description], index) => (
                        <li key={title} className="min-w-0 text-sm"><p className="font-semibold">{index + 1}. {title}</p><p className="mt-1 leading-6 text-muted-foreground">{description}</p></li>
                    ))}
                </ol>
                <p className="mt-4 text-sm text-muted-foreground">La revisión, los resultados y la exportación se consultan dentro del reporte seleccionado.</p>
            </details>
        </PageContainer>
    );
}
