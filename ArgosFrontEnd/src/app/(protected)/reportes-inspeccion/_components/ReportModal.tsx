"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2, Plus, Download, ArrowRight, ClipboardCheck, RefreshCw } from "lucide-react";
import {
  IWorkInstructionOption,
  IInspectionDetail,
  IInspectionReportDetails,
} from "@/app/(protected)/reportes-inspeccion/types/reportes-inspeccion.types";
import {
  fetchWorkInstructionsForSelect,
  getInspectionReportDetails,
  createInspectionReport,
  updateInspectionReport,
} from "@/app/(protected)/reportes-inspeccion/actions/reportes-inspeccion.actions";
import { toDateInputValue, formatDateDisplay } from "@/lib/dateTimeUtils";
import { useUser } from "@/contexts/users/userContext";
import { isInspectorOnly, isManagerOrAbove } from "@/lib/constants/roles";

type ModalMode = "create" | "edit" | "view";

interface ReportModalProps {
  reportId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ModalMode;
}

const formatDate = formatDateDisplay;
const normalizeCaptureSearch = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("es-MX");

export default function ReportModal({
  reportId,
  open,
  onOpenChange,
  mode,
}: ReportModalProps) {
  const router = useRouter();
  const { user } = useUser();
  const inspectorView = isInspectorOnly(user?.roles ?? []);
  const isViewMode = mode === "view";
  const isCreateMode = mode === "create";
  const isEditMode = mode === "edit";

  // Form state
  const [workInstructionId, setWorkInstructionId] = useState<string>("");
  const [startDate, setStartDate] = useState("");
  const [problem, setProblem] = useState("");

  // Data state
  const [workInstructions, setWorkInstructions] = useState<IWorkInstructionOption[]>([]);
  const [inspectionDetails, setInspectionDetails] = useState<IInspectionDetail[]>([]);
  const [captureSearch, setCaptureSearch] = useState("");
  const captureSearchInput = useRef<HTMLInputElement>(null);
  const [reportDetails, setReportDetails] = useState<IInspectionReportDetails | null>(null);

  const canSearchCaptures = isManagerOrAbove(user?.roles ?? []) && inspectionDetails.length > 1;
  const captureQuery = canSearchCaptures ? normalizeCaptureSearch(captureSearch) : "";
  const visibleCaptures = inspectionDetails.flatMap((detail) => {
    if (!captureQuery) return [{ detail, matchedBoxLabel: "" }];

    const matches = (value: string | null | undefined) => normalizeCaptureSearch(value).includes(captureQuery);
    const box = detail.serial_numbers.find(({ serial_number, lot_number }) => matches(serial_number) || matches(lot_number));
    const legacyLotMatches = matches(detail.lot_number);
    const matchedBoxLabel = box
      ? [box.serial_number && `Serie ${box.serial_number}`, box.lot_number && `Lote ${box.lot_number}`].filter(Boolean).join(" · ")
      : legacyLotMatches ? `Lote ${detail.lot_number}` : "";
    const matchesCapture = [
      `Detalle #${detail.id}`,
      detail.inspector_name,
      toDateInputValue(detail.inspection_date),
      detail.inspection_date ? formatDate(detail.inspection_date) : null,
      detail.shift ? `Turno ${detail.shift}` : null,
    ].some(matches);

    return matchedBoxLabel || matchesCapture ? [{ detail, matchedBoxLabel }] : [];
  });

  // UI state
  const [loading, setLoading] = useState(false);
  const [workInstructionsLoading, setWorkInstructionsLoading] = useState(false);
  const [workInstructionsError, setWorkInstructionsError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<{ message: string; status?: number } | null>(null);
  const [reportAttempt, setReportAttempt] = useState(0);
  const [instructionsAttempt, setInstructionsAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Reset form
  const resetForm = () => {
    setLoading(false);
    setWorkInstructionId("");
    setStartDate("");
    setProblem("");
    setInspectionDetails([]);
    setCaptureSearch("");
    setReportDetails(null);
    setError(null);
    setLoadError(null);
  };

  useEffect(() => {
    if (open && !isViewMode) {
      let active = true;
      setWorkInstructions([]);
      setWorkInstructionsLoading(true);
      setWorkInstructionsError(null);
      fetchWorkInstructionsForSelect()
        .then((result) => {
          if (!active) return;
          setWorkInstructions(result.options);
          setWorkInstructionsError(result.error || null);
        })
        .catch(() => {
          if (active) setWorkInstructionsError("No fue posible cargar las instrucciones de trabajo.");
        })
        .finally(() => {
          if (active) setWorkInstructionsLoading(false);
        });
      return () => { active = false; };
    }
  }, [open, isViewMode, reportId, instructionsAttempt]);

  // Load report data when editing or viewing
  useEffect(() => {
    if (open && reportId && !isCreateMode) {
      let active = true;
      setLoading(true);
      setError(null);
      setLoadError(null);
      setReportDetails(null);
      setInspectionDetails([]);
      setCaptureSearch("");
      getInspectionReportDetails(reportId)
        .then((result) => {
          if (!active) return;
          if (result.success && result.data && result.data.report.id === reportId) {
            const { report, inspections } = result.data;
            setReportDetails(result.data);
            setWorkInstructionId(String(report.work_instruction_id));
            setStartDate(toDateInputValue(report.start_date));
            setProblem(report.problem || "");
            setInspectionDetails(inspections || []);
          } else {
            setLoadError({ message: result.error || "No fue posible cargar el reporte.", status: result.status });
          }
        })
        .catch(() => {
          if (active) setLoadError({ message: "No fue posible cargar el reporte." });
        })
        .finally(() => { if (active) setLoading(false); });
      return () => { active = false; };
    } else if (open && isCreateMode) {
      resetForm();
    }
  }, [open, reportId, isCreateMode, reportAttempt]);

  // Reset when modal closes
  useEffect(() => {
    if (!open) {
      resetForm();
    }
  }, [open]);

  const handleWorkInstructionChange = (value: string) => {
    const workInstruction = workInstructions.find((wi) => String(wi.id) === value);
    setError(null);
    setWorkInstructionId(value);
    setStartDate(toDateInputValue(workInstruction?.start_date));
    setProblem(workInstruction?.problem || "");
  };

  const handleSubmit = () => {
    if (isEditMode && reportDetails?.report.id !== reportId) return;
    setError(null);
    if (!workInstructionId || !startDate) {
      setError("Selecciona una instrucción de trabajo y una fecha de inicio.");
      return;
    }

    startTransition(async () => {
      const data = {
        work_instruction_id: Number(workInstructionId),
        start_date: startDate,
        problem: problem || undefined,
      };

      try {
        if (isEditMode && reportId) {
          const result = await updateInspectionReport(reportId, data);
          if (result.success) onOpenChange(false);
          else setError(result.error || "No fue posible guardar los cambios.");
          return;
        }

        const result = await createInspectionReport(data);
        if (result.success && result.id) {
          onOpenChange(false);
          router.push(`/detalles-inspeccion/crear?report_id=${result.id}`);
        } else setError(result.error || "No fue posible crear el reporte.");
      } catch {
        setError("No fue posible guardar los cambios. Inténtalo de nuevo.");
      }
    });
  };

  const handleViewInspectionDetail = (detailId: number) => {
    if (reportDetails?.report.id !== reportId) return;
    onOpenChange(false);
    router.push(`/detalles-inspeccion/${detailId}`);
  };

  const handleCreateInspectionDetail = () => {
    if (!reportId || reportDetails?.report.id !== reportId) return;
    onOpenChange(false);
    router.push(`/detalles-inspeccion/crear?report_id=${reportId}`);
  };

  const handleExportToExcel = () => {
    if (!reportId || reportDetails?.report.id !== reportId) return;
    // Open the export endpoint in a new tab - browser will download the file
    window.open(`/api/reports/${reportId}/export`, "_blank");
  };

  const getTitle = () => {
    switch (mode) {
      case "create":
        return "Nuevo reporte de inspección";
      case "edit":
        return "Editar reporte de inspección";
      case "view":
        return "Reporte de inspección";
    }
  };

  const report = reportDetails?.report.id === reportId ? reportDetails.report : undefined;
  const selectedWorkInstruction = useMemo(
    () => workInstructions.find((workInstruction) => String(workInstruction.id) === workInstructionId),
    [workInstructionId, workInstructions]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[90vw] max-w-[600px] flex-col overflow-hidden p-0">
        <div className="p-6 pb-0">
          <DialogHeader>
            <DialogTitle>{isCreateMode && inspectorView ? "Iniciar trabajo preparado" : getTitle()}</DialogTitle>
            <DialogDescription>
              {isCreateMode ? "Selecciona la instrucción, confirma su contexto y continúa con la captura." : report ? `Reporte #${report.id} · ${report.client_name}` : "Consulta y administra el reporte de inspección."}
            </DialogDescription>
          </DialogHeader>
        </div>

        {!isCreateMode && (loading || (!report && !loadError)) ? (
          <div className="flex items-center justify-center py-16" role="status">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="sr-only">Cargando reporte</span>
          </div>
        ) : loadError && !isCreateMode ? (
          <div className="mx-6 my-4 rounded-lg bg-destructive/10 p-4 text-sm text-destructive" role="alert">
            <p>{loadError.message}</p>
            {loadError.status === 401 ? (
              <Button asChild variant="outline" className="mt-4 min-h-11"><Link href="/login">Iniciar sesión de nuevo</Link></Button>
            ) : loadError.status === 403 || loadError.status === 404 ? (
              <p className="mt-2">Comprueba el cliente seleccionado o solicita acceso a tu supervisor.</p>
            ) : (
              <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={() => setReportAttempt((value) => value + 1)}>Reintentar</Button>
            )}
          </div>
        ) : (
          <div className="min-h-0 overflow-y-auto overscroll-contain p-6 pt-4">
            <div className="space-y-4">
              {error && <div className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive" role="alert">{error}</div>}
              {isCreateMode && (
                <div className="border-border bg-muted/30 flex items-start gap-3 rounded-lg border p-4">
                  <ClipboardCheck className="text-primary mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Elige el trabajo preparado</p>
                    <p className="text-muted-foreground mt-1 text-sm">Crear el reporte no ocurrirá hasta que confirmes. Después irás directamente a capturar el detalle.</p>
                  </div>
                </div>
              )}
              {/* Form Fields / View Fields */}
              {isViewMode && report ? (
                // View Mode - Read Only
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      IT Asociado
                    </p>
                    <p className="text-sm font-medium">
                      IT #{report.work_instruction_id} - {report.part_name}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Fecha de Inicio
                    </p>
                    <p className="text-sm font-medium">{formatDate(report.start_date)}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Servicio
                    </p>
                    <p className="text-sm font-medium">{report.service_name}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Cliente
                    </p>
                    <p className="text-sm font-medium">{report.client_name}</p>
                  </div>
                  {report.problem && (
                    <div className="space-y-1 sm:col-span-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Problema
                      </p>
                      <p className="text-sm whitespace-pre-wrap">{report.problem}</p>
                    </div>
                  )}
                </div>
              ) : !isViewMode ? (
                // Create/Edit Mode - Editable
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="workInstruction">Instrucción de trabajo *</Label>
                    <Select value={workInstructionId} onValueChange={handleWorkInstructionChange}>
                      <SelectTrigger id="workInstruction" className="min-h-11 w-full" disabled={workInstructionsLoading || Boolean(workInstructionsError)} aria-busy={workInstructionsLoading}>
                        <SelectValue placeholder={workInstructionsLoading ? "Cargando instrucciones..." : "Selecciona una instrucción..."} />
                      </SelectTrigger>
                      <SelectContent>
                        {workInstructions.length === 0 ? (
                          <SelectItem value="_empty" disabled>
                            No hay instrucciones de trabajo
                          </SelectItem>
                        ) : (
                          workInstructions.map((wi) => (
                            <SelectItem key={wi.id} value={String(wi.id)}>
                              IT #{wi.id} - {wi.part_name} ({wi.client_name})
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    {workInstructionsLoading && <p className="text-muted-foreground text-sm" role="status">Cargando trabajos autorizados…</p>}
                    {workInstructionsError && (
                      <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4" role="alert">
                        <p className="text-sm text-destructive">{workInstructionsError}</p>
                        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setInstructionsAttempt((value) => value + 1)}>
                          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Reintentar
                        </Button>
                      </div>
                    )}
                    {!workInstructionsLoading && !workInstructionsError && workInstructions.length === 0 && (
                      <p className="text-muted-foreground text-sm">No hay instrucciones disponibles para el cliente activo.</p>
                    )}
                  </div>

                  {selectedWorkInstruction && (
                    <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 sm:col-span-2 sm:grid-cols-2" aria-label="Contexto de la instrucción seleccionada">
                      <div className="sm:col-span-2">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pieza</p>
                        <p className="mt-1 break-words text-base font-semibold">{selectedWorkInstruction.part_name}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cliente</p>
                        <p className="mt-1 break-words text-sm font-medium">{selectedWorkInstruction.client_name}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Servicio</p>
                        <p className="mt-1 break-words text-sm font-medium">{selectedWorkInstruction.service_name}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Modalidad</p>
                        <p className="mt-1 text-sm font-medium">{selectedWorkInstruction.inspection_mode === "rate" ? "Por ritmo de inspección" : "Tiempo completo"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Problema / condición heredada</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm font-medium">{selectedWorkInstruction.problem || "Sin problema específico"}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="startDate">Fecha inicial del reporte *</Label>
                    <Input
                      id="startDate"
                      type="date"
                      className="min-h-11"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>

                  {isCreateMode && selectedWorkInstruction ? (
                    <details className="rounded-lg border bg-card px-4 sm:col-span-2">
                      <summary className="flex min-h-11 cursor-pointer items-center font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Ajustar problema para este reporte</summary>
                      <div className="space-y-2 pb-4 pt-2">
                        <Label htmlFor="problem">Problema</Label>
                        <Textarea id="problem" placeholder="Descripción del problema (si aplica)..." value={problem} onChange={(e) => setProblem(e.target.value)} rows={2} />
                      </div>
                    </details>
                  ) : !isCreateMode ? (
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="problem">Problema</Label>
                      <Textarea id="problem" placeholder="Descripción del problema (si aplica)..." value={problem} onChange={(e) => setProblem(e.target.value)} rows={2} />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Inspection details - shown for edit and view modes */}
              {!isCreateMode && report && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold">Capturas del reporte</p>
                        <p className="text-muted-foreground text-xs" aria-live="polite">
                          {captureQuery ? `${visibleCaptures.length} de ${inspectionDetails.length} capturas` : inspectionDetails.length === 1 ? "1 detalle registrado" : `${inspectionDetails.length} detalles registrados`}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" className="min-h-11" onClick={handleCreateInspectionDetail}><Plus className="mr-1.5 h-4 w-4" />Agregar captura</Button>
                    </div>

                    {canSearchCaptures && (
                      <div className="space-y-2">
                        <Label htmlFor="report-capture-search">Buscar captura</Label>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Input id="report-capture-search" ref={captureSearchInput} className="min-h-11 min-w-0" placeholder="Inspector, fecha, turno, detalle, serie o lote" value={captureSearch} onChange={(event) => setCaptureSearch(event.target.value)} />
                          {captureSearch && (
                            <Button type="button" variant="outline" className="min-h-11" onClick={() => {
                              setCaptureSearch("");
                              captureSearchInput.current?.focus();
                            }}>Limpiar búsqueda</Button>
                          )}
                        </div>
                      </div>
                    )}

                    {inspectionDetails.length === 0 ? (
                      <div className="border-border bg-muted/20 rounded-lg border border-dashed p-5 text-center">
                        <p className="text-sm font-medium">Este reporte aún no tiene capturas</p>
                        <p className="text-muted-foreground mt-1 text-sm">Agrega el primer detalle para registrar cajas, piezas y defectos.</p>
                        <Button className="mt-4 min-h-11" size="sm" onClick={handleCreateInspectionDetail}>Agregar primera captura<ArrowRight className="ml-2 h-4 w-4" /></Button>
                      </div>
                    ) : visibleCaptures.length === 0 ? (
                      <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-sm">No hay capturas que coincidan con la búsqueda.</p>
                    ) : (
                      <div className="space-y-2">
                        {visibleCaptures.map(({ detail, matchedBoxLabel }) => (
                          <button key={detail.id} type="button" className="border-border bg-card hover:bg-muted/50 focus-visible:ring-ring flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none" onClick={() => handleViewInspectionDetail(detail.id)}>
                            <div className="min-w-0">
                              <p className="text-sm font-medium">Detalle #{detail.id}</p>
                              <p className="text-muted-foreground mt-0.5 truncate text-xs">{detail.serial_numbers.length > 0 ? `${detail.serial_numbers.length} caja(s) · ${detail.inspector_name}` : `Sin cajas · ${detail.inspector_name}`}</p>
                              <p className="text-muted-foreground mt-0.5 text-xs">{formatDate(detail.inspection_date)} · Turno {detail.shift || "-"}</p>
                              {matchedBoxLabel && <p className="text-muted-foreground mt-0.5 break-words text-xs">{matchedBoxLabel}</p>}
                            </div>
                            <span className="text-primary flex shrink-0 items-center gap-1 text-xs font-medium">Abrir captura<ArrowRight className="h-4 w-4" /></span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t px-6 py-4 sm:flex-row sm:justify-end">
          <Button variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>
            {isViewMode ? "Cerrar" : "Cancelar"}
          </Button>
          {isViewMode && reportId && report && (
            <Button variant="outline" className="min-h-11" onClick={handleExportToExcel}>
              <Download className="mr-2 h-4 w-4" />
              Exportar Excel
            </Button>
          )}
          {isViewMode && reportId && report && (
            <Button className="min-h-11" onClick={handleCreateInspectionDetail}>Agregar captura<ArrowRight className="ml-2 h-4 w-4" /></Button>
          )}
          {(isCreateMode || (isEditMode && report)) && (
            <Button className="min-h-11" onClick={handleSubmit} disabled={isPending || (!isCreateMode && loading) || workInstructionsLoading || Boolean(workInstructionsError)} aria-busy={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Guardando...
                </>
              ) : isEditMode ? (
                "Guardar cambios"
              ) : (
                <>Crear y capturar detalle<ArrowRight className="ml-2 h-4 w-4" /></>
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
