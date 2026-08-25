import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ClinicTimezoneProvider,
  useClinicTimezone,
} from "@/features/client-portal/hooks/useClinicTimezone";

export interface Observation {
  type: string;
  value: string | null;
  isNull: boolean;
  read: boolean;
  formatted: string | null;
  failure: string | null;
}

export interface ProbeReport {
  withTimezone: Observation;
  withoutTimezone: Observation;
  withoutProvider: Observation;
}

const INSTANT = new Date(process.argv[2]);

const FORMAT: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short" };

function observe(render: (probe: ReturnType<typeof createElement>) => unknown): Observation {
  const observation: Observation = {
    type: "unread",
    value: null,
    isNull: false,
    read: false,
    formatted: null,
    failure: null,
  };

  function Probe() {
    const timezone = useClinicTimezone();
    observation.type = typeof timezone;
    observation.value = timezone ?? null;
    observation.isNull = timezone === null;
    observation.read = true;
    try {
      observation.formatted = new Intl.DateTimeFormat("pt-BR", {
        ...FORMAT,
        timeZone: timezone,
      }).format(INSTANT);
    } catch (error) {
      observation.failure = (error as Error).constructor.name;
    }

    return null;
  }

  render(createElement(Probe, null));

  return observation;
}

const Provider = ClinicTimezoneProvider as FunctionComponent<{ timezone: string | null }>;

function underProvider(timezone: string | null): Observation {
  return observe((probe) =>
    renderToStaticMarkup(createElement(Provider, { timezone }, probe)),
  );
}

const report: ProbeReport = {
  withTimezone: underProvider("America/Manaus"),
  withoutTimezone: underProvider(null),
  withoutProvider: observe((probe) => renderToStaticMarkup(probe)),
};

console.log(JSON.stringify(report));
