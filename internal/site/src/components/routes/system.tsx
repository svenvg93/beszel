import { memo, useState } from "react"
import { Trans } from "@lingui/react/macro"
import { compareSemVer, parseSemVer, supportsNetworkMonitors } from "@/lib/utils"
import { SystemStatus } from "@/lib/enums"
import type { GPUData } from "@/types"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import InfoBar from "./system/info-bar"
import { useSystemData } from "./system/use-system-data"
import { CpuChart, ContainerCpuChart } from "./system/charts/cpu-charts"
import { MemoryChart, ContainerMemoryChart, SwapChart } from "./system/charts/memory-charts"
import { RootDiskCharts, ExtraFsCharts } from "./system/charts/disk-charts"
import { ZfsCharts } from "./system/charts/storage-pool-charts"
import { BandwidthChart, ContainerNetworkChart } from "./system/charts/network-charts"
import { TemperatureChart, FanChart, BatteryChart } from "./system/charts/sensor-charts"
import { NetworkErrorsChart } from "./system/charts/network-errors-chart"
import { WiFiChart } from "./system/charts/wifi-chart"
import { TcpConnectionsChart } from "./system/charts/tcp-connections-chart"
import { GpuPowerChart, GpuCharts } from "./system/charts/gpu-charts"
import { ProxmoxCharts } from "./system/charts/proxmox-charts"
import {
	LazyContainersTable,
	LazyNetworkMonitorsTable,
	LazyPackageUpdatesTable,
	LazyProxmoxTable,
	LazySmartTable,
	LazySystemdTable,
	LazyZfsTable,
	ProxmoxTable,
	SystemdTable,
} from "./system/lazy-tables"
import { LoadAverageChart } from "./system/charts/load-average-chart"
import { ContainerIcon, CpuIcon, HardDriveIcon, NetworkIcon, PackageIcon, TerminalSquareIcon } from "lucide-react"
import { GpuIcon, ProxmoxIcon } from "../ui/icons"
import ContainersTable from "../containers-table/containers-table"
import {
	type ChartId,
	gpuCharts,
	proxmoxChartIds,
	proxmoxCharts,
	containerChartIds,
	containerCharts,
	coreCharts,
	diskChartIds,
	diskCharts,
	networkCharts,
	useChartVisible,
} from "./system/chart-visibility"
import { connectedWiFi } from "@/lib/wifi"
import { useHasSystemRecords } from "@/lib/use-has-system-records"

const SEMVER_0_14_0 = parseSemVer("0.14.0")
const SEMVER_0_15_0 = parseSemVer("0.15.0")

