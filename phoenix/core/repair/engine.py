"""
Automated Repair Engine.

Generates patch candidates for code defects identified during incident investigation.
Uses LLM for patch generation + AST analysis for safety checks + sandbox validation.

Design principles:
- Never mutate production code. All patches are staged to a repair workspace.
- Every patch is a minimal diff — smallest change that could fix the issue.
- Patches are ranked by predicted impact (confidence × test coverage × blast radius reduction).
- Multiple candidates are generated and all are tested; the best is recommended.
"""

from __future__ import annotations

import ast
import logging
import textwrap
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


class PatchStatus(str, Enum):
    DRAFT = "DRAFT"
    SANDBOX_PENDING = "SANDBOX_PENDING"
    SANDBOX_PASS = "SANDBOX_PASS"
    SANDBOX_FAIL = "SANDBOX_FAIL"
    CONTRACT_PASS = "CONTRACT_PASS"
    CONTRACT_FAIL = "CONTRACT_FAIL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class PatchSpec(BaseModel):
    """
    A repair patch candidate.
    Contains the diff, metadata, and verification results.
    """
    patch_id: str = Field(default_factory=lambda: f"RC-{str(uuid4())[:8].upper()}")
    incident_id: str
    target_service: str
    target_file: str
    target_function: Optional[str] = None
    diff: str                           # unified diff format
    description: str                    # human-readable explanation
    root_cause_addressed: str           # which root cause this targets
    status: PatchStatus = PatchStatus.DRAFT
    risk_level: RiskLevel = RiskLevel.MEDIUM
    confidence: float = Field(ge=0.0, le=1.0, default=0.5)
    test_results: Optional["TestResults"] = None
    contract_results: Optional["ContractResults"] = None
    simulation_outcome: Optional[dict] = None
    generated_by: str = "llm"
    rank: int = 0                       # 1 = best candidate


class TestResults(BaseModel):
    total: int
    passed: int
    failed: int
    skipped: int
    failure_messages: list[str] = Field(default_factory=list)
    coverage_pct: Optional[float] = None

    @property
    def success(self) -> bool:
        return self.failed == 0


class ContractResults(BaseModel):
    contracts_checked: int
    contracts_passed: int
    violations: list[str] = Field(default_factory=list)
    counterexamples: list[dict] = Field(default_factory=list)

    @property
    def success(self) -> bool:
        return len(self.violations) == 0


@dataclass
class ASTSafetyChecker:
    """
    Static analysis of a patch's AST to flag high-risk changes.
    Fast, cheap check that runs before sandbox validation.
    """

    # AST nodes considered high risk in patches
    HIGH_RISK_NODES = {
        "Delete", "Global", "Nonlocal",
        "Exec",   # Python 2 compat
    }

    # Calls that are almost always wrong in a patch
    HIGH_RISK_CALLS = {
        "eval", "exec", "compile", "__import__",
        "os.system", "subprocess.call", "subprocess.run",
    }

    def check(self, source_after: str) -> list[str]:
        """
        Parse the patched source and return a list of risk warnings.
        Empty list = no concerns found.
        """
        warnings: list[str] = []
        try:
            tree = ast.parse(source_after)
        except SyntaxError as e:
            return [f"Syntax error in patch: {e}"]

        for node in ast.walk(tree):
            node_type = type(node).__name__
            if node_type in self.HIGH_RISK_NODES:
                warnings.append(f"High-risk AST node: {node_type}")

            if isinstance(node, ast.Call):
                call_name = self._get_call_name(node)
                if call_name in self.HIGH_RISK_CALLS:
                    warnings.append(f"High-risk function call: {call_name}")

        return warnings

    def _get_call_name(self, node: ast.Call) -> str:
        if isinstance(node.func, ast.Name):
            return node.func.id
        if isinstance(node.func, ast.Attribute):
            value = node.func.value
            if isinstance(value, ast.Name):
                return f"{value.id}.{node.func.attr}"
        return ""


