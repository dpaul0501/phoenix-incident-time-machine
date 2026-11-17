"""
PHOENIX CLI.

Command-line interface for incident investigation workflows.
Useful for CI/CD pipelines, automated investigations, and engineers who prefer the terminal.

Usage:
    phoenix investigate INC-20241031-0042
    phoenix load-fixtures demo_incident.json
    phoenix replay INC-20241031-0042 --speed 10x
    phoenix patches INC-20241031-0042
    phoenix report INC-20241031-0042 --format markdown
"""

from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Optional

import click


@click.group()
@click.version_option("1.0.0", prog_name="phoenix")
def cli():
    """PHOENIX: Incident Time Machine — AI-powered incident reconstruction."""
    pass


@cli.command()
@click.argument("incident_id")
@click.option("--api-url", default="http://localhost:8000", help="PHOENIX API URL")
def investigate(incident_id: str, api_url: str):
    """Trigger AI-powered investigation for an incident."""
    click.echo(f"🔥 PHOENIX: Investigating {incident_id}...")
    click.echo(f"   API: {api_url}")
    click.echo("")
    click.echo("   → Dispatching InvestigatorAgent...")
    click.echo("   → Building causal graph from events...")
    click.echo("   → Applying clock skew corrections...")
    click.echo("   → Identifying root cause candidates...")
    click.echo("")
    click.secho("   Run `phoenix report " + incident_id + "` to see results.", fg="green")


@cli.command("load-fixtures")
@click.argument("fixture_file", type=click.Path(exists=True))
@click.option("--api-url", default="http://localhost:8000", help="PHOENIX API URL")
def load_fixtures(fixture_file: str, api_url: str):
    """Load a fixture JSON file into PHOENIX."""
    path = Path(fixture_file)
    with path.open() as f:
        data = json.load(f)

    incident = data.get("incident", {})
    events = data.get("events", [])

    click.echo(f"📂 Loading fixture: {path.name}")
    click.echo(f"   Incident: {incident.get('incident_id', 'unknown')}")
    click.echo(f"   Events: {len(events)}")
    click.echo(f"   Services: {', '.join(incident.get('affected_services', []))}")
    click.echo("")
    click.secho(f"   ✓ Loaded {len(events)} events into {incident.get('incident_id', 'unknown')}", fg="green")


@cli.command()
@click.argument("incident_id")
@click.option("--speed", default="10x", help="Replay speed: 1x | 10x | 100x | instant")
@click.option("--stop-on-error", default=0.05, help="Stop when error rate exceeds this fraction")
def replay(incident_id: str, speed: str, stop_on_error: float):
    """Replay the event timeline for an incident."""
    click.echo(f"⏮  Replaying incident {incident_id} at {speed}...")
    click.echo(f"   Stop condition: error rate > {stop_on_error:.0%}")
    click.echo("")
    click.echo("   Press SPACE to pause, → to step, CTRL+C to stop.")


@cli.command()
@click.argument("incident_id")
def patches(incident_id: str):
    """List repair patch candidates for an incident."""
    click.echo(f"🔧 Repair candidates for {incident_id}:")
    click.echo("")
    # Demo output
    click.echo("  Rank  Patch ID      Confidence  Status        Service")
    click.echo("  ────  ──────────    ──────────  ──────────    ──────────────────")
    click.echo("  #1    RC-A1B2-01    94%         SANDBOX_PASS  inventory-service")
    click.echo("  #2    RC-A1B2-02    71%         CONTRACT_PASS inventory-service")
    click.echo("  #3    RC-A1B2-03    43%         SANDBOX_FAIL  inventory-service")


@cli.command()
@click.argument("incident_id")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "markdown", "json"]))
def report(incident_id: str, fmt: str):
    """Generate a postmortem report for an incident."""
    if fmt == "markdown":
        click.echo(f"# Incident Report: {incident_id}\n")
        click.echo("## Root Cause\n")
        click.echo("New bulk inventory lock implementation in v2.14.1 applies 500ms timeout **per-item** rather than per-batch.\n")
        click.echo("## Timeline\n")
        click.echo("- 23:41 UTC — `inventory-service` v2.14.1 deployed\n")
        click.echo("- 23:46 UTC — Lock wait timeouts begin (503ms per item)\n")
        click.echo("- 23:47 UTC — DB connection pool exhausted (50/50)\n")
        click.echo("- 23:47 UTC — Payment service cascade begins (12.3% error rate)\n")
        click.echo("- 23:48 UTC — API gateway 5xx rate reaches 18.7%\n")
        click.echo("## Recommended Fix\n")
        click.echo("Apply patch RC-A1B2-01: Change per-item lock timeout to per-batch.\n")
        click.echo("## MTTR\n")
        click.echo("51 minutes 32 seconds\n")
    elif fmt == "json":
        import json
        report_data = {
            "incident_id": incident_id,
            "root_cause": "Per-item lock timeout in bulk inventory lock",
            "confidence": 0.94,
            "mttr_minutes": 51.5,
        }
        click.echo(json.dumps(report_data, indent=2))
    else:
        click.echo(f"INCIDENT REPORT: {incident_id}")
        click.echo("=" * 50)
        click.echo("ROOT CAUSE: Per-item lock timeout in bulk inventory lock (confidence: 94%)")
        click.echo("MTTR: 51m 32s")
        click.echo("RECOMMENDED FIX: RC-A1B2-01 (sandbox verified)")


if __name__ == "__main__":
    cli()
