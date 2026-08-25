import { todayAtClinic } from "@/features/client-portal/lib/format";

export interface ProbeReport {
  clinicTimezone: string;
  deviceTimezone: string;
  stubbedInstant: string;
  atClinic: string;
  onDevice: string;
  realDayAtClinic: string;
  beforeMidnightAtClinic: string;
  afterMidnightAtClinic: string;
  singleDigitDay: string;
  failure: string | null;
}

const CLINIC = "America/Manaus";

const STUBBED = "2027-03-14T15:30:00Z";

const BEFORE_MIDNIGHT = "2027-03-15T03:59:00Z";
const AFTER_MIDNIGHT = "2027-03-15T04:01:00Z";

const SINGLE_DIGIT = "2027-01-05T15:00:00Z";

function withNowFixedAt<T>(instant: string, run: () => T): T {
  const real = Date.now;

  Date.now = () => new Date(instant).getTime();

  try {
    return run();
  } finally {
    Date.now = real;
  }
}

function dayAt(instant: string, timeZone: string | undefined): string {
  return withNowFixedAt(instant, () => todayAtClinic(timeZone));
}

const report: ProbeReport = {
  clinicTimezone: CLINIC,
  deviceTimezone: process.env.TZ ?? "",
  stubbedInstant: STUBBED,
  atClinic: "",
  onDevice: "",
  realDayAtClinic: todayAtClinic(CLINIC),
  beforeMidnightAtClinic: "",
  afterMidnightAtClinic: "",
  singleDigitDay: "",
  failure: null,
};

try {
  report.atClinic = dayAt(STUBBED, CLINIC);
  report.onDevice = dayAt(STUBBED, undefined);
  report.beforeMidnightAtClinic = dayAt(BEFORE_MIDNIGHT, CLINIC);
  report.afterMidnightAtClinic = dayAt(AFTER_MIDNIGHT, CLINIC);
  report.singleDigitDay = dayAt(SINGLE_DIGIT, CLINIC);
} catch (error) {
  report.failure = `${(error as Error).constructor.name}: ${(error as Error).message}`;
}

console.log(JSON.stringify(report));
