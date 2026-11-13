
import os
import time
import random
import requests

from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv


# Load backend environment variables
BACKEND_ENV = (
    Path(__file__).resolve().parent.parent
    / "backend"
    / ".env"
)

load_dotenv(BACKEND_ENV)

API_URL = "http://localhost:5000/api/collector/events"
COLLECTOR_API_KEY = os.getenv("COLLECTOR_API_KEY")

SOURCE_IP = "192.168.1.100"

USERNAMES = ["admin", "root", "user", "test"]


def generate_ssh_event():

    event = {
        "source_ip": SOURCE_IP,
        "event_type": "SSH_LOGIN_FAILED",
        "event_source": "SENTINELX_PYTHON_COLLECTOR",
        "username": random.choice(USERNAMES),
        "hostname": "sentinelx-test-machine",
        "raw_log": "Failed SSH login attempt",
        "metadata": {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "collector": "SentinelX Python Log Collector"
        }
    }

    return event


def send_event(event):

    headers = {
        "x-collector-key": COLLECTOR_API_KEY
    }

    try:
        response = requests.post(
            API_URL,
            json=event,
            headers=headers,
            timeout=5
        )

        if response.status_code in (401, 403):
            print(
                "Authentication failed. "
                "Check COLLECTOR_API_KEY configuration."
            )
            return

        response.raise_for_status()

        print(
            f"[{datetime.now().strftime('%H:%M:%S')}] "
            f"Event sent successfully | "
            f"Status: {response.status_code}"
        )

        result = response.json()

        if result.get("alert"):
            print("\n!!! SECURITY ALERT DETECTED !!!")
            print(result["alert"])
            print()

        if result.get("distributed_alert"):
            print("\n!!! DISTRIBUTED SECURITY ALERT DETECTED !!!")
            print(result["distributed_alert"])
            print()

    except requests.exceptions.RequestException as error:
        print(f"Failed to send event: {error}")


def main():

    print("===================================")
    print("     SENTINELX LOG COLLECTOR")
    print("===================================")
    print(f"Target API: {API_URL}")
    print(f"Source IP: {SOURCE_IP}")

    if not COLLECTOR_API_KEY:
        print("ERROR: COLLECTOR_API_KEY is missing from backend/.env")
        return

    print("Collector authentication: configured")
    print("Press CTRL+C to stop.\n")

    try:
        while True:

            event = generate_ssh_event()
            send_event(event)

            time.sleep(3)

    except KeyboardInterrupt:
        print("\nSentinelX collector stopped.")


if __name__ == "__main__":
    main()
