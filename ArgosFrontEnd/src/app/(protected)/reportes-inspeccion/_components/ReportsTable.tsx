"use client";

import { IInspectionReportsResponse } from "@/app/(protected)/reportes-inspeccion/types/reportes-inspeccion.types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useUrlInt, useUrlParams, useUrlString } from "@/lib/useUrlState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  MoreHorizontal,
  Pencil,
  Trash2,
  Plus,
  Eye,
  Search,
  ArrowRight,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import ReportModal from "./ReportModal";
import { deleteInspectionReport } from "@/app/(protected)/reportes-inspeccion/actions/reportes-inspeccion.actions";
import PageContainer from "@/components/layout/PageContainer";
import { useUser } from "@/contexts/users/userContext";
import { isInspectorOnly } from "@/lib/constants/roles";
import { formatDateDisplay } from "@/lib/dateTimeUtils";

type ModalMode = "create" | "edit" | "view";

type Props = {
  initialData: IInspectionReportsResponse;
};

export default function ReportsTable({ initialData }: Props) {
  const router = useRouter();
  const { user } = useUser();
  const inspectorView = isInspectorOnly(user?.roles ?? []);
  const canDelete = !inspectorView;
  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>("create");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isNavigating, startNavigation] = useTransition();

  const [qSearch] = useUrlString("search");
  const [qLimit] = useUrlInt("limit", 10);
  const [qPage, setQPage] = useUrlInt("page", 1);
  const [qWorkInstructionId] = useUrlInt("work_instruction_id", 0);
  const [qReportId] = useUrlInt("report_id", 0);
  const [qNewReport] = useUrlInt("new_report", 0);
  const setUrlParams = useUrlParams();
  const openedFromUrl = useRef<string | null>(null);

  // Local draft so typing stays instant - the URL (and the server refetch it
  // triggers) only updates after the user pauses, instead of on every keystroke.
  const [searchInput, setSearchInput] = useState(qSearch);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (searchInput === qSearch) return;
    const timeout = setTimeout(() => {
      startNavigation(() => setUrlParams({ search: searchInput || null, page: null }));
    }, 350);
    searchTimeout.current = timeout;
    return () => clearTimeout(timeout);
  }, [qSearch, searchInput, setUrlParams, startNavigation]);

  useEffect(() => {
    const target = qReportId > 0 ? `report:${qReportId}` : qNewReport === 1 ? "create" : null;
    if (!target) {
      if (openedFromUrl.current) setModalOpen(false);
      openedFromUrl.current = null;
      return;
    }
    if (openedFromUrl.current === target) return;

    openedFromUrl.current = target;
    if (qReportId > 0) {
      setSelectedId(qReportId);
      setModalMode("view");
    } else {
      setSelectedId(null);
      setModalMode("create");
    }
    setModalOpen(true);
  }, [qNewReport, qReportId]);

  const handleSearch = () => {
    clearTimeout(searchTimeout.current);
    startNavigation(() => setUrlParams({ search: searchInput || null, page: null }));
  };

  const clearWorkInstructionFilter = () => {
    clearTimeout(searchTimeout.current);
    startNavigation(() => setUrlParams({ work_instruction_id: null, search: searchInput || null, page: null }));
  };

  const emptyMessage = qSearch
    ? "No hay reportes que coincidan con la búsqueda"
    : qWorkInstructionId
      ? "No hay reportes para esta instrucción"
      : "No hay reportes disponibles";

  // Map reports to table rows
  const tableRows = useMemo(
    () =>
      (initialData.reports ?? []).map((report) => ({
        id: report.id,
        work_instruction_id: report.work_instruction_id,
        part_name: report.part_name,
        service_name: report.service_name,
        client_name: report.client_name,
        start_date: report.start_date,
        total_inspected_pieces: report.total_inspected_pieces,
        total_rejected_pieces: report.total_rejected_pieces,
      })),
    [initialData.reports]
  );

  // Pagination
  const rowsPerPage = qLimit;
  const currentPage = qPage;
  const hasMore = currentPage * rowsPerPage < initialData.total;

  // Handlers
  const goToPage = (page: number) => {
    const target = Math.max(page, 1);
    if (target === qPage) return;
    startNavigation(() => setQPage(target));
  };

  const changeLimit = (limitStr: string) => {
    startNavigation(() => setUrlParams({ limit: Number(limitStr), page: null }));
  };

  const openModal = (mode: ModalMode, id: number | null = null) => {
    setModalMode(mode);
    setSelectedId(id);
    setModalOpen(true);
  };

  const handleModalOpenChange = (open: boolean) => {
    setModalOpen(open);
    if (!open && openedFromUrl.current) {
      openedFromUrl.current = null;
      setUrlParams({ report_id: null, new_report: null });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Estás seguro de que deseas eliminar este reporte de inspección?")) return;
    const result = await deleteInspectionReport(id);
    if (!result.success) {
      alert(result.error || "Error al eliminar reporte de inspección");
    }
  };

  return (
    <PageContainer>
      <div className="flex flex-col gap-4 lg:gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-foreground text-2xl font-bold text-balance lg:text-3xl">
              {inspectorView ? "Mi trabajo de inspección" : "Reportes de inspección"}
            </h1>
            <p className="text-muted-foreground max-w-2xl text-sm">
              {inspectorView
                ? "Abre un reporte para consultar sus capturas o agregar una nueva."
                : "Prepara el reporte base y supervisa la captura de cajas, piezas y defectos."}
            </p>
          </div>
          <Button className="min-h-11 w-full sm:w-auto" onClick={() => openModal("create")}>
            <Plus className="mr-2 h-4 w-4" />
            {inspectorView ? "Iniciar trabajo preparado" : "Nuevo reporte"}
          </Button>
        </div>

        <div className="border-border bg-muted/30 flex items-start gap-3 rounded-lg border p-4">
          <ClipboardList className="text-primary mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="text-sm font-medium">Flujo de captura</p>
            <p className="text-muted-foreground text-sm">Reporte → detalle de inspección → revisión → exportación. Abre un reporte para continuar o consultar sus capturas.</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 lg:gap-4" aria-busy={isNavigating}>
          <div className="flex flex-col gap-3 sm:flex-row lg:gap-4">
            <div className="flex w-full flex-col gap-2">
              <Label htmlFor="search">Buscar reportes</Label>
              <div className="flex gap-2">
                <Input
                  id="search"
                  placeholder="Buscar por pieza, servicio o cliente..."
                  className="min-h-11 min-w-0 flex-1"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
                <Button type="button" variant="outline" size="icon" className="size-11" onClick={handleSearch} aria-label="Buscar reportes">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          {qWorkInstructionId !== 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-muted-foreground text-sm">Instrucción de trabajo #{qWorkInstructionId}</p>
              <Button type="button" variant="outline" className="min-h-11" disabled={isNavigating} onClick={clearWorkInstructionFilter}>
                Quitar filtro de instrucción
              </Button>
            </div>
          )}
          {isNavigating && <p className="text-muted-foreground text-sm" role="status">Actualizando reportes…</p>}
        </div>

        {initialData.loadError && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5" role="alert">
            <h2 className="text-base font-semibold text-foreground">No pudimos cargar los reportes</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{initialData.loadError.message}</p>
            {initialData.loadError.status === 403 && <p className="mt-2 text-sm text-muted-foreground">Solicita a tu supervisor que revise tu acceso al cliente.</p>}
            {initialData.loadError.status === 401 ? (
              <Button asChild className="mt-4 min-h-11"><Link href="/login">Iniciar sesión de nuevo</Link></Button>
            ) : initialData.loadError.status !== 403 ? (
              <Button type="button" className="mt-4 min-h-11" onClick={() => router.refresh()}><RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Reintentar</Button>
            ) : null}
          </div>
        )}

        {/* Table - Desktop */}
        {!initialData.loadError && <div className="border-border hidden overflow-hidden rounded-lg border xl:block">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="text-muted-foreground p-3 text-left text-xs font-medium lg:p-4 lg:text-sm">
                    ID
                  </th>
                  <th className="text-muted-foreground p-3 text-left text-xs font-medium lg:p-4 lg:text-sm">
                    IT Asociado
                  </th>
                  <th className="text-muted-foreground p-3 text-left text-xs font-medium lg:p-4 lg:text-sm">
                    Servicio
                  </th>
                  <th className="text-muted-foreground p-3 text-left text-xs font-medium lg:p-4 lg:text-sm">
                    Cliente
                  </th>
                  <th className="text-muted-foreground p-3 text-left text-xs font-medium lg:p-4 lg:text-sm">
                    Fecha
                  </th>
                  <th className="text-muted-foreground p-3 text-left text-xs font-medium lg:p-4 lg:text-sm">Captura</th>
                  <th className="text-muted-foreground p-3 text-center text-xs font-medium lg:p-4 lg:text-sm">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-card">
                {tableRows.map((record, index) => (
                  <tr
                    key={record.id}
                    className={index !== tableRows.length - 1 ? "border-border border-b" : ""}
                  >
                    <td className="text-card-foreground p-3 text-xs lg:p-4 lg:text-sm">
                      {record.id}
                    </td>
                    <td className="text-card-foreground p-3 text-xs lg:p-4 lg:text-sm">
                      IT #{record.work_instruction_id} - {record.part_name}
                    </td>
                    <td className="text-card-foreground p-3 text-xs lg:p-4 lg:text-sm">
                      {record.service_name}
                    </td>
                    <td className="text-card-foreground p-3 text-xs lg:p-4 lg:text-sm">
                      {record.client_name}
                    </td>
                    <td className="text-card-foreground p-3 text-xs lg:p-4 lg:text-sm">
                      {formatDateDisplay(record.start_date)}
                    </td>
                    <td className="p-3 lg:p-4">
                      {record.total_inspected_pieces != null && record.total_rejected_pieces != null ? (
                        <>
                          <p className="text-card-foreground text-xs font-medium lg:text-sm">{record.total_inspected_pieces.toLocaleString("es-MX")} inspeccionadas</p>
                          <p className="text-muted-foreground mt-0.5 text-xs">{record.total_rejected_pieces.toLocaleString("es-MX")} rechazadas</p>
                        </>
                      ) : <p className="text-muted-foreground text-xs">Totales no disponibles</p>}
                    </td>
                    <td className="p-3 text-center lg:p-4">
                      <div className="flex items-center justify-center gap-1">
                        <Button variant="outline" size="sm" className="min-h-11" onClick={() => openModal("view", record.id)}>Abrir reporte<ArrowRight className="ml-1.5 h-4 w-4" /></Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-11" aria-label={`Más acciones para el reporte ${record.id}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="min-h-11" onClick={() => openModal("view", record.id)}><Eye className="mr-2 h-4 w-4" />Abrir reporte</DropdownMenuItem>
                            <DropdownMenuItem className="min-h-11" onClick={() => openModal("edit", record.id)}><Pencil className="mr-2 h-4 w-4" />Editar reporte</DropdownMenuItem>
                            {canDelete && <DropdownMenuItem onClick={() => handleDelete(record.id)} className="min-h-11 text-destructive"><Trash2 className="mr-2 h-4 w-4" />Eliminar reporte</DropdownMenuItem>}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
                {tableRows.length === 0 && (
                  <tr>
                    <td className="text-muted-foreground p-8 text-center text-sm" colSpan={7}>
                      {emptyMessage}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>}

        {/* Cards - Mobile and tablet */}
        {!initialData.loadError && <div className="space-y-3 xl:hidden">
          {tableRows.map((record) => (
            <div
              key={record.id}
              className="border-border bg-card space-y-3 rounded-lg border p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-card-foreground truncate text-sm font-medium">
                    Reporte #{record.id}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    IT #{record.work_instruction_id} - {record.part_name}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {record.service_name}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Cliente: {record.client_name}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Fecha: {formatDateDisplay(record.start_date)}
                  </p>
                  {record.total_inspected_pieces != null && record.total_rejected_pieces != null ? (
                    <p className="text-foreground mt-3 text-xs font-medium">{record.total_inspected_pieces.toLocaleString("es-MX")} inspeccionadas · {record.total_rejected_pieces.toLocaleString("es-MX")} rechazadas</p>
                  ) : <p className="text-muted-foreground mt-3 text-xs">Totales no disponibles</p>}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-11" aria-label={`Más acciones para el reporte ${record.id}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem className="min-h-11" onClick={() => openModal("view", record.id)}>
                      <Eye className="mr-2 h-4 w-4" />
                      Abrir reporte
                    </DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11" onClick={() => openModal("edit", record.id)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Editar reporte
                    </DropdownMenuItem>
                    {canDelete && (
                      <DropdownMenuItem
                        onClick={() => handleDelete(record.id)}
                        className="min-h-11 text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Eliminar reporte
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <Button variant="outline" className="min-h-11 w-full justify-between" onClick={() => openModal("view", record.id)}>
                Abrir reporte<ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {tableRows.length === 0 && (
            <div className="border-border bg-muted/20 rounded-lg border border-dashed p-8 text-center">
              <p className="text-foreground text-sm font-medium">{emptyMessage}</p>
              <p className="text-muted-foreground mt-1 text-sm">{qSearch ? "Prueba con otra pieza, servicio o cliente." : qWorkInstructionId ? "Quita el filtro para consultar reportes de otras instrucciones." : inspectorView ? "Inicia el trabajo que tu supervisor ya preparó." : "Crea un reporte para comenzar la captura de inspección."}</p>
              <Button className="mt-4 min-h-11" onClick={() => openModal("create")}><Plus className="mr-2 h-4 w-4" />{inspectorView ? "Iniciar trabajo" : "Nuevo reporte"}</Button>
            </div>
          )}
        </div>}

        {/* Pagination */}
        {!initialData.loadError && tableRows.length > 0 && <div className="flex flex-col items-center justify-between gap-4 text-sm sm:flex-row">
          <div className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:w-auto sm:justify-start lg:gap-x-6">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-xs whitespace-nowrap lg:text-sm">
                Filas por página
              </span>
              <Select value={String(rowsPerPage)} onValueChange={changeLimit}>
                <SelectTrigger className="min-h-11 w-[4.5rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <span className="text-muted-foreground text-xs whitespace-nowrap lg:text-sm">
              Página {currentPage}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                disabled={currentPage <= 1}
                onClick={() => goToPage(1)}
                aria-label="Ir a la primera página"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                disabled={currentPage <= 1}
                onClick={() => goToPage(currentPage - 1)}
                aria-label="Ir a la página anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                disabled={!hasMore}
                onClick={() => goToPage(currentPage + 1)}
                aria-label="Ir a la página siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>}

        {/* Unified Report Modal */}
        <ReportModal
          reportId={selectedId}
          open={modalOpen}
          onOpenChange={handleModalOpenChange}
          mode={modalMode}
        />
      </div>
    </PageContainer>
  );
}
