import type { RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";
import { highlightPhotos, latestPhotoSession } from "./latestPhotoSession";

function photo(id: string, type: RecordPhoto["type"], created_at = "2026-10-01T12:00:00Z"): RecordPhoto {
  return { id, type, url: `https://s3.test/${id}.jpg`, thumbnail_url: `https://s3.test/${id}-thumb.jpg`, created_at };
}

function entry(id: string, date: string, photos?: RecordPhoto[]): TimelineEntry {
  return {
    id,
    appointment_id: `a-${id}`,
    date,
    procedure_name: "Botox",
    professional_name: "Bruna",
    notes_summary: null,
    notes: "",
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos,
  };
}

describe("latestPhotoSession", () => {
  it("escolhe a sessão com fotos de data mais recente mesmo quando ela não vem primeiro na lista", () => {
    const withoutAppointment = entry("sem-agendamento", "2026-08-02T13:00:00Z", [photo("p1", "before")]);
    const middle = entry("setembro", "2026-09-10T13:00:00Z", [photo("p2", "before")]);
    const latest = entry("outubro", "2026-10-12T13:00:00Z", [photo("p3", "after")]);

    expect(latestPhotoSession([withoutAppointment, middle, latest, entry("antiga", "2026-07-01T13:00:00Z", [photo("p4", "before")])])).toBe(latest);
  });

  it("ignora a sessão mais recente quando ela não tem foto", () => {
    const withPhotos = entry("setembro", "2026-09-10T13:00:00Z", [photo("p1", "before")]);

    expect(
      latestPhotoSession([
        entry("hoje", "2026-10-20T13:00:00Z", []),
        entry("ontem", "2026-10-19T13:00:00Z"),
        withPhotos,
      ]),
    ).toBe(withPhotos);
  });

  it("devolve null quando nenhuma sessão tem foto", () => {
    expect(latestPhotoSession([entry("hoje", "2026-10-20T13:00:00Z", []), entry("ontem", "2026-10-19T13:00:00Z")])).toBeNull();
  });
});

describe("highlightPhotos", () => {
  it.each([
    {
      cenario: "pelo envio, a de antes mais antiga e a de depois mais recente, fora da ordem da lista",
      photos: [
        photo("antes-tarde", "before", "2026-10-01T12:10:00Z"),
        photo("antes-cedo", "before", "2026-10-01T12:00:00Z"),
        photo("depois-tarde", "after", "2026-10-01T13:10:00Z"),
        photo("depois-cedo", "after", "2026-10-01T13:00:00Z"),
      ],
      expected: { before: "antes-cedo", after: "depois-tarde" },
    },
    {
      cenario: "pelo id quando o envio empata",
      photos: [photo("b", "before"), photo("a", "before"), photo("d", "after"), photo("c", "after")],
      expected: { before: "a", after: "d" },
    },
    {
      cenario: "nada para o lado sem foto",
      photos: [photo("depois-1", "after")],
      expected: { before: undefined, after: "depois-1" },
    },
    {
      cenario: "nada para o depois quando só há foto de antes",
      photos: [photo("antes-1", "before")],
      expected: { before: "antes-1", after: undefined },
    },
  ])("escolhe $cenario", ({ photos, expected }) => {
    const chosen = highlightPhotos(photos);

    expect({ before: chosen.before?.id, after: chosen.after?.id }).toEqual(expected);
  });
});
