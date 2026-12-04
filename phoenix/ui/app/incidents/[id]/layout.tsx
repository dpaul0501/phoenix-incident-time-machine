import { DEMO_INCIDENT } from '@/lib/demo'
import { CUSTOM_ROUTE_ID } from '@/lib/bundle'
import { IncidentProvider } from '@/components/IncidentProvider'

// Static export: the bundled demo incident, plus /incidents/custom, which
// renders an analysis of the user's own logs stored in their browser.
export const dynamicParams = false

export function generateStaticParams() {
  return [{ id: DEMO_INCIDENT.id }, { id: CUSTOM_ROUTE_ID }]
}

export default function IncidentLayout({ children }: { children: React.ReactNode }) {
  return <IncidentProvider>{children}</IncidentProvider>
}
