import { CsBone } from "@/components/ds/skeleton"
import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <CsBone className={cn(className)} {...props} />
}

export { Skeleton }
