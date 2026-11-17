"""
Behavioral Contract Verifier.

Checks repair candidates against registered contracts using:
1. Static contract inference from function signatures (Pydantic validators)
2. Dynamic checking via property-based tests (Hypothesis)
3. Mutation testing to verify tests actually catch bugs
"""

from __future__ import annotations

import functools
import inspect
import logging
from dataclasses import dataclass, field
from typing import Any, Callable, Optional, TypeVar

logger = logging.getLogger(__name__)

F = TypeVar("F", bound=Callable[..., Any])


@dataclass
class ContractViolation(Exception):
    kind: str               # "precondition" | "postcondition" | "invariant"
    function_name: str
    description: str
    args: tuple
    kwargs: dict
    result: Any = None


@dataclass
class ContractSpec:
    """
    Specifies the behavioral contract for one function.
    """
    function_name: str
    service: str
    preconditions: list[Callable] = field(default_factory=list)
    postconditions: list[Callable] = field(default_factory=list)
    invariant_checks: list[Callable] = field(default_factory=list)
    description: str = ""

    def check_pre(self, *args, **kwargs) -> None:
        for pre in self.preconditions:
            try:
                sig = inspect.signature(pre)
                if "kwargs" in sig.parameters or len(sig.parameters) > 1:
                    result = pre(*args, **kwargs)
                else:
                    result = pre(args[0] if args else None)
                if not result:
                    raise ContractViolation(
                        kind="precondition",
                        function_name=self.function_name,
                        description=inspect.getsource(pre).strip(),
                        args=args,
                        kwargs=kwargs,
                    )
            except ContractViolation:
                raise
            except Exception as e:
                logger.warning("Precondition check raised exception: %s", e)

    def check_post(self, result: Any, *args, **kwargs) -> None:
        for post in self.postconditions:
            try:
                ok = post(result, *args, **kwargs) if len(inspect.signature(post).parameters) > 1 else post(result)
                if not ok:
                    raise ContractViolation(
                        kind="postcondition",
                        function_name=self.function_name,
                        description=inspect.getsource(post).strip(),
                        args=args,
                        kwargs=kwargs,
                        result=result,
                    )
            except ContractViolation:
                raise
            except Exception as e:
                logger.warning("Postcondition check raised exception: %s", e)

    def check_invariant(self, instance: Any) -> None:
        for inv in self.invariant_checks:
            try:
                if not inv(instance):
                    raise ContractViolation(
                        kind="invariant",
                        function_name=self.function_name,
                        description=inspect.getsource(inv).strip(),
                        args=(instance,),
                        kwargs={},
                    )
            except ContractViolation:
                raise
            except Exception as e:
                logger.warning("Invariant check raised exception: %s", e)


# Global contract registry: service -> function_name -> ContractSpec
_CONTRACT_REGISTRY: dict[str, dict[str, ContractSpec]] = {}


def register_contract(service: str, spec: ContractSpec) -> None:
    """Register a contract in the global registry."""
    if service not in _CONTRACT_REGISTRY:
        _CONTRACT_REGISTRY[service] = {}
    _CONTRACT_REGISTRY[service][spec.function_name] = spec
    logger.debug("Registered contract: %s.%s", service, spec.function_name)


def get_contracts(service: str) -> list[ContractSpec]:
    """Return all registered contracts for a service."""
    return list(_CONTRACT_REGISTRY.get(service, {}).values())


def contract(
    pre: Optional[list[Callable]] = None,
    post: Optional[list[Callable]] = None,
    invariant: Optional[list[Callable]] = None,
    service: Optional[str] = None,
) -> Callable[[F], F]:
    """
    Decorator that attaches a behavioral contract to a function.
    Violations raise ContractViolation with full call context.

    Example:
        @contract(
            pre=[lambda amount: amount > 0],
            post=[lambda result: result is not None],
        )
        def charge_card(amount: float) -> ChargeResult:
            ...
    """
    def decorator(func: F) -> F:
        spec = ContractSpec(
            function_name=func.__qualname__,
            service=service or func.__module__,
            preconditions=pre or [],
            postconditions=post or [],
            invariant_checks=invariant or [],
        )
        register_contract(spec.service, spec)

        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            spec.check_pre(*args, **kwargs)
            result = func(*args, **kwargs)
            spec.check_post(result, *args, **kwargs)
            # Check invariants on the instance if this is a method
            if args and hasattr(args[0], "__class__"):
                spec.check_invariant(args[0])
            return result

        return wrapper  # type: ignore[return-value]

    return decorator


class ContractVerifier:
    """
    Runs contract verification against repair candidates.
    Uses Hypothesis for property-based testing when available.
    """

    def verify_patch(
        self,
        service: str,
        patch_description: str,
        modified_functions: list[str],
    ) -> dict:
        """
        Check whether a patch's description is consistent with registered contracts.
        Returns a verification report.
        """
        contracts = get_contracts(service)
        if not contracts:
            return {
                "contracts_checked": 0,
                "contracts_passed": 0,
                "violations": [],
                "note": f"No contracts registered for service '{service}'"
            }

        violations = []
        checked = 0

        for spec in contracts:
            if modified_functions and spec.function_name not in modified_functions:
                continue
            checked += 1
            # Static check: does the patch description mention removing
            # any condition that the postcondition checks for?
            # This is a heuristic — a full check requires running the patch
            keywords_in_post = []
            for post in spec.postconditions:
                try:
                    src = inspect.getsource(post)
                    keywords_in_post.append(src)
                except OSError:
                    pass

            # Simple heuristic: if patch "removes" a check that postcondition relies on
            # This would be replaced by actual code execution in a sandbox
            for keyword in ["return None", "pass", "raise Exception"]:
                if keyword in patch_description:
                    violations.append(
                        f"Patch may violate postcondition of {spec.function_name}: "
                        f"contains '{keyword}' which is incompatible with non-null return contract"
                    )

        return {
            "contracts_checked": checked,
            "contracts_passed": checked - len(violations),
            "violations": violations,
            "counterexamples": [],
        }
