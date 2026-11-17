export type Severity = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL'
export type SourceType = 'LOG' | 'METRIC' | 'TRACE' | 'DEPLOY' | 'ALERT' | 'CODE_CHANGE'
export type IncidentStatus = 'INVESTIGATING' | 'IDENTIFIED' | 'MITIGATED' | 'RESOLVED'

export interface Incident {
  id: string
  title: string
  severity: Severity
  status: IncidentStatus
  detectedAt: string
  resolvedAt?: string
  services: string[]
  mttr?: number
  rootCauseConfidence?: number
  rootCauseSummary?: string
}

export interface TimelineEvent {
  id: string
  service: string
  sourceType: SourceType
  timestamp: string
  severity: Severity
  message: string
}

export interface GraphNode {
  id: string
  service: string
  sourceType: SourceType
  timestamp: string
  severity: Severity
  isRootCause: boolean
  confidence?: number
  message: string
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  confidence: number
  mechanism: string
}

export interface PatchCandidate {
  id: string
  rank: number
  service: string
  file: string
  description: string
  confidence: number
  status: 'DRAFT' | 'SANDBOX_PASS' | 'SANDBOX_FAIL' | 'APPROVED'
  errorRateBefore: number
  errorRateAfter: number
  diff: string
}

export const DEMO_INCIDENT: Incident = {
  id: 'INC-20241031-0042',
  title: 'Payment cascade — Halloween traffic spike',
  severity: 'CRITICAL',
  status: 'RESOLVED',
  detectedAt: '2024-10-31T23:47:12Z',
  resolvedAt: '2024-11-01T00:38:44Z',
  services: ['payment-service', 'inventory-service', 'cart-service', 'api-gateway'],
  mttr: 51,
  rootCauseConfidence: 0.94,
  rootCauseSummary:
    'inventory-service v2.14.1 applies a 500 ms lock timeout per item instead of per batch. Under peak load a 248-item batch accumulates 124 s of lock wait, exhausting the connection pool and cascading into payment-service.',
}

export const DEMO_EVENTS: TimelineEvent[] = [
  {
    id: 'e1',
    service: 'inventory-service',
    sourceType: 'DEPLOY',
    timestamp: '2024-10-31T23:41:03Z',
    severity: 'INFO',
    message: 'Deployed v2.14.1 — bulk inventory locking for flash sales',
  },
  {
    id: 'e2',
    service: 'inventory-service',
    sourceType: 'METRIC',
    timestamp: '2024-10-31T23:44:30Z',
    severity: 'WARN',
    message: 'db.lock_wait_duration_ms at 87 ms (baseline 12 ms)',
  },
  {
    id: 'e3',
    service: 'inventory-service',
    sourceType: 'LOG',
    timestamp: '2024-10-31T23:46:55Z',
    severity: 'WARN',
    message: 'Lock acquisition timeout 503 ms for SKU batch [10042..10289]',
  },
  {
    id: 'e4',
    service: 'inventory-service',
    sourceType: 'LOG',
    timestamp: '2024-10-31T23:47:02Z',
    severity: 'ERROR',
    message: 'DB connection pool exhausted: 50/50 connections in use',
  },
  {
    id: 'e5',
    service: 'payment-service',
    sourceType: 'LOG',
    timestamp: '2024-10-31T23:47:14Z',
    severity: 'ERROR',
    message: 'Inventory reservation timed out after 3 retries',
  },
  {
    id: 'e6',
    service: 'payment-service',
    sourceType: 'ALERT',
    timestamp: '2024-10-31T23:47:30Z',
    severity: 'CRITICAL',
    message: 'Error rate >5 % for 1 min — SLO breach imminent',
  },
  {
    id: 'e7',
    service: 'api-gateway',
    sourceType: 'METRIC',
    timestamp: '2024-10-31T23:47:45Z',
    severity: 'ERROR',
    message: '5xx rate at 18.7 % (SLO threshold 1 %)',
  },
  {
    id: 'e8',
    service: 'cart-service',
    sourceType: 'LOG',
    timestamp: '2024-10-31T23:48:01Z',
    severity: 'ERROR',
    message: 'Checkout failed: PaymentServiceUnavailable',
  },
  {
    id: 'e9',
    service: 'inventory-service',
    sourceType: 'CODE_CHANGE',
    timestamp: '2024-10-31T23:41:03Z',
    severity: 'INFO',
    message: 'Changed lock strategy: optimistic → pessimistic with 500 ms timeout per item',
  },
]

