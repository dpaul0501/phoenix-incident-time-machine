# Hook: on-patch-generated

## Trigger
After RepairerAgent generates a new patch file (any write to `phoenix/data/patches/`).

## Action
Automatically run behavioral contract verification on the patch:
1. Load all contracts registered for the patched service
2. Check the patch diff against contract pre/postconditions
3. Flag any contract violations immediately
4. Run property-based tests if contracts pass

## Prompt
"A new repair patch was generated. Load the behavioral contracts for the patched service from phoenix/contracts/. Check whether the patch violates any pre/postconditions. If contracts pass, run the property-based tests in phoenix/tests/property/. Report pass/fail and any counterexamples found."