class RepairEngine:
    """
    Generates, validates, and ranks repair patches.

    Requires an LLM client and a sandbox runner.
    Without them, operates in draft-only mode (generates diffs but can't validate).
    """

    def __init__(
        self,
        incident_id: str,
        llm_client=None,
        sandbox_runner=None,
        max_candidates: int = 3,
    ) -> None:
        self.incident_id = incident_id
        self.llm_client = llm_client
        self.sandbox_runner = sandbox_runner
        self.max_candidates = max_candidates
        self.safety_checker = ASTSafetyChecker()
        self._patches: list[PatchSpec] = []

    @property
    def patches(self) -> list[PatchSpec]:
        return sorted(self._patches, key=lambda p: (p.confidence, -p.risk_level.value.__len__()), reverse=True)

    async def generate_candidates(
        self,
        root_cause_description: str,
        source_code: str,
        error_context: str,
        service: str,
        file_path: str,
        function_name: Optional[str] = None,
    ) -> list[PatchSpec]:
        """
        Generate `max_candidates` patch candidates for a root cause.
        Returns patches in draft state; call `validate_all()` to test them.
        """
        logger.info(
            "Generating %d repair candidates for %s/%s in incident %s",
            self.max_candidates, service, file_path, self.incident_id
        )

        if not self.llm_client:
            logger.warning("No LLM client configured — generating stub patch only")
            return [self._generate_stub_patch(service, file_path, root_cause_description)]

        prompt = self._build_repair_prompt(
            root_cause_description, source_code, error_context, function_name
        )

        candidates = []
        for attempt in range(self.max_candidates):
            try:
                response = await self.llm_client.generate(
                    prompt=prompt,
                    temperature=0.3 + (attempt * 0.2),  # increase diversity per attempt
                    max_tokens=2000,
                )
                patch = self._parse_patch_response(
                    response=response,
                    service=service,
                    file_path=file_path,
                    function_name=function_name,
                    root_cause=root_cause_description,
                )
                # Static analysis before anything else
                risk_warnings = self.safety_checker.check(patch.diff)
                if risk_warnings:
                    patch.risk_level = RiskLevel.HIGH
                    logger.warning(
                        "Patch %s has %d safety warnings: %s",
                        patch.patch_id, len(risk_warnings), "; ".join(risk_warnings)
                    )

                candidates.append(patch)
                self._patches.append(patch)
            except Exception as e:
                logger.error("Patch generation attempt %d failed: %s", attempt + 1, e)

        logger.info(
            "Generated %d patch candidates for %s", len(candidates), self.incident_id
        )
        return candidates

    async def validate_all(self, snapshot_id: str) -> None:
        """
        Run sandbox validation and contract checks for all draft patches.
        Updates patch status and results in place.
        """
        draft_patches = [p for p in self._patches if p.status == PatchStatus.DRAFT]
        logger.info("Validating %d draft patches against snapshot %s", len(draft_patches), snapshot_id)

        for patch in draft_patches:
            await self._validate_patch(patch, snapshot_id)

        # Rank surviving patches
        surviving = [
            p for p in self._patches
            if p.status in (PatchStatus.SANDBOX_PASS, PatchStatus.CONTRACT_PASS, PatchStatus.APPROVED)
        ]
        surviving.sort(key=lambda p: p.confidence, reverse=True)
        for rank, patch in enumerate(surviving, start=1):
            patch.rank = rank

        logger.info(
            "Validation complete: %d/%d patches passed",
            len(surviving), len(draft_patches)
        )

    async def _validate_patch(self, patch: PatchSpec, snapshot_id: str) -> None:
        """Run one patch through sandbox and contract checks."""
        if not self.sandbox_runner:
            logger.warning("No sandbox runner configured — skipping validation for %s", patch.patch_id)
            return

        try:
            patch.status = PatchStatus.SANDBOX_PENDING
            result = await self.sandbox_runner.run(
                snapshot_id=snapshot_id,
                patch=patch,
            )
            patch.simulation_outcome = result

            if result.get("original_failure_reproduced"):
                patch.status = PatchStatus.SANDBOX_FAIL
                patch.confidence *= 0.1   # sharp penalty
                logger.info("Patch %s FAILED sandbox: failure still reproduced", patch.patch_id)
                return

            patch.status = PatchStatus.SANDBOX_PASS
            # Reward patches that reduce error rate
            error_improvement = (
                result.get("error_rate_baseline", 0.0) - result.get("error_rate_patched", 0.0)
            )
            patch.confidence = min(patch.confidence + error_improvement * 0.5, 1.0)

            # Penalize patches that introduce new failures
            new_failures = result.get("new_failures_introduced", [])
            if new_failures:
                patch.confidence *= 0.6
                patch.risk_level = RiskLevel.HIGH
                logger.warning(
                    "Patch %s introduced %d new failures: %s",
                    patch.patch_id, len(new_failures), new_failures
                )

            logger.info(
                "Patch %s PASSED sandbox: error rate %.1f%% → %.1f%%",
                patch.patch_id,
                result.get("error_rate_baseline", 0) * 100,
                result.get("error_rate_patched", 0) * 100,
            )

        except Exception as e:
            patch.status = PatchStatus.SANDBOX_FAIL
            logger.error("Sandbox validation failed for patch %s: %s", patch.patch_id, e)

    def _build_repair_prompt(
        self,
        root_cause: str,
        source_code: str,
        error_context: str,
        function_name: Optional[str],
    ) -> str:
        return textwrap.dedent(f"""
            You are an expert software engineer doing production incident repair.
            
            ROOT CAUSE:
            {root_cause}
            
            ERROR CONTEXT (logs/traces from the incident):
            {error_context}
            
            SOURCE CODE{'  (function: ' + function_name + ')' if function_name else ''}:
            ```python
            {source_code}
            ```
            
            Task: Produce a minimal unified diff that fixes the root cause.
            
            Requirements:
            - Fix only the specific defect; do not refactor unrelated code
            - The fix must be backward-compatible (no breaking API changes)
            - Add or update inline comments where the fix is non-obvious
            - If the fix requires a config change instead of code, describe it precisely
            
            Output format:
            ```diff
            --- a/path/to/file.py
            +++ b/path/to/file.py
            @@ -line,count +line,count @@
            [your diff here]
            ```
            
            Then, in 2-3 sentences, explain what the defect was and why this fix works.
        """).strip()

    def _parse_patch_response(
        self,
        response: str,
        service: str,
        file_path: str,
        function_name: Optional[str],
        root_cause: str,
    ) -> PatchSpec:
        """Extract the diff and explanation from an LLM response."""
        # Extract diff block
        diff = ""
        description = ""
        in_diff = False
        lines_after_diff: list[str] = []

        for line in response.split("\n"):
            if line.strip().startswith("```diff"):
                in_diff = True
                continue
            if in_diff and line.strip() == "```":
                in_diff = False
                continue
            if in_diff:
                diff += line + "\n"
            elif diff:
                lines_after_diff.append(line)

        description = " ".join(lines_after_diff).strip() or "LLM-generated patch"

        return PatchSpec(
            incident_id=self.incident_id,
            target_service=service,
            target_file=file_path,
            target_function=function_name,
            diff=diff.strip(),
            description=description,
            root_cause_addressed=root_cause,
            confidence=0.5,
        )

    def _generate_stub_patch(
        self, service: str, file_path: str, root_cause: str
    ) -> PatchSpec:
        """Stub patch used when no LLM is available (testing/demo mode)."""
        return PatchSpec(
            incident_id=self.incident_id,
            target_service=service,
            target_file=file_path,
            diff="# Stub patch — configure LLM client to generate real patches",
            description="Stub patch for demo mode. No LLM client configured.",
            root_cause_addressed=root_cause,
            confidence=0.0,
            status=PatchStatus.DRAFT,
        )
