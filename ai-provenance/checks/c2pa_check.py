"""Check 2: C2PA Content Credentials.

C2PA is an open standard where the creating tool (camera, editing app, AI generator)
attaches a cryptographically signed record of who made the file and what was done.

We separate two very different situations:
  * INTEGRITY failure  (hash/signature mismatch) -> file changed after signing -> serious
  * TRUST warning      (signing certificate not on our trust list, expired) -> informational

Returns:
  {"checked": False, "reason": ...}                       -> no C2PA tool available (unknown)
  {"checked": True, "present": False}                     -> no credentials in the file
  {"checked": True, "present": True,
   "valid": bool,            # True = no integrity failure
   "trusted": bool,          # True = signer is on the trust list
   "issuer", "generator", "ai_generated": bool,
   "errors": [integrity codes], "warnings": [trust codes]}
"""
import json
import shutil
import subprocess

# Codes that mean "we cannot vouch for the signer", NOT "the file was modified"
TRUST_CODES = {
    "signingCredential.untrusted",
    "signingCredential.expired",
    "timeStamp.untrusted",
    "timeStamp.outsideValidity",
}

# IPTC digital source types that declare AI involvement
AI_SOURCE_MARKERS = ("trainedalgorithmicmedia", "compositewithtrainedalgorithmicmedia",
                     "algorithmicmedia")


def _unique(items):
    seen, out = set(), []
    for i in items:
        if i not in seen:
            seen.add(i)
            out.append(i)
    return out


def _find_ai_and_agent(manifest: dict):
    """Look through the manifest's assertions for an AI digital-source-type and a software agent."""
    ai_generated, agent = False, None
    for a in manifest.get("assertions", []) or []:
        label = str(a.get("label", ""))
        if not label.startswith("c2pa.actions"):
            continue
        data = a.get("data", {}) or {}
        for act in data.get("actions", []) or []:
            dst = str(act.get("digitalSourceType", "")).lower()
            if any(m in dst for m in AI_SOURCE_MARKERS):
                ai_generated = True
            sa = act.get("softwareAgent")
            if agent is None and sa:
                agent = sa.get("name") if isinstance(sa, dict) else str(sa)
    return ai_generated, agent


def _parse_manifest_store(store: dict) -> dict:
    manifests = store.get("manifests", {}) or {}
    active_id = store.get("active_manifest")
    active = manifests.get(active_id) or (next(iter(manifests.values()), {}))
    sig = active.get("signature_info", {}) or {}

    codes = [p.get("code", "unknown") for p in (store.get("validation_status") or [])
             if isinstance(p, dict)]
    warnings = _unique([c for c in codes if c in TRUST_CODES])
    errors = _unique([c for c in codes if c not in TRUST_CODES])

    ai_generated, agent = _find_ai_and_agent(active)
    for m in manifests.values():           # also check earlier steps in the file's history
        if _find_ai_and_agent(m)[0]:
            ai_generated = True
    generator = active.get("claim_generator")
    if not generator:
        info = active.get("claim_generator_info") or []
        if info and isinstance(info[0], dict):
            generator = info[0].get("name")
    generator = generator or agent

    return {
        "checked": True,
        "present": bool(manifests),
        "valid": len(errors) == 0,
        "trusted": len(warnings) == 0 and len(errors) == 0,
        "issuer": sig.get("issuer"),
        "generator": generator,
        "ai_generated": ai_generated,
        "errors": errors,
        "warnings": warnings,
    }


def _read_with_library(path: str):
    import c2pa  # pip install c2pa-python
    try:
        reader = c2pa.Reader(path)                  # newer versions
    except TypeError:
        reader = c2pa.Reader.from_file(path)        # some versions
    return json.loads(reader.json())


def _read_with_cli(path: str):
    exe = shutil.which("c2patool")
    if not exe:
        return None
    proc = subprocess.run([exe, path], capture_output=True, text=True, timeout=30)
    if proc.returncode != 0 or not proc.stdout.strip():
        return {}
    return json.loads(proc.stdout)


def check_c2pa(path: str) -> dict:
    try:
        return _parse_manifest_store(_read_with_library(path))
    except ImportError:
        pass
    except Exception as e:
        msg = str(e).lower()
        if "no manifest" in msg or "jumbf" in msg or "not found" in msg:
            return {"checked": True, "present": False}
    try:
        store = _read_with_cli(path)
        if store is None:
            return {"checked": False, "reason": "no C2PA tool installed"}
        if not store:
            return {"checked": True, "present": False}
        return _parse_manifest_store(store)
    except Exception as e:
        return {"checked": False, "reason": f"C2PA check failed: {e}"}
