"use client";

import { useState, useTransition, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Pencil, Save, X, Trash2, AlertTriangle, ClipboardCheck } from "lucide-react";
import { useUser } from "@/contexts/users/userContext";
import {
  IInspectionDetailExtended,
  IInspectionDetailFormData,
  ISerialLotInput,
  IInspector,
  IReportOption,
} from "@/app/(protected)/detalles-inspeccion/types/detalles-inspeccion.types";
import {
  createInspectionDetail,
  updateInspectionDetail,
  deleteInspectionDetail,
  fetchInspectorsForSelect,
} from "@/app/(protected)/detalles-inspeccion/actions/detalles-inspeccion.actions";
import { DefectsSection, DefectsSectionHandle } from "./DefectsSection";
import { SerialNumbersInput } from "./SerialNumbersInput";
import { PendingBoxes } from "./PendingBoxes";
import { pendingBoxKey, sumInspectionBoxes, validateInspectionBox } from "@/lib/inspectionBox";
import { CLIENT_SCOPE_CHANGE_EVENT } from "@/lib/clientScope";
import { guardHistoryTraversal } from "@/lib/guardHistoryTraversal";
import {
  toDateInputValue,
  toTimeInputValue,
  formatDateDisplay,
  formatTimeDisplay,
  isPastLocalDate,
  emptyToUndefined,
  calculateWorkedHours,
  isoWeekFromDate,
  isInvalidTimeRange,
  isOvernightTimeRange,
  isValidTimeFormat,
} from "@/lib/dateTimeUtils";

type Mode = "view" | "edit" | "create";

// Fields that must be filled before saving, in the same top-to-bottom order
// they appear in the form - used to jump to the first one that fails.
type RequiredField =
  | "serial_numbers"
  | "inspector_id"
  | "shift"
  | "inspection_date"
  | "manufacture_date"
  | "start_time"
  | "end_time";

const REQUIRED_FIELD_ORDER: RequiredField[] = [
  "inspector_id",
  "shift",
  "inspection_date",
  "manufacture_date",
  "start_time",
  "end_time",
  "serial_numbers",
];

function validateFormData(
  data: IInspectionDetailFormData,
  serialNumbersCount: number
): Partial<Record<RequiredField, string>> {
  const errors: Partial<Record<RequiredField, string>> = {};
  const REQUIRED_MESSAGE = "Este campo es obligatorio.";

  if (serialNumbersCount === 0) {
    errors.serial_numbers = "Agrega al menos una caja con serie o lote.";
  } else {
    const invalidBox = data.serial_lots?.find((box) => validateInspectionBox(box));
    if (invalidBox) errors.serial_numbers = validateInspectionBox(invalidBox)!;
  }
  if (!data.inspector_id) errors.inspector_id = REQUIRED_MESSAGE;

  if (!data.shift) {
    errors.shift = REQUIRED_MESSAGE;
  } else if (!/^\d+$/.test(data.shift)) {
    errors.shift = "Ingresa un número de turno válido.";
  }

  if (!data.inspection_date) errors.inspection_date = REQUIRED_MESSAGE;

  if (!data.manufacture_date) {
    errors.manufacture_date = REQUIRED_MESSAGE;
  } else if (data.inspection_date && data.manufacture_date > data.inspection_date) {
    errors.manufacture_date =
      "La fecha de manufactura no puede ser posterior a la fecha de inspección.";
  }

  if (!data.start_time) {
    errors.start_time = REQUIRED_MESSAGE;
  } else if (!isValidTimeFormat(data.start_time)) {
    errors.start_time = "Formato de hora inválido.";
  }

  if (!data.end_time) {
    errors.end_time = REQUIRED_MESSAGE;
  } else if (!isValidTimeFormat(data.end_time)) {
    errors.end_time = "Formato de hora inválido.";
  } else if (
    data.start_time &&
    isValidTimeFormat(data.start_time) &&
    isInvalidTimeRange(data.start_time, data.end_time)
  ) {
    errors.end_time = "La hora de inicio y la hora de fin no pueden ser iguales.";
  }

  return errors;
}

interface InspectionDetailFormProps {
  detail?: IInspectionDetailExtended;
  inspectors: IInspector[];
  reports: IReportOption[];
  initialMode?: Mode;
  reportId?: number;
}

