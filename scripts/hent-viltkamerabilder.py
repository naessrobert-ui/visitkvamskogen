#!/usr/bin/env python3

import email
import hashlib
import imaplib
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from email.header import decode_header
from email.utils import parsedate_to_datetime, parseaddr
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen


IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
IMAGE_SUFFIX_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
MAX_IMAGE_BYTES = 15 * 1024 * 1024
CAMERA_PATTERN = re.compile(r"VILTKAMERA\s*:\s*([a-z0-9_-]+)", re.IGNORECASE)
GETPIC_FILENAME_PATTERN = re.compile(r"\bSYDR\d+\.(?:JPE?G|PNG|WEBP)\b", re.IGNORECASE)
# CAM000: avgrens første verifiserte bilde, aldri gamle private testbilder.
CAM000_ID = "byrkjefjell-cam000"
CAM000_SENDER = "visitkvamskogen.camera@gmail.com"
CAM000_FIRST_FRAME = "2027-0101-081216"
CAM000_FIRST_NUMBER = 147
CAM000_FIRST_FILENAME = "VKUP2027-0101-081216_000147.JPG"
CAM000_FIRST_SHA256 = "073032ccc36a73cd500fd7a0e066d133b3b888385eb9636535f538c787232c7e"
CAM000_FILENAME_PATTERN = re.compile(
    r"^VKUP(\d{4}-\d{4}-\d{6})_(\d{6})\.JPG$", re.IGNORECASE
)
CAM000_BODY_PATTERN = re.compile(r"^CamID:\s*([a-z0-9_-]{1,32})\s*$", re.IGNORECASE | re.MULTILINE)
INTERNALDATE_PATTERN = re.compile(rb'INTERNALDATE "([^"]+)"', re.IGNORECASE)
SUNTEK_SUBJECT_PATTERN = re.compile(r"^CAM004_\d{4}_\d{2}_\d{2}_\d{2}_\d{2}_\d{2}(?:\b|_)", re.IGNORECASE)
CAMERA_SENDERS = {
    "viltkamera": "modalen",
    "getpic": "modalen",
    "viltkamera2": "byrkjefjell",
    "suntekcam": "moddalen",
}


def required_env(name):
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Mangler miljovariabelen {name}")
    return value


def decode_text(value):
    if not value:
        return ""
    parts = []
    for content, charset in decode_header(value):
        if isinstance(content, bytes):
            parts.append(content.decode(charset or "utf-8", errors="replace"))
        else:
            parts.append(content)
    return "".join(parts)


def camera_id_from_subject(subject):
    if SUNTEK_SUBJECT_PATTERN.search(subject):
        return "moddalen"
    if GETPIC_FILENAME_PATTERN.search(subject):
        return "modalen"

    match = CAMERA_PATTERN.search(subject)
    if not match:
        return None
    camera_id = match.group(1).lower()
    return re.sub(r"[^a-z0-9_-]", "-", camera_id).strip("-") or None


def normalized_sender(value):
    return re.sub(r"[^a-z0-9]", "", value.lower())


def camera_id_from_sender(sender):
    display_name, address = parseaddr(decode_text(sender))
    candidates = [display_name, address.split("@", 1)[0]]
    for candidate in candidates:
        camera_id = CAMERA_SENDERS.get(normalized_sender(candidate))
        if camera_id:
            return camera_id
    return None


def camera_id_for_message(message, subject):
    return camera_id_from_subject(subject) or camera_id_from_sender(message.get("From", "")) or "kamera-01"


def cam000_subject(subject):
    match = CAM000_FILENAME_PATTERN.fullmatch(subject)
    if not match:
        return False
    try:
        datetime.strptime(match.group(1), "%Y-%m%d-%H%M%S")
    except ValueError:
        return False
    return True


def cam000_message(message, subject):
    if not cam000_subject(subject):
        return False
    if parseaddr(decode_text(message.get("From", "")))[1].lower() != CAM000_SENDER:
        return False
    # Kun direkte, autentiserte SMTP-meldinger fra kameraets Gmail-oppsett.
    smtp_stamp = gmail_smtp_received_at(message)
    if smtp_stamp is None:
        return False
    first = subject.casefold() == CAM000_FIRST_FILENAME.casefold()
    device = "CAM000" if first else os.environ.get("WILDLIFE_BYRKJEFJELL_DEVICE_ID", "").strip()
    if not device:
        return False
    if not first:
        start = optional_datetime_env("WILDLIFE_BYRKJEFJELL_ENABLE_SINCE")
        if start is None or smtp_stamp < start:
            return False
        if device.upper() == "CAM000":
            match = CAM000_FILENAME_PATTERN.fullmatch(subject)
            if match.group(1) < CAM000_FIRST_FRAME or int(match.group(2)) <= CAM000_FIRST_NUMBER:
                return False
    for part in message.walk():
        if part.get_content_type() != "text/plain" or part.get_filename():
            continue
        body = (part.get_payload(decode=True) or b"").decode(part.get_content_charset() or "utf-8", errors="replace")
        ids = CAM000_BODY_PATTERN.findall(body)
        if len(ids) == 1 and ids[0].casefold() == device.casefold():
            return True
    return False


