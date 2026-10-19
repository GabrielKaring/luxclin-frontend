import type { RecordPhoto } from "@/shared/types/medicalRecord";
import { photoAltTexts } from "./photoLabels";

function photo(id: string, type: RecordPhoto["type"]): RecordPhoto {
  return { id, type, url: `/${id}`, thumbnail_url: `/${id}/thumb`, created_at: "2026-10-08T12:00:00Z" };
}

describe("photoAltTexts", () => {
  test("numera o texto alternativo separadamente para fotos de antes e de depois", () => {
    expect(photoAltTexts([photo("a", "before"), photo("b", "after"), photo("c", "before")])).toEqual({
      a: "Foto antes 1",
      b: "Foto depois 1",
      c: "Foto antes 2",
    });
  });
});
