import logging
import os
import shutil
import subprocess

log = logging.getLogger("upiresolve.scan")


def scan_file(path: str) -> bool:
    """Scan a file with ClamAV when available or required.

    Returns True if clean (or when ClamAV is not installed and REQUIRE_CLAMAV is false),
    and False if malware is detected or a required scan fails.
    """
    require = os.getenv("REQUIRE_CLAMAV", "false").lower() == "true"
    binary = shutil.which("clamdscan")
    if not binary:
        if require:
            log.error("REQUIRE_CLAMAV=true but clamdscan binary is not installed")
            return False
        log.debug("clamdscan not installed; skipping optional AV scan")
        return True
    try:
        # clamdscan returns exit code 0 if clean, 1 if a virus is found, >1 on error
        result = subprocess.run([binary, "--no-summary", path], capture_output=True, text=True, timeout=10)
        if result.returncode == 1:
            return False
        if result.returncode > 1 and require:
            log.error("clamdscan error code=%s", result.returncode)
            return False
        return result.returncode == 0 or not require
    except Exception as exc:
        log.warning("clamdscan failed (%s)", type(exc).__name__)
        return not require
