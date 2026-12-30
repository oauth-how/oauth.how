import { createMemo, For } from "solid-js";

export default function HttpCode(props: { text: string }) {
  const rows = createMemo(() => {
    const lines = props.text.split("\n");
    const separator = lines.indexOf("");
    return lines.map((text, index) => {
      const start = index === 0;
      const highlighted =
        start || separator < 0 || index < separator
          ? (start ? /^(\S+)(\s+.*)$/ : /^([\w-]+)(:.*)$/).exec(text)
          : null;
      return { text, index, start, highlighted };
    });
  });

  return (
    <code>
      <For each={rows()}>
        {(row) => (
          <>
            {row.index > 0 ? "\n" : ""}
            {row.highlighted ? (
              <>
                <span class={row.start ? "syntax-literal" : "syntax-key"}>
                  {row.highlighted[1]}
                </span>
                {row.highlighted[2]}
              </>
            ) : (
              row.text
            )}
          </>
        )}
      </For>
    </code>
  );
}
