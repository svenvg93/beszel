import { useEffect, useState } from "react"
import { pb } from "@/lib/api"

/**
 * Whether a system has any records in a collection, without loading them: one small request,
 * set when a record is created and checked again when one is deleted. Used for sections that
 * hide themselves when empty (network monitors, S.M.A.R.T.), so the page can tell in advance.
 */
export function useHasSystemRecords(
	collectionName: "network_monitors" | "smart_devices",
	systemId: string,
	enabled: boolean
) {
	const [hasRecords, setHasRecords] = useState(false)

	useEffect(() => {
		setHasRecords(false)
		if (!enabled || !systemId) {
			return
		}
		let cancelled = false
		let unsubscribe: (() => void) | undefined
		const filter = pb.filter("system = {:system}", { system: systemId })
		const collection = pb.collection(collectionName)

		function check() {
			collection
				.getList(1, 1, { fields: "id", filter, skipTotal: true, requestKey: null })
				.then((result) => !cancelled && setHasRecords(result.items.length > 0))
				.catch((error) => console.error(`Failed to check ${collectionName}`, error))
		}
		check()
		;(async () => {
			try {
				unsubscribe = await collection.subscribe(
					"*",
					(event) => {
						if (cancelled) return
						if (event.action === "create") {
							setHasRecords(true)
						} else if (event.action === "delete") {
							check()
						}
					},
					{ fields: "id", filter }
				)
				if (cancelled) unsubscribe()
			} catch (error) {
				console.error(`Failed to subscribe to ${collectionName}`, error)
			}
		})()

		return () => {
			cancelled = true
			unsubscribe?.()
		}
	}, [collectionName, systemId, enabled])

	return hasRecords
}
