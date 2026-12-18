"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { calculateAccepted, sumInspectionBoxes, validateInspectionBox } from "@/lib/inspectionBox";
import type { ISerialLotInput } from "../types/detalles-inspeccion.types";

const emptyBox = (): ISerialLotInput => ({ serial_number: "", lot_number: "", inspected_pieces: 0, accepted_pieces: 0, rejected_pieces: 0, reworked_pieces: 0 });
const fields = ["inspected_pieces", "rejected_pieces", "reworked_pieces"] as const;
const labels = { inspected_pieces: "Inspeccionadas", rejected_pieces: "Rechazadas", reworked_pieces: "Retrabajadas" };

interface Props {
  boxes: ISerialLotInput[];
  onChange: (boxes: ISerialLotInput[]) => void;
  onDirtyChange: (dirty: boolean) => void;
  onActiveBoxChange?: (boxKey: string | null) => void;
  canRemove: (box: ISerialLotInput) => boolean;
  disabled: boolean;
  error?: string;
}

export function PendingBoxes({ boxes, onChange, onDirtyChange, onActiveBoxChange, canRemove, disabled, error }: Props) {
  const [draft, setDraft] = useState<ISerialLotInput>(emptyBox);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [baseline, setBaseline] = useState<ISerialLotInput>(emptyBox);
  const [message, setMessage] = useState<string | null>(null);
  const [switchTarget, setSwitchTarget] = useState<number | "new" | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const totals = useMemo(() => sumInspectionBoxes(boxes), [boxes]);

  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => { setListOpen(window.matchMedia("(min-width: 768px)").matches); }, []);
  useEffect(() => { if (message) errorRef.current?.focus(); }, [message]);
  const reset = () => { const empty = emptyBox(); setDraft(empty); setBaseline(empty); setEditingIndex(null); setMessage(null); };
  const selectBox = (box: ISerialLotInput, index: number) => {
    setEditingIndex(index);
    setDraft({ ...box });
    setBaseline({ ...box });
    onActiveBoxChange?.(box.client_id ?? null);
    setMessage(null);
  };
  const switchTo = (target: number | "new") => {
    if (target === "new") { reset(); onActiveBoxChange?.(null); }
    else if (boxes[target]) selectBox(boxes[target], target);
    setSwitchTarget(null);
  };
  const requestSwitch = (target: number | "new") => {
    if (target === editingIndex) return;
    if (dirty) setSwitchTarget(target);
    else switchTo(target);
  };
  const update = (field: keyof ISerialLotInput, value: string | number) => {
    setDraft((current) => calculateAccepted({ ...current, [field]: value }));
    setMessage(null);
  };
  const save = (): boolean => {
    const value = calculateAccepted({ ...draft, serial_number: draft.serial_number.trim().toUpperCase(), lot_number: draft.lot_number.trim().toUpperCase() });
    const invalid = validateInspectionBox(value);
    if (invalid) { setMessage(invalid); return false; }
    if (value.serial_number && boxes.some((box, index) => index !== editingIndex && box.serial_number.trim().toUpperCase() === value.serial_number)) { setMessage("Este número de serie ya fue agregado."); return false; }
    if (editingIndex !== null) { onChange(boxes.map((box, index) => index === editingIndex ? { ...value, client_id: box.client_id } : box)); onActiveBoxChange?.(boxes[editingIndex].client_id ?? null); }
    else {
      if (boxes.length >= 20) { setMessage("Se permite un máximo de 20 cajas."); return false; }
      const clientId = crypto.randomUUID();
      onChange([...boxes, { ...value, client_id: clientId }]);
      onActiveBoxChange?.(clientId);
    }
    reset();
    return true;
  };
  const remove = (box: ISerialLotInput, index: number) => {
    if (!canRemove(box)) { setMessage("Esta caja tiene defectos pendientes. Elimínalos primero para conservar el control de sus evidencias."); return; }
    if (editingIndex === index && dirty && !window.confirm("La caja activa tiene cambios sin actualizar. ¿Descartarlos?")) return;
    if (!window.confirm(`¿Eliminar la caja ${index + 1} pendiente?`)) return;
    onChange(boxes.filter((_, itemIndex) => itemIndex !== index));
    onActiveBoxChange?.(null);
    if (editingIndex === index) reset();
    else if (editingIndex !== null && index < editingIndex) setEditingIndex(editingIndex - 1);
  };

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <aside className="min-w-0 rounded-lg border bg-muted/20 p-4" aria-label="Cajas pendientes">
        <div className="mb-2 grid grid-cols-2 gap-2 text-sm" aria-live="polite"><p>Inspeccionadas: {totals.inspected_pieces}</p><p>Aceptadas: {totals.accepted_pieces}</p><p>Rechazadas: {totals.rejected_pieces}</p><p>Retrabajadas: {totals.reworked_pieces}</p></div>
        <details open={listOpen} onToggle={(event) => setListOpen(event.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-ring">Cajas pendientes: {boxes.length}/20</summary>
        <p className="mt-2 text-xs text-muted-foreground">Se guardarán al terminar el detalle.</p>
        <div className="mt-3 space-y-2">
          {boxes.map((box, index) => <div key={box.client_id ?? index} className="flex min-w-0 items-center gap-2 rounded-md border bg-background p-2">
            <button type="button" aria-pressed={editingIndex === index} className="min-h-11 min-w-0 flex-1 break-words text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring" onClick={() => requestSwitch(index)} disabled={disabled}>Caja {index + 1} · {box.serial_number || box.lot_number}</button>
            {!disabled && <Button type="button" size="sm" variant="ghost" className="min-h-11 shrink-0" onClick={() => remove(box, index)} aria-label={`Eliminar caja ${index + 1}`}>Eliminar</Button>}
          </div>)}
          {boxes.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay cajas agregadas.</p>}
        </div>
        </details>
      </aside>
      {!disabled && <section className="min-w-0 rounded-lg border p-4" aria-label="Caja activa">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{editingIndex !== null ? `Caja activa ${editingIndex + 1}` : `Nueva caja ${boxes.length + 1}`}</h3>{editingIndex !== null && <Button type="button" variant="ghost" className="min-h-11" onClick={() => requestSwitch("new")}>Nueva caja</Button>}</div>
        <p className="mt-1 text-sm text-muted-foreground">Captura una serie, un lote o ambos.</p>
        <div className="mt-4 grid gap-3 xl:grid-cols-2">
          <label className="min-w-0 text-sm">Serie<Input aria-label="Número de serie" maxLength={50} value={draft.serial_number} onChange={(e) => update("serial_number", e.target.value)} className="mt-1 min-h-11" /></label>
          <label className="min-w-0 text-sm">Lote<Input aria-label="Número de lote" maxLength={50} value={draft.lot_number} onChange={(e) => update("lot_number", e.target.value)} className="mt-1 min-h-11" /></label>
        </div>
        <div className="mt-4 grid gap-3 xl:grid-cols-2">
          {fields.map((field) => <label key={field} className="min-w-0 text-sm">{labels[field]}<span className="mt-1 flex min-w-0 items-center gap-1"><Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label={`Reducir ${labels[field]}`} onClick={() => update(field, Math.max(0, (Number.isFinite(draft[field]) ? draft[field] : 0) - 1))}>−</Button><Input type="number" min="0" step="1" aria-label={labels[field]} value={Number.isFinite(draft[field]) ? draft[field] : ""} onChange={(e) => update(field, e.target.value === "" ? NaN : Number(e.target.value))} className="min-h-11 min-w-0" /><Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label={`Aumentar ${labels[field]}`} onClick={() => update(field, (Number.isFinite(draft[field]) ? draft[field] : 0) + 1)}>+</Button></span></label>)}
          <div className="text-sm">Aceptadas (automáticas)<p className="mt-1 rounded-md bg-muted p-3 font-semibold" aria-live="polite">{Number.isFinite(draft.accepted_pieces) ? draft.accepted_pieces : "—"}</p></div>
        </div>
        {(message || error) && <p ref={errorRef} tabIndex={-1} role="alert" className="mt-3 text-sm text-destructive">{message || error}</p>}
        <Button type="button" data-box-save className="mt-4 min-h-11 w-full" onClick={save}>{editingIndex !== null ? "Actualizar caja" : "Agregar caja y continuar"}</Button>
      </section>}
      {disabled && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Dialog open={switchTarget !== null} onOpenChange={(open) => { if (!open) setSwitchTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Cambios en la caja activa</DialogTitle><DialogDescription>Elige qué hacer con los cambios antes de cambiar de caja.</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setSwitchTarget(null)}>Seguir editando</Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => { if (switchTarget !== null) switchTo(switchTarget); }}>Descartar y cambiar</Button>
            <Button type="button" className="min-h-11" onClick={() => { if (switchTarget !== null) { if (save()) switchTo(switchTarget); else setSwitchTarget(null); } }}>Conservar y cambiar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
