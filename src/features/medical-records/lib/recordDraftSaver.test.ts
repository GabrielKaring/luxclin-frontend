import { HttpLoadError } from "@/shared/lib/http-error";
import { RecordDraftSaver, type DraftRecordRef, type DraftSnapshot } from "./recordDraftSaver";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function conflict(code = "RESOURCE_CONFLICT") {
  return new HttpLoadError(409, "Conflito.", undefined, code);
}

function harness(recordId: string | null = "r1") {
  const creates: Deferred<string>[] = [];
  const updates: { recordId: string; values: string; reply: Deferred<void> }[] = [];
  let reloaded: DraftRecordRef | null = null;
  const snapshots: DraftSnapshot[] = [];

  const saver = new RecordDraftSaver<string>(
    {
      create: () => {
        const reply = deferred<string>();
        creates.push(reply);
        return reply.promise;
      },
      update: (id, values) => {
        const reply = deferred<void>();
        updates.push({ recordId: id, values, reply });
        return reply.promise;
      },
      reload: async () => reloaded,
    },
    recordId,
    (snapshot) => snapshots.push(snapshot),
  );

  return {
    saver,
    creates,
    updates,
    last: () => snapshots.at(-1) as DraftSnapshot,
    reloadAnswers: (record: DraftRecordRef | null) => {
      reloaded = record;
    },
  };
}

async function settle() {
  await jest.advanceTimersByTimeAsync(0);
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("salvamento automático do rascunho", () => {
  it("salva uma vez só, com o último texto, 1,5 s depois da última alteração, e sem pendência não salva ao sair", async () => {
    const { saver, updates } = harness();

    saver.change("Pele");
    await jest.advanceTimersByTimeAsync(1000);
    saver.change("Pele oleosa");
    await jest.advanceTimersByTimeAsync(1499);
    expect(updates).toEqual([]);

    await jest.advanceTimersByTimeAsync(1);
    expect(updates.map(({ recordId, values }) => [recordId, values])).toEqual([["r1", "Pele oleosa"]]);

    updates[0].reply.resolve();
    await settle();
    saver.dispose();
    await jest.advanceTimersByTimeAsync(5000);
    expect(updates).toHaveLength(1);
  });
});

describe("criação do rascunho", () => {
  it("foto e digitação ao mesmo tempo criam um único rascunho, e o texto vai para ele", async () => {
    const { saver, creates, updates, last } = harness(null);

    const forPhoto = saver.ensureRecord();
    saver.change("Pele");
    saver.flush();
    await settle();
    expect(creates).toHaveLength(1);

    creates[0].resolve("novo");
    await expect(forPhoto).resolves.toBe("novo");
    await settle();

    expect(creates).toHaveLength(1);
    expect(updates.map(({ recordId, values }) => [recordId, values])).toEqual([["novo", "Pele"]]);
    expect(last().recordId).toBe("novo");
  });

  it("quando o rascunho já existe, recarrega o registro e segue salvando nele", async () => {
    const { saver, creates, updates, reloadAnswers } = harness(null);
    reloadAnswers({ id: "existente", status: "draft" });

    saver.change("Pele");
    saver.flush();
    creates[0].reject(conflict());
    await settle();

    expect(updates.map(({ recordId, values }) => [recordId, values])).toEqual([["existente", "Pele"]]);
  });

  it("quando o registro recarregado já foi finalizado, trava em somente leitura sem tentar salvar", async () => {
    const { saver, creates, updates, reloadAnswers, last } = harness(null);
    reloadAnswers({ id: "existente", status: "finalized" });

    saver.change("Pele");
    saver.flush();
    creates[0].reject(conflict());
    await settle();

    expect(updates).toEqual([]);
    expect(last()).toMatchObject({ status: "locked", unsaved: true });
  });

  it("conflito na criação sem registro ao recarregar é falha comum, e a nova tentativa cria de novo", async () => {
    const { saver, creates, updates, last } = harness(null);

    saver.change("Pele");
    saver.flush();
    creates[0].reject(conflict());
    await settle();

    expect(last()).toMatchObject({ status: "failed", unsaved: true });

    saver.flush();
    creates[1].resolve("novo");
    await settle();
    expect(updates.map(({ recordId, values }) => [recordId, values])).toEqual([["novo", "Pele"]]);
  });
});

describe("conflito ao salvar", () => {
  it("registro finalizado em outro lugar trava em somente leitura, descarta a alteração em andamento e não salva mais nada", async () => {
    const { saver, updates, last } = harness();

    saver.change("Pele");
    saver.flush();
    await settle();
    saver.change("Pele oleosa");
    updates[0].reply.reject(conflict());
    await settle();

    expect(last()).toMatchObject({ status: "locked", unsaved: true });

    saver.change("Pele oleosa e sensível");
    saver.flush();
    saver.dispose();
    await jest.advanceTimersByTimeAsync(5000);
    expect(updates).toHaveLength(1);
  });

});
