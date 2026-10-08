import type { MaintenanceWindow } from "@/shared/types/maintenance";
import { maintenancePhase } from "./maintenance";

const window: MaintenanceWindow = {
  id: "m1",
  resource: { type: "room", id: "r1" },
  starts_at: "2026-10-08T12:00:00Z",
  ends_at: "2026-10-08T15:00:00Z",
  notes: null,
  created_at: "2026-10-01T10:00:00Z",
} as MaintenanceWindow;

describe("maintenancePhase", () => {
  test("fica em andamento a partir do início e encerrada a partir do fim", () => {
    expect(maintenancePhase(window, Date.parse("2026-10-08T11:59:59Z"))).toBe("scheduled");
    expect(maintenancePhase(window, Date.parse("2026-10-08T12:00:00Z"))).toBe("ongoing");
    expect(maintenancePhase(window, Date.parse("2026-10-08T15:00:00Z"))).toBe("finished");
  });
});