def gmail_smtp_received_at(message):
    # Gmail sin SMTP Received-header er serverens tid, kameraets Date kan være feil.
    received = (message.get_all("Received") or [""])[0]
    if not re.search(r"\bby smtp\.gmail\.com\s+with ESMTPSA\b", received, re.IGNORECASE):
        return None
    try:
        stamp = parsedate_to_datetime(received.rsplit(";", 1)[1].strip())
        return stamp.astimezone(timezone.utc) if stamp.tzinfo is not None else None
    except (IndexError, TypeError, ValueError, OverflowError):
        return None


def imap_received_at(fetch_response):
    for item in fetch_response:
        if not isinstance(item, tuple):
            continue
        match = INTERNALDATE_PATTERN.search(item[0])
        if match:
            try:
                return datetime.strptime(match.group(1).decode("ascii"), "%d-%b-%Y %H:%M:%S %z").astimezone(timezone.utc)
            except ValueError:
                pass
    return None


def optional_datetime_env(name):
    value = os.environ.get(name, "").strip()
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise RuntimeError(f"Ugyldig tidspunkt i {name}: {value}") from error
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


class Supabase:
    def __init__(self, url, service_role_key):
        self.url = url.rstrip("/")
        self.key = service_role_key

    def request(self, method, path, body=None, content_type="application/json", prefer=None):
        headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
        }
        if body is not None:
            headers["Content-Type"] = content_type
        if prefer:
            headers["Prefer"] = prefer
        request = Request(f"{self.url}{path}", data=body, headers=headers, method=method)
        try:
            with urlopen(request, timeout=45) as response:
                payload = response.read()
                return json.loads(payload) if payload else None
        except HTTPError as error:
            details = error.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Supabase svarte {error.code}: {details}") from error

    def processed_image(self, message_id, attachment_index):
        params = urlencode({
            "gmail_message_id": f"eq.{message_id}",
            "attachment_index": f"eq.{attachment_index}",
            "select": "id,camera_id",
            "limit": "1",
        })
        rows = self.request("GET", f"/rest/v1/wildlife_camera_images?{params}")
        return rows[0] if rows else None

    def update_camera_id(self, image_id, camera_id, received_at=None):
        params = urlencode({"id": f"eq.{image_id}"})
        values = {"camera_id": camera_id}
        if received_at is not None:
            values["received_at"] = received_at.isoformat()
        self.request(
            "PATCH",
            f"/rest/v1/wildlife_camera_images?{params}",
            body=json.dumps(values).encode("utf-8"),
            prefer="return=minimal",
        )

    def upload(self, path, content, mime_type):
        encoded_path = "/".join(quote(part, safe="") for part in path.split("/"))
        headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Content-Type": mime_type,
            "x-upsert": "true",
        }
        request = Request(
            f"{self.url}/storage/v1/object/wildlife-camera-images/{encoded_path}",
            data=content,
            headers=headers,
            method="POST",
        )
        try:
            with urlopen(request, timeout=45):
                return None
        except HTTPError as error:
            details = error.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Supabase svarte {error.code}: {details}") from error

    def remove_upload(self, path):
        encoded_path = "/".join(quote(part, safe="") for part in path.split("/"))
        self.request("DELETE", f"/storage/v1/object/wildlife-camera-images/{encoded_path}")

    def insert_metadata(self, metadata):
        self.request(
            "POST",
            "/rest/v1/wildlife_camera_images",
            body=json.dumps(metadata).encode("utf-8"),
            prefer="return=minimal",
        )


def message_datetime(message):
    try:
        value = parsedate_to_datetime(message.get("Date"))
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        return datetime.now(timezone.utc)


def has_image_signature(content, mime_type):
    if mime_type == "image/jpeg":
        return content.startswith(b"\xff\xd8\xff")
    if mime_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if mime_type == "image/webp":
        return len(content) >= 12 and content.startswith(b"RIFF") and content[8:12] == b"WEBP"
    return False


def image_mime_type(part, content):
    mime_type = part.get_content_type().lower()
    if mime_type in IMAGE_TYPES:
        return mime_type
    if mime_type != "application/octet-stream":
        return None

    filename = decode_text(part.get_filename())
    suffix = os.path.splitext(filename)[1].lower()
    detected_type = IMAGE_SUFFIX_TYPES.get(suffix)
    if detected_type and has_image_signature(content, detected_type):
        return detected_type
    return None


