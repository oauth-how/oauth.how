import { For } from "solid-js";

export default function JsonCode(props: { value: unknown }) {
  const text = () => JSON.stringify(props.value, null, 2);
  const parts = () => {
    const source = text() ?? "";
    const tokens =
      /"(?:\\.|[^"\\])*"\s*(?=:)|"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/g;
    const result: { text: string; kind?: string }[] = [];
    let offset = 0;
    for (const match of source.matchAll(tokens)) {
      const value = match[0];
      const end = match.index + value.length;
      if (match.index > offset)
        result.push({ text: source.slice(offset, match.index) });
      const kind = value.startsWith('"')
        ? source[end] === ":"
          ? "key"
          : "string"
        : /^[a-z]/.test(value)
          ? "literal"
          : "number";
      result.push({ text: value, kind });
      offset = end;
    }
    result.push({ text: source.slice(offset) });
    return result;
  };
  return (
    <code>
      <For each={parts()}>
        {(part) =>
          part.kind ? (
            <span class={"syntax-" + part.kind}>{part.text}</span>
          ) : (
            part.text
          )
        }
      </For>
    </code>
  );
}
