import { render } from "@testing-library/react";
import { LuxclinWordmark } from ".";

function renderWordmark(tone?: "default" | "inverse") {
  const { container } = render(<LuxclinWordmark tone={tone} />);
  const wordmark = container.firstElementChild as HTMLElement;
  const accent = wordmark.querySelector("span") as HTMLElement;
  return { wordmark, accent };
}

describe("LuxclinWordmark", () => {
  it("usa as cores de fundo claro quando o tom não é informado", () => {
    const { wordmark, accent } = renderWordmark();

    expect(wordmark).toHaveClass("text-neutral-900");
    expect(accent).toHaveTextContent("clin");
    expect(accent).toHaveClass("text-primary-600");
  });

  it("usa os tokens de fundo escuro no tom inverso", () => {
    const { wordmark, accent } = renderWordmark("inverse");

    expect(wordmark).toHaveClass("text-ink-text");
    expect(wordmark).not.toHaveClass("text-neutral-900");
    expect(accent).toHaveClass("text-primary-200");
    expect(accent).not.toHaveClass("text-primary-600");
  });
});
