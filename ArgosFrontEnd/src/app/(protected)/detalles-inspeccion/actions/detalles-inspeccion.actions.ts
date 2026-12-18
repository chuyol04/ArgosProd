"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  IInspectionDetailExtended,
  IInspectionDetailFormData,
  IInspector,
  IReportOption,
  ISerialLotInput,
  ISerialNumber,
} from "@/app/(protected)/detalles-inspeccion/types/detalles-inspeccion.types";

const EXPRESS_BASE_URL = process.env.EXPRESS_BASE_URL;

export async function getInspectionDetailById(
  id: number
): Promise<{ success: boolean; data?: IInspectionDetailExtended; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/inspection-details/${id}`, {
      method: "GET",
      headers: {
        Cookie: `session=${session}`,
      },
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to fetch inspection detail");
    }

    return { success: true, data: json.data };
  } catch (err) {
    console.error("Get inspection detail error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function createInspectionDetail(
  data: IInspectionDetailFormData
): Promise<{ success: boolean; id?: number; serial_numbers?: ISerialNumber[]; error?: string; uncertain?: boolean }> {
  let requestStarted = false;
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    requestStarted = true;
    const res = await fetch(`${EXPRESS_BASE_URL}/inspection-details/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session=${session}`,
      },
      body: JSON.stringify(data),
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      return { success: false, error: json.motive || "No se pudo crear el detalle", uncertain: res.status >= 500 || res.ok };
    }

    if (!json.id) return { success: false, uncertain: true, error: "No se recibió el identificador del detalle." };
    try {
      revalidatePath("/detalles-inspeccion");
      revalidatePath("/reportes-inspeccion");
    } catch (err) {
      console.error("Inspection detail cache revalidation error:", err);
    }
    return { success: true, id: json.id, serial_numbers: json.serial_numbers };
  } catch (err) {
    console.error("Create inspection detail error:", err);
    return {
      success: false,
      uncertain: requestStarted,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function updateInspectionDetail(
  id: number,
  data: Partial<IInspectionDetailFormData>
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/inspection-details/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session=${session}`,
      },
      body: JSON.stringify(data),
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to update inspection detail");
    }

    revalidatePath("/detalles-inspeccion");
    revalidatePath("/reportes-inspeccion");
    return { success: true };
  } catch (err) {
    console.error("Update inspection detail error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function deleteInspectionDetail(
  id: number
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/inspection-details/${id}`, {
      method: "DELETE",
      headers: {
        Cookie: `session=${session}`,
      },
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to delete inspection detail");
    }

    revalidatePath("/detalles-inspeccion");
    revalidatePath("/reportes-inspeccion");
    return { success: true };
  } catch (err) {
    console.error("Delete inspection detail error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function addSerialNumber(
  inspectionDetailId: number,
  value: ISerialLotInput
): Promise<{ success: boolean; data?: ISerialNumber; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(
      `${EXPRESS_BASE_URL}/inspection-details/${inspectionDetailId}/serial-numbers`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session=${session}`,
        },
        body: JSON.stringify(value),
      }
    );

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to add serial number");
    }

    revalidatePath("/detalles-inspeccion");
    return { success: true, data: json as ISerialNumber };
  } catch (err) {
    console.error("Add serial number error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function updateSerialNumber(
  inspectionDetailId: number,
  serialId: number,
  value: ISerialLotInput
): Promise<{ success: boolean; data?: ISerialNumber; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) throw new Error("EXPRESS_BASE_URL is not defined");
    const session = (await cookies()).get("session")?.value;
    if (!session) throw new Error("No session cookie");
    const res = await fetch(
      `${EXPRESS_BASE_URL}/inspection-details/${inspectionDetailId}/serial-numbers/${serialId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: `session=${session}` },
        body: JSON.stringify(value),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.motive || "Failed to update serial number");
    revalidatePath("/detalles-inspeccion");
    revalidatePath("/reportes-inspeccion");
    return { success: true, data: json as ISerialNumber };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

export async function deleteSerialNumber(
  inspectionDetailId: number,
  serialId: number
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(
      `${EXPRESS_BASE_URL}/inspection-details/${inspectionDetailId}/serial-numbers/${serialId}`,
      {
        method: "DELETE",
        headers: {
          Cookie: `session=${session}`,
        },
      }
    );

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to delete serial number");
    }

    revalidatePath("/detalles-inspeccion");
    return { success: true };
  } catch (err) {
    console.error("Delete serial number error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function fetchInspectorsForSelect(workInstructionId?: number): Promise<IInspector[]> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    // If work_instruction_id is provided, filter inspectors by collaborators
    const url = workInstructionId
      ? `${EXPRESS_BASE_URL}/work-instructions/users/select?work_instruction_id=${workInstructionId}`
      : `${EXPRESS_BASE_URL}/work-instructions/users/select`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Cookie: `session=${session}`,
      },
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to fetch inspectors");
    }

    return (json.data || []).map((u: { id: number; name: string }) => ({
      id: u.id,
      name: u.name,
    }));
  } catch (err) {
    console.error("Fetch inspectors error:", err);
    return [];
  }
}

export async function fetchReportsForSelect(): Promise<IReportOption[]> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/reports?limit=100`, {
      method: "GET",
      headers: {
        Cookie: `session=${session}`,
      },
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.motive || "Failed to fetch reports");
    }

    return (json.data || []).map(
      (r: {
        id: number;
        work_instruction_id: number;
        part_name: string;
        service_name: string;
        problem: string | null;
        inspection_mode: "rate" | "full_time";
        inspection_rate_per_hour: number | null;
      }) => ({
        id: r.id,
        work_instruction_id: r.work_instruction_id,
        part_name: r.part_name,
        service_name: r.service_name,
        problem: r.problem,
        inspection_mode: r.inspection_mode,
        inspection_rate_per_hour: r.inspection_rate_per_hour,
      })
    );
  } catch (err) {
    console.error("Fetch reports error:", err);
    return [];
  }
}
