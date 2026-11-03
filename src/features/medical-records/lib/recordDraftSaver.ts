import { errorCode } from "@/shared/lib/http-error";
import type { MedicalRecordStatus } from "@/shared/types/medicalRecord";

export type DraftSaveStatus = "idle" | "pending" | "saving" | "saved" | "failed" | "locked";

export interface DraftSnapshot {
  status: DraftSaveStatus;
  savedAt: Date | null;
  recordId: string | null;
  unsaved: boolean;
  error: unknown;
}

export interface DraftRecordRef {
  id: string;
  status: MedicalRecordStatus;
}

export interface DraftTransport<Values> {
  create: () => Promise<string>;
  update: (recordId: string, values: Values) => Promise<void>;
  reload: () => Promise<DraftRecordRef | null>;
}

export type DraftSeal =
  | { status: "sealed"; recordId: string }
  | { status: "locked" }
  | { status: "failed" };

const AUTOSAVE_DELAY_MS = 1500;

function isConflict(error: unknown): boolean {
  return errorCode(error) === "RESOURCE_CONFLICT";
}

export class RecordDraftSaver<Values> {
  private values: Values | null = null;
  private version = 0;
  private savedVersion = 0;
  private saving = false;
  private rerun = false;
  private failed = false;
  private error: unknown = null;
  private locked = false;
  private active = true;
  private held = false;
  private savedAt: Date | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private creating: Promise<string> | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private readonly transport: DraftTransport<Values>,
    private recordId: string | null,
    private readonly onUpdate: (snapshot: DraftSnapshot) => void,
    private readonly delay = AUTOSAVE_DELAY_MS,
  ) {}

  snapshot(): DraftSnapshot {
    return {
      status: this.status(),
      savedAt: this.savedAt,
      recordId: this.recordId,
      unsaved: this.version > this.savedVersion,
      error: this.error,
    };
  }

  readonly change = (values: Values): void => {
    if (this.locked || !this.active) return;

    this.values = values;
    this.version += 1;
    this.clearTimer();
    if (!this.held) this.timer = setTimeout(this.flush, this.delay);
    this.publish();
  };

  readonly flush = (): void => {
    if (!this.held) this.startSave();
  };

  readonly seal = async (): Promise<DraftSeal> => {
    this.held = true;
    this.startSave();
    await this.waitIdle();

    if (this.locked) return { status: "locked" };
    if (this.version > this.savedVersion || !this.recordId) return { status: "failed" };

    return { status: "sealed", recordId: this.recordId };
  };

  readonly release = (): void => {
    this.held = false;
    if (this.locked || this.failed || this.version === this.savedVersion) return;

    this.clearTimer();
    this.timer = setTimeout(this.flush, this.delay);
  };

  readonly ensureRecord = (): Promise<string> => {
    if (this.recordId) return Promise.resolve(this.recordId);

    this.creating ??= this.createDraft().finally(() => {
      this.creating = null;
    });

    return this.creating;
  };

  adopt(recordId: string): void {
    if (this.recordId) return;

    this.recordId = recordId;
    this.publish();
  }

  markFinalized(): void {
    if (!this.locked) this.lock();
  }

  activate(): void {
    this.active = true;
  }

  dispose(): void {
    this.active = false;
    this.flush();
  }

  private async waitIdle(): Promise<void> {
    if (!this.running) return;

    await this.running;
    await this.waitIdle();
  }

  private async createDraft(): Promise<string> {
    try {
      return this.takeRecord(await this.transport.create());
    } catch (error) {
      if (!isConflict(error)) throw error;

      const existing = await this.transport.reload();
      if (existing?.status === "draft") return this.takeRecord(existing.id);
      if (existing) this.lock();

      throw error;
    }
  }

  private async update(recordId: string, values: Values): Promise<void> {
    try {
      await this.transport.update(recordId, values);
    } catch (error) {
      if (isConflict(error)) this.lock();
      throw error;
    }
  }

  private async save(): Promise<void> {
    const version = this.version;
    const values = this.values as Values;
    this.saving = true;
    this.publish();

    try {
      const recordId = await this.ensureRecord();
      await this.update(recordId, values);
      this.savedVersion = version;
      this.savedAt = new Date();
      this.failed = false;
      this.error = null;
    } catch (error) {
      this.failed = !this.locked;
      this.error = error;
    } finally {
      this.saving = false;
    }

    if (this.rerun) {
      this.rerun = false;
      this.startSave();
    }
    this.publish();
  }

  private startSave(): void {
    this.clearTimer();
    if (this.locked || this.version === this.savedVersion) return;

    if (this.saving) {
      this.rerun = true;
      return;
    }

    const run = this.save();
    this.running = run;
    void run.finally(() => {
      if (this.running === run) this.running = null;
    });
  }

  private takeRecord(recordId: string): string {
    this.recordId = recordId;
    this.publish();

    return recordId;
  }

  private lock(): void {
    this.locked = true;
    this.rerun = false;
    this.clearTimer();
    this.publish();
  }

  private status(): DraftSaveStatus {
    if (this.locked) return "locked";
    if (this.saving) return "saving";
    if (this.failed) return "failed";
    if (this.version > this.savedVersion) return "pending";

    return this.savedAt ? "saved" : "idle";
  }

  private clearTimer(): void {
    if (this.timer === undefined) return;

    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private publish(): void {
    if (this.active) this.onUpdate(this.snapshot());
  }
}
