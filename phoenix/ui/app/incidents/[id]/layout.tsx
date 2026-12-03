import { DEMO_INCIDENT } from '@/lib/demo'

// Static export: the workspace pages render the bundled demo incident,
// so that is the only incident route we pre-render.
export const dynamicParams = false

export function generateStaticParams() {
  return [{ id: DEMO_INCIDENT.id }]
}

export default function IncidentLayout({ children }: { children: React.ReactNode }) {
  return children
}
