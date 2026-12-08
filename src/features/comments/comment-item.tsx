import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { capitalize } from "@/lib/text";

type CommentItemProps = {
  name: string;
  email: string;
  body: string;
  pending?: boolean;
  highlight?: boolean;
};

export function CommentItem({
  name,
  email,
  body,
  pending = false,
  highlight = false,
}: CommentItemProps) {
  return (
    <li aria-busy={pending || undefined}>
      <Card
        className={cn(
          "space-y-2",
          pending && "opacity-70",
          highlight && !pending && "animate-highlight",
        )}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="font-semibold">{capitalize(name)}</h3>
          <a
            href={`mailto:${email}`}
            className="text-muted-foreground hover:text-foreground text-sm break-all underline-offset-2 hover:underline"
          >
            {email}
          </a>
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-line">{body}</p>
        {pending && (
          <p className="text-muted-foreground text-xs font-medium" role="status">
            Sending…
          </p>
        )}
      </Card>
    </li>
  );
}