def image_parts(message):
    for part in message.walk():
        if part.is_multipart():
            continue
        content = part.get_payload(decode=True) or b""
        if not content or len(content) > MAX_IMAGE_BYTES:
            continue
        mime_type = image_mime_type(part, content)
        if not mime_type:
            continue
        yield part, content, mime_type


def process_message(supabase, raw_message, reclassify_since=None, imap_time=None, only_cam000=False):
    message = email.message_from_bytes(raw_message)
    subject = decode_text(message.get("Subject"))
    default_camera_id = camera_id_for_message(message, subject)
    is_cam000 = cam000_message(message, subject)
    if only_cam000 and not is_cam000:
        return 0, 0
    header_id = (message.get("Message-ID") or "").strip(" <>\t\r\n")
    message_id = header_id or hashlib.sha256(raw_message).hexdigest()
    uploaded = 0
    reclassified = 0

    for attachment_index, (part, content, mime_type) in enumerate(image_parts(message)):
        filename = decode_text(part.get_filename())
        valid_cam000 = (
            is_cam000
            and filename.casefold() == subject.casefold()
            and mime_type == "image/jpeg"
            and has_image_signature(content, mime_type)
            and (subject.casefold() != CAM000_FIRST_FILENAME.casefold()
                 or hashlib.sha256(content).hexdigest() == CAM000_FIRST_SHA256)
        )
        if only_cam000 and not valid_cam000:
            continue
        camera_id = CAM000_ID if valid_cam000 else default_camera_id
        server_time = (gmail_smtp_received_at(message) or imap_time) if valid_cam000 else None
        received_at = server_time or message_datetime(message)
        existing = supabase.processed_image(message_id, attachment_index)
        should_reclassify = (
            existing
            and existing["camera_id"] != camera_id
            and camera_id != "kamera-01"
            and ((valid_cam000 and existing["camera_id"] == "kamera-01")
                 or (not valid_cam000 and reclassify_since and received_at >= reclassify_since))
        )
        if should_reclassify:
            if valid_cam000:
                supabase.update_camera_id(existing["id"], camera_id, server_time)
            else:
                supabase.update_camera_id(existing["id"], camera_id)
            reclassified += 1
        if existing:
            continue

        digest = hashlib.sha256(content).hexdigest()
        extension = IMAGE_TYPES[mime_type]
        timestamp = received_at.strftime("%Y%m%dT%H%M%SZ")
        image_path = f"{camera_id}/{received_at:%Y/%m}/{timestamp}-{digest[:12]}-{attachment_index}.{extension}"
        filename = decode_text(part.get_filename()) or image_path.rsplit("/", 1)[-1]

        supabase.upload(image_path, content, mime_type)
        try:
            supabase.insert_metadata({
                "camera_id": camera_id,
                "gmail_message_id": message_id,
                "attachment_index": attachment_index,
                "image_path": image_path,
                "filename": filename,
                "mime_type": mime_type,
                "size_bytes": len(content),
                "sha256": digest,
                "received_at": received_at.isoformat(),
            })
        except Exception:
            supabase.remove_upload(image_path)
            raise
        uploaded += 1

    return uploaded, reclassified


def main():
    gmail_address = required_env("GMAIL_ADDRESS")
    gmail_app_password = required_env("GMAIL_APP_PASSWORD").replace(" ", "")
    supabase = Supabase(required_env("SUPABASE_URL"), required_env("SUPABASE_SERVICE_ROLE_KEY"))
    reclassify_since = optional_datetime_env("WILDLIFE_RECLASSIFY_SINCE")
    since = (datetime.now(timezone.utc) - timedelta(days=2)).strftime("%d-%b-%Y")
    total_uploaded = 0
    total_reclassified = 0

    with imaplib.IMAP4_SSL("imap.gmail.com", 993) as mailbox:
        mailbox.login(gmail_address, gmail_app_password)
        status, _ = mailbox.select("INBOX", readonly=True)
        if status != "OK":
            raise RuntimeError("Kunne ikke apne Gmail-innboksen")
        status, data = mailbox.search(None, "SINCE", since)
        if status != "OK":
            raise RuntimeError("Gmail-soket mislyktes")

        message_numbers = data[0].split()
        for message_number in message_numbers:
            status, fetched = mailbox.fetch(message_number, "(RFC822 INTERNALDATE)")
            if status != "OK" or not fetched or not isinstance(fetched[0], tuple):
                continue
            uploaded, reclassified = process_message(
                supabase,
                fetched[0][1],
                reclassify_since=reclassify_since,
                imap_time=imap_received_at(fetched),
            )
            total_uploaded += uploaded
            total_reclassified += reclassified

    print(
        f"Lastet opp {total_uploaded} nye viltkamerabilder. "
        f"Knyttet {total_reclassified} eksisterende bilder til riktig kamera."
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"FEIL: {error}", file=sys.stderr)
        raise
