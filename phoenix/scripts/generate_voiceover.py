"""
Generate Phoenix demo voiceover using ElevenLabs API.
Voice: Akash (Indian male, warm and articulate) — id: gkYRuS6pUw0UJKhibzSx

Segments map 1-to-1 with the screen sections in the demo walkthrough.
Run:  python3 scripts/generate_voiceover.py
Output: scripts/audio/segment_01.mp3 … segment_09.mp3
        scripts/audio/full_voiceover.mp3  (all concatenated)
"""

import os, json, time, pathlib, urllib.request, urllib.error

API_KEY  = os.environ.get("ELEVEN_LABS_API_KEY", "sk_7a357d3608e4c2d636dcaa1fa45597ecd72ad34e1c87ffdb")
VOICE_ID = "gkYRuS6pUw0UJKhibzSx"   # Akash — Indian male
MODEL    = "eleven_multilingual_v2"
OUT_DIR  = pathlib.Path(__file__).parent / "audio"
OUT_DIR.mkdir(exist_ok=True)

SEGMENTS = [
    (
        "intro",
        """
        Meet Phoenix — the incident time machine for engineering teams.

        When production breaks, the average team spends forty to sixty minutes correlating
        evidence across a dozen tools before they even know what went wrong.
        Phoenix cuts that to minutes.

        Let me show you exactly how a team would use it — from the moment an alert fires,
        all the way to a verified, deployable fix.
        """
    ),
    (
        "problem",
        """
        Here is what a real incident looks like.

        It is Halloween night. Traffic is three times normal. At 11:47 PM, payment errors
        spike from zero point one percent to thirty four percent in eight minutes.
        One hundred and twenty seven thousand checkout attempts fail.

        The on-call engineer has a PagerDuty alert, a Slack thread, Datadog graphs,
        and no idea which of the six deploys from today is responsible.

        This is the problem Phoenix solves.
        """
    ),
    (
        "ingest",
        """
        Step one: ingest evidence.

        The engineer pastes their log output directly into Phoenix — or uploads a log file,
        a JSON trace export, or a CSV from Prometheus. No integration setup required.
        You paste what you have.

        Phoenix accepts logs from any format: structured JSON, plain text, syslog,
        or CloudWatch. It normalises everything into a unified timeline.

        One click on Analyse, and the pipeline starts.
        """
    ),
    (
        "analysis",
        """
        Watch the analysis pipeline run in real time.

        First, eight hundred and forty seven events are parsed and deduplicated.
        Then timestamps across four services are corrected for clock skew —
        in this case, one hundred and twenty seven milliseconds on worker-three,
        which would have inverted the apparent causality without correction.

        Then the causal graph is built using the PC algorithm — a statistical
        causal discovery method that distinguishes cause from correlation.
        Not just "these things happened together" but "this caused that."

        Finally, hypotheses are ranked. One root cause identified at ninety four percent confidence.
        """
    ),
    (
        "graph",
        """
        This is the causal graph. Each node is a real event from your logs.
        Each arrow means "this directly caused that" — not just correlated with it.

        The orange node with the glow is the root cause: the inventory-service deployment
        at 11:41 PM. It is visually larger because its impact score is one point zero —
        it affected every downstream service.

        The thickness of each arrow represents causal confidence. The thicker the line,
        the more certain Phoenix is about that relationship.

        Click any node and the right panel shows you exactly what that event meant:
        what it caused, how many users it affected, and what removing it counterfactually
        would have done to the incident.

        This is not a correlation dashboard. This is a directed causal chain.
        """
    ),
    (
        "simulator",
        """
        Now the engineer runs the sandbox simulator.

        Phoenix takes a snapshot of the system state five minutes before the incident —
        connections, configurations, service topology. All of it.
        No live production access is needed.

        It then replays the exact sequence of events against that snapshot.
        Watch the events stream in. The error rate meter updates in real time.
        The DB connection count climbs to fifty out of fifty — the pool exhausts —
        and the cascade begins exactly as it did in production.

        Now the engineer selects patch RC-A1B2-01 and runs the simulation again.
        The connection pool stays healthy. The error rate stays at zero point one percent.
        Failure prevented. Sandbox verified.
        """
    ),
    (
        "repair",
        """
        The repair page shows three patch candidates, ranked by confidence.

        The top candidate changes one thing: it applies the five hundred millisecond
        lock timeout to the entire batch, instead of to each individual item.
        That is a three-line change that eliminates the cumulative wait time.

        The diff is shown with risk annotations. Green lines are additions.
        Red lines are removals. The error rate dropped from eighteen point seven percent
        to zero point one percent in the sandbox run.

        Three out of three behavioral contracts pass. The engineer clicks
        "Approve for staging."
        """
    ),
    (
        "postmortem",
        """
        The postmortem writes itself.

        Phoenix generates a structured incident report with the timeline,
        root cause, impact numbers, the fix that was applied, and three
        prevention recommendations.

        How to prevent this from happening again: add a bulk-lock load test
        to the pre-deploy checklist. Add a DB connection pool alert at eighty percent.
        Add the lock timeout semantics to the behavioral contract.

        Export to Markdown, PDF, or push to your existing incident management system.
        """
    ),
    (
        "summary",
        """
        To summarise what Phoenix does for your team.

        An incident that took fifty one minutes to resolve — Phoenix gets you to
        root cause in under three minutes. Not a guess. A causal chain with
        confidence scores and sandbox proof.

        The on-call engineer stops being a detective and starts being a decision maker.
        They see what caused it, they see what fixes it, they see proof the fix works —
        before they touch production.

        That is Phoenix. The incident time machine.
        """
    ),
]


def tts(text: str, out_path: pathlib.Path) -> bool:
    """Call ElevenLabs TTS API and write MP3 to out_path."""
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}"
    payload = json.dumps({
        "text": text.strip(),
        "model_id": MODEL,
        "voice_settings": {
            "stability": 0.42,
            "similarity_boost": 0.80,
            "style": 0.15,
            "use_speaker_boost": True,
        },
    }).encode()

    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "xi-api-key": API_KEY,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            out_path.write_bytes(resp.read())
        return True
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f"  HTTP {e.code}: {body[:200]}")
        return False
    except Exception as e:
        print(f"  Error: {e}")
        return False


def main():
    print(f"Generating {len(SEGMENTS)} segments with Akash voice…\n")
    generated = []

    for i, (name, text) in enumerate(SEGMENTS, start=1):
        filename = OUT_DIR / f"segment_{i:02d}_{name}.mp3"
        print(f"[{i}/{len(SEGMENTS)}] {name}…", end=" ", flush=True)

        if filename.exists():
            print("already exists, skipping")
            generated.append(filename)
            continue

        ok = tts(text, filename)
        if ok:
            size_kb = filename.stat().st_size // 1024
            print(f"✓  {size_kb} KB → {filename.name}")
            generated.append(filename)
        else:
            print("✗  failed")

        time.sleep(0.5)   # be polite to the API

    print(f"\nDone. {len(generated)}/{len(SEGMENTS)} segments generated in {OUT_DIR}/")
    print("\nSegment map:")
    for i, (name, _) in enumerate(SEGMENTS, start=1):
        f = OUT_DIR / f"segment_{i:02d}_{name}.mp3"
        print(f"  {i:02d}  {name:<15}  {'✓' if f.exists() else '✗'}  {f.name}")


if __name__ == "__main__":
    main()
