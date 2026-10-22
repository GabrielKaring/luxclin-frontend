import { toast } from "sonner";
import { FieldSaveError } from "@/shared/api/fieldSaveError";

export function notifyFieldSaveError(err: Error) {
  if (!(err instanceof FieldSaveError) || err.notify) toast.error(err.message);
}