// Reusable field component for consistent styling
function FormField({
  label,
  value,
  isReadOnly,
  children,
  valueClassName = "",
  error,
  fieldRef,
}: {
  label: string;
  value?: string | number | null;
  isReadOnly: boolean;
  children?: React.ReactNode;
  valueClassName?: string;
  error?: string;
  fieldRef?: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div ref={fieldRef} className="space-y-1.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {isReadOnly ? (
        <p className={`text-sm font-medium text-foreground ${valueClassName}`}>
          {value ?? "-"}
        </p>
      ) : (
        children
      )}
      {!isReadOnly && error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

const formatDate = formatDateDisplay;
const formatTime = formatTimeDisplay;
const toInputDate = toDateInputValue;

export default function InspectionDetailForm({
  detail,
  inspectors,
  reports,
  initialMode = "view",
  reportId,
}: InspectionDetailFormProps) {
  const router = useRouter();
  const { user } = useUser();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [distributionError, setDistributionError] = useState<string | null>(null);
  const [partialSave, setPartialSave] = useState<{ id: number; failures: string[] } | null>(null);
  const [uncertainCreate, setUncertainCreate] = useState(false);
  const savingRef = useRef(false);
  const defectsCardRef = useRef<HTMLDivElement>(null);
  const createdDetailId = useRef<number | null>(null);
  const [completedDetailId, setCompletedDetailId] = useState<number | null>(null);
  const defectsSectionRef = useRef<DefectsSectionHandle>(null);
  const allowDiscardNavigation = useRef(false);
  const [boxDraftDirty, setBoxDraftDirty] = useState(false);
  const [activeBoxKey, setActiveBoxKey] = useState<string | null>(null);

  // Required-field validation: errors are computed continuously but only
  // shown once the user leaves that field (touched) or tries to save.
  const [touched, setTouched] = useState<Partial<Record<RequiredField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const fieldRefs = useRef<Partial<Record<RequiredField, HTMLDivElement | null>>>({});
  const setFieldRef = (field: RequiredField) => (el: HTMLDivElement | null) => {
    fieldRefs.current[field] = el;
  };
  const handleBlurField = (field: RequiredField) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  // Role-based permissions
  const isManagerOrAbove = useMemo(() => {
    return user?.roles?.some((r) => r === "Manager" || r === "Admin") ?? false;
  }, [user?.roles]);
  const isInspectorOnly = (user?.roles?.includes("Inspector") ?? false) && !isManagerOrAbove;

  // Check if inspection is from a past date
  const isPastInspection = useMemo(() => {
    return isPastLocalDate(detail?.inspection_date);
  }, [detail?.inspection_date]);

  // Can edit: M+A always, Inspectors only same-day
  const canEdit = isManagerOrAbove || !isPastInspection;
  // Can delete: M+A only
  const canDelete = isManagerOrAbove;

  const [formData, setFormData] = useState<IInspectionDetailFormData>({
    inspection_report_id: detail?.inspection_report_id || reportId || 0,
    serial_numbers: [],
    serial_lots: [],
    inspector_id: detail?.inspector_id ?? (isInspectorOnly ? user?.id : undefined),
    hours: detail?.hours ?? undefined,
    week: detail?.week ?? undefined,
    inspection_date: toInputDate(detail?.inspection_date ?? null),
    manufacture_date: toInputDate(detail?.manufacture_date ?? null),
    comments: detail?.comments ?? "",
    inspected_pieces: detail?.inspected_pieces ?? undefined,
    accepted_pieces: detail?.accepted_pieces ?? undefined,
    rejected_pieces: detail?.rejected_pieces ?? undefined,
    reworked_pieces: detail?.reworked_pieces ?? undefined,
    start_time: toTimeInputValue(detail?.start_time ?? null),
    end_time: toTimeInputValue(detail?.end_time ?? null),
    shift: detail?.shift != null ? String(detail.shift) : "",
  });

  // State for filtered inspectors based on selected report's work instruction
  const [filteredInspectors, setFilteredInspectors] = useState<IInspector[]>(inspectors);
  const [isLoadingInspectors, setIsLoadingInspectors] = useState(false);

  // Fetch inspectors filtered by work instruction when report changes
  useEffect(() => {
    const selectedReportId = formData.inspection_report_id;
    if (!selectedReportId || selectedReportId === 0) {
      setFilteredInspectors(inspectors);
      return;
    }

    // Find the selected report to get its work_instruction_id
    const selectedReport = reports.find((r) => r.id === selectedReportId);
    if (!selectedReport?.work_instruction_id) {
      setFilteredInspectors(inspectors);
      return;
    }

    // Fetch inspectors for this work instruction
    setIsLoadingInspectors(true);
    fetchInspectorsForSelect(selectedReport.work_instruction_id)
      .then((data) => {
        setFilteredInspectors(data.length > 0 ? data : inspectors);
      })
      .catch(() => {
        setFilteredInspectors(inspectors);
      })
      .finally(() => {
        setIsLoadingInspectors(false);
      });
  }, [formData.inspection_report_id, reports, inspectors]);

  const isReadOnly = mode === "view";
  const isCreate = mode === "create";
  const hasPendingBoxes = isCreate && completedDetailId === null && !partialSave && (boxDraftDirty || (formData.serial_lots?.length ?? 0) > 0);

  useEffect(() => {
    if (isCreate && isInspectorOnly && user?.id) {
      setFormData((current) => current.inspector_id === user.id ? current : { ...current, inspector_id: user.id });
    }
  }, [isCreate, isInspectorOnly, user?.id]);

  useEffect(() => {
    if (!hasPendingBoxes) return;
    const warn = (event: BeforeUnloadEvent) => { if (!allowDiscardNavigation.current) { event.preventDefault(); event.returnValue = ""; } };
    const warnClientChange = (event: Event) => {
      if (savingRef.current) { event.preventDefault(); return; }
      if (!window.confirm("Hay cajas pendientes de guardar. ¿Descartar la captura y cambiar de cliente?")) {
        event.preventDefault();
        return;
      }
      allowDiscardNavigation.current = true;
      (event as CustomEvent<{ discardPending: boolean }>).detail.discardPending = true;
    };
    const warnLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.download || link.origin !== window.location.origin || link.href === window.location.href) return;
      if (savingRef.current) { event.preventDefault(); return; }
      if (!window.confirm("Hay cajas pendientes de guardar. ¿Descartar la captura?")) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener(CLIENT_SCOPE_CHANGE_EVENT, warnClientChange);
    document.addEventListener("click", warnLink, true);
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    const stopGuardingHistory = guardHistoryTraversal(
      navigation,
      () => !allowDiscardNavigation.current,
      () => !savingRef.current && window.confirm("Hay cajas pendientes de guardar. ¿Descartar la captura?"),
    );
    return () => { stopGuardingHistory(); window.removeEventListener("beforeunload", warn); window.removeEventListener(CLIENT_SCOPE_CHANGE_EVENT, warnClientChange); document.removeEventListener("click", warnLink, true); };
  }, [hasPendingBoxes]);

  const handleInputChange = (
    field: keyof IInspectionDetailFormData,
    value: string | number | string[] | ISerialLotInput[] | undefined
  ) => {
    if (savingRef.current) return;
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const [serialBoxes, setSerialBoxes] = useState(detail?.serial_numbers ?? []);
  const handlePendingSerialsChange = useCallback((values: ISerialLotInput[]) => {
    if (savingRef.current) return;
    setFormData((previous) => ({ ...previous, serial_lots: values, ...sumInspectionBoxes(values) }));
  }, []);
  const handleSerialTotalsChange = useCallback((totals: {
    inspected_pieces: number;
    accepted_pieces: number;
    rejected_pieces: number;
    reworked_pieces: number;
  }) => {
    setFormData((previous) => ({ ...previous, ...totals }));
  }, []);

  // Worked hours = end_time - start_time for THIS inspector's own entry only
  // (never summed across inspectors, never multiplied by headcount). Always
  // derived while editing/creating - the field itself stays read-only.
  const computedHours = useMemo(
    () => calculateWorkedHours(formData.start_time, formData.end_time),
    [formData.start_time, formData.end_time]
  );
  const isOvernightShift = useMemo(
    () => isOvernightTimeRange(formData.start_time, formData.end_time),
    [formData.start_time, formData.end_time]
  );

  // Saved-mode serial/lot count, reported up by SerialNumbersInput - only
  // relevant when editing an existing detail (pending-mode count instead
  // comes straight from formData.serial_numbers).
  const [savedSerialNumbersCount, setSavedSerialNumbersCount] = useState(
    detail?.serial_numbers?.length ?? 0
  );
  const serialNumbersCount = detail
    ? savedSerialNumbersCount
    : formData.serial_lots?.length ?? 0;

  const fieldErrors = useMemo(
    () => validateFormData(formData, serialNumbersCount),
    [formData, serialNumbersCount]
  );
  const showError = (field: RequiredField) =>
    touched[field] || submitAttempted ? fieldErrors[field] : undefined;

  useEffect(() => {
    if (isReadOnly) return;
    setFormData((prev) => ({ ...prev, hours: computedHours ?? undefined }));
  }, [computedHours, isReadOnly]);

  useEffect(() => {
    if (isReadOnly) return;
    setFormData((prev) => ({ ...prev, week: isoWeekFromDate(prev.inspection_date) }));
  }, [formData.inspection_date, isReadOnly]);

  // "Rate de Inspección": horas TEÓRICAS que debería tomar la caja según el
  // rate (piezas/hora) configurado en la instrucción de trabajo, distinto de
  // "Horas Trabajadas" (horas REALES por hora_inicio/hora_fin). Se recalcula
  // solo cuando cambian las piezas inspeccionadas o el rate de la instrucción.
  const selectedReport = reports.find((r) => r.id === formData.inspection_report_id);
  const inspectionMode = detail?.inspection_mode ?? selectedReport?.inspection_mode ?? "rate";
  const inspectionRate = detail?.inspection_rate_per_hour ?? selectedReport?.inspection_rate_per_hour ?? null;
  const estimatedHoursByRate = useMemo(() => {
    if (inspectionRate == null || inspectionRate === 0) return null;
    return Math.round(((formData.inspected_pieces || 0) / inspectionRate) * 100) / 100;
  }, [formData.inspected_pieces, inspectionRate]);

  // "Problema / Condición Revisada": inherited from the parent report - what
  // is being inspected/looked for (e.g. "Golpe / Falta de ranura"). For an
  // existing detail it comes from the join (report_problem); while creating,
  // it's looked up from the currently-selected report in the dropdown.
  const reportProblem = useMemo(() => {
    if (detail) return detail.report_problem;
    return reports.find((r) => r.id === formData.inspection_report_id)?.problem ?? null;
  }, [detail, reports, formData.inspection_report_id]);

  const workInstructionId = useMemo(
    () =>
      detail?.work_instruction_id ??
      reports.find((report) => report.id === formData.inspection_report_id)?.work_instruction_id,
    [detail, reports, formData.inspection_report_id]
  );

  // Sum of defect quantities reported by DefectsSection, compared against
  // rejected pieces. The per-box distribution is validated before saving.
  const [defectsTotalQuantity, setDefectsTotalQuantity] = useState(0);
  const rejectedPieces = formData.rejected_pieces || 0;
  const defectsMismatch =
    (rejectedPieces > 0 || defectsTotalQuantity > 0) && defectsTotalQuantity !== rejectedPieces;

  const handleSave = () => {
    if (savingRef.current || uncertainCreate || partialSave || createdDetailId.current !== null) return;
    setError(null);
    setDistributionError(null);

    if (isCreate && boxDraftDirty) {
      setError("Agrega o actualiza la caja activa antes de guardar el detalle.");
      fieldRefs.current.serial_numbers?.scrollIntoView({ block: "center" });
      fieldRefs.current.serial_numbers?.querySelector<HTMLElement>("[data-box-save]")?.focus();
      return;
    }

    const errors = validateFormData(formData, serialNumbersCount);
    if (Object.keys(errors).length > 0) {
      setSubmitAttempted(true);
      const firstErrorField = REQUIRED_FIELD_ORDER.find((f) => errors[f]);
      if (firstErrorField) {
        const el = fieldRefs.current[firstErrorField];
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
        el?.querySelector<HTMLElement>("input, button, select, textarea")?.focus();
      }
      return;
    }

    if (isCreate && defectsSectionRef.current?.hasUnconfirmedDefect()) {
      setDistributionError("Guarda los cambios del defecto en captura o descártalos antes de guardar el detalle.");
      defectsCardRef.current?.scrollIntoView({ block: "center" });
      defectsCardRef.current?.focus();
      return;
    }
    const defectDistributionError = defectsSectionRef.current?.validateDistribution();
    if (defectDistributionError) {
      setDistributionError(defectDistributionError);
      defectsCardRef.current?.scrollIntoView({ block: "center" });
      defectsCardRef.current?.focus();
      return;
    }

    // Empty date/time inputs must be sent as `undefined` (omit field on update,
    // null on create), never as "" - the DATE/TIME columns reject empty strings.
    const payload: IInspectionDetailFormData = {
      ...formData,
      inspection_date: emptyToUndefined(formData.inspection_date),
      manufacture_date: emptyToUndefined(formData.manufacture_date),
      start_time: emptyToUndefined(formData.start_time),
      end_time: emptyToUndefined(formData.end_time),
    };

    savingRef.current = true;
    startTransition(async () => {
      try {
      if (isCreate) {
        if (!payload.inspection_report_id) {
          setError("Debe seleccionar un reporte de inspección");
          return;
        }
        let result;
        try { result = await createInspectionDetail(payload); }
        catch { result = { success: false, uncertain: true }; }
        if (result.success && result.id) {
          createdDetailId.current = result.id;
          let failedDefects: string[];
          try {
            failedDefects = defectsSectionRef.current
              ? await defectsSectionRef.current.commitPendingDefects(result.id, result.serial_numbers ?? [])
              : ["No se pudo comprobar el registro de defectos."];
          } catch {
            failedDefects = ["No se pudo comprobar el resultado de los defectos."];
          }
          if (failedDefects.length > 0) {
            setPartialSave({ id: result.id, failures: failedDefects });
            return;
          }
          setCompletedDetailId(result.id);
          router.push("/home");
        } else if (result.uncertain) {
          setUncertainCreate(true);
          setError("No se pudo confirmar si se creó el detalle. Antes de intentar otra captura, abre el reporte y comprueba sus detalles para evitar duplicados.");
        } else {
          setError(result.error || "Error al crear detalle");
        }
      } else if (detail) {
        const result = await updateInspectionDetail(detail.id, payload);
        if (result.success) {
          setMode("view");
          router.refresh();
        } else {
          setError(result.error || "Error al actualizar detalle");
        }
      }
      } finally {
        savingRef.current = false;
      }
    });
  };

  const handleDelete = () => {
    if (!detail) return;
    if (!confirm("¿Estás seguro de que deseas eliminar este detalle de inspección?")) return;

    startTransition(async () => {
      const result = await deleteInspectionDetail(detail.id);
      if (result.success) {
        router.push("/reportes-inspeccion");
      } else {
        setError(result.error || "Error al eliminar detalle");
      }
    });
  };

  const handleCancel = () => {
    if (hasPendingBoxes && !window.confirm("Hay cajas pendientes de guardar. ¿Descartar la captura?")) return;
    if (isCreate) {
      router.push("/reportes-inspeccion");
    } else {
      setMode("view");
      setFormData({
        inspection_report_id: detail?.inspection_report_id || 0,
        serial_numbers: [],
        serial_lots: [],
        inspector_id: detail?.inspector_id ?? undefined,
        hours: detail?.hours ?? undefined,
        week: detail?.week ?? undefined,
        inspection_date: toInputDate(detail?.inspection_date ?? null),
        manufacture_date: toInputDate(detail?.manufacture_date ?? null),
        comments: detail?.comments ?? "",
        inspected_pieces: detail?.inspected_pieces ?? undefined,
        accepted_pieces: detail?.accepted_pieces ?? undefined,
        rejected_pieces: detail?.rejected_pieces ?? undefined,
        reworked_pieces: detail?.reworked_pieces ?? undefined,
        start_time: toTimeInputValue(detail?.start_time ?? null),
        end_time: toTimeInputValue(detail?.end_time ?? null),
        shift: detail?.shift != null ? String(detail.shift) : "",
      });
    }
    setError(null);
    setTouched({});
    setSubmitAttempted(false);
  };

  if (completedDetailId !== null) {
    return <div className="mx-auto max-w-2xl space-y-4 rounded-lg border p-5" role="status"><h1 className="text-xl font-bold">Detalle #{completedDetailId} guardado</h1><p>El detalle, las cajas y los defectos preparados se registraron.</p><Button className="min-h-11" onClick={() => router.push(`/detalles-inspeccion/${completedDetailId}`)}>Abrir detalle guardado</Button></div>;
  }

  if (partialSave) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-lg border border-amber-300 bg-amber-50 p-5 text-amber-950" role="alert">
        <h1 className="text-xl font-bold">Guardado parcial: detalle #{partialSave.id}</h1>
        <p>El detalle y sus cajas se guardaron. No se pudo confirmar el registro de estos defectos:</p>
        <ul className="list-disc pl-5">{partialSave.failures.map((failure, index) => <li key={index}>{failure}</li>)}</ul>
        <p>Abre el detalle y comprueba qué defectos y evidencias aparecen antes de agregar los faltantes manualmente. Algunos resultados podrían haberse guardado aunque no se recibiera confirmación. La foto pendiente ya no está disponible aquí; vuelve a seleccionarla si falta en el detalle.</p>
        <Button className="min-h-11" onClick={() => router.push(`/detalles-inspeccion/${partialSave.id}`)}>Abrir detalle guardado</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-6" inert={isPending} aria-busy={isPending}>
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Button variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" onClick={() => { if (!hasPendingBoxes || window.confirm("Hay cajas pendientes de guardar. ¿Descartar la captura?")) router.push("/reportes-inspeccion"); }} aria-label="Volver a reportes">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 space-y-1">
            <p className="text-primary text-xs font-semibold uppercase tracking-[0.16em]">{isCreate ? "Paso 2 de 2" : isReadOnly ? "Consulta" : "Edición"}</p>
            <h1 className="text-foreground text-2xl font-bold text-balance lg:text-3xl">
              {isCreate ? "Capturar detalle de inspección" : `Detalle #${detail?.id}`}
            </h1>
            {detail && (
              <p className="text-sm text-muted-foreground">
                {detail.part_name} - {detail.service_name}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {isReadOnly && (
            <>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  onClick={() => {
                    setTouched({});
                    setSubmitAttempted(false);
                    setMode("edit");
                  }}
                >
                  <Pencil className="mr-1.5 h-4 w-4" />
                  Editar
                </Button>
              )}
              {canDelete && (
                <Button variant="destructive" size="sm" className="min-h-11" onClick={handleDelete} disabled={isPending}>
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Eliminar
                </Button>
              )}
            </>
          )}
          {!isReadOnly && (
            <Button variant="outline" size="sm" className="min-h-11" onClick={handleCancel} disabled={isPending}>
              <X className="mr-1.5 h-4 w-4" />
              Cancelar
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {error}
          {uncertainCreate && <Button variant="outline" className="ml-2 min-h-11" onClick={() => { if (!hasPendingBoxes || window.confirm("La captura en pantalla se descartará al salir. ¿Comprobar el reporte?")) router.push("/reportes-inspeccion"); }}>Comprobar reporte</Button>}
        </div>
      )}

      {/* Context Info Card - View Only */}
      {detail && (
        <Card className="bg-muted/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Contexto del reporte</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Reporte</p>
              <p className="text-sm font-medium">#{detail.inspection_report_id}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pieza</p>
              <p className="text-sm font-medium">{detail.part_name}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Servicio</p>
              <p className="text-sm font-medium">{detail.service_name}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Cliente</p>
              <p className="text-sm font-medium">{detail.client_name}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Report Selection - Only for Create */}
      {isCreate && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Selecciona el reporte</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">La instrucción, el cliente y los defectos disponibles dependen del reporte.</p>
            <Select
              value={formData.inspection_report_id ? String(formData.inspection_report_id) : ""}
              onValueChange={(val) => {
                if (Number(val) !== formData.inspection_report_id && hasPendingBoxes) {
                  setError("Termina o descarta las cajas y defectos pendientes antes de cambiar de reporte.");
                  return;
                }
                handleInputChange("inspection_report_id", Number(val));
              }}
            >
              <SelectTrigger className="min-h-11 w-full" aria-label="Reporte de inspección">
                <SelectValue placeholder="Seleccione un reporte" />
              </SelectTrigger>
              <SelectContent>
                {reports.length === 0 ? (
                  <SelectItem value="_empty" disabled>
                    No hay reportes
                  </SelectItem>
                ) : (
                  reports.map((report) => (
                    <SelectItem key={report.id} value={String(report.id)}>
                      #{report.id} - {report.part_name} ({report.service_name})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {selectedReport && (
              <div className="border-border bg-muted/30 grid grid-cols-1 gap-3 rounded-lg border p-4 text-sm sm:grid-cols-3">
                <div><p className="text-muted-foreground text-xs">Reporte</p><p className="font-medium">#{selectedReport.id}</p></div>
                <div><p className="text-muted-foreground text-xs">Pieza</p><p className="font-medium">{selectedReport.part_name}</p></div>
                <div><p className="text-muted-foreground text-xs">Servicio</p><p className="font-medium">{selectedReport.service_name}</p></div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Problema / Condición Revisada - what's being inspected/looked for in
          this box, inherited read-only from the parent report. Not the same
          as a "Defecto" (what was actually found), captured further below. */}
      {reportProblem && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
              Problema / Condición Revisada
            </p>
            <p className="mt-1 text-sm font-medium whitespace-pre-wrap text-amber-950">
              {reportProblem}
            </p>
          </CardContent>
        </Card>
      )}

      {!isReadOnly && (
        <div className="border-border bg-muted/30 flex items-start gap-3 rounded-lg border p-4">
          <ClipboardCheck className="text-primary mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="text-sm font-medium">Cómo se guarda esta captura</p>
            <p className="text-muted-foreground text-sm">{isCreate ? "Agrega las cajas, distribuye las piezas rechazadas entre sus defectos y usa “Guardar detalle” al final. Primero se guardan el detalle y las cajas; después se registran los defectos y sus evidencias. Si algo falla, revisa el detalle guardado." : "Las cajas y los defectos se guardan con sus propios botones. Usa “Guardar detalle” para conservar inspector, fechas, turno y comentarios."}</p>
          </div>
        </div>
      )}

      {/* Jornada */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">1. Jornada</CardTitle>
          <p className="text-sm text-muted-foreground">Confirma quién realiza la inspección, el turno y las fechas de esta captura.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            <FormField
              label="Inspector *"
              value={detail?.inspector_name ?? (isInspectorOnly ? user?.name : undefined)}
              isReadOnly={isReadOnly || isInspectorOnly}
              error={showError("inspector_id")}
              fieldRef={setFieldRef("inspector_id")}
            >
              <Select
                value={formData.inspector_id ? String(formData.inspector_id) : ""}
                onValueChange={(val) => {
                  handleInputChange("inspector_id", val ? Number(val) : undefined);
                  handleBlurField("inspector_id");
                }}
              >
                <SelectTrigger
                  className="min-h-11 w-full"
                  onBlur={() => handleBlurField("inspector_id")}
                  aria-invalid={!!showError("inspector_id")}
                >
                  <SelectValue placeholder="Seleccione inspector" />
                </SelectTrigger>
                <SelectContent>
                  {isLoadingInspectors ? (
                    <SelectItem value="_loading" disabled>
                      Cargando inspectores...
                    </SelectItem>
                  ) : filteredInspectors.length === 0 ? (
                    <SelectItem value="_empty" disabled>
                      No hay inspectores asignados
                    </SelectItem>
                  ) : (
                    filteredInspectors.map((inspector) => (
                      <SelectItem key={inspector.id} value={String(inspector.id)}>
                        {inspector.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label="Turno *"
              value={detail?.shift}
              isReadOnly={isReadOnly}
              error={showError("shift")}
              fieldRef={setFieldRef("shift")}
            >
              <Input
                className="min-h-11"
                type="number"
                min="0"
                inputMode="numeric"
                value={formData.shift || ""}
                onChange={(e) => handleInputChange("shift", e.target.value.replace(/\D/g, ""))}
                onBlur={() => handleBlurField("shift")}
                placeholder="Ej: 1, 2, 3"
                aria-invalid={!!showError("shift")}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField
              label="Fecha de inspección *"
              value={formatDate(detail?.inspection_date || null)}
              isReadOnly={isReadOnly}
              error={showError("inspection_date")}
              fieldRef={setFieldRef("inspection_date")}
            >
              <Input
                className="min-h-11"
                type="date"
                value={formData.inspection_date || ""}
                onChange={(e) => handleInputChange("inspection_date", e.target.value)}
                onBlur={() => handleBlurField("inspection_date")}
                aria-invalid={!!showError("inspection_date")}
              />
            </FormField>

            <FormField
              label="Fecha de manufactura *"
              value={formatDate(detail?.manufacture_date || null)}
              isReadOnly={isReadOnly}
              error={showError("manufacture_date")}
              fieldRef={setFieldRef("manufacture_date")}
            >
              <Input
                className="min-h-11"
                type="date"
                value={formData.manufacture_date || ""}
                onChange={(e) => handleInputChange("manufacture_date", e.target.value)}
                onBlur={() => handleBlurField("manufacture_date")}
                aria-invalid={!!showError("manufacture_date")}
              />
            </FormField>

            <FormField label="Semana (automática)" value={detail?.week} isReadOnly={isReadOnly}>
              <Input
                className="min-h-11"
                type="number"
                min="1"
                value={formData.week ?? ""}
                readOnly
                disabled
                placeholder="Se calcula con la fecha"
              />
            </FormField>
          </div>
        </CardContent>
      </Card>

      {/* Horario */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">2. Horario</CardTitle>
          <p className="text-sm text-muted-foreground">Registra el inicio y fin; las horas trabajadas se calculan automáticamente.</p>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField
            label="Hora de Inicio *"
            value={formatTime(detail?.start_time || null)}
            isReadOnly={isReadOnly}
            error={showError("start_time")}
            fieldRef={setFieldRef("start_time")}
          >
            <Input
              className="min-h-11"
              type="time"
              step={60}
              lang="es-MX"
              value={formData.start_time || ""}
              onChange={(e) => handleInputChange("start_time", e.target.value)}
              onBlur={() => handleBlurField("start_time")}
              aria-invalid={!!showError("start_time")}
            />
          </FormField>

          <FormField
            label="Hora de Fin *"
            value={formatTime(detail?.end_time || null)}
            isReadOnly={isReadOnly}
            error={showError("end_time")}
            fieldRef={setFieldRef("end_time")}
          >
            <Input
              className="min-h-11"
              type="time"
              step={60}
              lang="es-MX"
              value={formData.end_time || ""}
              onChange={(e) => handleInputChange("end_time", e.target.value)}
              onBlur={() => handleBlurField("end_time")}
              aria-invalid={!!showError("end_time")}
            />
          </FormField>

          {/* Horas Trabajadas: siempre de solo lectura, calculada automáticamente
              como hora_fin - hora_inicio para este inspector (no se suma ni se
              multiplica por colaboradores). */}
          <FormField label="Horas Trabajadas" value={detail?.hours} isReadOnly={isReadOnly}>
            <Input
              className="min-h-11"
              type="text"
              value={computedHours ?? ""}
              readOnly
              disabled
              placeholder="Se calcula con hora inicio/fin"
            />
          </FormField>
          {isOvernightShift && (
            <p className="col-span-full text-sm font-medium text-foreground" aria-live="polite">
              La hora de fin corresponde al día siguiente. Total: {computedHours} horas.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Cajas y piezas */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">3. Cajas y piezas</CardTitle>
          <p className="text-sm text-muted-foreground">Agrega cada serie o lote y captura sus cantidades antes de registrar defectos.</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div ref={setFieldRef("serial_numbers")} className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Número de serie o lote *
            </p>
            {isCreate ? <PendingBoxes
              boxes={formData.serial_lots ?? []}
              onChange={handlePendingSerialsChange}
              onDirtyChange={setBoxDraftDirty}
              onActiveBoxChange={setActiveBoxKey}
              canRemove={(box) => !defectsSectionRef.current?.hasPendingDefectsForBox(pendingBoxKey(box))}
              disabled={isReadOnly || !canEdit}
              error={showError("serial_numbers")}
            /> : <SerialNumbersInput
              inspectionDetailId={detail?.id ?? null}
              disabled={isReadOnly || !canEdit}
              canDelete={canDelete}
              error={showError("serial_numbers")}
              pendingValues={formData.serial_lots ?? []}
              onPendingValuesChange={handlePendingSerialsChange}
              initialSerialNumbers={detail?.serial_numbers ?? []}
              onCountChange={setSavedSerialNumbersCount}
              onTotalsChange={handleSerialTotalsChange}
              onSerialsChange={setSerialBoxes}
            />}
          </div>

          {!isCreate && <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-4" aria-live="polite">
            <FormField label="Inspeccionadas" value={formData.inspected_pieces ?? 0} isReadOnly valueClassName="text-base" />
            <FormField label="Aceptadas" value={formData.accepted_pieces ?? 0} isReadOnly valueClassName="text-base text-green-600" />
            <FormField label="Rechazadas" value={formData.rejected_pieces ?? 0} isReadOnly valueClassName="text-base text-red-600" />
            <FormField label="Retrabajadas" value={formData.reworked_pieces ?? 0} isReadOnly valueClassName="text-base text-yellow-600" />
          </div>}
        </CardContent>
      </Card>

      {/* Defectos y evidencia */}
      <Card ref={defectsCardRef} tabIndex={-1}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">4. Defectos y evidencia</CardTitle>
          <p className="text-sm text-muted-foreground">Distribuye las piezas rechazadas por caja y agrega una fotografía cuando corresponda.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {distributionError && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{distributionError}</p>}
          {defectsMismatch && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                La suma de los defectos ({defectsTotalQuantity}) no coincide con las piezas
                rechazadas ({rejectedPieces}). Revisa las cantidades.
              </p>
            </div>
          )}
          <DefectsSection
            ref={defectsSectionRef}
            inspectionDetailId={detail?.id ?? null}
            workInstructionId={workInstructionId}
            rejectedPieces={rejectedPieces}
            disabled={isReadOnly || !canEdit}
            onTotalQuantityChange={setDefectsTotalQuantity}
            serialBoxes={serialBoxes}
            pendingSerialBoxes={formData.serial_lots ?? []}
            activeBoxKey={activeBoxKey}
          />
        </CardContent>
      </Card>

      {/* Revisión final */}
      <Card className={!isReadOnly ? "border-primary/30 bg-primary/5" : undefined}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">5. Revisión final</CardTitle>
          <p className="text-sm text-muted-foreground">Comprueba el resumen y agrega una nota antes de terminar.</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-lg border bg-background p-3 text-sm">
            <p className="font-medium">{isCreate ? "Cajas y defectos pendientes de guardar" : "Cajas y defectos registrados por separado"}</p>
            <p>Jornada: {formData.inspection_date ? formatDate(formData.inspection_date) : "fecha pendiente"} · {formData.start_time || "inicio pendiente"}–{formData.end_time || "fin pendiente"}{isOvernightShift ? " (termina al día siguiente)" : ""} · {computedHours == null ? "duración pendiente" : `${computedHours} horas trabajadas`}</p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-live="polite">
            <div><p className="text-xs text-muted-foreground">Cajas</p><p className="text-base font-semibold">{serialNumbersCount}</p></div>
            <div><p className="text-xs text-muted-foreground">Inspeccionadas</p><p className="text-base font-semibold">{formData.inspected_pieces ?? 0}</p></div>
            <div><p className="text-xs text-muted-foreground">Rechazadas</p><p className="text-base font-semibold text-red-600">{rejectedPieces}</p></div>
            <div><p className="text-xs text-muted-foreground">En defectos</p><p className="text-base font-semibold">{defectsTotalQuantity}</p></div>
          </div>

          {(detail || formData.inspection_report_id > 0) && (
            <div className="border-t pt-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Modalidad de inspección</p>
              {inspectionMode === "full_time" ? (
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-muted-foreground">Modalidad</p><p className="text-sm font-medium">Full time</p></div>
                  <div><p className="text-xs text-muted-foreground">Horas calculadas</p><p className="text-sm font-medium">{computedHours == null ? "Pendiente" : `${computedHours.toFixed(2)} horas`}</p></div>
                </div>
              ) : inspectionRate == null ? (
                <p className="text-sm text-muted-foreground">Rate no configurado</p>
              ) : inspectionRate === 0 ? (
                <p className="text-sm text-muted-foreground">Rate no válido</p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div><p className="text-xs text-muted-foreground">Rate establecido</p><p className="text-sm font-medium">{inspectionRate} piezas por hora</p></div>
                  <div><p className="text-xs text-muted-foreground">Piezas inspeccionadas</p><p className="text-sm font-medium">{formData.inspected_pieces ?? 0}</p></div>
                  <div><p className="text-xs text-muted-foreground">Horas estimadas</p><p className="text-sm font-medium">{(estimatedHoursByRate ?? 0).toFixed(2)} horas</p></div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2 border-t pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comentarios</p>
            {isReadOnly ? (
              <p className="whitespace-pre-wrap text-sm text-foreground">{detail?.comments || "Sin comentarios"}</p>
            ) : (
              <Textarea
                className="min-h-24"
                placeholder="Agrega una observación si es necesaria..."
                value={formData.comments || ""}
                onChange={(e) => handleInputChange("comments", e.target.value)}
                rows={4}
              />
            )}
          </div>
          {!isReadOnly && (
            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" className="min-h-11" onClick={handleCancel} disabled={isPending}>Cancelar</Button>
              <Button className="min-h-11" onClick={handleSave} disabled={isPending || uncertainCreate} aria-busy={isPending}><Save className="mr-2 h-4 w-4" />{isPending ? "Guardando..." : "Guardar detalle"}</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
