"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateAccepted, validateInspectionBox } from "@/lib/inspectionBox";
import type { ISerialLotInput } from "../types/detalles-inspeccion.types";

const emptyBox = (): ISerialLotInput => ({ serial_number: "", lot_number: "", inspected_pieces: 0, accepted_pieces: 0, rejected_pieces: 0, reworked_pieces: 0 });
const fields = ["inspected_pieces", "rejected_pieces", "reworked_pieces"] as const;
const labels = { inspected_pieces: "Inspeccionadas", rejected_pieces: "Rechazadas", reworked_pieces: "Retrabajadas" };

interface Props {
  boxes: ISerialLotInput[];
  onChange: (boxes: ISerialLotInput[]) => void;
  onDirtyChange: (dirty: boolean) => void;
  canRemove: (box: ISerialLotInput) => boolean;
  disabled: boolean;
  error?: string;
}

export function PendingBoxes({ boxes, onChange, onDirtyChange, canRemove, disabled, error }: Props) {
  const [draft, setDraft] = useState<ISerialLotInput>(emptyBox);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [baseline, setBaseline] = useState<ISerialLotInput>(emptyBox);
  const [message, setMessage] = useState<string | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const totals = useMemo(() => boxes.reduce((sum, box) => ({ inspected: sum.inspected + box.inspected_pieces, rejected: sum.rejected + box.rejected_pieces }), { inspected: 0, rejected: 0 }), [boxes]);

  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  const reset = () => { const empty = emptyBox(); setDraft(empty); setBaseline(empty); setEditingIndex(null); setMessage(null); };
  const selectBox = (box: ISerialLotInput, index: number) => {
    if (dirty && !window.confirm("Hay cambios sin actualizar en la caja activa. ¿Descartarlos?")) return;
    setEditingIndex(index);
    setDraft({ ...box });
    setBaseline({ ...box });
    setMessage(null);
  };
  const update = (field: keyof ISerialLotInput, value: string | number) => {
    setDraft((current) => calculateAccepted({ ...current, [field]: value }));
    setMessage(null);
  };
  const save = () => {
    const value = calculateAccepted({ ...draft, serial_number: draft.serial_number.trim().toUpperCase(), lot_number: draft.lot_number.trim().toUpperCase() });
    const invalid = validateInspectionBox(value);
    if (invalid) return setMessage(invalid);
    if (value.serial_number && boxes.some((box, index) => index !== editingIndex && box.serial_number.trim().toUpperCase() === value.serial_number)) return setMessage("Este número de serie ya fue agregado.");
    if (editingIndex !== null) onChange(boxes.map((box, index) => index === editingIndex ? { ...value, client_id: box.client_id } : box));
    else {
      if (boxes.length >= 20) return setMessage("Se permite un máximo de 20 cajas.");
      onChange([...boxes, { ...value, client_id: crypto.randomUUID() }]);
    }
    reset();
  };
  const remove = (box: ISerialLotInput, index: number) => {
    if (!canRemove(box)) { setMessage("Esta caja tiene defectos pendientes. Elimínalos primero para conservar el control de sus evidencias."); return; }
    if (editingIndex === index && dirty && !window.confirm("La caja activa tiene cambios sin actualizar. ¿Descartarlos?")) return;
    if (!window.confirm(`¿Eliminar la caja ${index + 1} pendiente?`)) return;
    onChange(boxes.filter((_, itemIndex) => itemIndex !== index));
    if (editingIndex === index) reset();
    else if (editingIndex !== null && index < editingIndex) setEditingIndex(editingIndex - 1);
  };

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <aside className="min-w-0 rounded-lg border bg-muted/20 p-4" aria-label="Cajas pendientes">
        <p className="mb-2 text-sm text-muted-foreground">{totals.inspected} inspeccionadas · {totals.rejected} rechazadas</p>
        <details open>
        <summary className="min-h-11 cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-ring">Cajas pendientes: {boxes.length}/20</summary>
        <p className="mt-2 text-xs text-muted-foreground">Se guardarán al terminar el detalle.</p>
        <div className="mt-3 space-y-2">
          {boxes.map((box, index) => <div key={box.client_id ?? index} className="flex min-w-0 items-center gap-2 rounded-md border bg-background p-2">
            <button type="button" className="min-h-11 min-w-0 flex-1 break-words text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring" onClick={() => selectBox(box, index)} disabled={disabled}>Caja {index + 1} · {box.serial_number || box.lot_number}</button>
            {!disabled && <Button type="button" size="sm" variant="ghost" className="min-h-11 shrink-0" onClick={() => remove(box, index)} aria-label={`Eliminar caja ${index + 1}`}>Eliminar</Button>}
          </div>)}
          {boxes.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay cajas agregadas.</p>}
        </div>
        </details>
      </aside>
      {!disabled && <section className="min-w-0 rounded-lg border p-4" aria-label="Caja activa">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{editingIndex !== null ? "Editar caja pendiente" : "Caja activa"}</h3>{editingIndex !== null && <Button type="button" variant="ghost" className="min-h-11" onClick={() => { if (!dirty || window.confirm("¿Descartar cambios de la caja activa?")) reset(); }}>Nueva caja</Button>}</div>
        <p className="mt-1 text-sm text-muted-foreground">Captura una serie, un lote o ambos.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm">Serie<Input aria-label="Número de serie" maxLength={50} value={draft.serial_number} onChange={(e) => update("serial_number", e.target.value)} className="mt-1 min-h-11" /></label>
          <label className="min-w-0 text-sm">Lote<Input aria-label="Número de lote" maxLength={50} value={draft.lot_number} onChange={(e) => update("lot_number", e.target.value)} className="mt-1 min-h-11" /></label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {fields.map((field) => <label key={field} className="min-w-0 text-sm">{labels[field]}<span className="mt-1 flex min-w-0 items-center gap-1"><Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label={`Reducir ${labels[field]}`} onClick={() => update(field, Math.max(0, (Number.isFinite(draft[field]) ? draft[field] : 0) - 1))}>−</Button><Input type="number" min="0" step="1" aria-label={labels[field]} value={Number.isFinite(draft[field]) ? draft[field] : ""} onChange={(e) => update(field, e.target.value === "" ? NaN : Number(e.target.value))} className="min-h-11 min-w-0" /><Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label={`Aumentar ${labels[field]}`} onClick={() => update(field, (Number.isFinite(draft[field]) ? draft[field] : 0) + 1)}>+</Button></span></label>)}
          <div className="text-sm">Aceptadas (automáticas)<p className="mt-1 rounded-md bg-muted p-3 font-semibold" aria-live="polite">{Number.isFinite(draft.accepted_pieces) ? draft.accepted_pieces : "—"}</p></div>
        </div>
        {(message || error) && <p role="alert" className="mt-3 text-sm text-destructive">{message || error}</p>}
        <Button type="button" className="mt-4 min-h-11 w-full" onClick={save}>{editingIndex !== null ? "Actualizar caja" : "Agregar caja y continuar"}</Button>
      </section>}
      {disabled && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