export const DEMO_NODES: GraphNode[] = [
  {
    id: 'e1', service: 'inventory-service', sourceType: 'DEPLOY',
    timestamp: '2024-10-31T23:41:03Z', severity: 'INFO', isRootCause: true,
    confidence: 0.94,
    message: 'Deployed v2.14.1 — bulk inventory locking',
  },
  {
    id: 'e3', service: 'inventory-service', sourceType: 'LOG',
    timestamp: '2024-10-31T23:46:55Z', severity: 'WARN', isRootCause: false,
    message: 'Lock timeout 503 ms per item',
  },
  {
    id: 'e4', service: 'inventory-service', sourceType: 'LOG',
    timestamp: '2024-10-31T23:47:02Z', severity: 'ERROR', isRootCause: false,
    message: 'Connection pool exhausted',
  },
  {
    id: 'e5', service: 'payment-service', sourceType: 'LOG',
    timestamp: '2024-10-31T23:47:14Z', severity: 'ERROR', isRootCause: false,
    message: 'Inventory reservation timed out',
  },
  {
    id: 'e6', service: 'payment-service', sourceType: 'ALERT',
    timestamp: '2024-10-31T23:47:30Z', severity: 'CRITICAL', isRootCause: false,
    message: 'Error rate >5 %',
  },
  {
    id: 'e7', service: 'api-gateway', sourceType: 'METRIC',
    timestamp: '2024-10-31T23:47:45Z', severity: 'ERROR', isRootCause: false,
    message: '5xx rate 18.7 %',
  },
  {
    id: 'e8', service: 'cart-service', sourceType: 'LOG',
    timestamp: '2024-10-31T23:48:01Z', severity: 'ERROR', isRootCause: false,
    message: 'Checkout failed',
  },
]

export const DEMO_EDGES: GraphEdge[] = [
  { id: 'ed1', source: 'e1', target: 'e3', confidence: 0.91, mechanism: 'Deploy introduced per-item timeout' },
  { id: 'ed2', source: 'e3', target: 'e4', confidence: 0.88, mechanism: 'Repeated timeouts exhausted connection pool' },
  { id: 'ed3', source: 'e4', target: 'e5', confidence: 0.85, mechanism: 'No connections available for upstream call' },
  { id: 'ed4', source: 'e5', target: 'e6', confidence: 0.93, mechanism: 'Timeout retries pushed error rate over threshold' },
  { id: 'ed5', source: 'e6', target: 'e7', confidence: 0.79, mechanism: 'Payment errors propagated to gateway' },
  { id: 'ed6', source: 'e5', target: 'e8', confidence: 0.82, mechanism: 'Cart checkout depends on payment reservation' },
]

export const DEMO_PATCHES: PatchCandidate[] = [
  {
    id: 'RC-A1B2-01',
    rank: 1,
    service: 'inventory-service',
    file: 'src/inventory/lock_manager.py',
    description: 'Apply 500 ms timeout to the entire batch, not each item individually.',
    confidence: 0.94,
    status: 'SANDBOX_PASS',
    errorRateBefore: 18.7,
    errorRateAfter: 0.1,
    diff: `@@ -42,8 +42,8 @@ class LockManager:
     def acquire_bulk(self, skus: list[str]) -> None:
-        for sku in skus:
-            self._acquire(sku, timeout_ms=500)
+        self._acquire_batch(skus, timeout_ms=500)
 
+    def _acquire_batch(self, skus: list[str], timeout_ms: int) -> None:
+        deadline = time.monotonic() + timeout_ms / 1000
+        for sku in skus:
+            remaining = deadline - time.monotonic()
+            if remaining <= 0:
+                raise LockTimeoutError(f"Batch lock timed out after {timeout_ms} ms")
+            self._acquire(sku, timeout_ms=int(remaining * 1000))`,
  },
  {
    id: 'RC-A1B2-02',
    rank: 2,
    service: 'inventory-service',
    file: 'src/inventory/lock_manager.py',
    description: 'Increase per-item timeout to 2000 ms and add circuit breaker.',
    confidence: 0.71,
    status: 'SANDBOX_PASS',
    errorRateBefore: 18.7,
    errorRateAfter: 2.3,
    diff: `@@ -42,4 +42,4 @@ class LockManager:
     def acquire_bulk(self, skus: list[str]) -> None:
         for sku in skus:
-            self._acquire(sku, timeout_ms=500)
+            self._acquire(sku, timeout_ms=2000)`,
  },
  {
    id: 'RC-A1B2-03',
    rank: 3,
    service: 'inventory-service',
    file: 'src/inventory/lock_manager.py',
    description: 'Revert to optimistic locking strategy from v2.13.x.',
    confidence: 0.43,
    status: 'SANDBOX_FAIL',
    errorRateBefore: 18.7,
    errorRateAfter: 18.7,
    diff: `@@ -38,12 +38,8 @@ class LockManager:
-    # Pessimistic locking (v2.14.1)
-    def acquire_bulk(self, skus: list[str]) -> None:
-        for sku in skus:
-            self._acquire(sku, timeout_ms=500)
+    # Optimistic locking (reverted to v2.13.x)
+    def acquire_bulk(self, skus: list[str]) -> None:
+        self._check_versions(skus)`,
  },
]