export default memo(function SystemDetail({ id }: { id: string }) {
	const systemData = useSystemData(id)

	const {
		system,
		systemStats,
		containerData,
		chartData,
		containerChartConfigs,
		pveData,
		details,
		grid,
		setGrid,
		displayMode,
		setDisplayMode,
		chartSync,
		setChartSync,
		activeTab,
		setActiveTab,
		mountedTabs,
		tabsRef,
		maxValues,
		isLongerChart,
		showMax,
		dataEmpty,
		isPodman,
		lastGpus,
		hasGpuData,
		hasGpuEnginesData,
		hasGpuPowerData,
	} = systemData

	// extra margin to add to bottom of page, specifically for temperature chart,
	// where the tooltip can go past the bottom of the page if lots of sensors
	const [pageBottomExtraMargin, setPageBottomExtraMargin] = useState(0)

	const show = useChartVisible()
	// these tables hide themselves when empty, so only offer them (and count them for their tab) when they have rows
	const hasMonitors = useHasSystemRecords("network_monitors", system.id, supportsNetworkMonitors(system))
	const hasSmartDevices = useHasSystemRecords(
		"smart_devices",
		system.id,
		compareSemVer(chartData.agentVersion, SEMVER_0_15_0) >= 0
	)

	if (!system.id) {
		return null
	}

	// system info hints let tabs and charts render before stats load, avoiding layout shift
	// cn[1] also counts crashed containers, which can be the only ones left
	const hasContainers = !!system.info.cn?.[0] || !!system.info.cn?.[1] || containerData.length > 0
	const maybeHasSmartData = compareSemVer(chartData.agentVersion, SEMVER_0_15_0) >= 0
	const hasContainersTable = hasContainers && compareSemVer(chartData.agentVersion, SEMVER_0_14_0) >= 0
	const hasSystemd = system.info.sv
	const os = details?.os ?? system.info.os
	const hasGpu = system.info.g !== undefined || hasGpuData || hasGpuPowerData
	const hasProxmox = pveData.length > 0 || !!system.info?.pvc
	const hasZfs = Object.keys(systemStats.at(-1)?.stats?.z ?? {}).length > 0
	const hasNetworkMonitors = supportsNetworkMonitors(system)
	// Counts key the table so it refetches the list only after a new check. The last
	// known counts stay visible while the system is offline. pu[2] counts apt packages
	// held back by phasing, which are not in the total.
	const pu = system.info.pu
	const packageUpdates = pu && (pu[0] || pu[2]) ? pu.join(",") : ""

	// charts this system can show, offered in the view menu to hide or show
	const latestStats = systemStats.at(-1)?.stats
	const availableCharts: ChartId[] = ["cpu", "memory", "diskUsage", "diskIo", "bandwidth"]
	if (latestStats?.nie) availableCharts.push("networkErrors")
	if (latestStats?.tcp) availableCharts.push("tcp")
	availableCharts.push("swap", "load")
	if (latestStats?.t) availableCharts.push("temperature")
	if (latestStats?.f) availableCharts.push("fans")
	if (system.info.bat || latestStats?.bat) availableCharts.push("battery")
	if (connectedWiFi(system).length > 0) availableCharts.push("wifi")
	if (hasNetworkMonitors && hasMonitors) availableCharts.push("networkMonitors")
	if (hasContainers) availableCharts.push("containerCpu", "containerMemory", "containerNetwork")
	if (hasContainersTable) availableCharts.push("containersTable")
	if (hasGpuPowerData) availableCharts.push("gpuPower")
	if (hasGpuEnginesData) availableCharts.push("gpuEngines")
	if (hasGpuData) availableCharts.push("gpuUsage")
	if (Object.values(lastGpus ?? {}).some((gpu) => (gpu?.mt ?? 0) > 0)) availableCharts.push("gpuVram")
	if (pveData.length > 0) availableCharts.push("proxmoxCpu", "proxmoxMemory", "proxmoxNetwork")
	if (pveData.length > 0 && Object.keys(systemData.pveChartConfigs.diskio).length > 0) {
		availableCharts.push("proxmoxDisk")
	}
	if (hasProxmox) availableCharts.push("proxmoxTable")
	if (hasZfs) availableCharts.push("zfs")
	const efs = Object.values(latestStats?.efs ?? {})
	if (latestStats?.it || efs.some((fs) => fs.it)) availableCharts.push("diskInodes")
	if (maybeHasSmartData && hasSmartDevices) availableCharts.push("smart")

	// hiding a section hides its charts, its table and its tab
	const showZfs = hasZfs && show("zfs")
	const showSmart = maybeHasSmartData && show("smart")
	const showNetworkMonitors = hasNetworkMonitors && show("networkMonitors")

	// a tab is left out when everything on it is hidden
	const anyShown = (ids: ChartId[]) => ids.some((id) => availableCharts.includes(id) && show(id))
	const showCoreTab = anyShown(coreCharts)
	const showNetworkTab = anyShown(networkCharts)
	const showDiskTab = anyShown(diskCharts)
	const showDiskCharts = anyShown(diskChartIds)
	const showContainers = anyShown(containerCharts)
	const showContainerCharts = anyShown(containerChartIds)
	const showContainersTable = hasContainersTable && show("containersTable")
	const showGpu = hasGpu && anyShown(gpuCharts)
	const showGpuPower = hasGpuPowerData && show("gpuPower")
	const showProxmox = hasProxmox && anyShown(proxmoxCharts)
	const showProxmoxCharts = pveData.length > 0 && anyShown(proxmoxChartIds)
	const showProxmoxTable = hasProxmox && show("proxmoxTable")

	// keep tabsRef in sync for keyboard navigation
	const tabs: string[] = []
	if (showCoreTab) tabs.push("core")
	if (showNetworkTab) tabs.push("network")
	if (showDiskTab) tabs.push("disk")
	if (showGpu) tabs.push("gpu")
	if (showContainers) tabs.push("containers")
	if (showProxmox) tabs.push("proxmox")
	if (hasSystemd) tabs.push("services")
	if (packageUpdates) tabs.push("updates")
	tabsRef.current = tabs
	// fall back to the first tab if everything on the open tab was hidden
	const currentTab = tabs.includes(activeTab) ? activeTab : (tabs[0] ?? "core")
	// the fallback tab may not have been opened yet
	const isMounted = (tab: string) => tab === currentTab || mountedTabs.has(tab)

	// shared chart props
	const coreProps = { chartData, grid, dataEmpty, showMax, isLongerChart, maxValues }

	function defaultLayout() {
		return (
			<>
				{/* main charts */}
				<div className="grid xl:grid-cols-2 gap-4">
					{show("cpu") && <CpuChart {...coreProps} />}

					{hasContainers && show("containerCpu") && (
						<ContainerCpuChart
							chartData={chartData}
							grid={grid}
							dataEmpty={dataEmpty}
							isPodman={isPodman}
							cpuConfig={containerChartConfigs.cpu}
						/>
					)}

					{show("memory") && <MemoryChart {...coreProps} />}

					{hasContainers && show("containerMemory") && (
						<ContainerMemoryChart
							chartData={chartData}
							grid={grid}
							dataEmpty={dataEmpty}
							isPodman={isPodman}
							memoryConfig={containerChartConfigs.memory}
						/>
					)}

					<RootDiskCharts systemData={systemData} />

					{show("bandwidth") && <BandwidthChart {...coreProps} systemStats={systemStats} />}

					{hasContainers && show("containerNetwork") && (
						<ContainerNetworkChart
							chartData={chartData}
							grid={grid}
							dataEmpty={dataEmpty}
							isPodman={isPodman}
							networkConfig={containerChartConfigs.network}
						/>
					)}

					{show("networkErrors") && (
						<NetworkErrorsChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} os={os} />
					)}

					{show("tcp") && <TcpConnectionsChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}

					{show("swap") && (
						<SwapChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} systemData={systemData} />
					)}

					{show("load") && <LoadAverageChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}

					{show("temperature") && <TemperatureChart {...coreProps} />}

					{show("fans") && <FanChart {...coreProps} />}

					{show("battery") && <BatteryChart system={system} {...coreProps} />}
					{show("wifi") && <WiFiChart system={system} {...coreProps} />}

					{showGpuPower && <GpuPowerChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}
				</div>

				{showProxmoxCharts && (
					<div className="grid xl:grid-cols-2 gap-4">
						<ProxmoxCharts systemData={systemData} />
					</div>
				)}

				{hasGpuData && lastGpus && showGpu && (
					<GpuCharts
						chartData={chartData}
						grid={grid}
						dataEmpty={dataEmpty}
						lastGpus={lastGpus as Record<string, GPUData>}
						hasGpuEnginesData={hasGpuEnginesData}
					/>
				)}

				<ExtraFsCharts systemData={systemData} />

				{showZfs && <ZfsCharts systemData={systemData} />}

				{showZfs && <LazyZfsTable systemId={system.id} />}

				{showSmart && <LazySmartTable systemId={system.id} />}

				{showProxmoxTable && <LazyProxmoxTable systemId={system.id} />}

				{showContainersTable && <LazyContainersTable systemId={system.id} />}

				{hasSystemd && <LazySystemdTable systemId={system.id} />}

				{packageUpdates && (
					<LazyPackageUpdatesTable
						systemId={system.id}
						counts={packageUpdates}
						isOnline={system.status === SystemStatus.Up}
					/>
				)}

				{showNetworkMonitors && <LazyNetworkMonitorsTable systemId={system.id} />}
			</>
		)
	}

	function tabbedLayout() {
		return (
			<Tabs value={currentTab} onValueChange={setActiveTab} className="contents">
				<TabsList className="h-11 p-1.5 w-full shadow-xs overflow-auto justify-start">
					{showCoreTab && (
						<TabsTrigger value="core" className="w-full flex items-center gap-1.5">
							<CpuIcon className="size-3.5" />
							<Trans context="Core system metrics">Core</Trans>
						</TabsTrigger>
					)}
					{showNetworkTab && (
						<TabsTrigger value="network" className="w-full flex items-center gap-1.5">
							<NetworkIcon className="size-3.5" />
							<Trans>Network</Trans>
						</TabsTrigger>
					)}
					{showDiskTab && (
						<TabsTrigger value="disk" className="w-full flex items-center gap-1.5">
							<HardDriveIcon className="size-3.5" />
							<Trans>Disk</Trans>
						</TabsTrigger>
					)}
					{showGpu && (
						<TabsTrigger value="gpu" className="w-full flex items-center gap-2">
							<GpuIcon className="size-3.5" />
							<Trans>GPU</Trans>
						</TabsTrigger>
					)}
					{showContainers && (
						<TabsTrigger value="containers" className="w-full flex items-center gap-2">
							<ContainerIcon className="size-3.5" />
							<Trans>Containers</Trans>
						</TabsTrigger>
					)}
					{showProxmox && (
						<TabsTrigger value="proxmox" className="w-full flex items-center gap-2">
							<ProxmoxIcon className="size-3.5" />
							Proxmox
						</TabsTrigger>
					)}
					{hasSystemd && (
						<TabsTrigger value="services" className="w-full flex items-center gap-2">
							<TerminalSquareIcon className="size-3.5" />
							<Trans>Services</Trans>
						</TabsTrigger>
					)}
					{packageUpdates && (
						<TabsTrigger value="updates" className="w-full flex items-center gap-2">
							<PackageIcon className="size-3.5" />
							<Trans>Updates</Trans>
						</TabsTrigger>
					)}
				</TabsList>

				<TabsContent value="core" forceMount className={currentTab === "core" ? "contents" : "hidden"}>
					<div className="grid xl:grid-cols-2 gap-4">
						{show("cpu") && <CpuChart {...coreProps} />}
						{show("load") && <LoadAverageChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}
						{show("memory") && <MemoryChart {...coreProps} />}
						{show("swap") && (
							<SwapChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} systemData={systemData} />
						)}
						{show("temperature") && (
							<TemperatureChart {...coreProps} setPageBottomExtraMargin={setPageBottomExtraMargin} />
						)}
						{show("fans") && <FanChart {...coreProps} />}
						{show("battery") && <BatteryChart system={system} {...coreProps} />}
						{pageBottomExtraMargin > 0 && <div style={{ marginBottom: pageBottomExtraMargin }}></div>}
					</div>
				</TabsContent>

				<TabsContent value="network" forceMount className={currentTab === "network" ? "contents" : "hidden"}>
					{isMounted("network") && (
						<>
							<div className="grid xl:grid-cols-2 gap-4">
								{show("bandwidth") && <BandwidthChart {...coreProps} systemStats={systemStats} />}
								{show("networkErrors") && (
									<NetworkErrorsChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} os={os} />
								)}
								{show("wifi") && <WiFiChart system={system} {...coreProps} />}
								{show("tcp") && <TcpConnectionsChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}
							</div>
							{showNetworkMonitors && <LazyNetworkMonitorsTable systemId={system.id} />}
						</>
					)}
				</TabsContent>

				<TabsContent value="disk" forceMount className={currentTab === "disk" ? "contents" : "hidden"}>
					{isMounted("disk") && (
						<>
							{showDiskCharts && (
								<div className="grid xl:grid-cols-2 gap-4">
									<RootDiskCharts systemData={systemData} />
								</div>
							)}
							<ExtraFsCharts systemData={systemData} />
							{showZfs && <ZfsCharts systemData={systemData} />}
							{showZfs && <LazyZfsTable systemId={system.id} />}
							{showSmart && <LazySmartTable systemId={system.id} />}
						</>
					)}
				</TabsContent>

				{showGpu && (
					<TabsContent value="gpu" forceMount className={currentTab === "gpu" ? "contents" : "hidden"}>
						<GpuCharts
							chartData={chartData}
							grid={grid}
							dataEmpty={dataEmpty}
							lastGpus={(lastGpus ?? {}) as Record<string, GPUData>}
							hasGpuEnginesData={hasGpuEnginesData}
						>
							{showGpuPower && <GpuPowerChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}
						</GpuCharts>
					</TabsContent>
				)}

				{showContainers && (
					<TabsContent value="containers" forceMount className={currentTab === "containers" ? "contents" : "hidden"}>
						{isMounted("containers") && (
							<>
								{showContainerCharts && (
									<div className="grid xl:grid-cols-2 gap-4">
										{show("containerCpu") && (
											<ContainerCpuChart
												chartData={chartData}
												grid={grid}
												dataEmpty={dataEmpty}
												isPodman={isPodman}
												cpuConfig={containerChartConfigs.cpu}
											/>
										)}
										{show("containerMemory") && (
											<ContainerMemoryChart
												chartData={chartData}
												grid={grid}
												dataEmpty={dataEmpty}
												isPodman={isPodman}
												memoryConfig={containerChartConfigs.memory}
											/>
										)}
										{show("containerNetwork") && (
											<ContainerNetworkChart
												chartData={chartData}
												grid={grid}
												dataEmpty={dataEmpty}
												isPodman={isPodman}
												networkConfig={containerChartConfigs.network}
											/>
										)}
									</div>
								)}
								{showContainersTable && <ContainersTable systemId={system.id} />}
							</>
						)}
					</TabsContent>
				)}

				{showProxmox && (
					<TabsContent value="proxmox" forceMount className={currentTab === "proxmox" ? "contents" : "hidden"}>
						{isMounted("proxmox") && (
							<>
								{showProxmoxCharts && (
									<div className="grid xl:grid-cols-2 gap-4">
										<ProxmoxCharts systemData={systemData} />
									</div>
								)}
								{showProxmoxTable && <ProxmoxTable key={system.id} systemId={system.id} />}
							</>
						)}
					</TabsContent>
				)}

				{hasSystemd && (
					<TabsContent value="services" forceMount className={currentTab === "services" ? "contents" : "hidden"}>
						{isMounted("services") && <SystemdTable systemId={system.id} />}
					</TabsContent>
				)}

				{packageUpdates && (
					<TabsContent value="updates" forceMount className={currentTab === "updates" ? "contents" : "hidden"}>
						{isMounted("updates") && (
							<LazyPackageUpdatesTable
								systemId={system.id}
								counts={packageUpdates}
								isOnline={system.status === SystemStatus.Up}
							/>
						)}
					</TabsContent>
				)}
			</Tabs>
		)
	}

	return (
		<div className="grid gap-4 mb-14 overflow-x-clip">
			{/* system info */}
			<InfoBar
				system={system}
				chartData={chartData}
				grid={grid}
				setGrid={setGrid}
				displayMode={displayMode}
				setDisplayMode={setDisplayMode}
				chartSync={chartSync}
				setChartSync={setChartSync}
				details={details}
				availableCharts={availableCharts}
			/>

			{displayMode === "tabs" ? tabbedLayout() : defaultLayout()}
		</div>
	)
})
