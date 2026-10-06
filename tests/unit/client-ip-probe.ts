import { trustedClientIp } from "@/shared/lib/client-ip";

export interface ProbeCall {
  atMs: number;
  forwardedFor: string | null;
}

export interface ProbeReport {
  nodeEnv: string;
  resolved: (string | null)[];
  warnings: string[];
  failure: string | null;
}

const calls = JSON.parse(process.argv[2]) as ProbeCall[];

const START = Date.parse("2027-03-14T12:00:00Z");

const report: ProbeReport = {
  nodeEnv: process.env.NODE_ENV ?? "",
  resolved: [],
  warnings: [],
  failure: null,
};

const realNow = Date.now;
const realWarn = console.warn;

console.warn = (...args: unknown[]) => {
  report.warnings.push(args.map(String).join(" "));
};

try {
  for (const call of calls) {
    Date.now = () => START + call.atMs;

    const headers = new Headers();
    if (call.forwardedFor !== null) headers.set("x-forwarded-for", call.forwardedFor);

    report.resolved.push(trustedClientIp(headers));
  }
} catch (error) {
  report.failure = `${(error as Error).constructor.name}: ${(error as Error).message}`;
} finally {
  Date.now = realNow;
  console.warn = realWarn;
}

console.log(JSON.stringify(report));
