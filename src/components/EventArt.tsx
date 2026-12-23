import { storyKind } from "../stores/messages";

export function EventArt({ title }: { title: string }) {
  const kind = storyKind(title);
  if (
    ![
      "storm",
      "flood",
      "fire",
      "theft",
      "spree",
      "pileup",
      "epidemic",
    ].includes(kind)
  )
    return null;
  return (
    <div
      aria-hidden="true"
      className="eventArt"
      data-kind={kind === "spree" ? "theft" : kind}
    />
  );
}
