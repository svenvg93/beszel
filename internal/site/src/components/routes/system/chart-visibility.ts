import { t } from "@lingui/core/macro"
import { useStore } from "@nanostores/react"
import { queueUserSettings } from "@/lib/api"
import { $userSettings } from "@/lib/stores"

/**
 * Stable ids for the sections a user can hide on the system page. A section is a chart or
 * group of charts, plus its table and tab where it has one. Disk sections cover the root and extra disks.
 * Saved in user settings, so never rename or reuse one.
 */
export type ChartId =
	| "cpu"
	| "memory"
	| "diskUsage"
	| "diskInodes"
	| "diskIo"
	| "smart"
	| "bandwidth"
	| "networkErrors"
	| "tcp"
	| "networkMonitors"
	| "swap"
	| "load"
	| "temperature"
	| "fans"
	| "battery"
	| "wifi"
	| "containerCpu"
	| "containerMemory"
	| "containerNetwork"
	| "containersTable"
	| "gpuPower"
	| "gpuEngines"
	| "gpuUsage"
	| "gpuVram"
	| "proxmoxCpu"
	| "proxmoxMemory"
	| "proxmoxNetwork"
	| "proxmoxDisk"
	| "proxmoxTable"
	| "zfs"

/** Sections on the core tab, in tab order */
export const coreCharts: ChartId[] = ["cpu", "load", "memory", "swap", "temperature", "fans", "battery"]
/** Sections on the network tab, in tab order */
export const networkCharts: ChartId[] = ["bandwidth", "networkErrors", "wifi", "tcp", "networkMonitors"]
/** Disk charts, shown for the root disk and every extra disk */
export const diskChartIds: ChartId[] = ["diskUsage", "diskInodes", "diskIo"]
/** Sections on the disk tab, in tab order */
export const diskCharts: ChartId[] = [...diskChartIds, "zfs", "smart"]
/** Container charts */
export const containerChartIds: ChartId[] = ["containerCpu", "containerMemory", "containerNetwork"]
/** Sections on the containers tab, in tab order */
export const containerCharts: ChartId[] = [...containerChartIds, "containersTable"]
/** Sections on the GPU tab, in tab order */
export const gpuCharts: ChartId[] = ["gpuPower", "gpuEngines", "gpuUsage", "gpuVram"]
/** Proxmox charts */
export const proxmoxChartIds: ChartId[] = ["proxmoxCpu", "proxmoxMemory", "proxmoxNetwork", "proxmoxDisk"]
/** Sections on the Proxmox tab, in tab order */
export const proxmoxCharts: ChartId[] = [...proxmoxChartIds, "proxmoxTable"]

export interface ChartOption {
	id: ChartId
	label: string
	/** what the switch hides, for sections that are more than one chart */
	description?: string
}

function getChartOption(id: ChartId): ChartOption {
	switch (id) {
		case "cpu":
			return { id, label: t`CPU Usage` }
		case "memory":
			return { id, label: t`Memory Usage` }
		case "diskUsage":
			return { id, label: t`Disk Usage`, description: t`All disks` }
		case "diskInodes":
			return { id, label: t`Disk Inodes`, description: t`All disks` }
		case "diskIo":
			return { id, label: t`Disk I/O`, description: t`All disks` }
		case "smart":
			return { id, label: "S.M.A.R.T." }
		case "bandwidth":
			return { id, label: t`Bandwidth` }
		case "networkErrors":
			return { id, label: t`Network Errors & Discards` }
		case "tcp":
			return { id, label: t`TCP Connections` }
		case "networkMonitors":
			return { id, label: t`Network Monitors` }
		case "swap":
			return { id, label: t`Swap Usage` }
		case "load":
			return { id, label: t`Load Average` }
		case "temperature":
			return { id, label: t`Temperature` }
		case "fans":
			return { id, label: t`Fans` }
		case "battery":
			return { id, label: t`Battery` }
		case "wifi":
			return { id, label: t`Wi-Fi signal` }
		case "containerCpu":
			return { id, label: t`CPU Usage` }
		case "containerMemory":
			return { id, label: t`Memory Usage` }
		case "containerNetwork":
			return { id, label: t`Network` }
		case "containersTable":
			return { id, label: t`Table` }
		case "gpuPower":
			return { id, label: t`Power Draw` }
		case "gpuEngines":
			return { id, label: t`GPU Engines` }
		case "gpuUsage":
			return { id, label: t`Usage`, description: t`All GPUs` }
		case "gpuVram":
			return { id, label: "VRAM", description: t`All GPUs` }
		case "proxmoxCpu":
			return { id, label: t`CPU Usage` }
		case "proxmoxMemory":
			return { id, label: t`Memory Usage` }
		case "proxmoxNetwork":
			return { id, label: t`Network` }
		case "proxmoxDisk":
			return { id, label: t`Disk I/O` }
		case "proxmoxTable":
			return { id, label: t`Table` }
		case "zfs":
			return { id, label: t`Storage pools`, description: t`Charts and table` }
	}
}

/** Sections grouped like the system page tabs, with the label shown for each */
export function getChartGroups(): { label: string; options: ChartOption[] }[] {
	return [
		{ label: t({ message: "Core", context: "Core system metrics" }), options: coreCharts.map(getChartOption) },
		{ label: t`Network`, options: networkCharts.map(getChartOption) },
		{ label: t`Disk`, options: diskCharts.map(getChartOption) },
		{ label: t`Containers`, options: containerCharts.map(getChartOption) },
		{ label: t`GPU`, options: gpuCharts.map(getChartOption) },
		{ label: "Proxmox", options: proxmoxCharts.map(getChartOption) },
	]
}

/** Returns a function that tells whether a chart is visible (charts are visible unless hidden) */
export function useChartVisible() {
	const { hiddenCharts } = useStore($userSettings, { keys: ["hiddenCharts"] })
	return (id: ChartId) => !hiddenCharts?.[id]
}

function saveHiddenCharts(hiddenCharts: Record<string, boolean>) {
	$userSettings.setKey("hiddenCharts", hiddenCharts)
	queueUserSettings({ hiddenCharts })
}

export function setChartHidden(id: ChartId, hidden: boolean) {
	const hiddenCharts = { ...$userSettings.get().hiddenCharts }
	if (hidden) {
		hiddenCharts[id] = true
	} else {
		delete hiddenCharts[id]
	}
	saveHiddenCharts(hiddenCharts)
}

export function showAllCharts() {
	saveHiddenCharts({})
}
