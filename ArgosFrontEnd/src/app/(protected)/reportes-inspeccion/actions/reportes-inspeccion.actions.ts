"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  IInspectionReport,
  CreateInspectionReportData,
  UpdateInspectionReportData,
  IInspectionReportDetails,
  IWorkInstructionOptionsResult,
} from "@/app/(protected)/reportes-inspeccion/types/reportes-inspeccion.types";
import { ACTIVE_CLIENT_COOKIE, parseActiveClientId } from "@/lib/clientScope";

const EXPRESS_BASE_URL = process.env.EXPRESS_BASE_URL;

export async function fetchWorkInstructionsForSelect(): Promise<IWorkInstructionOptionsResult> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const queryParams = new URLSearchParams({ limit: "1000" });
    const activeClientId = parseActiveClientId(
      cookieStore.get(ACTIVE_CLIENT_COOKIE)?.value
    );
    if (activeClientId) queryParams.set("client_id", String(activeClientId));

    const res = await fetch(`${EXPRESS_BASE_URL}/work-instructions?${queryParams}`, {
      method: "GET",
      headers: {
        Cookie: `session=${session}`,
      },
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.motive || "Failed to fetch work instructions");
    }

    const options = (json.data || []).map(
      (wi: {
        id: number;
        start_date: string | null;
        inspection_mode: "rate" | "full_time";
        problem: string | null;
        part_name: string;
        service_name: string;
        client_name: string;
      }) => ({
        id: wi.id,
        start_date: wi.start_date,
        inspection_mode: wi.inspection_mode,
        problem: wi.problem,
        part_name: wi.part_name,
        service_name: wi.service_name,
        client_name: wi.client_name,
      })
    );
    return { options };
  } catch (err) {
    console.error("Fetch work instructions for select error:", err);
    return { options: [], error: "No fue posible cargar las instrucciones de trabajo." };
  }
}

export async function createInspectionReport(
  data: CreateInspectionReportData
): Promise<{ success: boolean; id?: number; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/reports/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session=${session}`,
      },
      body: JSON.stringify(data),
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.motive || "Failed to create inspection report");
    }

    revalidatePath("/reportes-inspeccion");
    return { success: true, id: json.id };
  } catch (err) {
    console.error("Create inspection report error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function updateInspectionReport(
  id: number,
  data: UpdateInspectionReportData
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

    const res = await fetch(`${EXPRESS_BASE_URL}/reports/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session=${session}`,
      },
      body: JSON.stringify(data),
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.motive || "Failed to update inspection report");
    }

    revalidatePath("/reportes-inspeccion");
    return { success: true };
  } catch (err) {
    console.error("Update inspection report error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function getInspectionReportById(
  id: number
): Promise<{ success: boolean; data?: IInspectionReport; error?: string }> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/reports/${id}`, {
      method: "GET",
      headers: {
        Cookie: `session=${session}`,
      },
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.motive || "Failed to fetch inspection report");
    }

    const report = json.data?.report;
    if (!report) {
      throw new Error("Inspection report data not found");
    }

    return { success: true, data: report };
  } catch (err) {
    console.error("Get inspection report error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function getInspectionReportDetails(
  id: number
): Promise<{
  success: boolean;
  data?: IInspectionReportDetails;
  error?: string;
  status?: number;
}> {
  try {
    if (!EXPRESS_BASE_URL) {
      throw new Error("EXPRESS_BASE_URL is not defined");
    }

    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
      throw new Error("No session cookie");
    }

    const res = await fetch(`${EXPRESS_BASE_URL}/reports/${id}`, {
      method: "GET",
      headers: {
        Cookie: `session=${session}`,
      },
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: json.motive || "Failed to fetch inspection report details",
        status: res.status,
      };
    }

    if (!json.data) {
      throw new Error("Inspection report data not found");
    }

    return {
      success: true,
      data: json.data as IInspectionReportDetails,
    };
  } catch (err) {
    console.error("Get inspection report details error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
      status: 500,
    };
  }
}

export async function deleteInspectionReport(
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

    const res = await fetch(`${EXPRESS_BASE_URL}/reports/${id}`, {
      method: "DELETE",
      headers: {
        Cookie: `session=${session}`,
      },
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.motive || "Failed to delete inspection report");
    }

    revalidatePath("/reportes-inspeccion");
    return { success: true };
  } catch (err) {
    console.error("Delete inspection report error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
