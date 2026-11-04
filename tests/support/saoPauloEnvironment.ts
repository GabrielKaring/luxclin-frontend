import NodeEnvironment from "jest-environment-node";

export default class SaoPauloEnvironment extends NodeEnvironment {
  private previousTimezone: string | undefined;

  async setup() {
    this.previousTimezone = process.env.TZ;
    process.env.TZ = "America/Sao_Paulo";
    await super.setup();
  }

  async teardown() {
    if (this.previousTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = this.previousTimezone;
    }
    await super.teardown();
  }
}
