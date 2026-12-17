import { cn } from "@/shared/utils/cn"
import { Loader2Icon } from "lucide-react"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  const isDecorative = props["aria-hidden"] === true || props["aria-hidden"] === "true"
  return (
    <Loader2Icon
      data-slot="spinner"
      role={isDecorative ? undefined : "status"}
      aria-label={isDecorative ? undefined : "Cargando…"}
      className={cn("size-4 animate-spin motion-reduce:animate-none", className)}
      {...props}
    />
  )
}

export { Spinner }
