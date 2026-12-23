import { Trans } from "@lingui/react/macro"
import { Button } from "@/components/ui/button"
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { type ChartId, getChartGroups, setChartHidden, showAllCharts, useChartVisible } from "./chart-visibility"

/** Dialog with a switch per section this system can show, grouped like the system page tabs */
export function ChartsDialog({
	open,
	setOpen,
	availableCharts,
}: {
	open: boolean
	setOpen: (open: boolean) => void
	availableCharts: ChartId[]
}) {
	const isVisible = useChartVisible()
	const available = new Set(availableCharts)
	const groups = getChartGroups()
		.map((group) => ({ ...group, options: group.options.filter((option) => available.has(option.id)) }))
		.filter((group) => group.options.length > 0)
	const anyHidden = availableCharts.some((id) => !isVisible(id))

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogContent className="max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>
						<Trans>Customize charts</Trans>
					</DialogTitle>
					<DialogDescription>
						<Trans>Choose what to show on the system page. This applies to all systems.</Trans>
					</DialogDescription>
				</DialogHeader>
				<div className="grid gap-4">
					{groups.map((group) => (
						<section key={group.label} className="grid gap-1.5">
							<h3 className="px-0.5 text-xs font-medium text-muted-foreground">{group.label}</h3>
							<div className="divide-y divide-muted-foreground/15 rounded-lg border border-muted-foreground/15">
								{group.options.map((option) => {
									const switchId = `chart-visible-${option.id}`
									return (
										<label
											key={option.id}
											htmlFor={switchId}
											className="flex items-center justify-between gap-4 cursor-pointer px-3.5 py-2.5"
										>
											<span className="grid gap-0.5 select-none">
												<span className="text-sm font-medium">{option.label}</span>
												{option.description && (
													<span className="text-xs text-muted-foreground">{option.description}</span>
												)}
											</span>
											<Switch
												id={switchId}
												checked={isVisible(option.id)}
												onCheckedChange={(checked) => setChartHidden(option.id, !checked)}
											/>
										</label>
									)
								})}
							</div>
						</section>
					))}
				</div>
				<DialogFooter className="gap-2 sm:justify-between">
					<Button type="button" variant="outline" disabled={!anyHidden} onClick={showAllCharts}>
						<Trans>Show all</Trans>
					</Button>
					<DialogClose asChild>
						<Button type="button">
							<Trans>Done</Trans>
						</Button>
					</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
